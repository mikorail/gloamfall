import { boost } from './skilltree';
import type { Player } from './types';

/**
 * Milestone #23: Soulsborne / Bloodborne / Elden Ring World & Combat Layer.
 * Sites of Grace / Lanterns, Estus Flasks, Bloodstain corpse-run economy,
 * Stamina / Poise / Stance-Break, Quickstep / Dodge i-frames, Parry / Riposte,
 * Bloodborne Rally (Regain), Trick Weapons, Covenants & NPC Invaders, Insight & Blood Moon shifts.
 */

export type CovenantId = 'none' | 'bloodOath' | 'bellKeepers' | 'sunbound' | 'hollowWatch';

export interface Bloodstain {
	echoes: number;
	locKind: string;
	locId: string;
	x: number;
	z: number;
	claimed: boolean;
}

export interface SoulsState {
	stamina: number;
	maxStamina: number;
	flasks: number;
	maxFlasks: number;
	echoes: number; // unspent souls/echoes dropped on death
	bloodstain: Bloodstain | null;
	rallyHp: number; // Bloodborne orange health regain pool
	rallyTimer: number; // seconds remaining to recover rallyHp
	dodgeTimer: number; // active i-frame timer
	parryTimer: number; // active parry window timer
	covenant: CovenantId;
	insight: number; // 0..99 eldritch insight (reveals hidden foes/doors/bridges)
	madness: number; // 0..100 frenzy buildup
	shardbearersSlain: number;
	worldPhase: 'normal' | 'dusk' | 'bloodMoon' | 'eclipse';
	summonActive: boolean;
	invadersDefeated: number;
}

export const COVENANTS: Record<CovenantId, { name: string; perk: string; risk: string }> = {
	none: { name: 'Unbound Wanderer', perk: 'No covenant obligations.', risk: 'Balanced encounter rate.' },
	bloodOath: { name: 'Blood Oath (Vilebloods)', perk: '+35% Bloodborne Rally regain & +20% Echoes on kills.', risk: 'Rival Bell Keepers invade you in dungeons.' },
	bellKeepers: { name: 'Bell Keepers', perk: '+10 Insight & wider Parry Riposte window.', risk: 'Fiercer dungeon guardians.' },
	sunbound: { name: 'Sunbound Warriors', perk: '+1 Crimson Flask charge & free Allied Phantom summon at boss mist gates.', risk: 'Blood Oath invaders hunt you.' },
	hollowWatch: { name: 'Hollow Watch', perk: '+25% Poise damage & faster Stamina recovery.', risk: 'Higher Madness buildup near eldritch shrines.' },
};

export function initSoulsState(): SoulsState {
	return {
		stamina: 100,
		maxStamina: 100,
		flasks: 5,
		maxFlasks: 5,
		echoes: 0,
		bloodstain: null,
		rallyHp: 0,
		rallyTimer: 0,
		dodgeTimer: 0,
		parryTimer: 0,
		covenant: 'none',
		insight: 4,
		madness: 0,
		shardbearersSlain: 0,
		worldPhase: 'normal',
		summonActive: false,
		invadersDefeated: 0,
	};
}

export function tickSouls(ss: SoulsState, dt: number, sprinting: boolean, blocking: boolean) {
	if (ss.dodgeTimer > 0) ss.dodgeTimer = Math.max(0, ss.dodgeTimer - dt);
	if (ss.parryTimer > 0) ss.parryTimer = Math.max(0, ss.parryTimer - dt);
	if (ss.rallyTimer > 0) {
		ss.rallyTimer = Math.max(0, ss.rallyTimer - dt);
		if (ss.rallyTimer === 0) ss.rallyHp = 0;
	}
	const regenBase = ss.covenant === 'hollowWatch' ? 34 : 26;
	const regen = blocking ? regenBase * 0.35 : sprinting ? -14 : regenBase;
	ss.stamina = Math.max(0, Math.min(ss.maxStamina, ss.stamina + regen * dt));
	if (ss.madness > 0) ss.madness = Math.max(0, ss.madness - dt * 2.5);
}

export function spendStamina(ss: SoulsState, cost: number): boolean {
	if (ss.stamina < cost * 0.4) return false;
	ss.stamina = Math.max(0, ss.stamina - cost);
	return true;
}

export function triggerDodge(ss: SoulsState): boolean {
	if (ss.dodgeTimer > 0 || !spendStamina(ss, 22)) return false;
	ss.dodgeTimer = 0.38; // 380ms i-frame quickstep
	return true;
}

export function triggerParry(ss: SoulsState, hasWardProc: boolean): boolean {
	if (ss.parryTimer > 0 || !spendStamina(ss, 16)) return false;
	ss.parryTimer = (hasWardProc || ss.covenant === 'bellKeepers') ? 0.42 : 0.28;
	return true;
}

export function drinkCrimsonFlask(ss: SoulsState, p: Player, maxHp: number): string {
	if (ss.flasks <= 0) return 'Crimson Flask is empty! Rest at a Site of Grace / Lantern to refill.';
	ss.flasks--;
	const heal = Math.round(maxHp * 0.55);
	p.hp = Math.min(maxHp, p.hp + heal);
	ss.rallyHp = 0;
	return `Drank Crimson Flask (+${heal} HP, ${ss.flasks}/${ss.maxFlasks} left).`;
}

export function restAtGrace(ss: SoulsState, p: Player, maxHp: number, maxMp: number): string {
	ss.maxFlasks = 5 + (ss.covenant === 'sunbound' ? 1 : 0);
	ss.flasks = ss.maxFlasks;
	ss.stamina = ss.maxStamina;
	ss.rallyHp = 0;
	ss.madness = 0;
	p.hp = maxHp;
	p.mp = maxMp;
	return `Rested at Site of Grace. HP/MP & ${ss.flasks} Crimson Flasks restored. (Non-boss foes in this zone stir back to their posts.)`;
}

export function recordPlayerDamageForRally(ss: SoulsState, dmg: number) {
	ss.rallyHp = Math.min(60, ss.rallyHp + Math.round(dmg * 0.75));
	ss.rallyTimer = 4.2;
}

export function applyRallyRegain(ss: SoulsState, p: Player, maxHp: number, dmgDealt: number, hasBloodRallyRelic: boolean): number {
	if (ss.rallyHp <= 0 || ss.rallyTimer <= 0) return 0;
	const mult = (ss.covenant === 'bloodOath' ? 1.35 : 1) * (hasBloodRallyRelic ? 1.7 : 1) * boost.rally();
	const heal = Math.min(ss.rallyHp, Math.max(2, Math.round(dmgDealt * 0.35 * mult)));
	ss.rallyHp = Math.max(0, ss.rallyHp - heal);
	p.hp = Math.min(maxHp, p.hp + heal);
	return heal;
}

export function dropBloodstainOnDeath(ss: SoulsState, locKind: string, locId: string, x: number, z: number): string {
	if (ss.echoes <= 0) return '';
	const dropped = ss.echoes;
	ss.bloodstain = { echoes: dropped, locKind, locId, x, z, claimed: false };
	ss.echoes = 0;
	return `Bloodstain left behind (${dropped} Echoes). Reclaim it before dying again!`;
}

export function onShardbearerDefeated(ss: SoulsState): string {
	ss.shardbearersSlain++;
	ss.insight = Math.min(99, ss.insight + 6);
	if (ss.shardbearersSlain >= 3) {
		ss.worldPhase = 'eclipse';
		return 'THE ECLIPSE DESCENDS! The sky fractures and ancient abominations awaken across the province!';
	}
	if (ss.shardbearersSlain >= 2) {
		ss.worldPhase = 'bloodMoon';
		return 'A BLOOD MOON RISES! The crimson sky empowers beasts and unveils hidden horrors!';
	}
	ss.worldPhase = 'dusk';
	return 'A Shardbearer has fallen! Twilight deepens over the province (+6 Insight).';
}

export function toggleTrickWeapon(p: Player): string {
	const w = p.eq.weapon;
	if (!w) return 'No weapon equipped to transform.';
	if (!w.trickForm) {
		// Grant any equipped weapon a dynamic trick form on first transform so every build can experiment!
		const lo = w.dmg ? w.dmg[0] : 5;
		const hi = w.dmg ? w.dmg[1] : 10;
		w.trickForm = {
			name: `${w.name} (Extended Form)`,
			dmg: [Math.round(lo * 1.25), Math.round(hi * 1.3)],
			reach: (w.reach ?? 1.5) + 0.65,
			speed: (w.speed ?? 0.5) + 0.14,
		};
	}
	w.trickActive = !w.trickActive;
	return w.trickActive
		? `Trick Transform → ${w.trickForm.name} (Long reach, heavy poise damage!)`
		: `Trick Fold → ${w.name} (Fast combo strikes!)`;
}
