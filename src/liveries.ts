// Many looks from each painting: fitting paintings are shared out among a kind, then recoloured and mirrored.
import { hash } from './rng';

/** paintings that can stand for a creature, by file name in /assets */
const FAMILIES: Record<string, string> = {
	rat: 'brute_15 beast_19',
	boar: 'beast_17',
	bear: 'beast_18',
	slime: 'beast_20',
	mimic: 'beast_21',
	shark: 'beast_22',
	rad_scorpion: 'beast_25',
	wolf: 'beast_14 beast_26',
	spider: 'beast_13 beast_15 beast_32',
	goblin: 'brute_02 brute_08 brute_11',
	orc: 'brute_01 brute_09 brute_10 brute_14 orc',
	ogre: 'brute_03 brute_07 beast_27',
	minotaur: 'brute_04 brute_13',
	golem: 'brute_06 brute_12 undead_16 beast_29',
	frostgiant: 'brute_05 brute_12 beast_31',
	treant: 'brute_16 beast_24',
	skeleton: 'undead_01 undead_05 undead_10 undead_09 skeleton',
	drowned: 'undead_04 undead_09',
	wraith: 'undead_03 undead_13',
	lich: 'undead_02 undead_15',
	necromancer: 'undead_08 undead_11 undead_15 beast_28 mage',
	vampire_lord: 'undead_12',
	wyvern: 'beast_02 beast_01',
	drake: 'beast_03 beast_09 beast_01 dragon',
	harpy: 'beast_04 beast_10',
	gargoyle: 'beast_05',
	phoenix: 'beast_06',
	imp: 'beast_07 beast_30',
	void_horror: 'beast_08',
	kraken: 'beast_23',
	giant_bat: 'beast_11',
	bandit: 'hero_04 hero_10 hero_09 hero_03 hero_11',
	assassin: 'hero_04',
	field_boss: 'hero_07 hero_15 undead_06',
	invader: 'hero_15 undead_06 hero_02',
};

export interface Livery {
	/** degrees round the colour wheel, for the coloured parts only: outlines, bone and steel keep theirs */
	hue: number;
	light: number;
	mirror: boolean;
}

const TONES: [number, number][] = [
	[0, 1],
	[35, 1],
	[-35, 0.95],
	[90, 0.9],
	[160, 0.85],
	[215, 0.95],
	[0, 0.72],
	[0, 1.18],
];
export const LIVERIES = TONES.length * 2;

export const liveryOf = (n: number): Livery => {
	const i = ((n % LIVERIES) + LIVERIES) % LIVERIES;
	const [hue, light] = TONES[i >> 1];
	return { hue, light, mirror: i % 2 === 1 };
};

/** kinds that band together and so wear one colour wherever they gather */
const BANDED = new Set(['bandit', 'assassin', 'necromancer', 'invader', 'field_boss', 'goblin', 'orc']);
/** paintings of upright figures, which can take on a hat, a weapon, a shield or a cape */
const UPRIGHT = /^((hero|brute|undead)_|(orc|skeleton|mage)$)/;

export interface LookOpts {
	/** a band all members of which share a colour */
	band?: string;
	/** the dungeon's theme, which marks those who dwell there */
	theme?: string;
	/** drawn at the larger size */
	hd?: boolean;
}

export const banded = (type: string) => BANDED.has(type);

/**
 * The sprite name for one individual of a kind: `art:<file>:<livery>[:<marks>]`. Marks, joined by `.`, are
 * `h1`–`h4` hat, `w1`–`w3` weapon, `s1`–`s2` shield, `c1` cape, `t<theme>` tint and `hd`. Kinds without paintings
 * keep their own name.
 */
export function creatureLook(type: string, seed: number, o: LookOpts = {}): string {
	const family = FAMILIES[type]?.split(' ');
	if (!family) return type;
	const roll = hash('look', type, seed) >>> 0;
	const file = family[roll % family.length];
	let livery = (roll >>> 8) % LIVERIES;
	// members of one band share a tone and differ only in which way they face
	if (o.band && BANDED.has(type)) livery = ((hash('band', o.band) >>> 0) % TONES.length) * 2 + (livery & 1);
	const marks: string[] = [];
	if (UPRIGHT.test(file)) {
		const r = hash('parts', type, seed) >>> 0;
		// two at most, so the painting still shows through
		const pool: string[] = [];
		if (r % 100 < 30) pool.push(`h${1 + ((r >>> 7) % 4)}`);
		if ((r >>> 3) % 100 < 22) pool.push(`w${1 + ((r >>> 11) % 3)}`);
		if ((r >>> 5) % 100 < 18) pool.push(`s${1 + ((r >>> 13) % 2)}`);
		if ((r >>> 9) % 100 < 20) pool.push('c1');
		marks.push(...pool.slice(0, 2));
	}
	if (o.theme && THEME_TINTS[o.theme]) marks.push(`t${o.theme}`);
	if (o.hd) marks.push('hd');
	return `art:spr_${file}:${livery}${marks.length ? `:${marks.join('.')}` : ''}`;
}

/** painted bosses (`spr_boss_NN`): one per dungeon theme, then the named bosses met elsewhere */
const BOSS_ART: Record<string, number> = { crypt: 1, cave: 2, ruin: 3, water: 4, fire: 5, ice: 6, cyber: 7, steam: 8, waste: 9, bio: 10, cosmic: 11 };
const NAMED_BOSS: [RegExp, number][] = [
	[/dusk knight/i, 12],
	[/captain|pirate/i, 13],
	[/sky-sovereign|sovereign drake/i, 14],
	[/siege commander/i, 15],
	[/arena champion/i, 16],
];

/** the painting for a boss, kept in its own colours and drawn at close-up size; null where none fits */
export function bossLook(name: string, theme: string | null, seed: number): string | null {
	const n = NAMED_BOSS.find(([re]) => re.test(name))?.[1] ?? (theme ? BOSS_ART[theme] : undefined);
	if (!n) return null;
	return `art:spr_boss_${String(n).padStart(2, '0')}:${(seed >>> 0) % 2}:hd`;
}

/** how a dungeon marks its dwellers: a colour laid over them, how strongly, and how much colour is drained first */
export const THEME_TINTS: Record<string, { col: [number, number, number]; mix: number; drain: number }> = {
	crypt: { col: [214, 220, 226], mix: 0.28, drain: 0.6 },
	fire: { col: [60, 22, 10], mix: 0.5, drain: 0.3 },
	ice: { col: [180, 214, 255], mix: 0.3, drain: 0.4 },
	water: { col: [60, 140, 130], mix: 0.25, drain: 0.3 },
	waste: { col: [150, 130, 60], mix: 0.25, drain: 0.4 },
	bio: { col: [90, 170, 70], mix: 0.22, drain: 0.2 },
	cosmic: { col: [130, 90, 220], mix: 0.25, drain: 0.3 },
	cyber: { col: [80, 160, 220], mix: 0.18, drain: 0.3 },
	steam: { col: [120, 90, 60], mix: 0.2, drain: 0.3 },
};

/** lays a dungeon's mark over a painted figure; fire chars from the feet up */
export function themeTint(c: HTMLCanvasElement, theme: string) {
	const t = THEME_TINTS[theme];
	if (!t) return;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const data = g.getImageData(0, 0, c.width, c.height);
	const d = data.data;
	const [tr, tg, tb] = t.col;
	for (let i = 0; i < d.length; i += 4) {
		if (!d[i + 3]) continue;
		const y = Math.floor(i / 4 / c.width) / c.height;
		const mix = theme === 'fire' ? t.mix * (0.4 + y * 1.2) : t.mix;
		const grey = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
		for (let k = 0; k < 3; k++) {
			const drained = d[i + k] + (grey - d[i + k]) * t.drain;
			d[i + k] = drained + ([tr, tg, tb][k] - drained) * mix;
		}
	}
	g.putImageData(data, 0, 0);
}

/** the marks part of an `art:` name, split up */
export function parseMarks(s: string | undefined): { parts: string[]; theme?: string; hd: boolean; ground: boolean; skin: boolean } {
	const all = s ? s.split('.') : [];
	return { parts: all.filter((m) => /^[hwsc]\d$/.test(m)), theme: all.find((m) => m.startsWith('t'))?.slice(1), hd: all.includes('hd'), ground: all.includes('g'), skin: all.includes('k') };
}

/** moves a picture down so its lowest solid row meets the bottom edge: things that stand, rather than float */
export function setOnGround(c: HTMLCanvasElement) {
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const d = g.getImageData(0, 0, c.width, c.height);
	let low = -1;
	for (let i = d.data.length - 1; i >= 3 && low < 0; i -= 4) if (d.data[i] > 128) low = Math.floor((i - 3) / 4 / c.width);
	const drop = c.height - 1 - low;
	if (low < 0 || drop <= 0) return;
	g.clearRect(0, 0, c.width, c.height);
	g.putImageData(d, 0, drop);
}

/** how much broader and taller one individual stands than the usual; now and then a runt or a giant */
export function girthOf(seed: string): { wide: number; tall: number } {
	const roll = hash('girth', seed) >>> 0;
	const odd = (roll >>> 16) % 100;
	const k = odd < 5 ? 1.32 : odd < 11 ? 0.76 : 1;
	return { wide: (0.86 + (roll % 29) / 100) * k, tall: (0.92 + ((roll >>> 8) % 17) / 100) * k };
}

/** turns the coloured pixels of a keyed painting round the wheel and lightens or darkens the whole */
export function recolour(c: HTMLCanvasElement, { hue, light }: Livery, keepSkin = false) {
	if (!hue && light === 1) return;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const data = g.getImageData(0, 0, c.width, c.height);
	const d = data.data;
	const a = (hue * Math.PI) / 180;
	const cos = Math.cos(a);
	const sin = Math.sin(a) * Math.sqrt(1 / 3);
	const k = (1 - cos) / 3;
	for (let i = 0; i < d.length; i += 4) {
		if (!d[i + 3]) continue;
		let r = d[i];
		let gr = d[i + 1];
		let b = d[i + 2];
		const high = Math.max(r, gr, b);
		const sat = high ? (high - Math.min(r, gr, b)) / high : 0;
		// skin keeps its own colour: warm hues short of full saturation
		const skin = keepSkin && r >= gr && gr >= b && sat < 0.62 && (gr - b) / Math.max(1, r - b) > 0.25 && (gr - b) / Math.max(1, r - b) < 0.8;
		if (hue && !skin && high > 40 && sat > 0.28) {
			[r, gr, b] = [r * (cos + k) + gr * (k - sin) + b * (k + sin), r * (k + sin) + gr * (cos + k) + b * (k - sin), r * (k - sin) + gr * (k + sin) + b * (cos + k)];
		}
		d[i] = r * light;
		d[i + 1] = gr * light;
		d[i + 2] = b * light;
	}
	g.putImageData(data, 0, 0);
}
