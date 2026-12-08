import { RNG, hash } from './rng';
import { T, type GameMap, type OverworldData } from './types';

/**
 * Milestones #32, #33, #34, #35:
 * - Player-Owned Shops & Trade Empires, Town Crier Broadsheets, Court Edicts & Coronation
 * - World-Ending Cataclysm Crises, Endless Deep-Delve Chalice Abyss, Mod JSON Loader
 * - Toggleable Hardcore Survival (Hunger/Thirst/Temp), Cartography Survey Charts,
 *   Travelling Sky-Bazaars / Crash Sites, Pet Breeding, and 3D Prison Break Sandbox
 */

export interface OwnedBusiness {
	id: string;
	name: string;
	kind: 'tavern' | 'smithy' | 'apothecary' | 'corp_branch';
	settlementId: string;
	dailyProfit: number;
	staff: number;
}

export interface CataclysmCrisis {
	active: boolean;
	kind: 'undead_blight' | 'sky_armada' | 'rogue_ai' | 'eldritch_breach';
	name: string;
	threat: number; // 0..100
	resolved: boolean;
}

export interface SurvivalState {
	enabled: boolean;
	hunger: number; // 0..100 (100 = full)
	thirst: number; // 0..100
	temp: number; // -50..+50 (0 = comfortable)
	lanternOil: number; // 0..100
}

export interface EmpireState {
	businesses: OwnedBusiness[];
	coronationTitle: string;
	edicts: { taxRate: 'low' | 'normal' | 'high'; curfew: boolean; magicCharter: boolean };
	broadsheets: string[];
	crisis: CataclysmCrisis;
	abyssFloor: number;
	abyssBest: number;
	survival: SurvivalState;
	chartsMapped: number;
	chartsSold: number;
	activeWorldEvent: { name: string; kind: 'sky_bazaar' | 'meteor_crash' | 'tournament'; dayEnd: number; desc: string } | null;
	loadedMods: string[];
}

export function initEmpireState(): EmpireState {
	return {
		businesses: [],
		coronationTitle: 'Free Citizen',
		edicts: { taxRate: 'normal', curfew: false, magicCharter: true },
		broadsheets: ['Issue #1: Travellers gather across the 44 regions as ancient seals stir.'],
		crisis: {
			active: false,
			kind: 'undead_blight',
			name: 'The Pale Blight Awakening',
			threat: 0,
			resolved: false,
		},
		abyssFloor: 0,
		abyssBest: 0,
		survival: { enabled: false, hunger: 100, thirst: 100, temp: 0, lanternOil: 100 },
		chartsMapped: 0,
		chartsSold: 0,
		activeWorldEvent: {
			name: 'Sky-Bazaar Airship Arrives!',
			kind: 'sky_bazaar',
			dayEnd: 10,
			desc: 'A travelling aerial merchant fleet has anchored above the capital with rare multi-genre relics.',
		},
		loadedMods: [],
	};
}

export function generateBroadsheet(es: EmpireState, world: OverworldData, day: number, kills: number, chaos: number): string {
	const rng = new RNG(hash(world.seed, 'news', day));
	const set = rng.pick(world.settlements);
	const lines = [
		`Day ${day} Broadsheet: Markets in ${set?.name ?? 'the capital'} report booming caravan traffic.`,
		kills > 10 ? `Bounties tumble as a lone wanderer has felled ${kills} monsters across the realm.` : `Rangers warn of deep-time beasts near outer roads.`,
		chaos > 60 ? `HIGH CHAOS ALERT: Plague rats and watch curfews tighten across major cities.` : `Streets remain relatively calm under low chaos.`,
		es.crisis.active ? `CRISIS WARNING: ${es.crisis.name} threat reaches ${es.crisis.threat}%!` : `Scholars debate rumours of the Endless Chalice Abyss.`,
	];
	const issue = lines.join(' ');
	es.broadsheets.push(issue);
	if (es.broadsheets.length > 15) es.broadsheets.shift();
	return issue;
}

export function tickSurvival(sv: SurvivalState, dt: number, climate: string): string | null {
	if (!sv.enabled) return null;
	sv.hunger = Math.max(0, sv.hunger - dt * 0.12);
	sv.thirst = Math.max(0, sv.thirst - dt * 0.18);
	sv.lanternOil = Math.max(0, sv.lanternOil - dt * 0.08);
	const targetTemp = climate === 'frost' ? -30 : climate === 'ash' ? 35 : 0;
	sv.temp += (targetTemp - sv.temp) * Math.min(1, dt * 0.05);
	if (sv.hunger < 15) return 'Survival: You are starving! Eat cooked food [V].';
	if (sv.thirst < 15) return 'Survival: Parched! Drink a potion or visit an Inn.';
	return null;
}

/** Milestone #32: Walkable 3D Prison Break Sandbox Map */
export function genPrisonMap(): { map: GameMap; spawn: { x: number; y: number } } {
	const W = 24;
	const H = 18;
	const t = new Uint8Array(W * H).fill(T.WALL);
	const ceil = new Float32Array(W * H).fill(2.4);
	const at = (x: number, y: number) => y * W + x;
	for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) t[at(x, y)] = T.FLOOR;
	// Cell block bars
	for (let x = 1; x < W - 1; x++) t[at(x, 6)] = x === 5 || x === 12 ? T.LOCKED_DOOR : T.PORTCULLIS;
	t[at(3, 2)] = T.BED;
	t[at(2, 4)] = T.HATCH; // Secret sewer escape tunnel!
	t[at(18, 12)] = T.LEVER;
	t[at(12, H - 1)] = T.EXIT;
	t[at(6, 10)] = T.TORCH;
	t[at(16, 10)] = T.TORCH;
	const map: GameMap = { w: W, h: H, t, ceil, kind: 'dungeon', theme: 'crypt', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 4, y: 3 } };
}
