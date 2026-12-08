// The bestiary: animals from the real world and from story, shaped from the same parts as each world's own creatures.
// Which ones turn up depends on the country (look), on water and its size, on towns, and on the world's genre.
import type { BodyPlan, Creature } from './genesis';
import type { Look } from './looks';
import { RNG, hash } from './rng';

/** where an animal lives: a country look, a town, a farm, under the ground, or a kind of water */
export type Haunt = Look | 'town' | 'farm' | 'deep' | 'river' | 'lake' | 'sea';

export interface Entry {
	c: Creature;
	where: Haunt[];
	/** how many go about together */
	group: [number, number];
}

const LEGS: Partial<Record<BodyPlan, number>> = { walker: 4, strider: 2, crawler: 6 };

const B = (name: string, plan: BodyPlan, o: Partial<Creature>): Creature => ({
	name,
	plan,
	size: 1,
	legs: LEGS[plan] ?? 0,
	body: [1, 0.5, 0.45],
	neck: 0.1,
	head: 0.34,
	eyes: 2,
	horns: 0,
	tail: 0,
	crest: false,
	spots: false,
	skin: 0x8a6a4a,
	belly: 0xc8b090,
	accent: 0x3a2a1a,
	speed: 1,
	temper: 'skittish',
	diet: 'grazer',
	...o,
});

const E = (c: Creature, where: Haunt[], group: [number, number] = [1, 1]): Entry => ({ c, where, group });

const FOUR: Haunt[] = ['meadow', 'forest', 'savanna', 'moor', 'highland', 'taiga'];

export const BESTIARY: Entry[] = [
	// — towns and farms —
	E(B('chicken', 'strider', { size: 0.3, body: [0.8, 0.7, 0.6], head: 0.38, beak: 0.25, crest: true, tail: 0.4, skin: 0xf0e8d8, belly: 0xf8f0e0, accent: 0xd83020, speed: 0.6, temper: 'docile', diet: 'seed pecker' }), ['town', 'farm'], [3, 6]),
	E(B('rooster', 'strider', { size: 0.34, body: [0.8, 0.7, 0.6], head: 0.38, beak: 0.25, crest: true, tail: 0.7, skin: 0xa04820, belly: 0x2a3a20, accent: 0xe03020, speed: 0.6, temper: 'curious', diet: 'seed pecker' }), ['town', 'farm']),
	E(B('duck', 'strider', { size: 0.3, body: [1, 0.6, 0.6], head: 0.34, beak: 0.3, tail: 0.25, skin: 0x8a6a48, belly: 0xb8a080, accent: 0xe8a020, speed: 0.5, temper: 'docile', diet: 'pond dabbler' }), ['town', 'farm', 'mire', 'meadow'], [2, 5]),
	E(B('house cat', 'walker', { size: 0.3, body: [1, 0.5, 0.42], head: 0.42, ears: 'point', tail: 1.1, stripes: true, skin: 0xc8884a, belly: 0xe8d0b0, accent: 0x5a3a20, speed: 1.4, temper: 'curious', diet: 'mouser' }), ['town', 'farm']),
	E(B('black cat', 'walker', { size: 0.3, body: [1, 0.5, 0.42], head: 0.42, ears: 'point', tail: 1.1, skin: 0x202024, belly: 0x303034, accent: 0xd8c020, speed: 1.4, temper: 'skittish', diet: 'mouser' }), ['town']),
	E(B('dog', 'walker', { size: 0.5, body: [1, 0.5, 0.42], head: 0.4, snout: 0.25, ears: 'flop', tail: 0.6, skin: 0x8a5a30, belly: 0xd8b888, accent: 0x3a2410, speed: 1.6, temper: 'curious', diet: 'scrap eater' }), ['town', 'farm'], [1, 2]),
	E(B('hound', 'walker', { size: 0.6, body: [1.1, 0.45, 0.36], head: 0.36, snout: 0.35, ears: 'flop', legLen: 1.3, tail: 0.7, spots: true, skin: 0xe8e0d0, belly: 0xf0e8e0, accent: 0x6a4020, speed: 2, temper: 'curious', diet: 'scrap eater' }), ['town', 'farm']),
	E(B('pigeon', 'flyer', { size: 0.28, body: [0.9, 0.6, 0.55], head: 0.34, beak: 0.14, tail: 0.3, skin: 0x8890a0, belly: 0xa8b0b8, accent: 0x608070, speed: 1, temper: 'docile', diet: 'crumb pecker' }), ['town'], [3, 6]),
	E(B('pig', 'walker', { size: 0.6, body: [1.1, 0.65, 0.6], head: 0.42, snout: 0.15, ears: 'flop', tail: 0.2, skin: 0xe8a8a0, belly: 0xf0b8b0, accent: 0xc87878, speed: 0.6, temper: 'docile', diet: 'rooter' }), ['farm', 'town'], [1, 3]),
	E(B('goat', 'walker', { size: 0.55, body: [1, 0.5, 0.4], head: 0.34, snout: 0.15, horns: 2, ears: 'point', legLen: 1.2, tail: 0.15, skin: 0xe0d8c8, belly: 0xf0e8d8, accent: 0x5a5048, speed: 1.2, temper: 'curious', diet: 'eats anything' }), ['farm', 'town', 'highland'], [2, 4]),
	E(B('sheep', 'walker', { size: 0.6, body: [1, 0.7, 0.62], head: 0.3, snout: 0.12, ears: 'flop', skin: 0xf0ece0, belly: 0xe8e0d0, accent: 0x282420, speed: 0.6, temper: 'docile', diet: 'grazer' }), ['farm', 'moor', 'meadow', 'highland'], [3, 7]),
	E(B('cow', 'walker', { size: 1.1, body: [1.2, 0.65, 0.55], head: 0.36, snout: 0.15, horns: 2, ears: 'point', spots: true, tail: 0.6, skin: 0xf0ece4, belly: 0xf0e0d8, accent: 0x202020, speed: 0.5, temper: 'docile', diet: 'grazer' }), ['farm', 'meadow'], [2, 5]),
	E(B('horse', 'walker', { size: 1.3, body: [1.2, 0.5, 0.42], neck: 0.6, head: 0.3, longHead: true, mane: true, ears: 'point', legLen: 1.7, tail: 0.8, skin: 0x6a4020, belly: 0x7a5030, accent: 0x201410, speed: 2.4, temper: 'skittish', diet: 'grazer' }), ['farm', 'meadow', 'savanna', 'town'], [1, 4]),
	E(B('donkey', 'walker', { size: 1, body: [1.1, 0.5, 0.42], neck: 0.4, head: 0.32, longHead: true, ears: 'long', legLen: 1.3, tail: 0.6, skin: 0x8a8078, belly: 0xc8c0b8, accent: 0x302820, speed: 1, temper: 'docile', diet: 'grazer' }), ['farm', 'town', 'desert']),
	// — meadow and woodland —
	E(B('rabbit', 'walker', { size: 0.22, body: [0.9, 0.6, 0.55], head: 0.42, ears: 'long', tail: 0.15, skin: 0x9a7a58, belly: 0xe8dcc8, accent: 0xf0e8e0, speed: 1.8, diet: 'nibbler' }), ['meadow', 'moor', 'forest', 'savanna'], [2, 4]),
	E(B('fox', 'walker', { size: 0.42, body: [1, 0.45, 0.38], head: 0.36, snout: 0.3, ears: 'point', tail: 1, skin: 0xd06020, belly: 0xf0e0d0, accent: 0x281810, speed: 1.8, diet: 'mouser', hunts: true }), ['meadow', 'forest', 'moor', 'taiga']),
	E(B('deer', 'walker', { size: 1, body: [1, 0.48, 0.38], neck: 0.5, head: 0.3, snout: 0.15, ears: 'point', horns: 2, legLen: 1.7, tail: 0.15, spots: true, skin: 0xa86a38, belly: 0xe8d0b0, accent: 0xf0e8d8, speed: 2.2, diet: 'browser' }), ['meadow', 'forest', 'taiga'], [2, 4]),
	E(B('wild boar', 'walker', { size: 0.7, body: [1.1, 0.65, 0.55], head: 0.42, snout: 0.25, ears: 'point', horns: 2, crest: true, tail: 0.2, skin: 0x4a3828, belly: 0x5a4838, accent: 0xe8e0d0, speed: 1.4, temper: 'curious', diet: 'rooter' }), ['forest', 'jungle', 'meadow'], [1, 3]),
	E(B('wolf', 'walker', { size: 0.75, body: [1.1, 0.5, 0.4], head: 0.38, snout: 0.32, ears: 'point', legLen: 1.3, tail: 0.8, skin: 0x7a7a78, belly: 0xc8c8c0, accent: 0x303030, speed: 2.2, temper: 'curious', diet: 'hunter', hunts: true }), ['forest', 'taiga', 'highland', 'frost', 'moor'], [2, 4]),
	E(B('brown bear', 'walker', { size: 1.4, body: [1.1, 0.75, 0.7], head: 0.42, snout: 0.22, ears: 'round', tail: 0.1, skin: 0x5a3a20, belly: 0x6a4a30, accent: 0x281810, speed: 1.2, temper: 'curious', diet: 'eats anything', hunts: true }), ['forest', 'taiga', 'highland']),
	E(B('raccoon', 'walker', { size: 0.35, body: [1, 0.55, 0.5], head: 0.42, snout: 0.18, ears: 'round', tail: 0.8, stripes: true, skin: 0x7a7470, belly: 0xb8b0a8, accent: 0x202020, speed: 1.2, temper: 'curious', diet: 'scavenger' }), ['forest', 'town', 'mire']),
	E(B('squirrel', 'walker', { size: 0.18, body: [0.9, 0.55, 0.5], head: 0.45, ears: 'point', tail: 1.2, skin: 0xb85a28, belly: 0xf0e0c8, accent: 0x803818, speed: 2.2, diet: 'nut cacher' }), ['forest', 'taiga', 'town'], [1, 3]),
	E(B('badger', 'walker', { size: 0.42, body: [1.1, 0.5, 0.55], head: 0.36, snout: 0.25, ears: 'round', stripes: true, skin: 0x5a5a5a, belly: 0x202020, accent: 0xf0f0f0, speed: 0.9, temper: 'curious', diet: 'digger' }), ['forest', 'meadow', 'moor']),
	E(B('hedgehog', 'walker', { size: 0.16, body: [1, 0.6, 0.7], head: 0.36, snout: 0.25, crest: true, spots: true, skin: 0x6a5040, belly: 0xc8b090, accent: 0x3a2818, speed: 0.6, temper: 'docile', diet: 'insect eater' }), ['meadow', 'forest', 'town']),
	E(B('pheasant', 'strider', { size: 0.34, body: [1, 0.6, 0.5], head: 0.3, beak: 0.15, tail: 1.2, skin: 0xa85020, belly: 0x804020, accent: 0x208050, speed: 1.2, diet: 'seed pecker' }), ['meadow', 'moor', 'forest']),
	E(B('crow', 'flyer', { size: 0.32, body: [0.9, 0.55, 0.5], head: 0.34, beak: 0.2, tail: 0.4, skin: 0x181820, belly: 0x202028, accent: 0x303040, speed: 1.2, temper: 'curious', diet: 'scavenger' }), ['meadow', 'moor', 'town', 'ash', 'farm'], [2, 5]),
	E(B('owl', 'flyer', { size: 0.4, body: [0.8, 0.8, 0.65], head: 0.5, beak: 0.1, ears: 'point', skin: 0x8a6a48, belly: 0xd8c8a8, accent: 0xe8b020, speed: 0.9, temper: 'curious', diet: 'mouser' }), ['forest', 'taiga']),
	E(B('butterfly', 'flyer', { size: 0.14, body: [0.6, 0.3, 0.3], head: 0.25, antennae: true, skin: 0x302010, belly: 0x302010, accent: 0xf0a020, speed: 0.7, temper: 'docile', diet: 'nectar sipper' }), ['meadow', 'jungle', 'town'], [2, 5]),
	// — jungle —
	E(B('monkey', 'walker', { size: 0.45, body: [0.8, 0.6, 0.45], head: 0.45, snout: 0.1, ears: 'round', legLen: 1.2, tail: 1.2, skin: 0x6a4a30, belly: 0xc8a888, accent: 0xe8c0a0, speed: 1.8, temper: 'curious', diet: 'fruit eater' }), ['jungle'], [2, 5]),
	E(B('tiger', 'walker', { size: 1.2, body: [1.2, 0.55, 0.48], head: 0.42, snout: 0.18, ears: 'round', tail: 1, stripes: true, skin: 0xe07820, belly: 0xf8f0e0, accent: 0x181010, speed: 2.2, temper: 'curious', diet: 'hunter', hunts: true }), ['jungle', 'taiga']),
	E(B('parrot', 'flyer', { size: 0.3, body: [0.8, 0.6, 0.5], head: 0.4, beak: 0.2, tail: 0.8, skin: 0xd82020, belly: 0xe8c020, accent: 0x2060d8, speed: 1.1, temper: 'curious', diet: 'fruit eater' }), ['jungle'], [2, 4]),
	E(B('tree frog', 'walker', { size: 0.14, body: [0.8, 0.5, 0.7], head: 0.45, legLen: 0.7, skin: 0x30c040, belly: 0xe8f0a0, accent: 0xe02020, speed: 1.4, diet: 'insect eater' }), ['jungle', 'mire'], [1, 3]),
	E(B('capybara', 'walker', { size: 0.7, body: [1.1, 0.6, 0.55], head: 0.42, snout: 0.2, ears: 'round', skin: 0x8a6040, belly: 0xa07850, accent: 0x503020, speed: 0.7, temper: 'docile', diet: 'grazer' }), ['jungle', 'mire', 'river'], [2, 5]),
	E(B('python', 'serpent', { size: 1, body: [1.2, 0.3, 0.3], head: 0.3, spots: true, skin: 0x6a7a30, belly: 0xc8c080, accent: 0x3a2a10, speed: 0.6, temper: 'curious', diet: 'hunter', hunts: true }), ['jungle', 'mire']),
	E(B('toucan', 'flyer', { size: 0.32, body: [0.8, 0.6, 0.5], head: 0.38, beak: 0.5, tail: 0.5, skin: 0x181818, belly: 0xf0f0e0, accent: 0xf08010, speed: 1, temper: 'curious', diet: 'fruit eater' }), ['jungle']),
	// — savanna —
	E(B('lion', 'walker', { size: 1.3, body: [1.2, 0.55, 0.5], head: 0.45, snout: 0.18, ears: 'round', mane: true, tail: 1, skin: 0xc89850, belly: 0xe0c890, accent: 0x6a3a18, speed: 2.2, temper: 'curious', diet: 'hunter', hunts: true }), ['savanna'], [1, 3]),
	E(B('zebra', 'walker', { size: 1.2, body: [1.2, 0.5, 0.42], neck: 0.5, head: 0.3, longHead: true, mane: true, ears: 'point', legLen: 1.6, tail: 0.6, stripes: true, skin: 0xf0f0f0, belly: 0xf8f8f8, accent: 0x181818, speed: 2.4, diet: 'grazer' }), ['savanna'], [3, 6]),
	E(B('giraffe', 'walker', { size: 1.6, body: [1, 0.55, 0.45], neck: 2.2, head: 0.3, longHead: true, ears: 'point', horns: 2, legLen: 2.4, tail: 0.5, spots: true, skin: 0xe0b060, belly: 0xf0d8a0, accent: 0x8a4a18, speed: 1.4, temper: 'docile', diet: 'browser' }), ['savanna'], [1, 3]),
	E(B('elephant', 'walker', { size: 2.6, body: [1.2, 0.8, 0.7], head: 0.5, ears: 'flop', trunk: 0.9, horns: 2, legLen: 1.4, tail: 0.4, skin: 0x8a8888, belly: 0x9a9898, accent: 0xf0e8d8, speed: 0.8, temper: 'docile', diet: 'browser' }), ['savanna', 'jungle'], [2, 4]),
	E(B('gazelle', 'walker', { size: 0.75, body: [1, 0.45, 0.36], neck: 0.4, head: 0.28, snout: 0.15, horns: 2, ears: 'point', legLen: 1.8, tail: 0.15, skin: 0xc89050, belly: 0xf8f0e0, accent: 0x3a2010, speed: 2.8, diet: 'grazer' }), ['savanna', 'desert'], [3, 6]),
	E(B('ostrich', 'strider', { size: 1.2, body: [0.9, 0.7, 0.6], neck: 1.2, head: 0.24, beak: 0.15, legLen: 1.5, tail: 0.4, skin: 0x202020, belly: 0xf0f0f0, accent: 0xe8b0a0, speed: 2.6, diet: 'seed pecker' }), ['savanna', 'desert'], [1, 3]),
	E(B('rhinoceros', 'walker', { size: 1.8, body: [1.2, 0.7, 0.62], head: 0.45, snout: 0.25, horns: 1, ears: 'point', tail: 0.3, skin: 0x7a7470, belly: 0x8a8480, accent: 0xd8d0c0, speed: 1.2, temper: 'curious', diet: 'grazer' }), ['savanna']),
	E(B('vulture', 'flyer', { size: 0.6, body: [0.9, 0.6, 0.55], neck: 0.3, head: 0.3, beak: 0.2, skin: 0x3a3028, belly: 0x5a4a40, accent: 0xe8b0a0, speed: 0.8, temper: 'curious', diet: 'scavenger' }), ['savanna', 'desert', 'ash'], [1, 3]),
	// — north and heights —
	E(B('moose', 'walker', { size: 1.7, body: [1.1, 0.65, 0.5], neck: 0.4, head: 0.36, longHead: true, horns: 2, crest: true, legLen: 1.8, ears: 'point', skin: 0x4a3020, belly: 0x5a4030, accent: 0xc8b890, speed: 1.4, diet: 'browser' }), ['taiga', 'mire']),
	E(B('reindeer', 'walker', { size: 1.1, body: [1.1, 0.55, 0.45], neck: 0.4, head: 0.3, snout: 0.15, horns: 4, legLen: 1.5, ears: 'point', tail: 0.15, skin: 0x8a7a68, belly: 0xe8e0d8, accent: 0xc8b890, speed: 1.8, temper: 'docile', diet: 'grazer' }), ['frost', 'taiga'], [3, 6]),
	E(B('lynx', 'walker', { size: 0.6, body: [1, 0.5, 0.42], head: 0.42, ears: 'point', legLen: 1.3, tail: 0.2, spots: true, skin: 0xb8a088, belly: 0xe8e0d0, accent: 0x3a2a20, speed: 2, diet: 'hunter', hunts: true }), ['taiga', 'highland']),
	E(B('mountain goat', 'walker', { size: 0.8, body: [1, 0.6, 0.48], head: 0.34, snout: 0.15, horns: 2, crest: true, ears: 'point', legLen: 1.1, skin: 0xf0ece8, belly: 0xe0dcd8, accent: 0x282828, speed: 1.4, diet: 'grazer' }), ['highland', 'frost'], [2, 4]),
	E(B('yak', 'walker', { size: 1.4, body: [1.2, 0.75, 0.62], head: 0.38, horns: 2, humps: 1, mane: true, ears: 'point', tail: 0.5, skin: 0x2a2018, belly: 0x3a3028, accent: 0xe8e0d0, speed: 0.8, temper: 'docile', diet: 'grazer' }), ['highland'], [2, 5]),
	E(B('eagle', 'flyer', { size: 0.7, body: [0.9, 0.55, 0.5], head: 0.34, beak: 0.2, tail: 0.5, skin: 0x5a3a20, belly: 0x6a4a30, accent: 0xf0f0e8, speed: 1.3, temper: 'curious', diet: 'hunter' }), ['highland', 'taiga', 'frost', 'desert']),
	E(B('marmot', 'walker', { size: 0.28, body: [0.9, 0.65, 0.6], head: 0.42, ears: 'round', tail: 0.4, skin: 0x8a6a48, belly: 0xb89a78, accent: 0x3a2818, speed: 1.2, diet: 'grazer' }), ['highland'], [2, 4]),
	E(B('polar bear', 'walker', { size: 1.6, body: [1.2, 0.7, 0.62], neck: 0.25, head: 0.38, snout: 0.25, ears: 'round', tail: 0.1, skin: 0xf0f0e8, belly: 0xe8e8e0, accent: 0x181818, speed: 1.3, temper: 'curious', diet: 'hunter', hunts: true }), ['frost']),
	E(B('arctic fox', 'walker', { size: 0.38, body: [1, 0.5, 0.42], head: 0.38, snout: 0.25, ears: 'point', tail: 1, skin: 0xf8f8f8, belly: 0xf0f0f0, accent: 0x282828, speed: 1.8, diet: 'mouser' }), ['frost']),
	E(B('penguin', 'strider', { size: 0.42, body: [0.7, 1, 0.7], head: 0.36, beak: 0.2, legLen: 0.4, skin: 0x181820, belly: 0xf8f8f8, accent: 0xf0a020, speed: 0.5, temper: 'curious', diet: 'fish eater' }), ['frost'], [3, 8]),
	E(B('seal', 'serpent', { size: 1, body: [1, 0.4, 0.45], head: 0.4, snout: 0.12, skin: 0x7a7a80, belly: 0xa8a8b0, accent: 0x303038, speed: 0.4, temper: 'curious', diet: 'fish eater' }), ['frost', 'sea'], [1, 3]),
	E(B('snowy owl', 'flyer', { size: 0.42, body: [0.8, 0.8, 0.65], head: 0.5, beak: 0.1, spots: true, skin: 0xf8f8f8, belly: 0xf0f0f0, accent: 0x303030, speed: 0.9, temper: 'curious', diet: 'mouser' }), ['frost']),
	E(B('mammoth', 'walker', { size: 2.8, body: [1.2, 0.85, 0.75], head: 0.55, ears: 'round', trunk: 1, horns: 2, humps: 1, mane: true, legLen: 1.3, tail: 0.3, skin: 0x5a3a20, belly: 0x6a4a30, accent: 0xf0e8d0, speed: 0.7, temper: 'docile', diet: 'grazer' }), ['frost', 'taiga'], [1, 3]),
	E(B('grouse', 'strider', { size: 0.3, body: [0.9, 0.65, 0.6], head: 0.32, beak: 0.12, tail: 0.3, spots: true, skin: 0x6a4a30, belly: 0x8a6a48, accent: 0xd83020, speed: 1, diet: 'seed pecker' }), ['moor', 'taiga', 'highland'], [2, 4]),
	E(B('raven', 'flyer', { size: 0.38, body: [0.9, 0.55, 0.5], head: 0.34, beak: 0.25, tail: 0.5, skin: 0x101018, belly: 0x181820, accent: 0x283048, speed: 1.2, temper: 'curious', diet: 'scavenger' }), ['moor', 'frost', 'ash', 'highland']),
	E(B('pony', 'walker', { size: 0.95, body: [1.1, 0.6, 0.5], neck: 0.4, head: 0.32, longHead: true, mane: true, ears: 'point', legLen: 1.2, tail: 0.8, skin: 0xe8e0d0, belly: 0xf0e8e0, accent: 0x6a5040, speed: 1.6, temper: 'docile', diet: 'grazer' }), ['moor', 'highland'], [2, 4]),
	// — mire, desert, ash —
	E(B('crocodile', 'walker', { size: 1.4, body: [1.5, 0.3, 0.45], head: 0.3, snout: 0.6, legLen: 0.4, tail: 1.4, crest: true, skin: 0x4a5a30, belly: 0xb8b080, accent: 0x2a3418, speed: 0.6, temper: 'curious', diet: 'hunter', hunts: true }), ['mire', 'jungle', 'river']),
	E(B('heron', 'strider', { size: 0.8, body: [0.8, 0.5, 0.45], neck: 1, head: 0.22, beak: 0.45, legLen: 1.8, tail: 0.3, skin: 0x9aa0a8, belly: 0xe0e0e0, accent: 0x202028, speed: 0.7, temper: 'skittish', diet: 'fish eater' }), ['mire', 'river', 'lake']),
	E(B('beaver', 'walker', { size: 0.42, body: [1, 0.6, 0.6], head: 0.4, snout: 0.12, ears: 'round', tail: 0.6, skin: 0x5a3818, belly: 0x7a5028, accent: 0x2a1808, speed: 0.8, temper: 'docile', diet: 'bark chewer' }), ['mire', 'forest', 'river']),
	E(B('toad', 'walker', { size: 0.18, body: [0.8, 0.45, 0.75], head: 0.45, legLen: 0.6, spots: true, skin: 0x6a6a38, belly: 0xc8c090, accent: 0x3a3a18, speed: 0.8, temper: 'docile', diet: 'insect eater' }), ['mire', 'fungal', 'meadow'], [1, 3]),
	E(B('camel', 'walker', { size: 1.6, body: [1.1, 0.6, 0.48], neck: 0.9, head: 0.3, longHead: true, humps: 2, ears: 'round', legLen: 1.9, tail: 0.4, skin: 0xc8a068, belly: 0xd8b880, accent: 0x6a4a28, speed: 1.4, temper: 'docile', diet: 'browser' }), ['desert'], [1, 4]),
	E(B('scorpion', 'crawler', { size: 0.35, legs: 8, body: [1, 0.35, 0.6], head: 0.3, claws: true, tail: 1.1, skin: 0x3a2818, belly: 0x5a3a20, accent: 0xe8a020, speed: 1, temper: 'curious', diet: 'hunter' }), ['desert', 'ash']),
	E(B('lizard', 'walker', { size: 0.3, body: [1.2, 0.3, 0.4], head: 0.32, snout: 0.2, legLen: 0.45, tail: 1.2, crest: true, skin: 0xa89058, belly: 0xd8c898, accent: 0xd86020, speed: 1.8, diet: 'insect eater' }), ['desert', 'ash', 'savanna', 'jungle']),
	E(B('fennec fox', 'walker', { size: 0.28, body: [1, 0.5, 0.42], head: 0.42, snout: 0.2, ears: 'long', tail: 0.9, skin: 0xe8c890, belly: 0xf8f0e0, accent: 0x3a2818, speed: 1.9, diet: 'insect eater' }), ['desert']),
	E(B('jackal', 'walker', { size: 0.55, body: [1, 0.45, 0.36], head: 0.34, snout: 0.32, ears: 'point', legLen: 1.3, tail: 0.6, skin: 0xb88850, belly: 0xe0c8a0, accent: 0x282018, speed: 2, temper: 'curious', diet: 'scavenger', hunts: true }), ['desert', 'savanna', 'ash'], [1, 3]),
	E(B('rattlesnake', 'serpent', { size: 0.6, body: [1, 0.25, 0.25], head: 0.26, spots: true, skin: 0xb89868, belly: 0xe0d0a8, accent: 0x5a3818, speed: 0.6, temper: 'curious', diet: 'hunter' }), ['desert', 'savanna']),
	// — under the ground —
	E(B('bat', 'flyer', { size: 0.28, body: [0.6, 0.5, 0.45], head: 0.4, ears: 'point', skin: 0x2a2028, belly: 0x3a3038, accent: 0x181018, speed: 1.6, diet: 'insect eater' }), ['deep', 'forest', 'mire'], [3, 7]),
	E(B('cave spider', 'crawler', { size: 0.45, legs: 8, body: [0.8, 0.5, 0.7], head: 0.35, eyes: 4, legLen: 1.6, skin: 0x2a2420, belly: 0x3a3028, accent: 0xa02018, speed: 1.4, temper: 'curious', diet: 'hunter', hunts: true }), ['deep', 'fungal']),
	E(B('mole', 'walker', { size: 0.2, body: [1, 0.55, 0.6], head: 0.36, snout: 0.25, legLen: 0.4, skin: 0x282428, belly: 0x383038, accent: 0xe8a0a0, speed: 0.6, temper: 'docile', diet: 'digger' }), ['deep', 'meadow']),
	E(B('giant snail', 'crawler', { size: 0.5, legs: 0, body: [1.2, 0.3, 0.45], head: 0.25, shell: true, antennae: true, skin: 0x9a8a70, belly: 0xb8a888, accent: 0xa05830, speed: 0.15, temper: 'docile', diet: 'leaf eater' }), ['fungal', 'mire', 'deep', 'jungle']),
	E(B('beetle', 'crawler', { size: 0.3, body: [1, 0.4, 0.7], head: 0.3, horns: 1, shell: true, antennae: true, skin: 0x202838, belly: 0x181820, accent: 0x40a080, speed: 0.6, temper: 'docile', diet: 'dung roller' }), ['fungal', 'jungle', 'savanna', 'desert']),
	// — water —
	E(B('minnow', 'swimmer', { size: 0.17, body: [1, 0.35, 0.25], head: 0.3, tail: 0.5, swim: 'fish', skin: 0x8a9aa0, belly: 0xd8e0e0, accent: 0x506870, speed: 1.6, diet: 'grazer' }), ['river', 'lake'], [5, 9]),
	E(B('trout', 'swimmer', { size: 0.4, body: [1, 0.35, 0.28], head: 0.3, tail: 0.6, swim: 'fish', spots: true, skin: 0x7a8a60, belly: 0xe8c8b0, accent: 0xd06060, speed: 1.2, diet: 'insect eater' }), ['river', 'lake'], [1, 3]),
	E(B('carp', 'swimmer', { size: 0.55, body: [1, 0.45, 0.32], head: 0.32, tail: 0.6, swim: 'fish', skin: 0xa08848, belly: 0xd8c088, accent: 0x6a5020, speed: 0.6, temper: 'docile', diet: 'bottom feeder' }), ['lake', 'river', 'mire'], [1, 3]),
	E(B('koi', 'swimmer', { size: 0.45, body: [1, 0.42, 0.3], head: 0.32, tail: 0.7, swim: 'fish', spots: true, skin: 0xf0f0e8, belly: 0xf8f8f0, accent: 0xe85010, speed: 0.6, temper: 'curious', diet: 'bottom feeder' }), ['lake'], [2, 4]),
	E(B('pike', 'swimmer', { size: 0.8, body: [1.4, 0.3, 0.25], head: 0.3, snout: 0.25, tail: 0.6, swim: 'fish', stripes: true, skin: 0x5a7040, belly: 0xd8d8a8, accent: 0x303818, speed: 1.4, temper: 'curious', diet: 'hunter' }), ['river', 'lake']),
	E(B('catfish', 'swimmer', { size: 0.7, body: [1.2, 0.35, 0.38], head: 0.4, antennae: true, tail: 0.6, swim: 'bottom', skin: 0x4a4038, belly: 0x9a9080, accent: 0x282018, speed: 0.4, temper: 'docile', diet: 'bottom feeder' }), ['river', 'lake', 'mire']),
	E(B('eel', 'serpent', { size: 0.6, body: [1, 0.2, 0.2], head: 0.22, swim: 'bottom', skin: 0x3a4030, belly: 0x8a8a60, accent: 0x202418, speed: 0.8, temper: 'skittish', diet: 'hunter' }), ['river', 'lake', 'sea']),
	E(B('river prawn', 'crawler', { size: 0.14, legs: 6, body: [1.2, 0.3, 0.3], head: 0.25, antennae: true, claws: true, tail: 0.5, swim: 'bottom', skin: 0xb8a088, belly: 0xd8c0a8, accent: 0xe88060, speed: 0.5, temper: 'skittish', diet: 'scavenger' }), ['river', 'lake', 'sea'], [2, 5]),
	E(B('crab', 'crawler', { size: 0.3, legs: 8, body: [0.7, 0.35, 1], head: 0.2, claws: true, shell: true, swim: 'bottom', skin: 0xc04020, belly: 0xe8a080, accent: 0xe06030, speed: 0.6, temper: 'curious', diet: 'scavenger' }), ['sea', 'river'], [1, 3]),
	E(B('pond turtle', 'swimmer', { size: 0.45, legs: 4, body: [1, 0.35, 0.8], head: 0.3, shell: true, tail: 0.2, swim: 'turtle', skin: 0x5a6a38, belly: 0xc8b878, accent: 0x3a4a20, speed: 0.4, temper: 'docile', diet: 'grazer' }), ['lake', 'mire', 'river']),
	E(B('sea turtle', 'swimmer', { size: 1.2, legs: 4, body: [1, 0.35, 0.85], head: 0.3, shell: true, tail: 0.2, swim: 'turtle', skin: 0x6a7a58, belly: 0xd8d0a0, accent: 0x5a4020, speed: 0.6, temper: 'docile', diet: 'jelly eater' }), ['sea']),
	E(B('jellyfish', 'floater', { size: 0.45, body: [0.8, 0.5, 0.8], head: 0, eyes: 0, tentacles: 8, glow: true, swim: 'jelly', skin: 0xc8a0f0, belly: 0xe8d0f8, accent: 0xf0c8f8, speed: 0.2, temper: 'docile', diet: 'drifter' }), ['sea', 'lake'], [2, 5]),
	E(B('dolphin', 'swimmer', { size: 1.6, body: [1.3, 0.38, 0.38], head: 0.3, snout: 0.3, tail: 0.7, swim: 'whale', skin: 0x6a7a90, belly: 0xd8dce0, accent: 0x506070, speed: 2.4, temper: 'curious', diet: 'fish eater' }), ['sea'], [2, 4]),
	E(B('shark', 'swimmer', { size: 2, body: [1.4, 0.4, 0.4], head: 0.32, snout: 0.25, tail: 0.8, swim: 'fish', skin: 0x6a7480, belly: 0xe8e8e8, accent: 0x404850, speed: 1.6, temper: 'curious', diet: 'hunter', hunts: true }), ['sea']),
	E(B('manta ray', 'swimmer', { size: 2, body: [0.8, 0.15, 1.8], head: 0.2, tail: 0.8, swim: 'fish', skin: 0x283040, belly: 0xe8e8e8, accent: 0x101820, speed: 0.8, temper: 'docile', diet: 'filter feeder' }), ['sea']),
	E(B('octopus', 'floater', { size: 0.6, body: [0.7, 0.8, 0.7], head: 0, eyes: 2, tentacles: 8, swim: 'bottom', skin: 0xb05040, belly: 0xd07060, accent: 0xe8a090, speed: 0.4, temper: 'curious', diet: 'hunter' }), ['sea']),
	E(B('whale', 'swimmer', { size: 7, body: [1.5, 0.45, 0.5], head: 0.4, tail: 0.6, swim: 'whale', skin: 0x3a4250, belly: 0xb8c0c8, accent: 0x283040, speed: 0.9, temper: 'docile', diet: 'filter feeder' }), ['sea']),
	// — from story —
	E(B('unicorn', 'walker', { size: 1.3, body: [1.2, 0.5, 0.42], neck: 0.6, head: 0.3, longHead: true, mane: true, horns: 1, ears: 'point', legLen: 1.7, tail: 0.9, glow: false, skin: 0xf8f8ff, belly: 0xf0f0ff, accent: 0xe8c0f0, speed: 2.6, temper: 'skittish', diet: 'moon-clover grazer', fabled: true }), ['meadow', 'forest', 'crystal']),
	E(B('pegasus', 'walker', { size: 1.3, body: [1.2, 0.5, 0.42], neck: 0.6, head: 0.3, longHead: true, mane: true, wings: true, ears: 'point', legLen: 1.7, tail: 0.9, skin: 0xf0f0f8, belly: 0xffffff, accent: 0xb8d0f0, speed: 2.4, temper: 'skittish', diet: 'cloud grazer', fabled: true }), ['meadow', 'highland']),
	E(B('griffin', 'walker', { size: 1.5, body: [1.2, 0.6, 0.5], head: 0.4, beak: 0.3, ears: 'point', wings: true, tail: 1, skin: 0xc89850, belly: 0xf0e8d8, accent: 0x8a5a28, speed: 2, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['highland', 'savanna', 'desert']),
	E(B('phoenix', 'flyer', { size: 0.9, body: [0.9, 0.6, 0.5], head: 0.36, beak: 0.2, crest: true, tail: 1.4, glow: true, skin: 0xf06010, belly: 0xf8c020, accent: 0xff3010, speed: 1.4, temper: 'curious', diet: 'eats embers', fabled: true }), ['ash', 'desert']),
	E(B('wyvern', 'strider', { size: 1.8, body: [1.3, 0.55, 0.5], neck: 0.6, head: 0.4, snout: 0.35, horns: 2, wings: true, crest: true, tail: 1.6, skin: 0x5a7030, belly: 0xc8c080, accent: 0x802018, speed: 1.8, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['highland', 'ash', 'moor']),
	E(B('frost drake', 'walker', { size: 2, body: [1.4, 0.55, 0.5], neck: 0.7, head: 0.42, snout: 0.35, horns: 4, wings: true, crest: true, tail: 1.6, skin: 0xa8d0f0, belly: 0xe8f4ff, accent: 0x4080c0, speed: 1.6, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['frost']),
	E(B('kirin', 'walker', { size: 1.3, body: [1.1, 0.5, 0.42], neck: 0.6, head: 0.32, longHead: true, mane: true, horns: 2, legLen: 1.6, tail: 0.9, glow: true, skin: 0xe8c040, belly: 0xf8e8a0, accent: 0x40a8a0, speed: 2.2, temper: 'docile', diet: 'treads no grass', fabled: true }), ['jungle', 'forest', 'meadow']),
	E(B('basilisk', 'serpent', { size: 1.4, body: [1.3, 0.35, 0.35], head: 0.4, crest: true, eyes: 2, skin: 0x4a6a28, belly: 0xc8c050, accent: 0xe8d020, speed: 0.7, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['desert', 'mire', 'deep']),
	E(B('cockatrice', 'strider', { size: 0.6, body: [0.9, 0.6, 0.5], head: 0.36, beak: 0.25, crest: true, tail: 1.2, wings: true, skin: 0x8a8030, belly: 0xc8b060, accent: 0xd82020, speed: 1.4, temper: 'curious', diet: 'hunter', fabled: true }), ['mire', 'farm']),
	E(B('manticore', 'walker', { size: 1.4, body: [1.2, 0.55, 0.5], head: 0.45, ears: 'round', mane: true, wings: true, tail: 1.4, crest: true, skin: 0xb85030, belly: 0xd8a070, accent: 0x401810, speed: 2, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['desert', 'ash']),
	E(B('jackalope', 'walker', { size: 0.25, body: [0.9, 0.6, 0.55], head: 0.42, ears: 'long', horns: 2, tail: 0.15, skin: 0x9a7a58, belly: 0xe8dcc8, accent: 0xd8c8a8, speed: 2, diet: 'nibbler', fabled: true }), ['meadow', 'desert', 'savanna']),
	E(B('owlbear', 'walker', { size: 1.5, body: [1.1, 0.8, 0.7], head: 0.5, beak: 0.2, ears: 'point', tail: 0.1, skin: 0x6a4a30, belly: 0xc8a878, accent: 0xe8c040, speed: 1.3, temper: 'curious', diet: 'hunter', hunts: true, fabled: true }), ['forest', 'taiga']),
	E(B('will-o-wisp', 'floater', { size: 0.25, body: [0.6, 0.6, 0.6], head: 0, eyes: 0, tentacles: 0, glow: true, skin: 0x80f0e0, belly: 0xc0fff8, accent: 0x40c0b0, speed: 0.6, temper: 'curious', diet: 'feeds on wonder', fabled: true }), ['mire', 'fungal', 'moor', 'forest'], [1, 4]),
	E(B('crystal stag', 'walker', { size: 1.2, body: [1, 0.48, 0.38], neck: 0.5, head: 0.3, snout: 0.15, horns: 4, legLen: 1.7, glow: true, skin: 0x9ab8f0, belly: 0xd0e0ff, accent: 0xe0b0ff, speed: 2.2, diet: 'drinks light', fabled: true }), ['crystal'], [1, 3]),
	E(B('myconid', 'strider', { size: 0.8, body: [0.6, 0.9, 0.6], head: 0.6, eyes: 2, crest: false, spots: true, skin: 0xc8b8a0, belly: 0xe0d8c8, accent: 0xc04080, speed: 0.4, temper: 'docile', diet: 'rot eater', fabled: true }), ['fungal'], [2, 4]),
	E(B('thunderbird', 'flyer', { size: 1.6, body: [1, 0.6, 0.55], head: 0.36, beak: 0.25, crest: true, tail: 0.8, glow: true, skin: 0x2840a0, belly: 0xe8e8ff, accent: 0xf0e040, speed: 1.6, temper: 'curious', diet: 'eats storms', fabled: true }), ['highland', 'savanna']),
	E(B('kelpie', 'swimmer', { size: 1.3, legs: 4, body: [1.2, 0.5, 0.42], neck: 0.6, head: 0.3, longHead: true, mane: true, tail: 0.9, swim: 'turtle', skin: 0x305850, belly: 0x507870, accent: 0x80c0a0, speed: 1, temper: 'curious', diet: 'drowns the unwary', fabled: true }), ['lake', 'river', 'mire']),
	E(B('sea serpent', 'serpent', { size: 3.5, body: [1.4, 0.4, 0.4], head: 0.45, crest: true, horns: 2, swim: 'whale', skin: 0x205060, belly: 0x80b0a0, accent: 0xe0c040, speed: 1, temper: 'curious', diet: 'swallows ships', fabled: true }), ['sea']),
	E(B('kraken', 'floater', { size: 4, body: [0.9, 1, 0.9], head: 0, eyes: 2, tentacles: 10, swim: 'whale', skin: 0x803040, belly: 0xa05060, accent: 0xe0a0a0, speed: 0.4, temper: 'curious', diet: 'swallows ships', fabled: true }), ['sea']),
	E(B('fairy dragon', 'flyer', { size: 0.3, body: [0.8, 0.45, 0.4], head: 0.36, snout: 0.15, horns: 2, tail: 1, glow: true, skin: 0x80d0a0, belly: 0xe0f8e8, accent: 0xf080e0, speed: 1.6, temper: 'curious', diet: 'nectar sipper', fabled: true }), ['meadow', 'jungle', 'crystal', 'fungal']),
	// painted in the last cell of the animal sheets
	E(B('hare', 'walker', { size: 0.28, body: [1, 0.6, 0.5], head: 0.4, ears: 'long', tail: 0.12, legLen: 1.2, skin: 0x8a6a48, belly: 0xd8c8b0, accent: 0x281c14, speed: 2.4, temper: 'skittish', diet: 'nibbler' }), ['meadow', 'moor', 'highland', 'savanna', 'farm'], [1, 3]),
];

/** how much of the wild is the world's own, unearthly kinds, and how much is from story, by genre */
export function shares(genre: string | undefined): { alien: number; fabled: number } {
	if (genre === 'cosmic') return { alien: 0.6, fabled: 0.1 };
	if (genre === 'biopunk') return { alien: 0.45, fabled: 0.05 };
	if (genre === 'fantasy' || genre === 'mythic') return { alien: 0.2, fabled: 0.16 };
	if (genre === 'twilight') return { alien: 0.25, fabled: 0.12 };
	return { alien: 0.2, fabled: 0.05 };
}

/** the bestiary's animals that live somewhere */
export function dwellers(where: Haunt, fabled: boolean | null = null): Entry[] {
	return BESTIARY.filter((e) => e.where.includes(where) && (fabled === null || !!e.c.fabled === fabled));
}

/** picks the kind of animal for a herd: the world's own, a real one, or a fabled one, for this country */
export function herdOf(rng: RNG, own: Creature[], where: Haunt, genre?: string): { c: Creature; group: [number, number] } | null {
	const sh = shares(genre);
	const real = dwellers(where, false);
	const tales = dwellers(where, true);
	const r = rng.next();
	if (own.length && (r < sh.alien || (!real.length && !tales.length))) {
		const c = rng.pick(own);
		return { c, group: c.size > 1.3 ? [1, 1] : [1, 4] };
	}
	if (tales.length && (r < sh.alien + sh.fabled || !real.length)) {
		const e = rng.pick(tales);
		return { c: e.c, group: e.group };
	}
	if (!real.length) return null;
	const e = rng.pick(real);
	return { c: e.c, group: e.group };
}

/** a stable pick for a place, for callers without their own generator */
export const herdAt = (seed: number, own: Creature[], where: Haunt, genre?: string) => herdOf(new RNG(hash(seed, 'herdOf', where)), own, where, genre);
