// Famine and plague: bad times that come and go on their own, the same for everyone who asks.
// Nothing here is stored; a day and a world seed decide it, so it cannot drift out of step.
import { hash } from './rng';

export interface Place {
	id: string;
	x: number;
	y: number;
	layer?: string;
	pop: number;
}

const YEAR = 360;
/** the harvest is judged late in the year, and the hunger comes after it */
const HARVEST = 240;
export const FAMINE_DAYS = 60;
const PLAGUE_CYCLE = 150;
export const PLAGUE_DAYS = 24;
/** how many grid cells the sickness travels, and how many days a cell costs it */
const REACH = 16;
const CELL_DAYS = 1.4;

const yearOf = (day: number) => Math.floor((day - 1) / YEAR);

/** the day a failed harvest turns into hunger, or null if this year's crop held */
export function famineStart(seed: number, id: string, day: number): number | null {
	const y = yearOf(day);
	return hash(seed, 'harvest', y, id) % 30 === 0 ? y * YEAR + HARVEST + 1 : null;
}

export function famineAt(seed: number, id: string, day: number, relieved = 0): boolean {
	const start = famineStart(seed, id, day);
	return start !== null && day >= start && day < start + FAMINE_DAYS && relieved < start;
}

/** where the sickness of a cycle starts, among the larger towns */
export function plagueOrigin(seed: number, places: Place[], cycle: number): Place | null {
	const big = places.filter((p) => !p.layer && p.pop >= 3);
	if (!big.length) return null;
	return big[hash(seed, 'plague', cycle) % big.length];
}

/** the day the sickness of this cycle reaches a town, or null if it never does */
export function plagueStart(seed: number, places: Place[], id: string, day: number): number | null {
	const cycle = Math.floor((day - 1) / PLAGUE_CYCLE);
	const from = plagueOrigin(seed, places, cycle);
	const to = places.find((p) => p.id === id);
	if (!from || !to || from.layer !== to.layer) return null;
	const miles = Math.hypot(from.x - to.x, from.y - to.y);
	if (miles > REACH) return null;
	return cycle * PLAGUE_CYCLE + 20 + Math.round(miles * CELL_DAYS);
}

export function plagueAt(seed: number, places: Place[], id: string, day: number, relieved = 0): boolean {
	const start = plagueStart(seed, places, id, day);
	return start !== null && day >= start && day < start + PLAGUE_DAYS && relieved < start;
}

/** the towns where hardship begins on exactly this day */
export function beginningOn(seed: number, places: Place[], day: number): { id: string; kind: 'famine' | 'plague' }[] {
	const out: { id: string; kind: 'famine' | 'plague' }[] = [];
	for (const p of places) {
		if (famineStart(seed, p.id, day) === day) out.push({ id: p.id, kind: 'famine' });
		if (plagueStart(seed, places, p.id, day) === day) out.push({ id: p.id, kind: 'plague' });
	}
	return out;
}

/** what it costs to ease a town's hardship: grain for the hungry, physicians for the sick */
export const reliefCost = (pop: number) => Math.min(1200, 150 + Math.round(Math.sqrt(Math.max(0, pop))) * 8);
