// Pieces laid over a painted figure: hats, weapons, shields and capes, placed by the figure's own outline.
import { RNG } from './rng';

const INK = '#0e0a0c';

/** a darker fold of the same cloth */
const turnDark = (hex: string) => {
	const n = parseInt(hex.slice(1), 16);
	const f = (v: number) => Math.round(v * 0.7).toString(16).padStart(2, '0');
	return `#${f(n >> 16)}${f((n >> 8) & 255)}${f(n & 255)}`;
};

interface Box {
	x0: number;
	x1: number;
	y0: number;
	y1: number;
	/** the narrowest spot near the top, taken as the head's middle */
	headX: number;
	/** the leftmost and rightmost solid pixel on a row */
	ends: (y: number) => [number, number];
}

/** where the solid part of a picture lies */
function boxOf(c: HTMLCanvasElement): Box | null {
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const { width: w, height: h } = c;
	const d = g.getImageData(0, 0, w, h).data;
	let x0 = w, x1 = -1, y0 = h, y1 = -1;
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			if (d[(y * w + x) * 4 + 3] < 128) continue;
			if (x < x0) x0 = x;
			if (x > x1) x1 = x;
			if (y < y0) y0 = y;
			if (y > y1) y1 = y;
		}
	if (x1 < 0) return null;
	// the head: the middle of the solid run a little below the top
	const row = Math.min(y1, y0 + Math.round((y1 - y0) * 0.06));
	let a = -1, b = -1;
	for (let x = x0; x <= x1; x++) {
		if (d[(row * w + x) * 4 + 3] < 128) continue;
		if (a < 0) a = x;
		b = x;
	}
	const ends = (y: number): [number, number] => {
		const r = Math.max(0, Math.min(h - 1, Math.round(y)));
		let l = -1, e = -1;
		for (let x = 0; x < w; x++) {
			if (d[(r * w + x) * 4 + 3] < 128) continue;
			if (l < 0) l = x;
			e = x;
		}
		return l < 0 ? [x0, x1] : [l, e];
	};
	return { x0, x1, y0, y1, headX: a < 0 ? (x0 + x1) / 2 : (a + b) / 2, ends };
}

/**
 * Draws the given parts (`h1`–`h4`, `w1`–`w3`, `s1`–`s2`, `c1`) on `c`. Colours come from `seed`, so one
 * individual always carries the same kit.
 */
export function drawParts(c: HTMLCanvasElement, parts: string[], seed: number) {
	if (!parts.length) return;
	const box = boxOf(c);
	if (!box) return;
	const g = c.getContext('2d')!;
	const rng = new RNG(seed);
	const u = c.width / 64;
	const H = box.y1 - box.y0;
	const W = box.x1 - box.x0;
	const P = (col: string, x: number, y: number, w: number, h: number) => {
		g.fillStyle = col;
		g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
	};
	/** a block with a dark rim, so a part reads at the game's coarse grain */
	const B = (col: string, x: number, y: number, w: number, h: number) => {
		P(INK, x - u, y - u, w + 2 * u, h + 2 * u);
		P(col, x, y, w, h);
	};
	const cloth = rng.pick(['#7c2c24', '#2c4c7c', '#3c6a34', '#6a4a8a', '#8a6a28', '#4a4a52']);
	const metal = rng.pick(['#9aa0a8', '#7c8088', '#b0a070']);
	const wood = '#6a4828';
	const hx = box.headX;
	const top = box.y0;
	for (const p of parts) {
		if (p === 'c1') {
			// a cape hangs behind the shoulders
			g.globalCompositeOperation = 'destination-over';
			const cw = W * 0.55;
			for (let i = 0; i < 5; i++) P(i === 4 ? INK : i % 2 ? cloth : turnDark(cloth), hx - cw / 2 - i * u * 0.5, top + H * 0.18 + i * H * 0.09, cw + i * u, H * 0.1);
			g.globalCompositeOperation = 'source-over';
		} else if (p[0] === 'h') {
			const hw = Math.max(6 * u, W * 0.3);
			if (p === 'h1') {
				// a wide-brimmed hat
				B(cloth, hx - hw * 0.8, top + u, hw * 1.6, 2 * u);
				B(cloth, hx - hw * 0.4, top - 3 * u, hw * 0.8, 4 * u);
			} else if (p === 'h2') {
				// a pointed hood
				for (let i = 0; i < 5; i++) P(i ? cloth : INK, hx - hw / 2 + i * u * 0.7, top - (5 - i) * u, hw - i * u * 1.4, 2 * u);
			} else if (p === 'h3') {
				// a helm with a nose guard
				B(metal, hx - hw / 2, top - u, hw, 4 * u);
				P(INK, hx - u / 2, top + 3 * u, u, 3 * u);
			} else {
				// a feathered cap
				B(cloth, hx - hw / 2, top - u, hw, 3 * u);
				P(rng.pick(['#e8d8b0', '#c03030', '#40a060']), hx + hw / 2 - u, top - 5 * u, 2 * u, 5 * u);
			}
		} else if (p[0] === 'w') {
			// held at the right hand: the outer edge of the figure a little over halfway down
			const y = box.y0 + H * 0.55;
			const x = box.ends(y)[1] - u;
			if (p === 'w1') {
				// a spear
				B(wood, x, y - H * 0.55, 1.5 * u, H * 0.9);
				B(metal, x - u, y - H * 0.55 - 4 * u, 3.5 * u, 4 * u);
			} else if (p === 'w2') {
				// an axe
				B(wood, x, y - H * 0.25, 1.5 * u, H * 0.45);
				B(metal, x + 1.5 * u, y - H * 0.25, 4 * u, 5 * u);
			} else {
				// a torch
				B(wood, x, y - H * 0.15, 1.5 * u, H * 0.3);
				P('#ffb030', x - u, y - H * 0.15 - 4 * u, 3.5 * u, 4 * u);
				P('#fff080', x, y - H * 0.15 - 3 * u, 1.5 * u, 2 * u);
			}
		} else if (p[0] === 's') {
			// carried on the left arm
			const sw = Math.max(7 * u, W * 0.3);
			const y = box.y0 + H * 0.4;
			const x = box.ends(y + sw / 2)[0] - sw * 0.35;
			if (p === 's1') {
				B(wood, x, y, sw, sw * 1.2);
				P(metal, x + sw / 2 - u, y, 2 * u, sw * 1.2);
				P(metal, x, y + sw * 0.5, sw, 2 * u);
			} else {
				B(cloth, x, y, sw, sw);
				P(metal, x + sw / 2 - 1.5 * u, y + sw / 2 - 1.5 * u, 3 * u, 3 * u);
			}
		}
	}
}
