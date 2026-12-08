// Keeping more than one game: numbered slots, and saves carried in files.
import { S, load, type GameState } from './state';
import { readBlob, writeBlob } from './storage';
import { restoreAuto } from './worldsave';

export const SLOTS = [1, 2, 3];
const label = (n: number) => `gloamfall.slot.${n}`;
const blob = (n: number) => `slot:${n}`;

/** the whole game in one piece, worlds included */
export const wholeSave = () => JSON.stringify(S);

export const slotLabel = (n: number): string | null => {
	try {
		return localStorage.getItem(label(n));
	} catch {
		return null;
	}
};

export async function saveSlot(n: number): Promise<boolean> {
	if (!(await writeBlob(wholeSave(), blob(n)))) return false;
	localStorage.setItem(label(n), `${S.player.name}, level ${S.player.lvl} · day ${S.day} · ${S.world.name}`);
	return true;
}

/** reads a save from text and makes it the current game; false when it is not a save */
export async function adoptSave(text: string): Promise<boolean> {
	let data: Partial<GameState>;
	try {
		data = JSON.parse(text) as Partial<GameState>;
	} catch {
		return false;
	}
	if (!data?.player?.name || !data.world?.settlements?.length) return false;
	return (await writeBlob(text)) && (await load());
}

export async function loadSlot(n: number): Promise<boolean> {
	const text = await readBlob(blob(n));
	return !!text && adoptSave(text);
}

export const loadAuto = async (key: string) => (await restoreAuto(key)) && (await load());
