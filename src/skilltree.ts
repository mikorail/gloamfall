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
	{ id: 'van_1', tree: 'vanguard', name: 'Iron Stance', tier: 1, desc: '+20 Max Stamina & +15% Poise damage.' },
	{ id: 'van_2', tree: 'vanguard', name: 'Dual-Wield Mastery', tier: 2, req: 'van_1', desc: '+20% melee speed & offhand strike bonus.' },
	{ id: 'van_k', tree: 'vanguard', name: '★ Keystone: Parry Refills Flask', tier: 3, req: 'van_2', desc: 'Perfect Parries restore +1 Crimson Flask charge.' },
	// Shadow
	{ id: 'sha_1', tree: 'shadow', name: 'Soft Soles', tier: 1, desc: '-35% footstep noise on stone & cobble.' },
	{ id: 'sha_2', tree: 'shadow', name: 'Ghost Step', tier: 2, req: 'sha_1', desc: '-25 Light Gem visibility while sneaking.' },
	{ id: 'sha_k', tree: 'shadow', name: '★ Keystone: Blink-Assassinate', tier: 3, req: 'sha_2', desc: 'Blink strikes deal 2.5x backstab damage & refund MP.' },
	// Arcane / Netrunner
	{ id: 'arc_1', tree: 'arcane', name: 'Aether Conduit', tier: 1, desc: '+25 Max MP/RAM & -15% spell/hack cost.' },
	{ id: 'arc_2', tree: 'arcane', name: 'Necro / Drone Swarm', tier: 2, req: 'arc_1', desc: 'Summon skeletal thralls or combat drones in battle.' },
	{ id: 'arc_k', tree: 'arcane', name: '★ Keystone: Dual-Cast Overcharge', tier: 3, req: 'arc_2', desc: 'Spells & Quickhacks deal +45% damage & trigger chain reactions.' },
	// Marksman
	{ id: 'mrk_1', tree: 'marksman', name: 'Steady Draw', tier: 1, desc: '+20% bow & firearm damage; -50% jam chance.' },
	{ id: 'mrk_2', tree: 'marksman', name: 'Mounted Lancer', tier: 2, req: 'mrk_1', desc: '+35% speed & damage while mounted in overworld.' },
	{ id: 'mrk_k', tree: 'marksman', name: '★ Keystone: Ricochet Rail-Shot', tier: 3, req: 'mrk_2', desc: 'Ranged shots pierce & hit nearby foes for splash damage.' },
	// Artisan
	{ id: 'art_1', tree: 'artisan', name: 'Modular Forging', tier: 1, desc: '+25% crafted gear/potion potency.' },
	{ id: 'art_2', tree: 'artisan', name: 'Gadgeteer', tier: 2, req: 'art_1', desc: 'Stealth arrows & gadgets replenish on rest.' },
	{ id: 'art_k', tree: 'artisan', name: '★ Keystone: Trigger-Rune Master', tier: 3, req: 'art_2', desc: 'Trigger-Runes fire with double potency & zero cooldown.' },
	// Sovereign
	{ id: 'sov_1', tree: 'sovereign', name: 'Merchant Prince', tier: 1, desc: '+25% shop & stronghold tax income.' },
	{ id: 'sov_2', tree: 'sovereign', name: 'Warlord Banner', tier: 2, req: 'sov_1', desc: 'Companions & summons deal +30% damage.' },
	{ id: 'sov_k', tree: 'sovereign', name: '★ Keystone: Sovereign Decree', tier: 3, req: 'sov_2', desc: 'Pass royal edicts & command armies without rebellion.' },
];

export const PRESTIGE_CLASSES = [
	{ id: 'spellblade', name: 'Spellblade', desc: '+20% sword & elemental spell damage.' },
	{ id: 'blood_hunter', name: 'Blood-Hunter', desc: '+40% Rally regain & Trick Weapon damage.' },
	{ id: 'shadowdancer', name: 'Shadowdancer', desc: 'Silent sprint & +50% backstab crits.' },
	{ id: 'netrunner_ghost', name: 'Netrunner-Ghost', desc: 'Instant circuit hacks & +35% Cyberdeck RAM.' },
	{ id: 'clockwork_artificer', name: 'Clockwork Artificer', desc: 'Deployable turrets & +30% steam/firearm damage.' },
	{ id: 'necro_lord', name: 'Necro-Lord', desc: 'Raise slain foes as undead thralls.' },
	{ id: 'void_walker', name: 'Void-Walker', desc: '+15 Insight & extended Blink/Bend Time.' },
	{ id: 'murim_saint', name: 'Murim Sword-Saint', desc: 'Double Qi breakthrough bonuses & flying sword slashes.' },
] as const;

export type TriggerRuneId = 'parry_shock' | 'backstab_blink' | 'lowhp_smoke';

export const TRIGGER_RUNES: Record<TriggerRuneId, { name: string; desc: string }> = {
	parry_shock: { name: 'On Perfect Parry → Shock Nova', desc: 'Blasts nearby attackers for 20 shock damage on parry.' },
	backstab_blink: { name: 'On Backstab → Reset Blink', desc: 'Restores 15 MP immediately after a stealth backstab.' },
	lowhp_smoke: { name: 'On Low HP → Auto-Smoke Bomb', desc: 'Blinds nearby enemies when HP drops below 25%.' },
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
