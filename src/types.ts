export const T = {
	FLOOR: 0,
	WALL: 1,
	DOOR: 2,
	UP: 3,
	DOWN: 4,
	GRASS: 5,
	PATH: 6,
	BWALL: 7,
	BDOOR: 8,
	GATE: 9,
	TREE: 10,
	TABLE: 11,
	EXIT: 12,
	LOCKED_DOOR: 13,
	SECRET_WALL: 14,
	TRAP: 15,
	WATER: 16,
	LAVA: 17,
	ICE: 18,
	BWALL2: 19,
	BWALL3: 20,
	BED: 21,
	ALTAR: 22,
	LEVER: 23,
	PORTCULLIS: 24,
	TELEPORT: 25,
	CITY_WALL: 26,
	BRIDGE: 27,
	THRONE: 28,
	HATCH: 29,
	LADDER: 30,
	REINFORCED_DOOR: 31,
	PORTAL: 32,
	CAMPFIRE: 33,
	SKY_VOID: 34,
	KELP: 35,
	CORAL: 36,
	DECK: 37,
	GRACE: 38,
	ONEWAY_GATE: 39,
	MIST_WALL: 40,
	TORCH: 41,
	BOOKSHELF: 42,
	ROPE: 43,
	MOSS: 44,
	BWALL4: 45,
	BWALL5: 46,
	BWALL6: 47,
	BWALL7: 48,
	BWALL8: 49,
	BWALL9: 50,
	STALL: 51,
	FOUNTAIN: 52,
	BANNER: 53,
	CRATE: 54,
	STATUE: 55,
	HEDGE: 56,
	BOULDER: 57,
	CRYSTAL: 58,
	PILLAR: 59,
	CARPET: 60,
	RUNESTONE: 61,
	WATERFALL: 62,
	POISON_WATER: 63,
	SAND: 64,
	COLOSSUS: 65,
	RAIL: 68,
	PLAZA: 66,
	ALLEY: 67,
	PLATE: 69,
} as const;

export const isSolid = (t: number) =>
	t === T.WALL ||
	t === T.DOOR ||
	t === T.LOCKED_DOOR ||
	t === T.REINFORCED_DOOR ||
	t === T.ONEWAY_GATE ||
	t === T.MIST_WALL ||
	t === T.SECRET_WALL ||
	t === T.PORTCULLIS ||
	t === T.BWALL ||
	t === T.BWALL2 ||
	t === T.BWALL3 ||
	t === T.BWALL4 ||
	t === T.BWALL5 ||
	t === T.BWALL6 ||
	t === T.BWALL7 ||
	t === T.BWALL8 ||
	t === T.BWALL9 ||
	t === T.CITY_WALL ||
	t === T.BDOOR ||
	t === T.GATE ||
	t === T.TREE ||
	t === T.TABLE ||
	t === T.BOOKSHELF ||
	t === T.STALL ||
	t === T.FOUNTAIN ||
	t === T.CRATE ||
	t === T.STATUE ||
	t === T.HEDGE ||
	t === T.BOULDER ||
	t === T.CRYSTAL ||
	t === T.PILLAR ||
	t === T.EXIT ||
	t === T.ALTAR ||
	t === T.THRONE ||
	t === T.SKY_VOID ||
	t === T.COLOSSUS ||
	t === T.CORAL;

export type Theme = 'crypt' | 'cave' | 'ruin' | 'water' | 'fire' | 'ice' | 'cyber' | 'steam' | 'waste' | 'bio' | 'cosmic';
export type Cls = 'warrior' | 'mage' | 'rogue' | 'custom';
export type Climate = 'temperate' | 'moor' | 'highland' | 'frost' | 'mire' | 'ash' | 'desert';
export type Element = 'fire' | 'frost' | 'shock' | 'arcane';
export type GuildId = 'fighters' | 'mages' | 'thieves' | 'temple';
export type SwingDir = 'slash' | 'thrust' | 'chop';
export type Affliction = 'none' | 'plague' | 'bloodrot' | 'vampire' | 'werewolf';

export type SkillId =
	| 'longBlade'
	| 'shortBlade'
	| 'blunt'
	| 'axe'
	| 'archery'
	| 'handToHand'
	| 'critical'
	| 'dodging'
	| 'backstabbing'
	| 'destruction'
	| 'restoration'
	| 'alteration'
	| 'illusion'
	| 'mysticism'
	| 'thaumaturgy'
	| 'lockpicking'
	| 'stealth'
	| 'pickpocket'
	| 'climbing'
	| 'swimming'
	| 'jumping'
	| 'athletics'
	| 'mercantile'
	| 'medical'
	| 'etiquette'
	| 'streetwise'
	| 'orcish'
	| 'dragonish'
	| 'daedric'
	| 'centaurian';

export type TraitId =
	| 'magery'
	| 'undeadSlayer'
	| 'rapidHeal'
	| 'keenEye'
	| 'silverTongue'
	| 'darkWeak'
	| 'noPlate'
	| 'lowMagic'
	| 'fragile'
	| 'diseaseImmune'
	| 'athletic';

export type EquipSlot =
	| 'weapon'
	| 'offhand'
	| 'ranged'
	| 'head'
	| 'body'
	| 'legs'
	| 'hands'
	| 'feet'
	| 'ring1'
	| 'ring2'
	| 'amulet';

export interface Attrs {
	str: number;
	agi: number;
	int: number;
	end: number;
}

export interface CustomClassDef {
	name: string;
	hpPer: number;
	mpPer: number;
	primary: SkillId[];
	major: SkillId[];
	minor: SkillId[];
	traits: TraitId[];
}

export interface Spell {
	id: string;
	name: string;
	effect: 'damage' | 'heal' | 'shield' | 'light' | 'unlock' | 'drain' | 'invis' | 'mark' | 'recall' | 'levitate' | 'waterBreath' | 'cure' | 'pacify';
	target: 'self' | 'touch' | 'bolt' | 'area';
	element: Element;
	power: number;
	duration: number;
	cost: number;
	custom?: boolean;
}

export interface Item {
	uid: number;
	kind: 'weapon' | 'armor' | 'shield' | 'bow' | 'jewelry' | 'potion' | 'relic' | 'reagent' | 'ingredient' | 'dish' | 'lockpick' | 'book' | 'material';
	name: string;
	value: number;
	weight: number;
	tier: number;
	dmg?: [number, number];
	speed?: number;
	reach?: number;
	wtype?: 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow';
	slot?: EquipSlot;
	arm?: number;
	heavy?: boolean;
	heal?: number;
	mana?: number;
	buff?: { kind: 'shield' | 'str' | 'speed' | 'invis' | 'cure' | 'levitate' | 'waterBreath'; power: number; dur: number };
	enchant?: { element?: Element; bonusDmg?: number; stat?: keyof Attrs; statVal?: number; vampiric?: number; manaBonus?: number };
	reagentId?: string;
	foodTag?: 'hearty' | 'spry' | 'thick' | 'mending' | 'keen' | 'ember' | 'rime';
	quest?: string;
	qty?: number;
	lore?: string;
	/** forged from a great beast's remains */
	legend?: boolean;
	/** the craft that made it and the mark it bears */
	maker?: string;
	passive?: 'soulCapture' | 'emberAura' | 'undeadBane' | 'wardProc' | 'bloodRally' | 'voidSight';
	trickForm?: { name: string; dmg: [number, number]; reach: number; speed: number };
	trickActive?: boolean;
	firearm?: 'flintlock' | 'steam_rifle' | 'smart_pistol' | 'plasma_rifle' | 'railgun' | 'bio_spitter' | 'void_lance';
	magSize?: number;
	mag?: number;
	burst?: number;
	jammed?: boolean;
	/** marked by the player: kept out of bulk selling and never dropped by accident */
	fav?: boolean;
}

export interface Player {
	name: string;
	cls: Cls;
	customClass?: CustomClassDef;
	lvl: number;
	xp: number;
	skillPts: number;
	attrs: Attrs;
	skills: Record<SkillId, number>;
	skillXp: Record<SkillId, number>;
	traits: TraitId[];
	hp: number;
	mp: number;
	gold: number;
	inv: Item[];
	eq: Record<EquipSlot, Item | null>;
	spells: Spell[];
	activeSpell: string;
	kills: number;
	lockpicks: number;
	bombs?: number;
	snares?: number;
	arrows: number;
	affliction: Affliction;
	afflictionDay: number;
	beastForm: boolean;
}

export interface Suspect {
	name: string;
	mark: string;
	haunt: string;
	guilty: boolean;
	/** where they say they were, in a killing */
	alibi?: string;
}

export interface Quest {
	id: string;
	/** a pilgrimage, and the faith it is walked for */
	pilgrim?: string;
	/** the day a rival gets to the prize, and whether you have heard they are close */
	due?: number;
	warned?: boolean;
	/** a case settled by whose account of the night holds up */
	murder?: boolean;
	kind: 'slay' | 'retrieve' | 'deliver' | 'gather' | 'bounty' | 'main' | 'chain' | 'escort' | 'hunt' | 'case';
	/** the town that asked, where pay is collected */
	origin?: string;
	/** towns still to be reached, in order */
	stops?: string[];
	contraband?: boolean;
	client?: string;
	crime?: string;
	suspects?: Suspect[];
	clues?: string[];
	witnesses?: string[];
	dungeon?: string;
	settlement?: string;
	guild?: GuildId;
	giver?: string;
	title: string;
	desc: string;
	target?: string;
	need: number;
	have: number;
	done: boolean;
	rewardGold: number;
	rewardXp: number;
	rewardRep?: number;
	step?: number;
	mainAct?: number;
	/** the town story this job is a part of */
	tale?: { id: string; step: number };
}

export interface DungeonDef {
	/** world tile where a cavern found in the wilderness lets out again */
	wildExit?: { x: number; z: number; layer?: 'deep' | 'sea' };
	id: string;
	name: string;
	theme: Theme;
	diff: number;
	floors: number;
	blurb: string;
	unique?: boolean;
	bossName?: string;
	bossType?: string;
	x?: number;
	y?: number;
	region?: string;
	regionIdx?: number;
	settlementId?: string;
}

export type Layer = 'deep' | 'sky' | 'sea';

export interface Settlement {
	/** the export's settlement type, e.g. "Naval Base" or "Mine Complex" */
	trade?: string;
	/** the two or three economic sectors that dominate the town */
	industries?: string[];
	harbourName?: string;
	airdockName?: string;
	/** burg id in the imported world file */
	burgId?: number;
	/** which level of the underground, 1 being nearest the surface */
	depth?: number;
	/** an outlaw haven: no watch, and thieves in the streets */
	lawless?: boolean;
	/** absent for surface towns; others share the surface grid and are reached from the map */
	layer?: Layer;
	id: string;
	name: string;
	kind: 'city' | 'town' | 'village' | 'keep';
	climate: Climate;
	region: string;
	regionIdx?: number;
	x: number;
	y: number;
	port: boolean;
	pop: number;
	seed: number;
	ruler?: string;
	culture?: string;
	cultureId?: number;
	religionId?: number;
	stateId?: number;
	lore?: string;
	districts?: Record<string, number>;
	league?: string;
	garrison?: number;
	charter?: boolean;
	originalName?: string;
	wonders?: { name: string; kind: string; builder?: string; year?: number; lore?: string; effect?: string }[];
}

/** how a people talk, trimmed from the export's voice pack; lines may hold {name} {title} {town} {realm} {deity} {time} */
export interface VoicePack {
	greet: string[];
	farewell: string[];
	agree: string[];
	refuse: string[];
	praise: string[];
	insults: string[];
	proverbs: string[];
	idioms: { say: string; meaning: string }[];
	/** openers that lead into a piece of news */
	gossip: string[];
	/** things called out in the street, by setting: market, guard, tavern, night, rain… */
	barks: Record<string, string[]>;
	stranger?: string;
	taboos: string[];
}

export interface CultureRite {
	id: string;
	name: string;
	steps: string[];
	song?: string;
}

/** what a people eat, play, mark and write, trimmed from the export's culture pack */
export interface CultureLife {
	dishes: { name: string; tag: string; note?: string }[];
	drinks: string[];
	games: { name: string; rule: string }[];
	rites: CultureRite[];
	works: { title: string; author: string; form: string; lines: string[]; reveals?: string }[];
	phrases: { say: string; gloss: string; use: string }[];
}

export interface TradeGood {
	name: string;
	kind: string;
	value: number;
}

export interface CultureDef {
	goods?: TradeGood[];
	/** what their makers are known for, with the mark by which their work is told */
	/** their own words for things, by meaning, and their words for one to ten */
	words?: Record<string, string>;
	numerals?: string[];
	music?: { instruments: string[]; scale: string };
	crafts?: { name: string; goods: string[]; mark: string }[];
	law?: { judge?: string; entries: { crime: string; punish: string; note: string }[] };
	taboos?: { act: string; text: string; severity: number; rebuke: string }[];
	life?: CultureLife;
	voice?: VoicePack;
	id: number;
	name: string;
	species: string;
	food: string[];
	dress: string;
	values: string;
	architecture: string;
	months: string[];
	feasts: { name: string; kind: string; month: number; text?: string }[];
	given: string[];
	/** naming and building tradition of the export, e.g. "norse" */
	sphere?: string;
	colors?: { main: string; accent: string };
}

export interface ReligionDef {
	liturgy?: { name: string; steps: string[] };
	scripture?: { title: string; excerpts: string[] };
	holyDays?: { name: string; month: number; rite: string }[];
	blessings?: string[];
	prayers?: string[];
	saints?: { name: string; legend: string }[];
	afterlife?: string;
	sins?: string[];
	observances?: string[];
	heresies?: { name: string; claim: string }[];
	clergy?: { faithful?: string; stranger?: string };
	id: number;
	name: string;
	deity: string;
	doctrine: string;
}

export interface StateDef {
	/** standing with other realms, -100 to 100, by their id */
	relations?: Record<number, number>;
	id: number;
	name: string;
	form: string;
	ruler: string;
	culture: number;
	religion: number;
	wars: number[];
}

export interface WorldPerson {
	/** words they lean on */
	tics?: string[];
	temper?: string;
	quirk?: string;
	belief?: string;
	/** what they cannot stop talking about */
	topic?: string;
	id: string;
	name: string;
	role: string;
	title: string;
	settlementId: string;
	cultureId: number;
	religionId: number;
	traits: string[];
	renown: number;
	look: string;
	bio: string;
	alive: boolean;
}

export interface WorldArtifact {
	id: string;
	name: string;
	kind: string;
	lore: string;
	stat: keyof Attrs;
	val: number;
	dungeonId?: string;
	settlementId?: string;
	found?: boolean;
}

export interface OverworldData {
	name: string;
	seed: number;
	w: number;
	h: number;
	regions: string[];
	regionClimates?: Climate[];
	climates: Climate[];
	biomes?: number[];
	heights?: number[];
	roads?: number[];
	rivers?: number[];
	stateGrid?: number[];
	settlements: Settlement[];
	dungeons: DungeonDef[];
	cultures: CultureDef[];
	religions: ReligionDef[];
	states: StateDef[];
	people: WorldPerson[];
	artifacts: WorldArtifact[];
	wonders?: { id: string; name: string; kind: string; x: number; y: number; builder?: string; year?: number; destroyed?: boolean; lore?: string; effect?: string }[];
	megastructures?: { kind: string; name: string; x: number; y: number; cleared?: number }[];
	genre?: string;
	year?: number;
	era?: string;
	planetName?: string;
	rumours: string[];
	/** troubles at work across the whole world, such as smog or fallout */
	forces?: string[];
	importedFrom?: string;
	/** states that hold land on the surface grid, largest first */
	realms?: { id: number; name: string; color: string; cell: number; cells: number }[];
	/** the export's levels, with a '0'/'1' mask of open cells */
	layerInfo?: { kind: string; depth: number; name: string; open: string }[];
	/** every recorded event of the world's history */
	chronicle?: { y: number; text: string; p: number; st: number }[];
	/** named peaks, passes, lakes, volcanoes, battle sites and beast remains */
	landmarks?: { kind: string; name: string; cell: number }[];
	/** named geography by cell index */
	places?: { rivers: Record<number, string>; roads: Record<number, string>; features: Record<number, string> };
	rail?: { name: string; cells: number[]; stations: string[] }[];
	air?: { a: string; b: string; kind: string }[];
	/** storage key of this world's fixed data, assigned on first save */
	blobId?: string;
	/** a non-starting planet of a universe: the story dungeons stay on the home planet */
	away?: boolean;
	/** set by the importer, moved into the game state when a game starts */
	universe?: import('./universe').Universe;
}

export const DUNGEONS: DungeonDef[] = [
	{ id: 'crypt', name: 'Mossgrave Crypt', theme: 'crypt', diff: 1, floors: 2, blurb: 'A damp family tomb. Good for the untested.' },
	{ id: 'caves', name: 'Hollowfang Caves', theme: 'cave', diff: 2, floors: 3, blurb: 'Goblin-held tunnels, wide and dark.' },
	{ id: 'ruin', name: 'The Drowned Spire', theme: 'ruin', diff: 3, floors: 4, blurb: 'A sunken keep. Few return from the lower halls.' },
	{ id: 'cistern', name: 'Sunken Cisterns of Vael', theme: 'water', diff: 3, floors: 3, blurb: 'Flooded aqueducts haunted by the drowned dead.', unique: true },
	{ id: 'forge', name: 'Cindermaw Forge', theme: 'fire', diff: 4, floors: 4, blurb: 'An obsidian foundry fed by magma veins.', unique: true },
	{ id: 'glacier', name: 'Rimeheart Vault', theme: 'ice', diff: 5, floors: 4, blurb: 'A glacial sepulchre sealed beneath eternal frost.', unique: true },
];

export interface GameMap {
	w: number;
	h: number;
	t: Uint8Array;
	elev?: Float32Array; // per-tile floor elevation (0..3)
	ceil?: Float32Array; // per-tile ceiling or building height (1..4)
	/** building tradition and culture colours of the town shown */
	style?: string;
	colors?: { main: string; accent: string };
	/** how the town's people build, in their own words ("timber and stone halls"): picks wall and roof paintings */
	arch?: string;
	/** surfaces of a particular interior */
	roomTex?: { wall: string; floor: string };
	/** world coordinate of tile 0,0, for maps that are a window on a larger country */
	origin?: { x: number; z: number };
	/** texture names for a town's streets, squares and alleys */
	paving?: { street: string; plaza: string; alley: string };
	kind: 'town' | 'dungeon' | 'interior' | 'wild' | 'wilderness' | 'sewer' | 'sky' | 'arena' | 'underwater' | 'ship' | 'mega';
	theme: Theme | 'town' | 'interior' | 'wild' | 'sky' | 'underwater';
	explored: Uint8Array;
}

export interface Interact {
	type: 'inn' | 'smith' | 'alch' | 'guild' | 'mages' | 'thieves' | 'temple' | 'bank' | 'castle' | 'library' | 'house' | 'playerHouse' | 'gate' | 'world' | 'wildGate' | 'arena' | 'sewer' | 'skyPortal' | 'harbor' | 'transit' | 'grace' | 'mega';
	label: string;
	id?: string;
	houseId?: string;
	dir?: 'N' | 'S' | 'E' | 'W';
}
