// Painted flora: each world's tree and plant species are drawn as a painted trunk with a painted crown (or one
// painted plant), chosen by the species' growth habit and tinted with its own leaf colour.
import type { Species } from './genesis';
import { hash } from './rng';

/** `spr_trunk_01–16`, `spr_crown_01–16`, `spr_plant_01–16` in /assets */
export const FLORA_PARTS = 16;
/** the trunk, crown and plant sheets are installed; until then flora stays built from shapes */
export const FLORA_READY = true;
/** the rock sheet is installed */
export const ROCKS_READY = true;

/** trunks and crowns that suit a habit; crown 0 is a bare tree */
const TREES: Record<string, { trunks: number[]; crowns: number[] }> = {
	cluster: { trunks: [1, 2, 11, 4, 15], crowns: [1, 6, 13, 12, 16] },
	tiers: { trunks: [3, 12, 4], crowns: [2, 7, 8, 14] },
	umbrella: { trunks: [1, 9, 11], crowns: [5, 13] },
	mushroom: { trunks: [13], crowns: [9] },
	fronds: { trunks: [5, 15], crowns: [3, 15] },
	spikes: { trunks: [14, 6], crowns: [10, 7] },
	tendrils: { trunks: [10, 8, 15], crowns: [4, 11] },
	bubbles: { trunks: [11, 12, 8], crowns: [6, 12, 16] },
	spiral: { trunks: [6, 10, 11], crowns: [7, 14, 6] },
	snag: { trunks: [7, 16, 6, 2], crowns: [0, 0, 12] },
	fan: { trunks: [5, 11], crowns: [15, 5] },
};
/** habits whose trees are one big plant rather than a trunk and crown */
const SOLO: Record<string, number[]> = { cactus: [7, 8] };

const PLANTS: Record<string, number[]> = {
	cluster: [4, 10, 12, 5],
	tiers: [3, 13],
	umbrella: [4, 1, 14],
	mushroom: [9],
	fronds: [3, 2],
	spikes: [16, 6],
	tendrils: [2, 11, 12],
	bubbles: [15, 5, 10],
	cactus: [7, 8],
	spiral: [3, 6],
	snag: [1, 13, 6],
	fan: [3, 2, 11],
};

const pick = (list: number[], sp: Species, what: string) => list[(hash(sp.name, what) >>> 0) % list.length];

export interface PaintedTree {
	/** trunk painting, or 0 for a tree that is one big plant */
	trunk: number;
	/** crown painting, 0 for none */
	crown: number;
	/** plant painting used for the whole tree when `trunk` is 0 */
	solo: number;
	leaf: number;
	/** height in tiles before the tile's own size roll */
	height: number;
}

/** how a tree species is painted, the same everywhere it grows */
export function paintedTree(sp: Species): PaintedTree {
	const habit = sp.habit ?? 'cluster';
	const leaf = sp.leaf ?? 0x5c8a3c;
	const height = Math.max(1.3, Math.min(3.4, (sp.height ?? 1.6) * 1.25));
	if (SOLO[habit]) return { trunk: 0, crown: 0, solo: pick(SOLO[habit], sp, 'solo'), leaf, height };
	const set = TREES[habit] ?? TREES.cluster;
	return { trunk: pick(set.trunks, sp, 'trunk'), crown: pick(set.crowns, sp, 'crown'), solo: 0, leaf, height };
}

/** how a ground-cover species is painted */
export function paintedPlant(sp: Species): { plant: number; leaf: number; height: number } {
	const habit = sp.habit ?? 'cluster';
	return { plant: pick(PLANTS[habit] ?? [1, 4], sp, 'plant'), leaf: sp.leaf ?? 0x6c9c48, height: Math.max(0.3, Math.min(0.9, 0.35 + (sp.height ?? 0.4) * 0.6)) };
}

/** rocks by stone form: `spr_rock_01–16` */
const ROCKS: Record<string, number[]> = {
	round: [1, 2, 3],
	heap: [4, 5, 6],
	stack: [7, 8, 9],
	shard: [10, 11, 12],
	arch: [13, 14, 15],
};
const GEODE = 16;

/** how a stone species is painted: veined ones are often split geodes */
export function paintedStone(sp: Species): { rock: number; tint: number; height: number } {
	const form = sp.habit ?? 'round';
	const rock = sp.veined && hash(sp.name, 'geode') % 2 === 0 ? GEODE : pick(ROCKS[form] ?? ROCKS.round, sp, 'rock');
	// spires, arches and standing stones stand taller than a boulder
	const height = rock === 10 || rock === 15 ? 1.5 : rock >= 13 ? 1.3 : rock === 5 ? 0.7 : 1;
	// the stone's own colour, taken halfway to a warm grey so a rock still reads as rock
	const c = sp.leaf ?? 0x8c8c84;
	const mix = (sh: number, grey: number) => Math.round((((c >> sh) & 255) + grey) / 2) << sh;
	return { rock, tint: mix(16, 0xc0) | mix(8, 0xbc) | mix(0, 0xb4), height };
}

export const floraName = (kind: 'trunk' | 'crown' | 'plant' | 'rock', n: number, align: 'b' | 'c') => `cut:spr_${kind}_${String(n).padStart(2, '0')}:${align}`;
