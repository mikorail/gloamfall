// Signs left in the wild by a beast the player is hunting.
import { audio } from '../audio';
import { TRACKS, huntsNear } from '../jobs';
import { compass } from '../npc';
import { RNG, hash } from '../rng';
import { S, save } from '../state';
import { isSolid } from '../types';
import { ui } from '../ui';
import type { Game } from '../game';

const SIGNS = ['claw marks scored deep in a trunk', 'a half-eaten carcass', 'a print wider than your hand', 'a nest of torn hide and bone', 'a trail of broken brush'];

export const tracksMethods = {
	/** one sign per hunt, somewhere walkable in this stretch of country */
	layTracks(this: Game, cellX: number, cellY: number): void {
		if (this.wildLayer) return;
		for (const q of huntsNear(cellX, cellY)) {
			if (this.tracks.some((t) => t.quest === q.id)) continue;
			const rng = new RNG(hash('track', q.id, q.have, cellX, cellY));
			for (let tries = 0; tries < 40; tries++) {
				const x = this.px + rng.range(-16, 16);
				const z = this.pz + rng.range(-16, 16);
				if (Math.hypot(x - this.px, z - this.pz) < 6 || x < 3 || z < 3 || x > this.map.w - 3 || z > this.map.h - 3 || isSolid(this.tileAt(x, z))) continue;
				const sprite = this.view.sprite('chest_open', 0.5);
				sprite.position.set(x, this.elevAt(x, z) + 0.25, z);
				this.tracks.push({ x, z, quest: q.id, sign: rng.pick(SIGNS), sprite });
				const where = compass(this.px, this.pz, x, z, this.yaw);
				ui.log(`Something here bears the mark of your quarry, ${where}`, 'info');
				break;
			}
		}
	},

	findTrack(this: Game): { label: string; run: () => void } | null {
		const t = this.tracks.find((t) => Math.hypot(t.x - this.px, t.z - this.pz) < 1.8);
		if (!t) return null;
		return {
			label: '[E] Examine the sign',
			run: () => {
				this.view.removeSprite(t.sprite);
				this.tracks.splice(this.tracks.indexOf(t), 1);
				const q = S.quests.find((q) => q.id === t.quest);
				if (!q || q.done || q.have >= TRACKS) return;
				q.have++;
				audio.sfx('rummage');
				const lair = S.world.dungeons.find((d) => d.id === q.dungeon);
				ui.log(`You find ${t.sign}. (${q.have}/${TRACKS})`, 'good');
				if (q.have >= TRACKS) ui.log(`The trail leads to ${lair?.name ?? 'its lair'}. Travel there and finish it.`, 'gold');
				else ui.log('The trail goes on. Walk further into this country.', 'info');
				save();
			},
		};
	},
};
