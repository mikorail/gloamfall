import { backView } from '../sprites';
import type { MegaKind } from '../mega';
import { townName } from '../npc';
import { crier } from '../gazette';
import { sick } from '../worldlife';
import { STILL, gait } from '../feel';
import { prefs } from '../audio';
import { localGuild } from '../guilds';
import { crossBorder } from '../lawcraft';
import { remarkOnTown } from '../banter';
import type { Npc } from '../npc';
import { errandAt, findPath, workplace } from '../routine';
import { arriveWithJobs } from '../jobs';
import { audio, setMusicGenre, setTownTune } from '../audio';
import { hangSigns } from '../tongue';
import { type InteriorType } from '../interior';
import { entityScale } from '../limbs';
import { GENRE_PROFILES } from '../multigenre';
import { GENRE_CROWD_SPRITES } from '../nms_gen';
import { PLACES, compass,localName,type NpcRole } from '../npc';
import { localDungeons } from '../overworld';
import { settlementNotables } from '../people';
import { riftsOn } from '../universe';
import { genomeOf } from '../genesis';
import { folkKey, townCulture } from '../folk';
import { PALETTES, lookAt } from '../looks';
import { makeVista } from '../vista';
import { RNG, hash } from '../rng';
import { overworldMap, worldHubScreen } from '../screens';
import { updateBankDay } from '../society';
import { S, advanceClock,save } from '../state';
import { genTown } from '../town';
import { T, isSolid,type Interact,type WorldPerson } from '../types';
import { ui } from '../ui';
import { WILD_SCALE } from '../wilderness';
import { MODERN_GENRES } from './shared';
import type { Game } from '../game';

/** crowd drawings of the tech genres, which the painted folk cannot wear */
const TECH_DRESS = /^(cyborg_npc|netrunner|corp_exec|street_samurai|cyber_guard|steam_engineer|airship_captain|clockwork_guard|wasteland_scav|raider_npc|vault_dweller|solar_gardener|eco_architect|gene_splicer|chitin_guard|void_scholar)$/;

export const townlifeMethods = {
	loadTown(this: Game, fromGate?: string, fromDoor?: string): void {
		this.mega = null;
		this.megaBack = null;
		this.clearEntities();
		this.floor = null;
		this.wild = null;
		this.inside = null;
		this.wildReturn = null;
		this.wildLayer = undefined;
		const set = this.curSettlement();
		const dungs = localDungeons(S.world, set.id);
		const owns = S.society.houses.includes(set.id);
		this.town = genTown(set, dungs, owns, {
			culture: S.world.cultures.find((c) => c.id === set.cultureId),
			onRail: !!S.world.rail?.some((l) => l.stations.includes(set.id)),
		});
		this.map = this.town.map;
		this.meta = this.town.meta;
		this.placeSignpost();
		this.applyEdits();
		const folkHere = S.world.cultures.find((c) => c.id === set.cultureId);
		hangSigns(this.meta, folkHere);
		this.map.explored.fill(1);
		S.loc = { kind: 'town', settlementId: set.id };
		audio.ambience(false);
		const gp = GENRE_PROFILES[S.worldSim.genre] ?? GENRE_PROFILES.fantasy;
		setMusicGenre(gp.musicStyle);
		setTownTune(folkHere?.music ?? null);
		audio.music('town');
		this.view.worldPhase = S.souls.worldPhase;
		this.view.layer = set.layer;
		this.view.genome = genomeOf(S.world.seed, lookAt(S.world, set.x, set.y, set.climate), set.layer);
		const look = lookAt(S.world, set.x, set.y, set.climate);
		const under = set.layer === 'deep' || set.layer === 'sea';
		this.view.vista = makeVista(S.world, {
			x: set.x,
			y: set.y,
			originX: set.x * WILD_SCALE - this.map.w / 2,
			originZ: set.y * WILD_SCALE - this.map.h / 2,
			w: this.map.w,
			h: this.map.h,
			look,
			climate: set.climate,
			layer: set.layer,
			seed: set.seed,
			giants: this.town.giants.map((g, i) => ({
				x: g.x,
				z: g.z,
				r: g.r,
				kind: g.kind ?? (under ? (set.layer === 'deep' && i === 0 ? 'mushroom' : 'crystal') : g.tower ? 'tower' : PALETTES[look].giant[0]),
				seed: hash(set.seed, 'giant', i),
			})),
		});
		this.view.build(this.map, set.climate, S.worldSim.genre, S.stealth.extinguished);
		const g = fromGate ? this.town.gates[fromGate] : null;
		const dr = fromDoor ? this.town.doors[fromDoor] : null;
		if (dr) {
			this.px = dr.ox;
			this.pz = dr.oy;
			this.yaw = dr.yaw;
		} else if (g) {
			this.px = g.x + 0.5;
			this.pz = g.y + 0.5;
			this.yaw = Math.PI / 2;
		} else {
			this.px = this.town.spawn.x + 0.5;
			this.pz = this.town.spawn.y + 0.5;
			this.yaw = 0;
		}
		this.py = this.elevAt(this.px, this.pz);
		this.findFooting();
		this.vy = 0;
		const midX = this.map.w >> 1;
		const midZ = this.map.h >> 1;
		this.roads.spawn({
			map: this.map,
			lines: [
				{ axis: 'x', at: midZ + 0.5, from: 2, to: this.map.w - 2, key: midZ, base: 0 },
				{ axis: 'z', at: midX + 0.5, from: 2, to: this.map.h - 2, key: midX, base: 0 },
			],
			seed: set.seed,
			modern: MODERN_GENRES.has(S.worldSim.genre),
			town: true,
		});
		if (this.town.railRow !== undefined) {
			this.roads.addRail({ axis: 'x', at: this.town.railRow + 0.5, from: 2, to: this.map.w - 2, key: this.town.railRow, base: 0, rail: true });
		}
		if (set.layer !== 'deep' && set.layer !== 'sea') this.airships.show(S.world, set.x * WILD_SCALE - this.map.w / 2, set.y * WILD_SCALE - this.map.h / 2, this.map.w, this.map.h);
		if (set.lawless && fromGate === undefined && fromDoor === undefined) {
			ui.log(`${set.name} is an outlaw haven. Keep a hand on your purse and your blade.`, 'bad');
			// thieves work the approaches; the watch here is no watch at all
			for (let i = 0; i < 4; i++) {
				const x = (this.map.w >> 1) + (i % 2 ? 9 : -9);
				const z = (this.map.h >> 1) + (i < 2 ? 1 : -1);
				const key = `lawless:${set.id}:${i}`;
				if (!isSolid(this.tileAt(x + 0.5, z + 0.5)) && !this.isGone(key)) this.spawnMonster({ i: 220 + i, kind: 'monster', x, y: z, type: 'bandit', level: Math.max(0, S.player.lvl - 1) }, key, 'cave');
			}
		}
		// pets, yard animals and birds about the streets
		this.fauna.spawn(this.map, this.view.genome!, set.seed, set.kind === 'city' ? 6 : 4, (x, z) => this.elevAt(x, z), true);
		const living = set.industries?.length ? ` It lives by ${set.industries.join(', ')}.` : '';
		if (set.trade && fromGate === undefined && fromDoor === undefined) ui.log(`${set.name}: ${set.trade}.${living}`, 'info');
		const gate = crossBorder(set);
		if (gate) ui.log(gate, 'bad');
		for (const n of arriveWithJobs(set.id)) ui.log(n.text, n.good ? 'gold' : 'bad');
		this.spawnTownNpcs();
		this.holdRite();
		this.showTimes(set);
		const call = crier(set);
		if (call) ui.log(call, 'info');
		if (sick(set.id) && S.player.affliction === 'none' && !S.player.traits?.includes('diseaseImmune') && Math.random() < 0.15) {
			S.player.affliction = 'plague';
			S.player.afflictionDay = S.day;
			ui.log('The sickness in these streets has found you. The Temple can cure it.', 'bad');
		}
		this.crowd.spawn(this.map, set, S.day, S.worldSim.genre, new Set(this.npcs.map((n) => n.name)));
		this.syncCompanions();
		const remark = Math.random() < 0.7 ? remarkOnTown() : null;
		if (remark) ui.log(remark, 'info');
		updateBankDay(S.society, S.day).forEach((m) => ui.log(m, 'info'));
		for (const r of riftsOn(S.universe)) {
			if (r.here.settlementId === set.id) ui.log(`${r.rift.name} tears the air here. Press H, Rift tab, to cross to ${S.universe!.names[r.there.planet]}.`, 'gold');
		}
		this.refreshHud();
		save();
	},

	/** a way out to the great works, on the nearest open paving to the square */
	placeSignpost(this: Game): void {
		const { w, h, t } = this.map;
		const open = (i: number) => t[i] === T.PATH || t[i] === T.PLAZA;
		for (let r = 3; r < 14; r++)
			for (let dy = -r; dy <= r; dy++)
				for (let dx = -r; dx <= r; dx++) {
					const i = ((h >> 1) + dy) * w + (w >> 1) + dx;
					if (Math.max(Math.abs(dx), Math.abs(dy)) !== r || !open(i) || ![i - 1, i + 1, i - w, i + w].every(open)) continue;
					t[i] = T.GATE;
					this.meta.set(i, { type: 'mega', id: 'choose', label: 'Signpost to the great works' });
					return;
				}
	},

	spawnNpc(this: Game, name: string, role: NpcRole, spr: string, x: number, z: number, wander: boolean, homeX?: number, homeZ?: number, person?: WorldPerson): void {
		let size = entityScale(hash(name, role), 0.85, role === 'ruler', false);
		// townsfolk are drawn from the painted folk: imported peoples as themselves, other worlds as humans in the
		// trade their old sprite showed; a few special figures (assassins and the like) keep their own art
		const SPRITE_ROLE: Record<string, string> = {
			guard: 'guard', knight: 'guard', priest: 'priest', monk: 'priest', merchant: 'merchant', banker: 'merchant', tailor: 'merchant', tanner: 'merchant',
			bookseller: 'merchant', physician: 'merchant', alchemist: 'merchant', dwarf_smith: 'merchant', mage_npc: 'mage', elven_mage: 'mage',
			noble_m: 'ruler', noble_f: 'ruler', villager: 'villager', villager2: 'villager', farmer: 'villager', miner: 'villager', bard: 'villager', ranger: 'villager',
		};
		// genre placeholders (`ph:<genre>:<n>`) of worlds whose dress the painted folk can wear
		if (spr.startsWith('ph:') && !/cyber|steam|diesel|cosmic|solar|wasteland|biopunk/.test(spr)) spr = 'villager';
		// tech dress has one drawing a trade, so most of its wearers are drawn afresh, each their own
		if (!S.world.importedFrom && TECH_DRESS.test(spr) && role !== 'guard' && hash('fresh', name, x, z) % 3 !== 0) spr = `ph:${S.worldSim.genre}:${hash(S.settlementId, name, x, z)}`;
		if (S.world.importedFrom || spr in SPRITE_ROLE) {
			const seed = hash(S.settlementId, name, role);
			const culture = person ? S.world.cultures.find((c) => c.id === person.cultureId) : townCulture(seed);
			// on duty, the watch dress as the watch whatever their trade
			const trade = role === 'guard' ? 'guard' : S.world.importedFrom ? (person?.role ?? role) : (SPRITE_ROLE[spr] === 'villager' ? role : SPRITE_ROLE[spr]);
			const folk = folkKey(culture, trade, seed);
			spr = folk.name;
			size *= folk.tall;
		}
		const sprite = this.view.sprite(spr, size);
		this.npcs.push({ id: `${S.settlementId}:${name}:${role}`, name, role, x, z, hx: x, hz: z, tx: x, tz: z, wait: Math.random() * 3, wander, size, sprite, homeX, homeZ, person });
	},

	spawnTownNpcs(this: Game): void {
		const set = this.curSettlement();
		const rng = new RNG(hash('townfolk', S.settlementId));
		const { w, h, t } = this.map;
		const spots: [number, number][] = [];
		for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (t[y * w + x] === T.PATH || t[y * w + x] === T.PLAZA) spots.push([x, y]);
		// Spawn real world notables (from Realmforge export or native culture pack)
		const notables = settlementNotables(S.world, set.id);
		for (const wp of notables) {
			const [x, y] = rng.pick(spots);
			const spr = wp.role === 'magician' ? 'mage_npc' : wp.role === 'priest' ? 'priest' : wp.role === 'ruler' ? 'banker' : 'merchant';
			this.spawnNpc(wp.name, 'notable', spr, x + 0.5, y + 0.5, true, undefined, undefined, wp);
		}
		const sprites = GENRE_CROWD_SPRITES[S.worldSim.genre] ?? GENRE_CROWD_SPRITES.fantasy;
		const taken = new Set(this.npcs.map((n) => n.name).concat(notables.map((n) => n.name)));
		// Tiered realistic settlement populations: capital cities bustle, villages stay quiet
		const popCount = set.kind === 'city' ? 62 : set.kind === 'town' ? 32 : set.kind === 'keep' ? 18 : 10;
		for (let i = 0; i < popCount; i++) {
			const [x, y] = rng.pick(spots);
			const home = this.town.homes[i % Math.max(1, this.town.homes.length)];
			const role: NpcRole = i % 7 === 0 ? 'patron' : 'villager';
			const spr = i % 2 === 0 ? sprites[i % sprites.length] : `ph:${S.worldSim.genre}:${hash(set.seed, i)}`;
			this.spawnNpc(townName(`${S.settlementId}:folk:${i}`, taken), role, spr, x + 0.5, y + 0.5, true, home?.x, home?.y);
		}
		// Milestone #18: Spawn 10 specialist artisan professions with visual uniforms
		const artisans: [NpcRole, string][] = [
			['tailor', 'tailor'],
			['tanner', 'tanner'],
			['bookseller', 'bookseller'],
			['shipwright', 'shipwright'],
			['locksmith', 'locksmith'],
			['physician', 'physician'],
			['farmer', 'farmer'],
			['miner', 'miner'],
			['bard', 'bard'],
			['stablemaster', 'stablemaster'],
		];
		const artisanCount = set.kind === 'city' ? 10 : set.kind === 'town' ? 6 : 3;
		for (let i = 0; i < artisanCount; i++) {
			const [x, y] = rng.pick(spots);
			const [role, spr] = artisans[i % artisans.length];
			this.spawnNpc(townName(`${S.settlementId}:trade:${i}`, taken), role, spr, x + 0.5, y + 0.5, true);
		}
		const guardCount = set.kind === 'city' ? 14 : set.kind === 'keep' ? 12 : set.kind === 'town' ? 7 : 2;
		for (let i = 0; i < guardCount; i++) {
			const [x, y] = rng.pick(spots);
			if (set.lawless) break;
			this.spawnNpc(`${set.kind === 'keep' ? 'Sentry' : 'Watchman'} ${townName(`${S.settlementId}:watch:${i}`, taken)}`, 'guard', 'guard', x + 0.5, y + 0.5, i > 2);
		}
		// seen within the last two hours: they are still about where they were
		const now = S.day * 1440 + S.clock;
		for (const n of this.npcs) {
			const was = this.townMemo.get(n.id);
			if (was && now >= was.at && now - was.at < 120) {
				const { at: _, ...place } = was;
				Object.assign(n, place);
			}
		}
	},

	where(this: Game, key: string): string {
		const label = key === 'guild' || key === 'mages' || key === 'thieves' ? localGuild(key) : PLACES.find((p) => p.key === key)?.label ?? key;
		let tx: number;
		let tz: number;
		if (key === 'gate') {
			tx = this.map.w - 1;
			tz = this.map.h >> 1;
		} else {
			const d = this.town.doors[key];
			if (!d) return 'There is no such place in this settlement.';
			tx = d.ox;
			tz = d.oy;
		}
		let fx = this.px;
		let fz = this.pz;
		let yaw: number | null = this.yaw;
		if (this.inside) {
			const d = this.town.doors[this.insideKey] ?? this.town.doors[this.inside];
			if (d) {
				fx = d.ox;
				fz = d.oy;
			}
			yaw = null;
		}
		return `${label[0].toUpperCase()}${label.slice(1)} lies ${compass(fx, fz, tx, tz, yaw)}`;
	},

	updateNpcs(this: Game, dt: number): void {
		const hr = S.clock / 60;
		const isLateNight = hr < 5 || hr >= 23;
		const setKind = this.curSettlement().kind;

		for (let ni = 0; ni < this.npcs.length; ni++) {
			const n = this.npcs[ni];
			// In cities/towns, ~20% of citizens are night-owls/revellers who stay out late; villages sleep at night
			const nightOwl = (setKind === 'city' && ni % 5 === 0) || (setKind === 'town' && ni % 8 === 0) || n.role === 'patron';
			const hide = this.map.kind === 'town' && (n.role === 'villager' || n.role === 'notable') && ((isLateNight && !nightOwl) || this.curWeather.shelter);
			n.sprite.visible = !hide && Math.hypot(this.px - n.x, this.pz - n.z) < this.view.reach;
			const dx = this.px - n.x;
			const dz = this.pz - n.z;
			const d = Math.hypot(dx, dz);
			if (this.map.kind === 'town' && n.wander && (n.role === 'villager' || n.role === 'notable')) this.followRoutine(n, hr);
			if (n.wander && !hide && d > 2.2) {
				if (n.wait > 0) n.wait -= dt;
				else if (n.path?.length) {
					// walking somewhere: head for the next tile of the way there
					const [gx, gz] = n.path[0];
					const left = Math.hypot(gx - n.x, gz - n.z);
					const step = 1.1 * dt;
					if (left <= step) {
						n.x = gx;
						n.z = gz;
						n.path.shift();
						if (!n.path.length) (n.hx = n.tx = gx), (n.hz = n.tz = gz);
					} else {
						n.x += ((gx - n.x) / left) * step;
						n.z += ((gz - n.z) / left) * step;
					}
				} else {
					const ex = n.tx - n.x;
					const ez = n.tz - n.z;
					const ed = Math.hypot(ex, ez);
					if (ed < 0.25) {
						n.wait = 1.5 + Math.random() * 4;
						{
							const ax = n.errand ? n.hx : n.homeX ?? n.hx;
							const az = n.errand ? n.hz : n.homeZ ?? n.hz;
							for (let k = 0; k < 8; k++) {
								const cx = ax + (Math.random() - 0.5) * 12;
								const cz = az + (Math.random() - 0.5) * 12;
								if (!this.blocked(cx, cz, 0.25, this.elevAt(cx, cz))) {
									n.tx = cx;
									n.tz = cz;
									break;
								}
							}
						}
					} else {
						const sx = (ex / ed) * 0.9 * dt;
						const sz = (ez / ed) * 0.9 * dt;
						if (!this.blocked(n.x + sx, n.z, 0.2, this.elevAt(n.x, n.z))) n.x += sx;
						else (n.wait = 0.3), (n.tx = n.x);
						if (!this.blocked(n.x, n.z + sz, 0.2, this.elevAt(n.x, n.z))) n.z += sz;
						else (n.wait = 0.3), (n.tz = n.z);
					}
				}
			}
			const ey = this.elevAt(n.x, n.z);
			// someone right in the player's face turns see-through
			n.sprite.material.opacity = Math.max(0.12, Math.min(1, (d - 0.55) / 0.9));
			const moved = !!n.last && Math.hypot(n.x - n.last.x, n.z - n.last.z) > dt * 0.2;
			const hx = n.last ? n.x - n.last.x : 0;
			const hz = n.last ? n.z - n.last.z : 0;
			(n.last ??= { x: 0, z: 0 }).x = n.x;
			n.last.z = n.z;
			n.phase = (n.phase ?? n.size * 40) + dt * 6;
			const pose = prefs.reducedMotion ? STILL : gait(n.phase, moved);
			n.sprite.material.rotation = pose.rot;
			// walking away shows their back, walking across shows them narrower
			const away = moved && d > 0.01 ? (hx * -dx + hz * -dz) / (Math.hypot(hx, hz) * d || 1) : -1;
			n.front ??= n.sprite.material.map!;
			const turned = away > 0.45 ? backView(n.front) : n.front;
			if (n.sprite.material.map !== turned) n.sprite.material.map = turned;
			const narrow = Math.abs(away) <= 0.45 ? 0.82 : 1;
			n.sprite.scale.set(n.size * pose.sx * narrow, n.size * pose.sy, 1);
			n.sprite.position.set(n.x, ey + n.size / 2 + pose.dy * n.size, n.z);
			n.sprite.material.color.setScalar(this.shade(d));
		}
	},

	/** when the hour turns to a new errand, works out the walk to it */
	followRoutine(this: Game, n: Npc, hour: number): void {
		const errand = errandAt(hour, n.id);
		if (n.errand === errand) return;
		// one walk worked out per frame keeps a crowded town smooth
		if (this.routedAt === this.t) return;
		this.routedAt = this.t;
		const first = n.errand === undefined;
		n.errand = errand;
		const { w, h } = this.map;
		const doors = this.town.doors;
		const key = errand === 'work' ? workplace(n.id, doors) : errand === 'inn' ? 'inn' : null;
		const door = key ? doors[key] : null;
		// home is where they were first seen; the market is the middle of town
		n.homeX ??= n.x;
		n.homeZ ??= n.z;
		const jitter = (axis: string) => (hash(n.id, errand, axis) % 5) - 2;
		const gx = door ? door.ox : errand === 'market' ? w / 2 + jitter('x') : n.homeX;
		const gz = door ? door.oy : errand === 'market' ? h / 2 + jitter('z') : n.homeZ;
		const tile = (x: number, z: number) => Math.floor(z) * w + Math.floor(x);
		const walk = (i: number, from: number) => !isSolid(this.map.t[i]) && Math.abs((this.map.elev?.[i] ?? 0) - (this.map.elev?.[from] ?? 0)) <= 0.55;
		const path = findPath(w, h, walk, tile(n.x, n.z), tile(gx, gz));
		if (!path.length) return;
		// on arriving in town people are already where the hour puts them
		if (first) {
			const [x, z] = path[Math.max(0, path.length - 1 - (hash(n.id, 'near') % 4))];
			n.x = n.hx = n.tx = x;
			n.z = n.hz = n.tz = z;
			n.path = [];
		} else n.path = path;
	},

	enterBuilding(this: Game, m: Interact): void {
		this.keys.clear();
		if (m.type === 'mega') {
			if (m.id === 'choose') return this.chooseMega();
			if (m.id === 'home') {
				this.endHeist();
				return this.loadTown();
			}
			if (m.id === 'far') {
				// out of the far side of the hills, into another town's country
				const here = this.curSettlement();
				const there = S.world.settlements.filter((s) => s.id !== here.id && !s.layer).sort((a, b) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(b.x - here.x, b.y - here.y))[0];
				if (there) {
					S.settlementId = there.id;
					S.loc = { kind: 'town', settlementId: there.id };
					advanceClock(180);
					ui.log(`Daylight. You have come up near ${there.name}.`, 'good');
				}
				return this.loadTown();
			}
			const [kind, district] = m.id!.split(':');
			this.loadMega(kind as MegaKind, Number(district));
			return;
		}
		const inMega = this.map.kind === 'mega' && this.mega ? { kind: this.mega.kind, district: this.mega.district, x: this.px, z: this.pz } : null;
		if (m.type === 'world') {
			overworldMap();
			return;
		}
		if (m.type === 'wildGate') {
			this.enterWildernessFromTown(m.dir ?? 'N');
			return;
		}
		if (m.type === 'arena') {
			this.loadArena();
			return;
		}
		if (m.type === 'sewer') {
			this.loadSewer();
			return;
		}
		if (m.type === 'skyPortal') {
			this.loadSkyworld();
			return;
		}
		if (m.type === 'harbor') {
			worldHubScreen('sail');
			return;
		}
		if (m.type !== 'gate') {
			const hrs: Record<string, [number, number]> = {
				inn: [0, 24],
				smith: [7, 20],
				alch: [7, 20],
				guild: [6, 22],
				mages: [6, 22],
				thieves: [0, 24],
				temple: [0, 24],
				bank: [8, 19],
				castle: [6, 22],
				library: [7, 22],
				house: [0, 24],
				playerHouse: [0, 24],
			};
			const [o, c] = hrs[m.type] ?? [0, 24];
			const hr = S.clock / 60;
			if (hr < o || hr >= c) return ui.log(`${m.label} is closed. Open ${o}:00 to ${c}:00.`, 'bad');
			this.loadInterior(m.type as InteriorType, m.houseId ?? m.type);
			this.megaBack = inMega;
			return;
		}
		advanceClock(120);
		this.loadDungeon(m.id!, 0, 'top');
		ui.log(`You descend into ${m.label}.`, 'info');
	},
};
