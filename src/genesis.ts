// Every world grows its own life. A seed per world, landscape and level yields plant, stone and animal
// "species", each assembled from parts, so no two places share the same flora or fauna.
import type { Look } from './looks';
import { RNG, hash } from './rng';
import type { Layer } from './types';

export type PartShape = 'box' | 'cyl' | 'cone' | 'ball' | 'dome' | 'gem' | 'pyr' | 'hex';

/** one piece of a plant or stone, relative to the tile centre at ground level */
export interface Part {
	shape: PartShape;
	x: number;
	y: number;
	z: number;
	sx: number;
	sy: number;
	sz: number;
	rx?: number;
	ry?: number;
	rz?: number;
	color: number;
}

export interface Species {
	name: string;
	parts: Part[];
	/** what the plant bears, if anything: its parts are drawn until picked */
	bears?: { kind: 'fruit' | 'flower'; name: string; parts: Part[] };
	/** for painted flora: its growth habit, leaf and bark colours and height */
	habit?: string;
	leaf?: number;
	bark?: number;
	height?: number;
	/** a stone shot with coloured veins */
	veined?: boolean;
}

export type BodyPlan = 'walker' | 'strider' | 'crawler' | 'floater' | 'serpent' | 'flyer' | 'swimmer';

export interface Creature {
	name: string;
	plan: BodyPlan;
	size: number;
	legs: number;
	body: [number, number, number];
	neck: number;
	head: number;
	eyes: number;
	horns: number;
	tail: number;
	crest: boolean;
	spots: boolean;
	skin: number;
	belly: number;
	accent: number;
	speed: number;
	temper: 'docile' | 'skittish' | 'curious';
	diet: string;
	// the parts below are worn by the bestiary's real and fabled animals; a world's own species go without
	/** ears on the head */
	ears?: 'point' | 'flop' | 'round' | 'long';
	/** muzzle length in front of the head */
	snout?: number;
	/** beak length */
	beak?: number;
	/** a mane along the neck */
	mane?: boolean;
	/** legs longer or shorter than the plan's own */
	legLen?: number;
	/** dark bands across the back */
	stripes?: boolean;
	/** humps on the back */
	humps?: number;
	/** an elephant's trunk, its length */
	trunk?: number;
	/** head drawn longer, like a horse's */
	longHead?: boolean;
	/** a domed shell over the back */
	shell?: boolean;
	/** pincers in front */
	claws?: boolean;
	/** feelers from the head */
	antennae?: boolean;
	/** hanging tentacles, how many */
	tentacles?: number;
	/** wings on a walking beast (griffin, pegasus) */
	wings?: boolean;
	/** lit from within */
	glow?: boolean;
	/** how it lives in water: shoals near the surface, great beasts that rise to breathe, drifting bells, the bed */
	swim?: 'fish' | 'whale' | 'jelly' | 'bottom' | 'turtle';
	/** hunts smaller animals */
	hunts?: boolean;
	/** from story rather than the field */
	fabled?: boolean;
}

export interface Genome {
	flora: Species[];
	stones: Species[];
	cover: Species[];
	fauna: Creature[];
	/** share of open ground that carries small growth */
	density: number;
}

type Habit = 'cluster' | 'tiers' | 'umbrella' | 'mushroom' | 'fronds' | 'spikes' | 'tendrils' | 'bubbles' | 'cactus' | 'spiral' | 'snag' | 'fan';

const HABITS: Record<Look, Habit[]> = {
	meadow: ['cluster', 'umbrella', 'tiers', 'bubbles'], forest: ['cluster', 'tiers', 'umbrella', 'spiral'], jungle: ['fronds', 'umbrella', 'cluster', 'tendrils', 'bubbles'],
	savanna: ['umbrella', 'fronds', 'cactus', 'snag'], taiga: ['tiers', 'tiers', 'spiral', 'snag'], moor: ['snag', 'bubbles', 'fan', 'cluster'],
	highland: ['tiers', 'snag', 'fan', 'spikes'], frost: ['tiers', 'spikes', 'bubbles', 'snag'], mire: ['tendrils', 'mushroom', 'snag', 'bubbles'],
	ash: ['snag', 'spikes', 'cactus', 'fan'], desert: ['cactus', 'fronds', 'snag', 'spikes'], crystal: ['spikes', 'spiral', 'bubbles', 'fan'], fungal: ['mushroom', 'mushroom', 'bubbles', 'tendrils'],
};
const SEA_HABITS: Habit[] = ['tendrils', 'fan', 'bubbles', 'mushroom', 'spiral'];
const DEEP_HABITS: Habit[] = ['mushroom', 'spikes', 'tendrils', 'bubbles', 'spiral'];

/** base hue (degrees) and spread of foliage for each landscape */
const HUES: Record<Look, [number, number, number]> = {
	meadow: [105, 45, 0.45], forest: [125, 40, 0.5], jungle: [120, 75, 0.62], savanna: [55, 35, 0.52], taiga: [160, 35, 0.35], moor: [40, 70, 0.28],
	highland: [110, 40, 0.28], frost: [195, 35, 0.35], mire: [85, 55, 0.35], ash: [10, 30, 0.18], desert: [75, 45, 0.38], crystal: [240, 90, 0.7], fungal: [310, 90, 0.6],
};

const START = ['Ka', 'Vel', 'Mor', 'Tes', 'Ul', 'Bry', 'Zan', 'Ori', 'Nym', 'Sar', 'Qua', 'Fen', 'Ixo', 'Dra', 'Lum', 'Pha'];
const MIDDLE = ['ra', 'lo', 'vi', 'then', 'ka', 'mu', 'si', 'dor', 'ya', 'quo', 'ne', 'zi'];
const END = ['is', 'um', 'ax', 'ora', 'eth', 'ine', 'os', 'ula', 'ix', 'ant'];
const latin = (rng: RNG) => rng.pick(START) + rng.pick(MIDDLE) + (rng.chance(0.4) ? rng.pick(MIDDLE) : '') + rng.pick(END);

export function rgb(h: number, s: number, l: number): number {
	h = (((h % 360) + 360) % 360) / 360;
	const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
	const p = 2 * l - q;
	const f = (t: number) => {
		t = (t + 1) % 1;
		return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p;
	};
	return (Math.round(f(h + 1 / 3) * 255) << 16) | (Math.round(f(h) * 255) << 8) | Math.round(f(h - 1 / 3) * 255);
}

function plant(rng: RNG, habit: Habit, leafHue: number, sat: number, scale: number): Species {
	const parts: Part[] = [];
	const bark = rgb(rng.range(15, 45) + (rng.chance(0.15) ? 200 : 0), 0.35, rng.range(0.18, 0.4));
	const leaf = rgb(leafHue, sat, rng.range(0.3, 0.55));
	const leaf2 = rgb(leafHue + rng.range(-35, 35), sat, rng.range(0.38, 0.62));
	const bloom = rgb(leafHue + rng.range(120, 220), 0.75, 0.62);
	const h = rng.range(0.9, 2.2) * scale;
	const thick = rng.range(0.12, 0.34) * scale;
	const lean = rng.chance(0.35) ? rng.range(-0.22, 0.22) : 0;
	const add = (shape: PartShape, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rx = 0, ry = 0, rz = 0) => parts.push({ shape, x, y, z, sx, sy, sz, color, rx, ry, rz });
	/** a trunk of stacked segments that can bend, bulge or step */
	const trunk = (top: number) => {
		const joints = rng.int(1, 4);
		const bulge = rng.chance(0.25);
		for (let i = 0; i < joints; i++) {
			const w = thick * (1 - (i / joints) * 0.45) * (bulge && i === 0 ? 1.8 : 1);
			add(rng.chance(0.15) ? 'hex' : 'cyl', lean * (i / joints) * top, (top * (i + 0.5)) / joints, 0, w, (top / joints) * 1.04, w, bark, 0, 0, -lean * 0.6);
		}
		return lean * top;
	};
	switch (habit) {
		case 'cluster': {
			const tx = trunk(h * 0.65);
			const n = rng.int(2, 5);
			const shape: PartShape = rng.pick(['ball', 'ball', 'hex', 'gem']);
			for (let i = 0; i < n; i++) {
				const a = (i / n) * 6.28;
				const w = rng.range(0.6, 1.15) * scale;
				add(shape, tx + Math.cos(a) * 0.3 * scale * (i ? 1 : 0), h * 0.7 + (i ? rng.range(-0.15, 0.35) : 0.25) * scale, Math.sin(a) * 0.3 * scale * (i ? 1 : 0), w, w * rng.range(0.65, 1.1), w, i % 2 ? leaf : leaf2);
			}
			if (rng.chance(0.35)) for (let i = 0; i < 4; i++) add('ball', tx + rng.range(-0.5, 0.5) * scale, h * rng.range(0.65, 1), rng.range(-0.5, 0.5) * scale, 0.14, 0.14, 0.14, bloom);
			break;
		}
		case 'tiers': {
			const tx = trunk(h * 0.45);
			const n = rng.int(2, 5);
			const wide = rng.range(0.9, 1.5) * scale;
			const shape: PartShape = rng.pick(['cone', 'cone', 'pyr', 'dome']);
			for (let i = 0; i < n; i++) add(shape, tx, h * 0.45 + i * (h * 0.9) / n + 0.15, 0, wide * (1 - i / (n + 1)), (h * 1.1) / n, wide * (1 - i / (n + 1)), i % 2 ? leaf2 : leaf, 0, i * 0.7);
			break;
		}
		case 'umbrella': {
			const tx = trunk(h);
			const w = rng.range(1.2, 2.1) * scale;
			add(rng.pick(['ball', 'dome', 'hex']), tx, h + 0.1, 0, w, rng.range(0.22, 0.45) * scale, w * rng.range(0.7, 1), leaf);
			if (rng.chance(0.6)) add('ball', tx + 0.35 * scale, h - 0.3 * scale, 0.1, w * 0.55, 0.22 * scale, w * 0.5, leaf2);
			break;
		}
		case 'mushroom': {
			const stem = rgb(leafHue + 40, 0.2, 0.75);
			add('cyl', 0, h * 0.4, 0, thick * 1.4, h * 0.8, thick * 1.4, stem);
			const w = rng.range(0.8, 1.7) * scale;
			const cap: PartShape = rng.pick(['dome', 'dome', 'cone', 'ball']);
			add(cap, 0, h * 0.82, 0, w, w * rng.range(0.35, 0.8), w, leaf);
			for (let i = 0; i < rng.int(0, 6); i++) add('ball', Math.cos(i * 1.3) * w * 0.3, h * 0.82 + w * 0.22, Math.sin(i * 1.3) * w * 0.3, 0.13, 0.08, 0.13, bloom);
			if (rng.chance(0.5)) add(cap, 0.34 * scale, h * 0.35, 0.2, w * 0.42, w * 0.25, w * 0.42, leaf2);
			break;
		}
		case 'fronds': {
			const tx = trunk(h * 1.25);
			const n = rng.int(4, 9);
			const reach = rng.range(0.55, 1.05) * scale;
			const droop = rng.range(-0.55, 0.35);
			for (let i = 0; i < n; i++) {
				const a = (i / n) * 6.28;
				add('gem', tx + Math.cos(a) * reach * 0.55, h * 1.25 + droop * 0.2, Math.sin(a) * reach * 0.55, reach * 1.25, 0.12, reach * 0.3, i % 2 ? leaf : leaf2, 0, -a, droop);
			}
			if (rng.chance(0.5)) add('ball', tx, h * 1.2, 0, 0.3, 0.3, 0.3, bloom);
			break;
		}
		case 'spikes': {
			const n = rng.int(3, 7);
			const shape: PartShape = rng.pick(['gem', 'cone', 'pyr']);
			for (let i = 0; i < n; i++) {
				const a = (i / n) * 6.28;
				const tall = h * (i ? rng.range(0.35, 0.8) : 1.2);
				add(shape, i ? Math.cos(a) * 0.32 * scale : 0, tall * 0.45, i ? Math.sin(a) * 0.32 * scale : 0, 0.34 * scale, tall, 0.34 * scale, i % 3 ? leaf : leaf2, i ? Math.sin(a) * 0.45 : 0, 0, i ? -Math.cos(a) * 0.45 : 0);
			}
			break;
		}
		case 'tendrils': {
			const n = rng.int(3, 6);
			for (let i = 0; i < n; i++) {
				const a = (i / n) * 6.28;
				const seg = rng.int(3, 5);
				for (let k = 0; k < seg; k++) {
					const out = 0.1 + k * k * 0.045;
					add('cyl', Math.cos(a) * out * scale, ((k + 0.5) * h) / seg, Math.sin(a) * out * scale, thick * 0.6 * (1 - k / (seg + 2)), h / seg + 0.05, thick * 0.6 * (1 - k / (seg + 2)), i % 2 ? leaf : leaf2, Math.sin(a) * k * 0.16, 0, -Math.cos(a) * k * 0.16);
				}
				add('ball', Math.cos(a) * (0.1 + seg * seg * 0.045) * scale, h, Math.sin(a) * (0.1 + seg * seg * 0.045) * scale, 0.17, 0.17, 0.17, bloom);
			}
			break;
		}
		case 'bubbles': {
			const tx = trunk(h * 0.6);
			const fork = h * 0.55;
			for (let i = 0, n = rng.int(4, 9); i < n; i++) {
				const w = rng.range(0.28, 0.6) * scale;
				const dx = rng.range(-0.4, 0.4) * scale;
				const dz = rng.range(-0.4, 0.4) * scale;
				const y = h * rng.range(0.65, 1.1);
				// a stem from the fork carries every pod
				const rise = y - fork;
				const len = Math.hypot(dx, rise, dz);
				add('cyl', tx + dx / 2, fork + rise / 2, dz / 2, thick * 0.3, len, thick * 0.3, bark, Math.atan2(dz, rise), 0, -Math.atan2(dx, Math.hypot(rise, dz)));
				add('ball', tx + dx, y, dz, w, w, w, i % 3 === 0 ? bloom : i % 2 ? leaf : leaf2);
			}
			break;
		}
		case 'cactus': {
			const w = thick * rng.range(1.5, 2.3);
			const flesh = rng.pick<PartShape>(['cyl', 'hex']);
			add(flesh, 0, h * 0.55, 0, w, h * 1.1, w, leaf);
			add('dome', 0, h * 1.1, 0, w, w * 0.6, w, leaf);
			for (let i = 0; i < rng.int(0, 4); i++) {
				const s = i % 2 ? 1 : -1;
				const y = h * rng.range(0.35, 0.75);
				add(flesh, s * w * 0.9, y, 0, w, w * 0.55, w * 0.55, leaf2);
				add(flesh, s * w * 1.4, y + h * 0.18, 0, w * 0.6, h * 0.38, w * 0.6, leaf2);
			}
			if (rng.chance(0.5)) add('gem', 0, h * 1.1 + w * 0.5, 0, 0.22, 0.2, 0.22, bloom);
			break;
		}
		case 'spiral': {
			// a straight stem right to the tip, with each leaf reaching back to it
			add('cyl', 0, h * 0.6, 0, thick, h * 1.2, thick, bark);
			const n = rng.int(8, 14);
			const turn = rng.range(0.7, 1.7);
			for (let i = 0; i < n; i++) {
				const f = i / n;
				const reach = (1 - f * 0.65) * 0.62 * scale;
				add(rng.pick(['gem', 'box']), (Math.cos(i * turn) * reach) / 2, h * 0.35 + f * h * 0.85, (Math.sin(i * turn) * reach) / 2, reach + thick * 0.5, 0.13 * scale, 0.24 * (1 - f * 0.4) * scale, i % 2 ? leaf : leaf2, 0, -i * turn);
			}
			break;
		}
		case 'snag': {
			const tx = trunk(h);
			for (let i = 0; i < rng.int(2, 6); i++) {
				const a = rng.range(0, 6.28);
				const y = h * rng.range(0.45, 0.95);
				const len = rng.range(0.35, 0.85) * scale;
				add('cyl', tx + Math.cos(a) * len * 0.35, y + len * 0.25, Math.sin(a) * len * 0.35, thick * 0.35, len, thick * 0.35, bark, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
				if (rng.chance(0.25)) add('ball', tx + Math.cos(a) * len * 0.65, y + len * 0.5, Math.sin(a) * len * 0.65, 0.2, 0.16, 0.2, leaf);
			}
			break;
		}
		case 'fan': {
			trunk(h * 0.4);
			const n = rng.int(3, 7);
			for (let i = 0; i < n; i++) {
				const tilt = (i / (n - 1) - 0.5) * 2;
				add(rng.pick(['gem', 'box']), tilt * 0.45 * scale, h * 0.75, 0, 0.18 * scale, h * 0.9, 0.07, i % 2 ? leaf : leaf2, 0, 0, -tilt * 0.75);
			}
			break;
		}
	}
	// side boughs with twigs, hung from the upper parts of anything with a woody frame
	const woody = habit === 'cluster' || habit === 'tiers' || habit === 'umbrella' || habit === 'snag' || habit === 'bubbles';
	const boughTips: [number, number, number][] = [];
	if (woody && scale > 0.5) {
		for (let i = 0, n = rng.int(2, 4); i < n; i++) {
			const a = (i / n) * 6.28 + rng.range(-0.5, 0.5);
			const y = h * rng.range(0.3, 0.62);
			const len = rng.range(0.4, 0.75) * scale;
			const rise = len * rng.range(0.35, 0.9);
			const dx = Math.cos(a) * len;
			const dz = Math.sin(a) * len;
			const whole = Math.hypot(dx, rise, dz);
			add('cyl', dx / 2, y + rise / 2, dz / 2, thick * 0.32, whole, thick * 0.32, bark, Math.atan2(dz, rise), 0, -Math.atan2(dx, Math.hypot(rise, dz)));
			const tip: [number, number, number] = [dx, y + rise, dz];
			boughTips.push(tip);
			add('cyl', dx * 0.75, y + rise * 0.75 + len * 0.14, dz * 0.75, thick * 0.16, len * 0.4, thick * 0.16, bark, -Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
			if (habit !== 'snag' || rng.chance(0.3)) add(rng.pick(['ball', 'gem']), tip[0], tip[1] + 0.08, tip[2], 0.34 * scale, 0.26 * scale, 0.34 * scale, i % 2 ? leaf : leaf2);
		}
	}
	let bears: Species['bears'];
	if (scale > 0.5 ? rng.chance(0.55) : rng.chance(0.4)) {
		const kind = scale > 0.5 && rng.chance(0.55) ? 'fruit' : 'flower';
		const extra: Part[] = [];
		const tint = rgb(leafHue + rng.range(110, 250), 0.85, rng.range(0.5, 0.66));
		const heart = rgb(rng.range(35, 60), 0.9, 0.6);
		const size = rng.range(0.07, 0.12) * (scale > 0.5 ? 1 : 0.6);
		const fruitShape = rng.pick<PartShape>(['ball', 'ball', 'gem']);
		// hung from the bough tips, or from the underside of the upper growth, so nothing floats
		const spots = boughTips.length ? boughTips : parts.filter((p) => p.y > h * 0.4).slice(-6).map((p) => [p.x + p.sx * 0.3, p.y - p.sy * (kind === 'fruit' ? 0.4 : -0.4), p.z] as [number, number, number]);
		for (const [sx, sy, sz] of spots.slice(0, 6)) {
			for (let k = rng.int(1, 3); k > 0; k--) {
				const x = sx + rng.range(-0.09, 0.09) * scale;
				const y = sy - (kind === 'fruit' ? rng.range(0.03, 0.1) : -rng.range(0.02, 0.08)) * scale;
				const z = sz + rng.range(-0.09, 0.09) * scale;
				if (kind === 'fruit') extra.push({ shape: fruitShape, x, y, z, sx: size, sy: size * rng.range(1, 1.6), sz: size, color: tint });
				else {
					for (let n = 0; n < 4; n++) extra.push({ shape: 'gem', x: x + Math.cos(n * 1.571) * size * 0.6, y, z: z + Math.sin(n * 1.571) * size * 0.6, sx: size * 1.2, sy: size * 0.3, sz: size * 0.55, ry: -n * 1.571, color: tint });
					extra.push({ shape: 'ball', x, y: y + size * 0.12, z, sx: size * 0.6, sy: size * 0.5, sz: size * 0.6, color: heart });
				}
			}
		}
		if (extra.length) bears = { kind, name: `${latin(rng)} ${kind === 'fruit' ? rng.pick(['fig', 'pod', 'berry', 'gourd', 'nut', 'plum']) : rng.pick(['bloom', 'bell', 'lily', 'star', 'orchid'])}`, parts: extra };
	}
	return { name: `${latin(rng)} ${habit}`, parts, bears, habit, leaf, bark, height: h };
}

function stone(rng: RNG, hue: number): Species {
	const base = rgb(hue + rng.range(-40, 40), rng.range(0.05, 0.25), rng.range(0.28, 0.55));
	const vein = rgb(hue + 180, 0.6, 0.6);
	const parts: Part[] = [];
	const form = rng.pick(['heap', 'stack', 'shard', 'arch', 'round']);
	const add = (shape: PartShape, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, rz = 0, ry = 0) => parts.push({ shape, x, y, z, sx, sy, sz, color, rz, ry });
	if (form === 'heap') for (let i = 0; i < rng.int(3, 6); i++) add(rng.pick(['hex', 'gem', 'ball']), rng.range(-0.3, 0.3), rng.range(0.1, 0.35), rng.range(-0.3, 0.3), rng.range(0.4, 0.75), rng.range(0.25, 0.65), rng.range(0.4, 0.75), base, rng.range(-0.4, 0.4), i);
	else if (form === 'stack') {
		let y = 0;
		for (let i = 0; i < rng.int(3, 5); i++) {
			const h = rng.range(0.2, 0.42);
			const w = 0.9 - i * 0.15;
			add(rng.pick(['hex', 'box']), rng.range(-0.1, 0.1), y + h / 2, rng.range(-0.1, 0.1), w, h, w * 0.85, i % 2 ? base : rgb(hue, 0.15, 0.4), rng.range(-0.1, 0.1), i);
			y += h;
		}
	} else if (form === 'shard') for (let i = 0; i < rng.int(2, 5); i++) add('gem', rng.range(-0.25, 0.25), rng.range(0.4, 0.7), rng.range(-0.25, 0.25), 0.4, rng.range(0.8, 1.8), 0.35, base, rng.range(-0.35, 0.35), i);
	else if (form === 'arch') {
		add('box', -0.36, 0.5, 0, 0.26, 1.0, 0.34, base, -0.1);
		add('box', 0.36, 0.5, 0, 0.26, 1.0, 0.34, base, 0.1);
		add('hex', 0, 1.05, 0, 1.05, 0.28, 0.45, base);
	} else add('ball', 0, 0.38, 0, rng.range(0.8, 1.05), rng.range(0.55, 0.95), rng.range(0.8, 1.05), base);
	const veined = rng.chance(0.3);
	if (veined) for (let i = 0; i < 3; i++) add('gem', rng.range(-0.35, 0.35), rng.range(0.2, 0.7), rng.range(-0.35, 0.35), 0.13, 0.3, 0.13, vein, rng.range(-0.6, 0.6));
	return { name: `${latin(rng)} stone`, parts, habit: form, leaf: base, veined };
}

function creature(rng: RNG, hue: number, plan: BodyPlan): Creature {
	const h = rng.chance(0.55) ? hue + rng.range(120, 260) : rng.range(0, 360);
	return {
		name: `${latin(rng)} ${rng.pick(['lopus', 'beast', 'grazer', 'drake', 'mite', 'ox', 'hopper', 'glider', 'worm', 'strider'])}`,
		plan,
		size: rng.chance(0.15) ? rng.range(1.5, 2.6) : rng.range(0.35, 1.1),
		legs: plan === 'strider' ? 2 : plan === 'crawler' ? rng.pick([6, 8]) : plan === 'walker' ? 4 : 0,
		body: [rng.range(0.6, 1.3), rng.range(0.3, 0.75), rng.range(0.3, 0.7)],
		neck: rng.chance(0.3) ? rng.range(0.4, 1.1) : rng.range(0, 0.3),
		head: rng.range(0.25, 0.55),
		eyes: rng.pick([1, 2, 2, 2, 3, 4]),
		horns: rng.pick([0, 0, 1, 2, 2, 4]),
		tail: rng.chance(0.65) ? rng.range(0.25, 1.1) : 0,
		crest: rng.chance(0.3),
		spots: rng.chance(0.4),
		skin: rgb(h, rng.range(0.25, 0.75), rng.range(0.28, 0.6)),
		belly: rgb(h + rng.range(-30, 30), 0.3, rng.range(0.6, 0.8)),
		accent: rgb(h + rng.range(90, 270), 0.8, 0.55),
		speed: rng.range(0.5, 1.8),
		temper: rng.pick(['docile', 'skittish', 'curious']),
		diet: rng.pick(['grazer', 'browser', 'filter feeder', 'scavenger', 'insect eater', 'stone licker']),
	};
}

/** which species grows on a tile: they gather in stands, with the odd stranger among them */
export function treeAt(genome: Genome, x: number, y: number): Species {
	const v = ((x * 1597334677) ^ (y * 3812015801)) >>> 0;
	const stand = (((x >> 3) * 73856093) ^ ((y >> 3) * 19349663)) >>> 0;
	return genome.flora[(v % 7 === 0 ? v >>> 8 : stand >>> 3) % genome.flora.length];
}

const cache = new Map<string, Genome>();

export function genomeOf(worldSeed: number, look: Look, layer?: Layer): Genome {
	const key = `${worldSeed}:${look}:${layer ?? ''}`;
	let g = cache.get(key);
	if (g) return g;
	const rng = new RNG(hash(worldSeed, 'genesis', look, layer ?? 'surface'));
	let [hue, spread, sat] = HUES[look];
	if (layer === 'sea') [hue, spread, sat] = [rng.range(150, 340), 90, 0.6];
	if (layer === 'deep') [hue, spread, sat] = [rng.range(180, 340), 110, 0.5];
	// each world leans its own way
	hue += ((hash(worldSeed, 'tilt') % 70) - 35) | 0;
	const habits = layer === 'sea' ? SEA_HABITS : layer === 'deep' ? DEEP_HABITS : HABITS[look];
	const plans: BodyPlan[] = layer === 'sea' ? ['floater', 'serpent', 'floater', 'crawler', 'serpent'] : layer === 'deep' ? ['crawler', 'serpent', 'floater', 'strider'] : layer === 'sky' ? ['flyer', 'floater', 'flyer'] : ['walker', 'walker', 'strider', 'crawler', 'flyer', 'serpent', 'floater'];
	g = {
		flora: Array.from({ length: 6 }, (_, i) => plant(rng, habits[i % habits.length], hue + rng.range(-spread, spread), sat, rng.chance(0.15) ? 1.45 : rng.range(0.75, 1.15))),
		stones: Array.from({ length: 4 }, () => stone(rng, hue)),
		cover: Array.from({ length: 5 }, () => plant(rng, rng.pick(habits), hue + rng.range(-spread * 1.6, spread * 1.6), Math.min(0.85, sat + 0.15), rng.range(0.14, 0.3))),
		fauna: Array.from({ length: 6 }, () => creature(rng, hue, rng.pick(plans))),
		density: look === 'desert' || look === 'ash' ? 0.025 : look === 'jungle' || look === 'fungal' ? 0.11 : layer ? 0.06 : 0.08,
	};
	cache.set(key, g);
	return g;
}
