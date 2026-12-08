// Worlds are large and mostly never change, so their fixed parts are stored once, apart from the save
// that is rewritten on every town visit.
import type { GameState } from './state';
import { blobExists, pruneBlobs, readBlob, writeBlob } from './storage';
import type { OverworldData } from './types';

/** nothing may modify these after a world is created: later changes would never be saved */
const FIXED = ['regions', 'regionClimates', 'climates', 'biomes', 'heights', 'roads', 'rivers', 'stateGrid', 'settlements', 'cultures', 'religions', 'states', 'people', 'places', 'rail', 'air', 'realms', 'layerInfo', 'chronicle', 'landmarks'] as const;
const PREFIX = 'world:';

let queue: Promise<unknown> = Promise.resolve();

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
	// one save at a time, and the world parts go first so a stored save never points at missing data
	const done = queue.then(async () => {
		let added = false;
		for (const w of worlds) {
			if (await blobExists(w.blobId!)) continue;
			if (!(await writeBlob(fixedPart(w), w.blobId!))) return false;
			added = true;
		}
		const ok = await writeBlob(main);
		if (ok && added) await pruneBlobs(PREFIX, new Set(worlds.map((w) => w.blobId!)));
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
