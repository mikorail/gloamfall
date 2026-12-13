import { townName } from '../npc';
// What war does to the town you are standing in.
import { quarrel } from '../banter';
import { audio } from '../audio';
import { FIRST, localName } from '../npc';
import { RNG, hash } from '../rng';
import { S, save } from '../state';
import { WILD_SCALE } from '../wilderness';
import { T, type Settlement } from '../types';
import { ui } from '../ui';
import { recordDeed, shelters, siegeOf, times } from '../worldlife';
import type { Game } from '../game';

export const warfrontMethods = {
	/** adds the watch to a besieged town and the displaced to a sheltering one */
	showTimes(this: Game, set: Settlement): void {
		this.gunfire = null;
		const siege = siegeOf(set.id);
		const sheltering = shelters(set.id);
		const taken = times().taken[set.id];
		if (taken && S.day - taken.day <= 15) ui.log(`New colours fly over ${set.name}: ${S.world.states.find((s) => s.id === taken.by)?.name ?? 'a new realm'} holds it now.`, 'bad');
		if (!siege && !sheltering) return;
		const { w, h, t } = this.map;
		const rng = new RNG(hash('war', set.id, S.day));
		const spots: [number, number][] = [];
		for (let y = 2; y < h - 2; y++) {
			for (let x = 2; x < w - 2; x++) if (t[y * w + x] === T.PATH || t[y * w + x] === T.PLAZA) spots.push([x + 0.5, y + 0.5]);
		}
		if (!spots.length) return;
		const crowd = (count: number, role: 'guard' | 'traveller', sprite: string, salt: number) => {
			for (let i = 0; i < count; i++) {
				const [x, z] = rng.pick(spots);
				this.spawnNpc(townName(`${S.settlementId}:war:${salt + i}`, new Set(this.npcs.map((n) => n.name))), role, sprite, x, z, true);
			}
		};
		if (siege) {
			crowd(6, 'guard', 'guard', 3);
			this.gunfire = 6;
			ui.log(`${set.name} is under siege. The walls hold, for now (${Math.round(siege.progress)}% breached).`, 'bad');
		}
		if (sheltering) {
			crowd(6, 'traveller', 'villager2', 11);
			ui.log('Families who fled the fighting are camped in the streets.', 'info');
		}
	},

	/** takes pay to see a caravan to the nearest other town */
	hireAsGuard(this: Game): boolean {
		const wild = this.wild;
		if (!wild) return false;
		const x = (wild.ox + this.px) / WILD_SCALE;
		const y = (wild.oz + this.pz) / WILD_SCALE;
		const dest = S.world.settlements
			.filter((s) => !s.layer && !s.lawless && Math.hypot(s.x - x, s.y - y) > 1)
			.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
		if (!dest) return false;
		const id = `caravan:${S.day}:${dest.id}`;
		if (S.quests.some((q) => q.id === id) || S.done.includes(id)) return false;
		const pay = Math.round(70 + Math.hypot(dest.x - x, dest.y - y) * 14);
		S.quests.push({ id, kind: 'chain', origin: dest.id, stops: [dest.id], need: 1, have: 0, done: false, title: `Caravan guard to ${dest.name}`, desc: `Reach ${dest.name} alive and claim your wage at its notice board.`, rewardGold: pay, rewardXp: 60, rewardRep: 6 });
		save();
		ui.log(`Hired: ${pay}g on reaching ${dest.name}.`, 'gold');
		return true;
	},

	robCaravan(this: Game): void {
		const wild = this.wild;
		let near = this.curSettlement();
		if (wild) {
			const x = (wild.ox + this.px) / WILD_SCALE;
			const y = (wild.oz + this.pz) / WILD_SCALE;
			near = [...S.world.settlements].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] ?? near;
		}
		S.society.bounty += 80;
		S.lastCrime = 'theft';
		recordDeed(near.id, 'plundered a caravan on the open road', -7);
		save();
		this.refreshHud();
	},

	/** now and then two of the party fall out, a line at a time */
	partyTalk(this: Game, dt: number): void {
		this.squabbleIn -= dt;
		if (this.squabbleIn > 0 || this.monsters.some((m) => m.chasing)) return;
		if (!this.squabble.length) this.squabble = quarrel(Math.floor(Math.random() * 1e6)) ?? [];
		const line = this.squabble.shift();
		if (line) ui.log(line, 'info');
		this.squabbleIn = this.squabble.length ? 3.5 : 150 + Math.random() * 120;
	},

	/** the sound of the bombardment, now and then */
	rumble(this: Game, dt: number): void {
		if (this.gunfire === null || this.map.kind !== 'town') return;
		this.gunfire -= dt;
		if (this.gunfire > 0) return;
		this.gunfire = 9 + Math.random() * 16;
		audio.sfx('boom');
	},
};
