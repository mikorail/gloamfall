import { foe } from '../persona';
import { stepTaken } from '../tutorial';
import { RIDING_SIZE } from '../pets';
import { nextUid } from '../items';
import { breakTaboo } from '../lawcraft';
import { recordDeed } from '../worldlife';
import { audio } from '../audio';
import { speakVoiceSynth } from '../sandbox_plus';
import { type InteriorType } from '../interior';
import { tameMonster } from '../lifesim';
import { compass, type Npc } from '../npc';
import { approach, type Beast } from '../beasts';
import { type Speaker } from '../chatter';
import { effAttr } from '../player';
import { hash } from '../rng';
import { dialogue } from '../screens';
import { S, save } from '../state';
import { T } from '../types';
import { ui } from '../ui';
import type { Game } from '../game';
import { sin } from '../faith';

export const socialMethods = {
	// ---------- crime / pickpocket ----------
	pickpocket(this: Game, npc: Npc): void {
		const p = S.player;
		const sk = p.skills?.pickpocket ?? 10;
		const chance = Math.min(0.88, 0.25 + sk * 0.007 + effAttr(p, 'agi') * 0.008);
		if (Math.random() < chance) {
			const gold = 8 + Math.floor(Math.random() * 28);
			p.gold += gold;
			this.grantSkill('pickpocket', 3);
			audio.sfx('coin');
			ui.log(`You lift ${gold} gold from ${npc.name} unnoticed.`, 'gold');
			const guilt = sin('theft');
			if (guilt) ui.log(guilt, 'bad');
		} else {
			recordDeed(S.settlementId, 'was caught with a hand in a stranger’s purse', -3);
			S.society.bounty += 45;
			S.lastCrime = 'theft';
			S.society.crimes++;
			audio.sfx('hurt');
			ui.log(`${npc.name} catches your hand! "Guards!" (+45g bounty)`, 'bad');
			const guilt = sin('theft');
			if (guilt) ui.log(guilt, 'bad');
		}
		save();
		this.refreshHud();
		this.resume();
	},

	resistArrest(this: Game): void {
		S.society.bounty += 60;
		S.lastCrime = 'assault';
		const guilt = sin('violence');
		if (guilt) ui.log(guilt, 'bad');
		const rebuke = breakTaboo('public_anger');
		if (rebuke) ui.log(rebuke, 'bad');
		ui.log('You draw steel against the City Watch! Guards attack!', 'bad');
		this.spawnMonster({ i: 99, kind: 'monster', x: Math.floor(this.px + 2), y: Math.floor(this.pz + 2), type: 'bandit', bossName: 'City Watchman', level: S.player.lvl + 1 }, 'guard:1', 'ruin');
		this.resume();
	},

	findBeast(this: Game): { label: string; run: () => void } | null {
		if (this.map.kind !== 'wilderness') return null;
		const nest = this.fauna.nests.find((n) => Math.hypot(n.x - this.px, n.z - this.pz) < 1.6);
		if (nest) {
			return {
				label: '[E] Take eggs from the nest',
				run: () => {
					S.player.inv.push({ uid: nextUid(), kind: 'ingredient', name: `${nest.species.name} egg`, value: 14, weight: 0.3, tier: 0, foodTag: 'hearty' });
					this.fauna.takeNest(nest);
					audio.sfx('harvest');
					ui.log(`You take an egg. The ${nest.species.name} parents cry out and scatter.`, 'good');
					this.refreshHud();
				},
			};
		}
		const a = this.fauna.nearest(this.px, this.pz);
		if (a) {
			const c = a.species;
			const known = (S.discovered ?? []).includes(c.name);
			return {
				label: `[E] Approach the ${known ? c.name : `unfamiliar ${c.plan}`}`,
				run: () =>
					this.meetBeast(
						{
							id: `${c.name}:${Math.round(a.homeX)}:${Math.round(a.homeZ)}`,
							name: c.name,
							look: `A ${c.temper} ${c.diet}, about ${(c.size * 1.2).toFixed(1)}m, with ${c.eyes} eye${c.eyes > 1 ? 's' : ''}${c.legs ? ` and ${c.legs} legs` : ''}.`,
							temper: c.temper,
							diet: c.diet,
							get trust() { return a.trust; },
							set trust(v) { a.trust = v; },
							get fed() { return a.fed; },
							set fed(v) { a.fed = v; },
							get calm() { return a.calm; },
							set calm(v) { a.calm = v; },
						},
						{
							soothe: () => { a.calm = true; a.spooked = 0; },
							flee: () => { a.calm = false; a.spooked = 8; },
							take: () => {
								this.fauna.remove(a);
								return { species: c.name, sprite: `nbspr:monster:${hash(c.name) % 96}`, size: Math.max(0.6, Math.min(1.2, c.size)), rideable: c.size >= RIDING_SIZE, flies: c.plan === 'flyer' };
							},
						},
					),
			};
		}
		// grazing beasts that have not been provoked can be met the same way
		const m = this.monsters.find((m) => m.pacified && !m.boss && !m.sleeping && ['boar', 'wolf', 'spider'].includes(m.type) && Math.hypot(m.x - this.px, m.z - this.pz) < 2.6);
		if (!m) return null;
		const met = (this.beastTrust[m.key] ??= { trust: 0, fed: false, calm: false });
		return {
			label: `[E] Approach ${foe(m)}`,
			run: () =>
				this.meetBeast(Object.assign(met, { id: m.key, name: m.name, look: `A heavy-set animal, ${m.hp < m.maxHp ? 'nursing a wound' : 'sound and well fed'}.`, temper: 'wary' as const, diet: 'forager' }), {
					soothe: () => { met.calm = true; },
					flee: () => { m.pacified = false; m.chasing = true; },
					take: () => {
						this.view.removeSprite(m.sprite);
						this.monsters.splice(this.monsters.indexOf(m), 1);
						this.markGone(m.key);
						return { species: m.name, sprite: m.art, size: 0.9 };
					},
				}),
		};
	},

	meetBeast(this: Game, beast: Beast, own: { soothe: () => void; flee: () => void; take: () => { species: string; sprite: string; size: number; rideable?: boolean; flies?: boolean } }): void {
		stepTaken('beast');
		this.keys.clear();
		const dir = (x: number, z: number) => compass(this.px, this.pz, x, z, this.yaw);
		approach(beast, {
			soothe: own.soothe,
			flee: own.flee,
			tame: () => {
				const t = own.take();
				S.lifeSim.pets.push({ ...tameMonster(t.species, t.sprite, t.size, Math.max(1, S.player.lvl)), rideable: t.rideable, flies: t.flies, fedDay: S.day });
				if (t.rideable) ui.log(`It is big enough to ride. Press . out in the open.`, 'info');
				this.grantSkill('centaurian', 3);
				this.syncCompanions();
				save();
				ui.log(`Tamed ${t.species}! It now follows you.`, 'gold');
			},
			skill: () => S.player.skills?.centaurian ?? 10,
			practise: (n) => this.grantSkill('centaurian', n),
			water: () => {
				const { w, t } = this.map;
				let best = -1;
				let bd = 1e9;
				for (let i = 0; i < t.length; i++) {
					if (t[i] !== T.WATER) continue;
					const d = Math.hypot((i % w) - this.px, Math.floor(i / w) - this.pz);
					if (d < bd) { bd = d; best = i; }
				}
				return best < 0 ? 'No water close. I drink from the morning.' : `Water lies ${dir((best % w) + 0.5, Math.floor(best / w) + 0.5)}`;
			},
			danger: () => {
				const foe = this.monsters.filter((m) => !m.pacified).sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))[0];
				return foe ? `Something bad: ${foe.name}, ${dir(foe.x, foe.z)}` : 'Nothing with teeth on the wind today.';
			},
			sights: () => {
				const site = [...(this.wild?.sites ?? [])].sort((a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz))[0];
				return site ? `A strange place, ${site.name}, ${dir(site.x, site.z)}` : 'Only ground, and more ground.';
			},
			resume: () => this.resume(),
		});
	},

	updateChatter(this: Game, dt: number): void {
		const town = this.map.kind === 'town';
		if (!town && this.map.kind !== 'wilderness' && !this.inside) return this.chatter.clear();
		const set = this.curSettlement();
		const hour = S.clock / 60;
		const lift = (x: number, z: number, tall: number) => ({ x, y: this.elevAt(x, z) + tall + 0.12, z });
		const speakers: Speaker[] = this.npcs.filter((n) => n.sprite.visible).map((n) => ({ id: n.id, guard: n.role === 'guard', at: () => lift(n.x, n.z, n.size) }));
		if (town) for (const { person, guard } of this.crowd.around(this.px, this.pz, 10, hour, this.curWeather.shelter)) speakers.push({ id: `crowd:${person.seed}`, guard, at: () => lift(person.x, person.z, person.scale) });
		const indoors: Partial<Record<InteriorType, string>> = { inn: 'tavern', temple: 'temple', library: 'school', smith: 'smith' };
		const night = hour < 6 || hour >= 20;
		const wet = ['rain', 'storm', 'acidrain', 'bloodrain', 'hail', 'snow', 'blizzard'].includes(this.curWeather.kind);
		const setting = this.inside
			? [indoors[this.inside] ?? 'crowd']
			: !town
				? ['road']
				: night
					? ['night', 'night', 'crowd']
					: ['market', 'crowd', ...(wet ? ['rain', 'rain'] : []), ...(set.harbourName ? ['harbor'] : []), ...(set.kind === 'village' ? ['farm', 'farm'] : [])];
		this.chatter.update(dt, {
			setting,
			speakers,
			px: this.px,
			pz: this.pz,
			quiet: ui.open || this.monsters.some((m) => m.chasing && Math.hypot(m.x - this.px, m.z - this.pz) < 12),
			sees: (x, z) => this.los(this.px, this.pz, x, z),
			project: (x, y, z) => this.view.project(x, y, z),
		});
	},

	talk(this: Game, n: Npc): void {
		stepTaken('talk');
		this.keys.clear();
		speakVoiceSynth(hash(n.id, n.name), S.worldSim.genre);
		dialogue(n);
	},
};
