import { RNG, hash } from './rng';
import type { GenreId } from './limbs';
import type { OverworldData } from './types';

export interface DisasterEvent {
	kind: 'earthquake' | 'eruption' | 'outbreak';
	name: string;
	settlementId: string;
	quarantined: boolean;
	dayEnd: number;
}

export interface HunterActor {
	id: string;
	name: string;
	kind: 'nemesis' | 'rival' | 'villain';
	title: string;
	region: string;
	dungeonId?: string;
	bounty: number;
	alive: boolean;
	scars: number;
	desc: string;
}

export interface ShipState {
	name: string;
	hull: number;
	maxHull: number;
	crew: number;
	guns: number;
	supplies: number;
	wrecksFound: string[];
}

export interface PlanetDef {
	idx: number;
	name: string;
	genre: GenreId;
	seed: number;
	desc: string;
}

export const PLANETS: PlanetDef[] = [
	{ idx: 0, name: 'Gloamfall Prime', genre: 'fantasy', seed: 4242, desc: 'The verdant 44-region realm of steel, sorcery, and ancient seals.' },
	{ idx: 1, name: 'Cinder-IX (Ash Wastes)', genre: 'wasteland', seed: 9191, desc: 'A scorched post-cataclysm world of scrap citadels, rad-silos, and war-rigs.' },
	{ idx: 2, name: 'Aetheris (Clockwork Spire)', genre: 'steampunk', seed: 7373, desc: 'Brass sky-cities, steam baronies, ironclad docks, and clockwork cathedrals.' },
	{ idx: 3, name: 'Neo-Vespera (Arcology)', genre: 'cyberpunk', seed: 8820, desc: 'Neon megatowers, wet streets, megacorp vaults, quickhacks, and railguns.' },
	{ idx: 4, name: 'Helios Canopy', genre: 'solarpunk', seed: 5511, desc: 'Sunlit white-stone eco-towers, hanging vine canopies, and clear canals.' },
	{ idx: 5, name: 'Mycelia Prime (Hive)', genre: 'biopunk', seed: 6604, desc: 'Organic chitin hives, bioluminescent spore-caves, and living striders.' },
	{ idx: 6, name: 'Nyar-Vael (Star-Void)', genre: 'cosmic', seed: 9909, desc: 'Starfield void skies, floating obsidian monoliths, and eldritch insight.' },
];

export interface WorldSimState {
	planetIdx: number;
	genre: GenreId;
	disasters: DisasterEvent[];
	hunters: HunterActor[];
	ship: ShipState;
	smugglerPass: boolean;
	disguised: boolean;
}

export function initWorldSim(world: OverworldData): WorldSimState {
	const rng = new RNG(hash(world.seed, 'wsim'));
	const dungs = world.dungeons;
	const sets = world.settlements;

	const hunters: HunterActor[] = [
		{
			id: 'nem_1',
			name: 'Vaelor the Red-Hand',
			kind: 'nemesis',
			title: 'Sworn Hunter',
			region: sets[0]?.region ?? 'Gloamshire',
			bounty: 350,
			alive: true,
			scars: 0,
			desc: 'A ruthless mercenary from your past who tracks you across the province.',
		},
		{
			id: 'riv_1',
			name: 'Lyra Swiftstep',
			kind: 'rival',
			title: 'Rival Delver',
			region: sets[1]?.region ?? 'Daggercoast',
			bounty: 0,
			alive: true,
			scars: 0,
			desc: 'A daring treasure-hunter racing you for relics and guild renown.',
		},
		{
			id: 'vil_1',
			name: 'Magister Malakor',
			kind: 'villain',
			title: 'Arch-Traitor',
			region: sets[2]?.region ?? 'Wayrest Reach',
			dungeonId: dungs[1]?.id,
			bounty: 480,
			alive: true,
			scars: 0,
			desc: 'A scheming necromancer hiding in a nearby dungeon vault.',
		},
	];

	const disasters: DisasterEvent[] = [];
	if (sets.length > 3) {
		disasters.push({
			kind: 'outbreak',
			name: 'Crimson Fever Outbreak',
			settlementId: sets[rng.int(1, Math.min(8, sets.length - 1))].id,
			quarantined: true,
			dayEnd: 45,
		});
	}

	return {
		planetIdx: 0,
		genre: 'fantasy',
		disasters,
		hunters,
		ship: { name: 'The Dawnrunner', hull: 100, maxHull: 100, crew: 8, guns: 6, supplies: 20, wrecksFound: [] },
		smugglerPass: false,
		disguised: false,
	};
}

export function isQuarantined(ws: WorldSimState, settlementId: string, day: number): DisasterEvent | null {
	return ws.disasters.find((d) => d.kind === 'outbreak' && d.quarantined && d.settlementId === settlementId && day <= d.dayEnd) ?? null;
}

export function tickWorldDisasters(ws: WorldSimState, world: OverworldData, day: number): string | null {
	ws.disasters = ws.disasters.filter((d) => day <= d.dayEnd);
	if (ws.disasters.length < 2 && Math.random() < 0.04 && world.settlements.length > 2) {
		const s = world.settlements[Math.floor(Math.random() * Math.min(20, world.settlements.length))];
		const kind = (['earthquake', 'eruption', 'outbreak'] as const)[Math.floor(Math.random() * 3)];
		const name = kind === 'earthquake' ? `Tremors in ${s.name}` : kind === 'eruption' ? `Ash Eruption near ${s.name}` : `Plague Outbreak in ${s.name}`;
		ws.disasters.push({ kind, name, settlementId: s.id, quarantined: kind === 'outbreak', dayEnd: day + 14 });
		return `Province News: ${name}!`;
	}
	return null;
}
