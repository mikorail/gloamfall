import type { GenreId } from './limbs';
import { RNG, hash } from './rng';

/**
 * Milestones #38, #39, #40, #41:
 * - 30-World Procedural Solar System Star-Map & 4 Planetary Layers
 * - Supply Chains, Fleet Command & Continental Infrastructure Builder
 * - Colossal Roaming Titans, 100-Floor Mega-Dungeon, Rival Parties & Megaprojects
 * - Global Espionage, Custom Faiths, Lost Languages (Rosetta), Time-Rifts & Campaign Director
 */

export type PlanetaryLayer = 'surface' | 'underdark' | 'stratosphere' | 'abyssal';

export interface StarWorld {
	idx: number;
	name: string;
	kind: 'planet' | 'moon' | 'station' | 'belt';
	genre: GenreId;
	seed: number;
	gravity: number;
	orbitAu: number;
	desc: string;
}

const GENRE_CYCLE: GenreId[] = ['fantasy', 'wasteland', 'steampunk', 'cyberpunk', 'solarpunk', 'biopunk', 'cosmic', 'twilight', 'dieselpunk', 'mythic'];
const STAR_PRE = ['Aether', 'Vesper', 'Cinder', 'Nyar', 'Helios', 'Mycel', 'Keld', 'Sable', 'Orin', 'Thal', 'Vael', 'Cryo', 'Sol', 'Drak', 'Onyx'];
const STAR_SUF = ['Prime', 'IV', 'IX', 'Reach', 'Spire', 'Gate', 'Station', 'Halo', 'Deep', 'Minor', 'Belt', 'Crown', 'Drift', 'Core', 'Forge'];

export function generateSolarSystem(baseSeed = 4242): StarWorld[] {
	const rng = new RNG(hash(baseSeed, 'solar30'));
	const out: StarWorld[] = [];
	for (let i = 0; i < 30; i++) {
		const genre = GENRE_CYCLE[i % GENRE_CYCLE.length];
		const kind: StarWorld['kind'] = i % 7 === 0 ? 'station' : i % 5 === 0 ? 'moon' : i % 9 === 0 ? 'belt' : 'planet';
		const name = i === 0 ? 'Gloamfall Prime' : `${STAR_PRE[i % STAR_PRE.length]}-${STAR_SUF[(i * 3) % STAR_SUF.length]}`;
		out.push({
			idx: i,
			name,
			kind,
			genre,
			seed: hash(baseSeed, 'starworld', i),
			gravity: kind === 'moon' || kind === 'belt' ? 0.55 : kind === 'station' ? 0.85 : 1.0,
			orbitAu: Math.round((0.4 + i * 0.35) * 10) / 10,
			desc: `${kind.toUpperCase()} · ${genre.toUpperCase()} sector (${rng.pick(['temperate rings', 'ash storms', 'neon orbital docks', 'spore canopy', 'void monoliths', 'glacial fjords'])}).`,
		});
	}
	return out;
}

export interface CosmosState {
	activeStarIdx: number;
	activeLayer: PlanetaryLayer;
	fleetShips: number;
	infrastructure: ('rail' | 'highway' | 'sky_beacons' | 'leyline_net')[];
	megaprojects: ('solar_spire' | 'weather_tower' | 'planar_bridge' | 'orbital_cannon')[];
	megaDungeonFloor: number; // 1..100
	titansSlain: string[];
	spiesPlanted: number;
	customFaith: { name: string; tenet: string; followers: number } | null;
	rosettaTablets: number; // 0..10 deciphering ancient glyphs
	timeEra: 'present' | 'ancient_past'; // Chronos Time-Rift
	campaignAct: string;
}

export function initCosmosState(): CosmosState {
	return {
		activeStarIdx: 0,
		activeLayer: 'surface',
		fleetShips: 1,
		infrastructure: [],
		megaprojects: [],
		megaDungeonFloor: 1,
		titansSlain: [],
		spiesPlanted: 0,
		customFaith: null,
		rosettaTablets: 0,
		timeEra: 'present',
		campaignAct: 'Act I: Whispers Across the 44 Regions',
	};
}

export const COLOSSAL_TITANS = [
	{ id: 'titan_iron', name: 'Aegis-Prime Iron Colossus', hp: 320, weakpoint: 'Crown Reactor', reward: 900 },
	{ id: 'titan_sky', name: 'Astral Sky-Whale Leviathan', hp: 360, weakpoint: 'Dorsal Aether-Fin', reward: 1100 },
	{ id: 'titan_wyrm', name: 'Jormungar World-Serpent', hp: 420, weakpoint: 'Gilded Throat-Scale', reward: 1400 },
];

export function advanceCampaignDirector(cs: CosmosState, shardbearers: number, chaos: number, crisisActive: boolean): string {
	if (crisisActive) cs.campaignAct = 'Act IV: The Cataclysm Convergence — Stop the World Crisis!';
	else if (shardbearers >= 3) cs.campaignAct = 'Act III: Under the Eclipse — Ascend as Sovereign or Shatter the Seal';
	else if (chaos >= 65) cs.campaignAct = 'Act II (High Chaos): Shadow-Wars & Plague Curfews Grip the Realm';
	else if (shardbearers >= 1) cs.campaignAct = 'Act II: Rival Guilds & Ancient Megastructures Awaken';
	return cs.campaignAct;
}
