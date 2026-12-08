// Wild animals assembled from each world's creature species. They graze, wander, flee or follow.
import * as THREE from 'three';
import { BESTIARY, herdOf, dwellers, type Haunt } from './bestiary';
import type { Creature, Genome } from './genesis';
import type { Look } from './looks';
import { RNG, hash } from './rng';
import { S } from './state';
import { T, isSolid, type GameMap } from './types';
import { SURFACE_DROP, bedDepth, currentAt, type WaterField } from './water';
import { cardMat, faceCard, makeCard, outline, stepTint, type Card as PaintCard } from './cards';

/** lives in the water: moves through it rather than over the ground */
export const swims = (c: Creature) => c.plan === 'swimmer' || !!c.swim;

/** land animals are drawn at this share of their modelled size, so a cow stands a little under a townsperson's shoulder */
export const BEAST_SCALE = 0.5;
/** water life keeps its modelled size: halved, small fish vanish under the surface */
const scaleOf = (c: Creature) => (swims(c) ? 1 : BEAST_SCALE);

export interface Nest {
	x: number;
	z: number;
	species: Creature;
	group: THREE.Group;
	/** the painting standing in for the sticks and eggs */
	card?: PaintCard;
}

/** spr_roadside_01–06 are nests: small, big sticks, burrow, hive, web, buried eggs */
const NESTS_READY = true;
function nestArt(c: Creature): { art: string; size: number } {
	const n = c.name.toLowerCase();
	const cell = /spider|web/.test(n) ? 5 : c.antennae || /bee|wasp|beetle|ant\b/.test(n) ? 4 : c.plan === 'serpent' || c.shell || /lizard|croc|turtle|snake|drake|wyvern|basilisk/.test(n) ? 6 : c.plan === 'flyer' ? (c.size > 0.6 ? 2 : 1) : 3;
	return { art: `cut:spr_roadside_${String(cell).padStart(2, '0')}:b`, size: cell === 2 ? 1.1 : cell === 4 ? 0.9 : 0.7 };
}

export interface Animal {
	species: Creature;
	group: THREE.Group;
	legs: THREE.Object3D[];
	wings: THREE.Object3D[];
	segments: THREE.Object3D[];
	x: number;
	z: number;
	heading: number;
	wait: number;
	phase: number;
	homeX: number;
	homeZ: number;
	/** how far this one trusts you */
	trust: number;
	fed: boolean;
	calm: boolean;
	/** seconds left running from you */
	spooked: number;
	/** how big this one is beside a grown adult */
	grown: number;
	/** the grown animal a young one keeps beside */
	parent?: Animal;
	/** preys on smaller kinds */
	hunter: boolean;
	/** seconds until a hunter is hungry again */
	fedFor: number;
	/** seconds a flier stays on the ground */
	resting: number;
	/** a whale's blow, shown as it breathes */
	spout?: THREE.Object3D;
	/** how high in the open water an animal swims, below the sea */
	swimY?: number;
	/** the painting standing in for the model */
	card?: Card;
}

/** painted sheets installed as public/assets/spr_animal_NN (16 a sheet, in BESTIARY order); the rest stay modelled */
const SHEETS_READY = [true, true, true, true, true, true, true];
const PAINTED = new Map<string, number>(BESTIARY.map((e, i) => [e.c.name, i + 1]));

const artName = (n: number, c: Creature) => `cut:spr_animal_${String(n).padStart(2, '0')}:${c.plan === 'flyer' || c.plan === 'floater' || swims(c) ? 'c' : 'b'}`;

/** the bestiary animal a world's own species looks most like: same body plan, nearest size, then legs, horns and neck */
const borrowed = new Map<string, number>();
function nearestPainted(c: Creature): number | null {
	const key = `${c.name}:${c.plan}:${c.size}:${c.legs}`;
	const got = borrowed.get(key);
	if (got !== undefined) return got || null;
	const kind = c.swim ?? (c.plan === 'swimmer' ? 'fish' : '');
	const scored = BESTIARY.map((e, i) => {
		const b = e.c;
		if (b.plan !== c.plan || (b.swim ?? (b.plan === 'swimmer' ? 'fish' : '')) !== kind) return null;
		const score = Math.abs(Math.log(b.size / Math.max(0.05, c.size))) + Math.abs(b.legs - c.legs) * 0.15 + (!b.horns !== !c.horns ? 0.4 : 0) + Math.abs(b.neck - c.neck) * 0.5 + (b.fabled ? 0.3 : 0);
		return { n: i + 1, score };
	})
		.filter((x): x is { n: number; score: number } => !!x && SHEETS_READY[(x.n - 1) >> 4])
		.sort((a, b) => a.score - b.score);
	// a little variety among the close ones, fixed per species
	const pick = scored.length ? scored[hash(c.name, 'look') % Math.min(3, scored.length)].n : 0;
	if (borrowed.size > 400) borrowed.clear();
	borrowed.set(key, pick);
	return pick || null;
}

/**
 * The painting for an animal: a bestiary kind's own, or a world species borrows the nearest one tinted to its skin.
 * Fliers, swimmers and drifters are centred, walkers stand. Null headless (tests have no canvas) or when not in.
 */
export function animalArt(c: Creature): { art: string; tint: number } | null {
	if (typeof document === 'undefined') return null;
	const own = PAINTED.get(c.name);
	if (own) return SHEETS_READY[(own - 1) >> 4] ? { art: artName(own, c), tint: 0xffffff } : null;
	const n = nearestPainted(c);
	return n ? { art: artName(n, c), tint: stepTint(c.skin) } : null;
}

/** a painted animal: one camera-facing card, mirrored to the way it walks */
interface Card {
	mesh: THREE.Mesh;
	/** side of the card in the group's units, 0 until the painting is in and measured */
	side: number;
	mid: boolean;
	art: string;
	/** the model's length (or wingspan) and height, in the group's units */
	long: number;
	tall: number;
}

/** what a stretch of country is, for choosing its animals */
export interface FaunaPlace {
	ox: number;
	oz: number;
	carry?: { animals: Animal[]; nests: Nest[]; dx: number; dz: number };
	look?: Look;
	layer?: string;
}

export class Fauna {
	animals: Animal[] = [];
	nests: Nest[] = [];
	private map: GameMap | null = null;
	private elevAt: (x: number, z: number) => number = () => 0;
	/** the water of the area as last drawn, for swimmers */
	waterOf: () => WaterField | null = () => null;
	/** below the sea every animal swims through the open */
	private undersea = false;
	private t = 0;
	private geo = {
		ball: new THREE.IcosahedronGeometry(0.5, 1),
		box: new THREE.BoxGeometry(1, 1, 1),
		cone: new THREE.ConeGeometry(0.5, 1, 6),
	};
	private mats = new Map<string, THREE.Material>();
	private cardGeo = new THREE.PlaneGeometry(1, 1);
	private box = new THREE.Box3();
	private size = new THREE.Vector3();
	private q = new THREE.Quaternion();
	private right = new THREE.Vector3();
	/** the view's camera, which painted animals turn to face */
	camera: THREE.Camera | null = null;

	constructor(private scene: THREE.Scene) {}

	clear() {
		for (const a of this.animals) this.scene.remove(a.group);
		this.animals = [];
		for (const n of this.nests) this.scene.remove(n.group);
		this.nests = [];
		this.map = null;
	}

	private part(to: THREE.Object3D, geo: keyof Fauna['geo'], color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, glow = false): THREE.Mesh {
		const key = `${color}:${glow}`;
		let m = this.mats.get(key);
		if (!m) this.mats.set(key, (m = glow ? new THREE.MeshBasicMaterial({ color }) : new THREE.MeshLambertMaterial({ color, flatShading: true })));
		const mesh = new THREE.Mesh(this.geo[geo], m);
		mesh.position.set(x, y, z);
		mesh.scale.set(sx, sy, sz);
		to.add(mesh);
		return mesh;
	}

	/** a standing model of a species, for pictures */
	model(c: Creature): THREE.Group {
		return this.build(c).group;
	}

	/** the model, or its painting sized to the model when there is one */
	private make(c: Creature): Pick<Animal, 'group' | 'legs' | 'wings' | 'segments' | 'spout' | 'card'> {
		const body = this.build(c);
		const paint = animalArt(c);
		if (!paint) return body;
		const art = paint.art;
		const g = body.group;
		g.updateMatrixWorld(true);
		this.box.setFromObject(g).getSize(this.size);
		const flier = c.plan === 'flyer' || !!c.wings;
		const long = (flier ? Math.max(this.size.x, this.size.z) : this.size.x) / g.scale.x;
		const tall = this.size.y / g.scale.x;
		for (const ch of [...g.children]) if (ch !== body.spout) g.remove(ch);
		const mesh = new THREE.Mesh(this.cardGeo, cardMat(art, !!c.glow, paint.tint));
		mesh.visible = false;
		g.add(mesh);
		return { group: g, legs: [], wings: [], segments: [], spout: body.spout, card: { mesh, side: 0, mid: art.endsWith(':c'), art, long, tall } };
	}

	/** turns a painted animal's card to the camera, mirrored to its heading, with a step bob */
	private face(a: Animal, moving: boolean, airborne: boolean) {
		const k = a.card;
		if (!k) return;
		if (!k.side) {
			// the painted outline fits inside the model's box
			const o = outline(k.art, (k.mesh.material as THREE.MeshLambertMaterial).map!);
			if (!o) return;
			k.side = Math.min(k.long / o.w, k.tall / o.h);
			k.mesh.visible = true;
		}
		const cam = this.camera;
		const s = k.side;
		// walkers stand on their feet; fliers aloft, swimmers and drifters hang at their middle
		const hang = k.mid && (airborne || swims(a.species) || a.species.plan === 'floater');
		k.mesh.position.y = (hang ? 0 : s * 0.5) + (moving && !hang ? Math.abs(Math.sin(a.phase * 2)) * s * 0.04 : 0);
		if (!cam) return;
		// the group turns with the heading; undo that, then take the camera's turn (yaw only for those on the ground)
		cam.getWorldQuaternion(this.q);
		if (!hang) {
			this.right.set(0, 0, -1).applyQuaternion(this.q);
			this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.atan2(-this.right.x, -this.right.z));
		}
		k.mesh.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, a.heading).multiply(this.q);
		this.right.set(1, 0, 0).applyQuaternion(this.q);
		const toRight = Math.cos(a.heading) * this.right.x + Math.sin(a.heading) * this.right.z >= 0;
		// a painted flier beats its wings as a quick squash
		k.mesh.scale.set(toRight ? s : -s, s * (airborne ? 1 + Math.sin(this.t * 9 + a.phase) * 0.08 : 1), s);
	}

	/** builds one animal facing +x */
	private build(c: Creature): Pick<Animal, 'group' | 'legs' | 'wings' | 'segments' | 'spout'> {
		const g = new THREE.Group();
		const legs: THREE.Object3D[] = [];
		const wings: THREE.Object3D[] = [];
		const segments: THREE.Object3D[] = [];
		let spout: THREE.Object3D | undefined;
		const [bl, bh, bw] = c.body;
		const glow = !!c.glow;
		const swimmer = c.plan === 'swimmer';
		const lift = c.legLen ?? 1;
		const ground = swimmer
			? 0
			: c.legs
				? (c.plan === 'strider' ? 0.75 : c.plan === 'crawler' ? 0.28 : 0.42) * lift
				: c.plan === 'serpent' || c.plan === 'crawler'
					? bh * 0.35
					: 0.9;
		// swimmers are built round their middle, so they can be set at any depth
		const mid = swimmer ? 0 : ground + bh / 2;
		if (c.plan === 'serpent') {
			for (let i = 0; i < 7; i++) {
				const w = bw * (1 - i * 0.1);
				segments.push(this.part(g, 'ball', i % 2 && c.spots ? c.accent : c.skin, -i * bl * 0.32, mid, 0, bl * 0.5, w * 0.8, w, glow));
			}
		} else {
			this.part(g, 'ball', c.skin, 0, mid, 0, bl, bh, bw, glow);
			this.part(g, 'ball', c.belly, 0.04, mid - bh * 0.18, 0, bl * 0.82, bh * 0.7, bw * 0.86, glow);
		}
		if (c.plan === 'floater') {
			const n = c.tentacles ?? 6;
			for (let i = 0; i < n; i++) {
				const a = (i / n) * 6.28;
				segments.push(this.part(g, c.tentacles ? 'box' : 'cone', c.accent, Math.cos(a) * bl * 0.28, mid - bh * (c.tentacles ? 0.9 : 0.75), Math.sin(a) * bw * 0.28, c.tentacles ? 0.05 : 0.09, bh * (c.tentacles ? 1.6 : 1.5), c.tentacles ? 0.05 : 0.09, glow));
				if (!c.tentacles) segments[segments.length - 1].rotation.x = Math.PI;
			}
		}
		if (swimmer) {
			// a tail fin standing upright, or a whale's flat flukes, and a fin on the back
			const tail = new THREE.Group();
			tail.position.set(-bl * 0.5, mid, 0);
			if (c.swim === 'whale') this.part(tail, 'box', c.skin, -bl * 0.2, 0, 0, bl * 0.25, 0.05, bw * 1.4);
			else if (c.swim !== 'turtle') {
				this.part(tail, 'box', c.accent, -bl * 0.18, bh * 0.22, 0, bl * 0.28, bh * 0.55, 0.04).rotation.z = 0.5;
				this.part(tail, 'box', c.accent, -bl * 0.18, -bh * 0.22, 0, bl * 0.28, bh * 0.55, 0.04).rotation.z = -0.5;
			}
			g.add(tail);
			segments.push(tail);
			if (c.swim !== 'turtle' && bw < bl) this.part(g, 'cone', c.accent, -bl * 0.05, mid + bh * 0.55, 0, bl * 0.22, bh * 0.6, 0.04).rotation.z = 0.4;
			if (c.swim === 'whale') {
				spout = this.part(g, 'cone', 0xf0f8ff, bl * 0.25, mid + bh * 1.4, 0, 0.12, bh * 2, 0.12);
				spout.visible = false;
			}
		}
		// the head: a horse's is long and hangs a little forward
		const headLen = c.longHead ? 1.6 : 1;
		const hx = swimmer ? bl * 0.42 : bl * 0.5 + c.neck * 0.5 + c.head * 0.2 * headLen;
		const hy = swimmer ? mid : mid + c.neck * 0.75 + bh * 0.12;
		const tip = hx + c.head * 0.5 * headLen;
		if (c.neck > 0.25) this.part(g, 'box', c.skin, bl * 0.42 + c.neck * 0.2, (mid + hy) / 2, 0, 0.16 + c.head * 0.2, c.neck, 0.16, glow).rotation.z = -0.65;
		if (c.head > 0) {
			const head = this.part(g, 'ball', c.skin, hx, hy, 0, c.head * headLen, c.head * 0.85, c.head * 0.85, glow);
			if (c.longHead) head.rotation.z = -0.35;
		}
		if (c.snout) this.part(g, 'ball', c.belly, tip + c.snout * 0.3, hy - c.head * 0.12, 0, c.snout * 1.1, c.head * 0.5, c.head * 0.5);
		if (c.beak) {
			const beak = this.part(g, 'cone', c.accent, tip + c.beak * 0.45, hy - c.head * 0.05, 0, c.head * 0.32, c.beak, c.head * 0.32);
			beak.rotation.z = -Math.PI / 2;
		}
		if (c.trunk) {
			for (let i = 0; i < 4; i++) this.part(g, 'box', c.skin, tip + 0.05 + i * 0.04, hy - c.head * 0.3 - i * c.trunk * 0.22, 0, 0.16 - i * 0.02, c.trunk * 0.26, 0.16 - i * 0.02);
		}
		const eyeX = c.head > 0 ? hx + c.head * 0.42 * headLen : bl * 0.42;
		for (let i = 0; i < c.eyes; i++) {
			const z = c.eyes === 1 ? 0 : (i / (c.eyes - 1) - 0.5) * Math.max(c.head, 0.3) * 0.65;
			this.part(g, 'ball', 0xf8f8e0, eyeX, hy + c.head * 0.12, z, 0.1, 0.1, 0.1, true);
			this.part(g, 'box', 0x101018, eyeX + 0.05, hy + c.head * 0.12, z, 0.03, 0.045, 0.045, true);
		}
		if (c.ears) {
			for (const s of [-1, 1]) {
				const ez = s * c.head * 0.3;
				const ey = hy + c.head * 0.42;
				const ex = hx - c.head * 0.1;
				if (c.ears === 'point') this.part(g, 'cone', c.skin, ex, ey + c.head * 0.15, ez, c.head * 0.28, c.head * 0.42, c.head * 0.2);
				else if (c.ears === 'long') this.part(g, 'box', c.skin, ex - 0.02, ey + c.head * 0.55, ez * 0.7, c.head * 0.2, c.head * 1.3, c.head * 0.1).rotation.x = s * 0.15;
				else if (c.ears === 'round') this.part(g, 'ball', c.skin, ex, ey + c.head * 0.05, ez * 1.1, c.head * 0.32, c.head * 0.32, c.head * 0.14);
				else this.part(g, 'box', c.skin, ex, hy, s * c.head * 0.48, c.head * (c.trunk ? 0.9 : 0.25), c.head * (c.trunk ? 1.1 : 0.55), 0.04);
			}
		}
		for (let i = 0; i < c.horns; i++) {
			const s = i % 2 ? 1 : -1;
			const horn = this.part(g, 'cone', c.accent, hx - (i > 1 ? 0.14 : 0), hy + c.head * 0.55, c.horns === 1 ? 0 : s * c.head * 0.28, 0.09, c.head * (c.trunk ? 0.4 : 0.8), 0.09);
			// an elephant's are tusks, hanging forward from the mouth
			if (c.trunk) horn.position.set(tip, hy - c.head * 0.35, s * c.head * 0.25), horn.rotation.set(0, 0, -2.2);
			else horn.rotation.set(c.horns === 1 ? 0 : s * 0.4, 0, c.horns === 1 && c.longHead ? -0.9 : -0.25);
		}
		if (c.antennae) for (const s of [-1, 1]) this.part(g, 'box', c.accent, tip + 0.12, hy + c.head * 0.35, s * c.head * 0.25, 0.4, 0.02, 0.02).rotation.set(s * 0.3, 0, 0.6);
		if (c.claws) for (const s of [-1, 1]) this.part(g, 'ball', c.accent, bl * 0.62, mid - bh * 0.1, s * bw * 0.4, 0.24, 0.12, 0.14);
		if (c.mane) for (let i = 0; i < 5; i++) this.part(g, 'box', c.accent, bl * 0.35 + i * (hx - bl * 0.35) * 0.22, mid + bh * 0.45 + i * (hy - mid) * 0.2, 0, 0.14, 0.24, 0.08).rotation.z = -0.5;
		if (c.stripes && c.plan !== 'serpent') for (let i = 0; i < 4; i++) this.part(g, 'box', c.accent, bl * 0.3 - i * bl * 0.2, mid + bh * 0.3, 0, 0.06, bh * 0.45, bw * 0.95);
		if (c.humps) for (let i = 0; i < c.humps; i++) this.part(g, 'ball', c.skin, (c.humps === 1 ? 0 : i ? -0.18 : 0.18) * bl, mid + bh * 0.48, 0, bl * 0.34, bh * 0.5, bw * 0.6);
		if (c.shell) this.part(g, 'ball', c.accent, -bl * 0.05, mid + bh * 0.3, 0, bl * (c.legs ? 0.95 : 0.6), bh * (c.legs ? 0.9 : 1.6), bw * 0.95);
		if (c.tail) {
			for (let i = 0; i < 4; i++) {
				const w = 0.16 * (1 - i * 0.18);
				segments.push(this.part(g, 'ball', i === 3 ? c.accent : c.skin, -bl * 0.5 - i * c.tail * 0.24, mid + i * 0.05, 0, c.tail * 0.34, w, w, glow));
			}
		}
		if (c.crest) for (let i = 0; i < 4; i++) this.part(g, 'cone', c.accent, bl * 0.3 - i * bl * 0.2, mid + bh * 0.55, 0, 0.12, bh * 0.45, 0.05, glow);
		if (c.spots && c.plan !== 'serpent') for (let i = 0; i < 6; i++) this.part(g, 'ball', c.accent, Math.cos(i * 2.1) * bl * 0.3, mid + bh * (0.28 + (i % 2) * 0.1), Math.sin(i * 1.7) * bw * 0.36, 0.13, 0.08, 0.13);
		for (let i = 0; i < c.legs; i++) {
			const pairs = c.legs / 2;
			const row = Math.floor(i / 2);
			const side = i % 2 ? 1 : -1;
			const pivot = new THREE.Group();
			if (swimmer) {
				// flippers
				pivot.position.set((row ? -0.3 : 0.3) * bl, mid - bh * 0.1, side * bw * 0.45);
				this.part(pivot, 'box', c.skin, 0, 0, side * 0.12, 0.22, 0.04, 0.3);
			} else {
				pivot.position.set(pairs === 1 ? 0 : (row / (pairs - 1) - 0.5) * bl * 0.7, ground + bh * 0.2, side * bw * (c.plan === 'crawler' ? 0.52 : 0.34));
				this.part(pivot, 'box', c.skin, 0, -(ground + bh * 0.2) / 2, c.plan === 'crawler' ? side * 0.12 : 0, 0.1, ground + bh * 0.2, 0.1);
				this.part(pivot, 'box', c.accent, 0.06, -(ground + bh * 0.2) + 0.04, c.plan === 'crawler' ? side * 0.12 : 0, 0.2, 0.08, 0.14);
			}
			g.add(pivot);
			legs.push(pivot);
		}
		if (c.plan === 'flyer' || c.wings) {
			for (const side of [-1, 1]) {
				const wing = new THREE.Group();
				wing.position.set(0, mid + bh * 0.2, side * bw * 0.4);
				const span = c.wings ? bl * 0.8 : bl;
				this.part(wing, 'box', c.accent, -0.08, 0, side * span * 0.55, span * 0.55, 0.05, span * 1.1, glow);
				this.part(wing, 'box', c.skin, -0.2, 0, side * span * 1.25, span * 0.3, 0.04, span * 0.5, glow);
				// a walking beast keeps its wings half folded up its back
				if (c.wings) wing.rotation.x = side * -0.9;
				g.add(wing);
				wings.push(wing);
			}
		}
		g.scale.setScalar(c.size * scaleOf(c));
		return { group: g, legs, wings, segments, spout };
	}

	/** gives up the animals and nests without taking them down, to be handed back to `spawn` */
	release(): { animals: Animal[]; nests: Nest[] } {
		const held = { animals: this.animals, nests: this.nests };
		this.animals = [];
		this.nests = [];
		return held;
	}

	/**
	 * Scatters herds over the map; `herds` is the number to a 64-tile square. With `window`, the map is a view
	 * onto a larger country: each patch of it decides its own herds, and `carry` brings over those already about.
	 */
	spawn(
		map: GameMap,
		genome: Genome,
		seed: number,
		herds: number,
		elevAt: (x: number, z: number) => number,
		town = false,
		window?: FaunaPlace,
	) {
		this.clear();
		this.map = map;
		this.elevAt = elevAt;
		this.undersea = window?.layer === 'sea';
		const rng = new RNG(hash(seed, 'fauna', S.day));
		const genre = S.worldSim?.genre;
		// a town has its pets, its yard animals and its birds; the wild has its country's animals and the world's own
		const own = town ? genome.fauna.filter((f) => f.plan === 'flyer' || f.plan === 'floater') : genome.fauna;
		const haunt = (r: RNG): Haunt => (town ? (r.chance(0.3) ? 'farm' : 'town') : window?.layer === 'deep' ? 'deep' : window?.layer === 'sea' ? 'sea' : window?.layer === 'sky' ? 'highland' : (window?.look ?? 'meadow'));
		const carry = window?.carry;
		if (carry) {
			const kept = <A extends { x: number; z: number; group: THREE.Group }>(list: A[]) =>
				list.filter((a) => {
					a.x += carry.dx;
					a.z += carry.dz;
					a.group.position.x += carry.dx;
					a.group.position.z += carry.dz;
					if (a.x >= 1 && a.z >= 1 && a.x < map.w - 1 && a.z < map.h - 1) return true;
					this.scene.remove(a.group);
					return false;
				});
			this.animals = kept(carry.animals);
			for (const a of this.animals) {
				a.homeX += carry.dx;
				a.homeZ += carry.dz;
			}
			this.nests = kept(carry.nests);
		}
		const arrived = this.animals.length;
		const place = (species: Creature, x: number, z: number, rng: RNG) => {
			const body = this.make(species);
			this.scene.add(body.group);
			const a: Animal = { species, ...body, x, z, heading: rng.range(0, 6.28), wait: rng.range(0, 4), phase: rng.range(0, 6), homeX: x, homeZ: z, trust: 0, fed: false, calm: false, spooked: 0, grown: 1, hunter: !!species.hunts && !swims(species), fedFor: 10, resting: 0 };
			if (this.undersea) a.swimY = species.swim === 'bottom' ? 0 : rng.range(0.5, 3);
			this.animals.push(a);
			return a;
		};
		const herd = (rng: RNG, cx: number, cz: number) => {
			// a world's own drifters pass over a town only now and then
			const pick = herdOf(rng, town && !rng.chance(0.15) ? [] : own, haunt(rng), genre);
			if (!pick) return;
			const species = pick.c;
			// below the sea, sea animals take the open water; above it, swimmers wait for the water spawner
			if (swims(species) && !this.undersea) return;
			const size = rng.int(pick.group[0], pick.group[1]);
			for (let i = 0; i < size; i++) {
				const x = cx + rng.range(-3, 3);
				const z = cz + rng.range(-3, 3);
				if (!this.open(x, z) && species.plan !== 'flyer') continue;
				if (!this.undersea && species.plan !== 'flyer' && this.wet(x, z)) continue;
				place(species, x, z, rng);
				// now and then the herd has young along, which keep to a grown one
				if (species.plan !== 'flyer' && !swims(species) && i === 0 && rng.chance(0.4)) {
					const parent = this.animals[this.animals.length - 1];
					for (let k = rng.int(1, 2); k > 0; k--) {
						const young = place(species, x + 0.4 * k, z + 0.3, rng);
						young.group.scale.multiplyScalar(0.5);
						Object.assign(young, { heading: parent.heading, wait: 0, grown: 0.5, parent, hunter: false, fedFor: 0 });
					}
				}
			}
		};
		// fish, eels, prawns, jellyfish and whales, by the size of the water they are found in
		const field = this.undersea ? null : this.waterOf();
		const shoal = (rng: RNG, cx: number, cz: number) => {
			if (!field) return;
			for (let tries = 0; tries < 6; tries++) {
				const x = Math.floor(cx + rng.range(-8, 8));
				const z = Math.floor(cz + rng.range(-8, 8));
				if (x < 1 || z < 1 || x >= map.w - 1 || z >= map.h - 1) continue;
				const d = field.dist[z * field.w + x];
				if (!d) continue;
				const kind: Haunt = d >= 4 ? 'sea' : d >= 2 ? 'lake' : 'river';
				const list = dwellers(kind).filter((e) => swims(e.c) && (!e.c.fabled || rng.chance(genre === 'fantasy' || genre === 'mythic' ? 0.5 : 0.15)));
				if (!list.length) return;
				const e = rng.pick(list);
				const need = e.c.swim === 'whale' ? 4 : e.c.size > 1.2 ? 2 : 1;
				const n = rng.int(e.group[0], e.group[1]);
				for (let i = 0; i < n; i++) {
					const sx = x + 0.5 + rng.range(-1.2, 1.2);
					const sz = z + 0.5 + rng.range(-1.2, 1.2);
					if ((field.dist[Math.floor(sz) * field.w + Math.floor(sx)] ?? 0) >= need) place(e.c, sx, sz, rng);
				}
				return;
			}
		};
		if (!window) {
			for (let h = 0; h < herds; h++) {
				const r = new RNG(hash(seed, 'herd', S.day, h));
				herd(r, r.range(6, map.w - 6), r.range(6, map.h - 6));
			}
			for (let h = 0; h < 3; h++) {
				const r = new RNG(hash(seed, 'shoal', S.day, h));
				shoal(r, r.range(6, map.w - 6), r.range(6, map.h - 6));
			}
		} else {
			const PATCH = 32;
			const within = (x: number, z: number) => x >= 6 && z >= 6 && x <= map.w - 6 && z <= map.h - 6;
			for (let gz = Math.floor(window.oz / PATCH); gz * PATCH < window.oz + map.h; gz++) {
				for (let gx = Math.floor(window.ox / PATCH); gx * PATCH < window.ox + map.w; gx++) {
					const own = new RNG(hash(seed, 'herd', S.day, gx, gz));
					const share = herds / 4;
					const count = Math.floor(share) + (own.chance(share % 1) ? 1 : 0);
					for (let h = 0; h < count; h++) {
						const r = new RNG(hash(seed, 'herd', S.day, gx, gz, h));
						const cx = gx * PATCH + r.range(0, PATCH) - window.ox;
						const cz = gz * PATCH + r.range(0, PATCH) - window.oz;
						// only country not on show before gains newcomers
						if (within(cx, cz) && !(carry && within(cx - carry.dx, cz - carry.dz))) herd(r, cx, cz);
					}
					const sr = new RNG(hash(seed, 'shoal', S.day, gx, gz));
					const sx = gx * PATCH + sr.range(0, PATCH) - window.ox;
					const sz = gz * PATCH + sr.range(0, PATCH) - window.oz;
					if (within(sx, sz) && !(carry && within(sx - carry.dx, sz - carry.dz))) for (let k = 0; k < 2; k++) shoal(sr, sx, sz);
				}
			}
		}
		if (!this.animals.some((a) => a.hunter)) this.pickHunter(rng);
		if (!town && this.nests.length < 3) this.layNests(rng, arrived);
		this.update(0, -99, -99);
	}

	/** in most stretches of country one of the larger lone animals hunts the rest */
	private pickHunter(rng: RNG) {
		const grown = this.animals.filter((a) => !a.parent && a.species.plan !== 'flyer' && a.species.plan !== 'floater' && !swims(a.species));
		if (grown.length < 3 || !rng.chance(0.65)) return;
		const biggest = grown.reduce((b, a) => (a.species.size > b.species.size ? a : b));
		if (grown.some((a) => a.species !== biggest.species && a.species.size < biggest.species.size)) biggest.hunter = true;
	}

	private layNests(rng: RNG, from: number) {
		const parents = this.animals.slice(from).filter((a) => a.parent === undefined && !a.hunter && a.species.plan !== 'flyer' && !swims(a.species));
		for (let i = Math.min(2, parents.length); i > 0; i--) {
			const of = rng.pick(parents);
			const x = of.homeX + rng.range(-2, 2);
			const z = of.homeZ + rng.range(-2, 2);
			if (!this.open(x, z) || this.nests.some((n) => Math.hypot(n.x - x, n.z - z) < 4)) continue;
			const group = new THREE.Group();
			if (NESTS_READY && typeof document !== 'undefined') {
				const { art, size } = nestArt(of.species);
				const card = makeCard(group, art, size, size);
				group.position.set(x, this.elevAt(x, z), z);
				this.scene.add(group);
				this.nests.push({ x, z, species: of.species, group, card });
				continue;
			}
			for (let k = 0; k < 9; k++) this.part(group, 'box', 0x6a5030, Math.cos(k * 0.7) * 0.36, 0.07, Math.sin(k * 0.7) * 0.36, 0.28, 0.12, 0.1).rotation.y = -k * 0.7 - 1.57;
			for (let k = 0; k < 3; k++) this.part(group, 'ball', of.species.belly, Math.cos(k * 2.1) * 0.12, 0.14, Math.sin(k * 2.1) * 0.12, 0.18, 0.24, 0.18);
			group.position.set(x, this.elevAt(x, z), z);
			this.scene.add(group);
			this.nests.push({ x, z, species: of.species, group });
		}
	}

	takeNest(nest: Nest) {
		this.scene.remove(nest.group);
		this.nests.splice(this.nests.indexOf(nest), 1);
		// the parents notice
		for (const a of this.animals) if (a.species === nest.species && Math.hypot(a.x - nest.x, a.z - nest.z) < 10) (a.spooked = 6), (a.calm = false), (a.trust = 0);
	}

	/** every animal bolts, as before a quake */
	alarm(seconds: number) {
		for (const a of this.animals) a.spooked = Math.max(a.spooked, seconds);
	}

	/** the hunter closes on the nearest smaller animal of another kind; returns the speed it moves at */
	private stalk(a: Animal, dt: number): number | null {
		if (a.fedFor > 0) {
			a.fedFor -= dt;
			return null;
		}
		let prey: Animal | null = null;
		let bd = 14;
		for (const o of this.animals) {
			if (o.species === a.species || o.species.plan === 'flyer' || swims(o.species) || o.species.size >= a.species.size) continue;
			const d = Math.hypot(o.x - a.x, o.z - a.z);
			if (d < bd) (prey = o), (bd = d);
		}
		if (!prey) return null;
		a.heading = Math.atan2(prey.z - a.z, prey.x - a.x);
		a.wait = 0;
		if (bd < 6) {
			prey.heading = a.heading;
			prey.spooked = Math.max(prey.spooked, 2);
		}
		if (bd < 0.9) {
			this.remove(prey);
			a.fedFor = 45;
			a.wait = 6;
		}
		return a.species.speed * 2;
	}

	private open(x: number, z: number): boolean {
		const m = this.map!;
		const tx = Math.floor(x);
		const tz = Math.floor(z);
		if (tx < 1 || tz < 1 || tx >= m.w - 1 || tz >= m.h - 1) return false;
		const k = m.t[tz * m.w + tx];
		return !isSolid(k) && k !== T.LAVA;
	}

	/** water a land animal will not walk into */
	private wet(x: number, z: number): boolean {
		const m = this.map!;
		return m.t[Math.floor(z) * m.w + Math.floor(x)] === T.WATER;
	}

	/** a swimmer: wanders the water deep enough for it, drifts with the current, darts from you, rises to breathe */
	private swim(a: Animal, dt: number, px: number, pz: number) {
		const c = a.species;
		const kind = c.swim ?? 'fish';
		const f = this.waterOf();
		const deepEnough = (x: number, z: number) => {
			if (this.undersea) return this.open(x, z);
			if (!f) return false;
			const tx = Math.floor(x);
			const tz = Math.floor(z);
			if (tx < 0 || tz < 0 || tx >= f.w || tz >= f.h) return false;
			return f.dist[tz * f.w + tx] >= (kind === 'whale' ? 4 : c.size > 1.2 ? 2 : 1);
		};
		const d = Math.hypot(a.x - px, a.z - pz);
		let speed = c.speed * (kind === 'bottom' ? 0.25 : kind === 'jelly' ? 0.15 : 0.5);
		if (a.spooked > 0) a.spooked -= dt;
		if ((kind === 'fish' || kind === 'bottom') && c.size < 1 && d < 2.6) a.spooked = 1.5;
		if (a.spooked > 0) {
			a.heading = Math.atan2(a.z - pz, a.x - px);
			speed = c.speed * 2.4;
		} else if (Math.random() < dt * 0.4) a.heading += (Math.random() - 0.5) * 1.6;
		if (a.parent === undefined && Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 10) a.heading = Math.atan2(a.homeZ - a.z, a.homeX - a.x);
		let nx = a.x + Math.cos(a.heading) * speed * dt;
		let nz = a.z + Math.sin(a.heading) * speed * dt;
		// the current carries the small and the drifting
		if (f && (kind === 'jelly' || c.size < 0.8)) {
			const [cx, cz] = currentAt(f, a.x, a.z);
			nx += cx * dt * 0.6;
			nz += cz * dt * 0.6;
		}
		if (deepEnough(nx, nz)) {
			a.x = nx;
			a.z = nz;
		} else a.heading += Math.PI * (0.5 + Math.random());
		a.phase += dt * (1 + speed * 4);
		const top = this.elevAt(a.x, a.z);
		let y: number;
		if (this.undersea) y = top + (kind === 'bottom' ? 0 : (a.swimY ?? 1) + Math.sin(this.t * 0.6 + a.phase) * 0.2);
		else {
			const surface = top - SURFACE_DROP;
			const dist = f ? f.dist[Math.floor(a.z) * f.w + Math.floor(a.x)] || 1 : 1;
			const bed = top - bedDepth(Math.max(0, dist - 0.5));
			const body = c.body[1] * c.size * 0.5;
			if (kind === 'bottom') y = bed + body * 0.6;
			else if (kind === 'turtle') y = surface - body * 0.5;
			else if (kind === 'jelly') y = Math.max(bed + body * 2, surface - (surface - bed) * 0.5 + Math.sin(this.t * 1.2 + a.phase) * 0.08);
			else if (kind === 'whale') {
				// long dives, then up to blow with its back out of the water
				const up = Math.sin(this.t * 0.18 + a.homeX) > 0.35;
				y = up ? surface - body * 0.35 : surface - body * 1.6;
				if (a.spout) {
					a.spout.visible = up && Math.sin(this.t * 1.3 + a.phase) > 0.6;
					a.spout.scale.y = 0.6 + Math.sin(this.t * 6) * 0.2;
				}
			} else y = Math.max(bed + body, surface - body - 0.04 - (surface - bed) * (0.12 + 0.1 * Math.sin(a.phase * 0.2)));
		}
		// tails beat, bells pulse, flippers row
		a.segments.forEach((s, i) => {
			if (kind === 'jelly') s.rotation.x = Math.sin(this.t * 2 + i) * 0.25;
			else s.rotation.y = Math.sin(a.phase * 3 - i * 0.6) * 0.35;
		});
		if (kind === 'jelly') a.group.scale.set(c.size, c.size * (1 + Math.sin(this.t * 2.4 + a.phase) * 0.12), c.size);
		a.legs.forEach((leg, i) => (leg.rotation.y = Math.sin(a.phase * 2 + (i % 2) * Math.PI) * 0.6));
		a.group.position.set(a.x, y, a.z);
		a.group.rotation.y = -a.heading;
		this.face(a, true, false);
	}

	update(dt: number, px: number, pz: number) {
		if (!this.map) return;
		this.t += dt;
		for (const n of this.nests) if (n.card) faceCard(n.card, this.camera, 0, 1, 0);
		for (const a of [...this.animals]) {
			if (!this.animals.includes(a)) continue;
			const c = a.species;
			if (swims(c)) {
				this.swim(a, dt, px, pz);
				continue;
			}
			// fliers come down to rest now and then, which is when they can be approached
			if (c.plan === 'flyer') {
				if (a.resting > 0) a.resting -= dt;
				else if (dt && this.open(a.x, a.z) && Math.random() < dt * 0.03) a.resting = 12;
			}
			const airborne = c.plan === 'flyer' && a.resting <= 0;
			const d = Math.hypot(a.x - px, a.z - pz);
			let speed = c.speed * 0.6;
			const temper = a.calm ? 'docile' : c.temper;
			if (a.spooked > 0) a.spooked -= dt;
			const chase = a.hunter && a.spooked <= 0 && !a.calm ? this.stalk(a, dt) : null;
			if (chase !== null) speed = chase;
			else if (a.spooked > 0 || (temper === 'skittish' && d < 4.5)) {
				a.heading = Math.atan2(a.z - pz, a.x - px);
				a.wait = 0;
				speed = c.speed * 2.2;
			} else if (a.calm && d < 4) {
				a.wait = Math.max(a.wait, 0.5);
			} else if (temper === 'curious' && d < 8 && d > 2.2) {
				a.heading = Math.atan2(pz - a.z, px - a.x);
				a.wait = 0;
			} else if (d <= 2.2 && !airborne) {
				a.wait = Math.max(a.wait, 0.5);
			} else if (a.parent && this.animals.includes(a.parent) && Math.hypot(a.parent.x - a.x, a.parent.z - a.z) > 1.4) {
				a.heading = Math.atan2(a.parent.z - a.z, a.parent.x - a.x);
				a.wait = 0;
				speed = c.speed * 1.4;
			}
			if (a.wait > 0 && !airborne) a.wait -= dt;
			else {
				if (airborne) a.heading += Math.sin(this.t * 0.3 + a.phase) * dt * 0.6 + (Math.hypot(a.x - a.homeX, a.z - a.homeZ) > 14 ? dt * 1.4 : 0);
				const nx = a.x + Math.cos(a.heading) * speed * (airborne ? 3 : 1) * dt;
				const nz = a.z + Math.sin(a.heading) * speed * (airborne ? 3 : 1) * dt;
				if (airborne || (this.open(nx, nz) && (this.undersea || !this.wet(nx, nz) || this.wet(a.x, a.z)))) {
					a.x = nx;
					a.z = nz;
					a.phase += dt * speed * 7;
					if (!airborne && Math.random() < dt * 0.25) a.wait = 1 + Math.random() * 5;
				} else a.heading += Math.PI * (0.5 + Math.random());
				if (!airborne && Math.random() < dt * 0.3) a.heading += (Math.random() - 0.5) * 2;
			}
			const moving = a.wait <= 0;
			a.legs.forEach((leg, i) => (leg.rotation.z = moving ? Math.sin(a.phase + (i % 3) * 2.1 + (i % 2) * Math.PI) * 0.45 : 0));
			a.wings.forEach((wing, i) => (wing.rotation.x = Math.sin(this.t * 6 + a.phase) * 0.6 * (i ? -1 : 1)));
			if (c.plan === 'serpent') a.segments.forEach((s, i) => (s.position.z = Math.sin(a.phase - i * 0.9) * 0.2 * Math.min(1, i / 2)));
			const hover = airborne ? 4 + Math.sin(this.t * 0.8 + a.homeX) * 1.2 : c.plan === 'floater' ? 0.35 + Math.sin(this.t * 1.6 + a.phase) * 0.2 : 0;
			a.group.position.set(a.x, this.elevAt(a.x, a.z) + hover, a.z);
			a.group.rotation.y = -a.heading;
			this.face(a, moving, airborne);
		}
	}

	/** the closest animal within reach; the skittish have to be crept up on or calmed */
	nearest(px: number, pz: number): Animal | null {
		let best: Animal | null = null;
		let bd = 99;
		for (const a of this.animals) {
			const d = Math.hypot(a.x - px, a.z - pz);
			if ((a.species.plan !== 'flyer' || a.resting > 0) && !swims(a.species) && !a.parent && a.spooked <= 0 && d < 3.2 + a.species.size * 0.4 && d < bd) {
				best = a;
				bd = d;
			}
		}
		return best;
	}

	remove(a: Animal) {
		this.scene.remove(a.group);
		this.animals.splice(this.animals.indexOf(a), 1);
	}
}
