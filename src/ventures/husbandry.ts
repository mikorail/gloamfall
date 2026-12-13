// Breeding, fishing, farming, herds, the beasts that move with the seasons and the ones that come for towns.
import type { RNG } from '../rng';
import type { Herd, Plot } from './state';

export interface Sire {
	name: string;
	species: string;
	spriteName: string;
	scale: number;
	lvl: number;
	maxHp: number;
	dmg: [number, number];
}

export const canBreed = (a: Sire, b: Sire) => a.species === b.species;

/** the young takes after both parents, sometimes better than either */
export function breed(a: Sire, b: Sire, rng: RNG): Sire {
	const mix = (x: number, y: number) => (x + y) / 2 * rng.range(0.9, 1.2);
	return {
		name: `${a.name.slice(0, Math.ceil(a.name.length / 2))}${b.name.slice(Math.floor(b.name.length / 2)).toLowerCase()}`,
		species: a.species,
		spriteName: rng.next() < 0.5 ? a.spriteName : b.spriteName,
		scale: mix(a.scale, b.scale),
		lvl: 1,
		maxHp: Math.round(mix(a.maxHp, b.maxHp)),
		dmg: [Math.max(1, Math.round(mix(a.dmg[0], b.dmg[0]))), Math.max(2, Math.round(mix(a.dmg[1], b.dmg[1])))],
	};
}

export type Water = 'river' | 'lake' | 'sea';
export const FISH: Record<Water, [name: string, value: number, weight: number][]> = {
	river: [['Brook Trout', 8, 5], ['Silver Eel', 14, 3], ['Stone Loach', 4, 6], ['King Salmon', 30, 1]],
	lake: [['Mud Carp', 6, 6], ['Perch', 9, 5], ['Old Pike', 24, 2], ['Moon Sturgeon', 60, 1]],
	sea: [['Herring', 5, 7], ['Cod', 11, 5], ['Red Snapper', 18, 3], ['Ghost Ray', 70, 1]],
};

/** one cast of the line; skill raises the odds of anything biting */
export function catchFish(water: Water, skill: number, rng: RNG): { name: string; value: number } | null {
	if (rng.next() > Math.min(0.85, 0.4 + skill * 0.006)) return null;
	const list = FISH[water];
	let n = rng.next() * list.reduce((s, f) => s + f[2], 0);
	for (const [name, value, weight] of list) if ((n -= weight) <= 0) return { name, value };
	return { name: list[0][0], value: list[0][1] };
}

export const CROPS: Record<string, { name: string; days: number; seed: number; yield: number }> = {
	barley: { name: 'Barley', days: 4, seed: 6, yield: 22 },
	roots: { name: 'Roots', days: 3, seed: 4, yield: 13 },
	saffron: { name: 'Saffron', days: 9, seed: 40, yield: 150 },
};
export const ripe = (p: Plot, day: number) => day - p.sown >= CROPS[p.crop].days;

export const STOCK: Record<string, { name: string; cost: number; gives: string; value: number }> = {
	hens: { name: 'Hens', cost: 25, gives: 'eggs', value: 1.5 },
	goats: { name: 'Goats', cost: 80, gives: 'milk', value: 4 },
	sheep: { name: 'Sheep', cost: 100, gives: 'wool', value: 5 },
	cattle: { name: 'Cattle', cost: 260, gives: 'hides and milk', value: 13 },
};

/** a day on the farm: fed stock gives produce and sometimes young, hungry stock dwindles */
export function herdDay(h: Herd, roll: number): number {
	if (h.fed <= 0) {
		if (roll < 0.4) h.count--;
		return 0;
	}
	h.fed--;
	if (h.count > 1 && roll > 0.9 && h.count < 20) h.count++;
	return Math.floor(h.count * STOCK[h.kind].value);
}

const MIGRANTS = ['wild geese', 'elk herds', 'grey whales', 'locusts', 'storks', 'wolf packs'];
/** which beasts are on the move this season */
export const migration = (season: number) => MIGRANTS[((season % MIGRANTS.length) + MIGRANTS.length) % MIGRANTS.length];

export const RAIDERS = ['bear', 'wolf', 'drake', 'ogre', 'wyvern', 'boar'];
