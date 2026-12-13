// Stronger spellcraft, soul stones, wild magic, curses and their cures, and the priesthood. Pure rules.
import type { Spell, Item } from '../types';

export type Twist = 'power' | 'duration' | 'cost' | 'reach';
export const TWIST_NAME: Record<Twist, string> = { power: 'More force', duration: 'Longer hold', cost: 'Cheaper casting', reach: 'Wider reach' };

/** rework a known spell; returns null when it cannot be pushed further */
export function twist(s: Spell, t: Twist): Spell | null {
	const next: Spell = { ...s, custom: true };
	if (t === 'power') {
		if (s.power >= 90) return null;
		next.power = Math.round(s.power * 1.2) + 1;
		next.cost = Math.round(s.cost * 1.25) + 1;
	} else if (t === 'duration') {
		if (!s.duration || s.duration >= 180) return null;
		next.duration = Math.round(s.duration * 1.4) + 1;
		next.cost = Math.round(s.cost * 1.15) + 1;
	} else if (t === 'cost') {
		if (s.cost <= 3) return null;
		next.cost = Math.max(3, Math.round(s.cost * 0.85));
		next.power = Math.max(1, Math.round(s.power * 0.95));
	} else {
		if (s.target === 'area' || s.target === 'self') return null;
		next.target = s.target === 'touch' ? 'bolt' : 'area';
		next.cost = Math.round(s.cost * 1.4) + 2;
	}
	return next;
}

/** pour a soul stone into gear */
export function ensoul(it: Item): boolean {
	if (it.name.endsWith('✦✦✦') || (it.kind !== 'weapon' && it.kind !== 'armor' && it.kind !== 'shield' && it.kind !== 'bow')) return false;
	if (it.dmg) it.dmg = [it.dmg[0] + 2, it.dmg[1] + 3];
	if (it.arm !== undefined) it.arm += 1;
	it.value += 120;
	it.name = it.name.endsWith('✦') ? `${it.name}✦` : `${it.name} ✦`;
	return true;
}

export const SURGES = ['heal', 'harm', 'drain', 'blink', 'light'] as const;
/** wild country twists some castings */
export function surge(strange: boolean, roll: number): (typeof SURGES)[number] | null {
	const odds = strange ? 0.14 : 0.03;
	return roll < odds ? SURGES[Math.floor((roll / odds) * SURGES.length) % SURGES.length] : null;
}

export const FORBIDDEN: Spell['effect'][] = ['drain'];

export const CURSES = {
	werebeast: { name: 'Werebeast', gift: 'Claws and speed on beast form (T).', price: 'The watch hunts beasts.', cure: ['silver from a smith (120g)', 'a full night’s vigil at a temple', 'the blood of the pack leader (slay 3 wolves)'] },
	vampire: { name: 'Vampire', gift: 'Strength by night.', price: 'Sunlight burns.', cure: ['holy water (150g)', 'a full night’s vigil at a temple', 'the ash of an undead (slay 3 wraiths or skeletons)'] },
	lich: { name: 'Lich', gift: 'Death spares you once a day.', price: 'Temples close their doors; warmth leaves you.', cure: ['a phylactery hunted down (200g to a seer)', 'a full night’s vigil at a temple', 'the undoing of a necromancer (slay 3 undead)'] },
} as const;
export type CurseKind = keyof typeof CURSES;

export const PRIEST_RANKS = ['Lay brother', 'Deacon', 'Priest', 'High priest'];
/** rank earned from the god's favour and the size of your flock */
export const priestRank = (favour: number, flock: number) => (favour >= 70 && flock >= 40 ? 3 : favour >= 45 && flock >= 15 ? 2 : favour >= 20 && flock >= 4 ? 1 : 0);
export const tithe = (flock: number) => Math.floor(flock * 1.5);
