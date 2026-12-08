// Places below the world: how underground, undersea and sky towns differ from surface ones,
// and the walkable caverns and sea floor between them.
import type { Look } from './looks';
import { RNG, hash } from './rng';
import type { Giant } from './scenery';
import { placeSites } from './sites';
import { T, isSolid, type DungeonDef, type GameMap, type Layer, type OverworldData, type Settlement } from './types';
import { ROAD_GAP, WILD_SCALE, WILD_WIN, type WildChunkData } from './wilderness';

/** smooth value noise, 0..1 */
function noise(seed: number, x: number, z: number, step: number): number {
	const gx = Math.floor(x / step);
	const gz = Math.floor(z / step);
	const fx = x / step - gx;
	const fz = z / step - gz;
	const v = (a: number, b: number) => (hash(seed, a, b) & 0xffff) / 65536;
	const sx = fx * fx * (3 - 2 * fx);
	const sz = fz * fz * (3 - 2 * fz);
	return (v(gx, gz) * (1 - sx) + v(gx + 1, gz) * sx) * (1 - sz) + (v(gx, gz + 1) * (1 - sx) + v(gx + 1, gz + 1) * sx) * sz;
}

const WALKWAYS = new Set<number>([T.PATH, T.PLAZA, T.BDOOR, T.GATE, T.HATCH, T.PORTAL, T.GRACE, T.BRIDGE]);

/** true when every doorway, gate and fixture can still be walked up to from the town centre */
export function allReachable(t: Uint8Array, w: number, h: number, targets: number[], elev: Float32Array, start: number): boolean {
	const seen = new Uint8Array(w * h);
	const queue = [start];
	seen[start] = 1;
	for (let i = 0; i < queue.length; i++) {
		const c = queue[i];
		for (const n of [c - 1, c + 1, c - w, c + w]) {
			if (n < 0 || n >= w * h || seen[n] || isSolid(t[n]) || elev[n] > elev[c] + 0.55) continue;
			seen[n] = 1;
			queue.push(n);
		}
	}
	return targets.every((k) => [k, k - 1, k + 1, k - w, k + w].some((n) => seen[n]));
}

/** reshapes the open ground of a finished town; streets, buildings and fixtures stay where they are */
export function shapeLayerTown(o: { t: Uint8Array; ceil: Float32Array; elev: Float32Array; w: number; h: number; layer: Layer; seed: number; targets: number[] }) {
	const { t, ceil, w, h, layer, seed } = o;
	const before = t.slice();
	const beforeCeil = ceil.slice();
	// tiles to the nearest walkway, capped
	const dist = new Uint8Array(w * h).fill(9);
	const queue: number[] = [];
	for (let i = 0; i < w * h; i++)
		if (WALKWAYS.has(t[i])) {
			dist[i] = 0;
			queue.push(i);
		}
	for (let i = 0; i < queue.length; i++) {
		const c = queue[i];
		if (dist[c] >= 8) continue;
		for (const n of [c - 1, c + 1, c - w, c + w]) {
			if (n < 0 || n >= w * h || dist[n] <= dist[c] + 1) continue;
			dist[n] = dist[c] + 1;
			queue.push(n);
		}
	}
	for (let y = 1; y < h - 1; y++) {
		for (let x = 1; x < w - 1; x++) {
			const i = y * w + x;
			const k = t[i];
			if (k !== T.GRASS && k !== T.TREE && k !== T.HEDGE && k !== T.BOULDER) continue;
			const far = dist[i];
			const n = noise(seed, x, y, 5);
			const r = (hash(seed, 'p', x, y) & 1023) / 1023;
			if (layer === 'deep') {
				// rock crowds in on the streets; what is left is cave floor lit by crystals
				if (far >= 2 && n > 0.46) {
					t[i] = T.CITY_WALL;
					ceil[i] = 1.2 + noise(seed + 5, x, y, 4) * 4.5;
				} else t[i] = far >= 2 && r < 0.06 ? T.CRYSTAL : far >= 2 && r < 0.09 ? T.PILLAR : T.ALLEY;
			} else if (layer === 'sea') {
				t[i] = far >= 2 && n > 0.58 ? T.CORAL : far >= 2 && n < 0.34 && r < 0.55 ? T.KELP : far >= 2 && r < 0.05 ? T.BOULDER : T.SAND;
			} else if (far >= 3 && n > 0.4) {
				// open sky between the quarters
				t[i] = T.SKY_VOID;
			}
		}
	}
	if (!allReachable(t, w, h, o.targets, o.elev, (h >> 1) * w + (w >> 1))) {
		// keep the town playable: drop the solid additions
		for (let i = 0; i < w * h; i++) {
			if (t[i] !== before[i] && isSolid(t[i])) {
				t[i] = before[i];
				ceil[i] = beforeCeil[i];
			}
		}
	}
}

/** a window of cavern or sea floor; the cart roads of the surface grid run through both as tunnels and causeways */
export function genLayerChunk(world: OverworldData, centerWX: number, centerWZ: number, layer: 'deep' | 'sea', depth = 1): WildChunkData {
	const W = WILD_WIN;
	const ox = Math.floor(centerWX) - (W >> 1);
	const oz = Math.floor(centerWZ) - (W >> 1);
	const t = new Uint8Array(W * W);
	const elev = new Float32Array(W * W);
	const ceil = new Float32Array(W * W).fill(1.8);
	const seed = layer === 'deep' && depth > 1 ? hash(world.seed, layer, depth) : hash(world.seed, layer);
	// cells the export marks as solid are crowded with rock (the roads still run through)
	const mask = layer === 'deep' ? world.layerInfo?.find((l) => l.kind === 'deep' && l.depth === depth)?.open : undefined;
	const solidCell = (wx: number, wz: number) => !!mask && mask[Math.floor(wz / WILD_SCALE) * world.w + Math.floor(wx / WILD_SCALE)] === '0';
	const deep = layer === 'deep';
	for (let y = 0; y < W; y++) {
		for (let x = 0; x < W; x++) {
			const wx = ox + x;
			const wz = oz + y;
			const i = y * W + x;
			const road = Math.abs(wx % ROAD_GAP) <= 1 || Math.abs(wz % ROAD_GAP) <= 1;
			const broad = noise(seed, wx, wz, 15);
			const fine = noise(seed + 3, wx, wz, 5);
			const r = (hash(seed, 'p', wx, wz) & 4095) / 4095;
			if (road) t[i] = T.PATH;
			else if (deep) {
				const open = broad * 0.7 + fine * 0.3;
				if (open > (solidCell(wx, wz) ? 0.36 : 0.53)) {
					t[i] = T.CITY_WALL;
					ceil[i] = 1.6 + noise(seed + 9, wx, wz, 6) * 5.5;
				} else if (open < 0.27) t[i] = T.WATER;
				else t[i] = r < 0.018 ? T.CRYSTAL : r < 0.028 ? T.PILLAR : r < 0.034 ? T.BOULDER : T.ALLEY;
			} else {
				elev[i] = Math.round(Math.max(0, broad * 2.2 - 0.9) * 4) / 4;
				t[i] = fine > 0.7 ? T.CORAL : broad < 0.38 && r < 0.4 ? T.KELP : r > 0.988 ? T.BOULDER : r > 0.984 ? T.CRYSTAL : r > 0.981 ? T.CRATE : T.SAND;
			}
			// causeways stay level enough to walk
			if (road) elev[i] = 0;
		}
	}
	// no step beside a road is too tall to climb
	for (let pass = 0; pass < 6; pass++)
		for (let i = W; i < W * W - W; i++) elev[i] = Math.min(elev[i], Math.min(elev[i - 1], elev[i + 1], elev[i - W], elev[i + W]) + 0.5);

	let near: { s: Settlement; dist: number } | null = null;
	for (const s of world.settlements) {
		if (s.layer !== layer || (layer === 'deep' && (s.depth ?? 1) !== depth)) continue;
		const d = Math.hypot(s.x * WILD_SCALE - centerWX, s.y * WILD_SCALE - centerWZ);
		if (!near || d < near.dist) near = { s, dist: Math.round(d) };
	}
	if (near && near.dist < WILD_WIN) {
		const lx = near.s.x * WILD_SCALE - ox;
		const lz = near.s.y * WILD_SCALE - oz;
		const r = near.s.kind === 'city' ? 5 : 4;
		if (lx > -r - 2 && lz > -r - 2 && lx < W + r + 1 && lz < W + r + 1) {
			for (let dy = -r - 1; dy <= r + 1; dy++)
				for (let dx = -r - 1; dx <= r + 1; dx++) {
					if (lx + dx < 0 || lz + dy < 0 || lx + dx >= W || lz + dy >= W) continue;
					const i = (lz + dy) * W + lx + dx;
					const edge = Math.max(Math.abs(dx), Math.abs(dy));
					elev[i] = 0;
					ceil[i] = 2.4;
					t[i] = edge === r ? (dx === 0 || dy === 0 ? T.GATE : T.CITY_WALL) : edge < r && edge > 1 && (dx + dy) % 2 === 0 ? T.BWALL7 : T.PATH;
				}
		}
	}

	const look: Look = deep ? (noise(seed + 21, centerWX, centerWZ, 90) > 0.5 ? 'crystal' : 'fungal') : 'forest';
	const giants: Giant[] = [];
	const CELL = 36;
	for (let gz = Math.floor((oz - 100) / CELL); gz <= Math.floor((oz + W + 100) / CELL); gz++) {
		for (let gx = Math.floor((ox - 100) / CELL); gx <= Math.floor((ox + W + 100) / CELL); gx++) {
			const rng = new RNG(hash(seed, 'giant', gx, gz));
			if (!rng.chance(0.4)) continue;
			const x = gx * CELL + rng.int(6, CELL - 7) - ox;
			const z = gz * CELL + rng.int(6, CELL - 7) - oz;
			const inside = x > 3 && z > 3 && x < W - 4 && z < W - 4;
			if (inside) {
				const cells: number[] = [];
				for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) cells.push((z + dz) * W + x + dx);
				if (cells.some((i) => t[i] === T.PATH || t[i] === T.GATE || t[i] === T.BWALL7)) continue;
				for (const i of cells) t[i] = T.COLOSSUS;
			}
			giants.push({ x: x + 0.5, z: z + 0.5, r: rng.range(1.1, 2.4), kind: deep ? rng.pick(['mushroom', 'crystal', 'spire']) : rng.pick(['crystal', 'rock', 'spire']), seed: hash(seed, gx, gz) });
		}
	}

	const found = placeSites(world, { t, elev, size: W, ox, oz, look, sandy: !deep, layer });
	giants.push(...found.giants);

	const map: GameMap = {
		w: W,
		h: W,
		t,
		elev,
		ceil,
		kind: 'wilderness',
		theme: 'wild',
		explored: new Uint8Array(W * W).fill(1),
		paving: { street: deep ? 'f_ruin' : 'cobble_plaza', plaza: 'f_crypt', alley: 'f_cave' },
	};
	return { map, ox, oz, climate: deep ? 'highland' : 'temperate', look, giants, sites: found.sites, nearSettlement: near, nearDungeon: null as { d: DungeonDef; dist: number } | null };
}
