// Cold, thirst and injury; letters, rumours, false names and the people you owe. Pure rules.
import type { RNG } from '../rng';
import type { Letter, Rumour, Ventures } from './state';

export interface Exposure {
	climate: string;
	weather: string;
	night: boolean;
	/** in the open country or streets rather than under a roof */
	outdoors: boolean;
	warmGear: boolean;
}

/** warmth and water gained or lost in one game hour */
export function exposure(e: Exposure): { warmth: number; water: number } {
	if (!e.outdoors) return { warmth: 25, water: -1 };
	const cold = (e.climate === 'frost' ? 9 : 0) + (/snow|blizzard|hail/i.test(e.weather) ? 8 : /rain|storm/i.test(e.weather) ? 3 : 0) + (e.night ? 3 : 0);
	const warmth = cold > 0 ? -(e.warmGear ? cold * 0.3 : cold) : 8;
	const heat = e.climate === 'desert' && !e.night ? 9 : e.climate === 'ash' ? 5 : 1.5;
	return { warmth, water: -heat };
}

export const INJURIES: Record<string, string> = { arm: 'broken arm: blows are weaker', leg: 'twisted leg: you walk slower', ribs: 'cracked ribs: less breath and health' };

/** a heavy blow may break something */
export function injure(damage: number, maxHp: number, rng: () => number): string | null {
	if (damage < maxHp * 0.3 || rng() > 0.35) return null;
	return Object.keys(INJURIES)[Math.floor(rng() * 3)];
}

export const healerFee = (lvl: number) => 25 + lvl * 8;

export function writeLetter(to: string, day: number, distance: number, rng: RNG): Letter {
	const reply = rng.pick([
		'“All well here. Prices are up and the roof leaks.”',
		'“Come when you can. There is work, and I trust few.”',
		'“Your name was asked after in the tavern. Watch your back.”',
		'“Enclosed is what I owe you, and a little over.”',
		'“We buried old Tamsin. You were spoken of kindly.”',
	]);
	return { to, sent: day, due: day + 1 + Math.ceil(distance / 12), reply, gold: reply.includes('owe') ? rng.int(20, 90) : undefined };
}

export function arrived(v: Ventures, day: number): Letter[] {
	const got = v.letters.filter((l) => l.due <= day);
	v.letters = v.letters.filter((l) => l.due > day);
	return got;
}

export function hearRumour(day: number, places: string[], rng: RNG): Rumour {
	const at = rng.pick(places.length ? places : ['the next town']);
	const text = rng.pick([`Grain is rotting unsold in ${at}.`, `Something large has been taking sheep near ${at}.`, `The watch at ${at} can be bought for a song.`, `A dead man’s hoard lies under ${at}.`, `${at} is closing its gates to strangers.`, `A healer in ${at} mends bones for nothing.`]);
	return { day, text, lie: rng.next() < 0.35 };
}

/** while disguised the watch does not know you; a bad face for acting is seen through */
export function seenThrough(charm: number, bounty: number, roll: number): boolean {
	return roll < Math.max(0.02, Math.min(0.6, 0.15 + bounty / 2000 - charm * 0.02));
}

/** how often the people you owe send someone after you */
export function huntersDue(overdue: number, bounty: number, roll: number): boolean {
	const owed = overdue + bounty;
	return owed >= 100 && roll < Math.min(0.5, owed / 2000);
}
