import type { Player, SkillId, SwingDir } from './types';

export function swingModifiers(dir: SwingDir): { hitMod: number; dmgMod: number; label: string } {
	if (dir === 'thrust') return { hitMod: 0.14, dmgMod: 0.88, label: 'Thrust' };
	if (dir === 'chop') return { hitMod: -0.08, dmgMod: 1.24, label: 'Chop' };
	return { hitMod: 0, dmgMod: 1.0, label: 'Slash' };
}

export function inferSwingDir(dx: number, dy: number): SwingDir {
	if (Math.abs(dy) > Math.abs(dx) * 1.2) {
		return dy > 0 ? 'chop' : 'thrust';
	}
	return 'slash';
}

export function monsterLanguage(type: string): SkillId | null {
	if (type === 'orc' || type === 'goblin') return 'orcish';
	if (type === 'imp' || type === 'golem') return 'dragonish';
	if (type === 'lich' || type === 'wraith' || type === 'skeleton' || type === 'drowned') return 'daedric';
	if (type === 'wolf' || type === 'spider' || type === 'ogre' || type === 'frostgiant') return 'centaurian';
	return null;
}

export function tryPacify(p: Player, monsterType: string): boolean {
	const lang = monsterLanguage(monsterType);
	if (!lang) return false;
	const sk = p.skills?.[lang] ?? 5;
	if (sk < 22) return false;
	return Math.random() < Math.min(0.45, (sk - 18) * 0.006);
}

export function maybeContractAffliction(p: Player, monsterType: string, day: number): string | null {
	if (p.affliction !== 'none' || p.traits?.includes('diseaseImmune')) return null;
	if ((monsterType === 'wraith' || monsterType === 'lich') && Math.random() < 0.05) {
		p.affliction = 'vampire';
		p.afflictionDay = day;
		return 'A chilling bite courses through your veins—you have contracted Vampirism! (+STR/AGI, sun burns; cure at a Temple or embrace the night)';
	}
	if (monsterType === 'wolf' && Math.random() < 0.06) {
		p.affliction = 'werewolf';
		p.afflictionDay = day;
		return 'Savage fever grips you—you have contracted Lycanthropy! (Press T to shift into Beast Form, or cure at a Temple)';
	}
	if (monsterType === 'rat' && Math.random() < 0.06) {
		p.affliction = 'plague';
		p.afflictionDay = day;
		return 'You contracted Sewer Plague (-2 attributes). Drink a Cure Disease Elixir or visit a Temple.';
	}
	return null;
}

// 12-month calendar + provincial holidays
const MONTHS = [
	'Frostwane',
	'Thawtide',
	'Sowing',
	'Rainmonth',
	'Bloomtide',
	'Highsun',
	'Suncrest',
	'Reaping',
	'Emberfall',
	'Leaffall',
	'Dimming',
	'Longnight',
];

const HOLIDAYS: Record<string, { name: string; bonus: string }> = {
	'1:1': { name: 'Turning-Year Festival', bonus: 'Free drinks & 20% off at Inns' },
	'2:16': { name: 'Hearthbond Day', bonus: 'Friendly disposition in towns' },
	'4:28': { name: 'Fools’ Revel', bonus: 'Bonus rumours & guild cheer' },
	'6:16': { name: 'High Summer Celebration', bonus: 'Half-price Temple blessings' },
	'9:3': { name: 'Night of Candles', bonus: 'Mages Guild spell discount' },
	'10:13': { name: 'Hex Eve', bonus: 'Double alchemy reagent finds' },
	'12:25': { name: 'Longnight Gifting', bonus: '15% shop discount across the province' },
};

export function calendarDate(day: number): { year: number; month: number; dom: number; text: string; holiday: { name: string; bonus: string } | null } {
	const d0 = Math.max(0, day - 1);
	const year = 405 + Math.floor(d0 / 360);
	const doy = d0 % 360;
	const month = Math.floor(doy / 30) + 1;
	const dom = (doy % 30) + 1;
	const holiday = HOLIDAYS[`${month}:${dom}`] ?? null;
	return { year, month, dom, text: `${dom} ${MONTHS[month - 1]}, Year ${year}`, holiday };
}
