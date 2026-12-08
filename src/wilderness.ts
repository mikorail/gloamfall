import { hash } from './rng';
import { genLayerChunk } from './layers';
import { placeSites, type Site } from './sites';
import { PALETTES, lookAt, type Look } from './looks';
import type { Giant } from './scenery';
import { T, type Climate, type DungeonDef, type GameMap, type OverworldData, type Settlement } from './types';

/**
 * Seamless streaming 3D wilderness engine.
 * Maps overworld province coordinates (1 overworld unit = 64 world tiles) into
 * deterministically streamed 64x64 chunks centered on the player.
 */
export const WILD_SCALE = 64;
export const WILD_WIN = 80;
/** spacing of the cart roads; half a parasang, so every window has one running through it */
export const ROAD_GAP = 32;

export interface WildChunkData {
	look: Look;
	giants: Giant[];
	sites?: Site[];
	/** railway rows and columns crossing this window, in map coordinates */
	rails?: { axis: 'x' | 'z'; at: number; key: number }[];
	map: GameMap;
	ox: number; // world tile origin X
	oz: number; // world tile origin Z
	climate: Climate;
	nearSettlement: { s: Settlement; dist: number } | null;
	nearDungeon: { d: DungeonDef; dist: number } | null;
}

function noise2(seed: number, x: number, z: number): number {
	const n = hash(seed, x, z);
	return (n & 0xffff) / 65536;
}

function smoothOctave(seed: number, wx: number, wz: number, step: number): number {
	const gx = Math.floor(wx / step);
	const gz = Math.floor(wz / step);
	const fx = (wx - gx * step) / step;
	const fz = (wz - gz * step) / step;
	const a = noise2(seed, gx, gz);
	const b = noise2(seed, gx + 1, gz);
	const c = noise2(seed, gx, gz + 1);
	const d = noise2(seed, gx + 1, gz + 1);
	return (a * (1 - fx) + b * fx) * (1 - fz) + (c * (1 - fx) + d * fx) * fz;
}

/** Multi-octave dramatic rolling hills, cliff ridges, valleys & peaks (0..3.5m ups & downs!) */
function smoothElev(seed: number, wx: number, wz: number): number {
	const broad = smoothOctave(seed, wx, wz, 16) * 2.4;
	const mid = smoothOctave(seed + 71, wx, wz, 7) * 0.95;
	const detail = smoothOctave(seed + 193, wx, wz, 3) * 0.3;
	const raw = Math.max(0, broad + mid + detail - 0.55);
	return Math.round(raw * 4) * 0.25;
}

export function genWildChunk(world: OverworldData, centerWX: number, centerWZ: number, layer?: 'deep' | 'sea', depth?: number): WildChunkData {
	if (layer) return genLayerChunk(world, centerWX, centerWZ, layer, depth);
	const ox = Math.floor(centerWX) - (WILD_WIN >> 1);
	const oz = Math.floor(centerWZ) - (WILD_WIN >> 1);
	const W = WILD_WIN;
	const H = WILD_WIN;
	const t = new Uint8Array(W * H).fill(T.GRASS);
	const elev = new Float32Array(W * H);

	const cellAt = (wx: number, wz: number) => {
		const cx = Math.max(0, Math.min(world.w - 1, Math.floor(wx / WILD_SCALE)));
		const cy = Math.max(0, Math.min(world.h - 1, Math.floor(wz / WILD_SCALE)));
		return cy * world.w + cx;
	};
	const owX = Math.max(0, Math.min(world.w - 1, Math.floor(centerWX / WILD_SCALE)));
	const owY = Math.max(0, Math.min(world.h - 1, Math.floor(centerWZ / WILD_SCALE)));
	const climate: Climate = world.climates[owY * world.w + owX] ?? 'temperate';
	/** how far a province cell stands above the sea */
	const rise = (cx: number, cy: number) => (world.heights ? Math.max(0, Math.min(2.5, ((world.heights[cellAt(cx * WILD_SCALE, cy * WILD_SCALE)] ?? 25) - 20) / 28)) : 0);
	// blended between cell centres, so that no cliff stands along a province border
	const baseRise = (wx: number, wz: number) => {
		const gx = wx / WILD_SCALE - 0.5;
		const gz = wz / WILD_SCALE - 0.5;
		const x0 = Math.floor(gx);
		const z0 = Math.floor(gz);
		const fx = gx - x0;
		const fz = gz - z0;
		return (rise(x0, z0) * (1 - fx) + rise(x0 + 1, z0) * fx) * (1 - fz) + (rise(x0, z0 + 1) * (1 - fx) + rise(x0 + 1, z0 + 1) * fx) * fz;
	};

	for (let y = 0; y < H; y++) {
		for (let x = 0; x < W; x++) {
			const wx = ox + x;
			const wz = oz + y;
			const i = y * W + x;
			const owIdx = cellAt(wx, wz);
			const climate: Climate = world.climates[owIdx] ?? 'temperate';
			const hasRfRoad = (world.roads?.[owIdx] ?? 0) > 0;
			const hasRfRiver = (world.rivers?.[owIdx] ?? 0) > 0;
			const rfBiome = world.biomes ? (world.biomes[owIdx] ?? 6) : -1;
			const isOcean = !!world.heights && (world.heights[owIdx] ?? 25) < 20;
			const e = isOcean ? 0 : Math.round((smoothElev(world.seed, wx, wz) + baseRise(wx, wz) * 0.65) * 4) / 4;
			elev[i] = e;
			const r = noise2(world.seed + 17, wx, wz);
			if (isOcean) {
				// True Realmforge open sea with scattered coral/kelp & tropical sandy islets!
				t[i] = r > 0.96 ? T.CORAL : r > 0.92 ? T.KELP : r > 0.89 ? T.SAND : T.WATER;
				continue;
			}
			// Basin Lakes (wide natural lakes in low valleys)
			const isLake = e <= 0.25 && smoothOctave(world.seed + 311, wx, wz, 22) < 0.24;
			// Winding procedural river channel curving across the valley + Realmforge rivers
			const riverCurve = Math.sin(wx * 0.09 + world.seed * 0.01) * 8 + Math.cos(wz * 0.07) * 5;
			const isRiver =
				Math.abs(((wz + riverCurve) % 52 + 52) % 52 - 26) < 2.2 ||
				(hasRfRiver && Math.abs((wx - wz) % 24) <= 2);

			// Dirt roads along major grid lines or Realmforge road parasangs
			if (Math.abs(wx % ROAD_GAP) <= 1 || Math.abs(wz % ROAD_GAP) <= 1 || (hasRfRoad && Math.abs((wx + wz) % 28) <= 1)) {
				t[i] = isRiver || isLake ? T.BRIDGE : T.PATH;
			} else if (isRiver || isLake) {
				if (climate === 'mire' || rfBiome === 12) t[i] = r < 0.55 ? T.POISON_WATER : T.WATER;
				else if (climate === 'frost' || rfBiome === 11) t[i] = T.ICE;
				else if (climate === 'ash') t[i] = T.LAVA;
				else t[i] = T.WATER;
			} else if (climate === 'desert') {
				// Dunes with scattered rocks and the odd tree
				t[i] = r < 0.02 ? T.TREE : r > 0.975 ? T.BOULDER : r > 0.968 ? T.PILLAR : T.SAND;
			} else if (climate === 'mire' || rfBiome === 12) {
				// Swamps & Poisonous Bogs
				t[i] = e <= 0.5 && r < 0.26 ? T.POISON_WATER : e <= 0.5 && r < 0.4 ? T.WATER : r < 0.12 ? T.TREE : T.GRASS;
			} else if (climate === 'frost' || rfBiome === 10 || rfBiome === 11) {
				// Tundra, Snowy Pine Forests & Icy Keeps
				t[i] = r < 0.32 ? T.ICE : r < 0.44 ? T.TREE : r > 0.985 ? T.PILLAR : r > 0.97 ? T.CRYSTAL : T.GRASS;
			} else if (climate === 'ash' || rfBiome === 1) {
				// Volcano Calderas, Lava Flows & Hot Deserts
				const isVolcano = climate === 'ash' && e >= 2.0;
				t[i] = isVolcano && r < 0.35 ? T.LAVA : e <= 0.5 && r < 0.12 ? T.LAVA : rfBiome === 1 ? (r < 0.03 ? T.TREE : T.SAND) : r < 0.04 ? T.TREE : r > 0.97 ? T.CRYSTAL : T.GRASS;
			} else if (rfBiome === 5 || rfBiome === 7) {
				// Tropical Jungles & Palm Beaches
				t[i] = e <= 0.25 ? T.SAND : r < 0.16 ? T.TREE : r > 0.97 ? T.HEDGE : T.GRASS;
			} else if (r < (climate === 'temperate' || rfBiome === 8 ? 0.1 : 0.05)) {
				t[i] = T.TREE;
			} else if (r > 0.982) {
				t[i] = T.BOULDER;
			} else if (r > 0.974 && (climate === 'temperate' || climate === 'highland')) {
				t[i] = T.HEDGE;
			} else if (r > 0.97 && e >= 2.25) {
				t[i] = T.CRYSTAL;
			} else if (r > 0.996) {
				t[i] = T.RUNESTONE; // Skyrim-style Standing Runestone / Word Wall
			}
		}
	}

	// Cascading 3D Waterfalls wherever a river/stream drops over an elevation cliff!
	for (let y = 1; y < H - 1; y++) {
		for (let x = 1; x < W - 1; x++) {
			const i = y * W + x;
			if (t[i] !== T.WATER) continue;
			const e = elev[i];
			const minN = Math.min(elev[(y - 1) * W + x], elev[(y + 1) * W + x], elev[y * W + (x - 1)], elev[y * W + (x + 1)]);
			if (e - minN >= 0.5) {
				t[i] = T.WATERFALL;
			}
		}
	}

	// Find nearest settlement & dungeon in overworld coordinates
	const pxOw = centerWX / WILD_SCALE;
	const pzOw = centerWZ / WILD_SCALE;
	let nearS: { s: Settlement; dist: number } | null = null;
	for (const s of world.settlements) {
		if (s.layer) continue;
		const d = Math.hypot(s.x - pxOw, s.y - pzOw) * WILD_SCALE;
		if (!nearS || d < nearS.dist) nearS = { s, dist: Math.round(d) };
	}
	let nearD: { d: DungeonDef; dist: number } | null = null;
	for (const dng of world.dungeons) {
		if (dng.wildExit) continue;
		const d = Math.hypot((dng.x ?? 0) - pxOw, (dng.y ?? 0) - pzOw) * WILD_SCALE;
		if (!nearD || d < nearD.dist) nearD = { d: dng, dist: Math.round(d) };
	}

	/** lays one tile of a place that may hang over the rim, so that it never appears all at once */
	const lay = (x: number, y: number, v: number) => {
		if (x >= 0 && y >= 0 && x < W && y < H) t[y * W + x] = v;
	};
	// Place visible 3D settlement skyline (walls, towers, stalls, torches, banners & gate) when approaching on foot!
	if (nearS && nearS.dist < W) {
		const lx = Math.round(nearS.s.x * WILD_SCALE) - ox;
		const lz = Math.round(nearS.s.y * WILD_SCALE) - oz;
		const r = nearS.s.kind === 'city' ? 5 : nearS.s.kind === 'town' ? 4 : 3;
		if (lx > -r - 2 && lz > -r - 2 && lx < W + r + 1 && lz < H + r + 1) {
			for (let dy = -r; dy <= r; dy++) {
				for (let dx = -r; dx <= r; dx++) {
					const edge = Math.abs(dx) === r || Math.abs(dy) === r;
					let v: number;
					if (edge) v = dx === 0 || dy === 0 ? T.GATE : T.CITY_WALL;
					else if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) v = dx === 0 && dy === 0 ? T.FOUNTAIN : T.PATH;
					else if ((dx + dy) % 2 === 0) v = nearS.s.kind === 'city' ? T.BWALL7 : T.BWALL8;
					else v = T.PATH;
					lay(lx + dx, lz + dy, v);
				}
			}
			// Approach banners & torches outside the gate
			lay(lx - 1, lz + r + 1, T.TORCH);
			lay(lx + 1, lz + r + 1, T.BANNER);
		}
	}
	// Place visible 3D dungeon entrance ruins (pillars, torches & gate)
	if (nearD && nearD.dist < W) {
		const lx = Math.round((nearD.d.x ?? 0) * WILD_SCALE) - ox;
		const lz = Math.round((nearD.d.y ?? 0) * WILD_SCALE) - oz;
		lay(lx, lz, T.GATE);
		lay(lx - 1, lz, T.PILLAR);
		lay(lx + 1, lz, T.PILLAR);
		lay(lx - 1, lz + 1, T.TORCH);
		lay(lx + 1, lz + 1, T.TORCH);
	}
	// Wayside roadside landmarks (campfires, shrines, farm crates), one to each patch of country
	for (let gz = Math.floor(oz / 32); gz * 32 < oz + H; gz++) {
		for (let gx = Math.floor(ox / 32); gx * 32 < ox + W; gx++) {
			const waySeed = hash(world.seed, 'wayside', gx, gz);
			if (waySeed % 4) continue;
			const x = gx * 32 + 4 + ((waySeed >>> 4) % 24) - ox;
			const z = gz * 32 + 4 + ((waySeed >>> 12) % 24) - oz;
			if (x < 0 || z < 0 || x >= W || z >= H || (t[z * W + x] !== T.GRASS && t[z * W + x] !== T.PATH)) continue;
			t[z * W + x] = [T.GRACE, T.CAMPFIRE, T.STALL, T.CRATE][(waySeed >>> 20) & 3];
		}
	}

	const look = lookAt(world, owX, owY, climate);
	const looks = new Map<number, ReturnType<typeof lookAt>>();
	const lookOf = (wx: number, wz: number) => {
		const c = cellAt(wx, wz);
		let l = looks.get(c);
		if (!l) looks.set(c, (l = lookAt(world, c % world.w, Math.floor(c / world.w), world.climates[c] ?? 'temperate')));
		return l;
	};
	for (let i = 0; i < t.length; i++) {
		const wx = ox + (i % W);
		const wz = oz + Math.floor(i / W);
		const look = lookOf(wx, wz);
		const thick = look === 'forest' || look === 'jungle' || look === 'taiga' ? 0.12 : look === 'fungal' || look === 'crystal' ? 0.05 : 0;
		if (t[i] === T.GRASS && thick && noise2(world.seed + 901, wx, wz) < thick) t[i] = look === 'crystal' ? T.CRYSTAL : T.TREE;
		else if (t[i] === T.TREE && look === 'savanna' && noise2(world.seed + 902, wx, wz) < 0.6) t[i] = T.GRASS;
		else if (t[i] === T.GRASS && (look === 'highland' || look === 'moor') && noise2(world.seed + 903, wx, wz) < 0.025) t[i] = T.BOULDER;
	}

	// colossal trees and rocks, fixed to world coordinates so they can be seen long before they are reached
	const giants: Giant[] = [];
	const CELL = 44;
	const natural = new Set<number>([T.GRASS, T.SAND, T.TREE, T.BOULDER, T.ICE, T.CRYSTAL, T.HEDGE, T.PILLAR, T.RUNESTONE, T.COLOSSUS]);
	for (let gz = Math.floor((oz - 150) / CELL); gz <= Math.floor((oz + H + 150) / CELL); gz++) {
		for (let gx = Math.floor((ox - 150) / CELL); gx <= Math.floor((ox + W + 150) / CELL); gx++) {
			const seed = hash(world.seed, 'giant', gx, gz);
			if (seed % 100 >= 62) continue;
			const r = 1 + ((seed >>> 8) % 100) / 55;
			const x = gx * CELL + 8 + ((seed >>> 3) % (CELL - 16)) - ox;
			const z = gz * CELL + 8 + ((seed >>> 13) % (CELL - 16)) - oz;
			const kinds = PALETTES[lookOf(x + ox, z + oz)].giant;
			const reach = Math.ceil(r);
			const cells: number[] = [];
			let fits = true;
			for (let dz = -reach; dz <= reach; dz++)
				for (let dx = -reach; dx <= reach; dx++) {
					const px = Math.floor(x) + dx;
					const pz = Math.floor(z) + dz;
					if (px < 0 || pz < 0 || px >= W || pz >= H || Math.hypot(dx, dz) > r + 0.3) continue;
					if (!natural.has(t[pz * W + px])) fits = false;
					cells.push(pz * W + px);
				}
			// never astride a road, river or town
			if (!fits) continue;
			for (const i of cells) t[i] = T.COLOSSUS;
			giants.push({ x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5, r, kind: kinds[(seed >>> 20) % kinds.length], seed });
		}
	}

	// railways cross their cells a quarter of the way in, clear of the cart roads
	const rails: { axis: 'x' | 'z'; at: number; key: number }[] = [];
	for (const line of world.rail ?? []) {
		for (let n = 0; n < line.cells.length; n++) {
			const c = line.cells[n];
			const cx = c % world.w;
			const cy = Math.floor(c / world.w);
			const next = line.cells[n + 1] ?? line.cells[n - 1] ?? c;
			const alongX = Math.floor(next / world.w) === cy;
			const key = (alongX ? cy : cx) * WILD_SCALE + 16;
			const at = key - (alongX ? oz : ox);
			const from = (alongX ? cx : cy) * WILD_SCALE - (alongX ? ox : oz);
			if (at < 3 || at >= WILD_WIN - 3 || from >= WILD_WIN || from + WILD_SCALE <= 0) continue;
			for (let p = Math.max(0, from); p < Math.min(WILD_WIN, from + WILD_SCALE); p++) {
				const i = alongX ? at * W + p : p * W + at;
				if (t[i] === T.GATE || t[i] === T.CITY_WALL) continue;
				t[i] = T.RAIL;
				elev[i] = 0;
			}
			if (!rails.some((r) => r.at === at && r.axis === (alongX ? 'x' : 'z'))) rails.push({ axis: alongX ? 'x' : 'z', at, key });
		}
	}

	// after the railways, so a site never covers a track
	const found = placeSites(world, { t, elev, size: W, ox, oz, look, sandy: look === 'desert' });
	giants.push(...found.giants);

	const map: GameMap = {
		w: W,
		h: H,
		t,
		elev,
		kind: 'wilderness',
		theme: 'wild',
		origin: { x: ox, z: oz },
		explored: new Uint8Array(W * H).fill(1),
	};
	return { map, ox, oz, climate, look, giants, rails, sites: found.sites, nearSettlement: nearS, nearDungeon: nearD };
}
