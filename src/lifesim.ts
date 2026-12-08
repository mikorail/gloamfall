import type { Player } from './types';

export interface Pet {
	id: string;
	name: string;
	species: string;
	spriteName: string;
	scale: number;
	lvl: number;
	hp: number;
	maxHp: number;
	dmg: [number, number];
	order?: 'follow' | 'stay' | 'guard' | 'passive';
	xp?: number;
	/** the day it last ate */
	fedDay?: number;
	/** big enough to carry a rider */
	rideable?: boolean;
	flies?: boolean;
}

export interface FamilyState {
	spouse?: { name: string; title: string; settlementId: string; affection: number };
	heirs: string[];
}

export interface MurimState {
	realm: number; // 0..5
	qi: number;
	maxQi: number;
	sect?: string;
}

export const MURIM_REALMS = [
	'Mortal Body',
	'Qi Condensation',
	'Foundation Establishment',
	'Golden Core',
	'Nascent Soul',
	'Dao Sovereign',
];

export const MURIM_SECTS = ['Iron Palm Sect', 'Azure Sword Pavilion', 'Silent Lotus Clan', 'Crimson Demon Cult'];

export interface LifeSimState {
	family: FamilyState;
	pets: Pet[];
	murim: MurimState;
	socialOrder: string;
	refugeesHelped: number;
	gamesWon: number;
}

export function initLifeSim(): LifeSimState {
	return {
		family: { heirs: [] },
		pets: [],
		murim: { realm: 0, qi: 10, maxQi: 10 },
		socialOrder: 'Feudal Charter',
		refugeesHelped: 0,
		gamesWon: 0,
	};
}

export function meditateCultivate(ls: LifeSimState, p: Player): string {
	const gain = 8 + Math.floor(p.attrs.int * 0.6) + Math.floor((p.skills?.thaumaturgy ?? 5) * 0.2);
	ls.murim.qi += gain;
	const need = 30 * (ls.murim.realm + 1) * (ls.murim.realm + 1);
	if (ls.murim.realm < MURIM_REALMS.length - 1 && ls.murim.qi >= need) {
		ls.murim.qi -= need;
		ls.murim.realm++;
		ls.murim.maxQi = 20 + ls.murim.realm * 25;
		p.attrs.str++;
		p.attrs.agi++;
		return `Breakthrough! You ascend to ${MURIM_REALMS[ls.murim.realm]}! (+1 STR, +1 AGI, Qi strikes empowered)`;
	}
	return `You circulate Qi (+${gain}, ${ls.murim.qi}/${need} to next breakthrough in ${MURIM_REALMS[ls.murim.realm]}).`;
}

export function playCrownAndAnchor(wager: number, streetwise: number): { win: boolean; delta: number; rollText: string } {
	const d1 = 1 + Math.floor(Math.random() * 6);
	const d2 = 1 + Math.floor(Math.random() * 6);
	const edge = Math.min(0.18, streetwise * 0.002);
	const total = d1 + d2;
	const win = total >= 8 || (total === 7 && Math.random() < 0.45 + edge);
	return {
		win,
		delta: win ? wager : -wager,
		rollText: `Rolled ${d1} + ${d2} = ${total}. ${win ? `You win +${wager}g!` : `House takes ${wager}g.`}`,
	};
}

export function tameMonster(name: string, spriteName: string, scale: number, lvl: number): Pet {
	const maxHp = 22 + lvl * 8;
	return {
		id: `pet_${Date.now() % 100000}`,
		name: `Tamed ${name}`,
		species: name,
		spriteName,
		scale: Math.min(1.3, scale * 0.85),
		lvl,
		hp: maxHp,
		maxHp,
		dmg: [4 + lvl * 2, 7 + lvl * 2],
	};
}
