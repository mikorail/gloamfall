import { nextUid } from './items';
import type { GenreId } from './limbs';
import type { DungeonDef, Item, Theme } from './types';

/**
 * Milestone #22: True Multi-Genre Systems across all 10 Realmforge Genres.
 * Visuals/skyboxes, procedural music profiles, firearms/energy weapons,
 * genre-native magic equivalents, genre dungeons & hazards, factions, economy, and Rift switching.
 */

export interface GenreProfile {
	id: GenreId;
	name: string;
	skyHex: number;
	nightHex: number;
	fogHex: number;
	wallTex: string;
	floorTex: string;
	musicStyle: 'fantasy' | 'cyber' | 'steam' | 'waste' | 'solar' | 'bio' | 'cosmic';
	resourceName: string; // Mana, RAM, Pressure, Biomass, Chem-Charge, Insight
	magicLabel: string; // Spells, Quickhacks, Steam Gadgets, Bio-Mutations, Rad-Perks, Eldritch Rites
	factions: string[];
	vehicle: string;
	economyNote: string;
	dungeonTheme: Theme;
	dungeonArchetype: string;
	hazardDesc: string;
}

export const GENRE_PROFILES: Record<GenreId, GenreProfile> = {
	fantasy: {
		id: 'fantasy',
		name: 'High Fantasy',
		skyHex: 0x9cc0e0,
		nightHex: 0x070b1c,
		fogHex: 0x88aec8,
		wallTex: 'bwall',
		floorTex: 'path',
		musicStyle: 'fantasy',
		resourceName: 'Mana',
		magicLabel: 'Arcane Spells',
		factions: ['Fighters Guild', 'Mages Guild', 'Thieves Guild', 'Temple of the Dawn'],
		vehicle: 'Horses & Caravans',
		economyNote: 'Guild tariffs, royal charters, and overland caravan tradeways.',
		dungeonTheme: 'crypt',
		dungeonArchetype: 'Ancient Crypt & Sunken Keep',
		hazardDesc: 'Dart traps, flooded aqueducts, and cursed wards.',
	},
	mythic: {
		id: 'mythic',
		name: 'Mythic Age',
		skyHex: 0xb8d4f0,
		nightHex: 0x0a1026,
		fogHex: 0xa4c0e0,
		wallTex: 'bwall2',
		floorTex: 'path',
		musicStyle: 'fantasy',
		resourceName: 'Aether',
		magicLabel: 'Divine Invocations',
		factions: ['Oracle Cabal', 'Bronze Hoplites', 'Sea-Kings', 'Titan-Slayers'],
		vehicle: 'Triremes & Sun-Chariots',
		economyNote: 'Tribute silver, temple tithes, and amphorae sea-lanes.',
		dungeonTheme: 'ruin',
		dungeonArchetype: 'Cyclopean Labyrinth',
		hazardDesc: 'Searing braziers and divine seals.',
	},
	cyberpunk: {
		id: 'cyberpunk',
		name: 'Cyberpunk',
		skyHex: 0x16122c,
		nightHex: 0x070514,
		fogHex: 0x1e1438,
		wallTex: 'cyber_wall',
		floorTex: 'cyber_floor',
		musicStyle: 'cyber',
		resourceName: 'RAM',
		magicLabel: 'Cyberdeck Quickhacks',
		factions: ['Arasaka-Vane Corp', 'Neon Street Fixers', 'Ghost Netrunners', 'Trauma Med-Sec'],
		vehicle: 'Hover-Skiffs & Neon Metro',
		economyNote: 'Company scrip, corporate bounties, and black-ICE data leaks.',
		dungeonTheme: 'cyber',
		dungeonArchetype: 'Megacorp Arcology Vault',
		hazardDesc: 'Laser tripwires, security turrets, server rooms, and drone patrols.',
	},
	steampunk: {
		id: 'steampunk',
		name: 'Steampunk',
		skyHex: 0x8e7c64,
		nightHex: 0x181410,
		fogHex: 0x7a6852,
		wallTex: 'steam_wall',
		floorTex: 'steam_floor',
		musicStyle: 'steam',
		resourceName: 'Pressure',
		magicLabel: 'Aether/Steam Gadgets',
		factions: ['Steam Barons', 'Royal Tinkerers', 'Sky-Dock Union', 'Clockwork Cabal'],
		vehicle: 'Steam Trains & Airships',
		economyNote: 'Coal monopolies, worker strikes, and brass patent charters.',
		dungeonTheme: 'steam',
		dungeonArchetype: 'Clockwork Cathedral & Foundry',
		hazardDesc: 'Scalding steam jets, moving gears, and brass automatons.',
	},
	dieselpunk: {
		id: 'dieselpunk',
		name: 'Dieselpunk',
		skyHex: 0x6e6a60,
		nightHex: 0x121210,
		fogHex: 0x5c584e,
		wallTex: 'steam_wall',
		floorTex: 'steam_floor',
		musicStyle: 'steam',
		resourceName: 'Fuel-Cell',
		magicLabel: 'Trench-Tech Rigs',
		factions: ['Ironclad Admiralty', 'Oil Syndicate', 'Steel Machinists', 'Sky-Corsairs'],
		vehicle: 'Armored Trains & Zeppelins',
		economyNote: 'Fuel rationing, war-bonds, and ironclad shipping lanes.',
		dungeonTheme: 'steam',
		dungeonArchetype: 'Ironclad Foundry Bunker',
		hazardDesc: 'Oil fires, piston presses, and turret pillboxes.',
	},
	wasteland: {
		id: 'wasteland',
		name: 'Wasteland',
		skyHex: 0xc27a48,
		nightHex: 0x1e1008,
		fogHex: 0xa66236,
		wallTex: 'waste_wall',
		floorTex: 'waste_floor',
		musicStyle: 'waste',
		resourceName: 'Chem-Charge',
		magicLabel: 'Rad-Perks & Chem-Stims',
		factions: ['Raider Clans', 'Water-Merchants', 'Vault Remnants', 'Scrap-Marshals'],
		vehicle: 'Scrap Buggies & War-Rigs',
		economyNote: 'Clean water & fuel scarcity, cap-scrip, and salvage auctions.',
		dungeonTheme: 'waste',
		dungeonArchetype: 'Pre-War Bunker & Rad-Silo',
		hazardDesc: 'Radiation zones, blast doors, mutant nests, and pre-war tech caches.',
	},
	solarpunk: {
		id: 'solarpunk',
		name: 'Solarpunk',
		skyHex: 0x8cd8e8,
		nightHex: 0x0c2434,
		fogHex: 0x9ce2dc,
		wallTex: 'solar_wall',
		floorTex: 'solar_floor',
		musicStyle: 'solar',
		resourceName: 'Solar-Lux',
		magicLabel: 'Helio-Weaving',
		factions: ['Canopy Stewards', 'Hydro-Architects', 'Wind-Glider Co-op', 'Seed-Keepers'],
		vehicle: 'Solar Gliders & Canal Boats',
		economyNote: 'Cooperative energy credits, seed banks, and clean-water compacts.',
		dungeonTheme: 'ruin',
		dungeonArchetype: 'Overgrown Arcology Conservatory',
		hazardDesc: 'Pollen clouds and malfunctioning solar mirrors.',
	},
	biopunk: {
		id: 'biopunk',
		name: 'Biopunk',
		skyHex: 0x4a6e54,
		nightHex: 0x0a1a12,
		fogHex: 0x3a5a44,
		wallTex: 'bio_wall',
		floorTex: 'bio_floor',
		musicStyle: 'bio',
		resourceName: 'Biomass',
		magicLabel: 'Bio-Mutations',
		factions: ['Gene-Guilds', 'Chitin Harvesters', 'Spore-Weavers', 'Flesh-Alchemists'],
		vehicle: 'Living Striders',
		economyNote: 'Bio-strain markets, symbiote auctions, and gene-patents.',
		dungeonTheme: 'bio',
		dungeonArchetype: 'Living Hive-Maw',
		hazardDesc: 'Acid pools, organic spore-traps, and symbiote bosses.',
	},
	twilight: {
		id: 'twilight',
		name: 'Dark Twilight',
		skyHex: 0x3c2c38,
		nightHex: 0x0a060c,
		fogHex: 0x2c1e2a,
		wallTex: 'bwall2',
		floorTex: 'path',
		musicStyle: 'cosmic',
		resourceName: 'Blood-Echo',
		magicLabel: 'Hunter Arts & Paleblood',
		factions: ['Healing Choir', 'Bell Keepers', 'Ashen Hunters', 'Vileblood Court'],
		vehicle: 'Black Coaches',
		economyNote: 'Blood-vials, silver bullets, and sealed cathedral relics.',
		dungeonTheme: 'crypt',
		dungeonArchetype: 'Sunken Gothic Cathedral',
		hazardDesc: 'Frenzy bells, blood-drunk hunters, and cursed fog.',
	},
	cosmic: {
		id: 'cosmic',
		name: 'Cosmic Eldritch',
		skyHex: 0x100c24,
		nightHex: 0x04020c,
		fogHex: 0x181034,
		wallTex: 'cosmic_wall',
		floorTex: 'cosmic_floor',
		musicStyle: 'cosmic',
		resourceName: 'Insight',
		magicLabel: 'Eldritch Rites',
		factions: ['Star-Cults', 'Astral Navigators', 'Monolith Watch', 'Void-Scholars'],
		vehicle: 'Astral Skiffs',
		economyNote: 'Star-shards, forbidden grimoires, and planar salvage.',
		dungeonTheme: 'cosmic',
		dungeonArchetype: 'Derelict Star-Hulk & Astral Monolith',
		hazardDesc: 'Low-gravity zones, void chasms, and reality portals.',
	},
};

export interface FirearmTemplate {
	id: NonNullable<Item['firearm']>;
	name: string;
	genres: GenreId[];
	dmg: [number, number];
	magSize: number;
	burst: number;
	speed: number;
	value: number;
	jamChance: number;
}

export const FIREARMS: FirearmTemplate[] = [
	{ id: 'flintlock', name: 'Brass Flintlock Pistol', genres: ['steampunk', 'twilight', 'fantasy'], dmg: [10, 18], magSize: 2, burst: 1, speed: 0.7, value: 130, jamChance: 0.06 },
	{ id: 'steam_rifle', name: 'Aether Steam-Rifle', genres: ['steampunk', 'dieselpunk'], dmg: [14, 24], magSize: 6, burst: 1, speed: 0.55, value: 240, jamChance: 0.04 },
	{ id: 'smart_pistol', name: 'Kestrel Smart-Pistol', genres: ['cyberpunk', 'wasteland'], dmg: [11, 19], magSize: 12, burst: 3, speed: 0.34, value: 290, jamChance: 0.03 },
	{ id: 'plasma_rifle', name: 'Helios Plasma Carbine', genres: ['cyberpunk', 'solarpunk', 'wasteland'], dmg: [16, 28], magSize: 8, burst: 2, speed: 0.45, value: 420, jamChance: 0.05 },
	{ id: 'railgun', name: 'Valkyrie Mag-Railgun', genres: ['cyberpunk', 'dieselpunk'], dmg: [26, 44], magSize: 4, burst: 1, speed: 0.82, value: 640, jamChance: 0.04 },
	{ id: 'bio_spitter', name: 'Chitin Bio-Acid Spitter', genres: ['biopunk', 'wasteland'], dmg: [13, 25], magSize: 10, burst: 2, speed: 0.42, value: 310, jamChance: 0.03 },
	{ id: 'void_lance', name: 'Astral Void-Lance', genres: ['cosmic', 'twilight'], dmg: [22, 38], magSize: 5, burst: 1, speed: 0.65, value: 580, jamChance: 0.02 },
];

export function makeGenreFirearm(genre: GenreId, tier = 2): Item {
	const pool = FIREARMS.filter((f) => f.genres.includes(genre));
	const f = pool[tier % Math.max(1, pool.length)] ?? FIREARMS[0];
	const mult = 1 + tier * 0.2;
	return {
		uid: nextUid(),
		kind: 'bow',
		slot: 'ranged',
		name: f.name,
		value: Math.round(f.value * mult),
		weight: 3.5,
		tier,
		dmg: [Math.round(f.dmg[0] * mult), Math.round(f.dmg[1] * mult)],
		speed: f.speed,
		reach: 22,
		wtype: 'bow',
		firearm: f.id,
		magSize: f.magSize,
		mag: f.magSize,
		burst: f.burst,
		jammed: false,
	};
}

export function genreDungeonsFor(genre: GenreId): DungeonDef[] {
	const gp = GENRE_PROFILES[genre];
	return [
		{ id: `gd_${genre}_1`, name: `${gp.dungeonArchetype} Alpha`, theme: gp.dungeonTheme, diff: 3, floors: 4, blurb: `${gp.hazardDesc}`, unique: true },
		{ id: `gd_${genre}_2`, name: `Deep ${gp.dungeonArchetype}`, theme: gp.dungeonTheme, diff: 5, floors: 5, blurb: `High-security legacy sector. ${gp.hazardDesc}`, unique: true },
	];
}

/** Hacking / Circuit Mini-Game state generator (parallel to Pin-Tumbler Lockpicking) */
export interface HackPuzzle {
	nodes: number[]; // 4 hex target frequencies (1..6)
	current: number[];
	movesLeft: number;
	targetLabel: string;
}

export function createHackPuzzle(targetLabel: string, difficulty = 1): HackPuzzle {
	const nodes = Array.from({ length: 4 }, (_, i) => ((Math.floor(Math.random() * 6) + i) % 6) + 1);
	const current = nodes.map((n) => ((n + 1 + Math.floor(Math.random() * 4)) % 6) + 1);
	return { nodes, current, movesLeft: Math.max(8, 14 - difficulty * 2), targetLabel };
}
