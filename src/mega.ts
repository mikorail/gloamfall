// Megastructures: great works far larger than a town, each a walkable map with its own people, houses,
// foes and hoards. Worked out from a seed; nothing is stored.
import type { GiantKind } from './looks';
import { RNG, hash } from './rng';
import { fullName } from './persona';
import { T, type GameMap, type Interact } from './types';
import type { NpcRole } from './npc';

export type MegaKind = 'castle' | 'cave' | 'bridge' | 'forest' | 'city' | 'wall' | 'bones' | 'sky' | 'machine' | 'necropolis' | Venture;

/** places reached through the ventures rather than the town signpost */
export type Venture = 'summit' | 'grotto' | 'airship' | 'starship' | 'asteroid' | 'derelict' | 'vault' | 'isle';
export const VENTURE_PLACES: Venture[] = ['summit', 'grotto', 'airship', 'starship', 'asteroid', 'derelict', 'vault', 'isle'];

export const MEGA: Record<MegaKind, { name: string; blurb: string }> = {
	castle: { name: 'Great Castle', blurb: 'Three rings of walls, a bailey town and a keep nobody has taken by force.' },
	cave: { name: 'Great Cavern', blurb: 'A lake, a fungus forest and a town that has never seen the sun.' },
	bridge: { name: 'Long Bridge', blurb: 'A whole street of shops and tolls standing over deep water.' },
	forest: { name: 'Elder Forest', blurb: 'Trees as wide as towers, and people who live among their roots.' },
	city: { name: 'Great City', blurb: 'Four districts, each with its own masters and its own manners.' },
	wall: { name: 'Border Wall', blurb: 'A rampart from horizon to horizon, and the garrison that keeps it.' },
	bones: { name: 'God’s Skeleton', blurb: 'A town raised between the ribs of something that fell from above.' },
	sky: { name: 'Chained Isles', blurb: 'Islands hung in the air and held together by iron bridges.' },
	machine: { name: 'Buried Engine', blurb: 'A machine older than any realm, still turning under the sand.' },
	necropolis: { name: 'Pyramid Necropolis', blurb: 'Streets of the dead, and three tombs that rise above them.' },
	summit: { name: 'The High Peak', blurb: 'A path winding up to where the whole country lies open.' },
	grotto: { name: 'Linked Caverns', blurb: 'Galleries that run under the hills and come up somewhere else.' },
	airship: { name: 'The Airship', blurb: 'A deck under canvas, with nothing below but cloud.' },
	starship: { name: 'Your Ship', blurb: 'Narrow corridors, a crew who know you, and the dark outside.' },
	asteroid: { name: 'Asteroid Diggings', blurb: 'A tumbling rock seamed with ore. Watch your air.' },
	derelict: { name: 'Derelict Hulk', blurb: 'A dead vessel. Something aboard did not die.' },
	vault: { name: 'The Strongroom', blurb: 'Someone else’s money, and someone else’s guards.' },
	isle: { name: 'Far Isle', blurb: 'A shore no road reaches.' },
};

export const DISTRICTS = ['Gate Ward', 'Guild Ward', 'Low Docks', 'High Court'] as const;

/** the great works within reach of a town: cities hold the Great City, keeps stand by a Great Castle */
export function megaNear(townId: string, townKind: string): MegaKind[] {
	const fixed: MegaKind[] = townKind === 'city' ? ['city'] : townKind === 'keep' ? ['castle'] : [];
	const rest = (Object.keys(MEGA) as MegaKind[]).filter((k) => k !== 'city' && !fixed.includes(k) && !(VENTURE_PLACES as string[]).includes(k));
	const rng = new RNG(hash('mega', townId));
	while (fixed.length < 4) fixed.push(...rest.splice(rng.int(0, rest.length - 1), 1));
	return fixed;
}

export interface MegaData {
	map: GameMap;
	spawn: { x: number; z: number; yaw: number };
	meta: Map<number, Interact>;
	npcs: { name: string; role: NpcRole; sprite: string; x: number; z: number; wander: boolean }[];
	foes: { type: string; x: number; z: number; boss?: boolean; bossName?: string }[];
	chests: { x: number; z: number; bonus: number }[];
	giants: { x: number; z: number; r: number; kind: GiantKind; seed: number }[];
	label: string;
}

const TRADES: [NpcRole, string, string][] = [
	['smith', 'merchant', 'Forge'], ['alch', 'merchant', 'Still'], ['inn', 'merchant', 'Rest'], ['guild', 'guard', 'Hall'], ['temple', 'priest', 'Shrine'], ['bank', 'banker', 'Counting House'],
];

class Builder {
	readonly t: Uint8Array;
	readonly ceil: Float32Array;
	readonly elev: Float32Array;
	readonly meta = new Map<number, Interact>();
	readonly npcs: MegaData['npcs'] = [];
	readonly foes: MegaData['foes'] = [];
	readonly chests: MegaData['chests'] = [];
	readonly giants: MegaData['giants'] = [];
	private taken = new Set<string>();
	private houses = 0;

	constructor(readonly w: number, readonly h: number, readonly rng: RNG, readonly key: string, fill: number) {
		this.t = new Uint8Array(w * h).fill(fill);
		this.ceil = new Float32Array(w * h);
		this.elev = new Float32Array(w * h);
	}

	inside(x: number, y: number) {
		return x > 0 && y > 0 && x < this.w - 1 && y < this.h - 1;
	}
	get(x: number, y: number) {
		return this.t[y * this.w + x];
	}
	set(x: number, y: number, v: number, height = 0) {
		if (!this.inside(x, y)) return;
		this.t[y * this.w + x] = v;
		this.ceil[y * this.w + x] = height;
	}
	rect(x: number, y: number, w: number, h: number, v: number, height = 0) {
		for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) this.set(i, j, v, height);
	}
	disc(cx: number, cy: number, r: number, v: number) {
		for (let j = cy - r; j <= cy + r; j++) for (let i = cx - r; i <= cx + r; i++) if ((i - cx) ** 2 + (j - cy) ** 2 <= r * r) this.set(i, j, v);
	}
	/** a square ring of wall with a gap three wide in the middle of each named side */
	ring(x: number, y: number, w: number, h: number, v: number, height: number, gaps: string) {
		for (let i = x; i < x + w; i++) {
			this.set(i, y, v, height);
			this.set(i, y + h - 1, v, height);
		}
		for (let j = y; j < y + h; j++) {
			this.set(x, j, v, height);
			this.set(x + w - 1, j, v, height);
		}
		const mx = x + (w >> 1);
		const my = y + (h >> 1);
		for (let d = -1; d <= 1; d++) {
			if (gaps.includes('N')) this.set(mx + d, y, T.PATH);
			if (gaps.includes('S')) this.set(mx + d, y + h - 1, T.PATH);
			if (gaps.includes('W')) this.set(x, my + d, T.PATH);
			if (gaps.includes('E')) this.set(x + w - 1, my + d, T.PATH);
		}
	}
	name(tag: string) {
		return fullName(`${this.key}:${tag}`, this.taken);
	}
	person(role: NpcRole, sprite: string, x: number, y: number, wander = true, title = '') {
		const name = this.name(`p${this.npcs.length}`);
		this.npcs.push({ name: title ? `${title} ${name}` : name, role, sprite, x: x + 0.5, z: y + 0.5, wander });
	}
	/** people scattered over open ground in a region */
	crowd(n: number, x: number, y: number, w: number, h: number, role: NpcRole = 'villager', sprite = 'villager', title = '') {
		for (let placed = 0, tries = 0; placed < n && tries < n * 30; tries++) {
			const i = this.rng.int(x, x + w - 1);
			const j = this.rng.int(y, y + h - 1);
			const v = this.get(i, j);
			if (v !== T.PATH && v !== T.GRASS && v !== T.PLAZA && v !== T.SAND && v !== T.BRIDGE && v !== T.MOSS) continue;
			this.person(role, sprite, i, j, true, title);
			placed++;
		}
	}
	/** a house with a door in its south or north face; returns false if the ground is not free */
	house(x: number, y: number, w: number, h: number, north = false, type?: Interact['type']): boolean {
		for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) {
			const v = this.inside(i, j) ? this.get(i, j) : T.WALL;
			if (v !== T.GRASS && v !== T.PATH && v !== T.PLAZA && v !== T.SAND && v !== T.MOSS && v !== T.BRIDGE) return false;
		}
		const wall = this.rng.pick([T.BWALL, T.BWALL2, T.BWALL3, T.BWALL4, T.BWALL5, T.BWALL6, T.BWALL8]);
		this.rect(x, y, w, h, wall, this.rng.pick([1.7, 2.3, 2.9]));
		const dx = x + (w >> 1);
		const dy = north ? y : y + h - 1;
		const n = this.houses++;
		this.set(dx, dy, T.BDOOR, 1.8);
		const trade = type ? TRADES.find((tr) => tr[0] === type) : undefined;
		const family = this.name(`house${n}`).split(' ')[1];
		this.meta.set(dy * this.w + dx, { type: type ?? 'house', houseId: `${this.key}:h${n}`, label: trade ? `The ${family} ${trade[2]}` : `${family} House` });
		if (trade) this.person(trade[0], trade[1], dx, north ? dy - 1 : dy + 1, false);
		return true;
	}
	/** one of each trade, then plain homes, wherever they will fit in a region */
	quarter(x: number, y: number, w: number, h: number, homes: number, trades = 6) {
		let t = 0;
		for (let n = 0, tries = 0; n < homes + trades && tries < (homes + trades) * 60; tries++) {
			const bw = this.rng.int(4, 6);
			const bh = this.rng.int(3, 5);
			const bx = this.rng.int(x, x + Math.max(0, w - bw));
			const by = this.rng.int(y, y + Math.max(0, h - bh));
			if (!this.house(bx, by, bw, bh, this.rng.chance(0.4), t < trades ? TRADES[t][0] as Interact['type'] : undefined)) continue;
			t++;
			n++;
		}
	}
	foe(type: string, x: number, y: number, bossName?: string) {
		this.foes.push({ type, x, z: y, boss: !!bossName, bossName });
	}
	/** foes on open ground within a region */
	pack(types: string[], n: number, x: number, y: number, w: number, h: number) {
		for (let placed = 0, tries = 0; placed < n && tries < n * 40; tries++) {
			const i = this.rng.int(x, x + w - 1);
			const j = this.rng.int(y, y + h - 1);
			const v = this.get(i, j);
			if (v !== T.PATH && v !== T.GRASS && v !== T.SAND && v !== T.MOSS && v !== T.BRIDGE && v !== T.PLAZA) continue;
			this.foe(this.rng.pick(types), i, j);
			placed++;
		}
	}
	chest(x: number, y: number, bonus: number) {
		this.chests.push({ x: x + 0.5, z: y + 0.5, bonus });
	}
	giant(x: number, y: number, r: number, kind: GiantKind) {
		for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r) this.set(i, j, T.COLOSSUS);
		this.giants.push({ x, z: y, r, kind, seed: hash(this.key, 'giant', this.giants.length) });
	}
	gate(x: number, y: number, id: string, label: string) {
		this.set(x, y, T.GATE, 2);
		this.meta.set(y * this.w + x, { type: 'mega', id, label });
	}
}

type Made = { b: Builder; spawn: [number, number]; theme?: GameMap['theme'] };

const MAKE: Record<MegaKind, (key: string, rng: RNG, district: number) => Made> = {
	castle(key, rng) {
		const b = new Builder(110, 110, rng, key, T.GRASS);
		b.ring(8, 8, 94, 94, T.CITY_WALL, 4.5, 'S');
		b.ring(24, 20, 62, 62, T.CITY_WALL, 5, 'S');
		b.ring(40, 28, 30, 28, T.CITY_WALL, 5.5, 'S');
		b.rect(54, 56, 3, 52, T.PATH);
		b.rect(10, 88, 90, 2, T.PATH);
		b.quarter(10, 84, 40, 16, 8);
		b.quarter(62, 84, 38, 16, 8, 0);
		b.quarter(27, 60, 26, 20, 6, 2);
		b.quarter(58, 60, 26, 20, 6, 2);
		b.house(47, 32, 16, 10, false, 'castle');
		for (const [x, y] of [[9, 9], [99, 9], [9, 99], [99, 99], [25, 21], [83, 21]]) b.rect(x - 1, y - 1, 3, 3, T.CITY_WALL, 7);
		b.crowd(16, 26, 58, 58, 22, 'guard', 'guard', 'Sentry');
		b.crowd(8, 42, 44, 26, 10, 'guard', 'knight', 'Sir');
		b.person('ruler', 'noble_m', 55, 48, false, 'Castellan');
		b.crowd(30, 10, 84, 90, 16);
		b.pack(['bandit', 'orc'], 8, 10, 10, 90, 9);
		b.foe('orc', 16, 14, 'The Siege-Captain Who Stayed');
		b.chest(17, 13, 3);
		b.chest(68, 30, 2);
		return { b, spawn: [55, 105] };
	},
	cave(key, rng) {
		const b = new Builder(112, 112, rng, key, T.BOULDER);
		for (let n = 0; n < 34; n++) b.disc(rng.int(16, 96), rng.int(16, 96), rng.int(6, 14), T.MOSS);
		b.disc(56, 56, 24, T.MOSS);
		b.disc(78, 34, 16, T.WATER);
		// tunnels that always lead out to the far ends
		for (const [tx, ty] of [[20, 20], [92, 92]]) for (let i = 0; i <= 80; i++) {
			const x = Math.round(56 + ((tx - 56) * i) / 80);
			const y = Math.round(56 + ((ty - 56) * i) / 80);
			b.rect(x - 1, y - 1, 3, 3, T.MOSS);
		}
		b.rect(54, 56, 3, 52, T.PATH);
		b.rect(20, 56, 70, 2, T.PATH);
		b.quarter(32, 58, 48, 28, 12);
		for (let n = 0; n < 26; n++) {
			const x = rng.int(12, 46);
			const y = rng.int(12, 46);
			if (b.get(x, y) === T.MOSS && Math.abs(x - y) > 5) b.giant(x + 0.5, y + 0.5, rng.range(0.9, 2.2), 'mushroom');
		}
		for (let n = 0; n < 14; n++) {
			const x = rng.int(12, 100);
			const y = rng.int(12, 100);
			if (b.get(x, y) === T.MOSS && Math.abs(x - y) > 5) b.giant(x + 0.5, y + 0.5, rng.range(0.8, 1.6), 'crystal');
		}
		b.crowd(28, 30, 56, 52, 32);
		b.crowd(5, 30, 52, 52, 8, 'guard', 'guard', 'Warden');
		b.pack(['spider', 'slime', 'giant_bat'], 16, 10, 10, 90, 34);
		b.foe('ogre', 22, 22, 'Old Gloomgut of the Deep');
		b.chest(20, 20, 4);
		b.chest(92, 92, 2);
		return { b, spawn: [55, 104], theme: 'cave' };
	},
	bridge(key, rng) {
		const b = new Builder(36, 240, rng, key, T.WATER);
		b.rect(9, 1, 18, 238, T.BRIDGE);
		b.rect(16, 1, 4, 238, T.PATH);
		let t = 0;
		for (let y = 12; y < 224; y += 9) {
			if (y % 72 < 9) {
				b.ring(9, y, 18, 6, T.CITY_WALL, 4, 'NS');
				b.person('guard', 'guard', 14, y + 3, false, 'Tollkeeper');
				continue;
			}
			b.house(10, y, 5, 5, false, t < 6 ? (TRADES[t++][0] as Interact['type']) : undefined);
			b.house(21, y, 5, 5);
		}
		b.crowd(46, 15, 40, 6, 190);
		b.crowd(10, 15, 40, 6, 190, 'guard', 'guard', 'Bridgeman');
		b.pack(['bandit'], 6, 10, 4, 16, 24);
		b.foe('orc', 18, 6, 'The Toll-Eater of the Far Pier');
		b.chest(12, 4, 3);
		return { b, spawn: [17, 234] };
	},
	forest(key, rng) {
		const b = new Builder(128, 128, rng, key, T.GRASS);
		b.rect(63, 2, 3, 124, T.PATH);
		b.rect(20, 66, 88, 2, T.PATH);
		b.disc(64, 66, 12, T.PLAZA);
		b.quarter(36, 46, 56, 40, 12, 3);
		// a worn track out to the oldest tree
		for (let i = 0; i <= 90; i++) b.rect(Math.round(18 + (46 * i) / 90), Math.round(16 + (50 * i) / 90), 2, 2, T.PATH);
		for (let n = 0; n < 70; n++) {
			const x = rng.int(8, 119);
			const y = rng.int(8, 119);
			const r = rng.range(1.4, 3.6);
			if ([-4, 0, 4].every((dx) => [-4, 0, 4].every((dy) => !b.inside(x + dx, y + dy) || b.get(x + dx, y + dy) === T.GRASS))) b.giant(x + 0.5, y + 0.5, r, 'tree');
		}
		for (let n = 0; n < 900; n++) {
			const x = rng.int(2, 125);
			const y = rng.int(2, 125);
			if (b.get(x, y) === T.GRASS) b.set(x, y, T.TREE);
		}
		b.crowd(24, 38, 50, 52, 34);
		b.crowd(4, 38, 50, 52, 34, 'guard', 'ranger', 'Ranger');
		b.pack(['wolf', 'boar', 'bear', 'spider'], 18, 6, 6, 116, 34);
		b.foe('treant', 20, 18, 'The First Root');
		b.chest(18, 16, 4);
		return { b, spawn: [64, 122] };
	},
	city(key, rng, district) {
		const b = new Builder(96, 96, rng, `${key}:${district}`, T.GRASS);
		b.ring(2, 2, 92, 92, T.CITY_WALL, 4, '');
		for (let x = 4; x < 92; x++) for (const y of [24, 47, 70]) b.rect(x, y, 1, 2, T.PATH);
		for (let y = 4; y < 92; y++) for (const x of [24, 47, 70]) b.rect(x, y, 2, 1, T.PATH);
		b.disc(47, 47, 7, T.PLAZA);
		for (const [x, y] of [[4, 4], [27, 4], [50, 4], [73, 4], [4, 27], [73, 27], [4, 73], [27, 73], [50, 73], [73, 73], [4, 50], [73, 50], [27, 27], [50, 27], [27, 50], [50, 50]]) b.quarter(x, y, 19, 18, 4, x === 27 && y === 27 ? 6 : 0);
		const warden = ['guard', 'knight', 'guard', 'knight'][district];
		b.crowd(14, 4, 4, 88, 88, 'guard', warden, `${DISTRICTS[district].split(' ')[0]} Watch`);
		b.crowd(70 - district * 8, 4, 4, 88, 88);
		if (district === 2) b.pack(['bandit'], 8, 60, 60, 30, 30);
		if (district === 3) b.person('ruler', 'noble_m', 47, 44, false, 'Lord Regent');
		b.chest(90, 90, 2 + district);
		const next = (district + 1) % 4;
		const prev = (district + 3) % 4;
		b.gate(93, 48, `city:${next}`, `To the ${DISTRICTS[next]}`);
		b.gate(2, 48, `city:${prev}`, `To the ${DISTRICTS[prev]}`);
		b.rect(3, 47, 2, 3, T.PATH);
		b.rect(91, 47, 2, 3, T.PATH);
		return { b, spawn: [47, 90] };
	},
	wall(key, rng) {
		const b = new Builder(200, 56, rng, key, T.GRASS);
		b.rect(1, 20, 198, 4, T.CITY_WALL, 6);
		b.rect(99, 20, 3, 4, T.PATH);
		for (let x = 10; x < 195; x += 22) b.rect(x, 18, 5, 8, T.CITY_WALL, 8.5);
		b.rect(1, 36, 198, 2, T.PATH);
		b.rect(99, 2, 3, 52, T.PATH);
		b.quarter(10, 40, 80, 14, 8);
		b.quarter(110, 40, 80, 14, 8, 0);
		b.crowd(30, 4, 26, 192, 10, 'guard', 'guard', 'Wallwarden');
		b.crowd(18, 4, 38, 192, 14);
		b.person('ruler', 'knight', 103, 30, false, 'Marshal');
		b.pack(['orc', 'goblin', 'bandit'], 20, 4, 3, 192, 15);
		b.foe('ogre', 30, 6, 'The Breaker of Gates');
		b.chest(28, 5, 3);
		return { b, spawn: [100, 52] };
	},
	bones(key, rng) {
		const b = new Builder(72, 180, rng, key, T.SAND);
		b.rect(34, 2, 4, 176, T.PATH);
		for (let y = 22; y < 150; y += 16) {
			b.giant(12.5, y + 0.5, 2.6, 'ribs');
			b.giant(59.5, y + 0.5, 2.6, 'ribs');
		}
		b.giant(36.5, 14.5, 8, 'rock');
		b.quarter(18, 40, 14, 100, 8, 3);
		b.quarter(40, 40, 16, 100, 8, 3);
		b.crowd(34, 18, 40, 38, 110);
		b.crowd(4, 18, 40, 38, 110, 'guard', 'guard', 'Bonewarden');
		b.pack(['skeleton', 'wraith'], 12, 6, 4, 24, 30);
		b.foe('lich', 50, 14, 'The Last Priest of the Fallen');
		b.chest(52, 12, 4);
		return { b, spawn: [36, 174] };
	},
	sky(key, rng) {
		const b = new Builder(112, 112, rng, key, T.SKY_VOID);
		const isles: [number, number, number][] = [[56, 90, 14], [56, 56, 16], [22, 58, 13], [90, 54, 13], [56, 22, 14], [20, 20, 9], [92, 90, 9]];
		for (const [x, y, r] of isles) b.disc(x, y, r, T.GRASS);
		const span = (x1: number, y1: number, x2: number, y2: number) => {
			const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
			for (let i = 0; i <= n; i++) {
				const x = Math.round(x1 + ((x2 - x1) * i) / n);
				const y = Math.round(y1 + ((y2 - y1) * i) / n);
				for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) if (b.get(x + dx, y + dy) === T.SKY_VOID) b.set(x + dx, y + dy, T.BRIDGE);
			}
		};
		for (const [a, c] of [[0, 1], [1, 2], [1, 3], [1, 4], [2, 5], [3, 6]]) span(isles[a][0], isles[a][1], isles[c][0], isles[c][1]);
		b.quarter(44, 44, 24, 24, 3, 3);
		b.quarter(46, 80, 20, 20, 3, 0);
		b.quarter(13, 49, 18, 18, 2, 1);
		b.quarter(81, 45, 18, 18, 2, 1);
		b.crowd(22, 30, 44, 52, 56);
		b.crowd(4, 44, 44, 24, 24, 'guard', 'guard', 'Skywarden');
		b.pack(['harpy', 'skywisp'], 9, 44, 10, 24, 24);
		b.foe('wyvern', 56, 16, 'The Chain-Gnawer');
		b.chest(20, 20, 3);
		b.chest(92, 90, 3);
		return { b, spawn: [56, 98] };
	},
	machine(key, rng) {
		const b = new Builder(104, 104, rng, key, T.SAND);
		b.ring(12, 8, 80, 62, T.CITY_WALL, 5, 'S');
		b.ring(28, 18, 48, 40, T.CITY_WALL, 4, 'NEW');
		b.rect(51, 56, 3, 46, T.PATH);
		for (const [x, y, k] of [[20, 16, 'chimney'], [84, 16, 'chimney'], [20, 60, 'headframe'], [84, 60, 'headframe'], [52, 30, 'mast'], [40, 38, 'mast'], [64, 38, 'mast']] as const) b.giant(x + 0.5, y + 0.5, 3, k);
		for (let n = 0; n < 160; n++) {
			const x = rng.int(14, 89);
			const y = rng.int(10, 67);
			if (b.get(x, y) === T.SAND) b.set(x, y, T.PILLAR, 3);
		}
		b.quarter(14, 76, 34, 24, 6, 3);
		b.quarter(58, 76, 34, 24, 6, 3);
		b.crowd(22, 14, 74, 78, 28);
		b.crowd(3, 30, 68, 44, 8, 'guard', 'guard', 'Engine Guard');
		b.pack(['clockwork_spider', 'golem'], 12, 14, 10, 76, 58);
		b.foe('golem', 52, 24, 'The Regulator, Still Running');
		b.chest(52, 20, 5);
		return { b, spawn: [52, 99] };
	},
	necropolis(key, rng) {
		const b = new Builder(120, 120, rng, key, T.SAND);
		b.rect(59, 40, 3, 78, T.PATH);
		b.giant(60.5, 26.5, 12, 'pyramid');
		b.giant(26.5, 40.5, 8, 'pyramid');
		b.giant(94.5, 40.5, 8, 'pyramid');
		for (let y = 50; y < 96; y += 6) for (let x = 14; x < 108; x += 7) if (Math.abs(x - 60) > 6) b.rect(x, y, 3, 2, T.BWALL7, 1.3);
		b.quarter(16, 100, 36, 16, 4, 3);
		b.quarter(70, 100, 36, 16, 4, 3);
		b.crowd(12, 14, 98, 92, 20);
		b.crowd(4, 40, 96, 40, 8, 'guard', 'guard', 'Tomb Watch');
		b.pack(['skeleton', 'wraith', 'necromancer'], 22, 10, 44, 100, 52);
		b.foe('lich', 60, 42, 'The King Who Would Not Lie Still');
		b.chest(60, 40, 5);
		b.chest(26, 50, 2);
		return { b, spawn: [60, 116] };
	},
	summit(key, rng) {
		const b = new Builder(64, 96, rng, key, T.BOULDER);
		// switchbacks climb a slope that rises gently enough to walk
		const legs = 8;
		let step = 0;
		const path = (x: number, y: number) => {
			const rise = Math.min(3, step * 0.008);
			for (let dx = 0; dx < 3; dx++) for (let dy = 0; dy < 3; dy++) {
				const i = (y + dy) * b.w + x + dx;
				if (b.get(x + dx, y + dy) !== T.BOULDER) continue;
				b.set(x + dx, y + dy, T.GRASS);
				b.elev[i] = rise;
			}
		};
		b.rect(6, 82, 52, 10, T.GRASS);
		for (let leg = 0; leg < legs; leg++) {
			const y = 80 - leg * 9;
			const east = leg % 2 === 0;
			for (let i = 0; i <= 46; i++, step++) path(east ? 8 + i : 54 - i, y);
			if (leg < legs - 1) for (let i = 0; i <= 9; i++, step++) path(east ? 54 : 8, y - i);
		}
		for (let y = 6; y < 20; y++) for (let x = 20; x < 44; x++) {
			b.set(x, y, T.GRASS);
			b.elev[y * b.w + x] = 3;
		}
		for (let y = 19; y < 22; y++) for (let x = 7; x < 24; x++) if (b.get(x, y) !== T.BOULDER) b.elev[y * b.w + x] = 3;
		b.person('villager', 'ranger', 30, 12, false, 'Hermit');
		b.person('villager', 'villager', 14, 86, true, 'Porter');
		b.pack(['wolf', 'harpy'], 7, 8, 30, 48, 40);
		b.foe('frostgiant', 36, 9, 'The Old Man of the Peak');
		b.chest(40, 8, 4);
		return { b, spawn: [32, 87] };
	},
	grotto(key, rng) {
		const b = new Builder(100, 100, rng, key, T.BOULDER);
		const rooms: [number, number][] = [[50, 86], [50, 60], [22, 56], [78, 56], [22, 24], [78, 24], [50, 14]];
		for (const [x, y] of rooms) b.disc(x, y, rng.int(7, 10), T.MOSS);
		for (const [a, c] of [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6]]) {
			const [x1, y1] = rooms[a];
			const [x2, y2] = rooms[c];
			const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
			for (let i = 0; i <= n; i++) b.rect(Math.round(x1 + ((x2 - x1) * i) / n) - 1, Math.round(y1 + ((y2 - y1) * i) / n) - 1, 3, 3, T.MOSS);
		}
		for (const [x, y] of [rooms[2], rooms[3], rooms[4], rooms[5]]) b.giant(x + 3.5, y + 3.5, 1.4, rng.chance(0.5) ? 'crystal' : 'mushroom');
		b.crowd(5, 40, 78, 20, 14);
		b.pack(['spider', 'giant_bat', 'slime', 'skeleton'], 18, 10, 10, 80, 60);
		b.foe('drake', 50, 12, 'The Sleeper Under the Hills');
		b.chest(50, 9, 4);
		b.chest(22, 22, 2);
		b.gate(80, 22, 'far', 'A shaft of daylight: the other side of the hills');
		return { b, spawn: [50, 88], theme: 'cave' };
	},
	airship(key, rng) {
		const b = new Builder(40, 88, rng, key, T.SKY_VOID);
		for (let y = 6; y < 82; y++) {
			const half = Math.round(11 * Math.sin((Math.PI * (y - 2)) / 86)) + 2;
			b.rect(20 - half, y, half * 2, 1, T.BRIDGE);
		}
		b.house(13, 16, 6, 5, false, 'inn');
		b.house(22, 16, 6, 5);
		b.house(11, 34, 5, 6, false, 'smith');
		b.house(24, 34, 5, 6);
		b.giant(20.5, 46.5, 2, 'mast');
		b.person('ruler', 'knight', 20, 11, false, 'Captain');
		b.crowd(14, 10, 24, 20, 52, 'villager', 'villager', 'Deckhand');
		b.chest(20, 8, 1);
		return { b, spawn: [20, 74] };
	},
	starship(key, rng) {
		const b = new Builder(48, 80, rng, key, T.WALL);
		b.rect(21, 6, 6, 70, T.PLAZA);
		for (const [x, y] of [[8, 12], [28, 12], [8, 32], [28, 32], [8, 52], [28, 52]] as const) {
			b.rect(x, y, 12, 12, T.PLAZA);
			b.rect(x < 20 ? x + 12 : x - 1, y + 5, 1, 3, T.PLAZA);
		}
		b.rect(14, 2, 20, 6, T.PLAZA);
		for (const [role, sprite, x, y, title] of [['ruler', 'knight', 24, 4, 'First Mate'], ['smith', 'merchant', 13, 17, 'Engineer'], ['alch', 'merchant', 33, 17, 'Surgeon'], ['inn', 'merchant', 13, 37, 'Cook'], ['guild', 'guard', 33, 37, 'Gunner']] as const) b.person(role, sprite, x, y, false, title);
		b.crowd(6, 9, 52, 30, 12, 'villager', 'villager', 'Spacer');
		b.chest(11, 62, 1);
		return { b, spawn: [24, 70] };
	},
	asteroid(key, rng) {
		const b = new Builder(80, 80, rng, key, T.SKY_VOID);
		b.disc(40, 40, 32, T.SAND);
		for (let n = 0; n < 120; n++) {
			const x = rng.int(12, 68);
			const y = rng.int(12, 62);
			if (b.get(x, y) === T.SAND) b.set(x, y, T.BOULDER);
		}
		b.crowd(3, 30, 60, 20, 8, 'villager', 'villager', 'Miner');
		b.pack(['void_horror', 'slime'], 9, 14, 12, 52, 34);
		for (const [x, y] of [[20, 24], [58, 22], [40, 14], [16, 44], [64, 46]]) b.chest(x, y, 2);
		return { b, spawn: [40, 66] };
	},
	derelict(key, rng) {
		const b = new Builder(56, 96, rng, key, T.WALL);
		b.rect(26, 4, 4, 88, T.PLAZA);
		for (let y = 10; y < 78; y += 14) for (const x of [10, 34]) {
			b.rect(x, y, 12, 10, T.PLAZA);
			b.rect(x < 20 ? 22 : 30, y + 4, 4, 2, T.PLAZA);
		}
		b.pack(['void_horror', 'cyber_drone', 'wraith'], 16, 10, 4, 36, 70);
		b.foe('void_horror', 28, 7, 'What Ate the Crew');
		b.chest(12, 12, 4);
		b.chest(44, 26, 3);
		b.chest(28, 5, 5);
		return { b, spawn: [28, 86] };
	},
	vault(key, rng) {
		const b = new Builder(48, 64, rng, key, T.WALL);
		b.rect(8, 40, 32, 18, T.PLAZA);
		b.rect(22, 26, 4, 14, T.PLAZA);
		b.rect(8, 22, 32, 4, T.PLAZA);
		b.rect(8, 10, 4, 12, T.PLAZA);
		b.rect(36, 10, 4, 12, T.PLAZA);
		b.rect(12, 6, 24, 10, T.PLAZA);
		for (const [x, y] of [[14, 46], [33, 46], [24, 28], [10, 16], [38, 16], [24, 23]]) b.foe('bandit', x, y);
		b.chest(18, 8, 4);
		b.chest(24, 7, 5);
		b.chest(30, 8, 4);
		return { b, spawn: [24, 54] };
	},
	isle(key, rng) {
		const b = new Builder(80, 80, rng, key, T.WATER);
		b.disc(40, 40, 26, T.SAND);
		b.disc(40, 38, 19, T.GRASS);
		b.rect(39, 40, 2, 30, T.BRIDGE);
		b.quarter(26, 30, 28, 20, 4, 1);
		for (let n = 0; n < 90; n++) {
			const x = rng.int(22, 58);
			const y = rng.int(20, 27);
			if (b.get(x, y) === T.GRASS) b.set(x, y, T.TREE);
		}
		b.crowd(10, 24, 44, 32, 14);
		b.pack(['boar', 'drowned'], 6, 20, 16, 40, 16);
		b.chest(40, 20, 4);
		return { b, spawn: [40, 66] };
	},
};

export function genMega(kind: MegaKind, townId: string, district = 0): MegaData {
	const key = `mega:${townId}:${kind}`;
	const { b, spawn, theme = 'town' } = MAKE[kind](key, new RNG(hash(key, district)), district);
	const [sx, sz] = spawn;
	// the way back stands just behind where one arrives
	b.rect(sx - 1, sz - 1, 3, 3, T.PATH);
	b.gate(sx, sz + 2, 'home', 'The road back to town');
	b.set(sx, sz + 1, T.PATH);
	const map: GameMap = { w: b.w, h: b.h, t: b.t, ceil: b.ceil, elev: b.elev, kind: 'mega', theme, explored: new Uint8Array(b.w * b.h) };
	const label = kind === 'city' ? `${MEGA.city.name}: ${DISTRICTS[district]}` : MEGA[kind].name;
	return { map, spawn: { x: sx + 0.5, z: sz + 0.5, yaw: 0 }, meta: b.meta, npcs: b.npcs, foes: b.foes, chests: b.chests, giants: b.giants, label };
}
