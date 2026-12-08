// Bringing a running game up to date with a newer reading of its world file, without starting over.
import type { OverworldData } from './types';

const CULTURE = ['voice', 'life', 'goods', 'law', 'taboos', 'sphere', 'colors', 'words', 'numerals', 'music'] as const;
const FAITH = ['blessings', 'prayers', 'saints', 'afterlife', 'clergy', 'liturgy', 'scripture', 'holyDays', 'sins', 'observances', 'heresies'] as const;
const PERSON = ['tics', 'temper', 'quirk', 'belief', 'topic'] as const;

function copy<T extends { id: unknown }>(into: T[] | undefined, from: T[] | undefined, fields: readonly (keyof T)[]): number {
	const fresh = new Map((from ?? []).map((x) => [x.id, x]));
	let n = 0;
	for (const x of into ?? []) {
		const f = fresh.get(x.id);
		if (!f) continue;
		for (const k of fields) if (f[k] !== undefined) x[k] = f[k];
		n++;
	}
	return n;
}

/**
 * Copies speech, customs, faiths and relations onto `world`; places, people and progress stay as they are.
 * Returns false when the file describes some other world.
 */
export function refreshWorld(world: OverworldData, fresh: OverworldData): boolean {
	if (world.seed !== fresh.seed) return false;
	copy(world.cultures, fresh.cultures, CULTURE);
	copy(world.religions, fresh.religions, FAITH);
	copy(world.people, fresh.people, PERSON);
	copy(world.states, fresh.states, ['relations']);
	if (fresh.forces) world.forces = fresh.forces;
	// the fixed part is stored once under this id: a new id makes the change be written
	delete world.blobId;
	return true;
}
