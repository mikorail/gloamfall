import { importLaw, importTongue, importLife, importLore, importVoice, type RfCulturePack, type RfReligionLore } from './voices';
import { hash, RNG } from './rng';
import { DUNGEONS } from './types';
import type { Rift, RiftEnd } from './universe';
import type {
	Attrs,
	Climate,
	CultureDef,
	DungeonDef,
	Layer,
	OverworldData,
	ReligionDef,
	Settlement,
	StateDef,
	Theme,
	WorldArtifact,
	WorldPerson,
} from './types';

interface RfBurg {
	id: number;
	name: string;
	kind?: string;
	state?: number;
	culture?: number;
	/** shares of the economy, in `sectorNames` order */
	sectors?: number[];
	/** thousands of people */
	pop?: number;
	capital?: boolean;
	port?: boolean;
	alive?: boolean;
	p?: number;
	governor?: string;
	bandit?: boolean;
	districts?: Record<string, number>;
	garrison?: number;
	charter?: boolean;
	league?: string;
	original?: string;
	/** 'surface' | 'deep' | 'sky' | 'sea'; older exports omit it or use 0 */
	layer?: number | string;
	depth?: number;
}
interface RfState {
	color?: string;
	id: number;
	name: string;
	form?: string;
	ruler?: string;
	culture?: number;
	religion?: number;
	wars?: number[];
	relations?: Record<string, number>;
	alive?: boolean;
	feasts?: { name: string; kind: string; month: number; text?: string }[];
}
interface RfCulture {
	pack?: RfCulturePack;
	sphere?: string;
	colorHex?: string;
	paintHex?: string;
	id: number;
	name: string;
	species?: string;
	given?: string[];
	food?: string | string[];
	dress?: string;
	values?: string | string[];
	architecture?: string;
	months?: string[];
	feasts?: { name: string; kind: string; month: number; text?: string }[];
}
interface RfReligion {
	lore?: RfReligionLore;
	id: number;
	name: string;
	deity?: string;
	doctrine?: string;
}
interface RfPerson {
	voice?: { tics?: string[]; temper?: string; quirks?: string[]; beliefs?: string[]; topic?: string };
	id: number;
	name: string;
	role?: string;
	title?: string;
	burg?: number;
	culture?: number;
	religion?: number;
	traits?: string[];
	renown?: number;
	look?: string;
	alive?: boolean;
}
interface RfMonster {
	id: number;
	name: string;
	species?: string;
	/** current exports use names ('apex', 'cataclysm'…); older ones used 1-5 */
	tier?: number | string;
	p?: number;
	lair?: string;
	slain?: boolean;
	lore?: string;
}
interface RfArtifact {
	id: number;
	name: string;
	kind?: string;
	lore?: string;
	stat?: string;
	val?: number;
	holderType?: string;
	holderId?: number;
}
interface RfWonder {
	id: number;
	name: string;
	kind?: string;
	p?: number;
	lore?: string;
	builder?: string;
	year?: number;
	destroyed?: boolean;
	effect?: string;
}
interface RfOutlaw {
	name?: string;
	kind?: string;
	p?: number;
	strength?: number;
	gold?: number;
}
interface RfMegastructure {
	kind?: string;
	name?: string;
	p?: number;
	cleared?: number;
}
interface RfUniverse {
	kind?: string;
	start?: number;
	planets?: RfExport[];
	rifts?: { id: number; name: string; a: { planet: number; burg: number }; b: { planet: number; burg: number } }[];
}
interface RfNames {
	rivers?: { name: string; parasangs: number[] }[];
	routes?: { kind: string; name: string; parasangs: number[] }[];
	features?: { kind: string; name: string; parasangs: number[]; peak?: number }[];
	burgs?: Record<string, { harbor?: string; airdock?: string }>;
}
interface RfTransport {
	rail?: { name: string; stations: number[]; parasangs: number[] }[];
	air?: { a: number; b: number; kind: string }[];
}
interface RfEvent {
	p?: number;
	st?: number;
	y?: number;
	kind?: string;
	text?: string;
}
interface RfExport {
	name?: string;
	seed?: string | number;
	genre?: string;
	year?: number;
	era?: string;
	planet?: string;
	w?: number;
	h?: number;
	pw?: number;
	ph?: number;
	biome?: number[];
	height?: number[];
	road?: number[];
	river?: number[];
	state?: number[];
	burgs?: RfBurg[];
	states?: RfState[];
	cultures?: RfCulture[];
	religions?: RfReligion[];
	people?: RfPerson[];
	monsters?: RfMonster[];
	artifacts?: RfArtifact[];
	wonders?: RfWonder[];
	outlaws?: RfOutlaw[];
	megastructures?: RfMegastructure[];
	events?: RfEvent[];
	layers?: { kind: string; depth: number; name: string; open: string }[];
	hazards?: {
		volcanoes?: { name: string; p: number }[];
		faults?: { name: string; parasangs?: number[] }[];
		recent?: { kind: string; name?: string; year: number; p: number }[];
	};
	sectorNames?: string[];
	forces?: { active?: string[] };
	names?: RfNames;
	transport?: RfTransport;
}

// indices into Realmforge's BIOMES table; anything unlisted is temperate
const BIOME_CLIMATE: Record<number, Climate> = {
	1: 'desert', // hot desert
	2: 'desert', // cold desert
	9: 'highland', // taiga
	10: 'frost', // tundra
	11: 'frost', // glacier
	12: 'mire', // wetland
	13: 'ash', // ashland
	14: 'highland', // crystal fields
	15: 'mire', // fungal forest
	16: 'ash', // lava flats
};

const layerOf = (b: RfBurg): Layer | undefined => (b.layer === 'deep' || b.layer === 'sky' || b.layer === 'sea' ? b.layer : undefined);

/** the sectors a town leans on, strongest first */
function industriesOf(shares: number[] | undefined, names: string[] | undefined): string[] | undefined {
	if (!shares?.length || !names?.length) return undefined;
	return shares
		.map((v, i) => ({ v, name: names[i] }))
		.filter((e) => e.name && e.v >= 0.13)
		.sort((a, b) => b.v - a.v)
		.slice(0, 3)
		.map((e) => e.name);
}

function biomeToClimate(biome: number, height: number): Climate {
	const c = BIOME_CLIMATE[biome] ?? 'temperate';
	return height > 65 && c !== 'frost' && c !== 'ash' ? 'highland' : c;
}

function climateToTheme(c: Climate, rng: RNG): Theme {
	if (c === 'frost') return 'ice';
	if (c === 'ash') return 'fire';
	if (c === 'mire') return 'water';
	return rng.pick(['crypt', 'cave', 'ruin']);
}

const TIER_DIFF: Record<string, number> = { apex: 2, dread: 3, mythos: 3, legendary: 4, cataclysm: 5 };

const sectorIdx = (x: number, y: number, w: number, h: number) =>
	Math.min(3, Math.floor((y / Math.max(1, h)) * 4)) * 11 + Math.min(10, Math.floor((x / Math.max(1, w)) * 11));

/**
 * The main quest and built-in artifacts point at the six story dungeons, so imported worlds need them too.
 * Also repairs saves whose lair difficulty was stored as NaN (null after JSON).
 */
export function ensureStoryDungeons(world: OverworldData) {
	for (const d of world.dungeons) {
		if (!Number.isFinite(d.diff)) d.diff = 3;
		if (!Number.isFinite(d.floors)) d.floors = Math.min(4, 1 + Math.ceil(d.diff / 2));
	}
	const start = world.settlements[0];
	if (!start || world.away) return;
	// land cells, nearest to the starting settlement first
	const cells: [number, number][] = [];
	for (let y = 0; y < world.h; y++)
		for (let x = 0; x < world.w; x++) {
			if ((world.heights?.[y * world.w + x] ?? 20) >= 20 && (x !== start.x || y !== start.y)) cells.push([x, y]);
		}
	const dist = ([x, y]: [number, number]) => Math.hypot(x - start.x, y - start.y);
	cells.sort((a, b) => dist(a) - dist(b));
	const spread = [0, 0.004, 0.01, 0.2, 0.45, 0.7];
	DUNGEONS.forEach((d, i) => {
		if (world.dungeons.some((o) => o.id === d.id)) return;
		const [x, y] = cells[Math.min(cells.length - 1, Math.max(i, Math.floor(cells.length * spread[i])))] ?? [start.x, start.y];
		let near = start;
		for (const s of world.settlements) if (!s.layer && Math.hypot(s.x - x, s.y - y) < Math.hypot(near.x - x, near.y - y)) near = s;
		world.dungeons.push({ ...d, x, y, region: near.region, regionIdx: sectorIdx(x, y, world.w, world.h), settlementId: i < 3 ? start.id : undefined });
	});
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const DEFAULT_MONTHS = ['Frostwane', 'Thawtide', 'Sowing', 'Rainmonth', 'Bloomtide', 'Highsun', 'Suncrest', 'Reaping', 'Emberfall', 'Leaffall', 'Dimming', 'Longnight'];

function parseFood(f: string | string[] | undefined): string[] {
	if (Array.isArray(f) && f.length) return f;
	if (typeof f === 'string' && f.trim()) return f.split(/,| and /i).map((s) => s.trim()).filter(Boolean).slice(0, 6);
	return ['hearth bread', 'roasted venison', 'spiced stew', 'wild berries'];
}

/**
 * Full-fidelity Realmforge world importer (exportAdventureObject schema).
 * Preserves the full pw x ph grid (biomes, heights, roads, rivers), all alive burgs,
 * cultures (months, feasts, food, dress, values), religions, states/wars,
 * notable people, artifacts, wonders, monsters, outlaw camps, and chronicle events.
 */
export function importRealmforgeWorld(rawJson: string): OverworldData {
	const data = JSON.parse(rawJson) as RfExport & RfUniverse;
	if (data?.kind !== 'wanderer-universe') return importPlanet(data, false);

	const planets = data.planets ?? [];
	const start = data.start ?? 0;
	if (!planets[start]) throw new Error('Not a valid Wanderer universe export (no starting planet).');
	const worlds = planets.map((p, i) => {
		const w = importPlanet(p, i !== start);
		if (i !== start) prefixIds(w, `w${i}_`);
		return w;
	});

	// rift ends name burgs; a burg that wasn't imported (bandit camp, ruin) hands the rift to the nearest town
	const endAt = (e: { planet: number; burg: number }): RiftEnd | null => {
		const w = worlds[e.planet];
		const burg = planets[e.planet]?.burgs?.find((b) => b.id === e.burg);
		if (!w || !burg) return null;
		let s = w.settlements.find((s) => s.burgId === e.burg);
		if (!s) {
			const p = burg.p ?? 0;
			const dist = (s: Settlement) => Math.hypot(s.x - (p % w.w), s.y - Math.floor(p / w.w)) + (s.layer === layerOf(burg) ? 0 : 1000);
			s = w.settlements.reduce((a, b) => (dist(b) < dist(a) ? b : a), w.settlements[0]);
		}
		return { planet: e.planet, settlementId: s.id };
	};
	const rifts: Rift[] = (data.rifts ?? []).flatMap((r) => {
		const a = endAt(r.a);
		const b = endAt(r.b);
		return a && b ? [{ id: r.id, name: r.name, a, b }] : [];
	});

	const home = worlds[start];
	if (worlds.length > 1) {
		home.universe = {
			current: start,
			names: worlds.map((w) => w.name),
			planets: worlds.map((world, i) => (i === start ? null : { world })),
			rifts,
		};
	}
	return home;
}

/** keeps places on different planets from sharing an id (saved dungeon progress, houses, NPC memory) */
function prefixIds(w: OverworldData, p: string) {
	const add = (id: string | undefined) => (id ? p + id : id);
	for (const s of w.settlements) s.id = p + s.id;
	for (const d of w.dungeons) {
		d.id = p + d.id;
		d.settlementId = add(d.settlementId);
	}
	for (const x of w.people) {
		x.id = p + x.id;
		x.settlementId = p + x.settlementId;
	}
	for (const a of w.artifacts) {
		a.id = p + a.id;
		a.dungeonId = add(a.dungeonId);
		a.settlementId = add(a.settlementId);
	}
	for (const x of w.wonders ?? []) x.id = p + x.id;
	for (const l of w.rail ?? []) l.stations = l.stations.map((id) => p + id);
	for (const l of w.air ?? []) {
		l.a = p + l.a;
		l.b = p + l.b;
	}
}

function importPlanet(data: RfExport, away: boolean): OverworldData {
	if (!data || !Array.isArray(data.burgs) || data.burgs.length === 0) {
		throw new Error('Not a valid Realmforge world export (missing burgs array).');
	}
	const W = data.w || data.pw || 80;
	const H = data.h || data.ph || 40;
	const seed = hash('rf', String(data.seed ?? data.name ?? 'world'));
	const rng = new RNG(seed);

	const stateMap = new Map<number, RfState>();
	const states: StateDef[] = [];
	for (const st of data.states ?? []) {
		stateMap.set(st.id, st);
		if (st.alive !== false && st.name) {
			states.push({
				id: st.id,
				name: st.name,
				form: st.form ?? 'Realm',
				ruler: st.ruler ?? 'Sovereign',
				culture: st.culture ?? 0,
				religion: st.religion ?? 0,
				wars: st.wars ?? [],
				// only the strong feelings matter at a border
				relations: Object.fromEntries(Object.entries(st.relations ?? {}).filter(([, v]) => Math.abs(v) >= 50)),
			});
		}
	}

	const cultures: CultureDef[] = (data.cultures ?? [])
		// id 0 is the export's "Wildlands" / "No faith" placeholder
		.filter((c) => c.name && c.id !== 0)
		.map((c) => ({
			id: c.id,
			name: c.name,
			species: c.species ?? 'human',
			food: parseFood(c.food),
			dress: c.dress ?? 'woven cloaks and leather',
			values: (Array.isArray(c.values) ? c.values.join(', ') : c.values) || 'honor and craft',
			architecture: c.architecture ?? 'timber and stone',
			months: c.months && c.months.length === 12 ? c.months : DEFAULT_MONTHS,
			feasts: c.feasts && c.feasts.length ? c.feasts : [{ name: 'High Summer Feast', kind: 'harvest', month: 5 }],
			given: c.given ?? [],
			sphere: c.sphere || undefined,
			colors: c.colorHex ? { main: c.colorHex, accent: c.paintHex || c.colorHex } : undefined,
			voice: importVoice(c.pack),
			life: importLife(c.pack),
			...importLaw(c.pack),
			...importTongue(c.pack),
		}));

	const religions: ReligionDef[] = (data.religions ?? [])
		.filter((r) => r.name && r.id !== 0)
		.map((r) => ({ id: r.id, name: r.name, deity: r.deity ?? 'The Dawn', doctrine: r.doctrine ?? 'reverence', ...importLore(r.lore) }));

	const climates: Climate[] = new Array(W * H);
	for (let i = 0; i < W * H; i++) {
		climates[i] = biomeToClimate(data.biome?.[i] ?? 6, data.height?.[i] ?? 25);
	}

	const toXY = (p: number | undefined): [number, number] => {
		if (p == null || p < 0) return [rng.int(1, W - 2), rng.int(1, H - 2)];
		return [Math.max(0, Math.min(W - 1, p % W)), Math.max(0, Math.min(H - 1, Math.floor(p / W)))];
	};

	// Import ALL alive burgs (supports 1,000+ burgs with zero artificial cap!)
	// surface first (the start town must be walkable), then largest first within each layer
	const aliveBurgs = data.burgs
		.filter((b) => b.alive !== false && b.name)
		// outlaw havens last, so the game never starts in one
		.sort((a, b) => Number(!!layerOf(a)) - Number(!!layerOf(b)) || Number(!!a.bandit) - Number(!!b.bandit) || (b.pop ?? 0) - (a.pop ?? 0));
	const layerTotal = new Map<Layer | undefined, number>();
	for (const b of aliveBurgs) layerTotal.set(layerOf(b), (layerTotal.get(layerOf(b)) ?? 0) + 1);
	const layerSeen = new Map<Layer | undefined, number>();

	const sectorOf = (x: number, y: number) => {
		const rx = Math.min(10, Math.floor((x / Math.max(1, W)) * 11));
		const ry = Math.min(3, Math.floor((y / Math.max(1, H)) * 4));
		return ry * 11 + rx;
	};

	const burgIdToSetId = new Map<number, string>();
	const settlements: Settlement[] = aliveBurgs.map((b, i) => {
		const [x, y] = toXY(b.p);
		const st = b.state ? stateMap.get(b.state) : undefined;
		const pop = Math.round((b.pop ?? 0.8) * 1000);
		const layer = layerOf(b);
		const nth = layerSeen.get(layer) ?? 0;
		layerSeen.set(layer, nth + 1);
		// ranked by size within its layer: top 8% cities, next 25% towns; a capital is never below town
		const rank = nth / layerTotal.get(layer)!;
		const kind: Settlement['kind'] = nth === 0 || rank < 0.08 ? 'city' : b.capital || rank < 0.33 ? 'town' : b.kind === 'fort' ? 'keep' : 'village';
		const sid = i === 0 ? 'gloamford' : `rf_b_${b.id}`;
		burgIdToSetId.set(b.id, sid);
		const cu = cultures.find((c) => c.id === b.culture);
		return {
			id: sid,
			burgId: b.id,
			depth: layerOf(b) === 'deep' ? b.depth || 1 : undefined,
			lawless: b.bandit || undefined,
			trade: b.kind || undefined,
			industries: industriesOf(b.sectors, data.sectorNames),
			harbourName: data.names?.burgs?.[b.id]?.harbor,
			airdockName: data.names?.burgs?.[b.id]?.airdock,
			name: b.name,
			kind,
			layer,
			// caves are rocky whatever grows on the surface above them
			climate: layer === 'deep' ? 'highland' : climates[y * W + x] ?? 'temperate',
			region: st?.name ?? 'The Frontier',
			regionIdx: sectorOf(x, y),
			x,
			y,
			port: !!b.port,
			pop,
			seed: hash(seed, 'burg', b.id),
			ruler: b.governor || st?.ruler || undefined,
			culture: cu?.name,
			cultureId: b.culture ?? 0,
			religionId: st?.religion ?? 0,
			stateId: b.state ?? 0,
			districts: b.districts,
			league: b.league || undefined,
			garrison: b.garrison,
			charter: b.charter,
			originalName: b.original || undefined,
			wonders: [],
		};
	});

	// Ruined / fallen burgs become explorable Ruined City Dungeons!
	const dungeons: DungeonDef[] = [];
	for (const rb of data.burgs.filter((b) => b.alive === false && b.name)) {
		const [x, y] = toXY(rb.p);
		const cl = climates[y * W + x] ?? 'temperate';
		dungeons.push({
			id: `rf_ruin_${rb.id}`,
			name: `Ruins of ${rb.name}`,
			theme: climateToTheme(cl, rng),
			diff: Math.max(1, Math.min(5, rb.capital ? 4 : 2)),
			floors: rb.capital ? 4 : 2,
			blurb: `The fallen remains of ${rb.name}${rb.original ? ` (once ${rb.original})` : ''}.`,
			unique: !!rb.capital,
			x,
			y,
			regionIdx: sectorOf(x, y),
		});
	}
	for (const m of (data.monsters ?? []).filter((m) => !m.slain)) {
		const [x, y] = toXY(m.p);
		const cl = climates[y * W + x] ?? 'temperate';
		const tier = typeof m.tier === 'string' ? TIER_DIFF[m.tier] ?? 3 : m.tier;
		const diff = Math.max(1, Math.min(5, tier ?? rng.int(1, 4)));
		dungeons.push({
			id: `rf_m_${m.id}`,
			name: `Lair of ${m.name.replace(/^The /, 'the ')}`,
			theme: climateToTheme(cl, rng),
			diff,
			floors: Math.min(4, 1 + Math.ceil(diff / 2)),
			blurb: `${m.lore || `Home of ${m.name} (${m.species ?? 'beast'}).`}${m.lair ? ` ${m.lair}.` : ''}`,
			unique: true,
			bossName: m.name,
			x,
			y,
			regionIdx: sectorOf(x, y),
		});
	}
	const wonders: NonNullable<OverworldData['wonders']> = [];
	for (const wd of data.wonders ?? []) {
		const [x, y] = toXY(wd.p);
		const cl = climates[y * W + x] ?? 'temperate';
		wonders.push({
			id: `rf_w_${wd.id}`,
			name: wd.name,
			kind: wd.kind ?? 'monument',
			x,
			y,
			builder: wd.builder,
			year: wd.year,
			destroyed: wd.destroyed,
			lore: wd.lore,
			effect: wd.effect,
		});
		// Attach monument/landmark to nearest settlement within 3 cells
		const nearSet = settlements.find((s) => !s.layer && Math.hypot(s.x - x, s.y - y) <= 3);
		if (nearSet) {
			nearSet.wonders ??= [];
			nearSet.wonders.push({ name: wd.name, kind: wd.kind ?? 'monument', builder: wd.builder, year: wd.year, lore: wd.lore, effect: wd.effect });
		}
		dungeons.push({
			id: `rf_w_${wd.id}`,
			name: wd.name,
			theme: climateToTheme(cl, rng),
			diff: rng.int(2, 5),
			floors: 3,
			blurb: wd.lore || `Ancient chambers beneath ${wd.name}${wd.builder ? `, built by ${wd.builder}` : ''}.`,
			unique: true,
			x,
			y,
			regionIdx: sectorOf(x, y),
		});
	}
	const megastructures: NonNullable<OverworldData['megastructures']> = [];
	for (const ms of data.megastructures ?? []) {
		const [x, y] = toXY(ms.p);
		megastructures.push({ kind: ms.kind ?? 'tower', name: ms.name ?? 'Ancient Megastructure', x, y, cleared: ms.cleared });
		dungeons.push({
			id: `rf_ms_${ms.kind ?? 'mega'}_${megastructures.length}`,
			name: ms.name || 'World Megastructure',
			theme: ms.kind === 'abyss' ? 'crypt' : 'ruin',
			diff: 5,
			floors: 6,
			blurb: `Colossal Realmforge megastructure (${ms.kind ?? 'spire'}). Highest cleared floor: ${ms.cleared ?? 0}.`,
			unique: true,
			x,
			y,
			regionIdx: sectorOf(x, y),
		});
	}
	for (const [oi, ol] of (data.outlaws ?? []).entries()) {
		const [x, y] = toXY(ol.p);
		dungeons.push({
			id: `rf_o_${oi}`,
			name: ol.name || `Outlaw Hideout #${oi + 1}`,
			theme: 'cave',
			diff: Math.max(1, Math.min(4, Math.ceil((ol.strength ?? 20) / 25))),
			floors: 2,
			blurb: 'A fortified bandit warren.',
			bossType: 'bandit',
			// "Vepivo Outlaw Lair" -> "Vepivo Bandit Chief"
			bossName: `${(ol.name ?? '').replace(/ ?(Outlaw Lair|Corsair Haven)$/, '') || 'Outlaw'} ${ol.kind === 'pirate' ? 'Corsair Captain' : 'Bandit Chief'}`,
			x,
			y,
			regionIdx: sectorOf(x, y),
		});
	}
	while (dungeons.length < 6) {
		dungeons.push({
			id: `rf_d_${dungeons.length}`,
			name: `Ancient Ruins ${dungeons.length + 1}`,
			theme: (['crypt', 'cave', 'ruin', 'water', 'fire', 'ice'] as Theme[])[dungeons.length % 6],
			diff: (dungeons.length % 5) + 1,
			floors: 3,
			blurb: 'Deep subterranean vaults beneath the realm.',
			x: rng.int(2, W - 3),
			y: rng.int(2, H - 3),
		});
	}

	const people: WorldPerson[] = (data.people ?? [])
		.filter((p) => p.alive !== false && p.name && p.burg && burgIdToSetId.has(p.burg))
		.slice(0, 2500)
		.map((p) => ({
			id: `rf_p_${p.id}`,
			name: p.name,
			role: p.role ?? 'notable',
			title: capitalise(p.title || p.role || 'Citizen'),
			settlementId: burgIdToSetId.get(p.burg!)!,
			cultureId: p.culture ?? 0,
			religionId: p.religion ?? 0,
			traits: p.traits ?? [],
			renown: p.renown ?? 10,
			look: p.look ?? 'weathered traveller',
			bio: `${p.name}, ${capitalise(p.title || p.role || 'Notable')} (Renown ${p.renown ?? 0}).${p.traits?.length ? ' Traits: ' + p.traits.join(', ') + '.' : ''}`,
			alive: true,
			tics: p.voice?.tics?.slice(0, 3),
			temper: p.voice?.temper,
			quirk: p.voice?.quirks?.[0],
			belief: p.voice?.beliefs?.[0],
			topic: p.voice?.topic,
		}));

	const statMap = (s?: string): keyof Attrs => (s === 'martial' ? 'str' : s === 'intrigue' ? 'agi' : s === 'stewardship' ? 'end' : 'int');
	const artifacts: WorldArtifact[] = (data.artifacts ?? []).map((a, idx) => ({
		id: `rf_a_${a.id}`,
		name: a.name,
		kind: a.kind ?? 'relic',
		lore: a.lore ?? 'An artifact of legend.',
		stat: statMap(a.stat),
		val: Math.max(2, Math.min(6, a.val ?? 3)),
		dungeonId: dungeons[idx % dungeons.length]?.id,
		settlementId: a.holderType === 'burg' && a.holderId ? burgIdToSetId.get(a.holderId) : undefined,
	}));

	// namesakes get their town appended
	const nameCount = new Map<string, number>();
	for (const p of people) nameCount.set(p.name, (nameCount.get(p.name) ?? 0) + 1);
	for (const p of people) {
		if (nameCount.get(p.name)! < 2) continue;
		const full = `${p.name} of ${settlements.find((s) => s.id === p.settlementId)!.name}`;
		p.bio = p.bio.replace(p.name, full);
		p.name = full;
	}

	// newest events first, at most two per sentence shape so one template can't fill the list
	const shapes = new Map<string, number>();
	const rumours: string[] = [];
	for (const e of [...(data.events ?? [])].reverse()) {
		if (!e.text || e.text.length >= 160 || rumours.length >= 40) continue;
		const shape = e.text.replace(/\p{Lu}[\p{L}\p{M}'’-]*/gu, '_');
		const n = shapes.get(shape) ?? 0;
		if (n >= 2) continue;
		shapes.set(shape, n + 1);
		rumours.unshift(e.y ? `In year ${e.y}, ${e.text}` : e.text);
	}

	const regions = [...new Set(settlements.map((s) => s.region))];
	// places that share a name are told apart by the nearest town
	const seen = new Set<string>();
	for (const d of dungeons) {
		if (seen.has(d.name)) {
			const dist = (s: Settlement) => Math.hypot(s.x - (d.x ?? 0), s.y - (d.y ?? 0));
			const near = settlements.filter((s) => !s.layer).reduce((a, b) => (dist(b) < dist(a) ? b : a), settlements[0]);
			if (near) d.name = `${d.name} near ${near.name}`;
		}
		seen.add(d.name);
	}

	// the first name given to a cell wins; the export lists the larger things first
	const byCell = (list: { name: string; parasangs: number[] }[] | undefined) => {
		const out: Record<number, string> = {};
		for (const e of list ?? []) for (const p of e.parasangs ?? []) out[p] ??= e.name;
		return out;
	};
	const rail = (data.transport?.rail ?? []).map((l) => ({
		name: l.name,
		cells: l.parasangs ?? [],
		stations: (l.stations ?? []).flatMap((b) => burgIdToSetId.get(b) ?? []),
	}));
	const air = (data.transport?.air ?? []).flatMap((l) => {
		const a = burgIdToSetId.get(l.a);
		const b = burgIdToSetId.get(l.b);
		return a && b ? [{ a, b, kind: l.kind }] : [];
	});

	// realms: every state that holds surface land, with a label cell at its middle
	const held = new Map<number, number[]>();
	for (let i = 0; i < W * H; i++) {
		const id = data.state?.[i];
		if (id && (data.height?.[i] ?? 25) >= 20) (held.get(id) ?? held.set(id, []).get(id)!).push(i);
	}
	/** the cell of a group closest to its centre, so labels never fall outside it */
	const middle = (cells: number[]) => {
		const mx = cells.reduce((n, c) => n + (c % W), 0) / cells.length;
		const my = cells.reduce((n, c) => n + Math.floor(c / W), 0) / cells.length;
		const d = (c: number) => Math.hypot((c % W) - mx, Math.floor(c / W) - my);
		return cells.reduce((a, b) => (d(b) < d(a) ? b : a));
	};
	const realms = [...held]
		.map(([id, cells]) => ({ id, name: stateMap.get(id)?.name ?? `Realm ${id}`, color: stateMap.get(id)?.color ?? '#a89878', cell: middle(cells), cells: cells.length }))
		.sort((a, b) => b.cells - a.cells);

	const landmarks: NonNullable<OverworldData['landmarks']> = [];
	const mark = (kind: string, name: string, cell: number | undefined) => {
		if (cell != null && cell >= 0 && cell < W * H) landmarks.push({ kind, name, cell });
	};
	for (const v of data.hazards?.volcanoes ?? []) mark('volcano', v.name, v.p);
	for (const m of data.monsters ?? []) if (m.slain) mark('remains', `Remains of ${m.name.replace(/^The /, 'the ')}`, m.p);
	for (const f of data.names?.features ?? []) if (f.parasangs?.length) mark(f.kind, f.name, f.peak ?? middle(f.parasangs));
	for (const f of data.hazards?.faults ?? []) if (f.parasangs?.length) mark('fault', f.name, middle(f.parasangs));
	for (const d of data.hazards?.recent ?? []) mark('disaster', `Scars of the ${d.name ?? d.kind} of year ${d.year}`, d.p);

	const world: OverworldData = {
		name: data.name || `${settlements[0]?.region ?? 'Realmforge'} World`,
		seed,
		w: W,
		h: H,
		regions: regions.length ? regions : ['Imported Realm'],
		climates,
		biomes: data.biome,
		heights: data.height,
		roads: data.road,
		rivers: data.river,
		stateGrid: data.state,
		settlements,
		dungeons,
		cultures,
		religions,
		states,
		people,
		artifacts,
		wonders,
		megastructures,
		genre: data.genre,
		forces: data.forces?.active,
		year: data.year,
		era: data.era,
		planetName: data.planet,
		rumours: rumours.length ? rumours : ['Travellers speak of shifting fates across this realm.'],
		importedFrom: data.name || 'Realmforge Export',
		away: away || undefined,
		realms,
		layerInfo: data.layers?.map((l) => ({ kind: l.kind, depth: l.depth, name: l.name, open: l.open })),
		chronicle: (data.events ?? []).filter((e) => e.text).map((e) => ({ y: e.y ?? 0, text: e.text!, p: e.p ?? -1, st: e.st ?? 0 })),
		landmarks,
		places: {
			rivers: byCell(data.names?.rivers),
			roads: byCell(data.names?.routes?.filter((r) => r.kind === 'road')),
			features: byCell(data.names?.features),
		},
		rail,
		air,
	};
	ensureStoryDungeons(world);
	return world;
}
