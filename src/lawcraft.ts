// Local goods and what they fetch, each people's law and taboos, and the borders between realms.
import { leagueCargo, townPerks } from './boons';
import { cultureOf } from './culture';
import { hash } from './rng';
import { S } from './state';
import type { CultureDef, Settlement, TradeGood } from './types';
import { marketAt, realmOfTown, recordDeed } from './worldlife';

const town = (id = S.settlementId) => S.world.settlements.find((s) => s.id === id);

// ---------- goods ----------
export const goodsOf = (s: Settlement): TradeGood[] => cultureOf(S.world, s).goods ?? [];
/** cargo is remembered with the town it was bought in, so distance can set its worth */
export const cargoKey = (good: TradeGood, from: Settlement) => `${from.id}|${good.value}|${good.name}`;
export function readCargo(key: string) {
	const [from, value, ...name] = key.split('|');
	return name.length ? { from, value: Number(value), name: name.join('|') } : null;
}

/** what a town asks for something made there */
export const buyPrice = (good: TradeGood, at: Settlement) => Math.max(3, Math.round(good.value * (0.9 + (hash(at.id, good.name, Math.floor(S.day / 5)) % 21) / 100) * marketAt(at).factor * townPerks(at).buy));

/** what a town pays: poor at the source, better the further it has come and the harder times are */
export function sellPrice(key: string, at: Settlement): number {
	const c = readCargo(key);
	const from = c && town(c.from);
	if (!c) return 0;
	// goods carried from another world are rare everywhere
	const miles = from ? Math.hypot(from.x - at.x, from.y - at.y) : 30;
	const wanted = miles < 1 ? 0.6 : 0.75 + Math.min(0.8, miles * 0.03);
	const mood = 0.9 + (hash(at.id, c.name, Math.floor(S.day / 5), 'sell') % 21) / 100;
	// selling into the town it came from never turns a profit, however dear things are
	const perks = townPerks(at).sell * leagueCargo(from, at);
	return Math.max(2, Math.round(c.value * wanted * (miles < 1 ? 1 : mood * marketAt(at).factor * perks)));
}

// ---------- law ----------
export type Crime = 'theft' | 'assault' | 'smuggling' | 'trespass';

export interface Sentence {
	kind: 'fine' | 'lash' | 'exile' | 'scorn' | 'gaol';
	label: string;
	gold: number;
	days: number;
	note: string;
}

/** what the local court does about the latest crime */
export function sentenceFor(crime: string, bounty: number, culture: CultureDef): Sentence {
	const entry = culture.law?.entries.find((e) => e.crime === crime);
	const punish = entry?.punish ?? 'fine';
	const days = Math.max(1, Math.min(14, Math.ceil(bounty / 45)));
	const note = entry?.note ?? '';
	if (punish === 'fine' || punish === 'weregild') {
		const gold = Math.round(bounty * (punish === 'weregild' ? 1.8 : 1));
		return { kind: 'fine', label: `Pay the ${punish} (${gold}g)`, gold, days: 0, note };
	}
	if (punish === 'lash') return { kind: 'lash', label: 'Take the lash', gold: 0, days: 1, note };
	if (punish === 'exile') return { kind: 'exile', label: `Accept exile (${days * 3} days)`, gold: 0, days: days * 3, note };
	if (punish === 'scorn' || punish === 'none') return { kind: 'scorn', label: 'Stand and be shamed', gold: 0, days: 0, note };
	// the harsher penalties are commuted to hard time for an outsider
	return { kind: 'gaol', label: `Serve ${days + 1} days in place of: ${punish}`, gold: 0, days: days + 1, note };
}

export const banishedFrom = (id: string) => (S.banished?.[id] ?? 0) >= S.day;
export function banish(id: string, days: number) {
	(S.banished ??= {})[id] = S.day + days;
}

// ---------- taboos ----------
/** notes a breach of local custom; returns what is said, or null when these people do not mind (or already have today) */
export function breakTaboo(act: string): string | null {
	const at = town();
	if (!at) return null;
	const culture = cultureOf(S.world, at);
	const taboo = culture.taboos?.find((t) => t.act === act);
	const key = `${at.id}:${S.day}:${act}`;
	if (!taboo || S.offences?.includes(key)) return null;
	S.offences = [...(S.offences ?? []).slice(-40), key];
	const cost = taboo.severity * 3;
	S.society.regionRep[at.region] = (S.society.regionRep[at.region] ?? 0) - cost;
	if (taboo.severity >= 3) recordDeed(at.id, `gave grave offence to the ${culture.name}`, -taboo.severity);
	return `“${taboo.rebuke}” ${taboo.text} (-${cost} standing)`;
}

// ---------- borders ----------
export const PASS_DAYS = 30;
export const passPrice = 80;
export const hasPass = (realm: number) => (S.passes?.[realm] ?? 0) >= S.day;

export function hostile(a: number | undefined, b: number | undefined): boolean {
	if (!a || !b || a === b) return false;
	const A = S.world.states.find((s) => s.id === a);
	return !!A && (A.wars.includes(b) || (A.relations?.[b] ?? 0) <= -50);
}

/** the gate on arriving from another realm: a toll where the two are enemies and no pass is held */
export function crossBorder(to: Settlement): string | null {
	const from = S.lastRealm;
	const here = realmOfTown(to);
	// the realm last left, for those who care where a traveller has been
	if (here && from && from !== here) S.lastVisited = from;
	if (here) S.lastRealm = here;
	if (!here || !hostile(here, from) || hasPass(here)) return null;
	const names = (id: number) => S.world.states.find((s) => s.id === id)?.name ?? 'a foreign realm';
	const toll = 15 + (hash(to.id, 'toll') % 26);
	if (S.player.gold >= toll) {
		S.player.gold -= toll;
		return `Border watch: coming from ${names(from!)}, an enemy of ${names(here)}, you pay a ${toll}g toll. A travel pass would spare you.`;
	}
	S.society.bounty += toll;
	return `Border watch: you cannot pay the ${toll}g toll on travellers from ${names(from!)}. It is added to your bounty.`;
}
