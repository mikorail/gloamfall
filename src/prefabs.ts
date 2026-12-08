// Set pieces laid into a finished dungeon floor: culture rooms, a rune puzzle and a mini-boss.
// Everything draws from its own random stream, so the floor's original contents never move.
import type { EntDef, FloorData } from './dungeon';
import { MONSTERS, POOLS } from './monsters';
import { RNG, hash } from './rng';
import { T, type DungeonDef } from './types';

export interface PrefabRoom {
	x: number;
	y: number;
	w: number;
	h: number;
}

export interface Puzzle {
	/** tile indices of the three stones */
	stones: number[];
	/** how many marks each bears; they wake from fewest to most */
	marks: number[];
	chest: { x: number; y: number };
}

type Theme = 'shrine' | 'library' | 'armoury' | 'garden';
const PIECES: Record<Theme, number[]> = { shrine: [T.STATUE, T.PILLAR], library: [T.BOOKSHELF, T.TORCH], armoury: [T.BANNER, T.PILLAR], garden: [T.CRYSTAL, T.HEDGE] };
/** which rooms each building tradition likes to dig */
const LIKES: Record<string, Theme[]> = {
	norse: ['armoury', 'shrine'],
	sinic: ['library', 'garden'],
	arabic: ['library', 'garden'],
	latin: ['shrine', 'armoury'],
	african: ['shrine', 'garden'],
	slavic: ['armoury', 'library'],
};
const NAMES = ['Warden', 'Keeper', 'Gaoler', 'Hoarder', 'Sentinel', 'Ravager'];
const EPITHETS = ['the Unsleeping', 'One-Eye', 'of the Deep Stair', 'the Patient', 'Ironjaw', 'the Last'];

const traditions = Object.keys(LIKES);

export function dressFloor(def: DungeonDef, floor: number, data: FloorData, rooms: PrefabRoom[], tradition: string | undefined): void {
	const rng = new RNG(hash('prefab', def.id, floor));
	const { w, t, elev } = data.map;
	const taken = new Set(data.ents.map((e) => e.y * w + e.x));
	/** a tile with open floor all round can be filled without closing any way through */
	const clear = (x: number, y: number) => {
		for (let dy = -1; dy <= 1; dy++) {
			for (let dx = -1; dx <= 1; dx++) {
				const i = (y + dy) * w + x + dx;
				if (t[i] !== T.FLOOR || elev?.[i] !== elev?.[y * w + x]) return false;
			}
		}
		return !taken.has(y * w + x);
	};
	const middle = rooms.slice(1).filter((r) => r.w >= 6 && r.h >= 6);
	const likes = LIKES[tradition ?? ''] ?? LIKES[traditions[hash(def.id) % traditions.length]];

	// the rune puzzle takes the first roomy hall that can hold all three stones
	for (const r of middle) {
		const spots: [number, number][] = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2]];
		const chest: [number, number] = [r.x + r.w - 2, r.y + r.h - 2];
		if (![...spots, chest].every(([x, y]) => clear(x, y))) continue;
		if (!rng.chance(floor ? 0.5 : 0.8)) break;
		const marks = [1, 2, 3];
		for (let i = 2; i > 0; i--) {
			const j = rng.int(0, i);
			[marks[i], marks[j]] = [marks[j], marks[i]];
		}
		data.puzzle = { stones: spots.map(([x, y]) => y * w + x), marks, chest: { x: chest[0], y: chest[1] } };
		for (const i of data.puzzle.stones) t[i] = T.RUNESTONE;
		taken.add(chest[1] * w + chest[0]);
		middle.splice(middle.indexOf(r), 1);
		break;
	}

	// a few halls are furnished after the taste of whoever dug here
	for (let n = Math.min(4, middle.length); n > 0; n--) {
		const r = middle.splice(rng.int(0, middle.length - 1), 1)[0];
		const theme = rng.pick(likes);
		const corners: [number, number][] = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];
		corners.forEach(([x, y], i) => {
			if (clear(x, y)) t[y * w + x] = PIECES[theme][i % 2];
		});
	}

	// ruins keep statues whose bases can be read
	if (def.id.startsWith('rf_ruin_')) {
		for (const r of rooms.slice(0, 6)) {
			const x = r.x + (r.w >> 1) + 1;
			const y = r.y + 1;
			if (clear(x, y)) t[y * w + x] = T.STATUE;
		}
	}

	// one tough guardian on every floor but the boss's own
	if (floor < def.floors - 1) {
		const level = (def.diff - 1) * 2 + floor;
		const pool = POOLS[def.theme].filter((m) => MONSTERS[m].minL <= level);
		const host = data.ents.filter((e) => e.kind === 'monster' && !e.boss);
		if (pool.length && host.length) {
			const at = host[rng.int(0, host.length - 1)];
			const guard: EntDef = { i: data.ents.length, kind: 'monster', x: at.x, y: at.y, elev: at.elev, type: def.bossType ?? rng.pick(pool), level: level + 1, elite: true, bossName: `${rng.pick(NAMES)} ${rng.pick(EPITHETS)}` };
			data.ents.push(guard);
		}
	}
}
