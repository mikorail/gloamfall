import type { Pin } from './guide';
import type { Estate } from './estate';
import type { Outpost } from './outposts';
import type { Times } from './worldlife';
import type { Universe } from './universe';
import { ensureStoryDungeons } from './realmforge';
import { hasBlob } from './storage';
import { readSave, writeSave } from './worldsave';
import type { LoreBook } from './books';
import { initCosmosState, type CosmosState } from './cosmos';
import { initCycleSim, type CycleSimState } from './cyclesim';
import { initEmpireState, type EmpireState } from './empire';
import { initImmersionState, type ImmersionState } from './immersion';
import { setUidFloor } from './items';
import { initLifeSim, type LifeSimState } from './lifesim';
import { initLimbs, type LimbSlot, type LimbState } from './limbs';
import { initLivingWorld, type LivingWorldState } from './living_world';
import { genOverworld } from './overworld';
import type { Companion } from './people';
import { hasTrait, migratePlayer } from './player';
import { initSandboxPlus, type SandboxPlusState } from './sandbox_plus';
import { bindPerks, initProgression, type ProgressionState } from './skilltree';
import { initialSociety, type SocietyState } from './society';
import { initSoulsState, type SoulsState } from './souls';
import { initStealthState, type StealthState } from './stealth';
import { initStronghold, type StrongholdState } from './stronghold';
import type { OverworldData, Player, Quest } from './types';
import { initUnderworld, type UnderworldState } from './underworld';
import { initWorldSim, type WorldSimState } from './worldsim';

export interface DState {
	killed: string[];
	opened: string[];
	unlocked?: string[];
	secrets?: string[];
	traps?: string[];
	levers?: string[];
	/** the day its master fell */
	cleared?: number;
}

export interface NpcMem {
	talks: number;
	lastDay: number;
	attitude: number;
	met: boolean;
	/** the last thing the player asked them about */
	asked?: string;
	/** the day they were last greeted in their own tongue */
	tongueDay?: number;
}

export interface MarkAnchor {
	kind: 'town' | 'dungeon';
	settlementId?: string;
	dungeonId?: string;
	floor?: number;
	x: number;
	z: number;
}

export interface GameState {
	player: Player;
	day: number;
	clock: number;
	quests: Quest[];
	done: string[];
	dungeons: Record<string, DState>;
	loc: { kind: 'town'; settlementId?: string; from?: string } | { kind: 'dungeon'; id: string; floor: number };
	settlementId: string;
	world: OverworldData;
	/** ids of road encounters already resolved */
	roadDone?: string[];
	/** creatures killed or taken today, as `day|key` */
	slain?: string[];
	/** first steps taken; absent on saves from before them, which are not walked through again */
	tutorial?: string[];
	/** animal species the player has studied */
	discovered?: string[];
	/** other planets of an imported universe */
	universe?: Universe;
	society: SocietyState;
	npcMem: Record<string, NpcMem>;
	mainAct: number; // 0..5 (5 = completed)
	mark: MarkAnchor | null;
	companions: Companion[];
	cookbook: string[];
	feastsSeen: string[];
	limbs: Record<LimbSlot, LimbState>;
	worldSim: WorldSimState;
	lifeSim: LifeSimState;
	underworld: UnderworldState;
	/** the running history of each planet visited, keyed by its seed */
	times?: Record<string, Times>;
	/** the tamed beast being ridden, by pet id */
	mount?: string;
	/** places marked on the map */
	pins?: Pin[];
	/** the job or pin being followed */
	tracked?: string;
	/** things people have told the player */
	heard?: { day: number; who: string; town: string; text: string }[];
	hasBoat?: boolean;
	/** land bought in the open country */
	outposts?: Outpost[];
	estate?: Estate;
	ventures?: import('./ventures/state').Ventures;
	/** hoards in the great works already emptied */
	looted?: string[];
	/** night market goods already bought, by town and day */
	nightSold?: Record<string, number[]>;
	/** towns the player is exiled from, until the given day */
	banished?: Record<string, number>;
	/** travel passes held, by realm id, until the given day */
	passes?: Record<number, number>;
	/** the realm of the last town visited */
	lastRealm?: number;
	/** the realm travelled from before this one */
	lastVisited?: number;
	/** customs broken, as `town:day:act` */
	offences?: string[];
	/** the kind of the latest crime */
	lastCrime?: string;
	/** phrases learned, by culture id */
	phrases?: Record<string, string[]>;
	/** temple services and street rites already attended, as `place:day:name` */
	attended?: string[];
	/** how each town's story ended, by settlement */
	tales?: Record<string, 'right' | 'coin'>;
	saga?: import('./saga').SagaState;
	/** standing with each faith, -100 to 100, by religion id */
	favour?: Record<string, number>;
	sparedDay?: number;
	ritualsDone: string[];
	secretsFound: string[];
	codex: LoreBook[];
	cycleSim: CycleSimState;
	souls: SoulsState;
	stealth: StealthState;
	immersion: ImmersionState;
	stronghold: StrongholdState;
	progression: ProgressionState;
	empire: EmpireState;
	cosmos: CosmosState;
	sandboxPlus: SandboxPlusState;
	livingWorld: LivingWorldState;
	waypoint?: { kind: 'settlement' | 'dungeon'; id: string; name: string; x: number; y: number } | null;
}

const INIT_WORLD = genOverworld(4242);

export const S: GameState = {
	player: null as unknown as Player,
	day: 1,
	clock: 480,
	quests: [],
	done: [],
	dungeons: {},
	loc: { kind: 'town', settlementId: 'gloamford' },
	settlementId: 'gloamford',
	world: INIT_WORLD,
	society: initialSociety(),
	npcMem: {},
	mainAct: 0,
	mark: null,
	companions: [],
	cookbook: [],
	feastsSeen: [],
	limbs: initLimbs(),
	worldSim: initWorldSim(INIT_WORLD),
	lifeSim: initLifeSim(),
	underworld: initUnderworld(),
	ritualsDone: [],
	secretsFound: [],
	codex: [],
	cycleSim: initCycleSim(INIT_WORLD),
	souls: initSoulsState(),
	stealth: initStealthState(),
	immersion: initImmersionState(),
	stronghold: initStronghold(),
	progression: initProgression(),
	empire: initEmpireState(),
	cosmos: initCosmosState(),
	sandboxPlus: initSandboxPlus(),
	livingWorld: initLivingWorld(),
};

function applyWorldGenre(genre: string | undefined) {
	const g = genre?.toLowerCase();
	if (g && ['fantasy', 'mythic', 'steampunk', 'cyberpunk', 'solarpunk', 'wasteland', 'twilight', 'biopunk', 'dieselpunk', 'cosmic'].includes(g)) {
		S.worldSim.genre = g as typeof S.worldSim.genre;
	}
}

export function resetState(p: Player, customWorld?: OverworldData) {
	S.player = p;
	S.day = 1;
	S.clock = 480;
	S.quests = [];
	S.done = [];
	S.times = {};
	S.mount = undefined;
	S.hasBoat = false;
	S.pins = [];
	S.tracked = undefined;
	S.heard = [];
	S.outposts = [];
	S.estate = undefined;
	S.ventures = undefined;
	S.looted = undefined;
	S.nightSold = undefined;
	S.banished = {};
	S.passes = {};
	S.lastRealm = undefined;
	S.lastVisited = undefined;
	S.offences = [];
	S.lastCrime = undefined;
	S.phrases = {};
	S.attended = [];
	S.tales = {};
	S.saga = undefined;
	S.favour = {};
	S.sparedDay = undefined;
	S.dungeons = {};
	S.world = customWorld ?? genOverworld(4242);
	S.roadDone = [];
	S.slain = [];
	S.tutorial = [];
	S.discovered = [];
	S.universe = S.world.universe;
	delete S.world.universe;
	S.settlementId = S.world.settlements[0]?.id ?? 'gloamford';
	S.loc = { kind: 'town', settlementId: S.settlementId };
	S.society = initialSociety(hasTrait(p, 'silverTongue'));
	S.npcMem = {};
	S.mainAct = 0;
	S.mark = null;
	S.companions = [];
	S.cookbook = [];
	S.feastsSeen = [];
	S.limbs = initLimbs();
	S.worldSim = initWorldSim(S.world);
	applyWorldGenre(customWorld?.genre);
	// Auto-seed 1:1 Realmforge World Quests (Relics, Monsters, Wonders) when importing a Realmforge export!
	if (customWorld?.importedFrom) {
		for (const art of customWorld.artifacts.slice(0, 3)) {
			if (art.dungeonId) {
				S.quests.push({
					id: `rfq_art_${art.id}`,
					kind: 'retrieve',
					dungeon: art.dungeonId,
					title: `Recover ${art.name}`,
					desc: `${art.lore} Rumoured to lie within ${customWorld.dungeons.find((d) => d.id === art.dungeonId)?.name ?? 'an ancient vault'}.`,
					need: 1,
					have: 0,
					done: false,
					rewardGold: 320 + art.val * 50,
					rewardXp: 180,
				});
			}
		}
		for (const d of customWorld.dungeons.filter((x) => x.bossName && x.id.startsWith('rf_m_')).slice(0, 3)) {
			S.quests.push({
				id: `rfq_mob_${d.id}`,
				kind: 'slay',
				dungeon: d.id,
				target: 'boss',
				title: `Hunt ${d.bossName}`,
				desc: `${d.blurb} Track the beast inside ${d.name}.`,
				need: 1,
				have: 0,
				done: false,
				rewardGold: 260 + d.diff * 70,
				rewardXp: 160 + d.diff * 35,
			});
		}
	}
	S.lifeSim = initLifeSim();
	S.underworld = initUnderworld();
	S.ritualsDone = [];
	S.secretsFound = [];
	S.codex = [];
	S.cycleSim = initCycleSim(S.world);
	S.souls = initSoulsState();
	S.stealth = initStealthState();
	S.immersion = initImmersionState();
	S.stronghold = initStronghold();
	S.progression = initProgression();
	S.empire = initEmpireState();
	S.cosmos = initCosmosState();
	S.sandboxPlus = initSandboxPlus();
	S.livingWorld = initLivingWorld();
}

/** swaps the played planet for another one of the universe, arriving at the given town */
export function crossRift(to: number, settlementId: string): boolean {
	const u = S.universe;
	const next = u?.planets[to];
	if (!u || !next) return false;
	u.planets[u.current] = {
		world: S.world,
		cycleSim: S.cycleSim,
		livingWorld: S.livingWorld,
		hunters: S.worldSim.hunters,
		disasters: S.worldSim.disasters,
		treasureMaps: S.underworld.treasureMaps,
	};
	u.planets[to] = null;
	u.current = to;
	S.world = next.world;
	const fresh = initWorldSim(S.world);
	S.cycleSim = next.cycleSim ?? initCycleSim(S.world);
	S.livingWorld = next.livingWorld ?? initLivingWorld();
	S.worldSim.hunters = next.hunters ?? fresh.hunters;
	S.worldSim.disasters = next.disasters ?? fresh.disasters;
	S.underworld.treasureMaps = next.treasureMaps ?? [];
	// routes and marks point at places on the planet just left
	S.underworld.caravan = null;
	S.waypoint = undefined;
	S.mark = null;
	applyWorldGenre(S.world.genre);
	S.settlementId = settlementId;
	S.lastRealm = undefined;
	S.lastVisited = undefined;
	S.passes = {};
	S.pins = [];
	S.tracked = undefined;
	S.loc = { kind: 'town', settlementId };
	return true;
}

export function advanceClock(mins: number) {
	S.clock += mins;
	while (S.clock >= 1440) {
		S.clock -= 1440;
		S.day++;
	}
}

export function sleepUntilMorning() {
	advanceClock(((420 - S.clock + 1440) % 1440) || 1440);
}

export function clockText(): string {
	const m = Math.floor(S.clock);
	return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function dstate(id: string): DState {
	const st = (S.dungeons[id] ??= { killed: [], opened: [], unlocked: [], secrets: [], traps: [], levers: [] });
	st.unlocked ??= [];
	st.secrets ??= [];
	st.traps ??= [];
	st.levers ??= [];
	return st;
}

bindPerks(() => S.progression);

export function npcMemory(id: string): NpcMem {
	return (S.npcMem[id] ??= { talks: 0, lastDay: 0, attitude: 0, met: false });
}

export const saveHooks = { failed: () => {}, muted: false };

/** snapshots S now, writes in the background; resolves false (and reports) when nothing could store it */
export async function save(): Promise<boolean> {
	// the smoke test walks the player all over; none of that may reach the stored game
	if (saveHooks.muted) return true;
	let ok = false;
	try {
		ok = await writeSave(S);
	} catch {
		/* serialisation failed */
	}
	if (!ok) saveHooks.failed();
	return ok;
}

export function hasSave(): boolean {
	return hasBlob();
}

export async function load(): Promise<boolean> {
	try {
		const d = await readSave();
		if (!d) return false;
		// fields a save does not carry must not linger from the game being left
		for (const k of ['pins', 'tracked', 'heard', 'hasBoat', 'outposts', 'mount', 'times', 'banished', 'passes', 'phrases', 'attended', 'offences', 'lastRealm', 'lastVisited', 'lastCrime', 'slain', 'tutorial', 'tales', 'saga', 'favour', 'sparedDay', 'estate', 'nightSold', 'looted', 'ventures'] as const) delete S[k];
		Object.assign(S, d);
		S.universe = d.universe;
		S.roadDone = d.roadDone ?? [];
		S.discovered = d.discovered ?? [];
		S.clock ??= 480;
		S.world ??= genOverworld(4242);
		if (S.world.importedFrom) ensureStoryDungeons(S.world);
		S.settlementId ??= S.world.settlements[0]?.id ?? 'gloamford';
		S.society ??= initialSociety();
		S.npcMem ??= {};
		S.mainAct ??= 0;
		S.mark ??= null;
		S.companions ??= [];
		S.cookbook ??= [];
		S.feastsSeen ??= [];
		S.limbs ??= initLimbs();
		S.worldSim ??= initWorldSim(S.world);
		S.lifeSim ??= initLifeSim();
		S.underworld ??= initUnderworld();
		S.ritualsDone ??= [];
		S.secretsFound ??= [];
		S.codex ??= [];
		S.cycleSim ??= initCycleSim(S.world);
		S.souls ??= initSoulsState();
		S.stealth ??= initStealthState();
		S.immersion ??= initImmersionState();
		S.stronghold ??= initStronghold();
		S.progression ??= initProgression();
		S.empire ??= initEmpireState();
		S.cosmos ??= initCosmosState();
		S.sandboxPlus ??= initSandboxPlus();
		S.livingWorld ??= initLivingWorld();
		// saves from before the desert climate lack its ecology entry
		S.livingWorld.ecology.desert ??= initLivingWorld().ecology.desert;
		migratePlayer(S.player);
		let max = 0;
		const all = [...S.player.inv, ...Object.values(S.player.eq)];
		for (const it of all) if (it && it.uid > max) max = it.uid;
		setUidFloor(max + 1);
		return true;
	} catch {
		return false;
	}
}
