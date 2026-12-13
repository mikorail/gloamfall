// The skies: many palettes crossed with many living things overhead. Which one hangs over a place
// changes with the country and the day.
import { hash } from './rng';

/** everything that can move across a sky; the index is its slot in the shader */
export const FX = ['aurora', 'nebula', 'meteors', 'planet', 'birds', 'leviathans', 'vortex', 'blackhole', 'comet', 'rainbow', 'cirrus', 'lanterns', 'isles', 'twinsun', 'lightning', 'river', 'craft', 'constellations'] as const;
export type Fx = (typeof FX)[number];

type Pair = [zenith: number, horizon: number];

export interface Palette {
	name: string;
	day: Pair;
	dusk: Pair;
	night: Pair;
	/** the two colours things overhead glow in */
	a: number;
	b: number;
}

const p = (name: string, day: Pair, dusk: Pair, night: Pair, a: number, b: number): Palette => ({ name, day, dusk, night, a, b });

export const PALETTES_SKY: Palette[] = [
	p('Azure', [0x2f6fd0, 0x9cc8ee], [0x3a3f8a, 0xf09a62], [0x02040e, 0x0a1430], 0x40ffb0, 0x6080ff),
	p('Rose Morning', [0x6a78c8, 0xf0c0c8], [0x5a2a70, 0xff8a70], [0x0c0620, 0x2a1440], 0xff70c0, 0x70c0ff),
	p('Emerald', [0x1c7a78, 0xa8e8c8], [0x14484e, 0xd8b860], [0x01100e, 0x062a26], 0x50ff90, 0x20d0d0),
	p('Saffron', [0xc87828, 0xf8d890], [0x7a2a20, 0xff9030], [0x140802, 0x3a1a08], 0xffd050, 0xff5030),
	p('Violet Deep', [0x4a2a9a, 0xb090e8], [0x2a0e5a, 0xe060a0], [0x08021a, 0x1c0a3c], 0xc060ff, 0x40e0ff),
	p('Iron', [0x55606c, 0xaab4bc], [0x3a3440, 0xb87860], [0x06080a, 0x141a20], 0x90b0d0, 0xd0a080),
	p('Blood', [0x6a1418, 0xd86048], [0x3a0410, 0xff4020], [0x0e0004, 0x2c060a], 0xff3020, 0xff9040),
	p('Glacier', [0x3888c8, 0xdcf4ff], [0x405898, 0xf8c0b8], [0x020a1a, 0x123050], 0x80ffe0, 0xa0b0ff),
	p('Toxic', [0x4a6a14, 0xc8e060], [0x38400a, 0xe8a020], [0x060c00, 0x182804], 0xa0ff20, 0xffe020),
	p('Dust', [0xa07850, 0xe8cca0], [0x6a3830, 0xe87838], [0x100a08, 0x2a1c14], 0xffb060, 0xc08060),
	p('Coral', [0x2a98b0, 0xffc8a8], [0x40307a, 0xff7068], [0x040c1c, 0x201838], 0xff8060, 0x40e8d0),
	p('Pearl', [0x8aa0d8, 0xf0ecf8], [0x6a5898, 0xf8b8a0], [0x0a0c1c, 0x202844], 0xe0d0ff, 0xc0f0e0),
	p('Ink', [0x102048, 0x5870a8], [0x140a30, 0x983868], [0x000006, 0x060a1c], 0x4060ff, 0xff40a0),
	p('Gold', [0x3878c0, 0xffe8a0], [0x503878, 0xffa838], [0x060814, 0x241c28], 0xffe080, 0xff8040),
	p('Neon', [0x181858, 0xa050d0], [0x200848, 0xff3090], [0x04021a, 0x28084a], 0x00f0ff, 0xff20c0),
	p('Ash', [0x6a5850, 0xc89a78], [0x3a2420, 0xc85828], [0x0a0604, 0x201410], 0xff6820, 0x807070),
	p('Jade Storm', [0x2a5058, 0x88b8a0], [0x1c3038, 0xa89060], [0x02080a, 0x0c2020], 0x80ffc0, 0xc0e0ff),
	p('Void', [0x14101c, 0x584870], [0x0a0612, 0x803058], [0x000002, 0x0c0616], 0x9040ff, 0xff4060),
];

const BY_GENRE: Record<string, string[]> = {
	cyberpunk: ['Neon', 'Ink', 'Toxic', 'Violet Deep', 'Iron', 'Coral'],
	steampunk: ['Saffron', 'Dust', 'Iron', 'Gold', 'Ash'],
	dieselpunk: ['Iron', 'Dust', 'Ash', 'Jade Storm', 'Gold', 'Azure'],
	wasteland: ['Dust', 'Ash', 'Toxic', 'Saffron', 'Blood'],
	cosmic: ['Void', 'Violet Deep', 'Ink', 'Pearl', 'Neon'],
	biopunk: ['Toxic', 'Emerald', 'Jade Storm', 'Coral'],
	solarpunk: ['Azure', 'Emerald', 'Gold', 'Coral', 'Pearl'],
};
const BY_CLIMATE: Record<string, string[]> = {
	frost: ['Glacier', 'Pearl', 'Azure', 'Ink', 'Violet Deep', 'Emerald', 'Rose Morning'],
	ash: ['Ash', 'Blood', 'Iron', 'Saffron', 'Void'],
	desert: ['Gold', 'Saffron', 'Dust', 'Azure', 'Coral', 'Rose Morning'],
	mire: ['Jade Storm', 'Emerald', 'Iron', 'Toxic', 'Pearl', 'Ink'],
};
const ANY = ['Azure', 'Rose Morning', 'Emerald', 'Saffron', 'Violet Deep', 'Glacier', 'Pearl', 'Ink', 'Gold', 'Coral', 'Jade Storm', 'Iron'];

/** things that go well together, one group to a sky */
const SHOWS: Fx[][] = [
	['aurora'], ['aurora', 'meteors'], ['aurora', 'constellations'], ['nebula', 'meteors'], ['nebula', 'planet'], ['planet', 'birds'], ['planet', 'comet'], ['birds', 'cirrus'], ['birds', 'rainbow'],
	['leviathans', 'cirrus'], ['leviathans', 'nebula'], ['vortex', 'lightning'], ['vortex', 'isles'], ['blackhole', 'river'], ['blackhole', 'meteors'], ['comet', 'constellations'], ['comet', 'birds'],
	['rainbow', 'cirrus'], ['lanterns', 'constellations'], ['lanterns', 'birds'], ['isles', 'birds'], ['isles', 'nebula'], ['twinsun', 'cirrus'], ['twinsun', 'planet'], ['lightning', 'cirrus'],
	['river', 'constellations'], ['river', 'leviathans'], ['craft', 'birds'], ['craft', 'lanterns'], ['meteors', 'river'], ['planet', 'aurora'], ['isles', 'rainbow'], ['nebula', 'vortex'],
];

export interface Sky {
	name: string;
	palette: Palette;
	fx: Fx[];
	/** how fast the clouds run */
	wind: number;
	/** a painted sky from the assets shows through, churning */
	painted: boolean;
}

export const SKY_COUNT = PALETTES_SKY.length * SHOWS.length;

export interface SkyWhere {
	seed: number;
	/** a patch of country, so travelling brings new skies */
	region: string;
	day: number;
	climate: string;
	genre: string;
}

export function skyFor(w: SkyWhere): Sky {
	const names = BY_GENRE[w.genre] ?? BY_CLIMATE[w.climate] ?? ANY;
	const key = `${w.seed}:${w.region}:${w.day}`;
	const palette = PALETTES_SKY.find((x) => x.name === names[hash(key, 'palette') % names.length])!;
	const fx = SHOWS[hash(key, 'show') % SHOWS.length];
	return { name: `${palette.name} ${fx.join(' & ')}`, palette, fx, wind: 4 + (hash(key, 'wind') % 14), painted: hash(key, 'paint') % 6 === 0 };
}

/** the sky by number, for looking through them all */
export function skyAt(n: number): Sky {
	const i = ((n % SKY_COUNT) + SKY_COUNT) % SKY_COUNT;
	const palette = PALETTES_SKY[i % PALETTES_SKY.length];
	const fx = SHOWS[Math.floor(i / PALETTES_SKY.length)];
	return { name: `${palette.name} ${fx.join(' & ')}`, palette, fx, wind: 4 + (i % 14), painted: false };
}
