import type { Player } from './types';

/**
 * Milestones #31, #36, #37:
 * - 6 Master Constellation Skill Trees + Keystones
 * - Prestige Classes (Lvl 10+)
 * - Weapon Arts / Ashes of War
 * - Trigger-Rune / Cyber-Macro Combos
 * - Dual-Wielding, Mounted Combat, Necro/Drone Summons, NG+, Deeds & Respec
 */

export type TreeId = 'vanguard' | 'shadow' | 'arcane' | 'marksman' | 'artisan' | 'sovereign';

export interface PerkNode {
	id: string;
	tree: TreeId;
	name: string;
	tier: 1 | 2 | 3; // 3 = Keystone Capstone
	desc: string;
	req?: string;
}

export const PERK_NODES: PerkNode[] = [
	// Vanguard
	{ id: 'van_1', tree: 'vanguard', name: 'Iron Stance', tier: 1, desc: '+20 max stamina and +15% stance damage.' },
	{ id: 'van_2', tree: 'vanguard', name: 'Swift Blades', tier: 2, req: 'van_1', desc: '+20% melee attack speed.' },
	{ id: 'van_k', tree: 'vanguard', name: '★ Keystone: Parry Refills Flask', tier: 3, req: 'van_2', desc: 'Perfect Parries restore +1 Crimson Flask charge.' },
	// Shadow
	{ id: 'sha_1', tree: 'shadow', name: 'Soft Soles', tier: 1, desc: '-35% footstep noise on stone & cobble.' },
	{ id: 'sha_2', tree: 'shadow', name: 'Ghost Step', tier: 2, req: 'sha_1', desc: '-25 Light Gem visibility while sneaking.' },
	{ id: 'sha_k', tree: 'shadow', name: '★ Keystone: Assassin', tier: 3, req: 'sha_2', desc: 'Backstabs deal half again as much and restore 10 MP.' },
	// Arcane / Netrunner
	{ id: 'arc_1', tree: 'arcane', name: 'Aether Conduit', tier: 1, desc: '+25 max MP and -15% spell cost.' },
	{ id: 'arc_2', tree: 'arcane', name: 'Soul Siphon', tier: 2, req: 'arc_1', desc: 'Each kill restores 6 MP.' },
	{ id: 'arc_k', tree: 'arcane', name: '★ Keystone: Dual-Cast Overcharge', tier: 3, req: 'arc_2', desc: 'Spells deal +45% damage.' },
	// Marksman
	{ id: 'mrk_1', tree: 'marksman', name: 'Steady Draw', tier: 1, desc: '+20% bow & firearm damage; -50% jam chance.' },
	{ id: 'mrk_2', tree: 'marksman', name: 'Light Rider', tier: 2, req: 'mrk_1', desc: '+20% speed while riding.' },
	{ id: 'mrk_k', tree: 'marksman', name: '★ Keystone: Ricochet Rail-Shot', tier: 3, req: 'mrk_2', desc: 'Ranged shots also hit foes near the target for half damage.' },
	// Artisan
	{ id: 'art_1', tree: 'artisan', name: 'Modular Forging', tier: 1, desc: '+25% potency of what you make at the workbench.' },
	{ id: 'art_2', tree: 'artisan', name: 'Gadgeteer', tier: 2, req: 'art_1', desc: 'Stealth arrows and gadgets are refilled when you rest.' },
	{ id: 'art_k', tree: 'artisan', name: '★ Keystone: Trigger-Rune Master', tier: 3, req: 'art_2', desc: 'Your Trigger-Rune fires twice as strongly.' },
	// Sovereign
	{ id: 'sov_1', tree: 'sovereign', name: 'Merchant Prince', tier: 1, desc: '+25% selling prices and stronghold taxes.' },
	{ id: 'sov_2', tree: 'sovereign', name: 'Warlord Banner', tier: 2, req: 'sov_1', desc: 'Companions and pets deal +30% damage.' },
	{ id: 'sov_k', tree: 'sovereign', name: '★ Keystone: Sovereign Decree', tier: 3, req: 'sov_2', desc: 'Shops charge you 10% less.' },
];

export const PRESTIGE_CLASSES = [
	{ id: 'spellblade', name: 'Spellblade', desc: '+20% melee and spell damage.' },
	{ id: 'blood_hunter', name: 'Blood-Hunter', desc: '+40% Blood Rally regain.' },
	{ id: 'shadowdancer', name: 'Shadowdancer', desc: 'Half as much footstep noise, +50% backstab damage.' },
	{ id: 'netrunner_ghost', name: 'Netrunner-Ghost', desc: '+35% max MP.' },
	{ id: 'clockwork_artificer', name: 'Clockwork Artificer', desc: '+30% bow and firearm damage.' },
	{ id: 'necro_lord', name: 'Necro-Lord', desc: 'Each kill restores 6 HP.' },
	{ id: 'void_walker', name: 'Void-Walker', desc: '-25% spell cost.' },
	{ id: 'murim_saint', name: 'Murim Sword-Saint', desc: '+15% melee damage and +20 max stamina.' },
] as const;

export type TriggerRuneId = 'parry_shock' | 'backstab_blink' | 'lowhp_smoke';

export const TRIGGER_RUNES: Record<TriggerRuneId, { name: string; desc: string }> = {
	parry_shock: { name: 'On Perfect Parry → Shock Nova', desc: 'Blasts nearby attackers for 20 shock damage on parry.' },
	backstab_blink: { name: 'On Backstab → Reset Blink', desc: 'A backstab restores 15 MP at once.' },
	lowhp_smoke: { name: 'On Low HP → Auto-Smoke Bomb', desc: 'Blinds nearby foes as you drop below a quarter health.' },
};

export interface ProgressionState {
	perkPoints: number;
	perks: string[];
	prestige: string | null;
	activeRune: TriggerRuneId | null;
	weaponArt: 'whirlwind' | 'shield_slam' | 'shadow_lunge' | 'rail_overcharge';
	mounted: boolean;
	ngPlus: number;
	deeds: string[];
	ghostEchoesImported: string[];
}

export function initProgression(): ProgressionState {
	return {
		perkPoints: 2,
		perks: [],
		prestige: null,
		activeRune: 'parry_shock',
		weaponArt: 'whirlwind',
		mounted: false,
		ngPlus: 0,
		deeds: [],
		ghostEchoesImported: [],
	};
}

export function hasPerk(ps: ProgressionState, id: string): boolean {
	return ps.perks.includes(id);
}

export function unlockPerk(ps: ProgressionState, id: string): string {
	const node = PERK_NODES.find((n) => n.id === id);
	if (!node) return 'Unknown perk.';
	if (ps.perks.includes(id)) return `${node.name} is already unlocked.`;
	if (node.req && !ps.perks.includes(node.req)) return `Requires ${PERK_NODES.find((n) => n.id === node.req)?.name ?? node.req} first.`;
	if (ps.perkPoints <= 0) return 'No Perk Points available (gain levels or clear dungeons).';
	ps.perkPoints--;
	ps.perks.push(id);
	return `Unlocked ${node.name}!`;
}

export function respecPerks(ps: ProgressionState, p: Player): string {
	const cost = 150;
	if (p.gold < cost) return `Respec Shrine requires ${cost}g.`;
	p.gold -= cost;
	ps.perkPoints += ps.perks.length;
	ps.perks = [];
	return `Respec complete! All ${ps.perkPoints} Perk Points refunded.`;
}

export function awardDeed(ps: ProgressionState, deed: string): string | null {
	if (ps.deeds.includes(deed)) return null;
	ps.deeds.push(deed);
	ps.perkPoints++;
	return `DEED UNLOCKED: ${deed} (+1 Perk Point!)`;
}

// ---- what the choices above do in play ----

/** state.ts hands over the live progression, so that nothing here needs to import it */
let current: () => ProgressionState | undefined = () => undefined;
export const bindPerks = (get: () => ProgressionState | undefined) => {
	current = get;
};

const has = (id: string) => !!current()?.perks.includes(id);
/** is the chosen prestige class this one */
const is = (id: string) => {
	const name = current()?.prestige;
	return !!name && PRESTIGE_CLASSES.find((c) => c.id === id)?.name === name;
};
const when = (on: boolean, yes: number, no = 1) => (on ? yes : no);

export const boost = {
	has,
	melee: () => when(is('spellblade'), 1.2) * when(is('murim_saint'), 1.15),
	swingTime: () => when(has('van_2'), 0.83),
	poise: () => when(has('van_1'), 1.15),
	maxStamina: () => 100 + when(has('van_1'), 20, 0) + when(is('murim_saint'), 20, 0),
	rally: () => when(is('blood_hunter'), 1.4),
	noise: () => when(has('sha_1'), 0.65) * when(is('shadowdancer'), 0.5),
	gemShift: (sneaking: boolean) => when(sneaking && has('sha_2'), -25, 0),
	backstab: () => when(has('sha_k'), 1.5) * when(is('shadowdancer'), 1.5),
	mpFlat: () => when(has('arc_1'), 25, 0),
	mpMult: () => when(is('netrunner_ghost'), 1.35),
	spellCost: () => when(has('arc_1'), 0.85) * when(is('void_walker'), 0.75),
	spell: () => when(has('arc_k'), 1.45) * when(is('spellblade'), 1.2),
	ranged: () => when(has('mrk_1'), 1.2) * when(is('clockwork_artificer'), 1.3),
	jam: () => when(has('mrk_1'), 0.015, 0.03),
	riding: (speed: number) => speed * when(speed > 1 && has('mrk_2'), 1.2),
	craft: () => when(has('art_1'), 1.25),
	rune: () => when(has('art_k'), 2),
	sell: () => when(has('sov_1'), 1.25),
	buy: () => when(has('sov_k'), 0.9),
	companion: () => when(has('sov_2'), 1.3),
	killHp: () => when(is('necro_lord'), 6, 0),
	killMp: () => when(has('arc_2'), 6, 0),
	ngHp: () => 1 + (current()?.ngPlus ?? 0) * 0.25,
	ngDmg: () => 1 + (current()?.ngPlus ?? 0) * 0.15,
	ngXp: () => 1 + (current()?.ngPlus ?? 0) * 0.2,
	activeRune: () => current()?.activeRune ?? null,
	levelled: () => {
		const ps = current();
		if (ps) ps.perkPoints++;
	},
};
