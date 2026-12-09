// Mastery: a skill grants something lasting at 25, 50 and 75.
import { estate } from './estate';
import { S } from './state';
import type { SkillId } from './types';

export const MARKS = [25, 50, 75] as const;

interface Mastery {
	names: [string, string, string];
	/** what each rank adds, in words */
	each: string;
}

export const MASTERY: Partial<Record<SkillId, Mastery>> = {
	longBlade: { names: ['Edge Sense', 'Duelist', 'Blademaster'], each: '+8% damage with long blades' },
	shortBlade: { names: ['Quick Hands', 'Knife Dancer', 'Silent Edge'], each: '+8% damage with short blades' },
	axe: { names: ['Woodsplitter', 'Shieldbreaker', 'Headsman'], each: '+8% damage with axes' },
	blunt: { names: ['Heavy Hand', 'Bonebreaker', 'Siege Arm'], each: '+8% damage with maces and staves' },
	archery: { names: ['Steady Eye', 'Windreader', 'Deadshot'], each: '+8% bow damage' },
	handToHand: { names: ['Brawler', 'Iron Fist', 'Open Palm'], each: '+8% unarmed damage' },
	athletics: { names: ['Long Stride', 'Courier', 'Wind Runner'], each: '+5% movement speed' },
	mercantile: { names: ['Haggler', 'Factor', 'Merchant Lord'], each: '3% better prices' },
	centaurian: { names: ['Soft Voice', 'Herd Friend', 'Beast Speaker'], each: 'animals soothe more readily' },
	lockpicking: { names: ['Light Touch', 'Tumbler Ear', 'Master Key'], each: 'a chance to keep a pick that would break' },
};

/** how many of the three marks a skill has passed */
export const rank = (skill: SkillId, value = S.player.skills?.[skill] ?? 0) => MARKS.filter((m) => value >= m).length;
/** at each mark a skill's holder picks how the mastery sits: keen sharpens its gift, steady turns blows aside */
export const edgeKey = (skill: SkillId, r: number) => `${skill}:${r}`;
export const keenCount = (skill: SkillId) => [1, 2, 3].filter((r) => estate().edges[edgeKey(skill, r)] === 'keen').length;
/** marks passed with no choice yet */
export const unchosen = (skill: SkillId) => [1, 2, 3].filter((r) => r <= rank(skill) && !estate().edges[edgeKey(skill, r)]);
export const damageBonus = (skill: SkillId) => 1 + (MASTERY[skill] ? rank(skill) * 0.08 + keenCount(skill) * 0.04 : 0);
export const speedBonus = () => 1 + rank('athletics') * 0.05 + keenCount('athletics') * 0.03;
export const priceBonus = () => rank('mercantile') * 0.03 + keenCount('mercantile') * 0.02;

/** the title earned by moving a skill from one value to another, if a mark was crossed */
export function earned(skill: SkillId, before: number, after: number): string | null {
	const m = MASTERY[skill];
	const r = rank(skill, after);
	return m && r > rank(skill, before) ? `MASTERY: ${m.names[r - 1]} (${m.each})` : null;
}
