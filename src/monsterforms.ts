// New body shapes for monsters: the species sprite, stretched and grown with horns, wings, spines and worse.
import * as THREE from 'three';
import { RNG } from './rng';
import { TexCache } from './lru';
import { pixelate } from './pixel';

const cache = new TexCache(160);

/** features are drawn around the silhouette of the base sprite, so they fit whatever creature it is */
function paint(target: HTMLCanvasElement, base: HTMLCanvasElement, seed: number) {
	const rng = new RNG(seed);
	const W = (target.width = Math.max(64, base.width));
	const H = (target.height = Math.max(64, base.height));
	const g = target.getContext('2d')!;
	g.imageSmoothingEnabled = false;
	g.clearRect(0, 0, W, H);
	const u = W / 64;
	// squat and broad, or tall and thin, with headroom for what grows on top
	const wide = rng.range(0.74, 1.04);
	const tall = rng.range(0.8, 0.9);
	const bw = W * wide;
	const bh = H * tall;
	const left = (W - bw) / 2;
	const top = H - bh;

	// measure the silhouette
	const probe = document.createElement('canvas');
	probe.width = probe.height = 48;
	const pg = probe.getContext('2d')!;
	pg.drawImage(base, 0, 0, 48, 48);
	const data = pg.getImageData(0, 0, 48, 48).data;
	let x0 = 48, x1 = 0, y0 = 48, y1 = 0;
	let headSum = 0, headCount = 0;
	for (let y = 0; y < 48; y++)
		for (let x = 0; x < 48; x++) {
			if (data[(y * 48 + x) * 4 + 3] < 128) continue;
			x0 = Math.min(x0, x);
			x1 = Math.max(x1, x);
			y0 = Math.min(y0, y);
			y1 = Math.max(y1, y);
			if (y < y0 + 8) {
				headSum += x;
				headCount++;
			}
		}
	if (x1 <= x0) return;
	// what grows on a creature is coloured like the rest of it
	let r = 0, gr = 0, b = 0, count = 0;
	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] < 128) continue;
		r += data[i];
		gr += data[i + 1];
		b += data[i + 2];
		count++;
	}
	const shade = (k: number, lift = 0) => `rgb(${[r, gr, b].map((v) => Math.min(255, Math.round((v / count) * k + lift))).join(',')})`;
	const X = (v: number) => left + (v / 48) * bw;
	const Y = (v: number) => top + (v / 48) * bh;
	const headX = X(headCount ? headSum / headCount : (x0 + x1) / 2);
	const headY = Y(y0);
	const midY = Y(y0 + (y1 - y0) * 0.42);
	const sides: [number, number][] = [[-1, X(x0 + (x1 - x0) * 0.28)], [1, X(x1 - (x1 - x0) * 0.28)]];

	const bone = rng.pick(['#b8ac94', '#3c3038', shade(0.7), shade(1.1, 24)]);
	const glow = shade(1.25, 60);
	const tri = (c: string, ...p: number[]) => {
		g.fillStyle = c;
		g.strokeStyle = '#100c10';
		g.lineWidth = Math.max(1, u);
		g.beginPath();
		g.moveTo(p[0], p[1]);
		for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
		g.closePath();
		g.fill();
		g.stroke();
	};
	const kinds = ['wings', 'horns', 'spines', 'tail', 'tentacles', 'crystals', 'eyes', 'crest', 'aura'];
	const picked = new Set<string>();
	for (let n = rng.int(1, 3); picked.size < n; ) picked.add(rng.pick(kinds));
	// tentacles read badly under something that walks upright
	if (picked.has('tentacles') && (y1 - y0) > (x1 - x0)) {
		picked.delete('tentacles');
		picked.add('spines');
	}

	// behind the body
	if (picked.has('wings')) {
		const span = rng.range(18, 30) * u;
		for (const [s, sx] of sides) tri(bone, sx, midY, sx + s * span, midY - 18 * u, sx + s * span * 0.85, midY - 4 * u, sx + s * span * 0.95, midY + 6 * u, sx + s * span * 0.5, midY + 2 * u, sx + s * span * 0.45, midY + 14 * u);
	}
	if (picked.has('tail')) {
		const s = rng.chance(0.5) ? 1 : -1;
		const from = s > 0 ? X(x1) : X(x0);
		tri(bone, from - s * 8 * u, Y(y1) - 14 * u, from + s * 12 * u, Y(y1) - 10 * u, from + s * 16 * u, Y(y1) - 26 * u, from + s * 14 * u, Y(y1) - 6 * u, from - s * 6 * u, Y(y1) - 6 * u);
	}
	if (picked.has('spines')) for (const [s, sx] of sides) for (let i = 0; i < 3; i++) tri(bone, sx, midY - 8 * u + i * 7 * u, sx + s * (14 - i * 2) * u, midY - 14 * u + i * 6 * u, sx, midY - 2 * u + i * 7 * u);

	g.drawImage(base, left, top, bw, bh);

	// in front
	if (picked.has('horns')) {
		const style = rng.int(0, 2);
		const reach = rng.range(8, 15) * u;
		if (style === 0) tri(bone, headX - 3 * u, headY + 5 * u, headX, headY - reach, headX + 3 * u, headY + 5 * u);
		else for (const s of [-1, 1]) tri(bone, headX + s * 3 * u, headY + 7 * u, headX + s * (style === 1 ? 15 : 8) * u, headY - reach * (style === 1 ? 0.5 : 1), headX + s * 9 * u, headY + 8 * u);
	}
	if (picked.has('crest')) for (let i = -2; i <= 2; i++) tri(glow, headX + i * 4 * u - 2 * u, headY + 5 * u, headX + i * 5 * u, headY - (10 - Math.abs(i) * 3) * u, headX + i * 4 * u + 2 * u, headY + 5 * u);
	if (picked.has('crystals')) for (let i = 0; i < 5; i++) {
		const cx = X(rng.range(x0 + 3, x1 - 3));
		const cy = Y(rng.range(y0 + (y1 - y0) * 0.3, y1 - 6));
		const s = rng.range(3, 7) * u;
		tri(glow, cx, cy - s, cx + s * 0.5, cy, cx, cy + s * 0.5, cx - s * 0.5, cy);
	}
	if (picked.has('tentacles')) {
		g.strokeStyle = bone;
		g.lineWidth = 3 * u;
		for (let i = 0; i < 5; i++) {
			const sx = X(x0 + ((x1 - x0) * (i + 0.5)) / 5);
			g.beginPath();
			g.moveTo(sx, Y(y1) - 12 * u);
			g.quadraticCurveTo(sx + rng.range(-12, 12) * u, Y(y1) - 4 * u, sx + rng.range(-8, 8) * u, H - u);
			g.stroke();
		}
	}
	if (picked.has('eyes')) for (let i = rng.int(2, 6); i > 0; i--) {
		const ex = headX + rng.range(-11, 11) * u;
		const ey = headY + rng.range(2, 22) * u;
		g.fillStyle = '#100c10';
		g.fillRect(ex - 2 * u, ey - 2 * u, 5 * u, 5 * u);
		g.fillStyle = glow;
		g.fillRect(ex - u, ey - u, 3 * u, 3 * u);
	}
	if (picked.has('aura')) {
		g.fillStyle = glow;
		for (let i = 0; i < 9; i++) {
			const s = rng.range(1, 2) * u;
			g.fillRect(rng.range(X(x0) - 6 * u, X(x1) + 6 * u), rng.range(headY - 6 * u, H - s), s, s);
		}
	}
	pixelate(target, true);
}

/** wounds, dents and missing pieces; stage 1 is hurt, stage 2 is nearly finished */
function wound(target: HTMLCanvasElement, base: HTMLCanvasElement, stage: number, seed: number, gore: string) {
	const rng = new RNG(seed);
	const W = (target.width = Math.max(64, base.width));
	const H = (target.height = Math.max(64, base.height));
	const g = target.getContext('2d')!;
	g.imageSmoothingEnabled = false;
	g.clearRect(0, 0, W, H);
	g.drawImage(base, 0, 0, W, H);
	const u = W / 64;
	const probe = document.createElement('canvas');
	probe.width = probe.height = 64;
	const pg = probe.getContext('2d')!;
	pg.drawImage(base, 0, 0, 64, 64);
	const data = pg.getImageData(0, 0, 64, 64).data;
	const solid: [number, number][] = [];
	const edge: [number, number][] = [];
	for (let y = 2; y < 62; y++)
		for (let x = 2; x < 62; x++) {
			if (data[(y * 64 + x) * 4 + 3] < 128) continue;
			solid.push([x, y]);
			if (data[(y * 64 + x - 2) * 4 + 3] < 128 || data[(y * 64 + x + 2) * 4 + 3] < 128) edge.push([x, y]);
		}
	if (!solid.length) return;
	// marks stay on the body
	g.globalCompositeOperation = 'source-atop';
	for (let i = 0; i < stage * 4; i++) {
		const [x, y] = rng.pick(solid);
		g.fillStyle = gore;
		for (let k = 0; k < 9; k++) g.fillRect((x + rng.range(-4, 4)) * u, (y + rng.range(-3, 5)) * u, rng.range(1, 3) * u, rng.range(1, 3.5) * u);
	}
	// gashes and dents
	g.lineWidth = Math.max(1, 1.6 * u);
	for (let i = 0; i < stage * 3; i++) {
		let [x, y] = rng.pick(solid);
		g.strokeStyle = i % 2 ? 'rgba(10,6,8,0.9)' : 'rgba(255,240,225,0.75)';
		g.beginPath();
		g.moveTo(x * u, y * u);
		for (let k = 0; k < 3; k++) {
			x += rng.range(-5, 5);
			y += rng.range(1, 5);
			g.lineTo(x * u, y * u);
		}
		g.stroke();
	}
	// what the painting is made of decides how it gives: steel cracks, cloth tears
	const at = (x: number, y: number) => (y * 64 + x) * 4;
	const sat = (i: number) => {
		const hi = Math.max(data[i], data[i + 1], data[i + 2]);
		return hi ? (hi - Math.min(data[i], data[i + 1], data[i + 2])) / hi : 0;
	};
	const steel = solid.filter(([x, y]) => sat(at(x, y)) < 0.18 && data[at(x, y)] > 80);
	const cloth = solid.filter(([x, y]) => sat(at(x, y)) > 0.3);
	g.fillStyle = 'rgba(12,8,10,0.95)';
	for (let i = 0; i < (stage - 1) * 3 && steel.length; i++) {
		// a crack wanders across the plate and stops where the plate ends
		let [x, y] = rng.pick(steel);
		for (let k = 0; k < 7; k++) {
			g.fillRect(x * u, y * u, u, u);
			x += rng.int(-1, 1);
			y += rng.chance(0.6) ? 1 : -1;
			if (data[at(Math.max(0, Math.min(63, x)), Math.max(0, Math.min(63, y))) + 3] < 128) break;
		}
	}
	g.globalCompositeOperation = 'destination-out';
	for (let i = 0; i < (stage - 1) * 2 && cloth.length; i++) {
		// a tear runs up from a hem of cloth
		const [x0] = rng.pick(cloth);
		let y = 63;
		while (y > 0 && data[at(x0, y) + 3] < 128) y--;
		if (sat(at(x0, y)) < 0.3) continue;
		const len = rng.int(3, 4 + stage * 2);
		for (let k = 0; k < len; k++) g.fillRect((x0 + (k % 2)) * u, (y - k) * u, u, u);
	}
	// bites taken out of the outline
	for (let i = 0; i < (stage - 1) * 5 + 1; i++) {
		if (!edge.length) break;
		const [x, y] = rng.pick(edge);
		g.beginPath();
		g.arc(x * u, y * u, rng.range(1.5, 2 + stage * 1.4) * u, 0, 7);
		g.fill();
	}
	g.globalCompositeOperation = 'source-over';
}

/** a canvas texture painted now and again as file-based art underneath finishes loading */
function live(key: string, draw: (c: HTMLCanvasElement) => void, base: THREE.CanvasTexture): THREE.CanvasTexture {
	let t = cache.get(key);
	if (t) return t;
	const c = document.createElement('canvas');
	draw(c);
	t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.NearestFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	cache.set(key, t);
	const made = t;
	let size = c.width;
	let drawnFrom = base.version;
	for (const wait of [250, 900, 2600]) {
		setTimeout(() => {
			// drawn again only while the art underneath was still on its way
			if (base.version === drawnFrom) return;
			drawnFrom = base.version;
			draw(c);
			// a canvas that changed size needs a fresh upload
			if (c.width !== size) made.dispose();
			size = c.width;
			made.needsUpdate = true;
		}, wait);
	}
	return t;
}

export function woundTex(key: string, base: THREE.CanvasTexture, stage: number, seed: number, gore: string): THREE.CanvasTexture {
	return live(key, (c) => wound(c, base.image as HTMLCanvasElement, stage, seed, gore), base);
}

/** a variant of `base` for the given form number */
export function formTex(key: string, base: THREE.CanvasTexture, seed: number): THREE.CanvasTexture {
	return live(key, (c) => paint(c, base.image as HTMLCanvasElement, seed), base);
}
