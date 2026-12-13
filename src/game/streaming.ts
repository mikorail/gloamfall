import { townName } from '../npc';
// What lives in the wild stays put while the window on it moves: carried across each redraw, and
// newcomers appear only in country that was not shown before.
import { pickDeepCreature } from '../ecology';
import { localName, type NpcRole } from '../npc';
import { fenced } from '../outposts';
import { RNG, hash } from '../rng';
import type { RoadLine } from '../roadlife';
import { S } from '../state';
import { isSolid } from '../types';
import { WILD_SCALE, WILD_WIN, type WildChunkData } from '../wilderness';
import type { Game } from '../game';

/** side of the world squares that decide who is about */
const PATCH = 32;
/** newcomers are placed no nearer the rim than this */
const RIM = 3;

const inside = (x: number, z: number) => x >= 1 && z >= 1 && x < WILD_WIN - 1 && z < WILD_WIN - 1;

/** everything alive in a window, held while the next one is built */
interface Living {
	ox: number;
	oz: number;
	monsters: Game['monsters'];
	npcs: Game['npcs'];
	chests: Game['chests'];
	projs: Game['projs'];
	fx: Game['fx'];
	dying: Game['dying'];
	companions: Game['compActors'];
	tracks: Game['tracks'];
	trust: Game['beastTrust'];
	roads: ReturnType<Game['roads']['release']>;
	fauna: ReturnType<Game['fauna']['release']>;
}

export const streamingMethods = {
	/** lifts everything alive out of the game, so that clearing the old window leaves it be */
	takeLiving(this: Game): Living {
		const taken: Living = {
			ox: this.wild!.ox,
			oz: this.wild!.oz,
			monsters: this.monsters,
			npcs: this.npcs,
			chests: this.chests,
			projs: this.projs,
			fx: this.fx,
			dying: this.dying,
			companions: this.compActors,
			tracks: this.tracks,
			trust: this.beastTrust,
			roads: this.roads.release(),
			fauna: this.fauna.release(),
		};
		this.monsters = [];
		this.npcs = [];
		this.chests = [];
		this.projs = [];
		this.fx = [];
		this.dying = [];
		this.compActors = [];
		this.tracks = [];
		return taken;
	},

	/** sets them down in the new window, `dx`,`dz` along; whatever fell outside it is let go */
	restoreLiving(this: Game, held: Living, dx: number, dz: number): void {
		const move = (s: { position: { x: number; z: number } }) => {
			s.position.x += dx;
			s.position.z += dz;
		};
		const carry = <A extends { x: number; z: number; sprite: Parameters<Game['view']['removeSprite']>[0] }>(list: A[]): A[] =>
			list.filter((a) => {
				a.x += dx;
				a.z += dz;
				move(a.sprite);
				if (inside(a.x, a.z)) return true;
				this.view.removeSprite(a.sprite);
				return false;
			});
		this.monsters = carry(held.monsters);
		// a blow being wound up was aimed at ground that has since moved
		for (const m of this.monsters) m.telegraph = undefined;
		this.npcs = carry(held.npcs);
		for (const n of this.npcs) {
			n.hx += dx;
			n.hz += dz;
			n.tx += dx;
			n.tz += dz;
			if (n.homeX !== undefined) n.homeX += dx;
			if (n.homeZ !== undefined) n.homeZ += dz;
			n.path = undefined;
		}
		this.chests = carry(held.chests);
		this.projs = carry(held.projs);
		this.tracks = carry(held.tracks);
		// companions keep up however far they have lagged
		for (const c of held.companions) {
			c.x += dx;
			c.z += dz;
			move(c.sprite);
		}
		this.compActors = held.companions;
		for (const f of [...held.fx, ...held.dying]) move(f.sprite);
		this.fx = held.fx;
		this.dying = held.dying;
		this.beastTrust = held.trust;
	},

	/** a creature killed or taken stays gone for the rest of the day */
	markGone(this: Game, key: string): void {
		S.slain = [...(S.slain ?? []).filter((k) => k.startsWith(`${S.day}|`)).slice(-300), `${S.day}|${key}`];
	},

	isGone(this: Game, key: string): boolean {
		return !!S.slain?.includes(`${S.day}|${key}`);
	},

	/**
	 * Roaming beasts, field bosses, travellers and grazing herds. Each patch of the world decides its own for
	 * the day, so the same country holds the same company however the window lies over it.
	 */
	spawnWild(this: Game, wc: WildChunkData, lines: RoadLine[], shift: { dx: number; dz: number } | null): void {
		const night = S.clock < 360 || S.clock > 1170;
		const layer = this.wildLayer;
		const types = layer === 'deep' ? ['spider', 'goblin', 'skeleton'] : layer === 'sea' ? ['spider', 'skeleton', 'bandit'] : wc.climate === 'frost' ? ['wolf', 'frostgiant', 'bandit'] : wc.climate === 'ash' ? ['imp', 'orc', 'bandit'] : ['wolf', 'bandit', 'goblin', 'spider'];
		const travellers: [string, NpcRole, string][] = [
			['Caravan Master', 'smith', 'merchant'],
			['Caravan Escort Guard', 'guard', 'knight'],
			['Wandering Pilgrim', 'traveller', 'priest'],
			['Forest Ranger', 'traveller', 'ranger'],
			['Roadside Bard', 'bard', 'bard'],
		];
		const within = (x: number, z: number) => x >= RIM && z >= RIM && x < WILD_WIN - RIM && z < WILD_WIN - RIM;
		/** not on show before this redraw */
		const fresh = (x: number, z: number) => !shift || !within(x - shift.dx, z - shift.dz);
		const free = (x: number, z: number) => within(x, z) && fresh(x, z) && !isSolid(this.map.t[z * WILD_WIN + x]);
		const far = (x: number, z: number, d: number) => !!shift || Math.hypot(x - this.px, z - this.pz) >= d;
		const offRoad = (x: number, z: number) => lines.every((l) => Math.abs((l.axis === 'x' ? z : x) - l.at) >= 5);
		const nearTown = (x: number, z: number) => S.world.settlements.some((s) => s.layer === layer && Math.hypot(s.x * WILD_SCALE - wc.ox - x, s.y * WILD_SCALE - wc.oz - z) < 34);
		const elevOf = (x: number, z: number) => this.map.elev?.[z * WILD_WIN + x] ?? 0;
		const absent = (key: string) => !this.isGone(key) && !this.monsters.some((m) => m.key === key);

		for (let gz = Math.floor(wc.oz / PATCH); gz * PATCH < wc.oz + WILD_WIN; gz++) {
			for (let gx = Math.floor(wc.ox / PATCH); gx * PATCH < wc.ox + WILD_WIN; gx++) {
				const draw = (what: string) => {
					const rng = new RNG(hash('wild', what, layer ?? '', this.wildDepth, gx, gz, S.day));
					const x = gx * PATCH + rng.int(2, PATCH - 3) - wc.ox;
					const z = gz * PATCH + rng.int(2, PATCH - 3) - wc.oz;
					return { rng, x, z };
				};

				// few beasts, fewer by day, and none on the doorstep of a town
				const beast = draw('beast');
				if (beast.rng.chance(night ? 0.4 : 0.25)) {
					const { rng, x, z } = beast;
					const key = `wmob:${gx},${gz}`;
					if (free(x, z) && far(x, z, 15) && offRoad(x, z) && !nearTown(x, z) && !fenced(wc.ox + x, wc.oz + z) && absent(key)) {
						const at = { i: 0, kind: 'monster' as const, x, y: z, elev: elevOf(x, z) };
						const deep = layer ? null : pickDeepCreature(rng, wc.climate);
						if (!layer && rng.chance(S.worldSim.genre !== 'fantasy' ? 0.55 : 0.35)) {
							const nmsSeed = hash(gx, gz, S.worldSim.planetIdx);
							const kin = this.view.genome!.fauna;
							this.spawnMonster({ ...at, type: `nms:${S.worldSim.genre}:${nmsSeed}`, bossName: `Feral ${kin[Math.abs(nmsSeed) % kin.length].name}`, level: Math.max(1, S.player.lvl) }, key, 'cave');
						} else if (deep) {
							this.spawnMonster({ ...at, type: deep.baseType, bossName: `${deep.name} (${deep.era})`, level: Math.max(1, S.player.lvl) }, key, 'cave', deep.scale);
						} else {
							this.spawnMonster({ ...at, type: rng.pick(types), level: Math.max(0, S.player.lvl - 1) }, key, 'cave');
						}
					}
				}

				// now and then a roaming field boss
				const boss = draw('boss');
				if (boss.rng.chance(night ? 0.03 : 0.01)) {
					const { x, z } = boss;
					const key = `fboss:${gx},${gz}`;
					if (free(x, z) && far(x, z, 15) && offRoad(x, z) && !nearTown(x, z) && !fenced(wc.ox + x, wc.oz + z) && absent(key)) {
						this.spawnMonster({ i: 99, kind: 'monster', x, y: z, elev: elevOf(x, z), type: 'field_boss', boss: true, bossName: 'Mounted Dusk Knight (Field Boss)', level: Math.max(2, S.player.lvl + 1) }, key, 'ruin', 1.55);
					}
				}

				// friendly folk on foot; the roads already carry their own traffic
				const folk = draw('folk');
				if (folk.rng.chance(0.22)) {
					const { rng, x, z } = folk;
					const [nm, role, spr] = rng.pick(travellers);
					if (free(x, z)) this.spawnNpc(`${townName(`road:${gx},${gz}`)} (${nm})`, role, spr, x + 0.5, z + 0.5, true);
				}

				// a grazing herd for the hunters to follow
				const herd = draw('herd');
				if (herd.rng.chance(0.2)) {
					for (let h = 0; h < 3; h++) {
						const x = herd.x + (h - 1) * 2;
						const z = herd.z + (h % 2);
						const key = `herd:${gx},${gz}:${h}`;
						if (!free(x, z) || !far(x, z, 8) || !absent(key)) continue;
						this.spawnMonster({ i: 60 + h, kind: 'monster', x, y: z, elev: elevOf(x, z), type: 'boar', bossName: 'Wild Herd Boar', level: 0 }, key, 'cave');
						// grazing animals leave you be unless struck
						this.monsters[this.monsters.length - 1].pacified = true;
					}
				}
			}
		}
	},
};
