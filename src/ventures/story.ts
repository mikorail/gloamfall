// Companions who grow close or walk out, riddle treasure hunts, and heists. Pure rules.
import { RNG, hash } from '../rng';
import type { Bond } from './state';

export const newBond = (): Bond => ({ heart: 20, sour: 0 });

/** a quiet evening's talk, once a day */
export function chat(b: Bond, day: number, charm: number): boolean {
	if (b.lastTalk === day) return false;
	b.lastTalk = day;
	b.heart = Math.min(100, b.heart + 6 + Math.floor(charm / 4));
	return true;
}

export const canCourt = (b: Bond) => !b.lover && b.heart >= 70;

export type Turn = 'stays' | 'grumbles' | 'leaves' | 'betrays';

/** what a new day does to a companion: long neglect drives them off, and a bitter one robs you first */
export function companionDay(b: Bond, loyalty: number, roll: number): Turn {
	if (loyalty >= 35 || b.lover) {
		b.sour = 0;
		b.heart = Math.min(100, b.heart + (loyalty > 70 ? 1 : 0));
		return 'stays';
	}
	b.sour++;
	b.heart = Math.max(0, b.heart - 4);
	if (b.sour < 3) return 'grumbles';
	if (loyalty < 15 && roll < 0.5) return 'betrays';
	return 'leaves';
}

export interface Spot {
	id: string;
	name: string;
	x: number;
	y: number;
	kind: string;
	climate?: string;
}

export function bearing(from: { x: number; y: number }, to: { x: number; y: number }): string {
	const dx = to.x - from.x;
	const dy = to.y - from.y;
	const ns = dy < -Math.abs(dx) / 2 ? 'north' : dy > Math.abs(dx) / 2 ? 'south' : '';
	const ew = dx < -Math.abs(dy) / 2 ? 'west' : dx > Math.abs(dy) / 2 ? 'east' : '';
	return ns && ew ? `${ns}-${ew}` : ns || ew || 'very near';
}

const LAND: Record<string, string> = { frost: 'where breath turns white', desert: 'where the ground drinks every cloud', ash: 'where the snow is grey and warm', mire: 'where boots are never dry', temperate: 'where the barley stands', jungle: 'where the green shuts out noon' };
const SIZE: Record<string, string> = { city: 'where ten thousand hearths smoke', town: 'where a market fills one square', village: 'where one well serves all', keep: 'where stone looks down on stone' };

/** a riddle that names a place by its land, its size, its first letter and the way to walk */
export function riddle(from: Spot, to: Spot, seed: number): string {
	const rng = new RNG(seed);
	const open = rng.pick(['The miser’s verse runs:', 'Scratched on the back of the map:', 'An old song has it:', 'The drowned priest wrote:']);
	const far = Math.hypot(to.x - from.x, to.y - from.y);
	const walk = far > 40 ? 'a long month’s boots' : far > 15 ? 'many nights' : 'not far';
	return `${open} “Go ${bearing(from, to)}, ${walk}, ${LAND[to.climate ?? 'temperate'] ?? LAND.temperate}, ${SIZE[to.kind] ?? SIZE.village}. Its name begins with ${to.name[0]}. Dig.”`;
}

/** three places in a chain, none twice */
export function huntChain(spots: Spot[], start: string, seed: number): string[] {
	const rng = new RNG(seed);
	const rest = spots.filter((s) => s.id !== start);
	const chain: string[] = [];
	let from = spots.find((s) => s.id === start) ?? spots[0];
	while (chain.length < 3 && rest.length) {
		const near = [...rest].sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y)).slice(0, 6);
		const next = rng.pick(near);
		chain.push(next.id);
		rest.splice(rest.indexOf(next), 1);
		from = next;
	}
	return chain;
}

export const huntPrize = (done: number) => 180 + done * 120;

export const ENTRIES = {
	front: { name: 'Front door, in borrowed livery', risk: 0.45, blurb: 'Short walk to the strongroom, many eyes.' },
	roof: { name: 'Over the roofs', risk: 0.3, blurb: 'Needs climbing; fewer guards.' },
	sewer: { name: 'Up through the drain', risk: 0.2, blurb: 'Slow and foul, hardly watched.' },
} as const;
export const TOOLS = {
	picks: { name: 'Fine picks', cost: 40, help: 0.1 },
	draught: { name: 'Sleeping draught for the watch', cost: 90, help: 0.2 },
	forged: { name: 'Forged orders', cost: 150, help: 0.3 },
} as const;
export type Entry = keyof typeof ENTRIES;
export type Tool = keyof typeof TOOLS;

/** chance that the watch is already roused when you get in */
export function alarmRisk(entry: Entry, tool: Tool, crew: boolean, stealth: number, heistsHere: number): number {
	const r = ENTRIES[entry].risk - TOOLS[tool].help - (crew ? 0.08 : 0) - stealth * 0.002 + heistsHere * 0.2;
	return Math.max(0.05, Math.min(0.95, r));
}

export const heistSeed = (town: string, n: number) => hash('heist', town, n);
