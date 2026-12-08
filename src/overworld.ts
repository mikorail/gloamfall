import { defaultWorldCulturePack } from './culture';
import { RNG, hash } from './rng';
import { DUNGEONS, type Climate, type DungeonDef, type OverworldData, type Settlement, type Theme } from './types';

const PRE = ['Gloam', 'Oakh', 'Ash', 'Barrow', 'Dun', 'Frost', 'High', 'Iron', 'Mire', 'Raven', 'Salt', 'Stone', 'Thorn', 'Vael', 'Wolf', 'Mist', 'Red', 'Crow', 'Gold', 'Silver', 'West', 'North', 'Dusk', 'Dawn', 'Black', 'White', 'Ald', 'Bryn', 'Cor', 'Keld'];
const SUF = ['ford', 'haven', 'stead', 'watch', 'hold', 'mere', 'wick', 'keep', 'barrow', 'port', 'crest', 'fen', 'dale', 'moor', 'spire', 'fall', 'gate', 'wood', 'bridge', 'ton', 'bury', 'stead', 'reach', 'vale', 'cliff'];
const DUNG_ADJ = ['Sunken', 'Forsaken', 'Ashen', 'Frozen', 'Bleak', 'Shattered', 'Blighted', 'Silent', 'Dread', 'Obsidian', 'Gloom', 'Cursed', 'Ancient', 'Wailing', 'Ruinous', 'Hollow'];
const DUNG_NOUN = ['Crypt', 'Barrow', 'Vault', 'Mines', 'Spire', 'Cistern', 'Catacombs', 'Sanctum', 'Warren', 'Hall', 'Keep', 'Tomb', 'Labyrinth', 'Chasm'];

// 44 named regions (11x4 grid across the 120x90 province)
const REGION_NAMES = [
	'Gloamshire', 'Daggercoast', 'Wayrest Reach', 'Sentinel Dunes', 'Barrowmoor', 'Rimefell', 'Wrothgar Heights', 'Orsinium Pale', 'Sunken Weald', 'Menevia Bay', 'Alik’r Verge',
	'The Ashmarch', 'Cindervale', 'Duskcoast', 'Highbarrow', 'Glenpoint', 'Northmoor', 'Tulune', 'Kambria', 'Phrygias', 'Urvaius', 'Ykalon',
	'Shalgora', 'Gavaudon', 'Koegria', 'Bhoriane', 'Mournoth', 'Ephesus', 'Santaki', 'Antiphyllos', 'Bergama', 'Ayasofya', 'Tigonus',
	'Kozanset', 'Satakalaam', 'Totambu', 'Lainlyn', 'Abibon-Gora', 'Kairou', 'Pothago', 'Myrkwasa', 'Dragontail', 'Betony Isle', 'Cybiades',
];

const CLIMATES_LIST: Climate[] = ['temperate', 'moor', 'highland', 'frost', 'mire', 'ash'];

export function genOverworld(seed = 4242): OverworldData {
	const rng = new RNG(seed);
	const W = 120;
	const H = 90;
	const RW = 11;
	const RH = 4;

	const regionClimates: Climate[] = REGION_NAMES.map((_, i) => {
		const rx = i % RW;
		const ry = Math.floor(i / RW);
		if (ry === 0 && rx >= 5) return 'frost';
		if (ry === 3 && rx >= 6) return 'ash';
		if (rx <= 1) return 'temperate';
		if (ry === 2 && rx <= 4) return 'mire';
		return CLIMATES_LIST[(rx * 3 + ry * 5 + (seed % 7)) % CLIMATES_LIST.length];
	});

	const climates: Climate[] = new Array(W * H);
	const regionOf = (x: number, y: number) => {
		const rx = Math.min(RW - 1, Math.floor((x / W) * RW));
		const ry = Math.min(RH - 1, Math.floor((y / H) * RH));
		return ry * RW + rx;
	};
	for (let y = 0; y < H; y++) {
		for (let x = 0; x < W; x++) {
			climates[y * W + x] = regionClimates[regionOf(x, y)];
		}
	}

	const used = new Set<string>(['Gloamford']);
	const pickName = (r: RNG) => {
		for (let i = 0; i < 16; i++) {
			const n = r.pick(PRE) + r.pick(SUF);
			if (!used.has(n)) {
				used.add(n);
				return n;
			}
		}
		const n = `${r.pick(PRE)}${r.pick(SUF)} ${used.size}`;
		used.add(n);
		return n;
	};

	const settlements: Settlement[] = [
		{
			id: 'gloamford',
			name: 'Gloamford',
			kind: 'city',
			climate: 'temperate',
			region: REGION_NAMES[0],
			regionIdx: 0,
			x: 6,
			y: 8,
			port: true,
			pop: 14500,
			seed: 1337,
			ruler: 'Lord Oswin of Gloamford',
			culture: 'Heartlander',
		},
	];

	const themesByClimate: Record<Climate, Theme[]> = {
		temperate: ['crypt', 'cave', 'ruin'],
		moor: ['crypt', 'water', 'ruin'],
		highland: ['cave', 'ruin', 'crypt'],
		frost: ['ice', 'crypt', 'cave'],
		mire: ['water', 'crypt', 'cave'],
		ash: ['fire', 'ruin', 'cave'],
		desert: ['ruin', 'crypt', 'cave'],
	};

	// Generate ~12-16 settlements and ~14-18 dungeons per region across all 44 regions (~1,300+ locations total!)
	const dungeons: DungeonDef[] = DUNGEONS.map((d, i) => {
		const coords: [number, number][] = [
			[9, 10],
			[14, 12],
			[6, 18],
			[42, 48],
			[88, 72],
			[76, 12],
		];
		const [x, y] = coords[i] ?? [rng.int(2, W - 3), rng.int(2, H - 3)];
		const rIdx = regionOf(x, y);
		return { ...d, x, y, region: REGION_NAMES[rIdx], regionIdx: rIdx, settlementId: i < 3 ? 'gloamford' : undefined };
	});

	for (let rIdx = 0; rIdx < REGION_NAMES.length; rIdx++) {
		const rx = rIdx % RW;
		const ry = Math.floor(rIdx / RW);
		const x0 = Math.floor((rx / RW) * W) + 1;
		const x1 = Math.min(W - 2, Math.floor(((rx + 1) / RW) * W) - 1);
		const y0 = Math.floor((ry / RH) * H) + 1;
		const y1 = Math.min(H - 2, Math.floor(((ry + 1) / RH) * H) - 1);
		const rRng = new RNG(hash(seed, 'region', rIdx));
		const cl = regionClimates[rIdx];
		const regName = REGION_NAMES[rIdx];

		// 25 settlements per region (1 capital city, 4 towns, 3 keeps, 17 villages) = 1,100 settlements!
		const sCount = rIdx === 0 ? 24 : 25;
		for (let i = 0; i < sCount; i++) {
			const x = rRng.int(x0, Math.max(x0, x1));
			const y = rRng.int(y0, Math.max(y0, y1));
			const kind: Settlement['kind'] = i === 0 && rIdx > 0 ? 'city' : i <= 4 ? 'town' : i <= 7 ? 'keep' : 'village';
			const port = x <= 3 || x >= W - 4 || y <= 2 || y >= H - 3;
			const pop =
				kind === 'city'
					? rRng.int(6500, 22000)
					: kind === 'town'
						? rRng.int(1600, 5200)
						: kind === 'keep'
							? rRng.int(500, 1800)
							: rRng.int(140, 850);
			const id = `s_${rIdx}_${i}`;
			settlements.push({
				id,
				name: pickName(rRng),
				kind,
				climate: cl,
				region: regName,
				regionIdx: rIdx,
				x,
				y,
				port,
				pop,
				seed: hash(seed, 'set', rIdx, i),
				ruler: kind === 'city' || kind === 'keep' ? `Lord ${rRng.pick(PRE)}` : undefined,
			});
		}

		// 15 dungeons per region = 660 procedural dungeons (+ 6 unique = 666 dungeons; ~1,280+ total locations!)
		for (let i = 0; i < 15; i++) {
			const x = rRng.int(x0, Math.max(x0, x1));
			const y = rRng.int(y0, Math.max(y0, y1));
			const theme = rRng.pick(themesByClimate[cl]);
			const diff = Math.max(1, Math.min(5, Math.ceil((rx + ry + 1) / 3) + rRng.int(-1, 1)));
			dungeons.push({
				id: `pd_${rIdx}_${i}`,
				name: `${rRng.pick(DUNG_ADJ)} ${rRng.pick(DUNG_NOUN)}`,
				theme,
				diff,
				floors: rRng.int(2, 4),
				blurb: `A sprawling ${theme} labyrinth in ${regName} (tier ${diff}).`,
				x,
				y,
				region: regName,
				regionIdx: rIdx,
			});
		}
	}

	const pack = defaultWorldCulturePack(seed, settlements);
	return {
		name: 'Gloamfall Province',
		seed,
		w: W,
		h: H,
		regions: REGION_NAMES,
		regionClimates,
		climates,
		settlements,
		dungeons,
		cultures: pack.cultures,
		religions: pack.religions,
		states: pack.states,
		people: pack.people,
		artifacts: pack.artifacts,
		rumours: [
			'The Seal of Gloamfall is fracturing across all forty-four regions.',
			'Walled cities like Gloamford house castles, Thieves Guild cellars, and grand markets.',
			'Walk out any city gate to explore the seamless wilderness on foot or horseback.',
			'Drag the mouse while swinging to choose Thrust, Slash, or Chop attacks.',
			'Cast Levitate or climb sheer dungeon walls to reach upper balconies and shafts.',
		],
	};
}

export type TravelMode = 'foot' | 'horse' | 'wagon' | 'ship';
export type TravelPace = 'cautious' | 'reckless';

export function travelHours(ax: number, ay: number, bx: number, by: number, mode: TravelMode, pace: TravelPace): number {
	const dist = Math.hypot(bx - ax, by - ay);
	const speed = mode === 'ship' ? 3.5 : mode === 'horse' ? 2.4 : mode === 'wagon' ? 1.6 : 1.0;
	const paceMult = pace === 'reckless' ? 0.72 : 1.15;
	return Math.max(1, Math.round((dist * 2.5 * paceMult) / speed));
}

export function encounterChance(hours: number, pace: TravelPace, mode: TravelMode): number {
	if (mode === 'ship') return Math.min(0.35, hours * 0.012);
	const base = pace === 'reckless' ? 0.045 : 0.02;
	return Math.min(0.65, hours * base);
}

export function localDungeons(world: OverworldData, settlementId: string): DungeonDef[] {
	const s = world.settlements.find((x) => x.id === settlementId);
	if (!s) return world.dungeons.slice(0, 3);
	return [...world.dungeons]
		.sort((a, b) => Math.hypot((a.x ?? 0) - s.x, (a.y ?? 0) - s.y) - Math.hypot((b.x ?? 0) - s.x, (b.y ?? 0) - s.y))
		.slice(0, 3);
}
