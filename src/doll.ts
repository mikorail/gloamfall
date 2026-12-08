// Paper dolls: townsfolk put together from painted heads, bodies, legs and held things, each piece in its own colour.
import { hash } from './rng';

/** the part files in /assets: `spr_head_01–32`, `spr_body_01–16`, `spr_legs_01–16`, `spr_item_01–16` */
export const DOLL_PARTS = { head: 32, body: 16, legs: 16, item: 16 };

/** heads by people; `old` heads go to elders where a people has them */
const HEADS: Record<string, { heads: number[]; old?: number[] }> = {
	beastman: { heads: [1, 2] },
	celestial: { heads: [3, 4] },
	troll: { heads: [5, 6] },
	ogor: { heads: [7, 8] },
	tomb_undead: { heads: [9, 10] },
	void_elf: { heads: [11, 12] },
	warp_fiend: { heads: [13, 14] },
	chitin_swarm: { heads: [15, 16] },
	human: { heads: [17, 18, 20, 21, 22, 23], old: [19, 24] },
	giant: { heads: [17, 19, 22] },
	halfling: { heads: [17, 18, 21, 23], old: [19, 24] },
	elf: { heads: [25, 26] },
	dwarf: { heads: [27, 28] },
	orc: { heads: [29] },
	goblin: { heads: [30] },
	ratfolk: { heads: [31] },
	lizardfolk: { heads: [32] },
	saurian: { heads: [32] },
};

/** feet that come with the people, whatever they wear above */
const OWN_LEGS: Record<string, number[]> = {
	beastman: [9],
	warp_fiend: [9],
	lizardfolk: [10],
	saurian: [10],
	chitin_swarm: [10],
	ratfolk: [11],
};

const BODIES: Record<string, number[]> = {
	guard: [1, 11, 2],
	priest: [5, 12],
	mage: [6, 16, 13],
	merchant: [4, 8, 7, 15, 16],
	ruler: [8, 11, 4, 16, 5],
	villager: [2, 3, 7, 9, 10, 13, 14, 15, 12],
};
const LEGS: Record<string, number[]> = {
	guard: [6, 1, 12],
	priest: [3, 14],
	mage: [3, 14],
	merchant: [13, 1, 12, 4],
	ruler: [12, 13, 3, 14],
	villager: [1, 2, 4, 5, 7, 8, 15, 16],
};
/** 0 is empty hands */
const ITEMS: Record<string, number[]> = {
	guard: [1, 16],
	priest: [8, 2, 13, 0],
	mage: [2, 8, 13],
	merchant: [9, 5, 15, 12, 0, 0],
	ruler: [16, 0, 2, 15, 12],
	villager: [0, 0, 0, 0, 3, 4, 5, 6, 7, 10, 11, 12, 14, 15, 9],
};
const WALKING_STICK = 14;
/** the held-item sheet (`spr_item_*`) is installed; until then hands stay empty */
export const ITEMS_READY = true;

/** peoples that have doll heads */
export const DOLL_PEOPLES = Object.keys(HEADS);
export const hasDoll = (species: string) => species in HEADS;

/**
 * A doll name, `doll:<head>:<body>:<legs>:<item>:<body tone>:<leg tone>:<mirror>:<width %>:<age>`, or null for a
 * people with no doll heads. `tone` fixes the body colour (a town's guards share one).
 */
export function dollKey(species: string, job: string, age: number, seed: number, wide = 1, tone?: number): string | null {
	const set = HEADS[species];
	if (!set) return null;
	const at = (list: number[], what: string) => list[(hash(what, seed) >>> 0) % list.length];
	const head = age === 2 && set.old ? at(set.old, 'head') : at(set.heads, 'head');
	const j = BODIES[job] ? job : 'villager';
	const body = at(BODIES[j], 'body');
	const own = OWN_LEGS[species];
	const legs = own && hash('ownlegs', seed) % 3 !== 0 ? at(own, 'legs') : at(LEGS[j], 'legs');
	const item = age === 0 || !ITEMS_READY ? 0 : age === 2 && hash('stick', seed) % 2 === 0 ? WALKING_STICK : at(ITEMS[j], 'item');
	const bt = tone ?? (hash('bodytone', seed) >>> 0) % 8;
	const lt = (hash('legtone', seed) >>> 0) % 8;
	const w = Math.round(Math.max(0.8, Math.min(1.35, wide)) * 100);
	return `doll:${head}:${body}:${legs}:${item}:${bt}:${lt}:${seed & 1}:${w}:${age}`;
}

export interface DollSpec {
	head: number;
	body: number;
	legs: number;
	item: number;
	bodyTone: number;
	legTone: number;
	mirror: boolean;
	wide: number;
	age: number;
}

export function parseDoll(name: string): DollSpec {
	const [, head, body, legs, item, bt, lt, m, w, age] = name.split(':').map(Number);
	return { head, body, legs, item, bodyTone: bt, legTone: lt, mirror: m === 1, wide: (w || 100) / 100, age: Number.isFinite(age) ? age : 1 };
}

/** how many different people one people and trade can come out as */
export function dollCount(species: string, job: string): number {
	const set = HEADS[species];
	if (!set) return 0;
	const j = BODIES[job] ? job : 'villager';
	return set.heads.length * BODIES[j].length * (LEGS[j].length + (OWN_LEGS[species]?.length ?? 0)) * new Set(ITEMS[j]).size * 8 * 8 * 2;
}

export const partUrl = (kind: 'head' | 'body' | 'legs' | 'item', n: number) => `/assets/spr_${kind}_${String(n).padStart(2, '0')}.webp`;
