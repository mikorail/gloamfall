import type { Player } from './types';

export type LimbSlot = 'head' | 'torso' | 'lArm' | 'rArm' | 'lLeg' | 'rLeg';
export type LimbStatus = 'ok' | 'injured' | 'severed';

export interface LimbState {
	slot: LimbSlot;
	label: string;
	hp: number;
	maxHp: number;
	status: LimbStatus;
	augment?: string;
}

export type GenreId =
	| 'fantasy'
	| 'mythic'
	| 'steampunk'
	| 'cyberpunk'
	| 'solarpunk'
	| 'wasteland'
	| 'twilight'
	| 'biopunk'
	| 'dieselpunk'
	| 'cosmic';

export const GENRE_SKINS: Record<GenreId, { name: string; augWord: string; currency: string; flavor: string }> = {
	fantasy: { name: 'High Fantasy', augWord: 'Runic Graft', currency: 'Gold', flavor: 'steel, sorcery, and ancient seals' },
	mythic: { name: 'Mythic Age', augWord: 'Blessed Brand', currency: 'Drachma', flavor: 'god-touched heroes and titans' },
	steampunk: { name: 'Steampunk', augWord: 'Clockwork Prosthetic', currency: 'Sovereigns', flavor: 'brass gears, steam, and airships' },
	cyberpunk: { name: 'Cyberpunk', augWord: 'Cyberware Implant', currency: 'Credits', flavor: 'chrome, neon, and megacorps' },
	solarpunk: { name: 'Solarpunk', augWord: 'Photosynthetic Lattice', currency: 'Solars', flavor: 'living glass and wind-spires' },
	wasteland: { name: 'Wasteland', augWord: 'Isotope Rig', currency: 'Caps', flavor: 'rust, fallout, and scavenged tech' },
	twilight: { name: 'Dark Twilight', augWord: 'Cursed Sigil', currency: 'Obols', flavor: 'ash-skies and immortal lords' },
	biopunk: { name: 'Biopunk', augWord: 'Symbiote Organ', currency: 'Biomarks', flavor: 'grown chitin and spliced flesh' },
	dieselpunk: { name: 'Dieselpunk', augWord: 'Servo Harness', currency: 'Marks', flavor: 'ironclads, oil, and trench-steel' },
	cosmic: { name: 'Cosmic Eldritch', augWord: 'Void Graft', currency: 'Shards', flavor: 'star-gates and impossible geometry' },
};

export interface AugmentDef {
	id: string;
	name: string;
	slot: LimbSlot;
	cost: number;
	desc: string;
	ac?: number;
	dmg?: number;
	speed?: number;
	crit?: number;
	vision?: number;
}

export const AUGMENTS: AugmentDef[] = [
	{ id: 'aug_eye', name: 'Eagle-Lens Optic', slot: 'head', cost: 220, desc: '+10% crit chance & brighter darkvision.', crit: 0.1, vision: 0.4 },
	{ id: 'aug_plate', name: 'Subdermal Carapace', slot: 'torso', cost: 280, desc: '+6 Armor Class & reduces torso injury.', ac: 6 },
	{ id: 'aug_claw', name: 'Hydraulic Strike-Arm', slot: 'rArm', cost: 260, desc: '+5 melee damage & protects right arm.', dmg: 5 },
	{ id: 'aug_ward', name: 'Aegis Bracer-Graft', slot: 'lArm', cost: 240, desc: '+4 Armor Class & stronger shield block.', ac: 4 },
	{ id: 'aug_strider', name: 'Piston Strider-Leg', slot: 'lLeg', cost: 250, desc: '+20% movement speed & jump boost.', speed: 0.2 },
	{ id: 'aug_reflex', name: 'Reflex Tendon-Weave', slot: 'rLeg', cost: 250, desc: '+15% speed & +6% crit chance.', speed: 0.15, crit: 0.06 },
];

export function initLimbs(): Record<LimbSlot, LimbState> {
	return {
		head: { slot: 'head', label: 'Head', hp: 20, maxHp: 20, status: 'ok' },
		torso: { slot: 'torso', label: 'Torso', hp: 35, maxHp: 35, status: 'ok' },
		lArm: { slot: 'lArm', label: 'Left Arm', hp: 22, maxHp: 22, status: 'ok' },
		rArm: { slot: 'rArm', label: 'Right Arm', hp: 22, maxHp: 22, status: 'ok' },
		lLeg: { slot: 'lLeg', label: 'Left Leg', hp: 24, maxHp: 24, status: 'ok' },
		rLeg: { slot: 'rLeg', label: 'Right Leg', hp: 24, maxHp: 24, status: 'ok' },
	};
}

export function healAllLimbs(limbs: Record<LimbSlot, LimbState>) {
	for (const l of Object.values(limbs)) {
		l.hp = l.maxHp;
		l.status = 'ok';
	}
}

export function augmentBonuses(limbs: Record<LimbSlot, LimbState>): { ac: number; dmg: number; speed: number; crit: number; vision: number } {
	let ac = 0, dmg = 0, speed = 0, crit = 0, vision = 0;
	for (const l of Object.values(limbs)) {
		if (!l.augment || l.status === 'severed') continue;
		const def = AUGMENTS.find((a) => a.id === l.augment);
		if (!def) continue;
		ac += def.ac ?? 0;
		dmg += def.dmg ?? 0;
		speed += def.speed ?? 0;
		crit += def.crit ?? 0;
		vision += def.vision ?? 0;
	}
	return { ac, dmg, speed, crit, vision };
}

export function damagePlayerLimb(limbs: Record<LimbSlot, LimbState>, dmg: number): string | null {
	const slots: LimbSlot[] = ['torso', 'torso', 'rArm', 'lArm', 'lLeg', 'rLeg', 'head'];
	const sl = slots[Math.floor(Math.random() * slots.length)];
	const l = limbs[sl];
	if (l.status === 'severed') return null;
	l.hp = Math.max(0, l.hp - Math.ceil(dmg * 0.6));
	if (l.hp === 0 && sl !== 'torso' && sl !== 'head') {
		l.status = 'severed';
		return `Your ${l.label} is crippled/severed! Visit a Temple or Augmenter to restore it.`;
	}
	if (l.hp < l.maxHp * 0.45 && l.status === 'ok') {
		l.status = 'injured';
		return `Your ${l.label} is injured!`;
	}
	return null;
}

export interface MonsterLimbHit {
	part: string;
	severed: boolean;
	bleed: number;
	dmgMult: number;
	speedMult: number;
}

export function strikeMonsterLimb(dir: 'slash' | 'thrust' | 'chop', crit: boolean, aim?: 'head' | 'leg'): MonsterLimbHit {
	const pool = dir === 'chop' ? ['head', 'arm', 'arm', 'torso'] : dir === 'thrust' ? ['torso', 'head', 'leg'] : ['arm', 'leg', 'torso', 'arm'];
	// an aimed blow lands where it was meant to three times in four
	const part = aim && Math.random() < 0.75 ? aim : pool[Math.floor(Math.random() * pool.length)];
	const severed = crit && (part === 'arm' || part === 'leg') && Math.random() < 0.65;
	const bleed = severed ? 4 : crit ? 2 : 0;
	return {
		part,
		severed,
		bleed,
		dmgMult: severed && part === 'arm' ? 0.6 : 1,
		speedMult: severed && part === 'leg' ? 0.55 : 1,
	};
}

/** Deterministic 3D visual scale variation for monsters & NPCs (0.72x to 2.1x) */
export function entityScale(seed: number, baseSize: number, boss = false, huge = false): number {
	const v = ((seed * 1664525 + 1013904223) >>> 0) / 4294967296;
	const jitter = 0.82 + v * 0.36; // 0.82..1.18
	return baseSize * jitter * (boss ? 1.38 : 1) * (huge ? 1.45 : 1);
}

export function limbPenalty(limbs: Record<LimbSlot, LimbState>, _p?: Player): { speedMult: number; dmgMult: number } {
	let speedMult = 1;
	let dmgMult = 1;
	if (limbs.lLeg.status === 'severed') speedMult *= 0.72;
	else if (limbs.lLeg.status === 'injured') speedMult *= 0.9;
	if (limbs.rLeg.status === 'severed') speedMult *= 0.72;
	else if (limbs.rLeg.status === 'injured') speedMult *= 0.9;
	if (limbs.rArm.status === 'severed') dmgMult *= 0.65;
	else if (limbs.rArm.status === 'injured') dmgMult *= 0.88;
	return { speedMult, dmgMult };
}
