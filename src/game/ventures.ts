// The ventures in play: what a new day brings, cold and thirst, broken bones, wild magic, spreading fire,
// heists and journeys, photographs and the world editor.
import { audio } from '../audio';
import { sin } from '../faith';
import { makeJewelry, nextUid } from '../items';
import { MONSTERS } from '../monsters';
import { genMega, type MegaKind } from '../mega';
import { maxHp } from '../player';
import { RNG, hash } from '../rng';
import { S, advanceClock, save } from '../state';
import { T, type Spell } from '../types';
import { h, ui } from '../ui';
import { FORBIDDEN, CURSES, surge, tithe } from '../ventures/arcana';
import { RAIDERS, STOCK, herdDay, migration } from '../ventures/husbandry';
import { alarmRisk, companionDay, heistSeed, newBond, type Entry, type Tool } from '../ventures/story';
import { INJURIES, arrived, exposure, huntersDue, injure, seenThrough } from '../ventures/survival';
import { vx } from '../ventures/state';
import { readMod } from '../ventures/mods';
import type { Game } from '../game';

const BURNS: number[] = [T.TREE, T.STALL, T.CRATE];
const outside = (kind: string) => kind === 'town' || kind === 'wilderness';

export const venturesMethods = {
	/** called every frame of play */
	venturesFrame(this: Game, dt: number): void {
		const v = vx();
		const p = S.player;
		if (v.day !== S.day) {
			const missed = v.day ? Math.min(14, S.day - v.day) : 0;
			v.day = S.day;
			for (let i = 0; i < missed; i++) this.venturesDay(S.day - missed + 1 + i);
		}
		// cold, thirst and air, by the game clock
		const now = S.day * 1440 + S.clock;
		const hours = this.lastExposure ? Math.min(12, (now - this.lastExposure) / 60) : 0;
		if (!this.lastExposure || hours >= 0.25) {
			this.lastExposure = now;
			const hr = S.clock / 60;
			const out = outside(this.map.kind);
			const e = exposure({ climate: this.curSettlement().climate, weather: this.curWeather.label, night: hr < 6 || hr >= 20, outdoors: out, warmGear: p.inv.some((i) => /fur|cloak|coat/i.test(i.name)) });
			const wet = this.tileAt(this.px + 1, this.pz) === T.WATER || this.tileAt(this.px - 1, this.pz) === T.WATER || this.tileAt(this.px, this.pz) === T.WATER;
			v.warmth = Math.max(0, Math.min(100, v.warmth + e.warmth * hours));
			v.water = wet || !out ? 100 : Math.max(0, Math.min(100, v.water + e.water * hours));
			if (v.water < 25 && p.inv.some((i) => i.name === 'Full waterskin')) {
				p.inv.splice(p.inv.findIndex((i) => i.name === 'Full waterskin'), 1);
				v.water = 100;
				ui.log('You drain your waterskin.', 'info');
			}
		}
		if (!S.sandboxPlus.godMode && (v.warmth <= 0 || v.water <= 0)) {
			this.harmT -= dt;
			if (this.harmT <= 0) {
				this.harmT = 6;
				p.hp = Math.max(1, p.hp - 3);
				ui.log(v.warmth <= 0 ? 'The cold is in your bones. Find a roof, or furs.' : 'Your tongue is like leather. Find water.', 'bad');
			}
		}
		const space = this.mega?.kind === 'asteroid' || this.mega?.kind === 'derelict';
		if (space) {
			// weak pull: every leap hangs
			if (this.py > this.elevAt(this.px, this.pz) + 0.01) this.vy += 8.5 * dt;
			if (!p.inv.some((i) => i.name === 'Air mask') && !S.sandboxPlus.godMode) {
				this.airT += dt;
				if (this.airT > 45) {
					this.airT = 39;
					p.hp -= 4;
					ui.log('The air is thin and foul. Without a mask you will not last.', 'bad');
					if (p.hp <= 0) this.die();
				}
			}
		} else this.airT = 0;
		if (v.injuries.some((i) => i.part === 'ribs')) p.hp = Math.min(p.hp, Math.round(maxHp(p) * 0.85));
		this.burnStep(dt);
	},

	/** one day turning over */
	venturesDay(this: Game, day: number): void {
		const v = vx();
		const p = S.player;
		const rng = new RNG(hash('day', S.world.seed, day));
		for (const c of S.companions.slice()) {
			const b = (v.bonds[c.id] ??= newBond());
			const turn = companionDay(b, c.loyalty, rng.next());
			if (turn === 'grumbles') ui.log(`${c.name} is unhappy, and says little.`, 'bad');
			if (turn === 'leaves' || turn === 'betrays') {
				S.companions.splice(S.companions.indexOf(c), 1);
				delete v.bonds[c.id];
				if (turn === 'betrays') {
					const taken = Math.floor(p.gold / 3);
					p.gold -= taken;
					ui.log(`${c.name} is gone in the night, and ${taken}g with them.`, 'bad');
				} else ui.log(`${c.name} takes their leave.`, 'bad');
				this.syncCompanions();
			}
			if (b.lover) c.hp = c.maxHp;
		}
		for (const l of arrived(v, day)) {
			if (l.gold) p.gold += l.gold;
			ui.log(`A letter from ${l.to}: ${l.reply}${l.gold ? ` (${l.gold}g)` : ''}`, 'gold');
		}
		for (const hd of v.herds) {
			const made = herdDay(hd, rng.next());
			if (made) p.gold += made;
		}
		v.herds = v.herds.filter((x) => x.count > 0);
		if (v.priest) p.gold += tithe(v.priest.flock);
		if (v.sect) v.sect.followers += rng.chance(0.3) ? 1 : 0;
		v.injuries = v.injuries.filter((i) => day - i.day < 12);
		if (v.disguise && (day >= v.disguise.until || seenThrough((p.skills.mercantile ?? 10) / 4, v.disguise.hidden, rng.next()))) {
			S.society.bounty += v.disguise.hidden;
			ui.log(day >= v.disguise.until ? 'Your false papers have run out.' : `Someone looks twice. “That is no ${v.disguise.name}.”`, 'bad');
			v.disguise = undefined;
		}
		const bank = S.society.bank;
		const overdue = bank.loan > 0 && day > bank.loanDueDay ? bank.loan : 0;
		if (outside(this.map.kind) && huntersDue(overdue, S.society.bounty, rng.next())) {
			const x = Math.floor(this.px) + 4;
			const z = Math.floor(this.pz) + 4;
			if (!this.blocked(x + 0.5, z + 0.5, 0.3)) {
				this.spawnMonster({ i: 0, kind: 'monster', x, y: z, type: 'bandit', level: p.lvl + 1 }, `vx:hunter:${day}`, 'cave');
				ui.log('A hired blade has found you. Someone wants what you owe.', 'bad');
			}
		}
		if (v.raid && day >= v.raid.until) v.raid = undefined;
		if (!v.raid && rng.chance(0.06)) {
			const town = rng.pick(S.world.settlements.filter((s) => !s.layer));
			if (town) {
				v.raid = { town: town.id, beast: rng.pick(RAIDERS), until: day + 8 };
				ui.log(`Word comes that a great ${v.raid.beast} is raiding ${town.name}.`, 'bad');
			}
		}
		if (day % 30 === 0) ui.log(`The season turns: ${migration(Math.floor(day / 30))} are on the move.`, 'info');
	},

	/** the beast troubling this town shows itself when you walk its streets */
	raidArrives(this: Game): void {
		const v = vx();
		if (this.map.kind !== 'town' || v.raid?.town !== S.settlementId || this.monsters.some((m) => m.key === `vx:raid:${v.raid!.until}`)) return;
		for (let r = 6; r < 14; r++) {
			const x = Math.floor(this.px);
			const z = Math.floor(this.pz) - r;
			if (this.blocked(x + 0.5, z + 0.5, 0.5)) continue;
			this.spawnMonster({ i: 0, kind: 'monster', x, y: z, type: v.raid.beast, boss: true, bossName: `The ${v.raid.beast} that raids by night`, level: S.player.lvl + 2 }, `vx:raid:${v.raid.until}`, 'cave');
			ui.log(`The ${v.raid.beast} is here!`, 'bad');
			return;
		}
	},

	/** a slain raider is paid for by the town */
	ventureKill(this: Game, key: string, type: string): void {
		const v = vx();
		if (v.raid && key === `vx:raid:${v.raid.until}`) {
			const reward = 120 + S.player.lvl * 25;
			S.player.gold += reward;
			ui.log(`The town is free of it. The elders pay ${reward}g.`, 'gold');
			v.raid = undefined;
		}
		if (v.curse && (v.curse.kind === 'werebeast' ? type === 'wolf' : /wraith|skeleton|lich|necromancer|drowned/.test(type))) v.curse.kills++;
		if (/wraith|lich|skeleton/.test(type) && Math.random() < 0.12) {
			v.soulStones++;
			ui.log('A soul stone glints among the remains.', 'gold');
		}
		if (v.challenge) v.challenge.kills++;
	},

	/** a heavy blow may break something */
	hurtExtras(this: Game, dmg: number): void {
		const v = vx();
		const part = injure(dmg, maxHp(S.player), Math.random);
		if (part && !v.injuries.some((i) => i.part === part)) {
			v.injuries.push({ part, day: S.day });
			ui.log(`You have a ${INJURIES[part]}. A healer can set it.`, 'bad');
		}
	},

	hurtLeg(this: Game): number {
		return S.ventures?.injuries.some((i) => i.part === 'leg') ? 0.75 : 1;
	},
	hurtArm(this: Game): number {
		return S.ventures?.injuries.some((i) => i.part === 'arm') ? 0.8 : 1;
	},

	/** death passed over (a lich), or passed on (an heir) */
	cheatDeath(this: Game): boolean {
		const v = vx();
		const p = S.player;
		if (v.curse?.kind === 'lich' && S.sparedDay !== S.day) {
			S.sparedDay = S.day;
			p.hp = Math.round(maxHp(p) / 2);
			ui.log('Your heart does not care to stop. You rise.', 'gold');
			return true;
		}
		if (v.permadeath) {
			v.heirs++;
			const old = p.name;
			p.name = `${old.split(' the ')[0]} the ${['Second', 'Third', 'Fourth', 'Fifth', 'Last'][Math.min(4, v.heirs - 1)]}`;
			p.gold = Math.floor(p.gold / 2);
			for (const k of Object.keys(p.skills) as (keyof typeof p.skills)[]) p.skills[k] = Math.max(5, Math.round(p.skills[k] * 0.6));
			S.companions.length = 0;
			v.injuries = [];
			v.curse = undefined;
			v.bonds = {};
			advanceClock(1440 * 30);
			ui.log(`${old} is buried. ${p.name} takes up the sword, a month on.`, 'gold');
		}
		return false;
	},

	/** wild magic, forbidden magic, and fire where it should not be */
	spellSurge(this: Game, sp: Spell): void {
		const p = S.player;
		if (FORBIDDEN.includes(sp.effect)) {
			if (this.map.kind === 'town') {
				S.society.bounty += 20;
				ui.log('Folk saw that working. The watch will hear of it. (Bounty +20g)', 'bad');
			}
			const guilt = sin('violence');
			if (guilt) ui.log(guilt, 'bad');
		}
		if (this.map.kind === 'wilderness' || this.mega) {
			const s = surge(this.mega?.kind === 'grotto' || this.mega?.kind === 'derelict', Math.random());
			if (s) {
				if (s === 'heal') p.hp = Math.min(maxHp(p), p.hp + 12);
				if (s === 'harm') p.hp = Math.max(1, p.hp - 6);
				if (s === 'drain') p.mp = Math.max(0, p.mp - 12);
				if (s === 'light') this.addBuff('light', 1, 40);
				if (s === 'blink') {
					const x = this.px + (Math.random() * 6 - 3);
					const z = this.pz + (Math.random() * 6 - 3);
					if (!this.blocked(x, z, 0.3)) (this.px = x), (this.pz = z);
				}
				ui.log(`The wild twists your casting: ${{ heal: 'warmth floods you', harm: 'it burns your hands', drain: 'it drinks your strength', blink: 'you are elsewhere', light: 'you shine' }[s]}.`, 'gold');
			}
		}
		if (sp.element === 'fire' && outside(this.map.kind)) this.ignite(this.px - Math.sin(this.yaw) * 4, this.pz - Math.cos(this.yaw) * 4);
	},

	ignite(this: Game, x: number, z: number): void {
		for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
			const tx = Math.floor(x) + dx;
			const tz = Math.floor(z) + dy;
			if (!BURNS.includes(this.tileAt(tx, tz))) continue;
			const i = tz * this.map.w + tx;
			if (this.fires.has(i) || this.fires.size > 80) continue;
			this.fires.set(i, 6);
			if (this.map.kind === 'town' && !this.fireSeen) {
				this.fireSeen = true;
				S.society.bounty += 40;
				ui.log('Fire! The watch will want to know who started it. (Bounty +40g)', 'bad');
			}
		}
	},

	burnStep(this: Game, dt: number): void {
		if (!this.fires.size) return;
		this.fireT += dt;
		const w = this.map.w;
		let burnt = false;
		for (const [i, left] of this.fires) {
			const x = (i % w) + 0.5;
			const z = Math.floor(i / w) + 0.5;
			if (Math.random() < dt * 14) this.view.fx3d.emit('spark', x + Math.random() - 0.5, 0.4 + Math.random(), z + Math.random() - 0.5, Math.random() < 0.5 ? 0xff7010 : 0xffc040, 2);
			if (Math.hypot(this.px - x, this.pz - z) < 1.1 && !S.sandboxPlus.godMode) S.player.hp = Math.max(1, S.player.hp - dt * 5);
			const rem = left - dt;
			if (rem <= 0) {
				this.fires.delete(i);
				this.map.t[i] = T.GRASS;
				burnt = true;
			} else {
				this.fires.set(i, rem);
				if (rem < 3 && Math.random() < dt * 0.25) this.ignite(x, z);
			}
		}
		if (burnt && this.fireT > 3) {
			this.fireT = 0;
			this.view.build(this.map, this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
		}
	},

	/** to one of the places only a venture reaches */
	journey(this: Game, kind: MegaKind, hours: number): void {
		ui.close();
		advanceClock(60 * hours);
		this.loadMega(kind);
		if (!vx().landmarks.includes(genMega(kind, S.settlementId).label)) vx().landmarks.push(genMega(kind, S.settlementId).label);
		save();
		this.resume();
	},

	startHeist(this: Game, entry: Entry, tool: Tool, crew: boolean): void {
		const v = vx();
		const town = S.settlementId;
		const n = v.heists[town] ?? 0;
		const risk = alarmRisk(entry, tool, crew, S.player.skills.stealth ?? 10, n);
		v.heist = { town, entry, tool, alarm: new RNG(heistSeed(town, n)).next() < risk };
		ui.close();
		advanceClock(((2 * 60 - S.clock + 1440) % 1440) || 60);
		this.sneak = true;
		this.loadMega('vault', n);
		if (v.heist.alarm) {
			for (const m of this.monsters) m.chasing = true;
			ui.log('The watch was waiting. Run or fight!', 'bad');
		} else ui.log('All quiet. Stay low, take what you can, and leave by the way you came.', 'info');
		this.resume();
	},

	/** walking out of the strongroom settles the night */
	endHeist(this: Game): void {
		const v = vx();
		const job = v.heist;
		if (!job || this.mega?.kind !== 'vault') return;
		const seen = job.alarm || this.monsters.some((m) => m.chasing && m.hp > 0);
		const took = this.chests.filter((c) => c.opened).length;
		if (took) {
			v.heists[job.town] = (v.heists[job.town] ?? 0) + 1;
			const loot = took * (90 + (v.heists[job.town] ?? 0) * 40);
			S.player.gold += loot;
			S.player.inv.push({ ...makeJewelry(new RNG(hash(job.town, loot)), 3), uid: nextUid() });
			ui.log(`A good night: ${loot}g and a jewel.`, 'gold');
		}
		if (seen) {
			S.society.bounty += 80 + took * 40;
			S.society.crimes++;
			ui.log('Your face was seen. There is a price on it now.', 'bad');
		}
		v.heist = undefined;
	},

	/** the tile ahead becomes something else, and stays so */
	editTile(this: Game, what: string): string {
		if (this.map.kind !== 'town') return 'The editor works in towns.';
		const tiles: Record<string, number> = { grass: T.GRASS, path: T.PATH, plaza: T.PLAZA, wall: T.BWALL, tree: T.TREE, water: T.WATER, sand: T.SAND, crate: T.CRATE, pillar: T.PILLAR };
		if (what === 'clear') {
			delete vx().edits[S.settlementId];
			save();
			this.loadTown();
			return 'This town is as it was.';
		}
		if (!(what in tiles)) return `edit ${Object.keys(tiles).join('|')}|clear — changes the tile ahead of you`;
		const x = Math.floor(this.px - Math.sin(this.yaw) * 1.5);
		const z = Math.floor(this.pz - Math.cos(this.yaw) * 1.5);
		if (x < 2 || z < 2 || x >= this.map.w - 2 || z >= this.map.h - 2) return 'Too near the edge.';
		if (x === Math.floor(this.px) && z === Math.floor(this.pz)) return 'You are standing there.';
		const i = z * this.map.w + x;
		if (this.meta.has(i)) return 'That is a door or a gate; leave it be.';
		this.map.t[i] = tiles[what];
		this.map.ceil && (this.map.ceil[i] = what === 'wall' ? 2 : 0);
		(vx().edits[S.settlementId] ??= {})[i] = tiles[what];
		save();
		this.view.build(this.map, this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
		return `${what} at ${x},${z}`;
	},

	applyEdits(this: Game): void {
		const edits = S.ventures?.edits[S.settlementId];
		if (!edits) return;
		for (const [i, v] of Object.entries(edits)) {
			const n = Number(i);
			if (this.meta.has(n)) continue;
			this.map.t[n] = v;
			if (this.map.ceil) this.map.ceil[n] = v === T.BWALL ? 2 : 0;
		}
	},

	/** hides the screen furniture; press again to take the picture */
	photo(this: Game): void {
		if (!this.photoMode) {
			this.photoMode = true;
			document.body.classList.add('photo');
			const tip = h('div', { id: 'phototip' }, 'Photo mode: 0 saves a picture, Esc leaves.');
			document.body.append(tip);
			setTimeout(() => tip.remove(), 2500);
			return;
		}
		this.view.render(this.px, this.py, this.pz, this.yaw, this.pitch, 0, this.t);
		const a = h('a', { href: this.canvas.toDataURL('image/png'), download: `gloamfall-day${S.day}.png` });
		a.click();
		audio.sfx('coin');
		ui.log('Picture saved.', 'good');
		this.endPhoto();
	},
	endPhoto(this: Game): void {
		this.photoMode = false;
		document.body.classList.remove('photo');
	},

	/** reads the installed mods and adds their creatures to the bestiary */
	loadMods(this: Game): void {
		this.mods = [];
		for (const text of JSON.parse(localStorage.getItem('gloamfall.mods') ?? '[]') as string[]) {
			try {
				this.mods.push(readMod(text));
			} catch {
				// a mod that no longer reads is left out
			}
		}
		for (const mod of this.mods) for (const m of mod.monsters) {
			const base = MONSTERS[m.like ?? ''] ?? MONSTERS.goblin;
			// drawn as the creature it is like, so its own id is kept only as the key
			MONSTERS[m.id] = { ...base, id: base.id, name: m.name, hp: m.hp, dmg: m.dmg, speed: m.speed, xp: m.xp, minL: m.minL, size: m.size, aggro: m.aggro };
		}
	},

	cursedName(this: Game): string {
		const c = S.ventures?.curse;
		return c ? CURSES[c.kind].name : '';
	},

	stockName(this: Game, kind: string): string {
		return STOCK[kind]?.name ?? kind;
	},
};
