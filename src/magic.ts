import { REAGENTS, nextUid } from './items';
import { boost } from './skilltree';
import type { Attrs, Cls, Element, Item, Player, SkillId, Spell } from './types';

export const BASE_SPELLS: Spell[] = [
	{ id: 'fireball', name: 'Fireball', effect: 'damage', target: 'area', element: 'fire', power: 12, duration: 0, cost: 8 },
	{ id: 'frostbolt', name: 'Frost Bolt', effect: 'damage', target: 'bolt', element: 'frost', power: 11, duration: 0, cost: 6 },
	{ id: 'shockarc', name: 'Shock Arc', effect: 'damage', target: 'touch', element: 'shock', power: 16, duration: 0, cost: 7 },
	{ id: 'heal', name: 'Heal Wounds', effect: 'heal', target: 'self', element: 'arcane', power: 24, duration: 0, cost: 9 },
	{ id: 'cure', name: 'Cure Disease', effect: 'cure', target: 'self', element: 'arcane', power: 1, duration: 0, cost: 12 },
	{ id: 'shield', name: 'Arcane Ward', effect: 'shield', target: 'self', element: 'arcane', power: 8, duration: 35, cost: 10 },
	{ id: 'levitate', name: 'Levitate', effect: 'levitate', target: 'self', element: 'arcane', power: 1, duration: 40, cost: 11 },
	{ id: 'waterBreath', name: 'Water Breathing', effect: 'waterBreath', target: 'self', element: 'arcane', power: 1, duration: 60, cost: 8 },
	{ id: 'light', name: 'Magelight', effect: 'light', target: 'self', element: 'arcane', power: 1, duration: 90, cost: 5 },
	{ id: 'unlock', name: 'Open Lock', effect: 'unlock', target: 'touch', element: 'arcane', power: 35, duration: 0, cost: 11 },
	{ id: 'drain', name: 'Soul Drain', effect: 'drain', target: 'bolt', element: 'arcane', power: 10, duration: 0, cost: 10 },
	{ id: 'invis', name: 'Shadow Veil', effect: 'invis', target: 'self', element: 'arcane', power: 1, duration: 25, cost: 14 },
	{ id: 'pacify', name: 'Calm Foe', effect: 'pacify', target: 'area', element: 'arcane', power: 1, duration: 0, cost: 12 },
	{ id: 'mark', name: 'Mark Anchor', effect: 'mark', target: 'self', element: 'arcane', power: 1, duration: 0, cost: 12 },
	{ id: 'recall', name: 'Recall Anchor', effect: 'recall', target: 'self', element: 'arcane', power: 1, duration: 0, cost: 14 },
];

export function starterSpells(cls: Cls, skills?: Record<SkillId, number>): Spell[] {
	const byId = (id: string) => ({ ...BASE_SPELLS.find((s) => s.id === id)! });
	const out: Spell[] = [byId('fireball')];
	if (cls === 'mage' || (skills?.destruction ?? 0) >= 20) {
		out.push(byId('frostbolt'), byId('heal'), byId('levitate'), byId('light'));
	} else if (cls === 'rogue' || (skills?.alteration ?? 0) >= 18) {
		out.push(byId('light'), byId('unlock'), byId('levitate'));
	} else {
		out.push(byId('heal'));
	}
	return out;
}

export function spellSkill(sp: Spell): SkillId {
	if (sp.effect === 'damage' || sp.effect === 'drain') return 'destruction';
	if (sp.effect === 'heal' || sp.effect === 'cure') return 'restoration';
	if (sp.effect === 'invis' || sp.effect === 'light' || sp.effect === 'pacify') return 'illusion';
	if (sp.effect === 'mark' || sp.effect === 'recall') return 'mysticism';
	if (sp.effect === 'levitate') return 'thaumaturgy';
	return 'alteration';
}

export function spellManaCost(sp: Spell, p: Player): number {
	const sk = p.skills?.[spellSkill(sp)] ?? 10;
	const mult = Math.max(0.45, 1.05 - sk * 0.006);
	return Math.max(2, Math.round(sp.cost * mult * boost.spellCost()));
}

export function calcCustomSpellCost(
	effect: Spell['effect'],
	target: Spell['target'],
	power: number,
	duration: number,
): { mana: number; gold: number } {
	const targetMult = target === 'area' ? 1.55 : target === 'bolt' ? 1.2 : target === 'touch' ? 0.9 : 1.0;
	const base =
		effect === 'damage' || effect === 'drain'
			? power * 0.55
			: effect === 'heal'
				? power * 0.4
				: effect === 'unlock'
					? power * 0.3
					: effect === 'shield'
						? power * 0.8 + duration * 0.12
						: 6 + duration * 0.15;
	const mana = Math.max(4, Math.round(base * targetMult));
	const gold = Math.max(40, mana * 18);
	return { mana, gold };
}

export function craftCustomSpell(
	name: string,
	effect: Spell['effect'],
	target: Spell['target'],
	element: Element,
	power: number,
	duration: number,
): Spell {
	const { mana } = calcCustomSpellCost(effect, target, power, duration);
	return {
		id: 'csp_' + nextUid(),
		name: name.trim() || `${element[0].toUpperCase() + element.slice(1)} ${effect}`,
		effect,
		target,
		element,
		power,
		duration,
		cost: mana,
		custom: true,
	};
}

export interface EnchantOption {
	id: string;
	name: string;
	forKind: 'weapon' | 'armor';
	cost: number;
	apply: (it: Item) => void;
}

export const ENCHANTS: EnchantOption[] = [
	{
		id: 'fire_dmg',
		name: 'Flamebrand (+4 fire dmg)',
		forKind: 'weapon',
		cost: 160,
		apply: (it) => {
			it.enchant = { ...(it.enchant ?? {}), element: 'fire', bonusDmg: (it.enchant?.bonusDmg ?? 0) + 4 };
			if (!it.name.includes('of Flame')) it.name += ' of Flame';
			it.value += 120;
		},
	},
	{
		id: 'frost_dmg',
		name: 'Frostbite (+4 frost dmg)',
		forKind: 'weapon',
		cost: 160,
		apply: (it) => {
			it.enchant = { ...(it.enchant ?? {}), element: 'frost', bonusDmg: (it.enchant?.bonusDmg ?? 0) + 4 };
			if (!it.name.includes('of Frost')) it.name += ' of Frost';
			it.value += 120;
		},
	},
	{
		id: 'vamp',
		name: 'Vampiric Edge (drain 3 HP)',
		forKind: 'weapon',
		cost: 240,
		apply: (it) => {
			it.enchant = { ...(it.enchant ?? {}), vampiric: (it.enchant?.vampiric ?? 0) + 3 };
			if (!it.name.includes('of Leeching')) it.name += ' of Leeching';
			it.value += 180;
		},
	},
	{
		id: 'fort_str',
		name: 'Fortify Strength (+3 STR)',
		forKind: 'armor',
		cost: 180,
		apply: (it) => {
			it.enchant = { ...(it.enchant ?? {}), stat: 'str' as keyof Attrs, statVal: (it.enchant?.statVal ?? 0) + 3 };
			if (!it.name.includes('of Might')) it.name += ' of Might';
			it.value += 140;
		},
	},
	{
		id: 'fort_int',
		name: 'Fortify Magicka (+18 MP)',
		forKind: 'armor',
		cost: 170,
		apply: (it) => {
			it.enchant = { ...(it.enchant ?? {}), manaBonus: (it.enchant?.manaBonus ?? 0) + 18 };
			if (!it.name.includes('of Sorcery')) it.name += ' of Sorcery';
			it.value += 140;
		},
	},
];

export function brewPotion(a: Item, b: Item, alchSkill: number): Item {
	const ra = REAGENTS.find((r) => r.id === a.reagentId) ?? REAGENTS[0];
	const rb = REAGENTS.find((r) => r.id === b.reagentId) ?? REAGENTS[0];
	const mult = 1 + alchSkill * 0.015;
	const eff = ra.effect;
	const bonus = ra.effect === rb.effect ? 1.35 : 1.0;

	if (eff === 'heal') {
		const heal = Math.round(32 * mult * bonus);
		return { uid: nextUid(), kind: 'potion', name: `Brewed Healing (${heal})`, value: Math.round(heal * 0.8), weight: 0.5, tier: 1, heal };
	}
	if (eff === 'mana') {
		const mana = Math.round(32 * mult * bonus);
		return { uid: nextUid(), kind: 'potion', name: `Brewed Mana (${mana})`, value: Math.round(mana * 0.85), weight: 0.5, tier: 1, mana };
	}
	const power = Math.max(1, Math.round((eff === 'invis' || eff === 'cure' || eff === 'levitate' ? 1 : 6) * mult * bonus));
	const dur = Math.round(35 * bonus);
	const names: Record<string, string> = {
		shield: 'Brewed Stoneskin',
		str: 'Brewed Giantstrength',
		speed: 'Brewed Quicksilver',
		invis: 'Brewed Shadow',
		cure: 'Brewed Cure Disease',
		levitate: 'Brewed Levitation',
	};
	return {
		uid: nextUid(),
		kind: 'potion',
		name: names[eff] ?? 'Brewed Elixir',
		value: 50,
		weight: 0.5,
		tier: 1,
		buff: { kind: eff as NonNullable<Item['buff']>['kind'], power, dur },
	};
}
