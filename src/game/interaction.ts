import { banishedFrom, breakTaboo } from '../lawcraft';
import * as THREE from 'three';
import { openLockpickGame } from '../activities';
import { audio } from '../audio';
import { POTIONS, makeReagent,makeRelic,randomLoot } from '../items';
import { type Npc } from '../npc';
import { BOON_TEXT, boonOf, useWonder, wonderGold, wonderOf, wonderUsed } from '../boons';
import { localTown } from '../culturelife';
import { effAttr, gainXp, hasTrait, maxHp, maxMp } from '../player';
import { useSite } from '../sites';
import { relicName } from '../quests';
import { RNG } from '../rng';
import { cookingScreen, houseScreen,shop,worldHubScreen } from '../screens';
import { spriteTex } from '../sprites';
import { S, advanceClock,dstate } from '../state';
import { T } from '../types';
import { ui } from '../ui';
import { WILD_SCALE } from '../wilderness';
import { Chest } from './shared';
import type { Game } from '../game';
const lazyTransitScreen = (...args: Parameters<typeof import('../expansion_screens').transitScreen>) => void import('../expansion_screens').then((m) => m.transitScreen(...args));
const lazySoulsGraceScreen = (...args: Parameters<typeof import('../expansion_screens').soulsGraceScreen>) => void import('../expansion_screens').then((m) => m.soulsGraceScreen(...args));
const lazyLibraryScreen = (...args: Parameters<typeof import('../expansion_screens').libraryScreen>) => void import('../expansion_screens').then((m) => m.libraryScreen(...args));
const lazyHackMiniGame = (...args: Parameters<typeof import('../expansion_screens').hackMiniGame>) => void import('../expansion_screens').then((m) => m.hackMiniGame(...args));

export const interactionMethods = {
	// ---------- actions ----------
	findInteract(this: Game): { label: string; run: () => void } | null {
		// people, doors and finds come first; animals are offered when nothing else is in reach
		return this.findYielded() ?? this.findParley() ?? this.findRite() ?? this.findTrack() ?? this.findDelving() ?? this.findOutpost() ?? this.findFixture() ?? this.findBeast();
	},

	findFixture(this: Game): { label: string; run: () => void } | null {
		for (const c of this.chests) {
			if (c.opened) continue;
			if (Math.hypot(c.x - this.px, c.z - this.pz) < 1.5 && Math.abs(c.y - this.py) < 1.2) {
				if (c.locked) return { label: '[E] Pick locked chest', run: () => this.pickChest(c) };
				return { label: c.relicQuest ? '[E] Take the relic' : '[E] Open chest', run: () => this.openChest(c) };
			}
		}
		const road = this.map.kind === 'town' || this.map.kind === 'wilderness' ? this.roads.find(this.px, this.pz) : null;
		if (road) return road;
		if (this.map.kind === 'wilderness' && this.wild?.sites) {
			const w = this.wild;
			const site = useSite(
				w.sites!,
				this.px,
				this.pz,
				{ layer: this.wildLayer, look: w.look, cellX: Math.floor((w.ox + this.px) / WILD_SCALE), cellY: Math.floor((w.oz + this.pz) / WILD_SCALE), originX: w.ox, originZ: w.oz },
				{
					trade: (kind) => {
						this.keys.clear();
						shop(kind);
					},
					foesAlive: (prefix) => this.monsters.some((m) => m.key.startsWith(prefix)),
					spawnFoe: (key, type, x, z) => this.spawnMonster({ i: 210, kind: 'monster', x: Math.floor(x), y: Math.floor(z), type, level: Math.max(0, S.player.lvl - 1) }, key, 'cave'),
					enterCavern: (def) => {
						advanceClock(10);
						this.enterCustomDungeon(def);
					},
				},
			);
			if (site) return site;
		}
		const crop = this.findHarvest();
		{
			const ffx = -Math.sin(this.yaw);
			const ffz = -Math.cos(this.yaw);
			let bn: Npc | null = null;
			let bd = 99;
			for (const n of this.npcs) {
				if (!n.sprite.visible) continue;
				const dx = n.x - this.px;
				const dz = n.z - this.pz;
				const d = Math.hypot(dx, dz);
				if (d > 2.4 || d >= bd) continue;
				if (d > 1.2 && Math.acos(Math.max(-1, Math.min(1, (dx * ffx + dz * ffz) / d))) > 0.9) continue;
				bn = n;
				bd = d;
			}
			if (bn) {
				const npc = bn;
				return { label: `[E] Talk to ${npc.name}`, run: () => this.talk(npc) };
			}
			if (this.map.kind === 'town') {
				const cp = this.crowd.findNearest(this.px, this.pz, this.yaw, S.clock / 60, this.curWeather.shelter);
				if (cp) {
					return {
						label: `[E] Talk to ${cp.name}`,
						run: () =>
							this.talk({
								id: cp.id,
								name: cp.name,
								role: cp.role,
								x: cp.x,
								z: cp.z,
								hx: cp.x,
								hz: cp.z,
								tx: cp.x,
								tz: cp.z,
								wait: 0,
								wander: false,
								size: 0.85,
								sprite: null as unknown as THREE.Sprite,
								face: cp.face,
							}),
					};
				}
			}
		}
		const fx = -Math.sin(this.yaw);
		const fz = -Math.cos(this.yaw);
		for (const [x, z] of [[this.px, this.pz], [this.px + fx * 1.15, this.pz + fz * 1.15]]) {
			const k = this.tileAt(x, z);
			const idx = Math.floor(z) * this.map.w + Math.floor(x);
			if (k === T.UP) {
				const top = S.loc.kind === 'dungeon' && S.loc.floor === 0;
				return { label: top ? '[E] Leave the dungeon' : '[E] Climb the stairs', run: () => this.stairs('up') };
			}
			if (k === T.DOWN) return { label: '[E] Descend the stairs', run: () => this.stairs('down') };
			if (k === T.LOCKED_DOOR) return { label: '[E] Pick locked door (Mini-Game)', run: () => this.tryLockedDoor(idx, false) };
			if (k === T.REINFORCED_DOOR) return { label: '[E] Pick Reinforced Steel Door (Indestructible)', run: () => this.tryLockedDoor(idx, true) };
			if (k === T.HATCH) return { label: '[E] Descend Sewer Hatch (Underdark)', run: () => this.loadSewer() };
			if (k === T.LADDER) {
				if (this.map.kind === 'sewer' || this.map.kind === 'underwater') return { label: '[E] Climb Ladder to Surface', run: () => this.loadTown() };
				return { label: '[E] Climb 3D Ladder', run: () => { this.py = Math.min(2.6, this.py + 1.5); ui.log('You climb the ladder.', 'info'); } };
			}
			if (k === T.PORTAL) {
				if (this.map.kind === 'sky') return { label: '[E] Return via Astral Portal', run: () => this.loadTown() };
				return { label: '[E] Step into Astral Sky-Portal', run: () => this.loadSkyworld() };
			}
			if (k === T.CAMPFIRE) return { label: '[E] Campfire (Cook / Rest)', run: () => cookingScreen() };
			if (k === T.GRACE) {
				return {
					label: '[E] Site of Grace / Lantern (Rest, Flasks, Covenants)',
					run: () => {
						this.keys.clear();
						lazySoulsGraceScreen(
							() => {
								if (S.loc.kind === 'dungeon') dstate(S.loc.id).killed = [];
								this.refreshHud();
							},
							() => {
								S.souls.summonActive = true;
								ui.log('Allied Phantom summoned to aid you in battle!', 'gold');
							},
							() => this.refreshHud(),
						);
					},
				};
			}
			if (k === T.ONEWAY_GATE) {
				return {
					label: '[E] Unlatch One-Way Shortcut Gate',
					run: () => {
						this.unlockTile(idx);
						ui.log('Shortcut gate unlatched! Loops cleanly back to the shrine.', 'gold');
					},
				};
			}
			if (k === T.MIST_WALL) {
				return {
					label: '[E] Traverse Boss Mist Wall',
					run: () => {
						this.unlockTile(idx);
						audio.sfx('cast');
						ui.log('You step through the golden mist into the Boss Arena!', 'gold');
					},
				};
			}
			if (k === T.TORCH) {
				const tx = Math.floor(x);
				const tz = Math.floor(z);
				const tKey = `${tx},${tz}`;
				const isOut = !!S.stealth.extinguished[tKey];
				return {
					label: isOut ? '[E] Relight Torch / Lamp' : '[E] Extinguish Torch / Lamp (Shadow Stealth)',
					run: () => {
						S.stealth.extinguished[tKey] = !isOut;
						audio.sfx('door');
						ui.log(isOut ? 'You relight the sconce.' : 'You douse the flame — the shadows deepen!', 'info');
						this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
					},
				};
			}
			if (k === T.BOOKSHELF) {
				return {
					label: '[E] Study Bookshelf (Library & Codex)',
					run: () => {
						this.keys.clear();
						lazyLibraryScreen(() => this.refreshHud());
					},
				};
			}
			if (k === T.ROPE) {
				return {
					label: '[E] Climb Rope Arrow',
					run: () => {
						this.py = Math.min(2.8, this.py + 1.6);
						ui.log('You ascend the stealth rope!', 'info');
					},
				};
			}
			const wonder = k === T.RUNESTONE && this.meta.get(idx)?.label.startsWith('Monument:') ? wonderOf(localTown()) : undefined;
			if (wonder) {
				const boon = boonOf(wonder.effect);
				return {
					label: `[E] ${wonder.name}: ${BOON_TEXT[boon]}`,
					run: () => {
						if (wonder.lore) ui.log(wonder.lore, 'info');
						if (boon === 'trade') return;
						if (wonderUsed()) return void ui.log('It has given what it will today.', 'info');
						useWonder();
						audio.sfx('grace');
						if (boon === 'learning') {
							const xp = 30 + S.player.lvl * 8;
							ui.log(`You study ${wonder.name}. (+${xp} experience)`, 'gold');
							for (const m of gainXp(S.player, xp)) ui.log(m, 'gold');
						} else if (boon === 'might') {
							this.addBuff('str', 5, 420);
							ui.log(`The sight of ${wonder.name} stiffens your arm. (+strength)`, 'gold');
						} else if (boon === 'fortune') {
							const gold = wonderGold(S.player.lvl);
							S.player.gold += gold;
							ui.log(`Wedged in its footing: ${gold} gold.`, 'gold');
						} else {
							S.player.hp = maxHp(S.player);
							this.addBuff('shield', 6, 420);
							ui.log(`You pray at ${wonder.name} and rise whole. (healed, shielded)`, 'gold');
						}
						this.refreshHud();
					},
				};
			}
			if (k === T.RUNESTONE) {
				return {
					label: '[E] Attune Standing Runestone (Skyrim Word Wall Blessing)',
					run: () => {
						S.souls.insight = Math.min(99, S.souls.insight + 3);
						S.player.mp = maxMp(S.player);
						S.souls.stamina = S.souls.maxStamina;
						audio.sfx('grace');
						ui.log('Ancient Word Wall resonates! (+3 Insight, MP & Stamina fully restored!)', 'gold');
						this.refreshHud();
					},
				};
			}
			if (k === T.BRIDGE && this.meta.get(idx)?.type === 'transit') {
				return {
					label: '[E] Transit Depot (Rail / Airship / Metro Timetables)',
					run: () => {
						this.keys.clear();
						lazyTransitScreen((destId) => {
							if (banishedFrom(destId)) return ui.log('You are exiled from that town.', 'bad');
							S.settlementId = destId;
							this.loadTown();
						});
					},
				};
			}
			if (k === T.BRIDGE && this.meta.get(idx)?.type === 'harbor') return { label: '[E] Harbor Dock (Dive Underwater / Sail)', run: () => worldHubScreen('sail') };
			if (k === T.PORTCULLIS) return { label: 'Iron Portcullis (find a Lever to raise)', run: () => ui.log('Sealed by an iron portcullis. Look for a nearby lever!', 'info') };
			if (k === T.LEVER) return { label: '[E] Pull iron lever', run: () => this.pullLever(idx) };
			if (k === T.TELEPORT) return { label: '[E] Step into Arcane Teleporter', run: () => this.useTeleport(idx) };
			if (k === T.SECRET_WALL) return { label: hasTrait(S.player, 'keenEye') ? '[E] Hidden door!' : '[E] Inspect suspicious wall', run: () => this.openSecret(idx) };
			if (k === T.TRAP) return { label: '[E] Disarm trap', run: () => this.disarmTrap(idx) };
			if (k === T.BED && this.inside === 'playerHouse') return { label: '[E] Rest / House Chest', run: () => houseScreen() };
			if (k === T.EXIT && this.megaBack) {
				const back = this.megaBack;
				return {
					label: '[E] Step outside',
					run: () => {
						this.loadMega(back.kind, back.district);
						this.px = back.x;
						this.pz = back.z;
					},
				};
			}
			if (k === T.EXIT) {
				if (this.map.kind === 'wild') {
					return {
						label: '[E] Continue journey',
						run: () => {
							const dest = this.wildReturn ?? { kind: 'settlement', id: S.settlementId };
							this.wildReturn = null;
							this.arriveAt(dest);
						},
					};
				}
				return { label: '[E] Leave', run: () => this.loadTown(undefined, this.insideKey || this.inside!) };
			}
			if (k === T.GATE && this.map.kind === 'wilderness' && this.wild) {
				if (this.wild.nearSettlement && this.wild.nearSettlement.dist < 30) {
					const s = this.wild.nearSettlement.s;
					return {
						label: `[E] Enter ${s.name}`,
						run: () => {
							if (banishedFrom(s.id)) return ui.log('The watch bars the gate: you are exiled from this town.', 'bad');
							S.settlementId = s.id;
							this.loadTown();
						},
					};
				}
				if (this.wild.nearDungeon && this.wild.nearDungeon.dist < 30) {
					const d = this.wild.nearDungeon.d;
					return { label: `[E] Enter ${d.name}`, run: () => this.loadDungeon(d.id, 0, 'top') };
				}
			}
			if (k === T.BDOOR || k === T.GATE) {
				const m = this.meta.get(idx);
				if (m) return { label: `[E] ${m.type === 'world' ? 'Open' : 'Enter'}: ${m.label}`, run: () => this.enterBuilding(m) };
			}
		}
		if (crop) return crop;
		return null;
	},

	pullLever(this: Game, idx: number): void {
		if (!this.floor) return;
		const targets = this.floor.leverLinks[idx] ?? [];
		for (const pIdx of targets) this.map.t[pIdx] = T.FLOOR;
		this.map.t[idx] = T.FLOOR;
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).levers!.push(`${S.loc.floor}:${idx}`);
		audio.sfx('secret');
		ui.log('You haul the iron lever! A distant portcullis grinds open!', 'gold');
		this.view.build(this.map);
	},

	useTeleport(this: Game, idx: number): void {
		const dest = this.floor?.teleports[idx];
		if (!dest) return;
		this.px = dest.x + 0.5;
		this.pz = dest.y + 0.5;
		this.py = this.elevAt(this.px, this.pz);
		audio.sfx('cast');
		ui.log('Arcane light warps you across the labyrinth!', 'info');
	},

	tryLockedDoor(this: Game, idx: number, indestructible = false): void {
		this.keys.clear();
		const techGenres = ['cyberpunk', 'steampunk', 'dieselpunk', 'wasteland', 'cosmic'];
		if (techGenres.includes(S.worldSim.genre)) {
			lazyHackMiniGame(indestructible ? 'Reinforced Security Vault' : 'Security Mag-Lock', indestructible ? 2 : 1, () => {
				this.unlockTile(idx);
				this.refreshHud();
				this.resume();
			});
			return;
		}
		openLockpickGame(
			indestructible ? 4 : 3,
			indestructible,
			() => {
				this.unlockTile(idx);
				ui.log('Lock picked cleanly!', 'good');
				this.refreshHud();
				this.resume();
			},
			indestructible
				? null
				: () => {
						audio.sfx('hit');
						if (Math.random() < Math.min(0.8, 0.25 + effAttr(S.player, 'str') * 0.03)) {
							this.unlockTile(idx);
							ui.log('You smash the wooden door to splinters!', 'good');
						} else {
							ui.log('The door shudders but holds. Hit it with your weapon or pick the lock!', 'bad');
						}
						this.resume();
					},
			() => this.resume(),
		);
	},

	unlockTile(this: Game, idx: number): void {
		this.map.t[idx] = T.FLOOR;
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).unlocked!.push(`${S.loc.floor}:${idx}`);
		audio.sfx('door');
		this.view.build(this.map);
	},

	openSecret(this: Game, idx: number): void {
		this.map.t[idx] = T.FLOOR;
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).secrets!.push(`${S.loc.floor}:${idx}`);
		audio.sfx('secret');
		ui.log('A hidden stone door grinds open!', 'gold');
		this.view.build(this.map);
	},

	disarmTrap(this: Game, idx: number): void {
		this.map.t[idx] = T.FLOOR;
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).traps!.push(`${S.loc.floor}:${idx}`);
		this.grantSkill('lockpicking', 2);
		audio.sfx('lock');
		ui.log('You disarm the floor trap.', 'good');
		this.view.build(this.map);
	},

	pickChest(this: Game, c: Chest): void {
		this.keys.clear();
		openLockpickGame(
			3,
			true,
			() => {
				c.locked = false;
				ui.log('Chest unlocked!', 'good');
				this.openChest(c);
				this.resume();
			},
			null,
			() => this.resume(),
		);
	},

	interact(this: Game): void {
		this.findInteract()?.run();
	},

	openChest(this: Game, c: Chest): void {
		if (c.opened) return;
		c.opened = true;
		c.sprite.material.map = spriteTex('chest_open');
		audio.sfx('chest');
		const p = S.player;
		if (S.loc.kind === 'dungeon') dstate(S.loc.id).opened.push(c.key);
		else if (c.key.startsWith('mgc:')) (S.looted ??= []).push(c.key);
		if (c.relicQuest) {
			const q = S.quests.find((x) => x.id === c.relicQuest);
			if (q) {
				q.have = 1;
				q.done = true;
				p.inv.push(makeRelic(relicName(q), q.id));
				ui.log(`You claim the ${relicName(q)}! Return to turn it in.`, 'gold');
			}
			return;
		}
		const rng = new RNG(c.seed);
		const gold = rng.int(10, 26) * (1 + c.level);
		p.gold += gold;
		ui.log(`The chest holds ${gold} gold.`, 'gold');
		const tier = Math.min(6, Math.floor(c.level / 2) + rng.int(0, 1));
		const it = randomLoot(rng, tier);
		p.inv.push(it);
		ui.log(`Loot: ${it.name}`, 'gold');
		if (rng.chance(0.45)) {
			const extra = rng.chance(0.5) ? POTIONS.heal() : makeReagent(undefined, rng);
			p.inv.push(extra);
			ui.log(`Loot: ${extra.name}`, 'gold');
		}
		if (this.inside === 'house' && !this.sneak && Math.random() < 0.45) {
			S.society.bounty += 55;
			S.lastCrime = 'trespass';
			const rebuke = breakTaboo('enter_unbidden');
			if (rebuke) ui.log(rebuke, 'bad');
			ui.log('Burglary spotted! The homeowner cries for the Watch (+55g bounty)!', 'bad');
		}
		this.refreshHud();
	},
};
