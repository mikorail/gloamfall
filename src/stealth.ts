import { T, type GameMap } from './types';
import { boost } from './skilltree';

/**
 * Milestone #24: Immersive Sim / Thief / Dishonored Stealth Sandbox Layer.
 * Light Gem visibility, extinguishable torches/lamps, surface acoustics,
 * 5-state Guard AI Awareness Ladder, corner leaning, body carrying/hiding,
 * special stealth arrows & gadgets, Blink / Dark Vision / Possession / Bend Time,
 * disguises & enforcers, and High/Low Chaos world reactivity.
 */

export type GuardAwareness = 'unaware' | 'suspicious' | 'investigating' | 'alerted' | 'searching';

export type StealthAmmo = 'standard' | 'water' | 'moss' | 'rope' | 'noisemaker' | 'sleepDart' | 'flashbomb';

export type ImmersivePower = 'blink' | 'darkVision' | 'possession' | 'bendTime';

export interface DownedBody {
	id: string;
	name: string;
	x: number;
	z: number;
	lethal: boolean;
	hidden: boolean;
}

export interface StealthState {
	lightGem: number; // 0 (pitch shadow) .. 100 (brightly lit)
	noiseLevel: number; // 0..100 current footstep/action noise
	lean: -1 | 0 | 1; // -1 left, 0 center, +1 right
	ammo: StealthAmmo;
	waterArrows: number;
	mossArrows: number;
	ropeArrows: number;
	sleepDarts: number;
	flashbombs: number;
	noisemakers: number;
	darkVisionTimer: number;
	bendTimeTimer: number;
	possessionTimer: number;
	carryingBody: DownedBody | null;
	bodies: DownedBody[];
	extinguished: Record<string, boolean>; // "x,y" of doused torches/lamps
	mossTiles: Record<string, boolean>; // "x,y" of moss-arrow dampened tiles
	chaos: number; // 0 (Low Chaos / Ghost) .. 100 (High Chaos / Plague & Brutal Patrols)
	nonLethalCount: number;
	lethalCount: number;
	lastNoisePos: { x: number; z: number; radius: number } | null;
}

export const AMMO_ORDER: StealthAmmo[] = ['standard', 'water', 'moss', 'rope', 'noisemaker', 'sleepDart', 'flashbomb'];

export const AMMO_LABEL: Record<StealthAmmo, string> = {
	standard: 'Broadhead Arrow',
	water: 'Water Arrow (Douse Light)',
	moss: 'Moss Arrow (Silence Floor)',
	rope: 'Rope Arrow (Climbable)',
	noisemaker: 'Noisemaker (Lure Guard)',
	sleepDart: 'Sleep Dart (Non-Lethal)',
	flashbomb: 'Flashbomb (Blind/Stun)',
};

export function initStealthState(): StealthState {
	return {
		lightGem: 40,
		noiseLevel: 0,
		lean: 0,
		ammo: 'standard',
		waterArrows: 6,
		mossArrows: 5,
		ropeArrows: 4,
		sleepDarts: 5,
		flashbombs: 3,
		noisemakers: 4,
		darkVisionTimer: 0,
		bendTimeTimer: 0,
		possessionTimer: 0,
		carryingBody: null,
		bodies: [],
		extinguished: {},
		mossTiles: {},
		chaos: 12,
		nonLethalCount: 0,
		lethalCount: 0,
		lastNoisePos: null,
	};
}

/** Surface acoustic noise multiplier based on tile material */
export function surfaceNoiseMult(map: GameMap, x: number, z: number, st: StealthState): number {
	const tx = Math.floor(x);
	const tz = Math.floor(z);
	if (st.mossTiles[`${tx},${tz}`]) return 0.15;
	if (tx < 0 || tz < 0 || tx >= map.w || tz >= map.h) return 0.7;
	const tile = map.t[tz * map.w + tx];
	if (tile === T.MOSS || tile === T.GRASS) return 0.25;
	if (tile === T.FLOOR || tile === T.BRIDGE) return 0.55;
	if (tile === T.PATH || tile === T.ICE) return 0.85;
	if (tile === T.WATER || tile === T.DECK) return 1.25; // loud splash / creaking deck
	return 0.75;
}

/** Real-time Light Gem calculation (0..100) based on time of day, nearby torches/campfires, and crouch */
export function computeLightGem(map: GameMap, px: number, pz: number, daylight: number, sneaking: boolean, st: StealthState): number {
	const outdoor = map.kind === 'town' || map.kind === 'wilderness' || map.kind === 'sky';
	let light = outdoor ? Math.round(18 + daylight * 62) : 24;
	const tx = Math.floor(px);
	const tz = Math.floor(pz);

	for (let dy = -4; dy <= 4; dy++) {
		for (let dx = -4; dx <= 4; dx++) {
			const gx = tx + dx;
			const gz = tz + dy;
			if (gx < 0 || gz < 0 || gx >= map.w || gz >= map.h) continue;
			const tile = map.t[gz * map.w + gx];
			if ((tile === T.TORCH || tile === T.CAMPFIRE || tile === T.GRACE || tile === T.LAVA) && !st.extinguished[`${gx},${gz}`]) {
				const d = Math.hypot(gx + 0.5 - px, gz + 0.5 - pz);
				if (d < 5) light += Math.round((1 - d / 5) * 48);
			}
		}
	}
	if (sneaking) light -= 24;
	light += boost.gemShift(sneaking);
	if (st.possessionTimer > 0) light = 8;
	return Math.max(4, Math.min(100, light));
}

export function tickStealthTimers(st: StealthState, dt: number) {
	if (st.darkVisionTimer > 0) st.darkVisionTimer = Math.max(0, st.darkVisionTimer - dt);
	if (st.bendTimeTimer > 0) st.bendTimeTimer = Math.max(0, st.bendTimeTimer - dt);
	if (st.possessionTimer > 0) st.possessionTimer = Math.max(0, st.possessionTimer - dt);
	st.noiseLevel = Math.max(0, st.noiseLevel - dt * 35);
}

export function timeScaleForStealth(st: StealthState): number {
	return st.bendTimeTimer > 0 ? 0.15 : 1.0;
}

export function chaosTier(chaos: number): { label: string; color: string; desc: string } {
	if (chaos < 30) return { label: 'Low Chaos (Ghost)', color: '#7ce8a0', desc: 'Streets stay calm, shops remain open, patrols are relaxed.' };
	if (chaos < 65) return { label: 'Medium Chaos', color: '#e8c468', desc: 'City Watch doubles patrols and citizens bolt doors at dusk.' };
	return { label: 'High Chaos (Plague & Terror)', color: '#e86060', desc: 'Weepers & plague rats roam streets, armored enforcers patrol, darker weather & harsh endings.' };
}

export function recordTakedown(st: StealthState, lethal: boolean, name: string, x: number, z: number) {
	if (lethal) {
		st.lethalCount++;
		st.chaos = Math.min(100, st.chaos + 6);
	} else {
		st.nonLethalCount++;
		st.chaos = Math.max(0, st.chaos - 2);
	}
	st.bodies.push({
		id: `body_${Date.now() % 100000}_${st.bodies.length}`,
		name,
		x,
		z,
		lethal,
		hidden: st.lightGem < 28,
	});
	if (st.bodies.length > 24) st.bodies.shift();
}

export function cycleStealthAmmo(st: StealthState): StealthAmmo {
	const idx = AMMO_ORDER.indexOf(st.ammo);
	st.ammo = AMMO_ORDER[(idx + 1) % AMMO_ORDER.length];
	return st.ammo;
}

export function lightGemLabel(gem: number): { text: string; color: string } {
	if (gem <= 22) return { text: 'HIDDEN', color: '#587898' };
	if (gem <= 52) return { text: 'DIM', color: '#c8a850' };
	return { text: 'EXPOSED', color: '#ffdf60' };
}

/** a full quiver of the special ammunition */
export function refillGadgets(st: StealthState) {
	const full = initStealthState();
	for (const k of ['waterArrows', 'mossArrows', 'ropeArrows', 'sleepDarts', 'flashbombs', 'noisemakers'] as const) st[k] = Math.max(st[k], full[k]);
}
