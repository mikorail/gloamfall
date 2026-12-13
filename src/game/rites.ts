import { townName } from '../npc';
// A gathering in the town when its people have something to mark.
import { hasAttended, riteToday } from '../culturelife';
import { FIRST, localName } from '../npc';
import { RNG, hash } from '../rng';
import { riteScreen } from '../screens/rite';
import { S } from '../state';
import { T } from '../types';
import { ui } from '../ui';
import type { Game } from '../game';

export const ritesMethods = {
	/** places the gathering on open paving a little way from where the player stands */
	holdRite(this: Game): void {
		this.rite = null;
		const set = this.curSettlement();
		const rite = riteToday(set);
		if (!rite || hasAttended(rite.name)) return;
		const rng = new RNG(hash('rite', set.id, S.day));
		const { w, h, t } = this.map;
		const open = (x: number, y: number) => t[y * w + x] === T.PLAZA || t[y * w + x] === T.PATH;
		const spots: [number, number][] = [];
		for (let y = 3; y < h - 3; y++) {
			for (let x = 3; x < w - 3; x++) {
				const d = Math.hypot(x + 0.5 - this.px, y + 0.5 - this.pz);
				if (d > 6 && d < 18 && [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => open(x + dx, y + dy)))) spots.push([x, y]);
			}
		}
		if (!spots.length) return;
		const [x, y] = rng.pick(spots);
		this.rite = { x: x + 0.5, z: y + 0.5, rite };
		for (let i = 0; i < 5; i++) {
			const a = (i / 5) * Math.PI * 2;
			this.spawnNpc(townName(`${S.settlementId}:rite:${S.day}:${rng.int(0, 999) + i}`, new Set(this.npcs.map((n) => n.name))), 'villager', i ? 'villager' : 'priest', x + 0.5 + Math.cos(a) * 1.1, y + 0.5 + Math.sin(a) * 1.1, false);
		}
		ui.log(`People are gathering for ${rite.name}.`, 'info');
	},

	findRite(this: Game): { label: string; run: () => void } | null {
		const here = this.rite;
		if (!here || this.map.kind !== 'town' || Math.hypot(here.x - this.px, here.z - this.pz) > 1.9) return null;
		return {
			label: `[E] Witness the ${here.rite.name}`,
			run: () => {
				this.keys.clear();
				riteScreen(here.rite, () => (this.rite = null));
			},
		};
	},
};
