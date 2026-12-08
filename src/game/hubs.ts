import { genPrisonMap } from '../empire';
import { recordLegend } from '../sandbox_plus';
import { genSiegeMap, genStrongholdMap } from '../stronghold';
import { S } from '../state';
import { type Theme } from '../types';
import { ui } from '../ui';
import type { Game } from '../game';
const lazyStrongholdEmpireScreen = (...args: Parameters<typeof import('../mega_screens').strongholdEmpireScreen>) => void import('../mega_screens').then((m) => m.strongholdEmpireScreen(...args));
const lazyCosmosStarMapScreen = (...args: Parameters<typeof import('../mega_screens').cosmosStarMapScreen>) => void import('../mega_screens').then((m) => m.cosmosStarMapScreen(...args));

export const hubsMethods = {
	openEmpireHub(this: Game): void {
		lazyStrongholdEmpireScreen(
			() => {
				this.clearEntities();
				const sh = genStrongholdMap(S.stronghold);
				this.map = sh.map;
				this.meta = new Map();
				this.px = sh.spawn.x + 0.5;
				this.pz = sh.spawn.y + 0.5;
				this.py = 0;
				this.view.build(this.map, this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				ui.log(`Entered your 3D Stronghold: ${S.stronghold.name}!`, 'gold');
				this.refreshHud();
			},
			() => {
				this.clearEntities();
				const sg = genSiegeMap(this.curSettlement());
				this.map = sg.map;
				this.meta = new Map();
				this.px = sg.spawn.x + 0.5;
				this.pz = sg.spawn.y + 0.5;
				this.py = 0;
				this.view.build(this.map, this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
				this.spawnMonster({ i: 0, kind: 'monster', x: sg.commanderPos.x, y: sg.commanderPos.y, type: 'field_boss', boss: true, bossName: 'Siege Commander', level: Math.max(2, S.player.lvl + 1) }, 'siege_cmd', 'ruin', 1.45);
				sg.enemySpawns.forEach((sp, i) => {
					this.spawnMonster({ i: i + 1, kind: 'monster', x: sp.x, y: sp.y, type: 'bandit', level: Math.max(1, S.player.lvl) }, `siege_${i}`, 'ruin');
				});
				ui.log(`LIVE 3D CITY SIEGE! Breach the line or stealth-assassinate the Siege Commander!`, 'gold');
				this.refreshHud();
			},
			() => {
				this.clearEntities();
				const pr = genPrisonMap();
				this.map = pr.map;
				this.meta = new Map();
				this.px = pr.spawn.x + 0.5;
				this.pz = pr.spawn.y + 0.5;
				this.py = 0;
				this.view.build(this.map, 'temperate', S.worldSim.genre, S.stealth.extinguished);
				ui.log('3D PRISON BREAK! Pick the cell door or slip down the secret sewer hatch!', 'bad');
				this.refreshHud();
			},
			() => {
				S.empire.abyssFloor++;
				if (S.empire.abyssFloor > S.empire.abyssBest) S.empire.abyssBest = S.empire.abyssFloor;
				this.enterCustomDungeon({
					id: `abyss_${S.empire.abyssFloor}`,
					name: `Chalice Abyss — Floor ${S.empire.abyssFloor}`,
					theme: (['crypt', 'fire', 'ice', 'cosmic', 'cyber'] as Theme[])[S.empire.abyssFloor % 5],
					diff: Math.min(5, 1 + Math.floor(S.empire.abyssFloor / 2)),
					floors: 2,
					blurb: 'Infinite descending Chalice Abyss with escalating modifiers.',
					unique: true,
				});
			},
			() => this.refreshHud(),
		);
	},

	openCosmosHub(this: Game): void {
		lazyCosmosStarMapScreen(
			(_starIdx, genre) => {
				S.worldSim.genre = genre;
				recordLegend(S.sandboxPlus, S.day, `Piloted to ${genre.toUpperCase()} Star-World`, 'Crossed the Solar System Star-Map.');
				this.loadTown();
			},
			(layer) => {
				if (layer === 'underdark') this.loadSewer();
				else if (layer === 'stratosphere') this.loadSkyworld();
				else if (layer === 'abyssal') this.loadUnderwater();
				else this.loadTown();
			},
			() => {
				const f = S.cosmos.megaDungeonFloor;
				S.cosmos.megaDungeonFloor = Math.min(100, f + 1);
				this.enterCustomDungeon({
					id: `mega_${f}`,
					name: `Continental Mega-Dungeon — Stratum ${f}/100`,
					theme: (['ruin', 'crypt', 'steam', 'bio', 'cosmic'] as Theme[])[f % 5],
					diff: Math.min(5, 1 + Math.floor(f / 20)),
					floors: 2,
					blurb: `Stratum ${f} of the 100-Floor World-Tree Mega-Dungeon.`,
					unique: true,
				});
			},
			() => this.refreshHud(),
		);
	},
};
