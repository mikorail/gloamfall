import { makeVista } from '../vista';
import { MEGA, genMega, megaNear, type MegaKind } from '../mega';
import { lookAt } from '../looks';
import { genomeOf } from '../genesis';
import { WILD_SCALE } from '../wilderness';
import { squatters } from '../lairs';
import { stepTaken } from '../tutorial';
import { pastOf } from '../ruins';
import { audio } from '../audio';
import { genDungeon } from '../dungeon';
import { dungeonMiniPlot } from '../sandbox_plus';
import { genInterior, type InteriorType } from '../interior';
import { companionBanter } from '../people';
import { dressInterior } from '../rooms';
import { hash } from '../rng';
import { S, advanceClock,dstate,save } from '../state';
import { T, type DungeonDef } from '../types';
import { ui, h } from '../ui';
import { genArena, genSewer,genShipBoard,genSkyworld,genUnderwater } from '../underworld';
import type { Game } from '../game';

export const areasMethods = {
	loadSewer(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const sw = genSewer(this.curSettlement().seed);
		this.map = sw.map;
		this.meta = new Map();
		audio.ambience(true);
		audio.music('dungeon');
		this.view.build(this.map);
		this.px = sw.spawn.x + 0.5;
		this.pz = sw.spawn.y + 0.5;
		this.py = 0;
		this.vy = 0;
		this.spawnNpc('Speaker Noctis', 'thieves', 'assassin', 7.5, 17.5, false);
		this.spawnNpc('Whisperer Vex', 'thieves', 'mage_npc', 28.5, 17.5, false);
		this.spawnChest(18.5, 0, 29.5, `sewer:${S.settlementId}`, Math.max(2, S.player.lvl), false, hash('sewchest', S.settlementId), undefined, true);
		this.spawnMonster({ i: 1, kind: 'monster', x: 18, y: 12, type: 'rat', level: S.player.lvl }, 'sew:1', 'water');
		this.spawnMonster({ i: 2, kind: 'monster', x: 18, y: 22, type: 'drowned', level: S.player.lvl }, 'sew:2', 'water');
		this.syncCompanions();
		ui.log('You descend into the City Sewers. West: Ashen Hand Sanctuary · East: Veiled Conclave · South: Smuggler Vault.', 'info');
		this.refreshHud();
	},

	loadSkyworld(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const sk = genSkyworld(S.world.seed + S.day);
		this.map = sk.map;
		this.meta = new Map();
		audio.ambience(false);
		audio.music('town');
		this.view.build(this.map);
		this.px = sk.spawn.x + 0.5;
		this.pz = sk.spawn.y + 0.5;
		this.py = this.elevAt(this.px, this.pz);
		this.vy = 0;
		this.spawnMonster({ i: 1, kind: 'monster', x: 22, y: 22, type: 'harpy', level: S.player.lvl }, 'sky:1', 'ice');
		this.spawnMonster({ i: 2, kind: 'monster', x: 34, y: 22, type: 'wyvern', level: S.player.lvl + 1 }, 'sky:2', 'ice');
		this.spawnMonster({ i: 3, kind: 'monster', x: 22, y: 10, type: 'drake', boss: true, bossName: 'Sky-Sovereign Drake', level: S.player.lvl + 2 }, 'sky:3', 'fire');
		this.spawnMonster({ i: 4, kind: 'monster', x: 22, y: 34, type: 'skywisp', level: S.player.lvl }, 'sky:4', 'ice');
		this.spawnChest(34.5, 1.5, 22.5, `skychest:${S.day}`, S.player.lvl + 2, false, hash('skyc', S.day), undefined, true);
		this.syncCompanions();
		ui.log('You step onto the Floating Sky-Islands above the clouds! Watch for Harpies, Wyverns, and Shadow Drakes!', 'gold');
		this.refreshHud();
	},

	loadUnderwater(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const uw = genUnderwater(this.curSettlement().seed);
		this.map = uw.map;
		this.meta = new Map();
		audio.ambience(true);
		audio.music('dungeon');
		this.view.build(this.map);
		this.px = uw.spawn.x + 0.5;
		this.pz = uw.spawn.y + 0.5;
		this.py = this.elevAt(this.px, this.pz);
		this.vy = 0;
		this.spawnMonster({ i: 1, kind: 'monster', x: 16, y: 16, type: 'shark', level: S.player.lvl }, 'uw:1', 'water');
		this.spawnMonster({ i: 2, kind: 'monster', x: 24, y: 24, type: 'drowned', level: S.player.lvl }, 'uw:2', 'water');
		this.spawnMonster({ i: 3, kind: 'monster', x: 20, y: 20, type: 'kraken', boss: true, bossName: 'Reef Kraken', level: S.player.lvl + 1 }, 'uw:3', 'water');
		this.spawnChest(20.5, 0, 21.5, `uwchest:${S.day}`, S.player.lvl + 2, false, hash('uwc', S.day), undefined, false);
		this.syncCompanions();
		ui.log('You dive beneath the waves into the Coral Reefs & Drowned Ruins! Watch your breath (or cast Water Breathing).', 'info');
		this.refreshHud();
	},

	loadShipBoard(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const sb = genShipBoard();
		this.map = sb.map;
		this.meta = new Map();
		audio.ambience(false);
		audio.music('dungeon');
		this.view.build(this.map);
		this.px = sb.spawn.x + 0.5;
		this.pz = sb.spawn.y + 0.5;
		this.py = 0.5;
		this.vy = 0;
		this.yaw = -Math.PI / 2;
		this.spawnMonster({ i: 1, kind: 'monster', x: 20, y: 7, type: 'bandit', bossName: 'Pirate Raider', level: S.player.lvl }, 'sh:1', 'cave');
		this.spawnMonster({ i: 2, kind: 'monster', x: 20, y: 12, type: 'bandit', bossName: 'Pirate Quartermaster', level: S.player.lvl }, 'sh:2', 'cave');
		this.spawnMonster({ i: 3, kind: 'monster', x: 23, y: 10, type: 'orc', boss: true, bossName: 'Captain Blackfin', level: S.player.lvl + 1 }, 'sh:3', 'cave');
		this.spawnChest(23.5, 0.5, 13.5, `shchest:${S.day}`, S.player.lvl + 1, false, hash('shc', S.day), undefined, true);
		this.syncCompanions();
		ui.log('Gangplanks locked! Cross the planks and take the pirate ship!', 'gold');
		this.refreshHud();
	},

	loadArena(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const ar = genArena();
		this.map = ar.map;
		this.meta = new Map();
		audio.ambience(false);
		audio.music('dungeon');
		this.view.build(this.map);
		this.px = ar.spawn.x + 0.5;
		this.pz = ar.spawn.y + 0.5;
		this.py = 0;
		this.vy = 0;
		const tier = S.underworld.arenaWins;
		const foes = ['bandit', 'orc', 'ogre', 'wyvern', 'frostgiant', 'lich'];
		const fType = foes[Math.min(foes.length - 1, tier)];
		this.spawnMonster({ i: 1, kind: 'monster', x: 11, y: 6, type: fType, boss: tier >= 2, bossName: `Arena Champion #${tier + 1}`, level: S.player.lvl + Math.floor(tier / 2) }, `ar:${tier}`, 'ruin');
		this.syncCompanions();
		ui.log(`The crowd roars! Defeat Arena Champion #${tier + 1} for glory and gold!`, 'gold');
		this.refreshHud();
	},

	pitchCampfire(this: Game): void {
		const tx = Math.floor(this.px);
		const tz = Math.floor(this.pz);
		const idx = tz * this.map.w + tx;
		if (this.map.t[idx] === T.GRASS || this.map.t[idx] === T.PATH || this.map.t[idx] === T.FLOOR) {
			this.map.t[idx] = T.CAMPFIRE;
			audio.sfx('cast');
			this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate);
			ui.log('You pitch a glowing 3D campfire! Press [E] on it to cook or rest.', 'gold');
		} else {
			ui.log('Find clear ground to pitch a campfire.', 'bad');
		}
		this.resume();
	},

	loadMega(this: Game, kind: MegaKind, district = 0): void {
		this.clearEntities();
		const set = this.curSettlement();
		const d = genMega(kind, S.settlementId, district);
		this.floor = null;
		this.wild = null;
		this.inside = null;
		this.megaBack = null;
		this.mega = { kind, district, label: d.label };
		this.map = d.map;
		this.meta = d.meta;
		audio.ambience(kind === 'cave');
		audio.music(kind === 'cave' ? 'dungeon' : 'town');
		this.view.layer = kind === 'cave' ? 'deep' : kind === 'sky' ? 'sky' : undefined;
		const look = lookAt(S.world, set.x, set.y, set.climate);
		this.view.genome = genomeOf(S.world.seed, look, set.layer);
		this.view.vista = makeVista(S.world, {
			x: set.x, y: set.y, originX: set.x * WILD_SCALE - d.map.w / 2, originZ: set.y * WILD_SCALE - d.map.h / 2,
			w: d.map.w, h: d.map.h, look, climate: set.climate, layer: this.view.layer, seed: set.seed, giants: d.giants,
		});
		this.view.build(d.map, set.climate, S.worldSim.genre, S.stealth.extinguished);
		this.px = d.spawn.x;
		this.pz = d.spawn.z;
		this.py = 0;
		this.vy = 0;
		this.yaw = d.spawn.yaw;
		for (const n of d.npcs) this.spawnNpc(n.name, n.role, n.sprite, n.x, n.z, n.wander);
		const theme = kind === 'cave' ? 'cave' : kind === 'machine' ? 'fire' : 'ruin';
		d.foes.forEach((f, i) => {
			const key = `mg:${S.settlementId}:${kind}:${district}:${i}`;
			if (!this.isGone(key)) this.spawnMonster({ i, kind: 'monster', x: f.x, y: f.z, type: f.type, boss: f.boss, bossName: f.bossName, level: Math.max(1, S.player.lvl + (f.boss ? 2 : 0)) }, key, theme);
		});
		d.chests.forEach((c, i) => {
			const key = `mgc:${S.settlementId}:${kind}:${district}:${i}`;
			this.spawnChest(c.x, 0, c.z, key, S.player.lvl + c.bonus, !!S.looted?.includes(key), hash(key), undefined, true);
		});
		this.syncCompanions();
		ui.log(`${d.label}. ${MEGA[kind].blurb}`, 'gold');
		this.refreshHud();
	},

	/** the signpost in town: which great work to set out for */
	chooseMega(this: Game): void {
		const set = this.curSettlement();
		ui.panel(
			(b) => {
				b.append(
					h('h2', null, `Great works near ${set.name}`),
					...megaNear(set.id, set.kind).map((kind, i) =>
						h('div', { class: 'row' },
							h('div', { class: 'n' }, h('div', null, MEGA[kind].name), h('div', { class: 'd' }, `${MEGA[kind].blurb} (${1 + i} hour${i ? 's' : ''} on foot)`)),
							h('button', { onclick: () => { ui.close(); advanceClock(60 * (1 + i)); this.loadMega(kind); } }, 'Set out'),
						),
					),
					h('div', { class: 'foot' }, h('button', { onclick: () => ui.close() }, 'Stay')),
				);
			},
			{ onClose: () => this.resume() },
		);
	},

	loadInterior(this: Game, type: InteriorType, key = ''): void {
		this.clearEntities();
		const set = this.curSettlement();
		const hr = S.clock / 60;
		const it = genInterior(type, `${S.settlementId}:${key}`, set.kind, hr, this.curWeather.shelter);
		dressInterior(it, S.world.cultures.find((c) => c.id === set.cultureId), `${S.settlementId}:${type}:${key}`);
		this.floor = null;
		this.wild = null;
		this.inside = type;
		this.insideKey = key || type;
		this.map = it.map;
		this.meta = new Map();
		audio.ambience(false);
		this.view.build(this.map);
		this.px = it.exit.x + 0.5;
		this.py = 0;
		this.vy = 0;
		this.pz = it.exit.y - 0.5;
		this.yaw = 0;
		for (const n of it.npcs) this.spawnNpc(n.name, n.role, n.sprite, n.x, n.z, n.wander);
		// Burglary target chest inside townsman houses!
		if (type === 'house') {
			this.spawnChest(9.5, 0, 2.5, `house:${S.settlementId}:${key}`, Math.max(1, S.player.lvl), false, hash('house', S.settlementId, key, S.day), undefined, true);
		}
		this.refreshHud();
	},

	// ---------- dungeon loading ----------
	loadDungeon(this: Game, id: string, floor: number, arrive: 'top' | 'bottom'): void {
		stepTaken('delve');
		const def = S.world.dungeons.find((d) => d.id === id) ?? S.world.dungeons[0];
		this.clearEntities();
		this.inside = null;
		this.wild = null;
		this.wildReturn = null;
		// the people living nearest give the place its taste in rooms
		const nearest = S.world.settlements.filter((s) => !s.layer).sort((a, b) => Math.hypot(a.x - (def.x ?? 0), a.y - (def.y ?? 0)) - Math.hypot(b.x - (def.x ?? 0), b.y - (def.y ?? 0)))[0];
		const fd = genDungeon(def, floor, S.world.cultures.find((c) => c.id === nearest?.cultureId)?.sphere);
		this.floor = fd;
		this.map = fd.map;
		this.meta = new Map();
		const ek = `${def.id}:${floor}`;
		this.explored[ek] ??= new Uint8Array(fd.map.w * fd.map.h);
		this.map.explored = this.explored[ek];
		S.loc = { kind: 'dungeon', id: def.id, floor };

		const st = dstate(def.id);
		for (const k of st.unlocked ?? []) {
			const [fl, idx] = k.split(':').map(Number);
			if (fl === floor) this.map.t[idx] = T.FLOOR;
		}
		for (const k of st.secrets ?? []) {
			const [fl, idx] = k.split(':').map(Number);
			if (fl === floor) this.map.t[idx] = T.FLOOR;
		}
		for (const k of st.traps ?? []) {
			const [fl, idx] = k.split(':').map(Number);
			if (fl === floor) this.map.t[idx] = T.FLOOR;
		}
		for (const k of st.levers ?? []) {
			const [fl, idx] = k.split(':').map(Number);
			if (fl === floor) {
				const targets = fd.leverLinks[idx] ?? [];
				for (const pIdx of targets) this.map.t[pIdx] = T.FLOOR;
			}
		}

		audio.ambience(true);
		audio.music('dungeon');
		this.view.build(this.map);

		for (const e of fd.ents) {
			const key = `${floor}:${e.i}`;
			if (e.kind === 'monster') {
				// a beast someone is still hunting is back in its lair even if it was beaten before
				if (st.killed.includes(key) && !(e.boss && S.quests.some((q) => q.kind === 'hunt' && !q.done && q.dungeon === def.id))) continue;
				this.spawnMonster(e, key, def.theme);
			} else {
				this.spawnChest(e.x + 0.5, e.elev ?? 0, e.y + 0.5, key, e.level, st.opened.includes(key), hash(def.id, floor, e.i), undefined, !!e.locked && !st.opened.includes(key));
			}
		}
		if (st.cleared !== undefined) {
			const moved = squatters(fd.ents, floor, S.day - st.cleared).filter((s) => !st.killed.includes(s.key));
			for (const s of moved) this.spawnMonster(s.ent, s.key, def.theme);
			if (moved.length && floor === 0) ui.log('Others have moved in since you were here.', 'bad');
		}
		this.placeCaptive();
		this.lit = fd.puzzle?.kind === 'lights' ? fd.puzzle.marks.map(Boolean) : [];
		this.rockfall = null;
		if (fd.shape) ui.log(fd.shape === 'flooded' ? 'Water stands in the halls here.' : fd.shape === 'library' ? 'Shelves on shelves, in rows: a buried library.' : 'The roof groans. This floor is coming down.', 'info');
		if (floor === def.floors - 1) {
			for (const q of S.quests) {
				if ((q.kind === 'retrieve' || q.kind === 'main') && q.dungeon === def.id && !q.done) {
					const key = `q:${q.id}`;
					const be = this.elevAt(fd.bossRoom.x + 0.5, fd.bossRoom.y + 0.5);
					this.spawnChest(fd.bossRoom.x + 0.5, be, fd.bossRoom.y + 0.5, key, 0, st.opened.includes(key), 1, q.id, false);
				}
			}
		}
		if (fd.puzzle && st.opened.includes(`puzzle:${floor}`)) this.rewardPuzzle(false);
		this.runes = 0;
		if (floor === 0) {
			const past = pastOf(def);
			if (def.id.startsWith('rf_ruin_') && past.length) ui.log(past[past.length - 1], 'info');
		}
		const from = arrive === 'top' ? fd.up : fd.down ?? fd.up;
		const spot = this.adjacentFloor(from.x, from.y);
		this.px = spot.x + 0.5;
		this.pz = spot.y + 0.5;
		this.py = this.elevAt(this.px, this.pz);
		this.vy = 0;
		this.yaw = Math.atan2(-(spot.x - from.x), -(spot.y - from.y));
		this.syncCompanions();
		if (S.companions.length && Math.random() < 0.5) ui.log(companionBanter(S.companions[0], 'dungeon', def.name), 'info');
		this.refreshHud();
		save();
	},

	adjacentFloor(this: Game, x: number, y: number): { x: number; y: number } {
		const { w, t } = this.map;
		for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
			const k = t[(y + dy) * w + x + dx];
			if (k === T.FLOOR || k === T.ICE || k === T.BRIDGE) return { x: x + dx, y: y + dy };
		}
		return { x, y };
	},

	stairs(this: Game, dir: 'up' | 'down'): void {
		if (S.loc.kind !== 'dungeon') return;
		const { id, floor } = S.loc;
		audio.sfx('stairs');
		if (dir === 'down') {
			this.loadDungeon(id, floor + 1, 'top');
			ui.log('You descend deeper.', 'info');
		} else if (floor === 0) {
			const exit = S.world.dungeons.find((d) => d.id === id)?.wildExit;
			if (exit) {
				advanceClock(10);
				S.loc = { kind: 'town', settlementId: S.settlementId };
				this.wildLayer = exit.layer;
				this.loadWilderness(exit.x, exit.z + 0.5);
				save();
				ui.log('You climb out of the cavern.', 'info');
				return;
			}
			advanceClock(120);
			this.loadTown(id);
			ui.log('You emerge into daylight.', 'info');
		} else {
			this.loadDungeon(id, floor - 1, 'bottom');
			ui.log('You climb back up.', 'info');
		}
	},

	/** Milestone #22: Enter a Multi-Genre Legacy Dungeon directly */
	enterCustomDungeon(this: Game, def: DungeonDef): void {
		if (!S.world.dungeons.some((d) => d.id === def.id)) S.world.dungeons.push(def);
		const plot = dungeonMiniPlot(def.id, S.world.seed);
		ui.log(`DUNGEON STORY — ${plot.title}: ${plot.intro}`, 'gold');
		this.loadDungeon(def.id, 0, 'top');
	},
};
