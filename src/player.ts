import { agingNow } from './aging';
import { POTIONS, makeArmor, makeBow, makeShield, makeWeapon } from './items';
import { starterSpells } from './magic';
import { RNG } from './rng';
import { emptySkills, initSkills } from './skills';
import { boost } from './skilltree';
import type { Attrs, Cls, CustomClassDef, EquipSlot, Item, Player } from './types';

export const CLASSES: Record<Exclude<Cls, 'custom'>, { name: string; blurb: string; base: Attrs; hpPer: number; mpPer: number; crit: number }> = {
	warrior: { name: 'Warrior', blurb: 'Heavy blows, thick hide. Little magic.', base: { str: 12, agi: 8, int: 5, end: 11 }, hpPer: 8, mpPer: 1, crit: 0.04 },
	mage: { name: 'Mage', blurb: 'Fragile, but spells decide fights.', base: { str: 5, agi: 8, int: 13, end: 7 }, hpPer: 4, mpPer: 5, crit: 0.04 },
	rogue: { name: 'Rogue', blurb: 'Quick hands, stealth, frequent criticals.', base: { str: 8, agi: 13, int: 7, end: 8 }, hpPer: 6, mpPer: 2, crit: 0.14 },
};

export const FISTS: Item = { uid: 0, kind: 'weapon', slot: 'weapon', name: 'Fists', value: 0, weight: 0, tier: 0, dmg: [1, 4], speed: 0.42, reach: 1.25, wtype: 'mace' };
export const CLAWS: Item = { uid: 0, kind: 'weapon', slot: 'weapon', name: 'Beast Claws', value: 0, weight: 0, tier: 4, dmg: [10, 22], speed: 0.36, reach: 1.5, wtype: 'dagger' };

export const EQUIP_SLOTS: EquipSlot[] = ['weapon', 'offhand', 'ranged', 'head', 'body', 'legs', 'hands', 'feet', 'ring1', 'ring2', 'amulet'];

export function emptyEq(): Record<EquipSlot, Item | null> {
	return { weapon: null, offhand: null, ranged: null, head: null, body: null, legs: null, hands: null, feet: null, ring1: null, ring2: null, amulet: null };
}

export function className(p: Player): string {
	return p.cls === 'custom' && p.customClass ? p.customClass.name : CLASSES[p.cls === 'custom' ? 'warrior' : p.cls].name;
}

export function hasTrait(p: Player, id: string): boolean {
	return !!p.traits?.includes(id as Player['traits'][number]);
}

export function effAttr(p: Player, k: keyof Attrs): number {
	let v = p.attrs[k];
	for (const sl of EQUIP_SLOTS) {
		const it = p.eq[sl];
		if (it?.enchant?.stat === k && it.enchant.statVal) v += it.enchant.statVal;
	}
	if (p.affliction === 'vampire' && (k === 'str' || k === 'agi')) v += 3;
	if (p.affliction === 'werewolf' && p.beastForm && (k === 'str' || k === 'agi' || k === 'end')) v += 6;
	if (p.affliction === 'plague' || p.affliction === 'bloodrot') v = Math.max(3, v - 2);
	if (k === 'str' || k === 'agi' || k === 'int' || k === 'end') v = Math.max(3, v + agingNow(k));
	return v;
}

export function maxHp(p: Player): number {
	const hpPer = p.cls === 'custom' && p.customClass ? p.customClass.hpPer : CLASSES[p.cls === 'custom' ? 'warrior' : p.cls].hpPer;
	const base = 14 + effAttr(p, 'end') * 3 + (p.lvl - 1) * hpPer;
	const mult = (hasTrait(p, 'fragile') ? 0.85 : 1) * (p.beastForm ? 1.45 : 1);
	return Math.max(10, Math.round(base * mult));
}

export function maxMp(p: Player): number {
	const mpPer = p.cls === 'custom' && p.customClass ? p.customClass.mpPer : CLASSES[p.cls === 'custom' ? 'warrior' : p.cls].mpPer;
	let bonus = 0;
	for (const sl of EQUIP_SLOTS) {
		const it = p.eq[sl];
		if (it?.enchant?.manaBonus) bonus += it.enchant.manaBonus;
	}
	const base = effAttr(p, 'int') * 3 + (p.lvl - 1) * mpPer + bonus + boost.mpFlat();
	return Math.round(base * (hasTrait(p, 'magery') ? 1.5 : 1) * boost.mpMult());
}

export function armorOf(p: Player): number {
	let ac = 0;
	for (const sl of EQUIP_SLOTS) ac += p.eq[sl]?.arm ?? 0;
	if (p.beastForm) ac += 6;
	return ac;
}

export function carryWeight(p: Player): number {
	let w = p.gold * 0.002;
	for (const sl of EQUIP_SLOTS) w += p.eq[sl]?.weight ?? 0;
	for (const it of p.inv) w += it.weight ?? 0.5;
	return Math.round(w * 10) / 10;
}

export function maxCarryWeight(p: Player): number {
	return 35 + effAttr(p, 'str') * 4.5;
}

export function weaponOf(p: Player): Item {
	if (p.beastForm) return CLAWS;
	return p.eq.weapon ?? FISTS;
}

export function critChance(p: Player): number {
	const base = p.cls === 'custom' ? 0.06 : CLASSES[p.cls].crit;
	const sk = p.skills?.critical ?? 5;
	return Math.min(0.65, base + effAttr(p, 'agi') * 0.003 + sk * 0.0025);
}

export function xpNeeded(lvl: number): number {
	return 25 * lvl * lvl;
}

export function newPlayer(name: string, cls: Cls, attrs: Attrs, customClass?: CustomClassDef): Player {
	const rng = new RNG(Date.now());
	const traits = customClass ? [...customClass.traits] : [];
	const skills = initSkills(cls, customClass);
	const spells = starterSpells(cls, skills);
	const eq = emptyEq();
	const p: Player = {
		name: name || 'Wanderer',
		cls,
		customClass,
		lvl: 1,
		xp: 0,
		skillPts: 0,
		attrs: { ...attrs },
		skills,
		skillXp: emptySkills(),
		traits,
		hp: 1,
		mp: 1,
		gold: 120,
		inv: [POTIONS.heal(), POTIONS.heal(), POTIONS.mana(), POTIONS.levitate()],
		eq,
		spells,
		activeSpell: spells[0]?.id ?? 'fireball',
		kills: 0,
		lockpicks: cls === 'rogue' ? 6 : 2,
		arrows: cls === 'rogue' ? 30 : 18,
		affliction: 'none',
		afflictionDay: 0,
		beastForm: false,
	};
	const wIdx = cls === 'mage' ? 4 : cls === 'rogue' ? 0 : 1;
	p.eq.weapon = makeWeapon(rng, 1, wIdx);
	p.eq.body = makeArmor(rng, 0, 'body');
	if (cls === 'warrior') p.eq.offhand = makeShield(rng, 1);
	if (cls === 'rogue') p.eq.ranged = makeBow(rng, 1);
	p.hp = maxHp(p);
	p.mp = maxMp(p);
	return p;
}

export function migratePlayer(p: Player) {
	if (!p.skills) p.skills = initSkills(p.cls, p.customClass);
	else {
		const def = initSkills(p.cls, p.customClass);
		for (const k of Object.keys(def) as (keyof typeof def)[]) {
			if (p.skills[k] == null) p.skills[k] = def[k];
		}
	}
	if (!p.skillXp) p.skillXp = emptySkills();
	if (!p.traits) p.traits = [];
	if (!p.spells || !p.spells.length) p.spells = starterSpells(p.cls, p.skills);
	if (!p.activeSpell) p.activeSpell = p.spells[0].id;
	if (p.skillPts == null) p.skillPts = 0;
	if (p.lockpicks == null) p.lockpicks = 2;
	if (p.arrows == null) p.arrows = 15;
	if (!p.affliction) p.affliction = 'none';
	if (p.afflictionDay == null) p.afflictionDay = 0;
	if (p.beastForm == null) p.beastForm = false;
	const fullEq = emptyEq();
	p.eq = { ...fullEq, ...(p.eq ?? {}) };
}

export function gainXp(p: Player, n: number): string[] {
	const msgs: string[] = [];
	p.xp += n;
	while (p.xp >= xpNeeded(p.lvl)) {
		p.xp -= xpNeeded(p.lvl);
		p.lvl++;
		boost.levelled();
		const primary: (keyof Attrs)[] = p.cls === 'warrior' ? ['str', 'end'] : p.cls === 'mage' ? ['int', 'agi'] : ['agi', 'str'];
		const a = primary[p.lvl % 2];
		p.attrs[a]++;
		p.hp = maxHp(p);
		p.mp = maxMp(p);
		msgs.push(`You reach level ${p.lvl}! ${a.toUpperCase()} +1.`);
	}
	return msgs;
}
