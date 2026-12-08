import type { Attrs, Cls, CustomClassDef, Player, SkillId, TraitId } from './types';

export interface SkillDef {
	id: SkillId;
	name: string;
	attr: keyof Attrs;
	cat: 'combat' | 'magic' | 'stealth' | 'social';
	desc: string;
}

export const SKILLS: SkillDef[] = [
	// Combat (9)
	{ id: 'longBlade', name: 'Long Blade', attr: 'str', cat: 'combat', desc: 'Swords: hit chance and melee damage.' },
	{ id: 'shortBlade', name: 'Short Blade', attr: 'agi', cat: 'combat', desc: 'Daggers: fast strikes and criticals.' },
	{ id: 'blunt', name: 'Blunt Weapon', attr: 'str', cat: 'combat', desc: 'Maces and staves: crushing blows.' },
	{ id: 'axe', name: 'Axe', attr: 'str', cat: 'combat', desc: 'Axes: heavy cleaving blows.' },
	{ id: 'archery', name: 'Archery', attr: 'agi', cat: 'combat', desc: 'Bows: ranged accuracy and arrow damage.' },
	{ id: 'handToHand', name: 'Hand-to-Hand', attr: 'str', cat: 'combat', desc: 'Unarmed fists and beast-form claws.' },
	{ id: 'critical', name: 'Critical Strike', attr: 'agi', cat: 'combat', desc: 'Higher critical hit chance.' },
	{ id: 'dodging', name: 'Dodging', attr: 'agi', cat: 'combat', desc: 'Avoid incoming blows and improve shield blocking.' },
	{ id: 'backstabbing', name: 'Backstabbing', attr: 'agi', cat: 'combat', desc: 'Massive bonus damage on sneak attacks.' },
	// Magic (6)
	{ id: 'destruction', name: 'Destruction', attr: 'int', cat: 'magic', desc: 'Offensive elemental & drain spells.' },
	{ id: 'restoration', name: 'Restoration', attr: 'int', cat: 'magic', desc: 'Healing, curing, and alchemy potency.' },
	{ id: 'alteration', name: 'Alteration', attr: 'int', cat: 'magic', desc: 'Shield, unlock, and water breathing.' },
	{ id: 'illusion', name: 'Illusion', attr: 'int', cat: 'magic', desc: 'Shadow Veil invisibility, Magelight, and Pacify.' },
	{ id: 'mysticism', name: 'Mysticism', attr: 'int', cat: 'magic', desc: 'Mark, Recall, and arcane teleportation.' },
	{ id: 'thaumaturgy', name: 'Thaumaturgy', attr: 'int', cat: 'magic', desc: 'Levitation and physics-bending wards.' },
	// Stealth & Movement (7)
	{ id: 'lockpicking', name: 'Lockpicking', attr: 'agi', cat: 'stealth', desc: 'Pick locked doors, chests, and disarm traps.' },
	{ id: 'stealth', name: 'Stealth', attr: 'agi', cat: 'stealth', desc: 'Move unseen past enemies and guards.' },
	{ id: 'pickpocket', name: 'Pickpocket', attr: 'agi', cat: 'stealth', desc: 'Lift gold from townsfolk unnoticed.' },
	{ id: 'climbing', name: 'Climbing', attr: 'str', cat: 'stealth', desc: 'Scale sheer dungeon walls and shafts.' },
	{ id: 'swimming', name: 'Swimming', attr: 'end', cat: 'stealth', desc: 'Swim faster and hold breath longer.' },
	{ id: 'jumping', name: 'Jumping', attr: 'agi', cat: 'stealth', desc: 'Higher jumps across chasms and ledges.' },
	{ id: 'athletics', name: 'Running', attr: 'end', cat: 'stealth', desc: 'Faster sprinting and overland stamina.' },
	// Social & Languages (8)
	{ id: 'mercantile', name: 'Mercantile', attr: 'int', cat: 'social', desc: 'Better shop buy and sell prices.' },
	{ id: 'medical', name: 'Medical', attr: 'int', cat: 'social', desc: 'Faster healing when resting or camping.' },
	{ id: 'etiquette', name: 'Etiquette', attr: 'int', cat: 'social', desc: 'Court defense, nobles, and guild standing.' },
	{ id: 'streetwise', name: 'Streetwise', attr: 'int', cat: 'social', desc: 'Underworld rumours and Thieves Guild standing.' },
	{ id: 'orcish', name: 'Orcish', attr: 'int', cat: 'social', desc: 'Chance to pacify Orcs and Goblins.' },
	{ id: 'dragonish', name: 'Dragonish', attr: 'int', cat: 'social', desc: 'Chance to pacify Imps and Fire beasts.' },
	{ id: 'daedric', name: 'Daedric', attr: 'int', cat: 'social', desc: 'Chance to pacify Liches and Wraiths.' },
	{ id: 'centaurian', name: 'Wild Tongue', attr: 'int', cat: 'social', desc: 'Chance to pacify Wolves, Spiders, and Ogres.' },
];

export const SKILL_NAME: Record<SkillId, string> = Object.fromEntries(SKILLS.map((s) => [s.id, s.name])) as Record<SkillId, string>;

export interface TraitDef {
	id: TraitId;
	name: string;
	kind: 'adv' | 'dis';
	pts: number;
	desc: string;
}

export const TRAITS: TraitDef[] = [
	{ id: 'magery', name: 'Increased Magery', kind: 'adv', pts: 6, desc: '+50% maximum mana.' },
	{ id: 'undeadSlayer', name: 'Bonus vs Undead', kind: 'adv', pts: 4, desc: '+35% damage against skeletons, wraiths, drowned, liches.' },
	{ id: 'rapidHeal', name: 'Rapid Healing', kind: 'adv', pts: 4, desc: 'Slowly regenerate HP over time.' },
	{ id: 'keenEye', name: 'Acute Senses', kind: 'adv', pts: 3, desc: 'Spot hidden doors and traps more easily.' },
	{ id: 'silverTongue', name: 'Silver Tongue', kind: 'adv', pts: 3, desc: '+15% better shop prices and +10 starting rep.' },
	{ id: 'diseaseImmune', name: 'Immunity to Disease', kind: 'adv', pts: 5, desc: 'Cannot contract plague, vampirism, or lycanthropy.' },
	{ id: 'athletic', name: 'Athleticism', kind: 'adv', pts: 3, desc: '+20% jump height and climb speed.' },
	{ id: 'darkWeak', name: 'Weakness to Fire', kind: 'dis', pts: -4, desc: 'Take +25% damage from fire and lava.' },
	{ id: 'noPlate', name: 'Forbidden Heavy Armor', kind: 'dis', pts: -5, desc: 'Cannot equip heavy plate/mail armor.' },
	{ id: 'lowMagic', name: 'Stunted Magicka', kind: 'dis', pts: -5, desc: 'Mana does not regenerate naturally.' },
	{ id: 'fragile', name: 'Frail Frame', kind: 'dis', pts: -4, desc: '-15% maximum HP.' },
];

export const CLASS_SKILLS: Record<Exclude<Cls, 'custom'>, { primary: SkillId[]; major: SkillId[]; minor: SkillId[] }> = {
	warrior: {
		primary: ['longBlade', 'axe', 'blunt'],
		major: ['critical', 'dodging', 'athletics'],
		minor: ['archery', 'climbing', 'jumping', 'mercantile', 'medical', 'orcish'],
	},
	mage: {
		primary: ['destruction', 'restoration', 'alteration'],
		major: ['illusion', 'mysticism', 'thaumaturgy'],
		minor: ['blunt', 'mercantile', 'etiquette', 'medical', 'daedric', 'dragonish'],
	},
	rogue: {
		primary: ['shortBlade', 'stealth', 'lockpicking'],
		major: ['backstabbing', 'pickpocket', 'critical'],
		minor: ['archery', 'climbing', 'dodging', 'streetwise', 'mercantile', 'jumping'],
	},
};

export function emptySkills(): Record<SkillId, number> {
	const out = {} as Record<SkillId, number>;
	for (const s of SKILLS) out[s.id] = 0;
	return out;
}

export function initSkills(cls: Cls, custom?: CustomClassDef): Record<SkillId, number> {
	const s = emptySkills();
	for (const def of SKILLS) s[def.id] = 5;
	const spec = cls === 'custom' && custom ? custom : CLASS_SKILLS[cls === 'custom' ? 'warrior' : cls];
	for (const id of spec.primary) s[id] = 30;
	for (const id of spec.major) s[id] = 20;
	for (const id of spec.minor) s[id] = 12;
	return s;
}

export function daggerGauge(custom: CustomClassDef): number {
	let score = (custom.hpPer - 6) * 2 + (custom.mpPer - 3) * 2;
	for (const t of custom.traits) {
		const def = TRAITS.find((x) => x.id === t);
		if (def) score += def.pts;
	}
	return score;
}

export function skillRankWeight(p: Player, id: SkillId): number {
	const spec = p.cls === 'custom' && p.customClass ? p.customClass : CLASS_SKILLS[p.cls === 'custom' ? 'warrior' : p.cls];
	if (spec.primary.includes(id)) return 3;
	if (spec.major.includes(id)) return 2;
	if (spec.minor.includes(id)) return 1;
	return 0;
}

export function skillMult(p: Player): number {
	if (p.cls !== 'custom' || !p.customClass) return 1;
	const g = daggerGauge(p.customClass);
	return Math.max(0.6, Math.min(2.2, 1 + g * 0.04));
}

export function useSkill(p: Player, id: SkillId, amount = 1): { msgs: string[]; leveled: boolean; skilled: boolean } {
	const msgs: string[] = [];
	let skilled = false;
	let leveled = false;
	if (!p.skills) p.skills = initSkills(p.cls, p.customClass);
	if (!p.skillXp) p.skillXp = emptySkills();
	const cur = p.skills[id] ?? 5;
	if (cur >= 100) return { msgs, leveled, skilled };

	const need = Math.round((8 + cur * 0.9) * skillMult(p));
	p.skillXp[id] = (p.skillXp[id] ?? 0) + amount;
	while (p.skillXp[id] >= need && p.skills[id] < 100) {
		p.skillXp[id] -= need;
		p.skills[id]++;
		skilled = true;
		msgs.push(`${SKILL_NAME[id]} increased to ${p.skills[id]}!`);
		const w = skillRankWeight(p, id);
		if (w > 0) {
			p.skillPts = (p.skillPts ?? 0) + w;
			if (p.skillPts >= 15) {
				p.skillPts -= 15;
				p.lvl++;
				const def = SKILLS.find((s) => s.id === id);
				const a: keyof Attrs = def ? def.attr : 'str';
				p.attrs[a]++;
				const a2: keyof Attrs = (['str', 'agi', 'int', 'end'] as (keyof Attrs)[])[p.lvl % 4];
				p.attrs[a2]++;
				leveled = true;
				msgs.push(`You reach level ${p.lvl}! ${a.toUpperCase()} +1, ${a2.toUpperCase()} +1.`);
			}
		}
	}
	return { msgs, leveled, skilled };
}

export function weaponSkill(wtype?: 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow', unarmed = false): SkillId {
	if (unarmed) return 'handToHand';
	if (wtype === 'bow') return 'archery';
	if (wtype === 'dagger') return 'shortBlade';
	if (wtype === 'axe') return 'axe';
	if (wtype === 'mace' || wtype === 'staff') return 'blunt';
	return 'longBlade';
}
