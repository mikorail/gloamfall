import { RNG, hash } from './rng';
import { T, type GameMap, type Settlement } from './types';

export interface CommodityDef {
	id: string;
	name: string;
	base: number;
	contraband?: boolean;
	desc: string;
}

export const COMMODITIES: CommodityDef[] = [
	{ id: 'silk', name: 'Saffron Silk', base: 45, desc: 'Fine Ashlander textiles prized in frost & temperate cities.' },
	{ id: 'spice', name: 'Ember Spice', base: 38, desc: 'Rare culinary & alchemy spice.' },
	{ id: 'iron', name: 'Dwarven Ingots', base: 32, desc: 'Heavy forge-ready metal.' },
	{ id: 'ivory', name: 'Mammoth Ivory', base: 65, desc: 'Carved northern tusks.' },
	{ id: 'amber', name: 'Bog Amber', base: 42, desc: 'Fossilized resin from mirelands.' },
	{ id: 'wine', name: 'Vintage Hearthwine', base: 28, desc: 'High-demand tavern stock.' },
	{ id: 'pearl', name: 'Abyssal Pearls', base: 72, desc: 'Harvested from underwater reefs and trenches.' },
	{ id: 'moondust', name: 'Moon-Dust', base: 85, contraband: true, desc: 'Illicit underworld narcotic—high profit, risks Watch bounty!' },
	{ id: 'voidsalt', name: 'Void-Salt', base: 95, contraband: true, desc: 'Forbidden arcane catalyst prized by conspirators.' },
];

export function commodityPrice(seed: number, s: Settlement | undefined, id: string, day: number): number {
	const c = COMMODITIES.find((x) => x.id === id) ?? COMMODITIES[0];
	const h = (hash(seed, 'price', s?.id ?? 'gloamford', id, Math.floor(day / 3)) & 0xff) / 255;
	let mult = 0.65 + h * 0.75;
	if (id === 'ivory' && s?.climate === 'frost') mult *= 0.7;
	if (id === 'silk' && s?.climate === 'ash') mult *= 0.7;
	if (id === 'amber' && s?.climate === 'mire') mult *= 0.7;
	if (id === 'pearl' && s?.port) mult *= 0.75;
	return Math.max(8, Math.round(c.base * mult));
}

export interface SecretOrgState {
	joined: boolean;
	rank: number;
	rep: number;
	contractsDone: number;
}

export interface TreasureMap {
	id: string;
	name: string;
	region: string;
	wx: number;
	wy: number;
	found: boolean;
	clue: string;
}

export interface CaravanContract {
	id: string;
	fromId: string;
	toId: string;
	toName: string;
	goods: string;
	pay: number;
	done: boolean;
}

export interface UnderworldState {
	ashenHand: SecretOrgState; // Dark Brotherhood
	conclave: SecretOrgState; // Conspiracy Org
	arenaWins: number;
	arenaRank: string;
	cargo: Record<string, number>;
	hasSkyship: boolean;
	poisonCharges: number;
	treasureMaps: TreasureMap[];
	dossiers: string[];
	caravan: CaravanContract | null;
}

export const ASHEN_RANKS = ['Uninitiated', 'Listener', 'Silencer', 'Nightblade', 'Executioner', 'Night Sovereign'];
export const CONCLAVE_RANKS = ['Outsider', 'Whisper', 'Informant', 'Broker', 'Puppeteer', 'Grand Conspirator'];
export const ARENA_RANKS = ['Pit Dog', 'Brawler', 'Gladiator', 'Myrmidon', 'Champion', 'Grand Champion'];

export function initUnderworld(): UnderworldState {
	return {
		ashenHand: { joined: false, rank: 0, rep: 0, contractsDone: 0 },
		conclave: { joined: false, rank: 0, rep: 0, contractsDone: 0 },
		arenaWins: 0,
		arenaRank: ARENA_RANKS[0],
		cargo: {},
		hasSkyship: false,
		poisonCharges: 0,
		treasureMaps: [],
		dossiers: [],
		caravan: null,
	};
}

/** City Sewers & Underdark network beneath any settlement */
export function genSewer(seed: number): { map: GameMap; spawn: { x: number; y: number }; exit: { x: number; y: number } } {
	const W = 36;
	const H = 36;
	const rng = new RNG(hash(seed, 'sewer'));
	const t = new Uint8Array(W * H).fill(T.WALL);
	const elev = new Float32Array(W * H);
	const ceil = new Float32Array(W * H).fill(2.4);
	const at = (x: number, y: number) => y * W + x;

	for (let y = 4; y < H - 4; y++) {
		t[at(17, y)] = T.FLOOR;
		t[at(18, y)] = T.WATER;
		t[at(19, y)] = T.FLOOR;
	}
	for (let x = 4; x < W - 4; x++) {
		t[at(x, 17)] = T.FLOOR;
		t[at(x, 18)] = T.WATER;
		t[at(x, 19)] = T.FLOOR;
	}
	const carveRoom = (rx: number, ry: number, rw: number, rh: number) => {
		for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) t[at(x, y)] = T.FLOOR;
	};
	carveRoom(4, 14, 7, 8); // West: Ashen Hand (Dark Brotherhood) Sanctuary
	carveRoom(25, 14, 7, 8); // East: Veiled Conclave Chamber
	carveRoom(14, 26, 8, 6); // South: Smuggler Vault
	t[at(11, 17)] = T.REINFORCED_DOOR; // Indestructible door!
	t[at(24, 17)] = T.LOCKED_DOOR;
	t[at(18, 25)] = T.SECRET_WALL;

	t[at(17, 5)] = T.LADDER; // Climbable ladder back to city streets
	if (rng.chance(0.5)) t[at(19, 12)] = T.TRAP;

	const map: GameMap = { w: W, h: H, t, elev, ceil, kind: 'sewer', theme: 'water', explored: new Uint8Array(W * H) };
	return { map, spawn: { x: 17, y: 6 }, exit: { x: 17, y: 5 } };
}

/** Floating Sky-Islands above the clouds (Skyworld!) */
export function genSkyworld(seed: number): { map: GameMap; spawn: { x: number; y: number }; portal: { x: number; y: number } } {
	const W = 44;
	const H = 44;
	const rng = new RNG(hash(seed, 'skyworld'));
	const t = new Uint8Array(W * H).fill(T.SKY_VOID);
	const elev = new Float32Array(W * H);
	const at = (x: number, y: number) => y * W + x;

	const islands = [
		{ cx: 10, cy: 22, r: 6, e: 0.5 },
		{ cx: 22, cy: 22, r: 7, e: 1.0 },
		{ cx: 34, cy: 22, r: 6, e: 1.5 },
		{ cx: 22, cy: 10, r: 6, e: 1.25 },
		{ cx: 22, cy: 34, r: 6, e: 0.75 },
	];
	for (const isl of islands) {
		for (let y = isl.cy - isl.r; y <= isl.cy + isl.r; y++)
			for (let x = isl.cx - isl.r; x <= isl.cx + isl.r; x++) {
				if (Math.hypot(x - isl.cx, y - isl.cy) <= isl.r + (rng.next() - 0.5)) {
					t[at(x, y)] = T.FLOOR;
					elev[at(x, y)] = isl.e;
				}
			}
	}
	for (let x = 15; x <= 29; x++) {
		if (t[at(x, 22)] === T.SKY_VOID) {
			t[at(x, 22)] = T.BRIDGE;
			elev[at(x, 22)] = 1.0;
		}
	}
	for (let y = 15; y <= 29; y++) {
		if (t[at(22, y)] === T.SKY_VOID) {
			t[at(22, y)] = T.BRIDGE;
			elev[at(22, y)] = 1.0;
		}
	}
	t[at(10, 22)] = T.PORTAL;

	const map: GameMap = { w: W, h: H, t, elev, kind: 'sky', theme: 'sky', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 11, y: 22 }, portal: { x: 10, y: 22 } };
}

/** 3D Underwater Reefs, Kelp Forest & Drowned Ruins */
export function genUnderwater(seed: number): { map: GameMap; spawn: { x: number; y: number } } {
	const W = 40;
	const H = 40;
	const rng = new RNG(hash(seed, 'underwater'));
	const t = new Uint8Array(W * H).fill(T.WATER);
	const elev = new Float32Array(W * H);
	const at = (x: number, y: number) => y * W + x;

	for (let i = 0; i < W; i++) {
		t[at(i, 0)] = T.CORAL;
		t[at(i, H - 1)] = T.CORAL;
		t[at(0, i)] = T.CORAL;
		t[at(W - 1, i)] = T.CORAL;
	}
	for (let y = 2; y < H - 2; y++)
		for (let x = 2; x < W - 2; x++) {
			const r = rng.next();
			elev[at(x, y)] = Math.round(rng.next() * 3) * 0.25;
			if (r < 0.08) t[at(x, y)] = T.CORAL;
			else if (r < 0.2) t[at(x, y)] = T.KELP;
		}
	// Drowned temple center
	for (let y = 16; y <= 24; y++) for (let x = 16; x <= 24; x++) t[at(x, y)] = T.FLOOR;
	t[at(5, 5)] = T.LADDER; // Anchor line back up to ship / surface!

	const map: GameMap = { w: W, h: H, t, elev, kind: 'underwater', theme: 'underwater', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 6, y: 6 } };
}

/** 3D Ship-to-Ship Boarding Deck Arena */
export function genShipBoard(): { map: GameMap; spawn: { x: number; y: number } } {
	const W = 28;
	const H = 20;
	const t = new Uint8Array(W * H).fill(T.WATER);
	const elev = new Float32Array(W * H);
	const at = (x: number, y: number) => y * W + x;
	// Player ship (west) + Pirate ship (east) lashed by 2 gangplanks!
	for (let y = 4; y <= 15; y++) {
		for (let x = 3; x <= 10; x++) { t[at(x, y)] = T.DECK; elev[at(x, y)] = 0.5; }
		for (let x = 17; x <= 24; x++) { t[at(x, y)] = T.DECK; elev[at(x, y)] = 0.5; }
	}
	for (let x = 11; x <= 16; x++) {
		t[at(x, 7)] = T.BRIDGE; elev[at(x, 7)] = 0.5;
		t[at(x, 12)] = T.BRIDGE; elev[at(x, 12)] = 0.5;
	}
	t[at(4, 10)] = T.EXIT; // Helm: return to harbor
	const map: GameMap = { w: W, h: H, t, elev, kind: 'ship', theme: 'town', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 6, y: 10 } };
}

/** 3D Gladiator Arena pit */
export function genArena(): { map: GameMap; spawn: { x: number; y: number } } {
	const W = 22;
	const H = 22;
	const t = new Uint8Array(W * H).fill(T.PATH);
	const ceil = new Float32Array(W * H).fill(2.8);
	const at = (x: number, y: number) => y * W + x;
	for (let i = 0; i < W; i++) {
		t[at(i, 0)] = T.CITY_WALL;
		t[at(i, H - 1)] = T.CITY_WALL;
		t[at(0, i)] = T.CITY_WALL;
		t[at(W - 1, i)] = T.CITY_WALL;
	}
	t[at(11, H - 1)] = T.EXIT;
	const map: GameMap = { w: W, h: H, t, ceil, kind: 'arena', theme: 'town', explored: new Uint8Array(W * H).fill(1) };
	return { map, spawn: { x: 11, y: H - 3 } };
}
