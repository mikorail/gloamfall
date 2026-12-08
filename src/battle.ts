// How a fight goes: what each weapon is good at, what part each foe plays, and who yields.
import { hash } from './rng';
import type { Element, SwingDir } from './types';

export type WeaponType = 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow';

export interface Move {
	dmg: number;
	poise: number;
	/** how far the blow shoves, as a share of the gap */
	knock: number;
	bleed: number;
	/** share of the damage carried into a second foe in the arc */
	sweep: number;
	breaksShield: boolean;
	mana: number;
	/** half-width of the arc that can be struck, in radians */
	arc: number;
	note: string;
}

export const MOVE_TEXT: Record<WeaponType, string> = {
	dagger: 'Thrusts draw blood; deadly from the shadows',
	sword: 'Slashes sweep a second foe',
	mace: 'Shatters stance and guard',
	axe: 'Chops split shields and finish the wounded',
	staff: 'Long reach, hurls foes back, thrusts trip; feeds mana',
	bow: 'Loose with R',
};

export function moveOf(wtype: WeaponType | undefined, dir: SwingDir, hpFrac: number, sneaking: boolean): Move {
	const m: Move = { dmg: 1, poise: 1, knock: 0.12, bleed: 0, sweep: 0, breaksShield: false, mana: 0, arc: 0.78, note: '' };
	switch (wtype) {
		case 'dagger':
			if (dir === 'thrust') m.bleed = 4;
			if (sneaking) m.dmg = 1.35;
			m.knock = 0.04;
			m.poise = 0.7;
			break;
		case 'sword':
			if (dir === 'slash') {
				m.sweep = 0.55;
				m.arc = 1;
			}
			break;
		case 'mace':
			m.poise = 1.8;
			m.breaksShield = true;
			m.knock = 0.2;
			break;
		case 'axe':
			if (dir === 'chop') m.breaksShield = true;
			if (hpFrac < 0.3) {
				m.dmg = 1.35;
				m.note = 'Executing blow';
			}
			m.poise = 1.2;
			break;
		case 'staff':
			m.knock = 0.4;
			m.mana = 2;
			if (dir === 'thrust') m.poise = 2.2;
			break;
	}
	return m;
}

export type Role = 'shield' | 'archer' | 'healer' | 'brute';

/** the kinds that fight as a band, with arms and orders */
const ARMED = /^(bandit|orc|goblin|skeleton|cultist|knight|raider|pirate|guard|imp|necromancer|drowned)/;
export const armed = (type: string) => ARMED.test(type);

/** what part this one plays, decided once and for all */
export function roleOf(type: string, key: string): Role | null {
	if (/^(ogre|frostgiant|troll|minotaur)/.test(type)) return 'brute';
	if (!armed(type)) return null;
	const n = hash(key, 'role') % 20;
	return n < 3 ? 'shield' : n < 6 ? 'archer' : n < 8 ? 'healer' : n < 10 ? 'brute' : null;
}

export const ROLE_TITLE: Record<Role, string> = { shield: 'Shield-bearer', archer: 'Archer', healer: 'Mender', brute: 'Brute' };
export const ROLE_STATS: Record<Role, { hp: number; dmg: number; speed: number; size: number }> = {
	shield: { hp: 1.15, dmg: 0.9, speed: 0.85, size: 1 },
	archer: { hp: 0.75, dmg: 0.8, speed: 1, size: 0.96 },
	healer: { hp: 0.85, dmg: 0.7, speed: 0.95, size: 0.96 },
	brute: { hp: 1.6, dmg: 1.35, speed: 0.8, size: 1.18 },
};

/** what is left of a blow once a raised shield has taken it */
export const guarded = (dmg: number) => Math.max(1, Math.round(dmg * 0.35));

/** beaten, armed and with something to live for: about one in three throws down their arms */
export const yields = (type: string, key: string, hp: number, maxHp: number, boss: boolean) =>
	!boss && armed(type) && !/skeleton|drowned/.test(type) && hp > 0 && hp < maxHp * 0.22 && hash(key, 'yield') % 3 === 0;

export const ransomFor = (xp: number) => 10 + Math.round(xp * 1.4);

/** what an element does to one it strikes, beyond the damage */
export function afterburn(element: Element, wet: boolean): { burn: number; chill: number; stun: number; mult: number; word: string } {
	const out = { burn: 0, chill: 0, stun: 0, mult: 1, word: '' };
	if (element === 'fire') {
		if (wet) return { ...out, mult: 0.7, word: 'DOUSED' };
		return { ...out, burn: 4, word: 'ABLAZE' };
	}
	if (element === 'frost') return { ...out, chill: wet ? 7 : 4, stun: wet ? 1.5 : 0, word: wet ? 'FROZEN' : 'CHILLED' };
	if (element === 'shock' && wet) return { ...out, stun: 1.8, mult: 1.5, word: 'CONDUCTED' };
	return out;
}

/** a mounted blow lands harder, and harder still at the charge */
export const mountedBonus = (mounted: boolean, charging: boolean) => ({ reach: mounted ? 0.35 : 0, dmg: !mounted ? 1 : charging ? 1.55 : 1.15 });

/** who goes for whom when left alone underground */
export function kin(type: string): 'dead' | 'folk' | 'beast' | 'other' {
	if (/skeleton|lich|wraith|drowned|ghoul|zombie|necromancer/.test(type)) return 'dead';
	if (armed(type) || /ogre|troll|frostgiant|minotaur/.test(type)) return 'folk';
	if (/rat|wolf|spider|bat|slime|drake|wyvern|harpy|scorpion|serpent|bear/.test(type)) return 'beast';
	return 'other';
}

export const feuds = (a: string, b: string) => {
	const x = kin(a);
	const y = kin(b);
	return (x === 'dead' && y !== 'dead' && y !== 'other') || (y === 'dead' && x !== 'dead' && x !== 'other') || (x === 'folk' && y === 'beast') || (x === 'beast' && y === 'folk');
};

/** the boss's turns for the worse, by health left: 1 calls help, 2 goes wild */
export const bossPhase = (hpFrac: number) => (hpFrac <= 0.33 ? 2 : hpFrac <= 0.66 ? 1 : 0);
