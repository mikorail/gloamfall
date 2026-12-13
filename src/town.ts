import { fullName } from './persona';
import { guildName } from './guilds';
import { giveCharacter } from './character';
import { shapeLayerTown } from './layers';
import type { GiantKind } from './looks';
import { RNG } from './rng';
import { DUNGEONS, T, type CultureDef, type DungeonDef, type GameMap, type Interact, type Settlement } from './types';

export interface TownData {
	map: GameMap;
	meta: Map<number, Interact>;
	spawn: { x: number; y: number };
	gates: Record<string, { x: number; y: number }>;
	doors: Record<string, { x: number; y: number; ox: number; oy: number; yaw: number }>;
	homes: { id: string; x: number; y: number }[];
	/** colossal landmarks standing inside the walls */
	giants: { x: number; z: number; r: number; tower: boolean; kind?: GiantKind }[];
	/** row of the railway through a station town */
	railRow?: number;
}

/**
 * Roads and later works cut through houses, leaving walls with no way in. A scrap is cleared away;
 * anything house-sized gets a door of its own.
 */
function openDoors(t: Uint8Array, ceil: Float32Array, w: number, meta: Map<number, Interact>, doors: TownData['doors'], homes: TownData['homes'], townId: string): void {
	const wall = (v: number) => v === T.BWALL || v === T.BWALL2 || v === T.BWALL3 || (v >= T.BWALL4 && v <= T.BWALL9) || v === T.BDOOR;
	const open = (v: number) => v === T.GRASS || v === T.PATH || v === T.PLAZA || v === T.ALLEY;
	const seen = new Uint8Array(t.length);
	for (let i = 0; i < t.length; i++) {
		if (seen[i] || !wall(t[i])) continue;
		const cells = [i];
		seen[i] = 1;
		for (let q = 0; q < cells.length; q++) {
			const c = cells[q];
			for (const n of [c - 1, c + 1, c - w, c + w]) if (n >= 0 && n < t.length && !seen[n] && wall(t[n])) {
				seen[n] = 1;
				cells.push(n);
			}
		}
		if (cells.some((c) => t[c] === T.BDOOR)) continue;
		const front = cells.find((c) => open(t[c + w])) ?? cells.find((c) => open(t[c - w]));
		if (cells.length < 4 || front === undefined) {
			for (const c of cells) {
				t[c] = T.ALLEY;
				ceil[c] = 0;
			}
			continue;
		}
		const x = front % w;
		const y = Math.floor(front / w);
		const south = open(t[front + w]);
		const id = `cut_${x}_${y}`;
		t[front] = T.BDOOR;
		meta.set(front, { type: 'house', houseId: id, label: `${fullName(`${townId}:${id}`).split(' ')[1]} House` });
		doors[id] = { x, y, ox: x + 0.5, oy: y + (south ? 1.5 : -0.5), yaw: south ? Math.PI : 0 };
		homes.push({ id, x: x + 0.5, y: y + (south ? 1.5 : -0.5) });
	}
}

export function genTown(settlement?: Settlement, localDungs?: DungeonDef[], ownsHouse = false, local?: { culture?: CultureDef; onRail: boolean }): TownData {
	const kind = settlement?.kind ?? 'city';
	const W = kind === 'city' ? 96 : kind === 'town' ? 64 : kind === 'keep' ? 56 : 44;
	const H = kind === 'city' ? 88 : kind === 'town' ? 56 : kind === 'keep' ? 48 : 36;
	const t = new Uint8Array(W * H).fill(T.GRASS);
	const ceil = new Float32Array(W * H).fill(1.7);
	const at = (x: number, y: number) => y * W + x;
	const meta = new Map<number, Interact>();
	const rng = new RNG(settlement?.seed ?? 1337);
	const doors: TownData['doors'] = {};
	const homes: TownData['homes'] = [];

	const path = (x0: number, y0: number, x1: number, y1: number) => {
		for (let y = Math.max(1, y0); y <= Math.min(H - 2, y1); y++)
			for (let x = Math.max(1, x0); x <= Math.min(W - 2, x1); x++) t[at(x, y)] = T.PATH;
	};

	const cx = W >> 1;
	const cy = H >> 1;
	// a separate stream so the town's character can vary without moving anything the main one places
	const layout = new RNG((settlement?.seed ?? 1337) ^ 0x51f0a7);
	const style = layout.pick(['open', 'warren', 'winding'] as const);

	// Grand avenues & cross-streets
	path(1, cy - 1, W - 2, cy + 1);
	path(cx - 1, 1, cx + 1, H - 2);
	if (kind === 'city' || kind === 'town') {
		// Ring boulevards
		path(6, 12, W - 7, 13);
		path(6, H - 14, W - 7, H - 13);
		path(12, 6, 13, H - 7);
		path(W - 14, 6, W - 13, H - 7);
		// Central market plaza: anything from a modest square to a vast forum
		const rx = layout.int(5, kind === 'city' ? 15 : 10);
		const ry = layout.int(5, kind === 'city' ? 10 : 7);
		path(cx - rx, cy - ry, cx + rx, cy + ry);
	}

	const canPlace = (bx: number, by: number, bw: number, bh: number) => {
		if (bx < 3 || by < 3 || bx + bw >= W - 3 || by + bh >= H - 3) return false;
		for (let y = by - 1; y <= by + bh; y++)
			for (let x = bx - 1; x <= bx + bw; x++) {
				if (t[at(x, y)] !== T.GRASS) return false;
			}
		return true;
	};

	const building = (
		bx: number,
		by: number,
		bw: number,
		bh: number,
		door: Interact | null,
		doorSide: 'S' | 'N',
		wallTile: number = T.BWALL,
		height = 1.8,
		road = true,
	) => {
		for (let y = by; y < by + bh; y++)
			for (let x = bx; x < bx + bw; x++) {
				t[at(x, y)] = wallTile;
				ceil[at(x, y)] = height;
			}
		if (!door) return;
		const dx = bx + (bw >> 1);
		const dy = doorSide === 'S' ? by + bh - 1 : by;
		t[at(dx, dy)] = T.BDOOR;
		ceil[at(dx, dy)] = height;
		meta.set(at(dx, dy), door);
		const dkey = door.houseId ?? door.type;
		doors[dkey] = { x: dx, y: dy, ox: dx + 0.5, oy: dy + (doorSide === 'S' ? 1.5 : -0.5), yaw: doorSide === 'S' ? Math.PI : 0 };
		if (door.type === 'house' || door.type === 'playerHouse') homes.push({ id: dkey, x: dx + 0.5, y: dy + (doorSide === 'S' ? 1.5 : -0.5) });
		if (!road) return;
		// Connect door to nearest road
		if (doorSide === 'S') path(dx, dy + 1, dx, Math.min(H - 3, dy + 4));
		else path(dx, Math.max(2, dy - 4), dx, dy - 1);
	};

	const prefix = settlement?.name ?? 'Gloamford';
	const innNames = ['The Sleeping Stag', 'The Gilded Boar', 'The Lantern & Pine', 'The Quiet Hearth', 'The Silver Flagon'];
	const innName = settlement?.id === 'gloamford' ? 'The Sleeping Stag' : rng.pick(innNames);

	// Core civic & guild buildings around the central plaza
	const northY = Math.max(4, cy - 12);
	const southY = Math.min(H - 10, cy + 7);

	building(Math.max(4, cx - 18), northY, 7, 5, { type: 'inn', label: `${innName} (Inn)` }, 'S', T.BWALL8, 2.3);
	building(Math.max(4, cx - 9), northY, 7, 5, { type: 'smith', label: `${prefix} Smithy` }, 'S', T.BWALL4, 1.8);
	building(Math.min(W - 12, cx + 3), northY, 7, 5, { type: 'alch', label: 'Apothecary & Alchemy' }, 'S', T.BWALL5, 2.0);
	building(Math.min(W - 10, cx + 12), northY, 6, 5, { type: 'mages', label: guildName('mages', settlement) }, 'S', T.BWALL6, 2.9);

	building(Math.max(4, cx - 18), southY, 8, 5, { type: 'guild', label: guildName('guild', settlement) }, 'N', T.BWALL9, 2.5);
	building(Math.max(4, cx - 8), southY, 6, 5, { type: 'bank', label: `${prefix} Bank` }, 'N', T.BWALL7, 2.7);
	building(Math.min(W - 12, cx + 3), southY, 7, 5, { type: 'temple', label: 'Temple of the Dawn' }, 'N', T.BWALL5, 3.1);
	building(Math.min(W - 10, cx + 12), southY, 6, 5, { type: 'thieves', label: guildName('thieves', settlement) }, 'N', T.BWALL3, 1.6);

	// Castle / Keep in cities and keeps
	if (kind === 'city' || kind === 'keep') {
		building(cx - 6, 4, 13, 7, { type: 'castle', label: `Castle ${prefix}` }, 'S', T.BWALL7, 3.6);
	}

	// City Sewer Hatch, 3D Arena Gate, Astral Sky-Portal, Site of Grace, Library, Transit Depot & Harbor/River Dock
	const hatchX = Math.max(3, cx - 3);
	const hatchY = Math.min(H - 4, cy + 3);
	t[at(hatchX, hatchY)] = T.HATCH;
	meta.set(at(hatchX, hatchY), { type: 'sewer', label: 'City Sewer Hatch (Underdark / Sanctuaries)' });

	const portX = Math.min(W - 4, cx + 4);
	const portY = Math.max(3, cy - 3);
	t[at(portX, portY)] = T.PORTAL;
	meta.set(at(portX, portY), { type: 'skyPortal', label: 'Astral Portal (Skyworld Islands)' });

	// Site of Grace / Lantern Shrine in central plaza (Milestone #23)
	t[at(cx, cy - 2)] = T.GRACE;
	meta.set(at(cx, cy - 2), { type: 'grace', label: 'Site of Grace / Lantern (Rest, Refill Flask, Attune)' });

	// Street Torches / Lamps along central plaza & avenues (Extinguishable in Milestone #24)
	for (const [tx, ty] of [
		[cx - 4, cy - 4],
		[cx + 4, cy - 4],
		[cx - 4, cy + 4],
		[cx + 4, cy + 4],
		[cx - 10, cy - 1],
		[cx + 10, cy + 1],
	]) {
		if (tx > 2 && ty > 2 && tx < W - 3 && ty < H - 3 && t[at(tx, ty)] === T.PATH) {
			t[at(tx, ty)] = T.TORCH;
		}
	}

	// City Library & Bookseller (Milestone #19)
	building(Math.max(4, cx - 18), Math.max(4, northY - 7), 7, 5, { type: 'library', label: `${prefix} Grand Library & Bookseller` }, 'S', T.BWALL2, 2.5);

	// Transit Depot (Rail / Airship / Hover-Metro Timetable — Milestone #21 & #22)
	if (kind === 'city' || kind === 'town') {
		const trX = Math.min(W - 5, cx + 8);
		const trY = Math.max(3, cy - 4);
		t[at(trX, trY)] = T.BRIDGE;
		meta.set(at(trX, trY), { type: 'transit', label: 'Transit Depot (Rail / Airship / Metro Timetables)' });
	}

	building(Math.min(W - 10, cx + 12), Math.min(H - 9, southY + 8), 7, 5, { type: 'arena', label: `${prefix} Gladiator Arena` }, 'N', T.BWALL2, 2.5);
	if (settlement?.port || kind === 'city') {
		const dockX = Math.max(3, cx - 12);
		const dockY = Math.min(H - 4, cy + 4);
		t[at(dockX, dockY)] = T.WATER;
		t[at(dockX - 1, dockY)] = T.WATER;
		t[at(dockX + 1, dockY)] = T.BRIDGE;
		meta.set(at(dockX + 1, dockY), { type: 'harbor', label: 'Harbor Dock (Dive Underwater / Board Ship)' });
	}

	// Player Residence
	building(
		Math.max(4, cx - 16),
		Math.min(H - 9, southY + 8),
		7,
		4,
		{ type: ownsHouse ? 'playerHouse' : 'house', houseId: 'playerHouse', label: ownsHouse ? 'Your Residence' : 'Residence (For Sale at Bank)' },
		'N',
		T.BWALL3,
		1.9,
	);

	const giants: TownData['giants'] = [];
	const natural = (x0: number, y0: number, x1: number, y1: number, allowPath = false) => {
		if (x0 < 3 || y0 < 3 || x1 > W - 4 || y1 > H - 4) return false;
		for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (t[at(x, y)] !== T.GRASS && !(allowPath && t[at(x, y)] === T.PATH)) return false;
		return true;
	};
	// one or two grand squares away from the centre
	const squares = kind === 'city' ? layout.int(1, 3) : kind === 'town' ? layout.int(0, 2) : 0;
	for (let n = 0, tries = 0; n < squares && tries < 80; tries++) {
		const sw = layout.int(9, kind === 'city' ? 18 : 12);
		const sh = layout.int(8, kind === 'city' ? 14 : 9);
		const x0 = layout.int(4, W - sw - 5);
		const y0 = layout.int(4, H - sh - 5);
		if (!natural(x0, y0, x0 + sw - 1, y0 + sh - 1, true)) continue;
		for (let y = y0; y < y0 + sh; y++) for (let x = x0; x < x0 + sw; x++) t[at(x, y)] = T.PLAZA;
		const mx = x0 + (sw >> 1);
		const my = y0 + (sh >> 1);
		t[at(mx, my)] = layout.pick([T.FOUNTAIN, T.STATUE, T.PILLAR]);
		for (let x = x0 + 1; x < x0 + sw - 1; x += 3) {
			t[at(x, y0 + 1)] = layout.pick([T.STALL, T.STALL, T.BANNER, T.TORCH]);
			if (layout.chance(0.6)) t[at(x, y0 + sh - 2)] = layout.pick([T.STALL, T.CRATE, T.TORCH]);
		}
		n++;
	}
	// a colossal tower, tree or crag inside the walls
	for (let tries = 0; tries < 200 && giants.length < (kind === 'city' ? 2 : 1); tries++) {
		const x = layout.int(5, W - 8);
		const y = layout.int(5, H - 8);
		if (!natural(x - 1, y - 1, x + 3, y + 3) || giants.some((g) => Math.hypot(g.x - x, g.z - y) < 24)) continue;
		for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) t[at(x + dx, y + dy)] = T.COLOSSUS;
		giants.push({ x: x + 1.5, z: y + 1.5, r: 1.5, tower: kind === 'city' && giants.length === 0 && layout.chance(0.7) });
	}
	// crooked lanes branching off the roads
	const lanes = style === 'winding' ? Math.round(W / 6) : style === 'warren' ? Math.round(W / 10) : 2;
	for (let n = 0; n < lanes; n++) {
		let x = layout.int(3, W - 4);
		let y = layout.chance(0.5) ? cy : layout.int(3, H - 4);
		if (y !== cy) x = cx;
		let dx = layout.pick([-1, 1]);
		let dy = 0;
		if (y === cy) [dx, dy] = [0, dx];
		const wide = layout.chance(0.3);
		for (let step = layout.int(12, 36); step > 0; step--) {
			if (layout.chance(0.22)) [dx, dy] = dx ? [0, layout.pick([-1, 1])] : [layout.pick([-1, 1]), 0];
			x = Math.max(2, Math.min(W - 3, x + dx));
			y = Math.max(2, Math.min(H - 3, y + dy));
			if (t[at(x, y)] === T.GRASS) t[at(x, y)] = T.PATH;
			if (wide && t[at(x + 1, y)] === T.GRASS) t[at(x + 1, y)] = T.PATH;
		}
	}

	// Procedural residential & merchant districts (30-45 buildings in cities, 14 in towns, 4 in villages)
	const extraCount = kind === 'city' ? 42 : kind === 'town' ? 18 : kind === 'keep' ? 10 : 5;
	let houseIdx = 1;
	for (let tries = 0; tries < extraCount * 12 && houseIdx <= extraCount; tries++) {
		const bw = rng.int(5, 8);
		const bh = rng.int(4, 6);
		const bx = rng.int(4, W - bw - 5);
		const by = rng.int(4, H - bh - 5);
		if (!canPlace(bx, by, bw, bh)) continue;
		const wall = rng.pick([T.BWALL, T.BWALL2, T.BWALL3, T.BWALL4, T.BWALL5, T.BWALL6, T.BWALL7, T.BWALL8, T.BWALL9]);
		const stories = kind === 'city' ? rng.pick([1.7, 2.4, 3.0, 3.5]) : rng.pick([1.6, 2.1, 2.6]);
		const side: 'N' | 'S' = by < cy ? 'S' : 'N';
		building(bx, by, bw, bh, { type: 'house', houseId: `house_${houseIdx}`, label: `${fullName(`${settlement?.id ?? 'gloamford'}:house:${houseIdx}`).split(' ')[1]} House` }, side, wall, stories);
		houseIdx++;
	}

	// pack the leftover ground with small houses that never touch, which leaves alleys between them
	const walkable = new Set<number>([T.GRASS, T.PATH, T.PLAZA]);
	const infill = Math.round((style === 'warren' ? 80 : style === 'winding' ? 40 : 14) * (kind === 'city' ? 1 : kind === 'town' ? 0.45 : kind === 'keep' ? 0.25 : 0.08));
	for (let n = 0, tries = 0; n < infill && tries < infill * 25; tries++) {
		const bw = layout.int(2, 5);
		const bh = layout.int(2, 4);
		const bx = layout.int(3, W - bw - 4);
		const by = layout.int(3, H - bh - 4);
		if (!natural(bx, by, bx + bw - 1, by + bh - 1)) continue;
		let ringClear = true;
		for (let y = by - 1; y <= by + bh && ringClear; y++) for (let x = bx - 1; x <= bx + bw; x++) if ((x < bx || y < by || x >= bx + bw || y >= by + bh) && !walkable.has(t[at(x, y)])) ringClear = false;
		if (!ringClear) continue;
		// every house has a door and somebody's name over it
		const family = fullName(`${settlement?.id ?? 'gloamford'}:infill:${n}`).split(' ')[1];
		building(bx, by, bw, bh, { type: 'house', houseId: `home_${n}`, label: `${family} House` }, 'S', layout.pick([T.BWALL, T.BWALL2, T.BWALL3, T.BWALL4, T.BWALL5, T.BWALL6, T.BWALL8]), layout.pick([1.4, 1.9, 2.6, 3.3, 4.2]), false);
		n++;
	}
	if (style !== 'open' && kind !== 'village') {
		const wallish = (v: number) => (v >= T.BWALL4 && v <= T.BWALL9) || v === T.BWALL || v === T.BWALL2 || v === T.BWALL3;
		for (let y = 2; y < H - 2; y++)
			for (let x = 2; x < W - 2; x++) {
				if (t[at(x, y)] !== T.GRASS) continue;
				if ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => wallish(t[at(x + dx, y + dy)])))) t[at(x, y)] = T.ALLEY;
			}
	}

	// Rich 3D City Props: Central Fountain, Market Stalls, Statues, Banners, Crates & Flower Hedges
	if (t[at(cx, cy + 2)] === T.PATH) t[at(cx, cy + 2)] = T.FOUNTAIN;
	for (const [sx, sy] of [
		[cx - 4, cy - 2],
		[cx - 4, cy + 2],
		[cx + 4, cy + 2],
	]) {
		if (t[at(sx, sy)] === T.PATH) t[at(sx, sy)] = T.STALL;
	}
	for (const [bx, by] of [
		[cx - 2, cy - 4],
		[cx + 2, cy - 4],
		[cx - 2, cy + 4],
		[cx + 2, cy + 4],
	]) {
		if (t[at(bx, by)] === T.PATH) t[at(bx, by)] = T.BANNER;
	}
	if (kind === 'city' || kind === 'town') {
		if (t[at(cx - 6, cy)] === T.PATH) t[at(cx - 6, cy)] = T.STATUE;
		if (t[at(cx + 6, cy)] === T.PATH) t[at(cx + 6, cy)] = T.STATUE;
	}
	// 1:1 Realmforge City Landmarks, Monuments/Wonders & Trade League Trademarks!
	if (settlement?.wonders?.length) {
		const wnd = settlement.wonders[0];
		const mx = Math.max(3, cx - 2);
		const my = Math.max(3, cy - 2);
		t[at(mx, my)] = T.RUNESTONE;
		meta.set(at(mx, my), { type: 'grace', label: `Monument: ${wnd.name} (${wnd.kind})${wnd.builder ? ` — Built by ${wnd.builder}` : ''}` });
	}
	if (settlement?.league) {
		const lx = Math.min(W - 4, cx + 2);
		const ly = Math.min(H - 4, cy + 2);
		t[at(lx, ly)] = T.BANNER;
	}

	// Perimeter: stone city walls for cities/towns/keeps, dense trees for villages
	const borderTile = kind === 'village' ? T.TREE : T.CITY_WALL;
	const borderH = kind === 'city' ? 3.0 : 2.3;
	for (let x = 0; x < W; x++) {
		t[at(x, 0)] = borderTile;
		t[at(x, H - 1)] = borderTile;
		ceil[at(x, 0)] = borderH;
		ceil[at(x, H - 1)] = borderH;
	}
	for (let y = 0; y < H; y++) {
		t[at(0, y)] = borderTile;
		t[at(W - 1, y)] = borderTile;
		ceil[at(0, y)] = borderH;
		ceil[at(W - 1, y)] = borderH;
	}

	// Cardinal Gates: West, North & South all walk directly out on foot into the Seamless 3D Overworld!
	t[at(0, cy)] = T.GATE;
	meta.set(at(0, cy), { type: 'wildGate', dir: 'W', label: 'West Gate (Walk into Overworld Wilderness)' });
	path(1, cy, 4, cy);

	t[at(cx, 0)] = T.GATE;
	meta.set(at(cx, 0), { type: 'wildGate', dir: 'N', label: 'North Gate (Walk into Overworld Wilderness)' });
	t[at(cx, H - 1)] = T.GATE;
	meta.set(at(cx, H - 1), { type: 'wildGate', dir: 'S', label: 'South Gate (Walk into Overworld Wilderness)' });

	// East edge: local dungeon gates
	const dList = localDungs && localDungs.length ? localDungs : DUNGEONS.slice(0, 3);
	const gates: Record<string, { x: number; y: number }> = {};
	const gateYs = [Math.max(5, cy - 10), cy, Math.min(H - 6, cy + 10)];
	dList.slice(0, 3).forEach((d, i) => {
		const gy = gateYs[i];
		t[at(W - 1, gy)] = T.GATE;
		meta.set(at(W - 1, gy), { type: 'gate', label: d.name, id: d.id });
		path(W - 6, gy, W - 2, gy);
		gates[d.id] = { x: W - 2, y: gy };
	});

	// Scattered trees in open grass
	for (let y = 2; y < H - 2; y++)
		for (let x = 2; x < W - 2; x++) {
			if (t[at(x, y)] !== T.GRASS || !rng.chance(0.05)) continue;
			let clear = true;
			for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					const v = t[at(x + dx, y + dy)];
					if (v === T.PATH || v === T.PLAZA || v === T.ALLEY || v === T.BDOOR || v === T.GATE) clear = false;
				}
			if (clear) {
				const propRoll = rng.next();
				t[at(x, y)] = propRoll < 0.65 ? T.TREE : propRoll < 0.82 ? T.HEDGE : propRoll < 0.93 ? T.CRATE : T.BOULDER;
			}
		}

	// the central square gets its own paving
	for (let y = cy - 10; y <= cy + 10; y++)
		for (let x = cx - 15; x <= cx + 15; x++)
			if (kind !== 'village' && x > 1 && y > 1 && x < W - 2 && y < H - 2 && t[at(x, y)] === T.PATH && Math.abs(x - cx) > 1 && Math.abs(y - cy) > 1) t[at(x, y)] = T.PLAZA;

	// ground contour; no slope is steeper than a quarter tile per tile, so every street stays walkable
	const contour = layout.pick(['flat', 'castleHill', 'mound', 'bowl', 'terraces'] as const);
	const amp = layout.pick([0.75, 1.25, 2, 2.75]);
	const elev = new Float32Array(W * H);
	if (contour !== 'flat') {
		for (let y = 0; y < H; y++)
			for (let x = 0; x < W; x++) {
				const d = Math.max(Math.abs(x - cx), Math.abs(y - cy));
				const raw = contour === 'castleHill' ? (cy - 8 - y) * 0.25 : contour === 'mound' ? amp - Math.max(0, d - 6) * 0.18 : contour === 'bowl' ? (d - 10) * 0.18 : (x - cx - 6) * 0.2;
				elev[at(x, y)] = Math.round(Math.max(0, Math.min(amp, raw)) * 4) / 4;
			}
	}
	// a town in the sky has only a low parapet, so the land below stays in view
	if (settlement?.layer === 'sky') {
		for (let i = 0; i < W * H; i++) {
			const edge = i < W || i >= W * (H - 1) || i % W === 0 || i % W === W - 1;
			if (edge && (t[i] === T.CITY_WALL || t[i] === T.TREE)) {
				t[i] = T.CITY_WALL;
				ceil[i] = 0.4;
			}
		}
	}

	const paving = {
		street: layout.pick(['path', 'cobble_plaza', 'f_ruin', 'path']),
		plaza: layout.pick(['cobble_plaza', 'f_crypt', 'f_ruin', 'wood']),
		alley: layout.pick(['f_cave', 'f_crypt', 'wood']),
	};
	if (settlement?.layer) {
		shapeLayerTown({ t, ceil, elev, w: W, h: H, layer: settlement.layer, seed: settlement.seed, targets: [...meta.keys()] });
	}

	let railRow: number | undefined;
	let colors: { main: string; accent: string } | undefined;
	let buildStyle: string | undefined;
	if (settlement) {
		for (const m of meta.values()) {
			if (m.type === 'harbor' && settlement.harbourName) m.label = `${settlement.harbourName} (Dive Underwater / Board Ship)`;
			if (m.type === 'transit' && settlement.airdockName) m.label = `${settlement.airdockName} (Rail / Airship Timetables)`;
		}
		const ch = giveCharacter({ s: settlement, culture: local?.culture, onRail: !!local?.onRail, t, ceil, elev, w: W, h: H, targets: [...meta.keys()] });
		for (const g of ch.giants) giants.push({ x: g.x, z: g.z, r: g.r, tower: g.kind === 'tower', kind: g.kind });
		if (ch.paving) Object.assign(paving, ch.paving);
		({ railRow, colors } = ch);
		buildStyle = ch.style;
	}

	openDoors(t, ceil, W, meta, doors, homes, settlement?.id ?? 'gloamford');

	const map: GameMap = { w: W, h: H, t, ceil, elev, paving, style: buildStyle, colors, arch: local?.culture?.architecture, kind: 'town', theme: 'town', explored: new Uint8Array(W * H) };
	return { map, meta, spawn: { x: cx, y: cy }, gates, doors, homes, giants, railRow };
}
