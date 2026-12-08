// The life of a lair beyond its first clearing: who moves in afterwards, and the day's trial.
import { kin } from './battle';
import type { EntDef } from './dungeon';
import { hash } from './rng';
import type { DungeonDef, Theme } from './types';

/** days before an emptied lair finds new tenants */
export const RESETTLE_DAYS = 7;

/** those who move into an emptied floor: some of the old places, held by another sort */
export function squatters(ents: EntDef[], floor: number, since: number): { ent: EntDef; key: string }[] {
	const wave = Math.floor(since / RESETTLE_DAYS);
	if (wave < 1) return [];
	return ents
		.filter((e) => e.kind === 'monster' && !e.boss && !e.elite)
		.filter((_, i) => (i + wave) % 2 === 0)
		.map((e) => ({ ent: { ...e, type: kin(e.type ?? '') === 'folk' ? 'skeleton' : hash(e.i, wave) % 3 ? 'bandit' : 'goblin' }, key: `s${wave}:${floor}:${e.i}` }));
}

const THEMES: Theme[] = ['crypt', 'cave', 'ruin', 'water', 'fire', 'ice'];

/** one dungeon a day, the same for everyone who asks on that date */
export function dailyDungeon(date: string, level: number): DungeonDef {
	const n = hash('daily', date);
	return {
		id: `daily_${date}`,
		name: `Trial of ${date}`,
		theme: THEMES[n % THEMES.length],
		diff: Math.max(1, Math.min(6, 1 + Math.floor(level / 3))),
		floors: 2,
		blurb: 'The same halls for every comer, this one day.',
		// off every map: it is reached only from the notice board
		x: -999,
		y: -999,
	};
}

export const today = () => {
	const d = new Date();
	return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const dailyPrize = (level: number) => 120 + level * 30;
