// What the player builds up beyond the pack: businesses, a title and its taxes, trophies, furniture,
// scars and years, and weapons forged from what a great beast leaves.
import { hash } from './rng';
import { rankIn } from './folklife';
import { nextUid } from './items';
import { S } from './state';
import type { Item } from './types';

export type BusinessKind = 'shop' | 'inn' | 'caravan';

export interface Business {
	kind: BusinessKind;
	town: string;
	level: number;
}

export interface Trophy {
	name: string;
	day: number;
	place: string;
}

export interface Estate {
	holdings: Business[];
	/** index into TITLES plus one; 0 for none */
	title: number;
	taxPaid: number;
	trophies: Trophy[];
	furnishings: string[];
	scars: string[];
	/** earned and not yet collected */
	purse: number;
	lastTick: number;
	/** a bride or groom won by courtship */
	spouse?: { name: string; town: string; since: number };
	/** service in a realm's army */
	service?: { realm: number; since: number; lastStand: number };
	/** realm:term → the side backed in a vote */
	backed: Record<string, 0 | 1>;
	favours: number;
	guards: number;
	workers: number;
	/** feast key → contests entered */
	contests: Record<string, string[]>;
	/** skill:rank → the edge chosen at that mastery */
	edges: Record<string, 'keen' | 'steady'>;
	/** votes already settled */
	settled?: Record<string, boolean>;
}

export const emptyEstate = (): Estate => ({ holdings: [], title: 0, taxPaid: 0, trophies: [], furnishings: [], scars: [], purse: 0, lastTick: 0, backed: {}, favours: 0, guards: 0, workers: 0, contests: {}, edges: {} });

/** old saves lack the newer fields */
export function estate(): Estate {
	const e = (S.estate ??= emptyEstate());
	for (const [k, v] of Object.entries(emptyEstate())) if (!(k in e)) (e as unknown as Record<string, unknown>)[k] = v;
	return e;
}

// ---------- business ----------
export const BUSINESS: Record<BusinessKind, { name: string; cost: number; daily: number; blurb: string }> = {
	shop: { name: 'Shop', cost: 500, daily: 14, blurb: 'A steady trade in small goods.' },
	inn: { name: 'Inn', cost: 700, daily: 20, blurb: 'Beds and ale; busy when the roads are.' },
	caravan: { name: 'Caravan house', cost: 900, daily: 26, blurb: 'Hauls goods between towns; hurt most by war.' },
};
export const MAX_HOLDINGS = 3;
export const GUARD = { hire: 60, wage: 4, max: 3 };
export const WORKER = { hire: 40, wage: 3, max: 4 };
export const WORKER_BOOST = 0.12;
export const SPOUSE_KEEP = 6;
export const wages = (e: Estate) => e.guards * GUARD.wage + e.workers * WORKER.wage;
export const MAX_LEVEL = 3;
/** days of earnings that wait before they stop piling up */
export const PURSE_DAYS = 30;

export const upgradeCost = (b: Business) => BUSINESS[b.kind].cost * b.level;

/** how trade fares in a town: 1 is ordinary */
export function mood(opts: { famine: boolean; plague: boolean; siege: boolean; renown: number; guards?: number }): number {
	let m = 1 + Math.max(-0.2, Math.min(0.3, opts.renown * 0.02));
	if (opts.famine) m *= 0.45;
	if (opts.plague) m *= 0.6;
	if (opts.siege) m *= Math.min(0.5, 0.2 + (opts.guards ?? 0) * 0.1);
	return m;
}

export const perDay = (b: Business, m: number) => Math.round(BUSINESS[b.kind].daily * (1 + 0.6 * (b.level - 1)) * m);

// ---------- title and land ----------
export const TITLES = [
	{ name: 'Esquire', standing: 15, cost: 400, rent: 3, tax: 20 },
	{ name: 'Knight', standing: 30, cost: 1200, rent: 8, tax: 55 },
	{ name: 'Baron', standing: 50, cost: 3500, rent: 18, tax: 130 },
	{ name: 'Count', standing: 75, cost: 9000, rent: 40, tax: 300 },
	{ name: 'Duke', standing: 100, cost: 25000, rent: 90, tax: 700 },
] as const;
export const TAX_EVERY = 30;
/** unpaid periods before the crown takes the title back */
export const LAPSE = 3;

export const titleName = (e = estate()) => (e.title ? TITLES[e.title - 1].name : null);
export const nextTitle = (e = estate()) => TITLES[e.title] ?? null;

/** backed rulers shave a tenth off each */
export const titleCost = (e: Estate) => { const n = nextTitle(e); return n ? Math.round(n.cost * (1 - 0.1 * e.favours)) : 0; };

export function canRise(e: Estate, standing: number, gold: number): string | null {
	const next = nextTitle(e);
	if (!next) return 'There is no higher rank.';
	if (standing < next.standing) return `${next.name} needs standing ${next.standing} in this realm.`;
	if (gold < titleCost(e)) return `${next.name} costs ${titleCost(e)}g.`;
	return null;
}

export const taxPeriods = (e: Estate, day: number) => (e.title ? Math.floor((day - e.taxPaid) / TAX_EVERY) : 0);
export const taxOwed = (e: Estate, day: number) => (e.title ? taxPeriods(e, day) * TITLES[e.title - 1].tax : 0);

// ---------- the passing of days ----------
/** earnings from every source for one day */
export function dailyTake(e: Estate, moodOf: (town: string) => number): number {
	let sum = 0;
	for (const b of e.holdings) sum += perDay(b, moodOf(b.town));
	sum = Math.round(sum * (1 + WORKER_BOOST * Math.min(e.workers, e.holdings.length * 2)));
	if (e.title) sum += TITLES[e.title - 1].rent;
	if (e.furnishings.includes('strongbox')) sum += 5;
	if (e.spouse) sum += SPOUSE_KEEP;
	if (e.service) sum += rankIn(e.service.since, S.day).pay;
	return Math.max(0, sum - wages(e));
}

/** brings the books up to `day`; returns what the crown did, if it did */
export function tick(e: Estate, day: number, moodOf: (town: string) => number): string | null {
	if (!e.lastTick) {
		e.lastTick = day;
		e.taxPaid ||= day;
		return null;
	}
	const days = Math.min(60, day - e.lastTick);
	e.lastTick = day;
	if (days > 0) {
		const cap = dailyTake(e, moodOf) * PURSE_DAYS;
		e.purse = Math.min(Math.max(e.purse, cap), e.purse + dailyTake(e, moodOf) * days);
	}
	if (e.title && taxPeriods(e, day) >= LAPSE) {
		const lost = TITLES[e.title - 1].name;
		e.title = 0;
		return `The crown has taken back your title of ${lost} for unpaid taxes.`;
	}
	return null;
}

// ---------- trophies and furniture ----------
export function addTrophy(e: Estate, name: string, place: string, day: number): void {
	if (e.trophies.some((t) => t.name === name)) return;
	e.trophies.push({ name, place, day });
	if (e.trophies.length > 12) e.trophies.shift();
}

export const FURNISH: Record<string, { name: string; cost: number; desc: string }> = {
	bed: { name: 'Feather bed', cost: 60, desc: 'Sleeping at home also drives out any sickness.' },
	hearth: { name: 'Hearth', cost: 80, desc: 'Sleeping at home leaves you warded for a while.' },
	shelves: { name: 'Shelves of books', cost: 120, desc: 'Sleeping at home teaches you something.' },
	strongbox: { name: 'Strongbox', cost: 150, desc: 'Earns 5g a day in safekeeping fees.' },
};

// ---------- scars and years ----------
const SCARS = ['a pale line across the brow', 'a puckered mark on the forearm', 'a limp that never quite left', 'a seam of white along the ribs', 'a notch out of one ear', 'burn-shiny skin on the hand'];
export const MAX_SCARS = 6;

/** a hard blow that nearly kills may leave its mark */
export function scar(e: Estate, roll: number, which: number): string | null {
	if (e.scars.length >= MAX_SCARS || roll > 0.35) return null;
	const left = SCARS.filter((s) => !e.scars.includes(s));
	const text = left[which % left.length];
	e.scars.push(text);
	return text;
}

/** blows turned by a body used to them */
export const hardened = (e: Estate) => Math.min(0.15, e.scars.length * 0.015 + Object.values(e.edges ?? {}).filter((v) => v === 'steady').length * 0.01);

export { ageOf, agingMod } from './aging';

// ---------- legend ----------
/** what a great beast leaves behind: the stuff of one forged piece */
export const remains = (boss: string): Item => ({ uid: nextUid(), kind: 'material', name: `Remains of ${boss.replace(/^The /, '')}`, value: 150, weight: 1.5, tier: 5, lore: boss });
export const isRemains = (it: Item) => it.kind === 'material' && it.name.startsWith('Remains of ');

const ELEMENTS = ['fire', 'frost', 'shock', 'arcane'] as const;

export function forgeLegend(base: Item, rem: Item): Item | null {
	if (!isRemains(rem) || (base.kind !== 'weapon' && base.kind !== 'armor' && base.kind !== 'shield') || base.legend) return null;
	const boss = (rem.lore ?? 'the Beast').replace(/^The /, '');
	const out: Item = { ...base, uid: nextUid(), name: `${boss}-forged ${base.name}`, value: base.value * 6, tier: base.tier + 2, legend: true, lore: `Made from what ${boss} left behind.` };
	if (base.dmg) {
		out.dmg = [Math.round(base.dmg[0] * 1.5) + 3, Math.round(base.dmg[1] * 1.5) + 3];
		out.enchant = { ...base.enchant, bonusDmg: (base.enchant?.bonusDmg ?? 0) + 4 + base.tier, element: ELEMENTS[hash(boss) % ELEMENTS.length], vampiric: 2 };
	}
	if (base.arm) out.arm = Math.round(base.arm * 1.4) + 2;
	return out;
}

// ---------- how a town's fortunes touch the books ----------
import { hungry, realmOfTown, renownAt, sick, siegeOf } from './worldlife';
import { unrest } from './folklife';

const unrestIn = (at: import('./types').Settlement) => {
	const r = realmOfTown(at);
	return r !== null && r !== undefined && unrest(S.world.seed, r, S.day);
};

export function townMood(id: string): number {
	const at = S.world.settlements.find((s) => s.id === id);
	return mood({ famine: hungry(id), plague: sick(id), siege: !!siegeOf(id), renown: at ? renownAt(at).score : 0, guards: estate().guards }) * (at && unrestIn(at) ? 0.7 : 1);
}
