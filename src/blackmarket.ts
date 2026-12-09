// Goods that fell off wagons and are sold after dark, and the fence who buys what should not be sold.
import { randomLoot } from './items';
import { RNG, hash } from './rng';
import type { Item } from './types';

export const OPEN_FROM = 20;
export const OPEN_TO = 5;
export const SLOTS = 6;
/** the share of a fair price asked for stolen goods, and offered for anything brought in */
export const ASK = 0.55;
export const FENCE = 0.6;
/** the chance a purchase draws the watch's eye */
export const HEAT = 0.1;
export const HEAT_FINE = 15;

export const isNight = (hour: number) => hour >= OPEN_FROM || hour < OPEN_TO;

export function stock(townId: string, day: number, level: number): { item: Item; price: number }[] {
	const rng = new RNG(hash('night', townId, day));
	return Array.from({ length: SLOTS }, () => {
		const item = randomLoot(rng, Math.min(6, 1 + Math.floor(level / 3) + (rng.chance(0.3) ? 1 : 0)));
		return { item, price: Math.max(5, Math.round(item.value * ASK)) };
	});
}

export const fencePrice = (it: Item) => Math.max(1, Math.round(it.value * FENCE));
export const fenceable = (it: Item) => it.kind === 'material' || (it.kind !== 'relic' && it.kind !== 'potion' && !it.fav && it.value >= 20 && !it.legend);
