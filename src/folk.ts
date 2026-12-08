// Townsfolk drawn from who actually lives there: species shape, subrace skin, culture dress and trade.
import { dollKey, hasDoll } from './doll';
import * as THREE from 'three';
import { RNG, hash } from './rng';
import { S } from './state';
import type { CultureDef } from './types';
import { TexCache } from './lru';

type Ears = 'none' | 'point' | 'big' | 'round' | 'fin';
type Face = 'plain' | 'tusks' | 'snout' | 'skull' | 'beard';

interface Build {
	/** overall height factor */
	tall: number;
	wide: number;
	ears: Ears;
	face: Face;
	horns?: boolean;
	tail?: boolean;
	halo?: boolean;
	crest?: boolean;
	antennae?: boolean;
	glow?: boolean;
	/** skin used when the culture gives none */
	skin: string;
}

const B = (tall: number, wide: number, ears: Ears, face: Face, skin: string, extra: Partial<Build> = {}): Build => ({ tall, wide, ears, face, skin, ...extra });
const SPECIES: Record<string, Build> = {
	human: B(1, 1, 'none', 'plain', '#d8a888'),
	elf: B(1.08, 0.85, 'point', 'plain', '#e8c8a8'),
	dwarf: B(0.76, 1.3, 'none', 'beard', '#d09878'),
	orc: B(1.1, 1.3, 'point', 'tusks', '#5c8a44'),
	troll: B(1.34, 1.25, 'big', 'tusks', '#5c7c8c'),
	beastman: B(1.12, 1.2, 'point', 'snout', '#8c5c3c', { horns: true, tail: true }),
	halfling: B(0.68, 1, 'point', 'plain', '#e0b090'),
	giant: B(1.5, 1.3, 'none', 'beard', '#b89880'),
	goblin: B(0.74, 0.85, 'big', 'plain', '#6c9c40', { glow: true }),
	saurian: B(1.06, 1.1, 'none', 'snout', '#4c9c6c', { crest: true, tail: true }),
	merfolk: B(1, 0.95, 'fin', 'plain', '#5cb0b8', { crest: true }),
	celestial: B(1.12, 0.9, 'none', 'plain', '#e8ecff', { halo: true, glow: true }),
	ratfolk: B(0.82, 0.9, 'round', 'snout', '#8c7c70', { tail: true }),
	lizardfolk: B(1.04, 1.05, 'none', 'snout', '#7c9c38', { tail: true }),
	tomb_undead: B(1, 0.8, 'none', 'skull', '#c8c4a8', { glow: true }),
	ogor: B(1.3, 1.6, 'round', 'tusks', '#a8a090'),
	void_elf: B(1.1, 0.82, 'point', 'plain', '#6c5c9c', { glow: true }),
	warp_fiend: B(1.12, 1, 'point', 'tusks', '#a84c6c', { horns: true, tail: true, glow: true }),
	chitin_swarm: B(0.98, 1.1, 'none', 'plain', '#6c5430', { antennae: true, glow: true }),
};

export const buildOf = (species: string | undefined): Build => SPECIES[species ?? 'human'] ?? SPECIES.human;

const shade = (hex: string, d: number) => `#${new THREE.Color(hex).offsetHSL(0, 0, d).getHexString()}`;
const turned = (hex: string, h: number, l = 0) => `#${new THREE.Color(hex).offsetHSL(h, 0, l).getHexString()}`;

const cache = new TexCache(256);
interface Look {
	species: string;
	skin: string;
	cloth: string;
	role: string;
	sphere: string;
	seed: number;
	/** how changed from their kind: 0 none, 1 marked by life, 2 mutated */
	change: number;
	/** 0 a child, 1 grown, 2 old */
	age: number;
}
const looks = new Map<string, Look>();

function draw(g: CanvasRenderingContext2D, o: Look) {
	const rng = new RNG(o.seed);
	const b = buildOf(o.species);
	const P = (c: string, x: number, y: number, w = 1, h = 1) => {
		g.fillStyle = c;
		g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
	};
	const skin = o.skin;
	const dark = shade(skin, -0.18);
	const cloth = turned(o.cloth, rng.range(-0.08, 0.08), rng.range(-0.12, 0.12));
	const trim = turned(o.cloth, rng.range(0.25, 0.7), 0.18);
	const legs = shade(cloth, -0.22);
	const hair = o.age === 2 ? rng.pick(['#c8c8c4', '#e8e4dc', '#9a9894']) : rng.pick(['#201810', '#5a3a20', '#a87838', '#d8c090', '#888888', '#7c2c1c', shade(o.cloth, 0.2)]);
	const bw = Math.round(11 * b.wide * rng.range(0.82, 1.28));
	const left = 32 - bw / 2;
	const eyes = b.glow ? rng.pick(['#ffe040', '#60ffd0', '#ff5050']) : '#181018';
	// legs and body, on a 64×64 sheet
	const robe = o.role === 'priest' || o.role === 'mage' || o.sphere === 'arabic' || o.sphere === 'sinic' || (o.role !== 'guard' && rng.chance(0.22));
	if (robe) {
		for (let i = 0; i < 24; i += 3) P(cloth, left - i / 8, 30 + i, bw + i / 4, 3);
		P(trim, left - 3, 52, bw + 6, 2);
		P(legs, 28, 54, 3, 6);
		P(legs, 33, 54, 3, 6);
	} else {
		P(legs, left + 1, 44, bw / 2 - 1.5, 16);
		P(legs, 32.5, 44, bw / 2 - 1.5, 16);
		P(shade(legs, -0.15), left + 1, 57, bw / 2 - 1.5, 3);
		P(shade(legs, -0.15), 32.5, 57, bw / 2 - 1.5, 3);
		P(cloth, left, 28, bw, 18);
	}
	P(cloth, left, 26, bw, 6);
	const dress = rng.pick(['belt', 'sash', 'poncho', 'vest', 'stripes', 'collar']);
	if (dress === 'belt') P(trim, left, 42, bw, 3);
	else if (dress === 'sash') for (let i = 0; i < 14; i++) P(trim, left + (i * (bw - 3)) / 14, 28 + i, 3, 2);
	else if (dress === 'poncho') for (let i = 0; i < 10; i++) P(i % 4 < 2 ? trim : shade(cloth, 0.1), left - 4 + i * 0.6, 27 + i, bw + 8 - i * 1.2, 1);
	else if (dress === 'vest') {
		P(trim, left, 28, 3, 15);
		P(trim, left + bw - 3, 28, 3, 15);
	} else if (dress === 'stripes') for (let y = 31; y < 44; y += 4) P(trim, left, y, bw, 1);
	else P(trim, left + 2, 26, bw - 4, 3);
	// arms (insects carry a second pair)
	for (const [ax, hy] of [[left - 4, 28], [left + bw, 28], ...(o.species === 'chitin_swarm' ? [[left - 6, 36], [left + bw + 2, 36]] : [])] as [number, number][]) {
		P(cloth, ax, hy, 4, 8);
		P(skin, ax, hy + 8, 4, 7);
	}
	// head
	// heads differ in breadth, which the eye picks out in a crowd
	const hw = b.face === 'skull' ? 12 : 12 + 2 * rng.int(0, 2);
	const hx = 32 - hw / 2;
	P(skin, hx, 12, hw, 14);
	P(dark, hx, 24, hw, 2);
	if (b.ears === 'point') {
		P(skin, hx - 4, 16, 4, 3);
		P(skin, hx - 5, 13, 2, 3);
		P(skin, hx + hw, 16, 4, 3);
		P(skin, hx + hw + 3, 13, 2, 3);
	} else if (b.ears === 'big') {
		P(skin, hx - 8, 14, 8, 6);
		P(skin, hx + hw, 14, 8, 6);
		P(dark, hx - 6, 16, 5, 2);
		P(dark, hx + hw + 1, 16, 5, 2);
	} else if (b.ears === 'round') {
		P(skin, hx - 2, 7, 6, 6);
		P(skin, hx + hw - 4, 7, 6, 6);
		P('#c87878', hx, 9, 2, 2);
		P('#c87878', hx + hw - 2, 9, 2, 2);
	} else if (b.ears === 'fin') for (let i = 0; i < 4; i++) {
		P(trim, hx - 2 - i, 13 + i * 3, 2 + i, 2);
		P(trim, hx + hw, 13 + i * 3, 2 + i, 2);
	}
	if (b.face === 'skull') {
		P('#101010', hx + 2, 16, 3, 4);
		P('#101010', hx + hw - 5, 16, 3, 4);
		P(eyes, hx + 3, 17);
		P(eyes, hx + hw - 4, 17);
		for (let x = hx + 3; x < hx + hw - 2; x += 2) P('#302820', x, 23, 1, 2);
	} else {
		const wideEyes = rng.chance(0.5) ? 2 : 3;
		P(eyes, hx + 3, 17, wideEyes - 0.5, 2);
		P(eyes, hx + hw - 5, 17, wideEyes - 0.5, 2);
		if (o.species === 'warp_fiend') P(eyes, 31, 13, 2, 2);
		if (b.face === 'snout') {
			P(shade(skin, 0.08), 27, 19, 10, 6);
			P('#201010', 29, 20, 2, 1);
			P('#201010', 33, 20, 2, 1);
		} else P(dark, 31, 19, 2, 3);
		P('#4c2020', 29, 23, 6, 1);
		if (b.face === 'tusks') {
			P('#f0ead0', 28, 20, 2, 4);
			P('#f0ead0', 34, 20, 2, 4);
		}
		if (b.face === 'beard') {
			P(hair, hx, 21, hw, 7);
			P(hair, hx + 3, 28, hw - 6, o.species === 'dwarf' ? 8 : 3);
		}
	}
	if (b.horns) for (const s of [-1, 1]) {
		P('#d8ccb0', 32 + s * 6 - 1, 7, 3, 6);
		P('#d8ccb0', 32 + s * 9 - 1, 3, 3, 5);
	}
	if (b.antennae) for (const s of [-1, 1]) {
		P(dark, 32 + s * 4, 4, 1, 8);
		P(eyes, 32 + s * 4 - 1, 3, 3, 2);
	}
	// hair or headgear
	const hat = o.role === 'bandit' ? rng.pick(['hood', 'band', 'bald', 'helm']) : o.role === 'guard' ? 'helm' : o.role === 'ruler' ? 'crown' : o.role === 'mage' ? 'point' : o.age === 0 ? rng.pick(['hair', 'long', 'cap']) : rng.pick(['hair', 'hair', 'long', 'hood', 'wide', 'turban', 'band', 'bald', 'cap']);
	if (b.crest) for (let i = 0; i < 4; i++) P(trim, 27 + i * 3, 12 - (i % 2 ? 6 : 4), 2, 7);
	else if (b.face !== 'skull' || hat === 'helm' || hat === 'crown' || hat === 'hood') {
		if (hat === 'hair') P(hair, hx, 10, hw, 5);
		else if (hat === 'long') {
			P(hair, hx, 10, hw, 5);
			P(hair, hx - 2, 13, 3, 16);
			P(hair, hx + hw - 1, 13, 3, 16);
		} else if (hat === 'hood') {
			P(cloth, hx - 2, 8, hw + 4, 7);
			P(cloth, hx - 2, 14, 3, 14);
			P(cloth, hx + hw - 1, 14, 3, 14);
		} else if (hat === 'wide') {
			P(trim, hx - 6, 12, hw + 12, 3);
			P(trim, hx + 1, 7, hw - 2, 6);
		} else if (hat === 'turban') {
			P(trim, hx - 1, 8, hw + 2, 7);
			P(shade(trim, -0.15), hx - 1, 11, hw + 2, 2);
			P(eyes, 31, 9, 2, 2);
		} else if (hat === 'band') {
			P(hair, hx, 10, hw, 3);
			P(trim, hx, 13, hw, 2);
		} else if (hat === 'cap') P(legs, hx, 9, hw + 3, 5);
		else if (hat === 'helm') {
			P('#9aa0a8', hx - 1, 7, hw + 2, 8);
			P('#6a7078', 31, 5, 2, 12);
		} else if (hat === 'crown') {
			P('#e8c040', hx, 9, hw, 4);
			for (let x = hx; x < hx + hw; x += 4) P('#e8c040', x, 6, 2, 4);
		} else if (hat === 'point') {
			for (let i = 0; i < 5; i++) P(cloth, 32 - 2 - i * 2, 2 + i * 2.4, 4 + i * 4, 3);
		}
	}
	if (b.halo) {
		P('#fff0a0', 25, 3, 14, 2);
		P('#fff0a0', 23, 5, 3, 1);
		P('#fff0a0', 38, 5, 3, 1);
	}
	if (b.tail) for (let i = 0; i < 10; i++) P(skin, left + bw + 1 + i, 44 + Math.sin(i / 3) * 4 + i * 0.6, 3, 3);
	if (o.role === 'bandit') {
		// a cloth over the face
		P(rng.pick(['#7c2420', '#242830', '#384828']), hx, 20, hw, 6);
	}
	if (o.change >= 1) {
		const marks = ['scar', 'patch', 'bandage', 'stitches', 'lame'];
		for (let n = rng.int(1, 2); n > 0; n--) {
			const mark = rng.pick(marks);
			if (mark === 'scar') for (let i = 0; i < 9; i++) P('#7c1c1c', hx + 2 + i * 0.8, 13 + i, 1, 2);
			else if (mark === 'patch') {
				P('#14100c', hx + 2, 16, 5, 4);
				P('#14100c', hx, 15, hw, 1);
			} else if (mark === 'bandage') {
				P('#e8e0cc', hx - 1, 13, hw + 2, 3);
				P('#a82020', hx + 3, 14, 2, 1);
			} else if (mark === 'stitches') for (let y = 30; y < 44; y += 3) {
				P('#201818', left + 3, y, 5, 1);
				P('#201818', left + 5, y - 1, 1, 3);
			}
			else {
				P('#8c6c44', left + bw + 4, 34, 2, 26);
				P('#8c6c44', left + bw + 1, 34, 7, 2);
			}
		}
	}
	if (o.change >= 2) {
		const sick = rng.pick(['#9cd838', '#c850c0', '#40d8c8', '#e87828']);
		const kinds = ['eyes', 'arm', 'growth', 'crystal', 'blotch', 'metal', 'head', 'tentacle'];
		const have = new Set<string>();
		for (let n = rng.int(2, 3); have.size < n; ) have.add(rng.pick(kinds));
		if (have.has('blotch')) for (let i = 0; i < 12; i++) P(sick, left + rng.range(0, bw - 3), rng.range(14, 54), rng.range(2, 4), rng.range(2, 4));
		if (have.has('eyes')) for (let i = rng.int(2, 4); i > 0; i--) {
			const x = hx + rng.range(0, hw - 3);
			const y = rng.range(11, 22);
			P('#f0f0d0', x, y, 3, 3);
			P(sick, x + 1, y + 1);
		}
		if (have.has('arm')) {
			// an extra limb, too long
			for (let i = 0; i < 18; i++) P(skin, left - 3 - i * 0.7, 36 + i * 0.9, 4, 3);
			for (const f of [0, 3, 6]) P(skin, left - 19 + f, 52 + (f % 2), 2, 5);
		}
		if (have.has('growth')) {
			g.fillStyle = shade(skin, 0.06);
			for (const [x, y, r] of [[left + bw - 1, 28, 7], [left + bw + 4, 24, 4], [left + 2, 26, 4]]) {
				g.beginPath();
				g.arc(x, y, r, 0, 7);
				g.fill();
				P(sick, x - 1, y - 1, 2, 2);
			}
		}
		if (have.has('crystal')) for (const [x, y] of [[left - 2, 24], [left + bw, 22], [left + 4, 8]]) {
			g.fillStyle = sick;
			g.beginPath();
			g.moveTo(x, y + 8);
			g.lineTo(x + 3, y - 6);
			g.lineTo(x + 6, y + 8);
			g.fill();
		}
		if (have.has('metal')) {
			P('#8c949c', left + bw, 28, 5, 18);
			for (let y = 30; y < 46; y += 4) P('#444c54', left + bw, y, 5, 1);
			P('#ff4040', left + bw + 1, 44, 3, 3);
		}
		if (have.has('head')) {
			P(skin, hx + hw - 1, 14, 9, 10);
			P(sick, hx + hw + 2, 17, 2, 2);
			P(sick, hx + hw + 5, 17, 2, 2);
			P('#301818', hx + hw + 2, 21, 4, 1);
		}
		if (have.has('tentacle')) for (let i = 0; i < 20; i++) P(sick, left + bw + i * 0.6, 38 + Math.sin(i / 2.5) * 5 + i * 0.8, 3 - i / 9, 3);
	}
	// what they carry
	const hand = left + bw + 1;
	if (o.role === 'bandit') {
		P('#6a4a2c', hand + 1, 38, 3, 8);
		for (let i = 0; i < 16; i++) P('#c8ccd4', hand + 2 + i * 0.35, 37 - i, 3, 2);
	} else if (o.role === 'guard') {
		P('#6a4a2c', hand + 3, 6, 2, 52);
		P('#c8ccd4', hand + 2, 2, 4, 7);
		// the shield bears the town's colour
		P(shade(o.cloth, 0.12), left - 7, 32, 7, 12);
		P(shade(o.cloth, 0.35), left - 5, 36, 3, 4);
	} else if (o.role === 'mage' || o.role === 'priest') {
		P('#6a4a2c', hand + 3, 14, 2, 44);
		P(eyes === '#181018' ? '#80d8ff' : eyes, hand + 1, 9, 6, 6);
	} else if (o.role === 'merchant') {
		P('#e8dcc0', left + 2, 36, bw - 4, 14);
		P('#8c6c3c', hand, 44, 8, 8);
	} else {
		// the old lean on a stick; children carry nothing
		const item = o.age === 2 ? 'staff' : o.age === 0 ? 'none' : rng.pick(['none', 'none', 'basket', 'staff', 'tool', 'pack', 'lamp']);
		if (item === 'basket') P('#a8844c', hand, 43, 9, 6);
		else if (item === 'staff') P('#6a4a2c', hand + 2, 18, 2, 40);
		else if (item === 'tool') {
			P('#6a4a2c', hand + 2, 32, 2, 18);
			P('#9aa0a8', hand - 1, 29, 8, 5);
		} else if (item === 'pack') P('#7c5c38', left - 7, 28, 6, 16);
		else if (item === 'lamp') P('#ffd860', hand + 1, 44, 5, 6);
	}
}

function outline(g: CanvasRenderingContext2D) {
	const img = g.getImageData(0, 0, 64, 64);
	const src = new Uint8ClampedArray(img.data);
	for (let y = 0; y < 64; y++)
		for (let x = 0; x < 64; x++) {
			const i = (y * 64 + x) * 4;
			if (src[i + 3]) continue;
			if ([[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => x + dx >= 0 && x + dx < 64 && y + dy >= 0 && y + dy < 64 && src[((y + dy) * 64 + x + dx) * 4 + 3])) img.data.set([14, 10, 12, 255], i);
		}
	g.putImageData(img, 0, 0);
}

/** texture for a key made by `folkKey` */
export function folkTex(key: string): THREE.CanvasTexture {
	let t = cache.get(key);
	if (t) return t;
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d')!;
	draw(g, looks.get(key) ?? { species: 'human', skin: '#d8a888', cloth: '#4a6aa0', role: 'villager', sphere: '', seed: 1, change: 0, age: 1 });
	outline(g);
	t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.NearestFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	cache.set(key, t);
	return t;
}

const ROLE: Record<string, string> = { bandit: 'bandit', guard: 'guard', ruler: 'ruler', mage: 'mage', mages: 'mage', magician: 'mage', priest: 'priest', temple: 'priest', merchant: 'merchant', smith: 'merchant', alch: 'merchant', inn: 'merchant', bank: 'merchant' };

/** which painted townsperson (`spr_folk_NN`) fits a people, trade and age; child paintings are already small */
interface FolkSet {
	child: number;
	/** how much to shrink the child painting, where it was drawn near full height */
	childScale?: number;
	/** skin that is not a warm tone would be turned with the clothes, so these vary only in light */
	noHue?: boolean;
	elder: number;
	jobs: Record<string, number[]>;
}
const FOLK_ART: Record<string, FolkSet> = {
	human: { child: 7, elder: 8, jobs: { guard: [3, 4], priest: [5, 9], mage: [9, 5], merchant: [6, 16, 11, 2], ruler: [15], villager: [1, 2, 6, 9, 10, 11, 12, 13, 14, 15, 16] } },
	elf: { child: 21, childScale: 0.68, elder: 22, jobs: { guard: [17], priest: [18], mage: [18], merchant: [19, 24], ruler: [20], villager: [23, 24, 19, 20] } },
	orc: { child: 37, childScale: 0.65, elder: 38, noHue: true, jobs: { guard: [33], priest: [34], mage: [34], merchant: [35, 40], ruler: [36], villager: [39, 40, 35] } },
	goblin: { child: 45, childScale: 0.65, elder: 46, noHue: true, jobs: { guard: [41], priest: [42], mage: [42], merchant: [43, 48], ruler: [44], villager: [47, 48, 43] } },
	halfling: { child: 53, childScale: 0.65, elder: 54, jobs: { guard: [49], priest: [50], mage: [50], merchant: [51, 56], ruler: [52], villager: [55, 56, 51] } },
	ratfolk: { child: 61, childScale: 0.65, elder: 62, jobs: { guard: [57], priest: [58], mage: [58], merchant: [59, 64], ruler: [60], villager: [63, 64, 59] } },
	lizardfolk: { child: 69, childScale: 0.65, elder: 70, noHue: true, jobs: { guard: [65], priest: [66], mage: [66], merchant: [67, 72], ruler: [68], villager: [71, 72, 67] } },
	saurian: { child: 69, childScale: 0.65, elder: 70, noHue: true, jobs: { guard: [65], priest: [66], mage: [66], merchant: [67, 72], ruler: [68], villager: [71, 72, 67] } },
	merfolk: { child: 77, childScale: 0.65, elder: 78, noHue: true, jobs: { guard: [73], priest: [74], mage: [74], merchant: [75, 80], ruler: [76], villager: [79, 80, 75] } },
	dwarf: { child: 29, childScale: 0.62, elder: 30, jobs: { guard: [25], priest: [26], mage: [26], merchant: [27, 32], ruler: [28], villager: [31, 32, 27] } },
};
export const PAINTED_PEOPLES = Object.keys(FOLK_ART);

/** painted outlaws, `spr_bandit_01–16`, by people; humans in harsh worlds also get the wasteland scavenger (16) */
const BANDITS_READY = true;
const BANDIT_ART: Record<string, number[]> = {
	human: [1, 2, 3, 4, 5, 6, 15],
	giant: [3],
	elf: [7],
	void_elf: [7],
	dwarf: [8],
	orc: [9],
	ogor: [9, 3],
	goblin: [10],
	halfling: [11],
	ratfolk: [12],
	lizardfolk: [13],
	saurian: [13],
	beastman: [14],
};
function banditArt(species: string, seed: number, harsh: boolean): number | null {
	const pool = BANDIT_ART[species];
	if (!BANDITS_READY || !pool) return null;
	const all = harsh && species === 'human' ? [...pool, 16, 16] : pool;
	return all[(hash('bandit', seed) >>> 0) % all.length];
}
function paintedFolk(species: string, job: string, age: number, seed: number, poor = false): { n: number; scale: number; noHue: boolean } | null {
	const set = FOLK_ART[species];
	if (!set) return null;
	const noHue = !!set.noHue;
	if (age === 0) return { n: set.child, scale: set.childScale ?? 1, noHue };
	if (age === 2) return { n: set.elder, scale: 0.96, noHue };
	let pool = set.jobs[job];
	// the poor wear none of the paintings drawn for traders and rulers
	if (poor && pool) {
		const fine = new Set([...(set.jobs.merchant ?? []), ...(set.jobs.ruler ?? [])]);
		const plain = pool.filter((n) => !fine.has(n));
		if (plain.length) pool = plain;
	}
	return pool ? { n: pool[(hash('folkart', seed) >>> 0) % pool.length], scale: 1, noHue } : null;
}

export type Rank = 'rich' | 'common' | 'poor';

/** a townsperson's station: rulers and patrons are rich; of the rest, cities hold more of both ends than villages */
export function rankOf(role: string, job: string, seed: number): Rank {
	if (job === 'ruler' || ['patron', 'notable', 'noble'].includes(role)) return 'rich';
	if (job !== 'villager') return 'common';
	const kind = S.world.settlements.find((s) => s.id === S.settlementId)?.kind;
	const rich = kind === 'city' ? 14 : kind === 'town' ? 9 : kind === 'keep' ? 6 : 3;
	const poor = kind === 'city' ? 26 : kind === 'village' ? 34 : 22;
	const roll = (hash('rank', seed) >>> 0) % 100;
	return roll < rich ? 'rich' : roll < rich + poor ? 'poor' : 'common';
}

/**
 * A sprite name and relative height for someone of the given culture. Skin varies around the people's own
 * colour, dress around their accent.
 */
export function folkKey(culture: CultureDef | undefined, role: string, seed: number): { name: string; tall: number } {
	const rng = new RNG(seed);
	const species = culture?.species ?? 'human';
	const b = buildOf(species);
	const base = culture?.colors?.main ?? b.skin;
	const skin = turned(base, rng.range(-0.025, 0.025), rng.range(-0.08, 0.08));
	// most wear a shade of their people's colour; the rest whatever cloth came to hand
	const own = culture?.colors?.accent ?? turned('#4a6aa0', rng.range(0, 1));
	const cloth = rng.chance(0.55) ? turned(own, rng.range(-0.09, 0.09), rng.range(-0.18, 0.14)) : rng.pick(['#6c4a30', '#3c5c44', '#7c3830', '#38486c', '#8c7448', '#54545c', '#a89878', '#5c3c5c', '#2c5c68', '#8c5c28']);
	const job = ROLE[role] ?? 'villager';
	// class shows in dress: the well-off townsfolk wear a trader's or a ruler's clothes, the poor plain and faded ones
	const rank = rankOf(role, job, seed);
	const poor = rank === 'poor';
	const garb = job === 'villager' && rank === 'rich' ? (hash('finery', seed) % 2 ? 'merchant' : 'ruler') : job;
	// some bear marks; a few are mutated, more often in harsher genres and among outlaws
	const harsh = ['wasteland', 'biopunk', 'dieselpunk', 'cosmic', 'twilight'].includes(S.worldSim.genre);
	const roll = (hash('change', seed) % 1000) / 1000;
	const mutant = (harsh ? 0.09 : 0.035) * (job === 'bandit' ? 3 : 1);
	const change = job === 'ruler' ? 0 : roll < mutant ? 2 : roll < mutant + (job === 'bandit' ? 0.5 : 0.14) ? 1 : 0;
	// a town's guards wear one colour: their people's, or the town's own where the people have none
	const town = turned('#4a6aa0', (hash('livery', S.settlementId ?? '') % 1000) / 1000);
	const dress = job === 'guard' ? shade(culture?.colors?.accent ?? town, -0.12) : job === 'bandit' || poor ? shade(cloth, -0.25) : cloth;
	// ordinary townsfolk run from children to the old
	const yrs = hash('age', seed) % 100;
	const age = job !== 'villager' && job !== 'merchant' ? 1 : yrs < 9 ? 0 : yrs < 21 ? 2 : 1;
	// people with a painted set (humans, elves, dwarves) are drawn from it, in a colour of their own; only mutants are not
	const paint = change < 2 && job !== 'bandit' ? (paintedFolk(species, garb, age, seed, poor) ?? paintedFolk(species, job, age, seed, poor)) : null;
	// half of a painted people, and all of the rest that have doll heads, are put together from parts
	if (change < 2 && job !== 'bandit' && hasDoll(species) && (!paint || hash('doll', seed) % 2 === 0)) {
		const tone = job === 'guard' ? (hash('livery', S.settlementId ?? '') >>> 0) % 8 : poor ? 6 : undefined;
		const name = dollKey(species, age === 1 ? garb : job, age, seed, b.wide * (0.9 + (hash('girth', seed) % 20) / 100), tone)!;
		return { name, tall: b.tall * rng.range(0.94, 1.06) * (age === 0 ? 0.62 : age === 2 ? 0.95 : 1) };
	}
	if (paint) {
		let tone = job === 'guard' ? (hash('livery', S.settlementId ?? '') >>> 0) % 8 : (hash('cloth', seed) >>> 0) % 8;
		// tones 0, 6 and 7 keep the hue and change only the light
		if (paint.noHue) tone = [0, 6, 7][tone % 3];
		// the poor's clothes are faded: the darker light only
		if (poor && job !== 'guard') tone = 6;
		return { name: `art:spr_folk_${String(paint.n).padStart(2, '0')}:${tone * 2 + (seed & 1)}:g.k`, tall: b.tall * rng.range(0.94, 1.06) * paint.scale };
	}
	// outlaws with no worse than marks wear a painted bandit; the mutated keep their drawn bodies
	const outlaw = job === 'bandit' && change < 2 ? banditArt(species, seed, harsh) : null;
	if (outlaw) {
		const tone = [0, 6, 7, 1][(hash('cloth', seed) >>> 0) % 4];
		return { name: `art:spr_bandit_${String(outlaw).padStart(2, '0')}:${tone * 2 + (seed & 1)}:g.k`, tall: b.tall * rng.range(0.94, 1.06) };
	}
	const name = `pp:${seed >>> 0}:${species}:${job}:${change}:${age}`;
	looks.set(name, { species, skin: age === 2 ? shade(skin, 0.04) : skin, cloth: dress, role: job, sphere: culture?.sphere ?? '', seed, change, age });
	return { name, tall: b.tall * rng.range(0.92, 1.08) * (age === 0 ? 0.62 : age === 2 ? 0.94 : 1) };
}

/** the culture a person met in this town most likely belongs to: mostly the locals, sometimes a traveller */
export function townCulture(seed: number): CultureDef | undefined {
	const set = S.world.settlements.find((s) => s.id === S.settlementId);
	const local = S.world.cultures.find((c) => c.id === set?.cultureId);
	const roll = hash('visitor', seed);
	return roll % 100 < 18 ? S.world.cultures[(roll >>> 8) % S.world.cultures.length] : local;
}
