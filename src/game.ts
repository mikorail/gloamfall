import type { MegaKind } from './mega';
import { folkKey, townCulture } from './folk';
import { currentAt } from './water';
import { STEPS } from './tutorial';
import { showKeyHelp } from './keys';
import { earned } from './perks';
import { boost } from './skilltree';
import { tickSaga } from './saga';
import { deathSpared } from './faith';
import { speedBonus } from './perks';
import { tickTimes } from './worldlife';
import { setToday } from './aging';
import { estate, tick as tickEstate, townMood } from './estate';
import type { CultureRite } from './types';
import * as THREE from 'three';
import { audio,prefs } from './audio';
import { CrowdSystem } from './crowd';
import { localCalendar } from './culture';
import { tickCycleSim } from './cyclesim';
import { type FloorData } from './dungeon';
import { tickSurvival } from './empire';
import { genInterior,type InteriorType } from './interior';
import { augmentBonuses,limbPenalty } from './limbs';
import { tickLivingWorld } from './living_world';
import { GENRE_PROFILES } from './multigenre';
import { type Npc } from './npc';
import { Chatter } from './chatter';
import { carryWeight,effAttr,hasTrait,maxCarryWeight,maxHp,maxMp } from './player';
import { resetSites } from './sites';
import { Fauna } from './fauna';
import { Airships } from './airships';
import { RoadLife } from './roadlife';
import { View } from './render';
import {
hooks,shop,titleScreen
} from './screens';
import { useSkill } from './skills';
import {
tickSouls
} from './souls';
import { S,advanceClock,load,resetState,saveHooks,sleepUntilMorning } from './state';
import {
computeLightGem,lightGemLabel,surfaceNoiseMult,
tickStealthTimers,
timeScaleForStealth
} from './stealth';
import { genTown,type TownData } from './town';
import { T,isSolid,type GameMap,type Interact,type SwingDir } from './types';
import { ui } from './ui';
import { WEATHER,drawWeatherOverlay, foul,weatherAt,type WeatherInfo } from './weather';
import { WILD_SCALE,type WildChunkData } from './wilderness';
import { Perf } from './perf';
import { guidanceMethods } from './game/guidance';
import { delvingMethods } from './game/delving';
import { skirmishMethods } from './game/skirmish';
import { presenceMethods } from './game/presence';
import { surfaceOf } from './feel';
import { boatingMethods } from './game/boating';
import { homesteadMethods } from './game/homestead';
import { beastlifeMethods } from './game/beastlife';
import { warfrontMethods } from './game/warfront';
import { tracksMethods } from './game/tracks';
import { ritesMethods } from './game/rites';
import { areasMethods } from './game/areas';
import { townlifeMethods } from './game/townlife';
import { wildsMethods } from './game/wilds';
import { socialMethods } from './game/social';
import { companionsMethods } from './game/companions';
import { combatMethods } from './game/combat';
import { streamingMethods } from './game/streaming';
import { venturesMethods } from './game/ventures';
import { monstersMethods } from './game/monsters';
import { interactionMethods } from './game/interaction';
import { inputMethods } from './game/input';
import { hubsMethods } from './game/hubs';
import { automapMethods } from './game/automap';
import { Monster,Chest,Proj,Fx,ActiveBuff,R_PLAYER } from './game/shared';

export class Game {
	view: View;
	crowd: CrowdSystem;
	canvas: HTMLCanvasElement;
	wxCanvas: HTMLCanvasElement;
	mini: HTMLCanvasElement;
	mode: 'title' | 'play' = 'title';
	dead = false;
	/** seconds spent in foul air since it last bit */
	foulT = 0;
	map!: GameMap;
	town: TownData = genTown();
	meta = new Map<number, Interact>();
	floor: FloorData | null = null;
	wild: WildChunkData | null = null;
	monsters: Monster[] = [];
	chests: Chest[] = [];
	projs: Proj[] = [];
	fx: Fx[] = [];
	npcs: Npc[] = [];
	compActors: { id: string; sprite: THREE.Sprite; x: number; y: number; z: number; cd: number; phase?: number; last?: { x: number; z: number } }[] = [];
	curWeather: WeatherInfo = WEATHER.clear;
	doorHp = new Map<number, number>();
	buffs: ActiveBuff[] = [];
	inside: InteriorType | null = null;
	insideKey = '';
	/** ventures: cold and air clocks, what is burning, photo mode and installed mods */
	lastExposure = 0;
	harmT = 0;
	airT = 0;
	fires = new Map<number, number>();
	fireT = 0;
	fireSeen = false;
	photoMode = false;
	mods: import('./ventures/mods').Mod[] = [];
	/** the great work being walked, and where to come back to on leaving a house in it */
	mega: { kind: MegaKind; district: number; label: string } | null = null;
	megaBack: { kind: MegaKind; district: number; x: number; z: number } | null = null;
	wildReturn: { kind: 'settlement' | 'dungeon'; id: string } | null = null;
	dying: { sprite: THREE.Sprite; life: number; size: number; at?: { y: number; side: number } }[] = [];
	stepAcc = 0;
	dripT = 4;
	hazardT = 0;
	sunT = 0;
	sneak = false;
	blocking = false;
	explored: Record<string, Uint8Array> = {};
	px = 0;
	py = 0;
	pz = 0;
	vy = 0;
	grounded = true;
	breath = 12;
	yaw = 0;
	pitch = 0;
	keys = new Set<string>();
	mouseDown = false;
	dragX = 0;
	dragY = 0;
	lastSwingDir: SwingDir = 'slash';
	atkCd = 0;
	spellCd = 0;
	t = 0;
	last = 0;
	hudT = 0;
	miniT = 0;
	bobT = 0;
	moving = false;
	gpPrevButtons: boolean[] = [];

	roads!: RoadLife;
	fauna!: Fauna;
	airships!: Airships;
	/** set while walking caverns or the sea floor rather than the surface */
	wildLayer: 'deep' | 'sea' | undefined;
	/** keys of plants harvested today, by place on the world grid */
	harvested = new Map<string, number>();
	/** what grazing beasts met in this area think of you */
	beastTrust: Record<string, { trust: number; fed: boolean; calm: boolean }> = {};
	chatter = new Chatter();
	/** underground level being walked */
	wildDepth = 1;
	lastPlace = '';

	constructor() {
		ui.onSwing = (stroke) => this.view.hands.swing(stroke);
		queueMicrotask(() => this.loadMods());
		this.canvas = document.getElementById('c') as HTMLCanvasElement;
		this.wxCanvas = document.getElementById('wx') as HTMLCanvasElement;
		this.wxCanvas.width = window.innerWidth;
		this.wxCanvas.height = window.innerHeight;
		window.addEventListener('resize', () => {
			this.wxCanvas.width = window.innerWidth;
			this.wxCanvas.height = window.innerHeight;
		});
		this.mini = document.getElementById('mini') as HTMLCanvasElement;
		this.view = new View(this.canvas);
		this.airships = new Airships(this.view.scene);
		this.fauna = new Fauna(this.view.scene);
		this.fauna.camera = this.view.camera;
		this.fauna.waterOf = () => this.view.water;
		this.roads = new RoadLife(this.view.scene, {
			elevAt: (x, z) => this.elevAt(x, z),
			sprite: (name, size) => this.view.sprite(name, size),
			folk: (role, seed, size) => {
				// road travellers are drawn from the painted townsfolk of the nearest people
				const f = folkKey(townCulture(seed), role, seed);
				return this.view.sprite(f.name, size * f.tall);
			},
			removeSprite: (sp) => this.view.removeSprite(sp),
			spawnFoe: (key, type, x, z) =>
				this.spawnMonster({ i: 200, kind: 'monster', x: Math.floor(x), y: Math.floor(z), type, level: Math.max(0, S.player.lvl - 1) }, key, 'cave'),
			foesAlive: (prefix) => this.monsters.some((m) => m.key.startsWith(prefix)),
			trade: (kind) => {
				this.keys.clear();
				shop(kind);
			},
			escortCaravan: () => this.hireAsGuard(),
			robbed: () => this.robCaravan(),
			resume: () => {
				this.refreshHud();
				this.resume();
			},
		});
		this.roads.camera = this.view.camera;
		this.crowd = new CrowdSystem(this.view.scene);
		this.bind();
		this.applyPrefs();
		hooks.applyPrefs = () => this.applyPrefs();
		hooks.refresh = () => this.refreshHud();
		hooks.resume = () => this.resume();
		hooks.startNew = (p, world) => {
			resetState(p, world);
			this.buffs = [];
			this.beginPlay();
			this.loadTown();
			ui.log(`Welcome to ${this.curSettlement().name} (${S.world.realms?.length ?? S.world.regions.length} ${S.world.importedFrom ? 'realms' : 'regions'}, ${S.world.settlements.length + S.world.dungeons.length} locations).`, 'gold');
			ui.log('Press O for Province Map, or walk out North/South gates into Seamless Wilderness.', 'info');
			ui.log(`First steps: ${STEPS[0].title}. ${STEPS[0].hint} (J shows the list.)`, 'gold');
		};
		saveHooks.failed = () => ui.log('SAVE FAILED: browser storage is full or blocked. Progress is not being kept.', 'bad');
		hooks.continueGame = async () => {
			if (!(await load())) {
				this.toTitle();
				ui.log('Could not load the save.', 'bad');
				return;
			}
			this.buffs = [];
			this.beginPlay();
			if (S.loc.kind === 'dungeon') this.loadDungeon(S.loc.id, S.loc.floor, 'top');
			else this.loadTown();
		};
		hooks.respawn = () => {
			const p = S.player;
			p.hp = Math.ceil(maxHp(p) / 2);
			p.mp = maxMp(p);
			const spared = deathSpared();
			if (!spared) p.gold = Math.floor(p.gold / 2);
			sleepUntilMorning();
			this.dead = false;
			this.wildReturn = null;
			this.loadTown();
			ui.log(spared ? `You wake with your purse untouched. ${spared} watches over you.` : 'You wake in the Inn, lighter of purse.', spared ? 'gold' : 'info');
			this.resume();
		};
		hooks.toTitle = () => this.toTitle();
		hooks.where = (key) => this.where(key);
		hooks.drawMap = (c) => this.drawMap(c, true);
		hooks.travelTo = (dest, mode, pace) => this.travelTo(dest, mode, pace);
		hooks.walkWilderness = () => this.enterWildernessFromTown('S');
		hooks.camp = () => this.camp();
		hooks.applyBuff = (b) => this.addBuff(b.kind, b.power, b.dur);
		hooks.pickpocket = (npc) => this.pickpocket(npc);
		hooks.resistArrest = () => this.resistArrest();
		// towns below, above or beneath the sea have no gate to be thrown out of; the ban still holds on return
		hooks.expel = () => {
			if (!this.curSettlement().layer) this.enterWildernessFromTown('S');
		};
		hooks.reloadTown = () => this.loadTown();
		hooks.worldPos = () => (this.map?.kind === 'wilderness' && this.wild ? { x: this.wild.ox + this.px, z: this.wild.oz + this.pz } : null);
		// the save has already been read into the state: only the scene needs building
		hooks.reloadSaved = () => {
			this.buffs = [];
			this.beginPlay();
			if (S.loc.kind === 'dungeon') this.loadDungeon(S.loc.id, S.loc.floor, 'top');
			else this.loadTown();
		};
		hooks.syncCompanions = () => this.syncCompanions();
		hooks.enterSewer = () => this.loadSewer();
		hooks.delve = (def) => this.enterCustomDungeon(def);
		hooks.enterSkyworld = () => this.loadSkyworld();
		hooks.enterArena = () => this.loadArena();
		hooks.enterUnderwater = () => this.loadUnderwater();
		hooks.enterShipBoard = () => this.loadShipBoard();
		hooks.pitchCampfire = () => this.pitchCampfire();
		this.toTitle();
		this.last = performance.now();
		requestAnimationFrame(this.frame);
	}

	applyPrefs() {
		this.view.bright = prefs.bright;
		this.view.setFov(prefs.fov);
		this.view.setQuality(prefs.quality);
		this.crowd.density = this.view.preset.crowd;
		ui.applyA11y();
		showKeyHelp();
	}

	curSettlement() {
		return S.world.settlements.find((s) => s.id === S.settlementId) ?? S.world.settlements[0];
	}

	addBuff(kind: ActiveBuff['kind'], power: number, dur: number) {
		if (kind === 'cure') {
			S.player.affliction = 'none';
			S.player.beastForm = false;
			S.player.hp = Math.min(maxHp(S.player), S.player.hp + 20);
			return;
		}
		const ex = this.buffs.find((b) => b.kind === kind);
		if (ex) {
			ex.power = Math.max(ex.power, power);
			ex.rem = Math.max(ex.rem, dur);
		} else {
			this.buffs.push({ kind, power, rem: dur });
		}
	}

	buffPower(kind: ActiveBuff['kind']): number {
		return this.buffs.find((b) => b.kind === kind)?.power ?? 0;
	}

	// ---------- flow ----------
	toTitle() {
		this.mode = 'title';
		this.clearEntities();
		this.map = this.town.map;
		this.meta = this.town.meta;
		this.view.build(this.map);
		this.px = this.town.spawn.x + 0.5;
		this.py = 0;
		this.pz = this.town.spawn.y + 0.5;
		this.pitch = 0;
		audio.music('title');
		ui.showHud(false);
		titleScreen();
	}

	beginPlay() {
		this.mode = 'play';
		this.dead = false;
		ui.showHud(true);
		this.pitch = 0;
		ui.weaponArt();
		this.refreshHud();
	}

	refreshHud() {
		ui.weaponArt();
		const bt = this.buffs.map((b) => `${b.kind} ${Math.ceil(b.rem)}s`).join(' · ');
		const lg = lightGemLabel(S.stealth.lightGem);
		const gp = GENRE_PROFILES[S.worldSim.genre] ?? GENRE_PROFILES.fantasy;
		const ss = S.souls;
		const tag =
			`${this.sneak ? ' [SNEAK]' : ''}${this.blocking ? ' [BLOCK]' : ''}${this.buffPower('levitate') > 0 ? ' [FLY]' : ''}` +
			` · STA ${Math.round(ss.stamina)} · FLK ${ss.flasks} · GEM ${S.stealth.lightGem}% (${lg.text})` +
			` · ${gp.name.toUpperCase()}${ss.worldPhase !== 'normal' ? ` · ${ss.worldPhase.toUpperCase()}` : ''}` +
			`${S.stealth.bendTimeTimer > 0 ? ' [BEND TIME]' : ''}${S.stealth.darkVisionTimer > 0 ? ' [DARK VISION]' : ''}`;
		const outdoors = this.map?.kind === 'town' || this.map?.kind === 'wilderness' || this.map?.kind === 'wild';
		ui.hud(this.locName(), bt, tag, outdoors ? this.curWeather.label : '');
	}

	locName(): string {
		if (this.map?.kind === 'sewer') return `${this.curSettlement().name} Sewers & Underdark`;
		if (this.map?.kind === 'sky') return 'Skyworld Floating Islands';
		if (this.map?.kind === 'arena') return `${this.curSettlement().name} Gladiator Arena`;
		if (this.map?.kind === 'underwater') return 'Underwater Reefs & Drowned Ruins';
		if (this.map?.kind === 'ship') return 'High Seas — Ship Boarding Deck';
		if (this.map?.kind === 'wilderness' && this.wild) {
			const here = this.placeNames(Math.floor((this.wild.ox + this.px) / WILD_SCALE), Math.floor((this.wild.oz + this.pz) / WILD_SCALE));
			const ns = this.wild.nearSettlement ? ` · Near ${this.wild.nearSettlement.s.name} (${this.wild.nearSettlement.dist}m)` : '';
			const nd = this.wild.nearDungeon ? ` · ${this.wild.nearDungeon.d.name} (${this.wild.nearDungeon.dist}m)` : '';
			let wpText = '';
			if (S.waypoint) {
				const curWx = this.wild.ox + this.px;
				const curWz = this.wild.oz + this.pz;
				const dx = S.waypoint.x * WILD_SCALE - curWx;
				const dz = S.waypoint.y * WILD_SCALE - curWz;
				const dist = Math.round(Math.hypot(dx, dz));
				const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
				const ang = Math.atan2(dx, -dz);
				const dir = dirs[Math.round(((ang < 0 ? ang + Math.PI * 2 : ang) / (Math.PI * 2)) * 8) % 8];
				wpText = ` · Waypoint: ${S.waypoint.name} [${dir} ${dist}m]`;
			}
			return `Overworld (${this.wild.climate})${wpText}${ns}${nd}${here ? ` · ${here}` : ''}`;
		}
		if (this.map?.kind === 'wild') return 'Wilderness Ambush';
		if (this.inside) return genInterior(this.inside, this.insideKey).label;
		if (this.map.kind === 'mega' && this.mega) return this.mega.label;
		if (S.loc.kind === 'town') return `${this.curSettlement().name} (${this.curSettlement().kind} · ${this.curSettlement().region})`;
		const d = S.world.dungeons.find((x) => x.id === (S.loc as { id: string }).id);
		return `${d?.name ?? 'Dungeon'} — depth ${(S.loc as { floor: number }).floor + 1}`;
	}

	resume() {
		if (this.mode !== 'play' || this.dead || ui.open) return;
		this.keys.clear();
		this.lock();
		setTimeout(() => {
			if (!document.pointerLockElement && !ui.open && this.mode === 'play') ui.hintClick(true);
		}, 250);
	}

	lock() {
		try {
			const r = this.canvas.requestPointerLock() as unknown;
			if (r && typeof (r as Promise<void>).catch === 'function') (r as Promise<void>).catch(() => {});
		} catch {
			/* needs gesture */
		}
	}

	/** where the townsfolk stood when last left, so a step indoors does not send them back to the start */
	townMemo = new Map<string, { x: number; z: number; hx: number; hz: number; tx: number; tz: number; wait: number; at: number }>();

	clearEntities(sameCountry = false) {
		this.fires?.clear();
		this.fireSeen = false;
		if (this.map?.kind === 'town') {
			const at = S.day * 1440 + S.clock;
			for (const { id, x, z, hx, hz, tx, tz, wait } of this.npcs) this.townMemo.set(id, { x, z, hx, hz, tx, tz, wait, at });
		}
		this.roads?.clear();
		// a place already challenged stays so while the same country is redrawn
		if (!sameCountry) resetSites();
		this.airships?.clear();
		this.fauna?.clear();
		this.crowd.clear();
		this.chatter?.clear();
		this.rite = null;
		this.leaveBoat?.();
		this.hideOutposts?.();
		this.gunfire = null;
		this.view.season = localCalendar(S.world, S.world.settlements.find((s) => s.id === S.settlementId), S.day).season;
		for (const t of this.tracks) this.view.removeSprite(t.sprite);
		this.tracks = [];
		this.beastTrust = {};
		for (const n of this.npcs) this.view.removeSprite(n.sprite);
		this.npcs = [];
		for (const ca of this.compActors) this.view.removeSprite(ca.sprite);
		this.compActors = [];
		for (const m of this.monsters) this.view.removeSprite(m.sprite);
		for (const c of this.chests) this.view.removeSprite(c.sprite);
		for (const p of this.projs) this.view.removeSprite(p.sprite);
		for (const f of this.fx) this.view.removeSprite(f.sprite);
		for (const d of this.dying) this.view.removeSprite(d.sprite);
		this.dying = [];
		this.monsters = [];
		this.chests = [];
		this.projs = [];
		this.snares.clear();
		this.view.fx3d.clear();
		if (this.captive) this.view.removeSprite(this.captive.sprite);
		this.captive = null;
		this.fx = [];
		this.doorHp.clear();
	}

	grantSkill(id: Parameters<typeof useSkill>[1], amt = 1) {
		const before = S.player.skills?.[id] ?? 0;
		const res = useSkill(S.player, id, amt);
		const title = earned(id, before, S.player.skills?.[id] ?? 0);
		if (title) ui.log(title, 'gold');
		if (res.leveled) {
			S.player.hp = maxHp(S.player);
			S.player.mp = maxMp(S.player);
			audio.sfx('levelup');
		} else if (res.skilled) {
			audio.sfx('skillup');
		}
		res.msgs.forEach((m) => ui.log(m, 'gold'));
	}

	// ---------- 3D world queries ----------
	tileAt(x: number, z: number): number {
		const tx = Math.floor(x);
		const ty = Math.floor(z);
		if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return T.WALL;
		return this.map.t[ty * this.map.w + tx];
	}

	elevAt(x: number, z: number): number {
		if (!this.map.elev) return 0;
		const tx = Math.floor(x);
		const ty = Math.floor(z);
		if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return 0;
		return this.map.elev[ty * this.map.w + tx];
	}

	/**
	 * Moves the player to the nearest place they can actually walk from. Arrivals can land on a tile edge,
	 * overlapping a wall or a ledge, where every step would be refused.
	 */
	findFooting() {
		const free = (x: number, z: number) => {
			const y = this.elevAt(x, z);
			if (this.blocked(x, z, 0.3, y)) return false;
			return [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([dx, dz]) => !this.blocked(x + dx, z + dz, 0.3, y));
		};
		if (free(this.px, this.pz)) return;
		const tx = Math.floor(this.px);
		const tz = Math.floor(this.pz);
		for (let r = 0; r < 10; r++) {
			const ring: [number, number][] = [];
			for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dz)) === r) ring.push([tx + dx + 0.5, tz + dz + 0.5]);
			ring.sort((a, b) => Math.hypot(a[0] - this.px, a[1] - this.pz) - Math.hypot(b[0] - this.px, b[1] - this.pz));
			const spot = ring.find(([x, z]) => free(x, z));
			if (spot) {
				[this.px, this.pz] = spot;
				this.py = this.elevAt(this.px, this.pz);
				return;
			}
		}
	}

	blocked(x: number, z: number, r: number, actorY = this.py): boolean {
		for (const [ox, oz] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
			const tx = Math.floor(x + ox);
			const ty = Math.floor(z + oz);
			if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return true;
			const idx = ty * this.map.w + tx;
			const k = this.map.t[idx];
			if (isSolid(k)) {
				if (k === T.DOOR) {
					this.map.t[idx] = T.FLOOR;
					audio.sfx('door');
					this.view.build(this.map);
					continue;
				}
				return true;
			}
			// Check elevation ledge step-up limit (0.55m unless jumping/levitating/climbing)
			if (this.map.elev && this.map.elev[idx] > actorY + 0.55) {
				return true;
			}
		}
		return false;
	}

	los(x0: number, z0: number, x1: number, z1: number): boolean {
		const d = Math.hypot(x1 - x0, z1 - z0);
		const n = Math.ceil(d / 0.25);
		for (let i = 1; i < n; i++) {
			const f = i / n;
			if (isSolid(this.tileAt(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f))) return false;
		}
		return true;
	}

	jump() {
		if (this.buffPower('levitate') > 0) return;
		if (this.grounded) {
			const jSk = S.player.skills?.jumping ?? 10;
			const ath = hasTrait(S.player, 'athletic') ? 1.2 : 1;
			this.vy = (3.8 + jSk * 0.025) * ath;
			this.grounded = false;
			if (Math.random() < 0.25) this.grantSkill('jumping', 1);
		}
	}

	toggleBeastForm() {
		const p = S.player;
		if (p.affliction !== 'werewolf') return ui.log('Only lycanthropes can shift into Beast Form.', 'dim');
		p.beastForm = !p.beastForm;
		audio.sfx(p.beastForm ? 'boom' : 'cast');
		ui.log(p.beastForm ? 'You shift into a savage Werewolf! (+STR/AGI/END, Beast Claws)' : 'You return to mortal form.', 'gold');
		this.refreshHud();
	}

	// ---------- update ----------
	perf = new Perf();
	/** the frame in which a townsperson's walk was last worked out */
	routedAt = -1;
	/** seconds until the next distant blast, in a besieged town */
	gunfire: number | null = null;
	squabble: string[] = [];
	squabbleIn = 120;
	warnIn = 5;
	/** rune stones woken in order on this floor */
	runes = 0;
	/** tiles holding snares of the player's setting */
	snares = new Set<number>();
	speckT = 0;
	captive: { x: number; z: number; sprite: THREE.Sprite } | null = null;
	/** plates with a load left on them */
	laden = new Set<number>();
	/** which light crystals burn */
	lit: boolean[] = [];
	rockfall: { x: number; z: number; wait: number; armed: boolean } | null = null;
	aboard = false;
	boatSpeed = 0;
	hull: THREE.Group | null = null;
	boatBox = new THREE.BoxGeometry(1, 1, 1);
	posts: THREE.Group[] = [];
	postMats = new Map<string, THREE.Material>();
	pendingDeed = '';
	/** half the width of the minimap, in tiles */
	miniHalf = 12;
	lastWarning = '';
	/** the gathering being held in this town, if any */
	rite: { x: number; z: number; rite: CultureRite } | null = null;
	/** signs of hunted beasts in the current stretch of wilderness */
	tracks: { x: number; z: number; quest: string; sign: string; sprite: THREE.Sprite }[] = [];

	frame = (now: number) => {
		requestAnimationFrame(this.frame);
		const spent = now - this.last;
		const dt = Math.min(0.05, (now - this.last) / 1000);
		this.last = now;
		this.t += dt;
		if (this.mode === 'title') {
			this.yaw += dt * 0.12;
			this.view.handsState = null;
			this.view.render(this.px, this.py, this.pz, this.yaw, 0, 0, this.t);
			this.perf.tick(spent, this.view.renderer);
			return;
		}
		if (!ui.open && !this.dead) this.update(dt);
		else if (ui.open) this.padInPanel();
		const bob = this.moving && this.grounded && !prefs.reducedMotion ? Math.sin(this.bobT) * 0.014 : 0;
		this.view.handsState = this.dead || this.photoMode || this.aboard ? null : { moving: this.moving ? 1 : 0, blocking: this.blocking };
		document.body.classList.toggle('vm3d', prefs.hands3d);
		this.view.render(this.px, this.py, this.pz, this.yaw, this.pitch, bob, this.t);
		this.perf.tick(spent, this.view.renderer);
	};

	update(dt: number) {
		const p = S.player;
		this.venturesFrame(dt);
		this.atkCd -= dt;
		this.spellCd -= dt;
		if (this.mouseDown) this.attack(this.lastSwingDir);

		// Regen & buffs
		if (!hasTrait(p, 'lowMagic')) p.mp = Math.min(maxMp(p), p.mp + dt * (0.38 + effAttr(p, 'int') * 0.045));
		if (hasTrait(p, 'rapidHeal')) p.hp = Math.min(maxHp(p), p.hp + dt * 0.55);
		for (const b of this.buffs.slice()) {
			b.rem -= dt;
			if (b.rem <= 0) this.buffs.splice(this.buffs.indexOf(b), 1);
		}
		this.view.lightBoost = this.buffPower('light') > 0 ? 1 : 0;

		// Vampire sunlight burn
		if (p.affliction === 'vampire' && (this.map.kind === 'town' || this.map.kind === 'wilderness') && this.view.daylight > 0.6) {
			this.sunT -= dt;
			if (this.sunT <= 0) {
				this.sunT = 2.5;
				p.hp -= 2;
				ui.log('Sunlight burns your vampiric flesh!', 'bad');
				if (p.hp <= 0) this.die();
			}
		}

		// Movement (keyboard + gamepad + 3D physics: jump, climb, swim, levitate)
		const gp = this.pollGamepad(dt);
		let ix = gp.ix;
		let iz = gp.iz;
		const k = this.keys;
		if (k.has('KeyW') || k.has('ArrowUp')) iz -= 1;
		if (k.has('KeyS') || k.has('ArrowDown')) iz += 1;
		if (k.has('KeyA')) ix -= 1;
		if (k.has('KeyD')) ix += 1;
		if (k.has('ArrowLeft')) this.yaw += 2.2 * dt;
		if (k.has('ArrowRight')) this.yaw -= 2.2 * dt;
		if (this.aboard) {
			// at the oars, forward and back row; left and right steer
			this.sail(dt, -iz, -ix);
			ix = iz = 0;
		}
		this.moving = Math.abs(ix) > 0.01 || Math.abs(iz) > 0.01;

		const under = this.tileAt(this.px, this.pz);
		const levitating = this.buffPower('levitate') > 0 || this.flying();
		const overburdened = carryWeight(p) > maxCarryWeight(p);
		const horseBoost = boost.riding(this.rideSpeed()) * speedBonus();

		if (this.moving) {
			const len = Math.max(1, Math.hypot(ix, iz));
			ix /= len;
			iz /= len;
			const athBonus = (p.skills?.athletics ?? 10) * 0.012 + this.buffPower('speed') * 0.18 + (p.beastForm ? 1.3 : 0);
			const running = k.has('ShiftLeft') || k.has('ShiftRight') || gp.run;
			const swimBonus = under === T.WATER ? 0.55 + (p.skills?.swimming ?? 10) * 0.005 : 1;
			const terrainMult = under === T.WATER ? swimBonus : under === T.ICE ? 1.25 : 1;
			const encMult = overburdened ? 0.55 : 1;
			const lpen = limbPenalty(S.limbs, p);
			const aug = augmentBonuses(S.limbs);
			const wxMult = this.map.kind === 'town' || this.map.kind === 'wilderness' ? this.curWeather.speedMult : 1;
			const sp = ((running ? 4.5 : this.sneak ? 1.7 : 2.9) + athBonus) * this.hurtLeg() * terrainMult * encMult * horseBoost * lpen.speedMult * (1 + aug.speed) * wxMult;
			const s = Math.sin(this.yaw);
			const c = Math.cos(this.yaw);
			const dx = (c * ix + s * iz) * sp * dt;
			const dz = (-s * ix + c * iz) * sp * dt;

			const open = this.map.kind === 'town' || this.map.kind === 'wilderness';
			const bx = this.blocked(this.px + dx, this.pz, R_PLAYER, this.py) || (open && (this.roads.blocks(this.px + dx, this.pz, this.px, this.pz) || this.palisadeBlocks(this.px + dx, this.pz, this.px, this.pz)));
			const bz = this.blocked(this.px, this.pz + dz, R_PLAYER, this.py) || (open && (this.roads.blocks(this.px, this.pz + dz, this.px, this.pz) || this.palisadeBlocks(this.px, this.pz + dz, this.px, this.pz)));
			if (!bx) this.px += dx;
			if (!bz) this.pz += dz;

			// Daggerfall Wall Climbing: press against a wall/ledge while holding Space + forward
			if ((bx || bz) && k.has('Space') && !levitating) {
				const climbSp = (1.6 + (p.skills?.climbing ?? 10) * 0.025) * (hasTrait(p, 'athletic') ? 1.2 : 1);
				this.py = Math.min(3.0, this.py + climbSp * dt);
				this.vy = 0;
				this.grounded = false;
				if (Math.random() < 0.05) this.grantSkill('climbing', 1);
			}

			// Levitation vertical flight along look pitch
			if (levitating && iz < 0) {
				this.py = Math.max(0, Math.min(3.1, this.py + Math.sin(this.pitch) * sp * dt));
			}

			const bs = dt * (sp > 3.2 ? 12 : 8);
			this.bobT += bs;
			this.stepAcc += bs;
			if (this.stepAcc > Math.PI && this.grounded) {
				this.stepAcc -= Math.PI;
				audio.footstep(surfaceOf(under, !!this.inside), !!this.inside || this.map.kind === 'dungeon');
				if (running && Math.random() < 0.07) this.grantSkill('athletics', 1);
				if (under === T.WATER && Math.random() < 0.12) this.grantSkill('swimming', 1);
			}
		}

		// a swimmer is carried by the current, though never into a wall
		if (under === T.WATER && !levitating && !this.aboard) {
			const [cx, cz] = currentAt(this.view.water, this.px, this.pz);
			const k = 0.75;
			if (cx && !this.blocked(this.px + cx * dt * k, this.pz, R_PLAYER, this.py)) this.px += cx * dt * k;
			if (cz && !this.blocked(this.px, this.pz + cz * dt * k, R_PLAYER, this.py)) this.pz += cz * dt * k;
		}

		// Gravity & floor elevation settling
		// a swimmer sits down in the water, head above the surface, rather than walking on it
		const swimming = this.tileAt(this.px, this.pz) === T.WATER && !this.aboard && (this.map.kind === 'wilderness' || this.map.kind === 'town' || this.map.kind === 'wild');
		const floorY = this.elevAt(this.px, this.pz) - (swimming ? 0.3 : 0);
		if (levitating) {
			this.vy = 0;
			this.grounded = false;
			if (k.has('Space')) this.py = Math.min(3.1, this.py + 2.4 * dt);
			if (k.has('KeyC')) this.py = Math.max(floorY, this.py - 2.4 * dt);
		} else {
			this.vy -= 11.5 * dt;
			this.py += this.vy * dt;
			if (this.py <= floorY) {
				this.py = floorY;
				this.vy = 0;
				this.grounded = true;
			} else {
				this.grounded = false;
			}
		}

		// Seamless wilderness chunk streaming
		this.checkWildernessStream();

		// Hazards (traps, lava, drowning in deep water)
		this.hazardT -= dt;
		const foot = this.tileAt(this.px, this.pz);
		if (foot === T.TRAP && this.grounded && this.hazardT <= 0) {
			this.hazardT = 1.6;
			const dmg = 5 + Math.floor(Math.random() * 6);
			p.hp -= dmg;
			audio.sfx('trap');
			ui.hurt();
			ui.log(`You trigger a spike trap for ${dmg} damage!`, 'bad');
			if (p.hp <= 0) this.die();
		} else if (foot === T.LAVA && this.grounded && this.hazardT <= 0) {
			this.hazardT = 0.9;
			const dmg = Math.round(6 * (hasTrait(p, 'darkWeak') ? 1.25 : 1));
			p.hp -= dmg;
			audio.sfx('hurt');
			ui.hurt();
			ui.log(`Magma sears you for ${dmg} damage!`, 'bad');
			if (p.hp <= 0) this.die();
		} else if ((foot === T.WATER && this.map.kind === 'dungeon' || this.map.kind === 'underwater') && this.buffPower('waterBreath') <= 0) {
			this.breath -= dt;
			if (this.breath <= 0 && this.hazardT <= 0) {
				this.hazardT = 1.2;
				p.hp -= 4;
				ui.hurt();
				ui.log('You are gasping for air in the flooded chamber!', 'bad');
				if (p.hp <= 0) this.die();
			}
		} else {
			this.breath = 12 + (p.skills?.swimming ?? 10) * 0.2;
		}

		// Explore
		const ex = Math.floor(this.px);
		const ey = Math.floor(this.pz);
		const { w, h } = this.map;
		for (let y = ey - 3; y <= ey + 3; y++)
			for (let x = ex - 3; x <= ex + 3; x++) {
				if (x < 0 || y < 0 || x >= w || y >= h) continue;
				if ((x - ex) ** 2 + (y - ey) ** 2 <= 11) this.map.explored[y * w + x] = 1;
			}

		advanceClock(dt * 2);
		// Milestones #21, #23, #24: Cycle of Life, Soulsborne Stamina/Rally & Immersive Stealth Light Gem/Lean/Bend Time
		S.souls.maxStamina = boost.maxStamina();
		tickSouls(S.souls, dt, this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'), this.blocking);
		tickStealthTimers(S.stealth, dt);
		S.stealth.lightGem = computeLightGem(this.map, this.px, this.pz, this.view.daylight, this.sneak, S.stealth);
		const noiseMult = surfaceNoiseMult(this.map, this.px, this.pz, S.stealth);
		if (this.keys.has('KeyW') || this.keys.has('KeyS') || this.keys.has('KeyA') || this.keys.has('KeyD')) {
			S.stealth.noiseLevel = Math.min(100, Math.round((this.sneak ? 18 : 58) * noiseMult * boost.noise()));
		}
		this.view.leanOffset += (S.stealth.lean * 0.42 - this.view.leanOffset) * Math.min(1, dt * 10);
		this.view.worldPhase = S.souls.worldPhase;
		const here = this.curSettlement();
		this.view.skyWhere = { seed: S.world.seed, region: this.wild ? `${Math.floor((this.map.origin?.x ?? 0) / 320)},${Math.floor((this.map.origin?.z ?? 0) / 320)}` : `${here.id}:${this.mega?.kind ?? ''}` };
		const cycNews = tickCycleSim(S.cycleSim, S.world, S.day);
		if (cycNews) ui.log(`Chronicle: ${cycNews}`, 'info');
		const lwNews = tickLivingWorld(S.livingWorld, S.world, S.day);
		if (lwNews) ui.log(lwNews, 'info');
		for (const line of tickTimes()) ui.log(line, 'bad');
		setToday(S.day);
		const crown = tickEstate(estate(), S.day, townMood);
		if (crown) ui.log(crown, 'bad');
		for (const n of tickSaga()) ui.log(n.text, n.good ? 'good' : 'bad');
		const survWarn = tickSurvival(S.empire.survival, dt, this.wild?.climate ?? this.curSettlement().climate);
		if (survWarn && Math.random() < 0.02) ui.log(survWarn, 'bad');
		const ts = timeScaleForStealth(S.stealth);
		const outdoors = this.map.kind === 'town' || this.map.kind === 'wild' || this.map.kind === 'wilderness' || this.map.kind === 'mega';
		if (outdoors) {
			const hr = S.clock / 60;
			this.view.daylight = hr <= 5 || hr >= 20 ? 0 : hr < 7 ? (hr - 5) / 2 : hr <= 18 ? 1 : (20 - hr) / 2;
			const curSet = this.curSettlement();
			const cal = localCalendar(S.world, curSet, S.day);
			this.curWeather = weatherAt(S.world.seed, S.day, S.clock, this.wild?.climate ?? curSet.climate, cal.season, {
				genre: this.view.genre,
				phase: S.souls.worldPhase,
				look: this.map.kind === 'wilderness' ? this.wild?.look : undefined,
				forces: S.world.forces,
				city: this.map.kind === 'town' && curSet.kind === 'city',
			});
			// caves and the sea floor have steady light and no weather
			const layer = this.map.kind === 'town' ? curSet.layer : this.map.kind === 'wilderness' ? this.wildLayer : this.map.kind === 'mega' ? this.view.layer : undefined;
			if (layer === 'deep' || layer === 'sea') {
				this.view.daylight = layer === 'deep' ? 0.3 : 0.55;
				this.curWeather = { ...WEATHER.clear, label: layer === 'deep' ? 'Underground' : 'Undersea' };
			}
		}
		// breathing foul air wears you down, though never past a quarter of your health
		if (outdoors && foul(this.curWeather.kind, S.world.forces)) {
			if (this.foulT <= 0) ui.log(`The ${this.curWeather.label.toLowerCase()} burns your throat. Get indoors${p.eq.head ? '' : ', or cover your head'}.`, 'bad');
			this.foulT += dt;
			// something over the head halves the harm
			if (this.foulT >= (p.eq.head ? 30 : 15)) {
				this.foulT = 0.01;
				if (p.hp > maxHp(p) * 0.25) p.hp -= 1;
				this.refreshHud();
			}
		} else this.foulT = 0;
		drawWeatherOverlay(this.wxCanvas, this.curWeather.look, this.t, outdoors);
		this.view.weather = outdoors ? this.curWeather.look : null;
		for (const s of this.view.wfx.takeStrikes()) audio.thunder(s.dist);
		this.view.hour = S.clock / 60;
		this.view.day = S.day;
		this.view.cloudCover = this.curWeather.look.cover;
		this.roads.update(dt * ts, this.px, this.pz);
		this.airships.update(dt * ts);
		const kind = this.map.kind;
		const soundLayer = kind === 'town' ? this.curSettlement().layer : kind === 'wilderness' ? this.wildLayer : undefined;
		audio.scape(
			{
				place: soundLayer === 'deep' || kind === 'sewer' ? 'deep' : soundLayer === 'sea' || kind === 'underwater' ? 'sea' : soundLayer === 'sky' || kind === 'sky' ? 'sky' : kind === 'town' ? 'town' : kind === 'wilderness' || kind === 'wild' ? 'wild' : kind === 'dungeon' ? 'deep' : 'indoors',
				look: kind === 'wilderness' && this.wild ? this.wild.look : undefined,
				night: S.clock < 360 || S.clock > 1170,
				weather: this.curWeather.kind,
				train: this.roads.things.some((t) => t.kind === 'train' && Math.hypot(t.x - this.px, t.z - this.pz) < 16),
				cart: this.roads.things.some((t) => t.speed !== 0 && (t.kind === 'wagon' || t.kind === 'caravan' || t.kind === 'circus') && Math.hypot(t.x - this.px, t.z - this.pz) < 6),
			},
			dt,
		);
		this.fauna.update(dt * ts, this.px, this.pz);
		this.updateNpcs(dt * ts);
		if (this.map.kind === 'town') {
			this.crowd.update(dt * ts, this.map, this.px, this.pz, this.yaw, S.clock / 60, this.curWeather.shelter, this.view.daylight, this.view.bright);
		}
		this.updateChatter(dt);
		this.rumble(dt);
		this.partyTalk(dt);
		this.petWarning(dt);
		this.updateCompanions(dt * ts);
		this.updateMonsters(dt * ts);
		this.updateProjectiles(dt);
		this.tickDelve(dt * ts);
		for (const f of this.fx.slice()) {
			f.life -= dt;
			const k2 = 1 - f.life / f.max;
			f.sprite.scale.setScalar(0.6 + k2 * 1.8);
			f.sprite.material.opacity = Math.max(0, f.life / f.max);
			if (f.life <= 0) {
				this.view.removeSprite(f.sprite);
				this.fx.splice(this.fx.indexOf(f), 1);
			}
		}
		this.tickPresence(dt);
		if (this.map.kind === 'dungeon') {
			this.dripT -= dt;
			if (this.dripT <= 0) {
				this.dripT = 3 + Math.random() * 7;
				audio.sfx('drip');
			}
			for (const c of this.chests) {
				const b = this.shade(Math.hypot(c.x - this.px, c.z - this.pz));
				c.sprite.material.color.setScalar(b);
			}
		}
		this.updateTarget();
		const it = this.findInteract();
		ui.prompt(it ? it.label : null);

		this.hudT += dt;
		if (this.hudT > 0.15) {
			this.hudT = 0;
			this.refreshHud();
		}
		this.miniT += dt;
		if (this.miniT > 0.12) {
			this.miniT = 0;
			this.drawMap(this.mini, false);
			this.showGuide();
		}
	}
}

// behaviour lives in game/*.ts, grouped by concern, and is mixed into the class here
type Rites = typeof ritesMethods;
type Guidance = typeof guidanceMethods;
type Delving = typeof delvingMethods;
type Skirmish = typeof skirmishMethods;
type Presence = typeof presenceMethods;
type Boating = typeof boatingMethods;
type Homestead = typeof homesteadMethods;
type Beastlife = typeof beastlifeMethods;
type Warfront = typeof warfrontMethods;
type Tracks = typeof tracksMethods;
type Areas = typeof areasMethods;
type Townlife = typeof townlifeMethods;
type Wilds = typeof wildsMethods;
type Social = typeof socialMethods;
type Companions = typeof companionsMethods;
type Combat = typeof combatMethods;
type Streaming = typeof streamingMethods;
type Ventures = typeof venturesMethods;
type Monsters = typeof monstersMethods;
type Interaction = typeof interactionMethods;
type Input = typeof inputMethods;
type Hubs = typeof hubsMethods;
type Automap = typeof automapMethods;
export interface Game extends Presence, Skirmish, Guidance, Delving, Boating, Homestead, Beastlife, Warfront, Tracks, Rites, Areas, Townlife, Wilds, Social, Companions, Combat, Monsters, Interaction, Input, Hubs, Automap, Streaming, Ventures {}
Object.assign(Game.prototype, presenceMethods, skirmishMethods, guidanceMethods, delvingMethods, boatingMethods, homesteadMethods, beastlifeMethods, warfrontMethods, tracksMethods, ritesMethods, areasMethods, townlifeMethods, wildsMethods, socialMethods, companionsMethods, combatMethods, monstersMethods, interactionMethods, inputMethods, hubsMethods, automapMethods, streamingMethods, venturesMethods);
