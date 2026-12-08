// The line under the top bar that points to what is being followed.
import { arrow, bearing, currentGoal } from '../guide';
import { S } from '../state';
import { WILD_SCALE } from '../wilderness';
import type { Game } from '../game';

export const guidanceMethods = {
	showGuide(this: Game): void {
		const el = document.getElementById('guide');
		if (!el) return;
		const goal = currentGoal();
		let text = '';
		if (goal) {
			const wild = this.map.kind === 'wilderness' ? this.wild : null;
			if (wild) {
				const dx = goal.x + 0.5 - (wild.ox + this.px) / WILD_SCALE;
				const dy = goal.y + 0.5 - (wild.oz + this.pz) / WILD_SCALE;
				const paces = Math.round(Math.hypot(dx, dy) * WILD_SCALE);
				text = paces < 40 ? `◆ ${goal.name}: close by` : `${arrow(dx, dy, this.yaw)} ${goal.name} · ${bearing(dx, dy)}, ${paces} paces`;
			} else if (S.loc.kind === 'dungeon') {
				const here = S.world.dungeons.find((d) => d.id === (S.loc as { id: string }).id);
				text = here?.name === goal.name ? `◆ ${goal.name}: you are here` : `${goal.name} lies elsewhere`;
			} else {
				const town = this.curSettlement();
				const dx = goal.x - town.x;
				const dy = goal.y - town.y;
				text = !dx && !dy ? `◆ ${goal.name}: here` : `${goal.name} · ${bearing(dx, dy)} of ${town.name} (O to travel)`;
			}
		}
		if (el.textContent !== text) el.textContent = text;
	},

	zoomMap(this: Game, step: number): void {
		this.miniHalf = Math.max(6, Math.min(32, this.miniHalf + step));
		this.drawMap(this.mini, false);
	},
};
