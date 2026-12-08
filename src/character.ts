// What makes one imported town differ from another: its trade, economy and the building tradition of its people.
import { allReachable } from './layers';
import { RNG } from './rng';
import type { GiantKind } from './looks';
import type { Giant } from './scenery';
import { T, isSolid, type CultureDef, type Settlement } from './types';

export type BuildStyle = 'tiered' | 'domed' | 'steep' | 'thatch' | 'stepped' | 'tents' | 'colonnade' | 'eldritch' | 'plain';

const SPHERE_STYLE: Record<string, BuildStyle> = {
	sinic: 'tiered', japonic: 'tiered',
	arabic: 'domed', persian: 'domed', mande: 'domed', ethiopic: 'domed',
	norse: 'steep', celtic: 'steep', slavic: 'steep', inuit: 'steep',
	bantu: 'thatch', yoruba: 'thatch', polynesian: 'thatch', sea: 'thatch',
	nahua: 'stepped', maya: 'stepped', andean: 'stepped',
	steppe: 'tents',
	latin: 'colonnade', hellenic: 'colonnade', indic: 'colonnade',
	eldritch: 'eldritch',
};

const PAVING: Partial<Record<BuildStyle, { street: string; plaza: string; alley: string }>> = {
	tiered: { street: 'cobble_plaza', plaza: 'f_ruin', alley: 'wood' },
	domed: { street: 'sand_dune', plaza: 'cobble_plaza', alley: 'sand_dune' },
	steep: { street: 'path', plaza: 'wood', alley: 'wood' },
	thatch: { street: 'sand_dune', plaza: 'path', alley: 'f_cave' },
	stepped: { street: 'f_ruin', plaza: 'f_crypt', alley: 'f_ruin' },
	tents: { street: 'f_cave', plaza: 'sand_dune', alley: 'f_cave' },
	colonnade: { street: 'cobble_plaza', plaza: 'f_crypt', alley: 'path' },
	eldritch: { street: 'f_crypt', plaza: 'f_cave', alley: 'f_crypt' },
};

const MONUMENT: Partial<Record<BuildStyle, GiantKind>> = { tiered: 'pagoda', domed: 'greatdome', stepped: 'pyramid', colonnade: 'greatdome', eldritch: 'crystal', steep: 'tower', thatch: 'tree', tents: 'rock' };

type Trait = 'harbour' | 'mine' | 'factory' | 'rail' | 'air' | 'bunker' | 'farm' | 'market' | 'faith' | 'military' | 'craft' | 'scholar';

/** traits read from the export's town type and leading sectors, whatever the genre calls them */
export function townTraits(s: Settlement, onRail: boolean): Set<Trait> {
	const traits = new Set<Trait>();
	const type = (s.trade ?? '').toLowerCase();
	const has = (re: RegExp, trait: Trait) => re.test(type) && traits.add(trait);
	has(/port|naval|u-boat|harbou?r|dock|wharf|seabed|marina|cove/, 'harbour');
	has(/mine|quarry|pit|dig/, 'mine');
	has(/factory|foundry|works|mill|refinery|forge|plant/, 'factory');
	has(/rail|junction|depot|station(?!.*seabed)/, 'rail');
	has(/sky|zeppelin|aer|air|carrier/, 'air');
	has(/bunker|shelter|vault|redoubt/, 'bunker');
	has(/fort|keep|citadel|garrison|bastion/, 'military');
	const bySector: Record<string, Trait> = { farming: 'farm', industry: 'factory', mining: 'mine', trade: 'market', crafts: 'craft', scholarship: 'scholar', military: 'military', faith: 'faith', seafaring: 'harbour' };
	for (const name of s.industries ?? []) if (bySector[name]) traits.add(bySector[name]);
	if (onRail) traits.add('rail');
	if (s.airdockName) traits.add('air');
	// a town below ground or aloft has no open water to build a harbour on
	if (s.layer) traits.delete('harbour');
	return traits;
}

export interface Character {
	style: BuildStyle;
	colors?: { main: string; accent: string };
	paving?: { street: string; plaza: string; alley: string };
	giants: Giant[];
	/** the row a railway runs along, if the town has a station */
	railRow?: number;
}

/**
 * Dresses a generated town. Only open ground changes; anything that would cut off a doorway is undone.
 */
export function giveCharacter(o: {
	s: Settlement;
	culture: CultureDef | undefined;
	onRail: boolean;
	t: Uint8Array;
	ceil: Float32Array;
	elev: Float32Array;
	w: number;
	h: number;
	targets: number[];
}): Character {
	const { s, t, w, h, elev } = o;
	const style = SPHERE_STYLE[o.culture?.sphere ?? ''] ?? 'plain';
	const out: Character = { style, colors: o.culture?.colors, paving: PAVING[style], giants: [] };
	if (!s.trade && !s.industries && !o.culture?.sphere) return out;
	const rng = new RNG(s.seed ^ 0x2c9a1);
	const traits = townTraits(s, o.onRail);
	const before = t.slice();
	const at = (x: number, y: number) => y * w + x;
	const open = new Set<number>([T.GRASS, T.TREE, T.HEDGE, T.ALLEY]);
	/** top-left corner of a free bw×bh plot */
	const plot = (bw: number, bh: number): [number, number] | null => {
		for (let tries = 0; tries < 250; tries++) {
			const x = rng.int(3, w - bw - 4);
			const y = rng.int(3, h - bh - 4);
			let free = true;
			for (let dy = 0; dy < bh && free; dy++) for (let dx = 0; dx < bw; dx++) if (!open.has(t[at(x + dx, y + dy)])) free = false;
			if (free) return [x, y];
		}
		return null;
	};
	const fill = (bw: number, bh: number, tile: (dx: number, dy: number) => number | null) => {
		const p = plot(bw, bh);
		if (!p) return null;
		for (let dy = 0; dy < bh; dy++)
			for (let dx = 0; dx < bw; dx++) {
				const v = tile(dx, dy);
				if (v !== null) t[at(p[0] + dx, p[1] + dy)] = v;
			}
		return p;
	};
	/** a large structure standing on a 3×3 footing */
	const raise = (kind: GiantKind, r: number) => {
		const p = fill(5, 5, (dx, dy) => (dx > 0 && dx < 4 && dy > 0 && dy < 4 ? T.COLOSSUS : null));
		if (p) out.giants.push({ x: p[0] + 2.5, z: p[1] + 2.5, r, kind, seed: rng.int(1, 1e9) });
	};
	const big = s.kind === 'city' ? 2 : 1;

	// the railway comes first: it needs a straight run across the whole town
	if (traits.has('rail')) {
		for (let tries = 0; tries < 40 && out.railRow === undefined; tries++) {
			const y = rng.int(4, h - 5);
			let clear = 0;
			for (let x = 1; x < w - 1; x++) if (!isSolid(t[at(x, y)])) clear++;
			if (clear < (w - 2) * (tries < 25 ? 0.9 : 0.65)) continue;
			out.railRow = y;
			for (let x = 1; x < w - 1; x++) if (open.has(t[at(x, y)]) || t[at(x, y)] === T.PATH) t[at(x, y)] = T.RAIL;
		}
	}
	const monument = MONUMENT[style];
	if (monument && s.kind !== 'village') raise(monument, 1.4);
	if (traits.has('factory')) for (let i = 0; i < big + 1; i++) raise('chimney', 1.2);
	if (traits.has('mine')) {
		for (let i = 0; i < big; i++) raise('headframe', 1.3);
		for (let i = 0; i < 3 * big; i++) fill(3, 3, () => (rng.chance(0.45) ? T.BOULDER : rng.chance(0.3) ? T.CRATE : null));
	}
	if (traits.has('air')) raise('mast', 1.2);
	if (traits.has('bunker')) for (let i = 0; i < 4 * big; i++) fill(5, 4, (dx, dy) => (dx > 0 && dx < 4 && dy > 0 && dy < 3 ? T.CITY_WALL : null));
	if (traits.has('harbour')) {
		// a basin with piers
		for (let i = 0; i < big; i++) fill(11, 8, (dx, dy) => (dx === 0 || dy === 0 || dx === 10 || dy === 7 ? T.ALLEY : dx % 4 === 2 && dy < 5 ? T.BRIDGE : T.WATER));
		for (let i = 0; i < 3 * big; i++) fill(3, 2, () => (rng.chance(0.6) ? T.CRATE : null));
	}
	if (traits.has('farm')) for (let i = 0; i < 2 * big; i++) fill(9, 6, (_dx, dy) => (dy % 2 ? T.HEDGE : null));
	if (traits.has('market')) for (let i = 0; i < 2 * big; i++) fill(7, 5, (dx, dy) => (dx % 2 === 1 && dy % 2 === 1 ? T.STALL : T.PLAZA));
	if (traits.has('faith')) for (let i = 0; i < big; i++) fill(5, 5, (dx, dy) => (dx === 2 && dy === 2 ? T.STATUE : (dx === 0 || dx === 4) && (dy === 0 || dy === 4) ? T.PILLAR : T.PLAZA));
	if (traits.has('military')) for (let i = 0; i < big; i++) fill(7, 6, (dx, dy) => ((dx === 0 || dx === 6) && dy % 2 === 0 ? T.BANNER : dx % 2 === 1 && dy === 2 ? T.PILLAR : T.PLAZA));
	if (traits.has('craft')) for (let i = 0; i < 3 * big; i++) fill(3, 3, (dx, dy) => (dx === 1 && dy === 1 ? T.CAMPFIRE : rng.chance(0.25) ? T.CRATE : null));
	if (traits.has('scholar')) for (let i = 0; i < big; i++) fill(5, 5, (dx, dy) => (dx === 2 && dy === 2 ? T.RUNESTONE : dy === 4 && dx % 2 === 0 ? T.BOOKSHELF : T.PLAZA));

	// the basin must be level or it would climb a hillside
	for (let i = 0; i < w * h; i++) if (t[i] === T.WATER && before[i] !== T.WATER) elev[i] = 0;
	if (!allReachable(t, w, h, o.targets, elev, (h >> 1) * w + (w >> 1))) {
		for (let i = 0; i < w * h; i++) if (t[i] !== before[i] && isSolid(t[i])) t[i] = before[i];
		out.giants = [];
	}
	return out;
}
