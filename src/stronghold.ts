import { RNG, hash } from './rng';
import { T, type GameMap, type Settlement } from './types';

/**
 * Milestones #26 & #28:
 * - Live 3D Faction Sieges & Territory Wars (breached walls, clashing armies, commander assassination)
 * - Stronghold / Base Building & Settlement Founding (tile-by-tile structures, income, defense)
 */

export type StrongholdModule = 'walls' | 'forge' | 'library' | 'barracks' | 'turrets' | 'dock' | 'trophy_hall' | 'alchemy_lab';

export interface StrongholdState {
	claimed: boolean;
	name: string;
	settlementId: string;
	modules: StrongholdModule[];
	staff: string[];
	garrison: number;
	treasury: number;
	lastTaxDay: number;
	raidsRepelled: number;
}

export interface SiegeState {
	active: boolean;
	settlementId: string;
	attackerName: string;
	defenderName: string;
	commanderAlive: boolean;
	siegesWon: number;
}

export const STRONGHOLD_MODULES: Record<StrongholdModule, { label: string; cost: number; income: number; defense: number; desc: string }> = {
	walls: { label: 'Reinforced Curtain Walls', cost: 280, income: 0, defense: 25, desc: 'Stone battlements & iron gatehouse.' },
	forge: { label: 'Master Forge & Armory', cost: 240, income: 20, defense: 5, desc: 'Generates +20g/day & weapon smithing.' },
	library: { label: 'Arcane Library & Scriptorium', cost: 260, income: 15, defense: 0, desc: 'Generates +15g/day & Codex research.' },
	barracks: { label: 'Garrison Barracks', cost: 300, income: 0, defense: 30, desc: 'Houses +20 stronghold guards.' },
	turrets: { label: 'Ballista / Arc-Pylon Turrets', cost: 340, income: 0, defense: 35, desc: 'Automated perimeter fire against Blood Moon raids.' },
	dock: { label: 'Skyship & River Dock', cost: 360, income: 35, defense: 5, desc: 'Generates +35g/day from tradeways.' },
	trophy_hall: { label: 'Relic Trophy Hall & Museum', cost: 220, income: 18, defense: 0, desc: 'Displays Legendary Relics, Boss Heads & Fossils.' },
	alchemy_lab: { label: 'Alchemical & Gene Lab', cost: 250, income: 22, defense: 0, desc: 'Brews daily potions & mutagens.' },
};

export function initStronghold(): StrongholdState {
	return {
		claimed: false,
		name: 'Fort Dawnwatch',
		settlementId: 'gloamford',
		modules: [],
		staff: [],
		garrison: 6,
		treasury: 0,
		lastTaxDay: 1,
		raidsRepelled: 0,
	};
}

export function initSiege(): SiegeState {
	return {
		active: false,
		settlementId: '',
		attackerName: 'Iron Pact Vanguard',
		defenderName: 'City Garrison',
		commanderAlive: true,
		siegesWon: 0,
	};
}

export function collectStrongholdTaxes(sh: StrongholdState, day: number): number {
	if (!sh.claimed || day <= sh.lastTaxDay) return 0;
	const days = Math.min(30, day - sh.lastTaxDay);
	sh.lastTaxDay = day;
	let daily = 15 + sh.staff.length * 8;
	for (const m of sh.modules) daily += STRONGHOLD_MODULES[m].income;
	const total = daily * days;
	sh.treasury += total;
	return total;
}

/** Generate walkable 3D Stronghold map reflecting every constructed module! */
export function genStrongholdMap(sh: StrongholdState): { map: GameMap; spawn: { x: number; y: number } } {
	const W = 32;
	const H = 32;
	const t = new Uint8Array(W * H).fill(T.GRASS);
	const ceil = new Float32Array(W * H).fill(2.4);
	const at = (x: number, y: number) => y * W + x;

	// Outer perimeter (walls if built, trees otherwise)
	const wallT = sh.modules.includes('walls') ? T.CITY_WALL : T.TREE;
	for (let i = 0; i < W; i++) {
		t[at(i, 0)] = wallT;
		t[at(i, H - 1)] = wallT;
		t[at(0, i)] = wallT;
		t[at(W - 1, i)] = wallT;
	}
	// Central courtyard & road
	for (let y = 10; y <= 22; y++) for (let x = 10; x <= 22; x++) t[at(x, y)] = T.PATH;
	for (let y = 16; y < H - 1; y++) t[at(16, y)] = T.PATH;
	t[at(16, H - 1)] = T.EXIT;

	// Keep Hall
	for (let y = 5; y <= 10; y++) for (let x = 13; x <= 19; x++) t[at(x, y)] = T.BWALL7;
	t[at(16, 10)] = T.CARPET;
	t[at(16, 7)] = T.THRONE;
	t[at(16, 15)] = T.FOUNTAIN;
	t[at(14, 15)] = T.GRACE;

	// Built modules physically manifest in 3D!
	if (sh.modules.includes('forge')) {
		for (let y = 12; y <= 15; y++) for (let x = 4; x <= 8; x++) t[at(x, y)] = T.BWALL4;
		t[at(8, 14)] = T.CAMPFIRE;
	}
	if (sh.modules.includes('library')) {
		for (let y = 12; y <= 15; y++) for (let x = 23; x <= 27; x++) t[at(x, y)] = T.BWALL5;
		t[at(23, 14)] = T.BOOKSHELF;
	}
	if (sh.modules.includes('barracks')) {
		for (let y = 19; y <= 23; y++) for (let x = 4; x <= 8; x++) t[at(x, y)] = T.BWALL9;
		t[at(9, 21)] = T.BANNER;
	}
	if (sh.modules.includes('trophy_hall')) {
		for (let y = 19; y <= 23; y++) for (let x = 23; x <= 27; x++) t[at(x, y)] = T.BWALL7;
		t[at(22, 20)] = T.STATUE;
		t[at(22, 22)] = T.STATUE;
	}
	if (sh.modules.includes('turrets')) {
		t[at(3, 3)] = T.PILLAR;
		t[at(W - 4, 3)] = T.PILLAR;
		t[at(3, H - 4)] = T.PILLAR;
		t[at(W - 4, H - 4)] = T.PILLAR;
	}
	if (sh.modules.includes('dock')) {
		for (let x = 12; x <= 20; x++) t[at(x, 2)] = T.WATER;
		t[at(16, 3)] = T.BRIDGE;
	}
	if (sh.modules.includes('alchemy_lab')) {
		t[at(11, 11)] = T.CRYSTAL;
		t[at(21, 11)] = T.CRYSTAL;
	}

	const map: GameMap = { w: W, h: H, t, ceil, kind: 'town', theme: 'town', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 16, y: 27 } };
}

/** Milestone #26: Generate live 3D Siege Battlefield outside a contested city */
export function genSiegeMap(settlement: Settlement): {
	map: GameMap;
	spawn: { x: number; y: number };
	commanderPos: { x: number; y: number };
	enemySpawns: { x: number; y: number }[];
} {
	const W = 40;
	const H = 36;
	const rng = new RNG(hash('siege', settlement.id));
	const t = new Uint8Array(W * H).fill(T.GRASS);
	const ceil = new Float32Array(W * H).fill(2.8);
	const at = (x: number, y: number) => y * W + x;

	// Perimeter
	for (let x = 0; x < W; x++) {
		t[at(x, 0)] = T.CITY_WALL;
		t[at(x, H - 1)] = T.TREE;
	}
	for (let y = 0; y < H; y++) {
		t[at(0, y)] = T.TREE;
		t[at(W - 1, y)] = T.TREE;
	}
	// Breached City Wall across y = 14
	for (let x = 1; x < W - 1; x++) {
		if (Math.abs(x - 20) <= 3 || Math.abs(x - 10) <= 1) t[at(x, 14)] = T.PATH; // breaches!
		else t[at(x, 14)] = T.CITY_WALL;
	}
	// Siege fires, barricades & banners
	for (let i = 0; i < 16; i++) {
		const bx = rng.int(4, W - 5);
		const by = rng.int(6, H - 6);
		if (by !== 14) t[at(bx, by)] = rng.pick([T.CRATE, T.CAMPFIRE, T.BANNER, T.BOULDER]);
	}
	t[at(20, H - 2)] = T.EXIT;

	const enemySpawns: { x: number; y: number }[] = [];
	for (let i = 0; i < 8; i++) {
		enemySpawns.push({ x: rng.int(8, W - 9), y: rng.int(6, 20) });
	}
	const map: GameMap = { w: W, h: H, t, ceil, kind: 'arena', theme: 'town', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 20, y: H - 4 }, commanderPos: { x: 20, y: 7 }, enemySpawns };
}
