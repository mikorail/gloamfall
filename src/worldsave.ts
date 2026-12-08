// Worlds are large and mostly never change, so their fixed parts are stored once, apart from the save
// that is rewritten on every town visit.
import type { GameState } from './state';
import { blobExists, pruneBlobs, readBlob, writeBlob } from './storage';
import type { OverworldData } from './types';

/** nothing may modify these after a world is created: later changes would never be saved */
const FIXED = ['regions', 'regionClimates', 'climates', 'biomes', 'heights', 'roads', 'rivers', 'stateGrid', 'settlements', 'cultures', 'religions', 'states', 'people', 'places', 'rail', 'air', 'realms', 'layerInfo', 'chronicle', 'landmarks'] as const;
const PREFIX = 'world:';

let queue: Promise<unknown> = Promise.resolve();

/** an earlier morning kept aside, in case the running save goes bad */
export interface AutoSave {
	key: string;
	day: number;
	label: string;
	/** the world parts it needs, which must outlive it */
	worlds: string[];
}

const AUTOS = 'gloamfall.autos';
const KEPT = 3;

/** newest first */
export function autoSaves(): AutoSave[] {
	try {
		return JSON.parse(localStorage.getItem(AUTOS) ?? '[]') as AutoSave[];
	} catch {
		return [];
	}
}

/** on the first save of each day, copies it into the oldest of the three places */
async function rotate(main: string, day: number, label: string, worlds: string[]) {
	const list = autoSaves();
	if (list[0]?.day === day && list[0].worlds[0] === worlds[0]) return;
	const key = list.length >= KEPT ? list[KEPT - 1].key : [1, 2, 3].map((n) => `auto:${n}`).find((k) => !list.some((a) => a.key === k))!;
	if (!(await writeBlob(main, key))) return;
	try {
		localStorage.setItem(AUTOS, JSON.stringify([{ key, day, label, worlds }, ...list.filter((a) => a.key !== key)].slice(0, KEPT)));
	} catch {
		/* no room: the running save is still good */
	}
}

/** makes an autosave the running save; false when it, or a world it needs, is gone */
export async function restoreAuto(key: string): Promise<boolean> {
	await queue;
	const entry = autoSaves().find((a) => a.key === key);
	const text = entry && (await readBlob(key));
	if (!entry || !text) return false;
	for (const w of entry.worlds) if (!(await blobExists(w))) return false;
	return writeBlob(text);
}

const worldsOf = (s: GameState): OverworldData[] => [s.world, ...(s.universe?.planets.flatMap((p) => (p ? [p.world] : [])) ?? [])];

function slim(world: OverworldData): Partial<OverworldData> {
	const out: Partial<OverworldData> = { ...world };
	for (const k of FIXED) delete out[k];
	return out;
}

const fixedPart = (world: OverworldData) => JSON.stringify(Object.fromEntries(FIXED.map((k) => [k, world[k]])));

/** snapshots the changing state now and writes in the background; resolves false if it could not be stored */
export function writeSave(state: GameState): Promise<boolean> {
	const worlds = worldsOf(state);
	for (const w of worlds) w.blobId ??= `${PREFIX}${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
	const u = state.universe;
	const main = JSON.stringify({
		...state,
		world: slim(state.world),
		universe: u && { ...u, planets: u.planets.map((p) => p && { ...p, world: slim(p.world) }) },
	});
	const day = state.day;
	const label = `${state.player?.name}, level ${state.player?.lvl} · day ${day} · ${state.world.name}`;
	const ids = worlds.map((w) => w.blobId!);
	// one save at a time, and the world parts go first so a stored save never points at missing data
	const done = queue.then(async () => {
		let added = false;
		for (const w of worlds) {
			if (await blobExists(w.blobId!)) continue;
			if (!(await writeBlob(fixedPart(w), w.blobId!))) return false;
			added = true;
		}
		const ok = await writeBlob(main);
		if (ok) await rotate(main, day, label, ids);
		if (ok && added) await pruneBlobs(PREFIX, new Set([...ids, ...autoSaves().flatMap((a) => a.worlds)]));
		return ok;
	});
	queue = done.catch(() => false);
	return done.catch(() => false);
}

/** the stored save with its worlds put back together, or null when there is none or a part is missing */
export async function readSave(): Promise<Partial<GameState> | null> {
	await queue;
	const raw = await readBlob();
	if (!raw) return null;
	const data = JSON.parse(raw) as Partial<GameState>;
	if (!data.world) return data;
	for (const w of worldsOf(data as GameState)) {
		// older saves hold the whole world inline
		if (!w.blobId || w.settlements) continue;
		const part = await readBlob(w.blobId);
		if (!part) return null;
		Object.assign(w, JSON.parse(part));
	}
	return data;
}
