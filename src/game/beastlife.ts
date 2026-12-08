// Riding tamed beasts, and what animals sense before people do.
import { audio } from '../audio';
import { mountPet } from '../pets';
import { S } from '../state';
import { ui } from '../ui';
import { siegeOf, times } from '../worldlife';
import { WILD_SCALE } from '../wilderness';
import type { Game } from '../game';

export const beastlifeMethods = {
	toggleMount(this: Game): void {
		if (S.mount) {
			S.mount = undefined;
			ui.log('You dismount.', 'info');
			return;
		}
		if (this.map.kind !== 'wilderness') return ui.log('There is no room to ride here.', 'info');
		const beast = S.lifeSim.pets.find((p) => p.rideable);
		if (!beast) return ui.log('None of your beasts is big enough to ride.', 'info');
		S.mount = beast.id;
		audio.sfx('growl');
		ui.log(beast.flies ? `You climb onto ${beast.name}. Look up or down and move to climb or dive.` : `You mount ${beast.name}.`, 'good');
	},

	/** how much faster the saddle makes you here */
	rideSpeed(this: Game): number {
		if (this.map.kind !== 'wilderness') return 1;
		const beast = mountPet();
		if (beast) return beast.flies ? 1.7 : 2;
		return S.society.hasHorse ? 1.85 : 1;
	},

	flying(this: Game): boolean {
		return this.map.kind === 'wilderness' && !!mountPet()?.flies;
	},

	/** the country grows restless before trouble reaches you */
	animalSense(this: Game): void {
		const wild = this.wild;
		if (!wild || this.wildLayer) return;
		const x = (wild.ox + this.px) / WILD_SCALE;
		const y = (wild.oz + this.pz) / WILD_SCALE;
		const near = (id: string | undefined, range: number) => {
			const s = S.world.settlements.find((s) => s.id === id);
			return !!s && Math.hypot(s.x - x, s.y - y) <= range;
		};
		const quake = S.worldSim.disasters.find((d) => d.kind !== 'outbreak' && d.dayEnd >= S.day && near(d.settlementId, 6));
		const war = times().fronts.find((f) => near(f.target, 5) && siegeOf(f.target));
		const raid = this.roads.things.find((t) => t.kind === 'raid' || t.kind === 'beasts');
		const warning = quake ? `The animals are bolting. Something is wrong in the ground (${quake.name}).` : war ? 'The herds are skittish and the birds fly one way: there is fighting near.' : raid ? 'Animals keep clear of the road ahead. Someone is being set upon.' : null;
		// the country is crossed in many stretches: say each thing once a day
		if (!warning || this.lastWarning === `${S.day}:${warning}`) return;
		this.lastWarning = `${S.day}:${warning}`;
		if (quake) this.fauna.alarm(8);
		ui.log(warning, 'bad');
	},

	/** a tamed beast growls at a hunter before it is upon you */
	petWarning(this: Game, dt: number): void {
		this.warnIn -= dt;
		const beast = S.lifeSim.pets[0];
		if (!beast || this.warnIn > 0) return;
		const foe = this.monsters.find((m) => {
			const d = Math.hypot(m.x - this.px, m.z - this.pz);
			return !m.pacified && !m.chasing && d > 8 && d < 18;
		});
		if (!foe) {
			this.warnIn = 2;
			return;
		}
		this.warnIn = 25;
		const dx = foe.x - this.px;
		const dz = foe.z - this.pz;
		const heading = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 'east' : 'west') : dz > 0 ? 'south' : 'north';
		audio.sfx('growl');
		ui.log(`${beast.name} growls toward the ${heading}.`, 'bad');
	},
};
