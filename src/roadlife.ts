import { townName } from './npc';
// Life on the roads: carts and travellers that move in real time, wrecks, camps and raids.
// What stands where depends on the place, the day and the three-hour watch.
import * as THREE from 'three';
import { faceCard, makeCard, type Card } from './cards';
import { audio } from './audio';
import { randomLoot } from './items';
import { gainXp, maxHp, maxMp } from './player';
import { RNG, hash } from './rng';
import { S, advanceClock, save } from './state';
import { T, isSolid, type GameMap } from './types';
import { h, ui } from './ui';

/** a straight stretch of road: along x at a fixed z, or along z at a fixed x */
export interface RoadLine {
	axis: 'x' | 'z';
	at: number;
	from: number;
	to: number;
	/** world coordinate of the road itself, and of map coordinate 0 along it, so encounters keep their place when the window moves */
	key: number;
	base: number;
	/** a railway: only trains run on it */
	rail?: boolean;
}

export interface RoadHost {
	elevAt(x: number, z: number): number;
	sprite(name: string, size: number): THREE.Sprite;
	/** a painted person of a trade (merchant, guard, priest, mage, villager), the same for the same seed */
	folk(role: string, seed: number, size: number): THREE.Sprite;
	removeSprite(s: THREE.Sprite): void;
	spawnFoe(key: string, type: 'bandit' | 'wolf', x: number, z: number): void;
	foesAlive(prefix: string): boolean;
	trade(kind: 'smith' | 'alch'): void;
	/** hire on with a caravan; false when there is nowhere for it to go */
	escortCaravan(): boolean;
	robbed(): void;
	/** back to play after a choice screen */
	resume(): void;
}

type Kind = 'wagon' | 'caravan' | 'traveller' | 'pilgrims' | 'patrol' | 'broken' | 'camp' | 'raid' | 'beasts' | 'injured' | 'bard' | 'peddler' | 'shrine' | 'toll' | 'funeral' | 'circus' | 'prisoners' | 'hunter' | 'star' | 'quarrel' | 'train';

interface Thing {
	id: string;
	kind: Kind;
	x: number;
	z: number;
	line: RoadLine;
	/** tiles per second along the line; 0 for things that stay put */
	speed: number;
	body: THREE.Group;
	folk: { sprite: THREE.Sprite; dx: number; dz: number; size: number }[];
	flames: THREE.Mesh[];
	/** paintings standing in for the shapes, turned to the camera */
	cards: Card[];
	stage: 'idle' | 'fighting';
}

/** painted sheets installed in public/assets: spr_vehicle_01–16 (carts, coaches, trains, motor haulers, strider) and spr_roadside_01–16 (nests, tents, shrine, toll, crater, racks) */
const VEHICLES_READY = true;
const ROADSIDE_READY = true;
const pad = (n: number) => String(n).padStart(2, '0');
const vehicleArt = (n: number) => `cut:spr_vehicle_${pad(n)}:b`;
const roadsideArt = (n: number) => `cut:spr_roadside_${pad(n)}:b`;
/** the painted beast for each kind that pulls a cart */
const BEAST_ART: Record<string, string> = { horse: 'cut:spr_animal_13:b', ox: 'cut:spr_animal_12:b', camel: 'cut:spr_animal_64:b', strider: vehicleArt(16) };

const MOVING: Kind[] = ['wagon', 'caravan', 'traveller', 'pilgrims', 'patrol', 'funeral', 'circus'];
/** encounters with carts that cannot be walked through */
const CARTS = new Set<Kind>(['train', 'wagon', 'caravan', 'broken', 'raid', 'beasts', 'peddler', 'circus', 'prisoners', 'quarrel']);
const WEIGHTS: [Kind, number, number][] = [
	// kind, weight by day, weight by night
	['wagon', 18, 5],
	['caravan', 8, 2],
	['traveller', 16, 4],
	['pilgrims', 6, 2],
	['patrol', 8, 8],
	['broken', 10, 8],
	['camp', 6, 20],
	['raid', 6, 12],
	['beasts', 4, 10],
	['injured', 5, 4],
	['bard', 4, 3],
	['peddler', 7, 1],
	['shrine', 4, 3],
	['toll', 5, 4],
	['funeral', 3, 1],
	['circus', 4, 2],
	['prisoners', 4, 3],
	['hunter', 5, 3],
	['star', 1, 5],
	['quarrel', 4, 1],
];
/** only these are safe to meet inside town walls */
const CIVIL = new Set<Kind>(['wagon', 'caravan', 'traveller', 'pilgrims', 'patrol', 'broken', 'bard', 'peddler', 'funeral', 'circus', 'quarrel']);

export class RoadLife {
	things: Thing[] = [];
	private lines: RoadLine[] = [];
	private map: GameMap | null = null;
	private modern = false;
	private town = false;
	private timer = 0;
	private counter = 0;
	private t = 0;
	private box = new THREE.BoxGeometry(1, 1, 1);
	private wheel = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).rotateX(Math.PI / 2);
	private cover = new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2);
	private cone = new THREE.ConeGeometry(0.5, 1, 5);
	private mats = new Map<string, THREE.Material>();
	/** cards made for the thing being put together */
	private building: Card[] = [];
	/** the view's camera, which painted traffic turns to face */
	camera: THREE.Camera | null = null;

	constructor(
		private scene: THREE.Scene,
		private host: RoadHost,
	) {}

	clear() {
		for (const thing of this.things) this.dispose(thing);
		this.things = [];
		this.lines = [];
		this.map = null;
	}

	private dispose(thing: Thing) {
		this.scene.remove(thing.body);
		for (const f of thing.folk) this.host.removeSprite(f.sprite);
	}

	/** gives up what is on the road without taking it down, to be handed back to `spawn` */
	release(): Thing[] {
		const things = this.things;
		this.things = [];
		return things;
	}

	/** `carry` is the traffic of the window just left, and how far the country has shifted since */
	spawn(o: { map: GameMap; lines: RoadLine[]; seed: number; modern: boolean; town: boolean; carry?: { things: Thing[]; dx: number; dz: number } }) {
		this.clear();
		this.map = o.map;
		this.lines = o.lines;
		this.modern = o.modern;
		this.town = o.town;
		this.timer = 0;
		const watch = Math.floor(S.clock / 180);
		const night = S.clock < 360 || S.clock > 1170;
		const carry = o.carry;
		for (const th of carry?.things ?? []) {
			th.x += carry!.dx;
			th.z += carry!.dz;
			const along = th.line.axis === 'x' ? th.x : th.z;
			const line = o.lines.find((l) => l.axis === th.line.axis && l.key === th.line.key && !!l.rail === !!th.line.rail);
			if (!line || along < line.from + 1 || along > line.to - 1) {
				this.dispose(th);
				continue;
			}
			th.line = line;
			this.things.push(th);
			this.place(th);
		}
		/** whether this stretch of this road was already on show before the window moved */
		const seen = (line: RoadLine, along: number) => {
			if (!carry) return false;
			const a = along - (line.axis === 'x' ? carry.dx : carry.dz);
			const across = line.at - (line.axis === 'x' ? carry.dz : carry.dx);
			return a >= line.from + 1 && a <= line.to - 1 && across > 3 && across < line.to - 2;
		};
		for (const line of o.lines) {
			if (line.rail) {
				const rng = new RNG(hash(o.seed, 'train', line.key, S.day, watch));
				const id = `train:${line.key}`;
				if (this.things.some((th) => th.id === id) || seen(line, line.to / 2)) continue;
				this.add('train', line, rng.range(line.from + 8, line.to - 4), rng, `train:${line.key}`);
				continue;
			}
			for (let slot = Math.floor((line.base + line.from) / 15); slot * 15 - line.base < line.to; slot++) {
				const rng = new RNG(hash(o.seed, S.day, watch, line.axis, line.key, slot));
				if (!rng.chance(o.town ? 0.32 : 0.62)) continue;
				const pool = WEIGHTS.filter(([k]) => !o.town || CIVIL.has(k));
				let roll = rng.next() * pool.reduce((n, w) => n + (night ? w[2] : w[1]), 0);
				const kind = (pool.find((w) => (roll -= night ? w[2] : w[1]) <= 0) ?? pool[0])[0];
				const along = slot * 15 - line.base + rng.range(3, 12);
				if (along < line.from + 1 || along > line.to - 1) continue;
				const id = `${o.seed}:${S.day}:${watch}:${line.axis}:${line.key}:${slot}`;
				if (seen(line, along) || this.things.some((th) => th.id === id)) continue;
				this.add(kind, line, along, rng, id);
			}
		}
	}

	/** a station town's track, added after the roads */
	addRail(line: RoadLine) {
		this.lines.push(line);
		const rng = new RNG(hash('train', line.key, S.day, Math.floor(S.clock / 180)));
		this.add('train', line, rng.range(line.from + 8, line.to - 4), rng, `train:${line.key}`);
	}

	private mat(color: number, glow = false): THREE.Material {
		const key = `${color}:${glow}`;
		let m = this.mats.get(key);
		if (!m) this.mats.set(key, (m = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color })));
		return m;
	}

	private part(g: THREE.Group, geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, glow = false): THREE.Mesh {
		const m = new THREE.Mesh(geo, this.mat(color, glow));
		m.position.set(x, y, z);
		m.scale.set(sx, sy, sz);
		g.add(m);
		return m;
	}

	/** a painting in place of shapes, facing +x along with the rest of the thing */
	private card(g: THREE.Object3D, art: string, long: number, tall: number, x = 0, z = 0) {
		this.building.push(makeCard(g, art, long, tall, x, z));
	}

	/** a vehicle facing +x; `cell` picks a particular painted cart */
	private vehicle(g: THREE.Group, offset: number, rng: RNG, wrecked: boolean, cell?: number) {
		const v = new THREE.Group();
		v.position.x = offset;
		const wheels: THREE.Mesh[] = [];
		const form = rng.int(0, 3);
		if (VEHICLES_READY) {
			const load = this.modern ? 0 : rng.int(0, 5);
			const n = cell ?? (wrecked ? 6 : this.modern ? (form === 3 ? 15 : form === 2 ? 14 : 13) : [1, 1, 3, 4, 2, 5][load]);
			this.card(v, vehicleArt(n), this.modern ? 1.9 : 1.75, this.modern ? 1.3 : 1.45);
			if (!wrecked && !this.modern) this.card(v, BEAST_ART[rng.pick(['horse', 'horse', 'ox', 'camel', 'strider'])], 1.0, 0.95, 1.45);
			// spilt cargo beside a wreck
			if (wrecked && cell === undefined) {
				if (ROADSIDE_READY) this.card(g, roadsideArt(16), 0.9, 0.7, rng.range(-1, 1), rng.range(0.7, 1.3));
				else for (let i = 0; i < 4; i++) this.part(g, this.box, 0x8c6c3c, rng.range(-1.2, 1.2), 0.14, rng.range(0.6, 1.4), 0.28, 0.28, 0.28).rotation.y = rng.range(0, 3);
			}
			g.add(v);
			return;
		}
		if (this.modern && form === 3) {
			// a motorbike hauling a box trailer
			const paint = rng.pick([0xa83c2c, 0x2c4c6c, 0x3c3c40, 0xc89828]);
			this.part(v, this.box, paint, 0.55, 0.45, 0, 0.7, 0.22, 0.22);
			this.part(v, this.box, 0x242024, 0.35, 0.62, 0, 0.35, 0.12, 0.24);
			this.part(v, this.box, 0x8c8c94, 0.85, 0.72, 0, 0.06, 0.3, 0.4);
			for (const wx of [0.2, 0.95]) wheels.push(this.part(v, this.wheel, 0x181418, wx, 0.25, 0, 0.5, 0.5, 0.12));
			this.part(v, this.box, rng.pick([0x7c5832, 0x5c6c5c]), -0.45, 0.45, 0, 0.7, 0.4, 0.55);
		} else if (this.modern && form === 2) {
			// a tracked hauler
			const paint = rng.pick([0x6c7038, 0x8c6c3c, 0x50565c]);
			this.part(v, this.box, paint, 0, 0.6, 0, 1.5, 0.45, 0.72);
			this.part(v, this.box, paint, 0.3, 0.98, 0, 0.6, 0.36, 0.55);
			this.part(v, this.box, 0xa8d8e8, 0.61, 1.0, 0, 0.03, 0.2, 0.42);
			for (const s of [-0.44, 0.44]) this.part(v, this.box, 0x201c1c, 0, 0.22, s, 1.75, 0.36, 0.2);
			this.part(v, this.box, 0x2c2420, -0.5, 1.15, 0.2, 0.12, 0.7, 0.12);
		} else if (this.modern) {
			const paint = rng.pick([0x7a4a30, 0x4a6a5a, 0x6a6a72, 0x8a7a34, 0x9c3c34, 0x34507c]);
			if (form === 1) for (let i = 0; i < 3; i++) this.part(v, this.box, rng.pick([0x8c6c3c, 0x5c7c8c, 0x7c4c3c]), -0.5 + i * 0.32, 0.8, rng.range(-0.12, 0.12), 0.28, 0.34, 0.34);
			this.part(v, this.box, paint, -0.2, 0.42, 0, 1.25, 0.42, 0.7);
			this.part(v, this.box, paint, 0.62, 0.55, 0, 0.45, 0.65, 0.68);
			this.part(v, this.box, 0xa8d8e8, 0.86, 0.68, 0, 0.04, 0.24, 0.54);
			this.part(v, this.box, 0xffe890, 0.87, 0.36, 0.22, 0.04, 0.1, 0.12, true);
			this.part(v, this.box, 0xffe890, 0.87, 0.36, -0.22, 0.04, 0.1, 0.12, true);
		} else {
			this.part(v, this.box, 0x6a4a2c, 0, 0.4, 0, 1.25, 0.2, 0.7);
			for (const s of [-0.33, 0.33]) this.part(v, this.box, 0x7c5832, 0, 0.55, s, 1.25, 0.18, 0.06);
			const load = rng.int(0, 5);
			if (load <= 1) this.part(v, this.cover, rng.pick([0xd8ceb0, 0xb0906c, 0x9c4c40, 0x5c7080, 0x6c8c54, 0x8c5c8c]), -0.08, 0.6, 0, 1.0, 0.85, 0.72);
			else if (load === 2) for (let i = 0; i < 4; i++) this.part(v, this.box, 0x9c7840, -0.4 + i * 0.26, 0.66, rng.range(-0.15, 0.15), 0.22, 0.24, 0.24);
			else if (load === 3) for (let i = 0; i < 5; i++) this.part(v, this.wheel, 0x8c5c34, -0.4 + (i % 3) * 0.4, 0.68 + (i > 2 ? 0.26 : 0), 0, 0.3, 0.3, 0.45);
			else if (load === 4) this.part(v, this.cone, 0xd8b850, -0.1, 0.9, 0, 1.15, 0.75, 0.75);
			else {
				// a closed coach with lit windows
				const paint = rng.pick([0x5c2c2c, 0x24344c, 0x2c4434]);
				this.part(v, this.box, paint, -0.1, 0.95, 0, 0.9, 0.65, 0.66);
				this.part(v, this.box, 0x2c2018, -0.1, 1.32, 0, 1.0, 0.1, 0.74);
				for (const s of [-0.34, 0.34]) this.part(v, this.box, 0xffd880, -0.1, 1.02, s, 0.3, 0.22, 0.02, true);
			}
			if (!wrecked) {
				// horse, ox or camel between the shafts
				const beast = rng.pick(['horse', 'horse', 'ox', 'camel', 'strider']);
				const coat = beast === 'strider' ? rng.pick([0x6c8c4c, 0x8c4c7c, 0x4c7c8c]) : rng.pick([0x5a3c24, 0x2c241e, 0xa89888, 0x7c4a28]);
				if (beast === 'ox') {
					this.part(v, this.box, coat, 1.2, 0.55, 0, 0.6, 0.38, 0.36);
					for (const s of [-0.2, 0.2]) this.part(v, this.box, 0xe0d8c0, 1.72, 1.02, s, 0.07, 0.07, 0.26);
				} else if (beast === 'camel') {
					this.part(v, this.cone, coat, 1.15, 0.85, 0, 0.4, 0.34, 0.28);
					this.part(v, this.box, coat, 1.62, 1.05, 0, 0.12, 0.5, 0.12);
				} else if (beast === 'strider') {
					for (let i = 0; i < 3; i++) this.part(v, this.cone, 0xf0c040, 1.05 + i * 0.18, 0.8, 0, 0.1, 0.26, 0.08);
				}
				this.part(v, this.box, coat, 1.22, 0.52, 0, 0.62, 0.28, 0.26);
				this.part(v, this.box, coat, 1.55, 0.76, 0, 0.18, 0.38, 0.18);
				this.part(v, this.box, coat, 1.68, 0.92, 0, 0.3, 0.17, 0.16);
				for (const [lx, lz] of [[1.0, 0.1], [1.0, -0.1], [1.45, 0.1], [1.45, -0.1]]) this.part(v, this.box, coat, lx, 0.2, lz, 0.08, 0.4, 0.08);
				for (const s of [-0.2, 0.2]) this.part(v, this.box, 0x4a3420, 0.85, 0.42, s, 0.7, 0.05, 0.05);
			}
		}
		for (const [wx, wz] of [[-0.45, 0.42], [0.45, 0.42], [-0.45, -0.42], [0.45, -0.42]]) wheels.push(this.part(v, this.wheel, 0x2c2018, wx, 0.25, wz, 0.5, 0.5, 0.1));
		if (wrecked) {
			v.rotation.set(0.28, 0, -0.1);
			// one wheel has come off
			const lost = wheels[1];
			lost.position.set(0.95, 0.06, 0.95);
			lost.rotation.x = Math.PI / 2;
			for (let i = 0; i < 4; i++) this.part(g, this.box, 0x8c6c3c, rng.range(-1.2, 1.2), 0.14, rng.range(0.6, 1.4), 0.28, 0.28, 0.28).rotation.y = rng.range(0, 3);
		}
		g.add(v);
	}

	private add(kind: Kind, line: RoadLine, along: number, rng: RNG, id: string) {
		const moving = MOVING.includes(kind) || kind === 'train';
		const body = new THREE.Group();
		const folk: Thing['folk'] = [];
		const flames: THREE.Mesh[] = [];
		this.building = [];
		const person = (name: string, dx: number, dz: number, size = 0.85) => {
			const role = name === 'mage_npc' ? 'mage' : ['merchant', 'guard', 'priest'].includes(name) ? name : 'villager';
			folk.push({ sprite: this.host.folk(role, hash(id, 'folk', folk.length), size), dx, dz, size });
		};
		const fire = (x: number, z: number) => {
			if (ROADSIDE_READY) return this.card(body, roadsideArt(10), 0.9, 0.7, x, z);
			for (let i = 0; i < 3; i++) this.part(body, this.box, 0x3c2818, x, 0.06, z, 0.55, 0.09, 0.1).rotation.y = i * 1.05;
			for (let i = 0; i < 3; i++) flames.push(this.part(body, this.cone, [0xff5a10, 0xffa020, 0xffe060][i], x, 0.22 + i * 0.04, z, 0.34 - i * 0.09, 0.42 - i * 0.06, 0.34 - i * 0.09, true));
		};
		switch (kind) {
			case 'wagon':
				this.vehicle(body, 0, rng, false);
				person('merchant', -0.2, 0.75);
				break;
			case 'caravan':
				for (let i = 0; i < 3; i++) this.vehicle(body, -i * (this.modern ? 2.1 : 2.8), rng, false);
				person('merchant', 0.2, 0.75);
				person('guard', -2.6, 0.8);
				person('guard', -5.2, -0.8);
				break;
			case 'traveller':
				person(rng.pick(['villager', 'villager2', 'farmer', 'miner']), 0, 0);
				break;
			case 'pilgrims':
				for (let i = 0; i < 4; i++) person('priest', -i * 0.8, (i % 2) * 0.5 - 0.25, 0.8);
				break;
			case 'patrol':
				for (let i = 0; i < 3; i++) person('guard', -i * 0.9, 0);
				break;
			case 'broken':
				this.vehicle(body, 0, rng, true);
				if (rng.chance(0.5)) person('villager', -1.1, -0.4);
				break;
			case 'camp': {
				const tone = rng.pick([0x8c6c4c, 0x5c6c50, 0x8c4c40]);
				if (ROADSIDE_READY) this.card(body, roadsideArt(tone === 0x5c6c50 ? 8 : 7), 1.5, 1.1, -1.1, 0.3);
				else this.part(body, this.cone, tone, -1.1, 0.4, 0.3, 1.25, 0.8, 1.25).rotation.y = Math.PI / 5;
				fire(0.5, 0);
				if (ROADSIDE_READY) {
					// a cot, a woodpile and the travellers' packs round the fire
					this.card(body, roadsideArt(12), 1.1, 0.75, -0.3, -1.1);
					this.card(body, roadsideArt(15), 0.8, 0.7, 1.3, -0.8);
					this.card(body, roadsideArt(16), 0.8, 0.65, -1.9, -0.5);
				} else for (const s of [-0.6, 0.6]) this.part(body, this.box, 0x5a3c22, 0.5, 0.12, s, 0.8, 0.2, 0.22);
				person(rng.pick(['villager', 'merchant', 'miner']), 1.2, 0.3);
				if (rng.chance(0.5)) person('villager2', 0.2, -0.9);
				break;
			}
			case 'raid':
			case 'beasts':
				this.vehicle(body, 0, rng, true);
				person('merchant', -1.4, -0.6);
				fire(1.5, 0.6);
				break;
			case 'injured':
				person(rng.pick(['villager', 'villager2']), 0, 0, 0.55);
				this.part(body, this.box, 0x8a2020, 0.3, 0.02, 0.2, 0.7, 0.02, 0.5);
				break;
			case 'bard':
				person('bard', 0, 0);
				this.part(body, this.box, 0x5a3c22, -0.5, 0.16, 0, 0.5, 0.3, 0.5);
				break;
			case 'peddler':
				this.vehicle(body, 0, rng, true, VEHICLES_READY ? 9 : undefined);
				body.children[body.children.length - 1].position.y = 0;
				if (!VEHICLES_READY) this.part(body, this.box, 0xb03c34, 0, 1.35, 0, 1.6, 0.08, 1.1);
				if (ROADSIDE_READY) this.card(body, roadsideArt(16), 0.8, 0.65, -1.2, 0.8);
				person('merchant', 0, 0.95);
				break;
			case 'shrine':
				if (ROADSIDE_READY) {
					this.card(body, roadsideArt(9), 0.9, 1.6);
					break;
				}
				this.part(body, this.box, 0x8c887c, 0, 0.25, 0, 0.8, 0.5, 0.8);
				this.part(body, this.box, 0x9c988c, 0, 0.9, 0, 0.28, 0.9, 0.28);
				this.part(body, this.box, 0x80e8ff, 0, 1.5, 0, 0.24, 0.24, 0.24, true).rotation.set(0.7, 0, 0.7);
				break;
		}
		switch (kind) {
			case 'toll':
				if (ROADSIDE_READY) this.card(body, roadsideArt(11), 1.8, 1.3, 0.9, -0.4);
				else {
					this.part(body, this.box, 0x6a4a2c, 0.9, 0.6, 0, 0.14, 1.2, 0.14);
					this.part(body, this.box, 0xc84030, 0.9, 1.05, -0.8, 0.1, 0.1, 1.6);
				}
				person('guard', 0, 0.5);
				person('villager', -0.8, -0.4);
				break;
			case 'funeral':
				if (VEHICLES_READY) this.card(body, vehicleArt(10), 1.7, 1.3);
				else this.part(body, this.box, 0x2c2420, 0, 0.55, 0, 1.0, 0.32, 0.42);
				for (const [i, dx] of [0.75, -0.75, -1.5, -2.2].entries()) person(i ? 'villager2' : 'priest', dx, (i % 2) * 0.5 - 0.2, 0.8);
				break;
			case 'circus':
				for (let i = 0; i < 2; i++) {
					this.vehicle(body, -i * 2.8, rng, false, VEHICLES_READY ? 8 : undefined);
					if (!VEHICLES_READY) this.part(body, this.box, [0xd83c8c, 0x3cb8d8][i], -i * 2.8, 1.15, 0, 0.7, 0.2, 0.72);
				}
				person('bard', 1.2, 0.8);
				person('mage_npc', -1.4, -0.8);
				person('villager2', -4.2, 0.7, 0.6);
				break;
			case 'prisoners':
				this.vehicle(body, 0, rng, false, VEHICLES_READY ? 7 : undefined);
				if (!VEHICLES_READY) {
					for (let i = -3; i <= 3; i++) for (const s of [-0.4, 0.4]) this.part(body, this.box, 0x3c3c44, i * 0.19, 0.9, s, 0.05, 0.75, 0.05);
					this.part(body, this.box, 0x3c3c44, 0, 1.28, 0, 1.3, 0.07, 0.9);
				}
				person('villager', -0.1, 0, 0.6);
				person('guard', 0.4, 0.85);
				break;
			case 'hunter':
				person('farmer', 0, 0);
				if (ROADSIDE_READY) this.card(body, roadsideArt(14), 1.0, 1.1, -0.8);
				else for (let i = 0; i < 3; i++) this.part(body, this.box, 0x8c5c34, -0.8, 0.15 + i * 0.12, (i - 1) * 0.2, 0.7, 0.14, 0.2);
				fire(0.9, 0.2);
				break;
			case 'star':
				if (ROADSIDE_READY) {
					this.card(body, roadsideArt(13), 1.8, 1.0);
					break;
				}
				this.part(body, this.cone, 0x3c3038, 0, 0.12, 0, 1.8, 0.24, 1.8);
				this.part(body, this.box, 0xa0f0ff, 0, 0.35, 0, 0.35, 0.35, 0.35, true).rotation.set(0.6, 0.4, 0.8);
				break;
			case 'train': {
				const paint = rng.pick([0x8c2c24, 0x2c4c3c, 0x2c3450, 0x3c3430]);
				for (let i = 0; i < 4; i++) {
					const car = new THREE.Group();
					car.position.x = -i * 2.3;
					if (VEHICLES_READY) {
						this.card(car, vehicleArt(i ? 12 : 11), 2.2, 1.6);
						body.add(car);
						continue;
					}
					this.part(car, this.box, i ? 0x6c4c34 : paint, 0, 0.7, 0, 2.0, i ? 0.8 : 0.65, 0.8);
					if (!i) {
						this.part(car, this.box, paint, -0.6, 1.2, 0, 0.7, 0.5, 0.8);
						this.part(car, this.box, 0x242020, 0.65, 1.25, 0, 0.25, 0.55, 0.25);
						this.part(car, this.box, 0xffe890, 1.03, 0.7, 0, 0.05, 0.2, 0.2, true);
					} else for (const s of [-0.41, 0.41]) for (const wx of [-0.55, 0, 0.55]) this.part(car, this.box, 0xffd880, wx, 0.82, s, 0.28, 0.24, 0.02, true);
					for (const [wx, wz] of [[-0.65, 0.35], [0.65, 0.35], [-0.65, -0.35], [0.65, -0.35]]) this.part(car, this.wheel, 0x181414, wx, 0.25, wz, 0.45, 0.45, 0.12);
					body.add(car);
				}
				break;
			}
			case 'quarrel':
				this.vehicle(body, 0, rng, false);
				this.vehicle(body, -3.2, rng, false);
				person('merchant', -1.2, 0.8);
				person('merchant', -2.0, 0.8);
				break;
		}
		const dir = rng.chance(0.5) ? 1 : -1;
		// travellers keep to one side of the road, everything else sits beside it
		let side = kind === 'train' ? 0 : moving ? dir * 0.45 : rng.chance(0.5) ? 1.9 : -1.9;
		const at = (s: number): [number, number] => (line.axis === 'x' ? [along, line.at + s] : [line.at + s, along]);
		if (!this.open(...at(side))) side = moving ? 0 : side * 0.4;
		const [x, z] = at(side);
		if (!moving && !this.open(x, z)) {
			for (const f of folk) this.host.removeSprite(f.sprite);
			return;
		}
		const speed = moving ? dir * (kind === 'train' ? 5.5 : kind === 'traveller' ? 1.0 : kind === 'patrol' ? 1.3 : kind === 'funeral' ? 0.45 : this.modern ? 2.4 : 0.9) : 0;
		const thing: Thing = { id, kind, x, z, line, speed, body, folk, flames, cards: this.building, stage: 'idle' };
		this.building = [];
		this.scene.add(body);
		this.things.push(thing);
		this.place(thing);
	}

	private open(x: number, z: number): boolean {
		const m = this.map!;
		const tx = Math.floor(x);
		const ty = Math.floor(z);
		if (tx < 1 || ty < 1 || tx >= m.w - 1 || ty >= m.h - 1) return false;
		const k = m.t[ty * m.w + tx];
		return !isSolid(k) && k !== T.WATER && k !== T.LAVA;
	}

	private place(th: Thing) {
		const heading = th.line.axis === 'x' ? (th.speed < 0 ? Math.PI : 0) : th.speed < 0 ? Math.PI / 2 : -Math.PI / 2;
		th.body.position.set(th.x, this.host.elevAt(th.x, th.z), th.z);
		th.body.rotation.y = heading;
		const c = Math.cos(heading);
		const s = Math.sin(heading);
		for (const k of th.cards) faceCard(k, this.camera, heading, c, -s);
		for (const f of th.folk) {
			const x = th.x + f.dx * c + f.dz * s;
			const z = th.z - f.dx * s + f.dz * c;
			const walk = th.speed ? Math.abs(Math.sin(this.t * 7 + f.dx * 3)) * 0.05 : 0;
			f.sprite.position.set(x, this.host.elevAt(x, z) + f.size / 2 + walk, z);
		}
	}

	update(dt: number, px: number, pz: number) {
		if (!this.map) return;
		this.t += dt;
		for (const th of this.things) {
			// a train is long: measure to the nearest part of it
			const d = th.kind === 'train' ? Math.max(0, Math.hypot(th.x - px, th.z - pz) - 1) : Math.hypot(th.x - px, th.z - pz);
			// travellers pause when someone walks up to them
			if (th.speed && d > 2.6) {
				const step = th.speed * dt;
				const nx = th.line.axis === 'x' ? th.x + step : th.x;
				const nz = th.line.axis === 'z' ? th.z + step : th.z;
				const along = th.line.axis === 'x' ? nx : nz;
				const ahead = Math.sign(step) * 1.2;
				if (along < th.line.from + 1 || along > th.line.to - 1 || !this.open(th.line.axis === 'x' ? nx + ahead : nx, th.line.axis === 'z' ? nz + ahead : nz)) th.speed = -th.speed;
				else {
					th.x = nx;
					th.z = nz;
				}
			}
			th.flames.forEach((f, i) => f.scale.setY(Math.max(0.12, 0.42 - (i % 3) * 0.06 + Math.sin(this.t * 13 + i * 2) * 0.08)));
			this.place(th);
			if ((th.kind === 'raid' || th.kind === 'beasts') && th.stage === 'idle' && d < 14 && !this.done(th)) {
				th.stage = 'fighting';
				const type = th.kind === 'raid' ? 'bandit' : 'wolf';
				for (let i = 0; i < 3; i++) {
					const a = (i / 3) * Math.PI * 2;
					let x = th.x + Math.cos(a) * 2.4;
					let z = th.z + Math.sin(a) * 2.4;
					if (!this.open(x, z)) [x, z] = [th.x, th.z];
					this.host.spawnFoe(`road:${th.id}:${i}`, type, x, z);
				}
				ui.log(th.kind === 'raid' ? 'Raiders are looting a wagon ahead!' : 'Wolves circle a stranded wagon!', 'bad');
				audio.sfx('hurt');
			}
		}
		// fresh traffic keeps arriving from the far ends of the road
		this.timer += dt;
		if (this.timer > 22 && this.lines.length) {
			this.timer = 0;
			if (this.things.filter((th) => th.speed && th.kind !== 'train').length < (this.town ? 4 : 6)) {
				const rng = new RNG((Math.random() * 1e9) | 0);
				const roads = this.lines.filter((l) => !l.rail);
				if (!roads.length) return;
				const line = rng.pick(roads);
				const end = Math.hypot(line.from - (line.axis === 'x' ? px : pz)) > Math.hypot(line.to - (line.axis === 'x' ? px : pz)) ? line.from + 2 : line.to - 2;
				this.add(rng.pick(['wagon', 'traveller', 'wagon', 'patrol', 'pilgrims', 'caravan']), line, end, rng, `new:${S.day}:${this.counter++}`);
			}
		}
	}

	private done(th: Thing) {
		return (S.roadDone ?? []).includes(th.id);
	}

	private finish(th: Thing) {
		S.roadDone = [...(S.roadDone ?? []).slice(-200), th.id];
	}

	/** whether moving from (fromX,fromZ) to (x,z) would push into a cart */
	blocks(x: number, z: number, fromX: number, fromZ: number): boolean {
		return this.things.some((th) => {
			if (!CARTS.has(th.kind)) return false;
			// carts lie along the body's own x axis
			const c = Math.cos(th.body.rotation.y);
			const s = Math.sin(th.body.rotation.y);
			return th.body.children.some((part) => {
				if (!(part instanceof THREE.Group)) return false;
				// the horse stands out ahead, except at wrecks
				const horse = !this.modern && th.kind !== 'broken' && th.kind !== 'raid' && th.kind !== 'beasts' && th.kind !== 'peddler';
				return (this.modern ? [0, 0.55] : horse ? [0, 1.25] : [0]).some((along) => {
					const vx = th.x + (part.position.x + along) * c;
					const vz = th.z - (part.position.x + along) * s;
					const now = Math.hypot(x - vx, z - vz);
					// someone already overlapping may always back out
					return now < 0.82 && now < Math.hypot(fromX - vx, fromZ - vz);
				});
			});
		});
	}

	find(px: number, pz: number): { label: string; run: () => void } | null {
		let best: Thing | null = null;
		let bd = 3;
		for (const th of this.things) {
			if (th.kind === 'train') continue;
			const d = Math.hypot(th.x - px, th.z - pz);
			if (d < bd) [best, bd] = [th, d];
		}
		if (!best) return null;
		const th = best;
		if (th.stage === 'fighting' && this.host.foesAlive(`road:${th.id}:`)) return null;
		const spent = this.done(th);
		const labels: Record<Kind, string> = {
			wagon: 'Trade with the carter',
			caravan: 'Trade with the caravan',
			peddler: 'Browse the peddler’s wares',
			traveller: 'Hail the traveller',
			pilgrims: 'Walk a while with the pilgrims',
			patrol: 'Speak to the road patrol',
			bard: 'Listen to the bard',
			broken: 'Search the broken-down wagon',
			camp: 'Rest at the campfire',
			raid: 'Accept the merchant’s thanks',
			beasts: 'Accept the merchant’s thanks',
			injured: 'Help the wounded traveller',
			shrine: 'Pray at the wayside shrine',
			toll: 'Approach the toll bar',
			funeral: 'Pay your respects',
			circus: 'Watch the travelling players',
			prisoners: 'Look into the prison cart',
			hunter: 'Buy from the hunter',
			star: 'Examine the fallen star',
			quarrel: 'Step into the quarrel',
			train: '',
		};
		const repeatable: Kind[] = ['wagon', 'caravan', 'peddler', 'traveller', 'pilgrims', 'patrol', 'hunter'];
		if (spent && !repeatable.includes(th.kind)) return null;
		// whoever is there has a name, the same one for as long as they are on the road
		const unpeopled: Kind[] = ['broken', 'camp', 'shrine', 'star'];
		const who = unpeopled.includes(th.kind) ? '' : ` — ${townName(`thing:${th.id}`)}`;
		return { label: `[E] ${labels[th.kind]}${who}`, run: () => this.act(th) };
	}

	/** a short scene with two ways out */
	private choose(title: string, text: string, options: [string, () => void][]) {
		ui.panel(
			(b) => {
				b.append(
					h('h2', null, title),
					h('p', null, text),
					h(
						'div',
						{ class: 'menu', style: 'max-width:none' },
						...options.map(([label, run]) =>
							h('button', { onclick: () => { ui.close(); run(); save(); } }, label),
						),
					),
				);
			},
			{ narrow: true, onClose: () => this.host.resume() },
		);
	}

	private act(th: Thing) {
		const p = S.player;
		const rng = new RNG((Math.random() * 1e9) | 0);
		const rumour = () => (S.world.rumours.length ? rng.pick(S.world.rumours) : 'The road is long and the news is old.');
		const gold = (n: number) => {
			p.gold += n;
			audio.sfx('coin');
		};
		const loot = () => {
			const it = randomLoot(rng, Math.min(5, Math.floor(p.lvl / 3)));
			p.inv.push(it);
			ui.log(`You receive: ${it.name}`, 'gold');
		};
		const ambush = (n: number) => {
			for (let i = 0; i < n; i++) this.host.spawnFoe(`road:${th.id}:amb${i}`, 'bandit', th.x + (i - 1) * 0.8, th.z);
		};
		switch (th.kind) {
			case 'toll': {
				const toll = 15 + p.lvl * 5;
				this.choose('Toll Bar', `“${toll} gold for the road, friend. Or you can argue with my blade.”`, [
					[`Pay ${toll} gold`, () => {
						if (p.gold < toll) return ui.log('You cannot cover the toll.', 'bad');
						p.gold -= toll;
						this.finish(th);
						ui.log('The bar lifts.', 'info');
					}],
					['Refuse and fight', () => {
						this.finish(th);
						ambush(3);
						ui.log('“Wrong answer.”', 'bad');
					}],
					['Walk away', () => {}],
				]);
				return;
			}
			case 'prisoners':
				this.choose('Prison Cart', '“I took bread, nothing more. The key is on the guard’s belt.”', [
					['Bribe the guard (60 gold)', () => {
						if (p.gold < 60) return ui.log('The guard laughs at your purse.', 'bad');
						p.gold -= 60;
						this.finish(th);
						loot();
						ui.log('Freed, the prisoner presses something into your hand and runs.', 'good');
					}],
					['Break the lock', () => {
						this.finish(th);
						S.society.bounty += 40;
						ambush(2);
						ui.log('The escort turns on you. A bounty of 40 gold is on your head.', 'bad');
					}],
					['Leave it to the law', () => {}],
				]);
				return;
			case 'quarrel':
				this.choose('Merchants at Odds', 'Two carters each swear the other clipped a wheel. Both look to you.', [
					['Side with the first', () => {
						this.finish(th);
						gold(30);
						ui.log('The first carter pays you for your honest eyes.', 'gold');
					}],
					['Make them split the cost', () => {
						this.finish(th);
						advanceClock(30);
						const gain = 12 + p.lvl * 4;
						ui.log(`Both grumble, both agree. You learn something about people. (+${gain} xp)`, 'good');
						gainXp(p, gain).forEach((m) => ui.log(m, 'gold'));
					}],
					['Keep walking', () => {}],
				]);
				return;
			case 'hunter': {
				const price = 18;
				if (p.gold < price) {
					ui.log('“Fresh meat is eighteen gold.”', 'info');
					return;
				}
				p.gold -= price;
				p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * 0.3));
				audio.sfx('coin');
				ui.log('You eat roast meat by the hunter’s fire.', 'good');
				return;
			}
			case 'funeral':
				advanceClock(15);
				p.mp = maxMp(p);
				ui.log(`You walk a few steps with the mourners. One of them says: “${rumour()}”`, 'info');
				break;
			case 'circus':
				advanceClock(45);
				p.mp = maxMp(p);
				p.hp = Math.min(maxHp(p), p.hp + 10);
				audio.sfx('levelup');
				ui.log('Fire-eaters and a talking crow. You leave lighter of heart.', 'good');
				break;
			case 'star':
				advanceClock(20);
				if (rng.chance(0.25)) {
					p.hp = Math.max(1, p.hp - Math.round(maxHp(p) * 0.25));
					ui.log('The stone flares and burns your hands.', 'bad');
				}
				loot();
				gold(rng.int(40, 120));
				ui.log('You chip star-metal from the crater.', 'gold');
				break;
			case 'wagon':
				this.host.trade(rng.chance(0.5) ? 'smith' : 'alch');
				return;
			case 'caravan':
				// one already guarded or robbed has nothing further to offer but its wares
				if (this.done(th)) {
					this.host.trade(rng.chance(0.5) ? 'smith' : 'alch');
					return;
				}
				this.choose('A Caravan on the Road', 'The master eyes your weapons. “Buying, or looking for work?”', [
					['Trade', () => this.host.trade(rng.chance(0.5) ? 'smith' : 'alch')],
					['Hire on as a guard', () => {
						if (!this.host.escortCaravan()) {
							ui.log('“We have no further to go that wants guarding.”', 'info');
							return;
						}
						this.finish(th);
						// whoever was waiting for a thinly guarded train shows itself
						for (let i = 0; i < 2; i++) this.host.spawnFoe(`road:${th.id}:g${i}`, 'bandit', th.x + 5 + i * 2, th.z + 4 - i * 6);
						ui.log('Raiders break from cover!', 'bad');
					}],
					['Rob them', () => {
						this.finish(th);
						for (let i = 0; i < 3; i++) this.host.spawnFoe(`road:${th.id}:r${i}`, 'bandit', th.x - 3 + i * 2.5, th.z + (i % 2 ? 3 : -3));
						gold(rng.int(80, 160));
						loot();
						this.host.robbed();
						ui.log('You seize the strongbox. The guards draw steel.', 'bad');
					}],
					['Keep walking', () => {}],
				]);
				return;
			case 'peddler':
				this.host.trade('alch');
				return;
			case 'traveller':
				ui.log(`“${rumour()}”`, 'info');
				return;
			case 'pilgrims':
				advanceClock(20);
				p.mp = Math.min(maxMp(p), p.mp + 10);
				ui.log(`The pilgrims share bread and news: “${rumour()}”`, 'good');
				return;
			case 'patrol':
				ui.log(S.society.bounty > 0 ? `“There’s a price of ${S.society.bounty} on a face like yours. Walk carefully.”` : `“Keep your blade loose out here. ${rumour()}”`, 'info');
				return;
			case 'bard':
				p.mp = maxMp(p);
				audio.sfx('levelup');
				ui.log('The song clears your head. Mana restored.', 'good');
				break;
			case 'broken': {
				advanceClock(20);
				const roll = rng.next();
				if (roll < 0.2) {
					ui.log('It was bait! Bandits rise from the ditch.', 'bad');
					for (let i = 0; i < 2; i++) this.host.spawnFoe(`road:${th.id}:amb${i}`, 'bandit', th.x, th.z);
				} else if (roll < 0.6) loot();
				else {
					const n = rng.int(15, 70);
					gold(n);
					ui.log(`You right the axle and find ${n} gold under the seat.`, 'gold');
				}
				break;
			}
			case 'camp':
				advanceClock(240);
				p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * 0.6));
				p.mp = maxMp(p);
				ui.log(`You sleep by the fire for four hours. Over breakfast: “${rumour()}”`, 'good');
				break;
			case 'raid':
			case 'beasts': {
				const n = rng.int(50, 120) + p.lvl * 8;
				gold(n);
				ui.log(`“You saved my life and my load.” +${n} gold.`, 'gold');
				loot();
				break;
			}
			case 'injured': {
				const potion = p.inv.find((i) => i.kind === 'potion' && i.heal);
				if (!potion) {
					ui.log('You have no healing draught to spare.', 'bad');
					return;
				}
				p.inv.splice(p.inv.indexOf(potion), 1);
				gold(45);
				ui.log('The colour returns to their face. They press 45 gold into your hand.', 'good');
				break;
			}
			case 'shrine':
				p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * 0.35));
				audio.sfx('potion');
				ui.log('Warmth runs through you at the shrine.', 'good');
				break;
		}
		this.finish(th);
		save();
	}
}
