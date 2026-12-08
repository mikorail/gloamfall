// Places worth walking to, each belonging to its landscape: oases, watchposts, temples, caverns and more.
import { audio } from './audio';
import { randomLoot } from './items';
import type { GiantKind, Look } from './looks';
import { gainXp, maxHp, maxMp } from './player';
import { RNG, hash } from './rng';
import type { Giant } from './scenery';
import { S, advanceClock, save } from './state';
import { T, type DungeonDef, type OverworldData, type Theme } from './types';
import { ui } from './ui';

export type SiteKind =
	| 'oasis' | 'waterhole' | 'watchpost' | 'temple' | 'cavern' | 'stones' | 'spring' | 'hut' | 'lodge'
	| 'farm' | 'nomads' | 'bones' | 'grove' | 'ring' | 'forge' | 'wreck' | 'graves' | 'logging'
	| 'windmill' | 'lighthouse' | 'inn' | 'orchard' | 'caravanserai' | 'tomb' | 'mine' | 'den' | 'arena' | 'battlefield'
	| 'observatory' | 'monastery' | 'sacredtree' | 'fisher' | 'ruins' | 'icecamp'
	| 'pearls' | 'sunken' | 'airbell' | 'miners' | 'lake' | 'fungusfarm';

export interface Site {
	kind: SiteKind;
	name: string;
	/** map coordinates of the spot that can be used */
	x: number;
	z: number;
	/** stable key from its world position */
	key: string;
	seed: number;
}

const BY_LOOK: Record<Look, SiteKind[]> = {
	meadow: ['farm', 'stones', 'watchpost', 'temple', 'graves', 'windmill', 'inn', 'orchard', 'ruins', 'lighthouse'],
	forest: ['lodge', 'logging', 'temple', 'watchpost', 'cavern', 'inn', 'den', 'sacredtree', 'ruins'],
	jungle: ['temple', 'temple', 'cavern', 'grove', 'bones', 'sacredtree', 'fisher', 'tomb', 'ruins'],
	savanna: ['oasis', 'waterhole', 'waterhole', 'nomads', 'bones', 'watchpost', 'arena', 'den', 'caravanserai'],
	taiga: ['lodge', 'spring', 'watchpost', 'cavern', 'logging', 'den', 'monastery', 'inn'],
	moor: ['stones', 'graves', 'watchpost', 'cavern', 'hut', 'battlefield', 'ruins', 'windmill', 'lighthouse'],
	highland: ['watchpost', 'cavern', 'cavern', 'temple', 'stones', 'mine', 'observatory', 'monastery', 'den'],
	frost: ['spring', 'temple', 'cavern', 'bones', 'watchpost', 'icecamp', 'monastery', 'tomb'],
	mire: ['hut', 'graves', 'temple', 'wreck', 'ring', 'fisher', 'ruins', 'lighthouse'],
	ash: ['forge', 'cavern', 'bones', 'temple', 'spring', 'mine', 'arena', 'battlefield'],
	desert: ['oasis', 'oasis', 'temple', 'nomads', 'bones', 'wreck', 'cavern', 'caravanserai', 'tomb', 'ruins', 'observatory'],
	crystal: ['grove', 'grove', 'cavern', 'stones', 'temple', 'mine', 'observatory'],
	fungal: ['ring', 'ring', 'cavern', 'hut', 'grove', 'sacredtree'],
};

const LANDMARK_SITE: Record<string, SiteKind> = {
	volcano: 'forge', remains: 'bones', disaster: 'ruins', fault: 'mine', peak: 'watchpost', pass: 'stones', lake: 'lake', range: 'mine', hills: 'cavern',
	forest: 'sacredtree', jungle: 'temple', desert: 'oasis', barrens: 'graves', ice: 'icecamp', tundra: 'icecamp', bay: 'lighthouse', sea: 'wreck',
};

/** places of the caverns and the sea floor */
export const LAYER_SITES: Record<'deep' | 'sea', SiteKind[]> = {
	deep: ['miners', 'lake', 'fungusfarm', 'mine', 'tomb', 'grove', 'temple', 'den', 'forge', 'ring'],
	sea: ['pearls', 'pearls', 'sunken', 'airbell', 'wreck', 'temple', 'ruins', 'den', 'bones'],
};

const NAMES: Record<SiteKind, string[]> = {
	oasis: ['Oasis'], waterhole: ['Waterhole'], watchpost: ['Watchpost', 'Signal Tower'], temple: ['Temple', 'Sanctum'],
	cavern: ['Cavern', 'Hollow', 'Grotto'], stones: ['Standing Stones'], spring: ['Hot Spring'], hut: ['Witch’s Hut'],
	lodge: ['Hunters’ Lodge'], farm: ['Farmstead'], nomads: ['Nomad Camp'], bones: ['Great Bones'], grove: ['Crystal Grove'],
	ring: ['Spore Ring'], forge: ['Ember Forge'], wreck: ['Old Wreck'], graves: ['Barrow Field'], logging: ['Logging Camp'],
	windmill: ['Windmill'], lighthouse: ['Beacon Tower'], inn: ['Roadside Inn', 'Waystation'], orchard: ['Orchard'], caravanserai: ['Caravanserai'],
	tomb: ['Tomb', 'Catacomb'], mine: ['Mine', 'Diggings'], den: ['Beast Den'], arena: ['Fighting Pit'], battlefield: ['Battlefield'],
	observatory: ['Observatory'], monastery: ['Monastery'], sacredtree: ['Sacred Tree'], fisher: ['Fishing Hut'], ruins: ['Ruins'], icecamp: ['Lost Expedition'],
	pearls: ['Pearl Beds'], sunken: ['Sunken Hall'], airbell: ['Air Bell Outpost'], miners: ['Miners’ Camp'], lake: ['Still Lake'], fungusfarm: ['Fungus Farm'],
};
const FIRST_PARTS = ['Amber', 'Silent', 'Broken', 'Sunken', 'Raven', 'Elder', 'Pale', 'Thorn', 'Echo', 'Cinder', 'Hidden', 'Wandering'];

/** matches the cart-road spacing (`ROAD_GAP`), so each site sits in the open square between roads */
const CELL = 32;
const RADIUS = 5;
const NATURAL = new Set<number>([T.GRASS, T.SAND, T.TREE, T.BOULDER, T.ICE, T.CRYSTAL, T.HEDGE, T.PILLAR, T.RUNESTONE, T.CAMPFIRE, T.CRATE, T.WATER, T.POISON_WATER, T.LAVA, T.KELP, T.CORAL, T.COLOSSUS]);

/** stamps the sites that fall wholly inside the window onto its tiles */
export function placeSites(
	world: OverworldData,
	o: { t: Uint8Array; elev: Float32Array; size: number; ox: number; oz: number; look: Look; sandy: boolean; layer?: 'deep' | 'sea' },
): { sites: Site[]; giants: Giant[] } {
	const { t, elev, size: W, ox, oz, look } = o;
	const sites: Site[] = [];
	const giants: Giant[] = [];
	// the export's own named places come first, each in the middle of its cell
	const named = new Map<string, { kind: SiteKind; name: string }>();
	if (!o.layer)
		for (const m of world.landmarks ?? []) {
			const kind = LANDMARK_SITE[m.kind];
			if (!kind) continue;
			// try neighbouring squares of the cell so two landmarks in one cell both appear
			for (const [qx, qz] of [[1, 1], [0, 1], [1, 0], [0, 0]]) {
				const key = `${(m.cell % world.w) * 2 + qx},${Math.floor(m.cell / world.w) * 2 + qz}`;
				if (named.has(key)) continue;
				named.set(key, { kind, name: m.name });
				break;
			}
		}
	for (let gz = Math.floor((oz - 120) / CELL); gz <= Math.floor((oz + W + 120) / CELL); gz++) {
		for (let gx = Math.floor((ox - 120) / CELL); gx <= Math.floor((ox + W + 120) / CELL); gx++) {
			const seed = hash(world.seed, 'site', o.layer ?? 'surface', gx, gz);
			const rng = new RNG(seed);
			const real = named.get(`${gx},${gz}`);
			if (!real && !rng.chance(o.layer ? 0.5 : 0.42)) continue;
			const wx = gx * CELL + rng.int(9, CELL - 9);
			const wz = gz * CELL + rng.int(9, CELL - 9);
			const cx = wx - ox;
			const cz = wz - oz;
			const rolled = rng.pick(o.layer ? LAYER_SITES[o.layer] : BY_LOOK[look]);
			const kind = real?.kind ?? rolled;
			const tall: Partial<Record<SiteKind, [GiantKind, number]>> = {
				watchpost: ['watchtower', 1],
				temple: [look === 'jungle' || look === 'desert' ? 'pyramid' : look === 'frost' || look === 'crystal' ? 'crystal' : 'greatdome', 1],
				cavern: ['rock', 1.7],
				bones: ['ribs', 1.2],
				nomads: ['tents', 1],
				oasis: ['acacia', 0.55],
				ring: ['mushroom', 0.8],
				windmill: ['windmill', 1.1],
				lighthouse: ['lighthouse', 1],
				observatory: ['observatory', 1.1],
				monastery: ['pagoda', 0.9],
				sacredtree: ['tree', 2],
				tomb: ['pyramid', 0.8],
				mine: ['headframe', 1],
				sunken: ['greatdome', 1],
				wreck: ['wreckhull', 1],
				den: ['rock', 1.2],
				airbell: ['observatory', 0.7],
				fungusfarm: ['mushroom', 0.9],
				ruins: ['spire', 0.5],
				caravanserai: ['tents', 0.9],
			};
			const landmark = tall[kind];
			// a site part-way over the rim is drawn as far as the window goes, so none appears out of thin air
			const reached = cx > -RADIUS && cz > -RADIUS && cx < W + RADIUS - 1 && cz < W + RADIUS - 1;
			const onMap = (x: number, z: number) => x >= 0 && z >= 0 && x < W && z < W;
			// distant sites show on the skyline before the window reaches them
			if (!reached) {
				if (landmark) giants.push({ x: cx + 0.5, z: cz - 2.5, r: landmark[1], kind: landmark[0], seed });
				continue;
			}
			let fits = true;
			for (let dz = -RADIUS; dz <= RADIUS && fits; dz++)
				for (let dx = -RADIUS; dx <= RADIUS; dx++) {
					if (!onMap(cx + dx, cz + dz)) continue;
					const v = t[(cz + dz) * W + cx + dx];
					// below ground the rock may be cleared too; on the surface walls mean a town
					if (!NATURAL.has(v) && !(o.layer && (v === T.ALLEY || v === T.CITY_WALL))) fits = false;
				}
			if (!fits) continue;
			const ground = o.layer === 'deep' ? T.ALLEY : o.sandy || o.layer === 'sea' ? T.SAND : T.GRASS;
			const set = (dx: number, dz: number, v: number) => {
				if (onMap(cx + dx, cz + dz)) t[(cz + dz) * W + cx + dx] = v;
			};
			for (let dz = -RADIUS; dz <= RADIUS; dz++)
				for (let dx = -RADIUS; dx <= RADIUS; dx++) {
					set(dx, dz, ground);
					if (onMap(cx + dx, cz + dz)) elev[(cz + dz) * W + cx + dx] = 0;
				}
			const disc = (r: number, v: number, px = 0, pz = 0) => {
				for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dz * dz <= r * r) set(px + dx, pz + dz, v);
			};
			const ringOf = (r: number, v: number, every: number) => {
				for (let i = 0; i < 24; i += every) set(Math.round(Math.cos((i / 24) * 6.283) * r), Math.round(Math.sin((i / 24) * 6.283) * r), v);
			};
			/** solid footing under a large structure standing north of the use spot */
			const footing = (half: number, back: number) => {
				for (let dz = -half; dz <= half; dz++) for (let dx = -half; dx <= half; dx++) set(dx, dz - back, T.COLOSSUS);
			};
			let useX = 0;
			let useZ = 1;
			switch (kind) {
				case 'oasis':
					disc(4, T.GRASS);
					disc(2, T.WATER);
					ringOf(4, T.TREE, 3);
					set(4, 3, T.CAMPFIRE);
					useZ = 3;
					break;
				case 'waterhole':
					disc(3, T.WATER, 0, -1);
					ringOf(5, T.BOULDER, 5);
					useZ = 3;
					break;
				case 'watchpost':
					footing(1, 2);
					set(-3, 1, T.BANNER);
					set(3, 1, T.BANNER);
					set(3, -2, T.CRATE);
					break;
				case 'temple':
					footing(2, 3);
					for (const dz of [-1, 1, 3]) for (const dx of [-3, 3]) set(dx, dz, T.PILLAR);
					set(0, 0, T.ALTAR);
					set(-2, 0, T.TORCH);
					set(2, 0, T.TORCH);
					useZ = 2;
					break;
				case 'cavern':
					footing(2, 3);
					for (let dz = -1; dz <= 1; dz++) for (const dx of [-3, -2, 2, 3]) if (dz < 1 || Math.abs(dx) === 3) set(dx, dz, T.BOULDER);
					set(0, -1, T.GATE);
					set(-1, 1, T.TORCH);
					break;
				case 'stones':
					ringOf(4, T.RUNESTONE, 3);
					set(0, -1, T.ALTAR);
					break;
				case 'spring':
					disc(2, T.WATER, 0, -1);
					ringOf(4, o.sandy ? T.BOULDER : T.CRYSTAL, 4);
					useZ = 2;
					break;
				case 'hut':
				case 'lodge':
				case 'farm':
					for (let dz = -4; dz <= -2; dz++) for (let dx = -2; dx <= 2; dx++) set(dx, dz, kind === 'hut' ? T.BWALL3 : kind === 'lodge' ? T.BWALL4 : T.BWALL8);
					set(2, 1, T.CAMPFIRE);
					if (kind === 'farm') {
						for (const dz of [2, 4]) for (let dx = -4; dx <= 4; dx++) if (dx) set(dx, dz, T.HEDGE);
					} else set(-3, 0, T.CRATE);
					useZ = 0;
					break;
				case 'nomads':
					footing(0, 3);
					set(-3, -1, T.STALL);
					set(3, -1, T.STALL);
					set(0, 1, T.CAMPFIRE);
					useZ = 0;
					break;
				case 'bones':
					for (let dx = -3; dx <= 3; dx += 2) set(dx, -2, T.BOULDER);
					useZ = 0;
					break;
				case 'grove':
					ringOf(4, T.CRYSTAL, 2);
					ringOf(2, T.CRYSTAL, 5);
					useZ = 0;
					break;
				case 'ring':
					footing(0, 3);
					ringOf(4, T.CRYSTAL, 3);
					useZ = 0;
					break;
				case 'forge':
					for (let dx = -3; dx <= 3; dx++) set(dx, -3, T.LAVA);
					set(0, -1, T.ALTAR);
					set(-2, -1, T.PILLAR);
					set(2, -1, T.PILLAR);
					break;
				case 'wreck':
					for (let dx = -3; dx <= 2; dx++) set(dx, -2, dx % 2 ? T.CRATE : T.BOULDER);
					set(3, -1, T.BANNER);
					useZ = 0;
					break;
				case 'graves':
					for (const dz of [-3, -1]) for (let dx = -4; dx <= 4; dx += 2) set(dx, dz, dx % 4 ? T.RUNESTONE : T.BOULDER);
					useZ = 1;
					break;
				case 'logging':
					for (const [dx, dz] of [[-3, -2], [-2, -2], [3, -1], [3, 0], [-3, 2]]) set(dx, dz, T.CRATE);
					set(0, -1, T.CAMPFIRE);
					break;
				case 'windmill':
				case 'lighthouse':
				case 'observatory':
					footing(1, 3);
					set(-3, 0, kind === 'windmill' ? T.CRATE : T.TORCH);
					set(3, 0, kind === 'windmill' ? T.HEDGE : T.TORCH);
					if (kind === 'windmill') for (let dx = -4; dx <= 4; dx++) if (Math.abs(dx) > 1) set(dx, 3, T.HEDGE);
					useZ = 0;
					break;
				case 'inn':
				case 'fisher':
					for (let dz = -4; dz <= -2; dz++) for (let dx = -3; dx <= (kind === 'inn' ? 3 : 0); dx++) set(dx, dz, kind === 'inn' ? T.BWALL8 : T.BWALL3);
					if (kind === 'inn') {
						set(-3, 1, T.TORCH);
						set(3, 1, T.BANNER);
					} else disc(2, T.WATER, 3, 0);
					set(-2, 2, T.CRATE);
					useX = kind === 'inn' ? 0 : -1;
					useZ = 0;
					break;
				case 'orchard':
					for (const dz of [-4, -2, 2, 4]) for (let dx = -4; dx <= 4; dx += 2) set(dx, dz, T.TREE);
					useZ = 0;
					break;
				case 'caravanserai':
					for (let i = -4; i <= 4; i++) {
						set(i, -4, T.CITY_WALL);
						if (Math.abs(i) > 1) set(i, 3, T.CITY_WALL);
						set(-4, Math.min(i, 3), T.CITY_WALL);
						set(4, Math.min(i, 3), T.CITY_WALL);
					}
					set(-2, -2, T.STALL);
					set(2, -2, T.STALL);
					set(0, -1, T.FOUNTAIN);
					useZ = 1;
					break;
				case 'tomb':
				case 'mine':
				case 'sunken':
					footing(1, 3);
					set(0, -1, T.GATE);
					for (const dx of [-2, 2]) set(dx, -1, kind === 'mine' ? T.CRATE : T.PILLAR);
					set(-1, 1, T.TORCH);
					set(0, -2, T.COLOSSUS);
					break;
				case 'den':
					footing(1, 3);
					for (const [dx, dz] of [[-3, -1], [3, -1], [-3, 1], [3, 2], [2, -2]]) set(dx, dz, T.BOULDER);
					useZ = 0;
					break;
				case 'arena':
					ringOf(5, T.PILLAR, 2);
					set(0, -5, T.BANNER);
					useZ = 0;
					break;
				case 'battlefield':
					for (const [dx, dz] of [[-4, -2], [-2, 1], [1, -3], [3, 0], [4, -4], [-3, 3], [2, 3]]) set(dx, dz, (dx + dz) % 2 ? T.BANNER : T.BOULDER);
					useZ = 0;
					break;
				case 'monastery':
					footing(1, 3);
					for (let dx = -4; dx <= 4; dx += 2) set(dx, 2, dx ? T.PILLAR : T.PATH);
					set(-4, -1, T.STATUE);
					set(4, -1, T.STATUE);
					useZ = 0;
					break;
				case 'sacredtree':
					footing(1, 2);
					ringOf(4, T.TORCH, 6);
					set(0, 0, T.ALTAR);
					break;
				case 'ruins':
					for (const [dx, dz] of [[-4, -4], [-3, -4], [-2, -4], [-4, -3], [2, -4], [4, -2], [4, -1], [-4, 1], [-4, 2], [1, -2]]) set(dx, dz, T.CITY_WALL);
					set(-1, -2, T.PILLAR);
					set(2, 1, T.CRATE);
					useZ = 0;
					break;
				case 'icecamp':
					set(-2, -1, T.CRATE);
					set(2, -2, T.CRATE);
					set(0, -2, T.BANNER);
					ringOf(4, T.CRYSTAL, 5);
					useZ = 0;
					break;
				case 'pearls':
					ringOf(4, T.CORAL, 2);
					ringOf(2, T.KELP, 4);
					useZ = 0;
					break;
				case 'airbell':
					footing(1, 3);
					set(-2, 0, T.STALL);
					set(2, 0, T.CRATE);
					useZ = 0;
					break;
				case 'miners':
					set(0, -1, T.CAMPFIRE);
					for (const [dx, dz] of [[-3, -2], [-2, -3], [3, -2], [3, 1]]) set(dx, dz, T.CRATE);
					useZ = 1;
					break;
				case 'lake':
					disc(4, T.WATER, 0, -1);
					ringOf(5, T.CRYSTAL, 6);
					useZ = 4;
					break;
				case 'fungusfarm':
					footing(0, 3);
					for (const dz of [-1, 2]) for (let dx = -4; dx <= 4; dx += 2) set(dx, dz, T.CRYSTAL);
					useZ = 0;
					break;
			}
			if (o.layer === 'deep') {
				// cut a passage from the doorstep to a tunnel road
				const sx = cx + useX;
				const sz = cz + useZ;
				const roadZ = Math.ceil((oz + sz) / 32) * 32 - oz;
				const roadX = Math.round((ox + sx) / 32) * 32 - ox;
				const open = (x: number, z: number) => {
					if (x < 0 || z < 0 || x >= W || z >= W) return;
					const i = z * W + x;
					const v = t[i];
					if (v === T.CITY_WALL || v === T.WATER || v === T.CRYSTAL || v === T.PILLAR || v === T.BOULDER || v === T.COLOSSUS) t[i] = T.ALLEY;
					elev[i] = 0;
				};
				const walkX = (z: number) => {
					for (let x = Math.min(sx, roadX); x <= Math.max(sx, roadX); x++) for (const dz of [0, 1]) open(x, z + dz);
				};
				if (roadZ < W - 1) for (let z = sz; z <= roadZ; z++) for (const dx of [0, 1]) open(sx + dx, z);
				else if (roadX >= 0 && roadX < W) walkX(sz);
				else {
					// no road below or beside in view: go round the structure to the one above
					const side = sx + 4;
					for (let x = sx; x <= side; x++) open(x, sz);
					for (let z = sz; z >= Math.max(0, roadZ - 32); z--) for (const dx of [0, 1]) open(side + dx, z);
				}
			}
			if (landmark) {
				const back = kind === 'watchpost' || kind === 'sacredtree' || kind === 'bones' ? 2 : kind === 'oasis' ? -2 : kind === 'wreck' ? 3 : kind === 'caravanserai' ? 2 : 3;
				const side = kind === 'oasis' ? 3 : 0;
				giants.push({ x: cx + side + 0.5, z: cz - back + 0.5, r: landmark[1], kind: landmark[0], seed });
			}
			const noun = rng.pick(NAMES[kind]);
			const made = `${rng.pick(FIRST_PARTS.filter((f) => !noun.includes(f)))} ${noun}`;
			sites.push({ kind, name: real?.name ?? made, x: cx + useX + 0.5, z: cz + useZ + 0.5, key: `${gx},${gz}`, seed });
		}
	}
	// grade the land so every flattened site can be walked onto
	for (let pass = 0; pass < 8; pass++)
		for (let i = W; i < W * W - W; i++) elev[i] = Math.min(elev[i], Math.min(elev[i - 1], elev[i + 1], elev[i - W], elev[i + W]) + 0.5);
	return { sites, giants };
}

export interface SiteHost {
	trade(kind: 'smith' | 'alch'): void;
	spawnFoe(key: string, type: string, x: number, z: number): void;
	foesAlive(prefix: string): boolean;
	enterCavern(def: DungeonDef): void;
}

const SOUND: Partial<Record<SiteKind, string>> = {
	temple: 'bell', monastery: 'bell', stones: 'bell', sacredtree: 'bell', observatory: 'bell', lighthouse: 'bell',
	oasis: 'splash', waterhole: 'splash', spring: 'splash', lake: 'splash', pearls: 'splash', airbell: 'splash',
	cavern: 'stairs', tomb: 'stairs', mine: 'mine', sunken: 'splash', grove: 'mine',
	forge: 'fire', inn: 'fire', lodge: 'fire', caravanserai: 'fire', miners: 'fire', hut: 'fire',
	orchard: 'harvest', farm: 'harvest', windmill: 'harvest', fungusfarm: 'harvest', ring: 'harvest', fisher: 'splash',
	den: 'growl', arena: 'growl',
};

const LABEL: Record<SiteKind, string> = {
	oasis: 'Drink and rest at', waterhole: 'Drink at', watchpost: 'Climb', temple: 'Pray at', cavern: 'Enter', stones: 'Attune at',
	spring: 'Bathe in', hut: 'Knock at', lodge: 'Rest at', farm: 'Buy a meal at', nomads: 'Trade at', bones: 'Search', grove: 'Harvest',
	ring: 'Taste the caps of', forge: 'Temper your blade at', wreck: 'Salvage', graves: 'Search', logging: 'Lend a hand at',
	windmill: 'Visit', lighthouse: 'Climb', inn: 'Stop at', orchard: 'Pick fruit in', caravanserai: 'Rest within', tomb: 'Enter', mine: 'Enter',
	den: 'Disturb', arena: 'Step into', battlefield: 'Search', observatory: 'Look through', monastery: 'Train at', sacredtree: 'Make an offering at',
	fisher: 'Share a catch at', ruins: 'Search', icecamp: 'Search', pearls: 'Dive among', sunken: 'Enter', airbell: 'Breathe easy at',
	miners: 'Sit with', lake: 'Rest beside', fungusfarm: 'Harvest',
};
/** these may be used again on a later day; the rest are spent for good */
const DAILY = new Set<SiteKind>(['oasis', 'waterhole', 'spring', 'hut', 'lodge', 'farm', 'nomads', 'watchpost', 'logging', 'ring', 'windmill', 'lighthouse', 'inn', 'orchard', 'caravanserai', 'arena', 'fisher', 'airbell', 'miners', 'lake', 'fungusfarm']);
const DUNGEON_SITES = new Set<SiteKind>(['cavern', 'tomb', 'mine', 'sunken']);
const ALWAYS = new Set<SiteKind>(['hut', 'nomads', ...DUNGEON_SITES]);

/** fights begun at a site and not yet claimed; forgotten when the surroundings are rebuilt */
const challenged = new Set<string>();
export const resetSites = () => challenged.clear();

const caveTheme: Partial<Record<Look, Theme>> = { ash: 'fire', frost: 'ice', mire: 'water', crystal: 'cosmic', fungal: 'bio', highland: 'cave', desert: 'ruin' };

export function useSite(
	sites: Site[],
	px: number,
	pz: number,
	where: { look: Look; cellX: number; cellY: number; originX: number; originZ: number; layer?: 'deep' | 'sea' },
	host: SiteHost,
): { label: string; run: () => void } | null {
	const site = sites.find((s) => Math.hypot(s.x - px, s.z - pz) < 2.2);
	if (!site) return null;
	const id = `site:${S.world.seed}:${site.key}${DAILY.has(site.kind) ? `:${S.day}` : ''}`;
	if (!ALWAYS.has(site.kind) && (S.roadDone ?? []).includes(id)) return null;
	const fighting = challenged.has(id);
	if (fighting && host.foesAlive(`${id}:`)) return null;
	return {
		label: `[E] ${fighting ? 'Claim the spoils of' : LABEL[site.kind]} ${/^(the|The|Mount|Remains|Scars) /.test(site.name) ? '' : 'the '}${site.name}`,
		run: () => {
			audio.sfx(SOUND[site.kind] ?? 'rummage');
			const p = S.player;
			const rng = new RNG((Math.random() * 1e9) | 0);
			const heal = (share: number) => (p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * share)));
			const gold = (n: number) => {
				p.gold += n;
				audio.sfx('coin');
				ui.log(`+${n} gold.`, 'gold');
			};
			const loot = () => {
				const it = randomLoot(rng, Math.min(5, 1 + Math.floor(p.lvl / 3)));
				p.inv.push(it);
				ui.log(`You find: ${it.name}`, 'gold');
			};
			const xp = (n: number) => gainXp(p, n).forEach((m) => ui.log(m, 'gold'));
			const foes = (type: string, n: number) => {
				for (let i = 0; i < n; i++) host.spawnFoe(`${id}:${i}`, type, site.x + (i - 1) * 1.2, site.z + 2);
			};
			const rumour = () => (S.world.rumours.length ? rng.pick(S.world.rumours) : 'Nothing new under the sky.');
			switch (site.kind) {
				case 'cavern':
				case 'tomb':
				case 'mine':
				case 'sunken': {
					const theme: Theme = site.kind === 'tomb' ? 'crypt' : site.kind === 'sunken' ? 'water' : site.kind === 'mine' ? (where.look === 'ash' ? 'fire' : 'cave') : caveTheme[where.look] ?? 'cave';
					host.enterCavern({
						id: `wcave_${where.layer ?? ''}${site.key.replace(',', '_')}`,
						name: site.name,
						theme,
						diff: 1 + (site.seed % 4),
						floors: 1 + ((site.seed >>> 4) % 3),
						blurb: `The ${site.name}, found while walking.`,
						x: where.cellX,
						y: where.cellY,
						wildExit: { x: where.originX + site.x, z: where.originZ + site.z, layer: where.layer },
					});
					return;
				}
				case 'hut':
					host.trade('alch');
					return;
				case 'nomads':
					host.trade(rng.chance(0.5) ? 'smith' : 'alch');
					return;
				case 'oasis':
					advanceClock(60);
					heal(1);
					p.mp = maxMp(p);
					ui.log('Cool water and shade. You are restored.', 'good');
					break;
				case 'waterhole':
					heal(0.35);
					if (rng.chance(0.35)) {
						ui.log('You were not the only one thirsty.', 'bad');
						foes('wolf', 3);
					} else ui.log('The water is warm but sweet.', 'good');
					break;
				case 'watchpost': {
					advanceClock(20);
					const near = [...S.world.dungeons.filter((d) => !d.wildExit), ...S.world.settlements.filter((s) => !s.layer)]
						.map((e) => ({ name: e.name, dx: (e.x ?? 0) - where.cellX, dy: (e.y ?? 0) - where.cellY }))
						.filter((e) => e.dx || e.dy)
						.sort((a, b) => Math.hypot(a.dx, a.dy) - Math.hypot(b.dx, b.dy))
						.slice(0, 4);
					for (const e of near) ui.log(`You sight ${e.name}, ${`${e.dy < 0 ? 'north' : e.dy > 0 ? 'south' : ''}${e.dx < 0 ? 'west' : e.dx > 0 ? 'east' : ''}`}.`, 'info');
					xp(8);
					break;
				}
				case 'temple':
					heal(1);
					p.mp = maxMp(p);
					audio.sfx('levelup');
					ui.log('Silence answers. Your wounds close.', 'good');
					if (rng.chance(0.4)) loot();
					break;
				case 'stones':
					p.mp = maxMp(p);
					xp(20 + p.lvl * 4);
					ui.log('The stones hum an old measure. You understand a little more.', 'good');
					break;
				case 'spring':
					advanceClock(45);
					heal(1);
					ui.log('The heat soaks the ache out of you.', 'good');
					break;
				case 'lodge':
					advanceClock(300);
					heal(0.8);
					p.mp = maxMp(p);
					ui.log('A bunk, a stew and tall tales.', 'good');
					break;
				case 'farm':
					if (p.gold < 8) {
						ui.log('A meal is eight gold.', 'bad');
						return;
					}
					p.gold -= 8;
					heal(0.5);
					ui.log('Bread, cheese and cider.', 'good');
					break;
				case 'bones':
				case 'wreck':
					advanceClock(30);
					loot();
					gold(rng.int(20, 80));
					if (rng.chance(0.25)) foes('bandit', 2);
					break;
				case 'graves':
					gold(rng.int(30, 110));
					if (rng.chance(0.45)) {
						ui.log('Grave robbers take exception to competition.', 'bad');
						foes('bandit', 3);
					}
					break;
				case 'grove':
					gold(rng.int(40, 90));
					p.mp = maxMp(p);
					ui.log('You snap off singing shards.', 'good');
					break;
				case 'ring':
					if (rng.chance(0.65)) {
						heal(0.4);
						p.mp = maxMp(p);
						ui.log('Strange, bright and nourishing.', 'good');
					} else {
						p.hp = Math.max(1, p.hp - Math.round(maxHp(p) * 0.2));
						ui.log('That one was the wrong colour.', 'bad');
					}
					break;
				case 'forge': {
					const w = p.eq.weapon;
					if (!w?.dmg) {
						ui.log('You hold no blade to temper.', 'bad');
						return;
					}
					w.dmg = [w.dmg[0] + 1, w.dmg[1] + 1];
					ui.log(`${w.name} drinks the heat. Damage +1.`, 'gold');
					break;
				}
				case 'logging':
					advanceClock(120);
					gold(rng.int(18, 40));
					xp(10);
					break;
				case 'den':
				case 'arena': {
					if (!fighting) {
						challenged.add(id);
						const kind = where.layer ? 'spider' : site.kind === 'den' ? 'wolf' : 'bandit';
						foes(kind, site.kind === 'arena' ? 4 : 3);
						ui.log(site.kind === 'arena' ? 'The crowd of drifters roars. Fight!' : 'Something wakes.', 'bad');
						return;
					}
					challenged.delete(id);
					gold((site.kind === 'arena' ? 90 : 45) + p.lvl * 10);
					loot();
					xp(15);
					break;
				}
				case 'inn':
				case 'caravanserai':
					if (p.gold < 12) {
						ui.log('A bed and a meal cost twelve gold.', 'bad');
						return;
					}
					p.gold -= 12;
					advanceClock(420);
					heal(1);
					p.mp = maxMp(p);
					ui.log(`You rest well. At the common table: “${rumour()}”`, 'good');
					break;
				case 'windmill':
				case 'orchard':
				case 'fisher':
				case 'fungusfarm':
					advanceClock(30);
					heal(0.4);
					ui.log(site.kind === 'orchard' ? 'Ripe fruit, straight off the branch.' : site.kind === 'fisher' ? 'Smoked fish and a long story.' : site.kind === 'windmill' ? 'Warm bread from the miller.' : 'Thick mushroom broth.', 'good');
					break;
				case 'lighthouse':
					ui.log(`The keeper has watched much: “${rumour()}”`, 'info');
					xp(8);
					break;
				case 'observatory': {
					const mapped = S.underworld.treasureMaps;
					mapped.push({ id: `obs_${id}`, name: `Star-charted hoard of the ${site.name}`, wx: where.cellX + rng.int(-3, 3), wy: where.cellY + rng.int(-3, 3), found: false, region: S.world.name, clue: `Seen through the lens of the ${site.name}.` });
					ui.log('The lens finds a glint far off. You mark a buried hoard on your maps.', 'gold');
					xp(15);
					break;
				}
				case 'monastery':
					if (p.gold < 40) {
						ui.log('The brothers ask forty gold for instruction.', 'bad');
						return;
					}
					p.gold -= 40;
					advanceClock(360);
					xp(35 + p.lvl * 6);
					heal(1);
					ui.log('Dawn drills and quiet study.', 'good');
					break;
				case 'sacredtree':
					if (p.gold < 20) {
						ui.log('The branches expect a gift of twenty gold.', 'bad');
						return;
					}
					p.gold -= 20;
					p.attrs.end++;
					ui.log('Sap-light settles in your chest. END +1.', 'gold');
					break;
				case 'battlefield':
				case 'ruins':
				case 'icecamp':
					advanceClock(30);
					loot();
					if (rng.chance(0.5)) gold(rng.int(25, 70));
					if (rng.chance(0.3)) foes(where.layer || site.kind === 'battlefield' ? 'skeleton' : 'wolf', 2);
					break;
				case 'pearls':
					advanceClock(60);
					gold(rng.int(60, 140));
					if (rng.chance(0.35)) {
						ui.log('The shells had a guardian.', 'bad');
						foes('spider', 2);
					} else ui.log('You come up with a fistful of pearls.', 'good');
					break;
				case 'airbell':
					heal(0.7);
					host.trade('alch');
					break;
				case 'miners':
					p.mp = Math.min(maxMp(p), p.mp + 15);
					heal(0.3);
					ui.log(`The miners share their fire: “${rumour()}”`, 'good');
					break;
				case 'lake':
					advanceClock(60);
					heal(0.6);
					p.mp = maxMp(p);
					ui.log('The water holds the crystal light without a ripple.', 'good');
					break;
			}
			S.roadDone = [...(S.roadDone ?? []).slice(-300), id];
			save();
		},
	};
}
