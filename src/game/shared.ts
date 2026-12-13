import * as THREE from 'three';
import { type BossTelegraph } from '../immersion';
import { type GuardAwareness, type StealthAmmo } from '../stealth';
import { type Element } from '../types';

import type { Role } from '../battle';

export interface Monster {
	key: string;
	type: string;
	name: string;
	/** their own name, when they are someone who can think */
	person?: string;
	level: number;
	/** words already spent on them */
	tried?: string[];
	x: number;
	y: number;
	z: number;
	hp: number;
	maxHp: number;
	dmg: [number, number];
	speed: number;
	xp: number;
	boss: boolean;
	chasing: boolean;
	/** sprite name when whole, and how badly it is hurt */
	art: string;
	wounds: number;
	pacified: boolean;
	bleed: number;
	flyH: number;
	pulse: number;
	cd: number;
	flash: number;
	size: number;
	/** how broad and tall this one is beside its kind */
	girth: { wide: number; tall: number };
	sprite: THREE.Sprite;
	phase: number;
	poise?: number;
	maxPoise?: number;
	staggered?: number;
	awareness?: GuardAwareness;
	sleeping?: number;
	telegraph?: BossTelegraph;
	/** limbs crippled in this fight */
	maimed?: string[];
	/** already shouted for help */
	called?: boolean;
	role?: Role | null;
	/** seconds before a mender can mend again */
	mend?: number;
	/** thrown down their arms */
	yielded?: boolean;
	burn?: number;
	chill?: number;
	/** how far through a boss fight's turns */
	turn?: number;
	/** the way a breath was aimed when it was drawn */
	aim?: number;
	/** where it stood last frame, and what is left of a blow in motion */
	last?: { x: number; z: number };
	lungeT?: number;
	/** seconds before a trap can catch it again */
	trapped?: number;
}

export interface Chest {
	key: string;
	x: number;
	y: number;
	z: number;
	opened: boolean;
	locked?: boolean;
	level: number;
	relicQuest?: string;
	sprite: THREE.Sprite;
	seed: number;
}

export interface Proj {
	/** loosed by a foe, at the player */
	from?: Monster;
	/** lobbed: falls as it flies */
	bomb?: boolean;
	x: number;
	y: number;
	z: number;
	vx: number;
	vy: number;
	vz: number;
	life: number;
	dmg: number;
	element: Element;
	area: boolean;
	drain: boolean;
	arrow?: boolean;
	specialAmmo?: StealthAmmo;
	sprite: THREE.Sprite;
}

export interface Fx {
	sprite: THREE.Sprite;
	life: number;
	max: number;
}

export interface ActiveBuff {
	kind: 'shield' | 'str' | 'speed' | 'invis' | 'light' | 'cure' | 'levitate' | 'waterBreath';
	power: number;
	rem: number;
}

export const MODERN_GENRES = new Set<string>(['cyberpunk', 'dieselpunk', 'wasteland', 'solarpunk', 'biopunk']);

export const R_PLAYER = 0.25;

export const R_MON = 0.22;
