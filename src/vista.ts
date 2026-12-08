// Describes what lies around a town or wilderness chunk, from the overworld, for the scenery builder.
import type { Look } from './looks';
import { hash } from './rng';
import type { Giant, Landmark, Vista } from './scenery';
import type { Climate, Layer, OverworldData } from './types';
import { WILD_SCALE } from './wilderness';

const SECTORS = 24;
const RELIEF: Record<Climate, number> = { temperate: 0.15, moor: 0.3, highland: 0.7, frost: 0.55, mire: 0.05, ash: 0.55, desert: 0.2 };
const REACH = 620;

function ring(world: OverworldData, ox: number, oy: number, climate: Climate): number[] {
	return Array.from({ length: SECTORS }, (_, s) => {
		const a = (s / SECTORS) * Math.PI * 2;
		let top = 0;
		let sea = 0;
		for (let d = 1; d <= 6; d++) {
			const x = Math.round(ox + Math.cos(a) * d);
			const y = Math.round(oy + Math.sin(a) * d);
			if (x < 0 || y < 0 || x >= world.w || y >= world.h) continue;
			if (world.heights) {
				const h = world.heights[y * world.w + x];
				if (h < 20 && d <= 3) sea++;
				top = Math.max(top, (h - 24) / 50);
			} else {
				const c = world.climates[y * world.w + x] ?? climate;
				top = Math.max(top, RELIEF[c] + ((hash(world.seed, 'peak', x >> 1, y >> 1) & 255) / 255) * 0.45);
			}
		}
		return sea >= 2 ? -1 : Math.max(0.05, Math.min(1, top));
	});
}

export function makeVista(
	world: OverworldData,
	at: {
		/** overworld cell the map sits in */
		x: number;
		y: number;
		/** world tile coordinate of the map's tile (0,0) */
		originX: number;
		originZ: number;
		w: number;
		h: number;
		look: Look;
		climate: Climate;
		layer?: Layer;
		giants: Giant[];
		seed: number;
	},
): Vista {
	const midX = at.w / 2;
	const midZ = at.h / 2;
	const clear = Math.hypot(at.w, at.h) / 2 + 14;
	const found: (Landmark & { d: number })[] = [];
	const put = (tx: number, ty: number, kind: Landmark['kind'], seed: number) => {
		const x = tx * WILD_SCALE - at.originX;
		const z = ty * WILD_SCALE - at.originZ;
		const d = Math.hypot(x - midX, z - midZ);
		const need = kind === 'city' ? clear + 16 : clear;
		if (d > need && d < REACH) found.push({ x, z, kind, seed, d });
	};
	for (const s of world.settlements) if (s.layer === at.layer && (s.kind === 'city' || s.kind === 'keep' || s.kind === 'town')) put(s.x, s.y, s.kind === 'city' ? 'city' : 'tower', s.seed);
	if (!at.layer) {
		for (const d of world.dungeons) if (!d.wildExit) put(d.x ?? 0, d.y ?? 0, 'dungeon', hash(world.seed, d.id));
		for (const wd of world.wonders ?? []) put(wd.x, wd.y, 'wonder', hash(world.seed, wd.id));
	}
	// several places can share a cell: keep one landmark per spot, nearest first
	const seen = new Set<string>();
	const landmarks = found
		.sort((a, b) => a.d - b.d)
		.filter((l) => {
			const key = `${Math.round(l.x / 40)},${Math.round(l.z / 40)}`;
			if (seen.has(key)) return false;
			seen.add(key);
			return true;
		})
		.slice(0, 16);
	// a lone watchtower or two so the horizon is never empty
	for (let i = 0; landmarks.length < 3 && i < 3; i++) {
		const h = hash(at.seed, 'watch', i);
		const a = ((h & 1023) / 1023) * Math.PI * 2;
		const d = clear + 40 + ((h >>> 10) % 160);
		landmarks.push({ x: midX + Math.cos(a) * d, z: midZ + Math.sin(a) * d, kind: 'tower', seed: h, d });
	}
	return { seed: at.seed, look: at.look, layer: at.layer, ring: ring(world, at.x, at.y, at.climate), landmarks, giants: at.giants, w: at.w, h: at.h };
}
