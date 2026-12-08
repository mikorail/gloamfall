import * as THREE from 'three';
import { type BossTelegraph } from '../immersion';
import { type GuardAwareness, type StealthAmmo } from '../stealth';
import { type Element } from '../types';

export interface Monster {
	key: string;
	type: string;
	name: string;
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
