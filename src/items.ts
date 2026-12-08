import { RNG } from './rng';
import type { Attrs, EquipSlot, Item } from './types';

let uidCounter = Date.now() % 1000000;
export const nextUid = () => ++uidCounter;
export const setUidFloor = (n: number) => {
	if (n > uidCounter) uidCounter = n;
};

const WEAPON_MAT = ['Rusty', 'Iron', 'Steel', 'Silver', 'Dwarven', 'Ebony', 'Daedric'];
const ARMOR_MAT = ['Leather', 'Iron', 'Steel', 'Silver', 'Dwarven', 'Ebony', 'Daedric'];
const MAT_MULT = [0.8, 1, 1.3, 1.65, 2.05, 2.5, 3.1];

interface WBase {
	name: string;
	wtype: 'dagger' | 'sword' | 'mace' | 'axe' | 'staff';
	dmg: [number, number];
	speed: number;
	reach: number;
	value: number;
	weight: number;
}
export const WEAPON_BASES: WBase[] = [
	{ name: 'Dagger', wtype: 'dagger', dmg: [2, 5], speed: 0.34, reach: 1.25, value: 15, weight: 1.5 },
	{ name: 'Longsword', wtype: 'sword', dmg: [4, 9], speed: 0.48, reach: 1.5, value: 40, weight: 4.5 },
	{ name: 'Mace', wtype: 'mace', dmg: [5, 10], speed: 0.58, reach: 1.45, value: 48, weight: 5.5 },
	{ name: 'Battleaxe', wtype: 'axe', dmg: [6, 13], speed: 0.66, reach: 1.55, value: 58, weight: 7.0 },
	{ name: 'Staff', wtype: 'staff', dmg: [2, 6], speed: 0.54, reach: 1.75, value: 22, weight: 3.0 },
];

const ARMOR_PIECES: { slot: EquipSlot; name: string; arm: number; val: number; wt: number; heavy: boolean }[] = [
	{ slot: 'head', name: 'Cap', arm: 1, val: 14, wt: 1.2, heavy: false },
	{ slot: 'head', name: 'Helm', arm: 2, val: 34, wt: 3.0, heavy: true },
	{ slot: 'body', name: 'Jerkin', arm: 2, val: 28, wt: 3.5, heavy: false },
	{ slot: 'body', name: 'Hauberk', arm: 4, val: 65, wt: 8.0, heavy: true },
	{ slot: 'body', name: 'Cuirass', arm: 6, val: 115, wt: 11.0, heavy: true },
	{ slot: 'legs', name: 'Greaves', arm: 2, val: 42, wt: 4.5, heavy: true },
	{ slot: 'hands', name: 'Gauntlets', arm: 1, val: 26, wt: 2.0, heavy: true },
	{ slot: 'feet', name: 'Boots', arm: 2, val: 32, wt: 2.5, heavy: false },
];

const clampTier = (t: number) => Math.max(0, Math.min(6, t));

export function makeWeapon(rng: RNG, tier: number, baseIdx?: number): Item {
	tier = clampTier(tier);
	const b = WEAPON_BASES[baseIdx ?? rng.int(0, WEAPON_BASES.length - 1)];
	const m = MAT_MULT[tier];
	const lo = Math.max(1, Math.round(b.dmg[0] * m));
	const hi = Math.max(lo + 1, Math.round(b.dmg[1] * m));
	return {
		uid: nextUid(),
		kind: 'weapon',
		slot: 'weapon',
		name: `${WEAPON_MAT[tier]} ${b.name}`,
		value: Math.round(b.value * (1 + tier * 1.35)),
		weight: b.weight,
		tier,
		dmg: [lo, hi],
		speed: b.speed,
		reach: b.reach,
		wtype: b.wtype,
	};
}

export function makeBow(rng: RNG, tier: number): Item {
	tier = clampTier(tier);
	const m = MAT_MULT[tier];
	const names = ['Shortbow', 'Hunting Bow', 'Longbow', 'Composite Bow'];
	const bname = names[Math.min(names.length - 1, Math.floor(tier / 2) + (rng.chance(0.4) ? 1 : 0))];
	const lo = Math.max(2, Math.round(4 * m));
	const hi = Math.max(lo + 2, Math.round(9 * m));
	return {
		uid: nextUid(),
		kind: 'bow',
		slot: 'ranged',
		name: `${WEAPON_MAT[tier]} ${bname}`,
		value: Math.round(45 * (1 + tier * 1.3)),
		weight: 3.2,
		tier,
		dmg: [lo, hi],
		speed: 0.72,
		reach: 16,
		wtype: 'bow',
	};
}

export function makeShield(rng: RNG, tier: number): Item {
	tier = clampTier(tier);
	const m = MAT_MULT[tier];
	const kind = rng.pick(['Buckler', 'Round Shield', 'Tower Shield']);
	const baseArm = kind === 'Tower Shield' ? 4 : kind === 'Round Shield' ? 3 : 2;
	return {
		uid: nextUid(),
		kind: 'shield',
		slot: 'offhand',
		name: `${ARMOR_MAT[tier]} ${kind}`,
		value: Math.round(35 * (1 + tier * 1.3)),
		weight: baseArm * 2,
		tier,
		arm: Math.max(1, Math.round(baseArm * m)),
		heavy: kind === 'Tower Shield' && tier > 0,
	};
}

export function makeArmor(rng: RNG, tier: number, slot?: EquipSlot): Item {
	tier = clampTier(tier);
	const list = slot ? ARMOR_PIECES.filter((p) => p.slot === slot) : ARMOR_PIECES;
	const p = rng.pick(list);
	return {
		uid: nextUid(),
		kind: 'armor',
		name: `${ARMOR_MAT[tier]} ${p.name}`,
		value: Math.round(p.val * (1 + tier * 1.3)),
		weight: p.wt,
		tier,
		slot: p.slot,
		heavy: p.heavy && tier > 0,
		arm: Math.max(1, Math.round(p.arm * MAT_MULT[tier] * 1.15)),
	};
}

export function makeJewelry(rng: RNG, tier: number): Item {
	tier = clampTier(tier);
	const isRing = rng.chance(0.65);
	const slot: EquipSlot = isRing ? 'ring1' : 'amulet';
	const stat = rng.pick(['str', 'agi', 'int', 'end'] as (keyof Attrs)[]);
	const statVal = 1 + Math.floor(tier / 2);
	const labels: Record<keyof Attrs, string> = { str: 'Might', agi: 'Grace', int: 'Arcana', end: 'Vigor' };
	const mat = ['Copper', 'Silver', 'Gold', 'Platinum', 'Mithril', 'Ebony', 'Daedric'][tier];
	return {
		uid: nextUid(),
		kind: 'jewelry',
		slot,
		name: `${mat} ${isRing ? 'Ring' : 'Amulet'} of ${labels[stat]}`,
		value: 55 + tier * 65,
		weight: 0.2,
		tier,
		enchant: { stat, statVal },
	};
}

export const REAGENTS: { id: string; name: string; value: number; effect: 'heal' | 'mana' | 'shield' | 'str' | 'speed' | 'invis' | 'cure' | 'levitate' }[] = [
	{ id: 'bloodmoss', name: 'Bloodmoss', value: 12, effect: 'heal' },
	{ id: 'emberroot', name: 'Emberroot', value: 14, effect: 'str' },
	{ id: 'frostcap', name: 'Frostcap', value: 14, effect: 'mana' },
	{ id: 'nightshade', name: 'Nightshade', value: 18, effect: 'invis' },
	{ id: 'ectoplasm', name: 'Ectoplasm', value: 16, effect: 'shield' },
	{ id: 'silverleaf', name: 'Silverleaf', value: 12, effect: 'cure' },
	{ id: 'windreed', name: 'Windreed', value: 14, effect: 'speed' },
	{ id: 'skyfeather', name: 'Skyfeather', value: 22, effect: 'levitate' },
];

export function makeReagent(id?: string, rng?: RNG): Item {
	const r = id ? REAGENTS.find((x) => x.id === id) ?? REAGENTS[0] : rng ? rng.pick(REAGENTS) : REAGENTS[0];
	return { uid: nextUid(), kind: 'reagent', name: r.name, value: r.value, weight: 0.2, tier: 0, reagentId: r.id };
}

export const POTIONS = {
	heal: () => ({ uid: nextUid(), kind: 'potion', name: 'Healing Draught', value: 20, weight: 0.5, tier: 0, heal: 30 }) as Item,
	greater: () => ({ uid: nextUid(), kind: 'potion', name: 'Greater Healing', value: 55, weight: 0.5, tier: 1, heal: 80 }) as Item,
	mana: () => ({ uid: nextUid(), kind: 'potion', name: 'Mana Draught', value: 25, weight: 0.5, tier: 0, mana: 30 }) as Item,
	cure: () => ({ uid: nextUid(), kind: 'potion', name: 'Cure Disease Elixir', value: 65, weight: 0.5, tier: 1, buff: { kind: 'cure', power: 1, dur: 1 } }) as Item,
	shield: () => ({ uid: nextUid(), kind: 'potion', name: 'Stoneskin Tonic', value: 40, weight: 0.5, tier: 1, buff: { kind: 'shield', power: 8, dur: 45 } }) as Item,
	invis: () => ({ uid: nextUid(), kind: 'potion', name: 'Shadow Philter', value: 55, weight: 0.5, tier: 1, buff: { kind: 'invis', power: 1, dur: 25 } }) as Item,
	levitate: () => ({ uid: nextUid(), kind: 'potion', name: 'Levitation Draught', value: 60, weight: 0.5, tier: 1, buff: { kind: 'levitate', power: 1, dur: 40 } }) as Item,
};

export function makeRelic(name: string, questId: string): Item {
	return { uid: nextUid(), kind: 'relic', name, value: 0, weight: 0.5, tier: 0, quest: questId };
}

export function randomLoot(rng: RNG, tier: number): Item {
	const r = rng.next();
	if (r < 0.26) return makeWeapon(rng, tier);
	if (r < 0.52) return makeArmor(rng, tier);
	if (r < 0.62) return makeShield(rng, tier);
	if (r < 0.72) return makeBow(rng, tier);
	if (r < 0.80) return makeJewelry(rng, tier);
	if (r < 0.90) return POTIONS.heal();
	if (r < 0.95) return POTIONS.mana();
	return makeReagent(undefined, rng);
}

export function describe(it: Item): string {
	const ench = it.enchant
		? ' · ' +
			[
				it.enchant.bonusDmg ? `+${it.enchant.bonusDmg} ${it.enchant.element ?? 'arcane'}` : '',
				it.enchant.vampiric ? `Drain ${it.enchant.vampiric}` : '',
				it.enchant.stat ? `+${it.enchant.statVal} ${it.enchant.stat.toUpperCase()}` : '',
				it.enchant.manaBonus ? `+${it.enchant.manaBonus} MP` : '',
			]
				.filter(Boolean)
				.join(', ')
		: '';
	const wt = ` · ${(it.weight ?? 0.5).toFixed(1)}kg${it.maker ? ` · ${it.maker}` : ''}`;
	if (it.kind === 'weapon' || it.kind === 'bow') return `${it.dmg![0]}-${it.dmg![1]} dmg · ${(1 / it.speed!).toFixed(1)}/s${ench}${wt}`;
	if (it.kind === 'armor' || it.kind === 'shield') return `Armor ${it.arm} · ${it.slot}${it.heavy ? ' (heavy)' : ''}${ench}${wt}`;
	if (it.kind === 'jewelry') return `${it.slot}${ench}${wt}`;
	if (it.kind === 'potion') {
		if (it.buff) return `Effect: ${it.buff.kind} (${it.buff.dur}s)${wt}`;
		return (it.heal ? `Restores ${it.heal} HP` : `Restores ${it.mana} MP`) + wt;
	}
	if (it.kind === 'reagent') return 'Alchemy reagent' + wt;
	if (it.kind === 'ingredient') return `Cooking ingredient (${it.foodTag ?? 'hearty'})` + wt;
	if (it.kind === 'dish') return `Cooked dish (${it.foodTag ?? 'hearty'}) · ${it.heal ? `+${it.heal} HP` : ''}${wt}`;
	return 'Quest item';
}

/** the place a piece of gear is worn */
export const slotFor = (it: Item): EquipSlot => it.slot ?? (it.kind === 'weapon' ? 'weapon' : it.kind === 'bow' ? 'ranged' : it.kind === 'shield' ? 'offhand' : 'body');

const GEAR = ['weapon', 'armor', 'shield', 'bow'];
const hurtPerSecond = (it: Item) => (it.dmg ? (it.dmg[0] + it.dmg[1]) / 2 / (it.speed || 0.5) : 0);

/** how a thing in the pack measures against the one worn, in words; empty when there is nothing to compare */
export function compare(it: Item, worn: Item | null | undefined): string {
	if (!worn || !GEAR.includes(it.kind)) return '';
	const parts: string[] = [];
	const diff = (label: string, d: number) => d && parts.push(`${label} ${d > 0 ? '+' : ''}${Math.round(d * 10) / 10}`);
	diff('damage/sec', hurtPerSecond(it) - hurtPerSecond(worn));
	diff('armour', (it.arm ?? 0) - (worn.arm ?? 0));
	diff('weight', it.weight - worn.weight);
	diff('value', it.value - worn.value);
	return parts.length ? `Against ${worn.name}: ${parts.join(' · ')}` : `Much the same as ${worn.name}.`;
}

/** plain gear no better than what is already worn */
export function isJunk(it: Item, eq: Record<EquipSlot, Item | null>): boolean {
	if (it.fav || it.quest || it.enchant || it.passive || it.lore || it.maker || it.firearm || !GEAR.includes(it.kind)) return false;
	const worn = eq[slotFor(it)];
	if (!worn) return false;
	return it.dmg ? hurtPerSecond(it) <= hurtPerSecond(worn) : (it.arm ?? 0) <= (worn.arm ?? 0);
}
