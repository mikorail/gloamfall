import { sin } from '../faith';
import { stepTaken } from '../tutorial';
import { banishedFrom } from '../lawcraft';
import { freeze } from '../seasons';
import { fishAtWater } from '../activities';
import { audio, setMusicGenre, setTownTune } from '../audio';
import { discoverWildFlora, discoverWildSpecies } from '../cyclesim';
import { fellTreeWood, forageFlora } from '../ecology';
import { randomLoot, nextUid } from '../items';
import { GENRE_PROFILES } from '../multigenre';
import { travelHours, type TravelMode,type TravelPace } from '../overworld';
import { maxHp, maxMp,weaponOf } from '../player';
import { genomeOf, treeAt } from '../genesis';
import { type RoadLine } from '../roadlife';
import { makeVista } from '../vista';
import { RNG, hash } from '../rng';
import { S, advanceClock,save } from '../state';
import { T, isSolid,type Settlement } from '../types';
import { ui } from '../ui';
import { ROAD_GAP, WILD_SCALE,WILD_WIN,genWildChunk } from '../wilderness';
import { isQuarantined, tickWorldDisasters } from '../worldsim';
import { MODERN_GENRES } from './shared';
import type { Game } from '../game';

export const wildsMethods = {
	// ---------- seamless streaming wilderness ----------
	/** named river, road and landform of a cell, from the imported world */
	placeNames(this: Game, x: number, y: number): string {
		const p = S.world.places;
		const i = y * S.world.w + x;
		return [p?.features[i], p?.rivers[i] && `the ${p.rivers[i]} river`, p?.roads[i]].filter(Boolean).join(', ');
	},

	enterWildernessFromTown(this: Game, dir: 'N' | 'S' | 'E' | 'W'): void {
		const s = this.curSettlement();
		if (s.layer === 'sky') {
			ui.log(`Nothing but air beyond ${s.name}. Travel from the map (O).`, 'info');
			return;
		}
		this.wildLayer = s.layer;
		this.wildDepth = s.depth ?? 1;
		const wx = s.x * WILD_SCALE + (dir === 'E' ? 14 : dir === 'W' ? -14 : 0);
		const wz = s.y * WILD_SCALE + (dir === 'S' ? 14 : dir === 'N' ? -14 : 0);
		this.loadWilderness(wx, wz);
		stepTaken('wild');
		ui.log(s.layer === 'deep' ? `You take the tunnels out of ${s.name}.` : s.layer === 'sea' ? `You walk out onto the sea floor beyond ${s.name}.` : `Stepping into the seamless wilderness outside ${s.name}. Walk or ride to explore!`, 'info');
	},

	loadWilderness(this: Game, wx: number, wz: number, streaming = false): void {
		const held = streaming && this.wild ? this.takeLiving() : null;
		const aloft = held ? { py: this.py, vy: this.vy } : null;
		this.clearEntities(!!held);
		this.floor = null;
		this.inside = null;
		this.wildReturn = null;
		const wc = genWildChunk(S.world, wx, wz, this.wildLayer, this.wildDepth);
		this.wild = wc;
		this.map = wc.map;
		const shift = held ? { dx: held.ox - wc.ox, dz: held.oz - wc.oz } : null;
		this.meta = new Map();
		audio.ambience(false);
		const gp = GENRE_PROFILES[S.worldSim.genre] ?? GENRE_PROFILES.fantasy;
		setMusicGenre(gp.musicStyle);
		setTownTune(null);
		audio.music('town');
		this.view.worldPhase = S.souls.worldPhase;
		const cellX = Math.max(0, Math.min(S.world.w - 1, Math.floor(wx / WILD_SCALE)));
		const cellY = Math.max(0, Math.min(S.world.h - 1, Math.floor(wz / WILD_SCALE)));
		this.view.layer = this.wildLayer;
		this.view.genome = genomeOf(S.world.seed, wc.look, this.wildLayer);
		// rivers run the way the province falls
		const heights = S.world.heights;
		const hAt = (wx: number, wz: number) => {
			const cx = Math.max(0, Math.min(S.world.w - 1, Math.floor(wx / WILD_SCALE)));
			const cz = Math.max(0, Math.min(S.world.h - 1, Math.floor(wz / WILD_SCALE)));
			return heights?.[cz * S.world.w + cx] ?? 25;
		};
		this.view.downhill = heights ? (wx, wz) => [hAt(wx - WILD_SCALE, wz) - hAt(wx + WILD_SCALE, wz), hAt(wx, wz - WILD_SCALE) - hAt(wx, wz + WILD_SCALE)] : undefined;
		this.view.picked = new Set();
		for (const [key, day] of this.harvested) {
			const [wx2, wz2] = key.split(',').map(Number);
			if (day === S.day) this.view.picked.add(`${wx2 - wc.ox},${wz2 - wc.oz}`);
		}
		this.view.vista = makeVista(S.world, {
			layer: this.wildLayer,
			x: cellX,
			y: cellY,
			originX: wc.ox,
			originZ: wc.oz,
			w: this.map.w,
			h: this.map.h,
			look: wc.look,
			climate: wc.climate,
			giants: wc.giants,
			seed: hash(S.world.seed, 'vista'),
		});
		if (!this.wildLayer && freeze(this.map, wc.climate, this.view.season) && !held) ui.log('The water here lies frozen. It will bear you.', 'info');
		this.view.build(this.map, wc.climate, S.worldSim.genre, S.stealth.extinguished);
		this.px = wx - wc.ox;
		this.pz = wz - wc.oz;
		// never arrive inside a colossus
		for (let r = 1; r < 8 && this.tileAt(this.px, this.pz) === T.COLOSSUS; r++) {
			for (let a = 0; a < 8; a++) {
				const x = wx - wc.ox + Math.cos((a * Math.PI) / 4) * r;
				const z = wz - wc.oz + Math.sin((a * Math.PI) / 4) * r;
				if (this.tileAt(x, z) !== T.COLOSSUS) {
					this.px = x;
					this.pz = z;
					break;
				}
			}
		}
		// the roads that cross this window
		const lines: RoadLine[] = [];
		for (const axis of ['x', 'z'] as const) {
			const origin = axis === 'x' ? wc.oz : wc.ox;
			for (let k = Math.ceil(origin / ROAD_GAP); k * ROAD_GAP - origin < WILD_WIN; k++) {
				const at = k * ROAD_GAP - origin + 0.5;
				if (at > 3 && at < WILD_WIN - 3) lines.push({ axis, at, from: 1, to: WILD_WIN - 1, key: k * ROAD_GAP, base: axis === 'x' ? wc.ox : wc.oz });
			}
		}
		for (const r of wc.rails ?? []) lines.push({ axis: r.axis, at: r.at + 0.5, from: 1, to: WILD_WIN - 1, key: r.key, base: r.axis === 'x' ? wc.ox : wc.oz, rail: true });
		this.roads.spawn({ map: this.map, lines, seed: hash(S.world.seed, 'road'), modern: MODERN_GENRES.has(S.worldSim.genre), town: false, carry: held && shift ? { things: held.roads, ...shift } : undefined });
		this.fauna.spawn(this.map, this.view.genome!, hash(S.world.seed, this.wildLayer ?? '', this.wildDepth), this.wildLayer ? 5 : 7, (x, z) => this.elevAt(x, z), false, {
			ox: wc.ox,
			oz: wc.oz,
			carry: held && shift ? { ...held.fauna, ...shift } : undefined,
			look: wc.look,
			layer: this.wildLayer,
		});
		if (!this.wildLayer) this.airships.show(S.world, wc.ox, wc.oz, this.map.w, this.map.h);
		const named = this.placeNames(cellX, cellY);
		if (named && named !== this.lastPlace) ui.log(`You are on ${named}.`, 'info');
		this.lastPlace = named;
		this.py = this.elevAt(this.px, this.pz);
		this.findFooting();
		this.vy = 0;
		// a leap or a flight carries on through the redraw
		if (aloft) {
			this.py = Math.max(this.py, aloft.py);
			this.vy = aloft.vy;
		}
		if (held && shift) this.restoreLiving(held, shift.dx, shift.dz);
		this.spawnWild(wc, lines, shift);
		// Milestone #21: Discover procedural bestiary species while exploring
		if (new RNG(hash('species', Math.floor(wx / 16), Math.floor(wz / 16))).chance(0.35)) {
			ui.log(discoverWildSpecies(S.cycleSim, hash(wx | 0, wz | 0, S.day)), 'info');
		}
		this.layTracks(cellX, cellY);
		this.showOutposts();
		this.animalSense();
		if (!held) this.syncCompanions();
		this.refreshHud();
	},

	checkWildernessStream(this: Game): void {
		if (this.map.kind !== 'wilderness' || !this.wild) return;
		const margin = 24;
		if (this.px < margin || this.px > WILD_WIN - margin || this.pz < margin || this.pz > WILD_WIN - margin) {
			const wx = this.wild.ox + this.px;
			const wz = this.wild.oz + this.pz;
			// the country is redrawn around a boat without putting its rower ashore
			const rowing = this.aboard ? this.boatSpeed : null;
			this.loadWilderness(wx, wz, true);
			if (rowing !== null) {
				this.aboard = true;
				this.boatSpeed = rowing;
				this.showHull();
			}
		}
	},

	// ---------- overworld on-foot travel, camping, wilderness encounters ----------
	travelTo(this: Game, dest: { kind: 'settlement' | 'dungeon'; id: string }, _mode: TravelMode, _pace: TravelPace): void {
		const cur = this.curSettlement();
		const target =
			dest.kind === 'settlement'
				? S.world.settlements.find((s) => s.id === dest.id)
				: S.world.dungeons.find((d) => d.id === dest.id);
		if (!target) return;
		const tx = target.x ?? 5;
		const ty = target.y ?? 5;
		// underground, sky and sea towns have no overland route: travel there (or away) passes time instead
		const fromLayer = this.map?.kind === 'wilderness' ? this.wildLayer : cur.layer;
		const toLayer = 'layer' in target ? target.layer : undefined;
		const fromDepth = this.map?.kind === 'wilderness' ? this.wildDepth : cur.depth ?? 1;
		const toDepth = 'depth' in target ? (target as Settlement).depth ?? 1 : 1;
		if (fromLayer !== toLayer || toLayer === 'sky' || (toLayer === 'deep' && fromDepth !== toDepth)) {
			advanceClock(Math.round(travelHours(cur.x, cur.y, tx, ty, _mode, _pace) * 60));
			S.waypoint = null;
			this.arriveAt(dest);
			this.refreshHud();
			this.resume();
			return;
		}
		S.waypoint = { kind: dest.kind, id: dest.id, name: target.name, x: tx, y: ty };
		// Step directly into the seamless 3D overworld facing the destination instead of fast-travelling!
		const curWx = this.map?.kind === 'wilderness' && this.wild ? this.wild.ox + this.px : cur.x * WILD_SCALE;
		const curWz = this.map?.kind === 'wilderness' && this.wild ? this.wild.oz + this.pz : cur.y * WILD_SCALE;
		const dx = tx * WILD_SCALE - curWx;
		const dz = ty * WILD_SCALE - curWz;
		if (this.map?.kind !== 'wilderness') {
			const len = Math.max(1, Math.hypot(dx, dz));
			this.wildLayer = fromLayer === 'sky' ? undefined : fromLayer;
			this.wildDepth = fromDepth;
			this.loadWilderness(curWx + (dx / len) * 14, curWz + (dz / len) * 14);
		}
		this.yaw = Math.atan2(-dx, -dz);
		ui.log(`Waypoint set to ${target.name} (${Math.round(Math.hypot(dx, dz))}m). Follow the compass on foot${S.society.hasHorse ? ' (or ride your horse)' : ''}!`, 'gold');
		this.refreshHud();
		this.resume();
	},

	arriveAt(this: Game, dest: { kind: 'settlement' | 'dungeon'; id: string }): void {
		const news = tickWorldDisasters(S.worldSim, S.world, S.day);
		if (news) ui.log(news, 'bad');
		if (dest.kind === 'settlement') {
			const q = isQuarantined(S.worldSim, dest.id, S.day);
			if (q && !S.worldSim.smugglerPass) {
				ui.log(`Blocked at the gate! ${q.name} has placed this town under Quarantine. Acquire a Smuggler Pass (Streetwise check or Thieves Guild).`, 'bad');
				return;
			}
			if (banishedFrom(dest.id)) {
				ui.log('The watch turns you away at the gate: you are exiled from this town.', 'bad');
				return;
			}
			S.settlementId = dest.id;
			this.loadTown();
			ui.log(`You arrive at ${this.curSettlement().name}.`, 'good');
		} else {
			this.loadDungeon(dest.id, 0, 'top');
			ui.log(`You arrive at ${S.world.dungeons.find((d) => d.id === dest.id)?.name ?? dest.id}.`, 'info');
		}
	},

	camp(this: Game): void {
		const p = S.player;
		advanceClock(480);
		if (Math.random() < 0.25) {
			this.wildReturn = { kind: 'settlement', id: S.settlementId };
			this.loadWildEncounter();
			ui.log('Your camp is ambushed in the night!', 'bad');
			this.resume();
			return;
		}
		const medBonus = 1 + (p.skills?.medical ?? 10) * 0.01;
		p.hp = Math.min(maxHp(p), p.hp + Math.round(maxHp(p) * 0.65 * medBonus));
		p.mp = maxMp(p);
		this.grantSkill('medical', 2);
		save();
		this.refreshHud();
		ui.log('You make camp for 8 hours and wake restored.', 'good');
		this.resume();
	},

	loadWildEncounter(this: Game): void {
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		const W = 20;
		const H = 20;
		const t = new Uint8Array(W * H).fill(T.GRASS);
		for (let i = 0; i < W; i++) {
			t[i] = T.TREE;
			t[(H - 1) * W + i] = T.TREE;
			t[i * W] = T.TREE;
			t[i * W + (W - 1)] = T.TREE;
		}
		t[Math.floor(H / 2) * W + (W - 1)] = T.EXIT;
		this.map = { w: W, h: H, t, kind: 'wild', theme: 'wild', explored: new Uint8Array(W * H).fill(1) };
		this.meta = new Map();
		audio.ambience(false);
		audio.music('dungeon');
		this.view.build(this.map, this.curSettlement().climate);
		this.px = 5.5;
		this.py = 0;
		this.vy = 0;
		this.pz = 10.5;
		this.yaw = -Math.PI / 2;
		const count = 2 + Math.floor(Math.random() * 2);
		const types = ['bandit', 'wolf', 'goblin', 'orc'];
		for (let i = 0; i < count; i++) {
			const type = types[Math.floor(Math.random() * types.length)];
			this.spawnMonster({ i, kind: 'monster', x: 12 + i * 2, y: 8 + i * 2, type, level: Math.max(0, S.player.lvl - 1) }, `wild:${i}`, 'cave');
		}
		this.refreshHud();
	},

	/** fruit or flowers on the plant just ahead, in the wilderness */
	findHarvest(this: Game): { label: string; run: () => void } | null {
		if (this.map.kind !== 'wilderness' || !this.wild || !this.view.genome) return null;
		const x = Math.floor(this.px - Math.sin(this.yaw) * 1.1);
		const y = Math.floor(this.pz - Math.cos(this.yaw) * 1.1);
		if (this.tileAt(x, y) !== T.TREE || this.view.picked.has(`${x},${y}`)) return null;
		const bears = treeAt(this.view.genome, x, y).bears;
		if (!bears) return null;
		return {
			label: `[E] Pick the ${bears.name}`,
			run: () => {
				const p = S.player;
				this.harvested.set(`${this.wild!.ox + x},${this.wild!.oz + y}`, S.day);
				this.view.picked.add(`${x},${y}`);
				p.inv.push({ uid: nextUid(), kind: 'ingredient', name: bears.name, value: bears.kind === 'fruit' ? 9 : 13, weight: 0.2, tier: 0, foodTag: bears.kind === 'fruit' ? 'hearty' : 'mending' });
				audio.sfx('harvest');
				ui.log(`You gather a ${bears.name} (${bears.kind}). Cook it with V.`, 'good');
				this.view.build(this.map, this.wild!.climate, S.worldSim.genre, S.stealth.extinguished);
				this.refreshHud();
			},
		};
	},

	forageOrFell(this: Game): void {
		const fx = -Math.sin(this.yaw);
		const fz = -Math.cos(this.yaw);
		const tx = Math.floor(this.px + fx * 1.4);
		const tz = Math.floor(this.pz + fz * 1.4);
		const cl = this.wild?.climate ?? this.curSettlement().climate;

		// Fishing when facing water or on ship deck!
		if (this.tileAt(tx, tz) === T.WATER || this.map.kind === 'ship') {
			const res = fishAtWater(S.world.seed + S.day, cl);
			if (res.item) S.player.inv.push(res.item);
			if (res.gold) S.player.gold += res.gold;
			audio.sfx('coin');
			ui.log(res.text, res.map ? 'gold' : 'good');
			this.refreshHud();
			return;
		}

		// Digging up a buried Treasure Map hoard in Seamless Wilderness!
		if (this.map.kind === 'wilderness' && this.wild) {
			const owX = (this.wild.ox + this.px) / WILD_SCALE;
			const owY = (this.wild.oz + this.pz) / WILD_SCALE;
			const hitMap = S.underworld.treasureMaps.find((m) => !m.found && Math.hypot(m.wx - owX, m.wy - owY) < 4);
			if (hitMap) {
				hitMap.found = true;
				const gold = 220 + S.player.lvl * 40;
				const loot = randomLoot(new RNG(hash('buried', hitMap.id)), Math.min(6, 2 + Math.floor(S.player.lvl / 2)));
				S.player.gold += gold;
				S.player.inv.push(loot);
				audio.sfx('chest');
				save();
				ui.log(`UNEARTHED ${hitMap.name}! Found ${gold}g and ${loot.name}!`, 'gold');
				this.refreshHud();
				return;
			}
		}

		if (this.tileAt(tx, tz) === T.TREE && weaponOf(S.player).wtype === 'axe') {
			this.map.t[tz * this.map.w + tx] = T.GRASS;
			const wood = fellTreeWood(cl);
			S.player.inv.push(wood);
			audio.sfx('hit');
			ui.log(`Felled tree: gained ${wood.name}!`, 'good');
			const guilt = sin('felling');
			if (guilt) ui.log(guilt, 'bad');
			this.view.build(this.map, cl);
			this.refreshHud();
			return;
		}
		const { item, fossil } = forageFlora(S.world.seed + S.day, this.px, this.pz, cl);
		S.player.inv.push(item);
		audio.sfx('coin');
		ui.log(`Foraged ${item.name}.`, 'good');
		ui.log(discoverWildFlora(S.cycleSim, hash(this.px | 0, this.pz | 0, S.day)), 'info');
		if (fossil) {
			S.player.inv.push(fossil);
			ui.log(`Unearthed rare fossil: ${fossil.name}!`, 'gold');
		}
		this.refreshHud();
	},
};
