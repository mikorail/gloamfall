import { dressFloor, type Puzzle } from './prefabs';
import { BOSSES, MONSTERS, POOLS } from './monsters';
import { RNG, hash } from './rng';
import { T, type DungeonDef, type GameMap } from './types';

export interface EntDef {
	i: number;
	kind: 'monster' | 'chest';
	x: number;
	y: number;
	elev?: number;
	type?: string;
	boss?: boolean;
	/** a floor guardian: tougher than its kind */
	elite?: boolean;
	bossName?: string;
	locked?: boolean;
	level: number;
}

export interface FloorData {
	map: GameMap;
	ents: EntDef[];
	up: { x: number; y: number };
	down: { x: number; y: number } | null;
	bossRoom: { x: number; y: number };
	leverLinks: Record<number, number[]>; // lever tile idx -> portcullis tile indices
	teleports: Record<number, { x: number; y: number }>; // teleport tile idx -> destination
	puzzle?: Puzzle;
	shape?: 'flooded' | 'library' | 'collapsing';
	/** a rope down two floors */
	shaft?: number;
	captive?: { x: number; y: number };
}

interface Room {
	x: number;
	y: number;
	w: number;
	h: number;
	cx: number;
	cy: number;
	elev: number;
	ceil: number;
}

/**
 * Sprawling Daggerfall-style multi-elevation 3D dungeon generator.
 * Generates 80x80 (96x96 for unique dungeons) labyrinths with 24-40 rooms,
 * variable floor elevations (0..2.0m), ramps/bridges, levers & portcullises,
 * teleporters, traps, locked doors/chests, and secret alcoves.
 */
export function genDungeon(def: DungeonDef, floor: number, tradition?: string): FloorData {
	const W = def.unique ? 92 : 76;
	const H = def.unique ? 92 : 76;
	const rng = new RNG(hash('dg3d', def.id, floor));
	const t = new Uint8Array(W * H).fill(T.WALL);
	const elev = new Float32Array(W * H);
	const ceil = new Float32Array(W * H).fill(2.6);
	const roomMask = new Uint8Array(W * H);
	const organic = def.theme === 'cave' || def.theme === 'ice';
	const at = (x: number, y: number) => y * W + x;

	const rooms: Room[] = [];
	const target = (def.unique ? 36 : 26) + def.diff * 2 + floor;
	for (let tries = 0; tries < 420 && rooms.length < target; tries++) {
		const w = rng.int(5, 12);
		const h = rng.int(5, 11);
		const x = rng.int(2, W - w - 3);
		const y = rng.int(2, H - h - 3);
		if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
		const rElev = rooms.length === 0 ? 0 : rng.pick([0, 0, 0.5, 1.0, 1.5]);
		const rCeil = rElev + rng.pick([2.2, 2.8, 3.4]);
		const room: Room = { x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1), elev: rElev, ceil: rCeil };
		rooms.push(room);
		for (let yy = y; yy < y + h; yy++)
			for (let xx = x; xx < x + w; xx++) {
				if (organic) {
					const nx = (xx - (x + w / 2 - 0.5)) / (w / 2);
					const ny = (yy - (y + h / 2 - 0.5)) / (h / 2);
					if (nx * nx + ny * ny > 1.05) continue;
				}
				const idx = at(xx, yy);
				t[idx] = def.theme === 'ice' && rng.chance(0.22) ? T.ICE : T.FLOOR;
				elev[idx] = rElev;
				ceil[idx] = rCeil;
				roomMask[idx] = 1;
			}
	}

	const carve = (x: number, y: number, e: number, c: number) => {
		if (x < 1 || y < 1 || x >= W - 1 || y >= H - 1) return;
		const idx = at(x, y);
		if (t[idx] === T.WALL) {
			t[idx] = T.FLOOR;
			elev[idx] = e;
			ceil[idx] = Math.max(c, e + 2.0);
		}
	};

	const corridor = (a: Room, b: Room) => {
		const pts: [number, number][] = [];
		let x = a.cx;
		let y = a.cy;
		const horizFirst = rng.chance(0.5);
		const stepX = () => {
			while (x !== b.cx) {
				x += Math.sign(b.cx - x);
				pts.push([x, y]);
			}
		};
		const stepY = () => {
			while (y !== b.cy) {
				y += Math.sign(b.cy - y);
				pts.push([x, y]);
			}
		};
		if (horizFirst) {
			stepX();
			stepY();
		} else {
			stepY();
			stepX();
		}
		const n = Math.max(1, pts.length);
		for (let i = 0; i < pts.length; i++) {
			const [px, py] = pts[i];
			// Smoothly step elevation in 0.25 increments along the corridor ramp
			const f = i / n;
			const e = Math.round((a.elev + (b.elev - a.elev) * f) * 4) / 4;
			const c = Math.max(a.ceil, b.ceil, e + 2.2);
			carve(px, py, e, c);
			if (organic) carve(px + (horizFirst ? 0 : 1), py + (horizFirst ? 1 : 0), e, c);
		}
	};

	// Spanning tree + rich branching loops for true labyrinth feel
	for (let i = 0; i + 1 < rooms.length; i++) corridor(rooms[i], rooms[i + 1]);
	const extraLoops = def.unique ? 12 : 8;
	for (let k = 0; k < extraLoops && rooms.length > 4; k++) {
		corridor(rooms[rng.int(0, rooms.length - 1)], rooms[rng.int(0, rooms.length - 1)]);
	}

	// Bridges over flooded / magma chasms in large rooms
	for (let ri = 1; ri < rooms.length; ri++) {
		const r = rooms[ri];
		if (r.w >= 8 && r.h >= 7 && rng.chance(0.42)) {
			const hazard = def.theme === 'fire' ? T.LAVA : T.WATER;
			for (let yy = r.y + 1; yy < r.y + r.h - 1; yy++)
				for (let xx = r.x + 1; xx < r.x + r.w - 1; xx++) {
					const idx = at(xx, yy);
					if (xx === r.cx || yy === r.cy) {
						t[idx] = T.BRIDGE;
						elev[idx] = r.elev + 0.25;
					} else {
						t[idx] = hazard;
						elev[idx] = Math.max(0, r.elev - 0.5);
					}
				}
		}
	}

	// Doors (normal & locked)
	if (!organic) {
		for (let y = 2; y < H - 2; y++)
			for (let x = 2; x < W - 2; x++) {
				const idx = at(x, y);
				if (t[idx] !== T.FLOOR || roomMask[idx]) continue;
				const nS = t[at(x, y - 1)] === T.WALL && t[at(x, y + 1)] === T.WALL;
				const eW = t[at(x - 1, y)] === T.WALL && t[at(x + 1, y)] === T.WALL;
				if (!nS && !eW) continue;
				const touchesRoom = roomMask[at(x - 1, y)] || roomMask[at(x + 1, y)] || roomMask[at(x, y - 1)] || roomMask[at(x, y + 1)];
				if (!touchesRoom) continue;
				const nearDoor =
					t[at(x - 1, y)] === T.DOOR ||
					t[at(x, y - 1)] === T.DOOR ||
					t[at(x + 1, y)] === T.DOOR ||
					t[at(x, y + 1)] === T.DOOR ||
					t[at(x - 1, y)] === T.LOCKED_DOOR ||
					t[at(x, y - 1)] === T.LOCKED_DOOR;
				if (nearDoor) continue;
				if (rng.chance(0.58)) {
					const roll = rng.next();
					t[idx] = roll < 0.08 ? T.REINFORCED_DOOR : roll < 0.25 ? T.LOCKED_DOOR : T.DOOR;
				}
			}
	}

	// Levers & Portcullises: convert up to 2 doors into iron portcullises controlled by levers in nearby rooms
	const leverLinks: Record<number, number[]> = {};
	const doorList: number[] = [];
	for (let i = 0; i < W * H; i++) if (t[i] === T.DOOR) doorList.push(i);
	for (let li = 0; li < 2 && doorList.length > 3 && rooms.length > 4; li++) {
		const pIdx = doorList[rng.int(0, doorList.length - 1)];
		const lr = rooms[rng.int(1, Math.min(rooms.length - 1, 8))];
		const lIdx = at(lr.x + 1, lr.y + 1);
		if (t[lIdx] === T.FLOOR) {
			t[pIdx] = T.PORTCULLIS;
			t[lIdx] = T.LEVER;
			leverLinks[lIdx] = [pIdx];
		}
	}

	// Teleporter pads linking distant wings
	const teleports: Record<number, { x: number; y: number }> = {};
	if (rooms.length >= 8) {
		const ra = rooms[3];
		const rb = rooms[rooms.length - 2];
		const ia = at(ra.cx, ra.cy);
		const ib = at(rb.cx, rb.cy);
		if (t[ia] === T.FLOOR && t[ib] === T.FLOOR) {
			t[ia] = T.TELEPORT;
			t[ib] = T.TELEPORT;
			teleports[ia] = { x: rb.cx, y: rb.cy };
			teleports[ib] = { x: ra.cx, y: ra.cy };
		}
	}

	// BFS from room 0 to find the farthest room
	const dist = new Int32Array(W * H).fill(-1);
	const q: number[] = [at(rooms[0].cx, rooms[0].cy)];
	dist[q[0]] = 0;
	for (let qi = 0; qi < q.length; qi++) {
		const c = q[qi];
		const cx = c % W;
		const cy = (c / W) | 0;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const nx = cx + dx;
			const ny = cy + dy;
			if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
			const n = at(nx, ny);
			if (dist[n] >= 0 || t[n] === T.WALL) continue;
			dist[n] = dist[c] + 1;
			q.push(n);
		}
	}
	let far = 1;
	for (let i = 1; i < rooms.length; i++) if (dist[at(rooms[i].cx, rooms[i].cy)] > dist[at(rooms[far].cx, rooms[far].cy)]) far = i;

	const start = rooms[0];
	const lastRoom = rooms[far];
	t[at(start.cx, start.cy)] = T.UP;
	const lastFloor = floor === def.floors - 1;
	let down: { x: number; y: number } | null = null;
	if (!lastFloor) {
		t[at(lastRoom.cx, lastRoom.cy)] = T.DOWN;
		down = { x: lastRoom.cx, y: lastRoom.cy };
	}

	// Entities
	const level = (def.diff - 1) * 2 + floor;
	const pool = POOLS[def.theme];
	const ents: EntDef[] = [];
	const freeCell = (r: Room): { x: number; y: number; e: number } | null => {
		for (let k = 0; k < 30; k++) {
			const x = rng.int(r.x, r.x + r.w - 1);
			const y = rng.int(r.y, r.y + r.h - 1);
			const idx = at(x, y);
			const v = t[idx];
			if ((v === T.FLOOR || v === T.ICE || v === T.BRIDGE) && !ents.some((e) => e.x === x && e.y === y)) return { x, y, e: elev[idx] };
		}
		return null;
	};
	const monsterFor = (): string => {
		const ok = pool.filter((id) => MONSTERS[id].minL <= level);
		const type = rng.pick(ok.length ? ok : pool);
		// an outlaw lair is held by outlaws, with the odd beast they have not cleared out (draws nothing extra from rng)
		return def.bossType === 'bandit' && ents.length % 4 !== 3 ? 'bandit' : type;
	};
	for (let ri = 1; ri < rooms.length; ri++) {
		const r = rooms[ri];
		const isBoss = lastFloor && ri === far;
		const n = isBoss ? rng.int(1, 2) : rng.int(0, Math.min(3, 1 + Math.floor((r.w * r.h) / 30)));
		for (let k = 0; k < n; k++) {
			const c = freeCell(r);
			if (c) ents.push({ i: ents.length, kind: 'monster', x: c.x, y: c.y, elev: c.e, type: monsterFor(), level });
		}
		if (isBoss) {
			const c = freeCell(r);
			if (c) {
				ents.push({
					i: ents.length,
					kind: 'monster',
					x: c.x,
					y: c.y,
					elev: c.e,
					type: def.bossType ?? BOSSES[def.theme].type,
					boss: true,
					bossName: def.bossName ?? BOSSES[def.theme].name,
					level: level + 2,
				});
			}
			const c2 = freeCell(r);
			if (c2) ents.push({ i: ents.length, kind: 'chest', x: c2.x, y: c2.y, elev: c2.e, level: level + 1 });
		} else if (rng.chance(0.4)) {
			const c = freeCell(r);
			if (c) ents.push({ i: ents.length, kind: 'chest', x: c.x, y: c.y, elev: c.e, level, locked: rng.chance(0.32) });
		}
	}

	// Floor traps
	for (let k = 0; k < 8 + def.diff * 3; k++) {
		const rx = rng.int(2, W - 3);
		const ry = rng.int(2, H - 3);
		if (t[at(rx, ry)] === T.FLOOR && Math.hypot(rx - start.cx, ry - start.cy) > 5 && !ents.some((e) => e.x === rx && e.y === ry)) {
			t[at(rx, ry)] = T.TRAP;
		}
	}

	// Secret alcoves behind hidden walls
	let secretsPlaced = 0;
	for (let ri = 1; ri < rooms.length && secretsPlaced < 4; ri++) {
		const r = rooms[ri];
		const sx = r.cx;
		const sy = r.y - 1;
		const ax = r.cx;
		const ay = r.y - 2;
		if (ay >= 2 && t[at(sx, sy)] === T.WALL && t[at(ax, ay)] === T.WALL && t[at(ax - 1, ay)] === T.WALL && t[at(ax + 1, ay)] === T.WALL && t[at(ax, ay - 1)] === T.WALL) {
			t[at(sx, sy)] = T.SECRET_WALL;
			elev[at(sx, sy)] = r.elev;
			t[at(ax, ay)] = T.FLOOR;
			elev[at(ax, ay)] = r.elev;
			ceil[at(ax, ay)] = r.ceil;
			ents.push({ i: ents.length, kind: 'chest', x: ax, y: ay, elev: r.elev, level: level + 2 });
			secretsPlaced++;
		}
	}

	// Climbable 3D ladders in elevated rooms
	for (let ri = 1; ri < rooms.length; ri++) {
		const r = rooms[ri];
		if (r.elev >= 1.0 && rng.chance(0.45)) {
			t[at(r.x + 1, r.y)] = T.LADDER;
		}
	}

	// Flying monsters in tall vaulted rooms
	for (let ri = 2; ri < rooms.length; ri++) {
		const r = rooms[ri];
		if (r.ceil - r.elev >= 2.8 && rng.chance(0.32)) {
			const flyType = def.theme === 'fire' ? 'drake' : def.theme === 'ice' ? 'skywisp' : rng.pick(['harpy', 'wyvern']);
			ents.push({ i: ents.length, kind: 'monster', x: r.cx, y: r.cy, elev: r.elev, type: flyType, level });
		}
	}

	// Milestone #23: Sites of Grace / Lanterns, One-Way Shortcut Gates, Boss Mist Wall
	if (start.w >= 4 && start.h >= 4 && t[at(start.x + 1, start.y + 1)] === T.FLOOR) {
		t[at(start.x + 1, start.y + 1)] = T.GRACE;
	}
	if (rooms.length > 6) {
		const mid = rooms[Math.floor(rooms.length / 2)];
		if (t[at(mid.x + 1, mid.y + 1)] === T.FLOOR) t[at(mid.x + 1, mid.y + 1)] = T.GRACE;
	}
	// One-way shortcut gate near start room
	for (const dIdx of doorList.slice(0, 6)) {
		const dx = dIdx % W;
		const dy = (dIdx / W) | 0;
		if (t[dIdx] === T.DOOR && Math.hypot(dx - start.cx, dy - start.cy) < 16) {
			t[dIdx] = T.ONEWAY_GATE;
			break;
		}
	}
	// Boss Mist Wall on boss floor
	if (lastFloor) {
		for (let yy = lastRoom.y - 1; yy <= lastRoom.y + lastRoom.h; yy++) {
			for (let xx = lastRoom.x - 1; xx <= lastRoom.x + lastRoom.w; xx++) {
				if (xx === lastRoom.x - 1 || xx === lastRoom.x + lastRoom.w || yy === lastRoom.y - 1 || yy === lastRoom.y + lastRoom.h) {
					const idx = at(xx, yy);
					if (idx >= 0 && idx < W * H && (t[idx] === T.FLOOR || t[idx] === T.DOOR)) {
						t[idx] = T.MIST_WALL;
					}
				}
			}
		}
	}
	// Milestone #24: Extinguishable wall torches & rich 3D dungeon props (pillars, crystals, statues, crates)
	for (let ri = 1; ri < rooms.length; ri += 2) {
		const r = rooms[ri];
		const tx = r.x + 1;
		const ty = r.y + r.h - 2;
		if (t[at(tx, ty)] === T.FLOOR) t[at(tx, ty)] = T.TORCH;
		if (r.w >= 7 && r.h >= 7) {
			const px = r.x + 2;
			const py = r.y + 2;
			const px2 = r.x + r.w - 3;
			const py2 = r.y + r.h - 3;
			const prop = def.theme === 'cave' || def.theme === 'ice' || def.theme === 'cosmic' ? T.CRYSTAL : def.theme === 'crypt' || def.theme === 'ruin' ? T.PILLAR : T.CRATE;
			if (t[at(px, py)] === T.FLOOR && !ents.some((e) => e.x === px && e.y === py)) t[at(px, py)] = prop;
			if (t[at(px2, py2)] === T.FLOOR && !ents.some((e) => e.x === px2 && e.y === py2)) t[at(px2, py2)] = ri % 4 === 1 ? T.STATUE : prop;
		}
	}

	const map: GameMap = { w: W, h: H, t, elev, ceil, kind: 'dungeon', theme: def.theme, explored: new Uint8Array(W * H) };
	const result: FloorData = { map, ents, up: { x: start.cx, y: start.cy }, down, bossRoom: { x: lastRoom.cx, y: lastRoom.cy }, leverLinks, teleports };
	dressFloor(def, floor, result, rooms, tradition);
	return result;
}
