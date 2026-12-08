// No two monsters of a kind need look or fight alike: each world colours its species, and individuals mutate.
import { RNG, hash } from './rng';

export interface Strain {
	prefix: string;
	hp: number;
	dmg: number;
	speed: number;
	size: number;
	xp: number;
	/** hue rotation of the sprite, radians */
	hue: number;
	/** which of this world's body shapes it has; -1 for the common one */
	form: number;
}

const AFFIXES: [string, number, number, number, number, number][] = [
	// name, hp, damage, speed, size, xp
	['Hulking', 1.5, 1.1, 0.8, 1.3, 1.4],
	['Swift', 0.85, 1, 1.4, 0.9, 1.2],
	['Savage', 1, 1.35, 1.05, 1.05, 1.3],
	['Armoured', 1.4, 1, 0.9, 1.08, 1.3],
	['Frenzied', 0.8, 1.2, 1.3, 1, 1.25],
	['Ancient', 1.3, 1.15, 0.9, 1.18, 1.5],
	['Runt', 0.6, 0.8, 1.15, 0.7, 0.7],
	['Pale', 1, 1, 1, 0.95, 1],
	['Gaunt', 0.8, 1.05, 1.15, 0.92, 1],
];

export function strainOf(worldSeed: number, type: string, key: string, day: number): Strain {
	const world = new RNG(hash(worldSeed, 'strain', type));
	const rng = new RNG(hash(worldSeed, type, key, day));
	// the world's own colouring, plus a little difference between individuals
	const hue = world.range(-2.4, 2.4) + rng.range(-0.25, 0.25);
	const a = rng.chance(0.38) ? rng.pick(AFFIXES) : null;
	// each world breeds a handful of shapes per species; the mutated always have one
	const shape = rng.int(0, 4);
	const form = a || rng.chance(0.7) ? (hash(worldSeed, 'form', type) % 1000) * 5 + shape : -1;
	const jitter = rng.range(0.9, 1.1);
	return a ? { prefix: a[0], hp: a[1] * jitter, dmg: a[2], speed: a[3], size: a[4] * jitter, xp: a[5], hue: a[0] === 'Pale' ? hue + 3.1 : hue, form } : { prefix: '', hp: jitter, dmg: 1, speed: rng.range(0.92, 1.08), size: jitter, xp: 1, hue, form };
}
