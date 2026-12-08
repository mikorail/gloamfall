// The small movements and sounds that make flat figures feel alive: gait, lunge and fall,
// what the ground sounds like, and where a face sits in a drawing.
import { T } from './types';

export interface Pose {
	/** lift off the ground, and lean */
	dy: number;
	rot: number;
	/** stretch beside the drawing's own size */
	sx: number;
	sy: number;
}

export const STILL: Pose = { dy: 0, rot: 0, sx: 1, sy: 1 };

/** a walker rocks from foot to foot; one standing only breathes */
export function gait(phase: number, walking: boolean): Pose {
	if (!walking) {
		const b = Math.sin(phase * 0.4) * 0.012;
		return { dy: 0, rot: 0, sx: 1 - b, sy: 1 + b };
	}
	const s = Math.sin(phase * 1.5);
	return { dy: Math.abs(s) * 0.045, rot: s * 0.06, sx: 1, sy: 1 - (1 - Math.abs(s)) * 0.03 };
}

export const LUNGE_TIME = 0.32;

/** how far forward (0 to 1) a blow has carried, with `left` seconds of it still to run: back first, then in */
export function lunge(left: number): number {
	if (left <= 0) return 0;
	const k = 1 - left / LUNGE_TIME;
	return k < 0.3 ? -k : Math.sin(((k - 0.3) / 0.7) * Math.PI);
}

export const FALL_TIME = 0.7;

/** the slain topple sideways and sink; `left` runs from FALL_TIME to nothing */
export function fall(left: number, side: number): Pose & { fade: number } {
	const k = 1 - Math.max(0, left) / FALL_TIME;
	const drop = Math.min(1, k * k * 1.8);
	return { dy: -drop * 0.35, rot: side * drop * 1.45, sx: 1 + drop * 0.1, sy: 1 - drop * 0.35, fade: Math.min(1, (1 - k) * 2.5) };
}

export type Surface = 'stone' | 'grass' | 'wood' | 'water' | 'sand' | 'ice' | 'soft';

export function surfaceOf(tile: number, indoors: boolean): Surface {
	if (tile === T.WATER || tile === T.POISON_WATER) return 'water';
	if (tile === T.ICE) return 'ice';
	if (tile === T.SAND) return 'sand';
	if (tile === T.MOSS || tile === T.CARPET) return 'soft';
	if (tile === T.BRIDGE || tile === T.DECK) return 'wood';
	if (tile === T.GRASS) return 'grass';
	return indoors ? 'wood' : 'stone';
}

/** a square about the head, from the drawing's own outline: `alpha` is one byte a pixel */
export function headBox(alpha: Uint8Array | Uint8ClampedArray, w: number, h: number): { x: number; y: number; size: number } {
	let top = h;
	let bottom = -1;
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			if (alpha[y * w + x] < 40) continue;
			top = Math.min(top, y);
			bottom = y;
		}
	}
	if (bottom < 0) return { x: 0, y: 0, size: w };
	const size = Math.max(1, Math.round((bottom - top + 1) * 0.46));
	// centre on what shows in the upper part, so a raised arm or staff pulls it less than the head does
	let sum = 0;
	let n = 0;
	for (let y = top; y < top + size * 0.6; y++) {
		for (let x = 0; x < w; x++) {
			if (alpha[y * w + x] < 40) continue;
			sum += x;
			n++;
		}
	}
	const cx = n ? sum / n : w / 2;
	return { x: Math.round(Math.max(0, Math.min(w - size, cx - size / 2))), y: Math.max(0, top - Math.round(size * 0.05)), size };
}
