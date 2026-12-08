// Dresses an interior in its town's taste: surfaces, ceiling height, rugs, columns and clutter.
import type { InteriorData } from './interior';
import { allReachable } from './layers';
import { RNG, hash } from './rng';
import { T, type CultureDef } from './types';

const SURFACES: Record<string, [string[], string[]]> = {
	// walls, floors
	eastern: [['iwall', 'bwall2', 'door'], ['wood', 'cobble_plaza']],
	desert: [['f_ruin', 'bwall5', 'iwall'], ['sand_dune', 'cobble_plaza', 'carpet']],
	north: [['door', 'wood', 'iwall'], ['wood', 'f_cave', 'path']],
	round: [['iwall', 'f_cave', 'wood'], ['sand_dune', 'path', 'wood']],
	meso: [['ruin', 'f_ruin', 'city_wall'], ['f_crypt', 'f_ruin']],
	classic: [['city_wall', 'iwall', 'bwall6'], ['cobble_plaza', 'f_crypt', 'carpet']],
	strange: [['moss', 'cave_rock', 'f_crypt'], ['f_crypt', 'f_cave']],
	plain: [['iwall', 'iwall', 'bwall3', 'city_wall', 'ruin'], ['wood', 'wood', 'cobble_plaza', 'f_ruin']],
};
const FAMILY: Record<string, string> = {
	sinic: 'eastern', japonic: 'eastern', arabic: 'desert', persian: 'desert', mande: 'desert', ethiopic: 'desert', norse: 'north', celtic: 'north', slavic: 'north', inuit: 'north', steppe: 'round',
	bantu: 'round', yoruba: 'round', polynesian: 'round', sea: 'round', nahua: 'meso', maya: 'meso', andean: 'meso', latin: 'classic', hellenic: 'classic', indic: 'classic', eldritch: 'strange',
};

export function dressInterior(it: InteriorData, culture: CultureDef | undefined, key: string) {
	const rng = new RNG(hash('room', key));
	const { map } = it;
	const { w, h, t } = map;
	const elev = map.elev ?? new Float32Array(w * h);
	const [walls, floors] = SURFACES[FAMILY[culture?.sphere ?? ''] ?? 'plain'];
	map.roomTex = { wall: rng.pick(walls), floor: rng.pick(floors) };
	const lift = rng.range(-0.15, 0.7);
	if (map.ceil) for (let i = 0; i < map.ceil.length; i++) map.ceil[i] = Math.max(1.9, map.ceil[i] + lift);

	const before = t.slice();
	const ex = it.exit.x;
	const taken = (x: number, y: number) => it.npcs.some((n) => Math.abs(n.x - x - 0.5) < 1.2 && Math.abs(n.z - y - 0.5) < 1.2);
	/** plain floor, away from the doorway and from people */
	const free = (x: number, y: number) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && t[y * w + x] === T.FLOOR && !taken(x, y) && !(Math.abs(x - ex) <= 1 && y >= h - 4);
	const set = (x: number, y: number, v: number) => free(x, y) && (t[y * w + x] = v);

	// a rug in one of several shapes
	if (rng.chance(0.7) && h > 8) {
		const form = rng.int(0, 3);
		const cx = w >> 1;
		const cy = Math.floor(h * 0.6);
		for (let y = 2; y < h - 2; y++)
			for (let x = 2; x < w - 2; x++) {
				const dx = Math.abs(x - cx);
				const dy = Math.abs(y - cy);
				const on = form === 0 ? dx <= 2 && dy <= 1 : form === 1 ? dx + dy <= 3 : form === 2 ? dx <= 1 : Math.max(dx, dy) === 2;
				if (on && t[y * w + x] === T.FLOOR) t[y * w + x] = T.CARPET;
			}
	}
	// columns in wide rooms
	if (w >= 13 && rng.chance(0.5)) {
		const step = rng.int(2, 3);
		for (let y = 4; y < h - 3; y += step) for (const x of [3, w - 4]) set(x, y, T.PILLAR);
	}
	// things along the walls, in a mix this house favours
	const all = [T.CRATE, T.BOOKSHELF, T.TABLE, T.HEDGE, T.STATUE, T.TORCH, T.BANNER, T.CAMPFIRE];
	const mix = [rng.pick(all), rng.pick(all), rng.pick(all)];
	const rate = rng.range(0.12, 0.34);
	for (let y = 1; y < h - 1; y++)
		for (let x = 1; x < w - 1; x++) {
			if (!(x === 1 || x === w - 2 || y === 1 || y === h - 2) || !rng.chance(rate)) continue;
			set(x, y, rng.pick(mix));
		}
	const targets = [it.exit.y * w + it.exit.x];
	// keepers stand behind counters, so they only need to be near walkable floor
	const door = (it.exit.y - 1) * w + it.exit.x;
	if (!allReachable(t, w, h, targets, elev, door) || !it.npcs.every((n) => nearFloor(t, w, h, n.x, n.z, door, elev))) t.set(before);
}

/** whether some walkable tile within talking distance of (x,z) connects to the door */
function nearFloor(t: Uint8Array, w: number, h: number, x: number, z: number, door: number, elev: Float32Array): boolean {
	const around: number[] = [];
	for (let dy = -2; dy <= 2; dy++)
		for (let dx = -2; dx <= 2; dx++) {
			const tx = Math.floor(x) + dx;
			const ty = Math.floor(z) + dy;
			if (tx > 0 && ty > 0 && tx < w - 1 && ty < h - 1) around.push(ty * w + tx);
		}
	return around.some((k) => allReachable(t, w, h, [k], elev, door));
}
