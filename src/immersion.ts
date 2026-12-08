import { T, type Element, type GameMap } from './types';
import { h, ui } from './ui';

/**
 * Milestones #25, #29, #30:
 * - Elemental Surface Reactions (oil+fire, water+shock, water+frost->ice)
 * - Radial Quick-Wheel Menu (Alt)
 * - Telegraphed Multi-Phase Boss Choreography
 * - Procedural Companion Questlines & Adaptive Nemesis Evolutions
 */

export interface BossTelegraph {
	kind: 'slam_ring' | 'breath_cone' | 'phase2_enrage' | 'summon_adds';
	label: string;
	timer: number;
	phase2Triggered: boolean;
}

export interface NemesisAdapt {
	nemesisId: string;
	defeats: number;
	resistances: Element[];
	traits: string[];
}

export interface CompanionArc {
	compId: string;
	stage: number; // 0..3
	loyalty: number; // 0..100
	questTitle: string;
	ultimateName: string;
	completed: boolean;
}

export interface ImmersionState {
	oilTiles: Record<string, boolean>;
	fireTiles: Record<string, number>; // remaining burn seconds
	nemesisAdapts: Record<string, NemesisAdapt>;
	companionArcs: Record<string, CompanionArc>;
	bountyBoardClaimed: string[];
}

export function initImmersionState(): ImmersionState {
	return {
		oilTiles: {},
		fireTiles: {},
		nemesisAdapts: {},
		companionArcs: {},
		bountyBoardClaimed: [],
	};
}

/** Milestone #25: Elemental Surface Reactions on spell/impact */
export function triggerElementalReaction(
	map: GameMap,
	im: ImmersionState,
	x: number,
	z: number,
	element: Element,
): { msg: string | null; bonusDmg: number; stun: boolean; mapChanged: boolean } {
	const tx = Math.floor(x);
	const tz = Math.floor(z);
	if (tx < 1 || tz < 1 || tx >= map.w - 1 || tz >= map.h - 1) {
		return { msg: null, bonusDmg: 0, stun: false, mapChanged: false };
	}
	const idx = tz * map.w + tx;
	const tile = map.t[idx];
	const key = `${tx},${tz}`;

	if (element === 'fire' && (im.oilTiles[key] || tile === T.MOSS || tile === T.KELP)) {
		delete im.oilTiles[key];
		im.fireTiles[key] = 8;
		return { msg: 'ELEMENTAL REACTION: Oil/foliage ignites into a roaring blaze! (+14 fire dmg)', bonusDmg: 14, stun: false, mapChanged: false };
	}
	if (element === 'shock' && (tile === T.WATER || tile === T.KELP)) {
		return { msg: 'ELEMENTAL REACTION: Water conducts high-voltage shock! (+16 shock dmg & STUN)', bonusDmg: 16, stun: true, mapChanged: false };
	}
	if (element === 'frost' && tile === T.WATER) {
		map.t[idx] = T.ICE;
		return { msg: 'ELEMENTAL REACTION: Frost freezes water into solid walkable ice!', bonusDmg: 6, stun: false, mapChanged: true };
	}
	return { msg: null, bonusDmg: 0, stun: false, mapChanged: false };
}

/** Milestone #29: Telegraphed Multi-Phase Boss Choreography */
export function tickBossTelegraph(
	hpFrac: number,
	cur: BossTelegraph | undefined,
	dt: number,
): { next: BossTelegraph | undefined; fireAttack: BossTelegraph['kind'] | null; warn: string | null } {
	if (!cur) {
		if (hpFrac <= 0.5) {
			return {
				next: { kind: 'phase2_enrage', label: 'PHASE 2 AWAKENING', timer: 1.6, phase2Triggered: true },
				fireAttack: null,
				warn: 'BOSS PHASE 2! The arena trembles as the boss awakens its true form!',
			};
		}
		if (Math.random() < dt * 0.22) {
			const kind = Math.random() < 0.5 ? 'slam_ring' : 'breath_cone';
			return {
				next: { kind, label: kind === 'slam_ring' ? 'OVERHEAD SHOCKWAVE SLAM' : 'SWEEPING BREATH CONE', timer: 1.45, phase2Triggered: hpFrac <= 0.5 },
				fireAttack: null,
				warn: `TELEGRAPH: Boss winds up ${kind === 'slam_ring' ? 'SHOCKWAVE SLAM — Dodge [X] or Parry [U]!' : 'BREATH CONE — Sidestep [X]!'}`,
			};
		}
		return { next: undefined, fireAttack: null, warn: null };
	}
	cur.timer -= dt;
	if (cur.timer <= 0) {
		const fired = cur.kind;
		return { next: undefined, fireAttack: fired, warn: null };
	}
	return { next: cur, fireAttack: null, warn: null };
}

/** Milestone #30: Adaptive Nemesis evolution when defeated */
export function evolveNemesis(im: ImmersionState, nemesisId: string, lastElement: Element): NemesisAdapt {
	const ad = (im.nemesisAdapts[nemesisId] ??= { nemesisId, defeats: 0, resistances: [], traits: [] });
	ad.defeats++;
	if (!ad.resistances.includes(lastElement)) ad.resistances.push(lastElement);
	const pool = ['Prosthetic Iron Arm (+25% dmg)', 'Ambush Vanguard Squad', 'Smoke-Escape Cloak', 'Anti-Parry Feint'];
	const nextTrait = pool[(ad.defeats - 1) % pool.length];
	if (!ad.traits.includes(nextTrait)) ad.traits.push(nextTrait);
	return ad;
}

/** Milestone #30: Companion Personal Quest Arc */
export function getCompanionArc(im: ImmersionState, compId: string, compName: string): CompanionArc {
	return (im.companionArcs[compId] ??= {
		compId,
		stage: 0,
		loyalty: 40,
		questTitle: `${compName}’s Oath of Ash`,
		ultimateName: `${compName}’s Vanguard Surge`,
		completed: false,
	});
}

/** Milestone #25: Radial Quick-Wheel UI */
export function openQuickWheel(actions: { label: string; key: string; run: () => void }[]) {
	ui.panel(
		(box) => {
			box.append(h('h2', null, 'Quick-Wheel (Combat · Stealth · Magic · World)'));
			box.append(h('p', { class: 'sub' }, 'Select an action or press Escape to return to first-person play.'));
			const grid = h('div', { style: 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px' });
			for (const a of actions) {
				grid.append(
					h(
						'button',
						{
							style: 'padding:10px 8px;text-align:center',
							onclick: () => {
								ui.close();
								a.run();
							},
						},
						`${a.label} [${a.key}]`,
					),
				);
			}
			box.append(grid);
			box.append(h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { onclick: () => ui.close() }, 'Close')));
		},
		{ narrow: false },
	);
}
