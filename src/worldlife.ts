// The world getting on without you: wars and the towns they take, refugees, prices, and how word travels.
// Everything here is an overlay on the saved state; the imported world itself is never changed.
import { reign, startsToday, unrest } from './folklife';
import { estate } from './estate';
import { beginningOn, famineAt, plagueAt, type Place } from './hardship';
import { RNG, hash } from './rng';
import { S } from './state';
import type { Settlement } from './types';

export interface Front {
	id: string;
	attacker: number;
	defender: number;
	target: string;
	/** 0 repelled .. 100 fallen */
	progress: number;
	since: number;
}

export interface Tidings {
	day: number;
	x: number;
	y: number;
	text: string;
	/** what the tale turns into when it has travelled badly */
	garbled?: string;
}

export interface Deed {
	day: number;
	x: number;
	y: number;
	/** completes "you are the one who …" */
	text: string;
	/** how well it reflects on the player, negative for crimes */
	weight: number;
}

export interface Times {
	lastDay: number;
	fronts: Front[];
	/** towns that have changed hands: settlement id to realm id and the day */
	taken: Record<string, { by: number; day: number }>;
	/** towns sheltering people who fled, until the given day */
	refugees: Record<string, number>;
	news: Tidings[];
	deeds: Deed[];
	/** the day each town last had help: relief against hunger and sickness, or its walls rebuilt */
	aid?: Record<string, number>;
}

const MAX_FRONTS = 5;
const MAX_NEWS = 60;
/** grid cells a tale covers in a day */
const PACE = 7;
/** days of war worked through at once after a long absence */
const CATCH_UP = 45;

/** the running history of the current planet */
export function times(): Times {
	const all = (S.times ??= {});
	return (all[String(S.world.seed)] ??= { lastDay: 0, fronts: [], taken: {}, refugees: {}, news: [], deeds: [] });
}

const town = (id: string) => S.world.settlements.find((s) => s.id === id);
export const realmName = (id: number) => S.world.states.find((s) => s.id === id)?.name ?? 'a rival realm';
export const realmOfTown = (s: Settlement): number | undefined => times().taken[s.id]?.by ?? s.stateId;
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
export const siegeOf = (id: string) => times().fronts.find((f) => f.target === id) ?? null;
const places = (): Place[] => S.world.settlements.map((s) => ({ id: s.id, x: s.x, y: s.y, layer: s.layer, pop: s.pop }));
export const hungry = (id: string, day = S.day) => famineAt(S.world.seed, id, day, times().aid?.[id] ?? 0);
export const sick = (id: string, day = S.day) => plagueAt(S.world.seed, places(), id, day, times().aid?.[id] ?? 0);
export const shelters = (id: string) => (times().refugees[id] ?? 0) >= S.day;

function report(t: Times, day: number, at: Settlement, text: string, garbled?: string) {
	t.news.push({ day, x: at.x, y: at.y, text, garbled });
	if (t.news.length > MAX_NEWS) t.news.shift();
}

/** realms at war whose towns can reach one another, on the surface or the same level */
function quarrels(): { from: Settlement; target: Settlement; attacker: number; defender: number }[] {
	const held = new Map<number, Settlement[]>();
	for (const s of S.world.settlements) {
		const r = realmOfTown(s);
		if (r) held.set(r, [...(held.get(r) ?? []), s]);
	}
	const out: { from: Settlement; target: Settlement; attacker: number; defender: number }[] = [];
	for (const state of S.world.states) {
		const mine = held.get(state.id);
		if (!mine) continue;
		for (const foe of state.wars) {
			const theirs = held.get(foe);
			if (!theirs) continue;
			// armies go for the nearest enemy town they can reach
			let best: (typeof out)[number] | null = null;
			let bd = 18;
			for (const from of mine.slice(0, 12)) {
				for (const target of theirs.slice(0, 40)) {
					if (from.layer !== target.layer) continue;
					const d = gap(from, target);
					if (d < bd) {
						bd = d;
						best = { from, target, attacker: state.id, defender: foe };
					}
				}
			}
			if (best) out.push(best);
		}
	}
	return out;
}

/** only trouble within a few days' ride is carried as news; the rest still happens, quietly */
const nearPlayer = (at: Settlement) => at.layer === S.world.settlements.find((s) => s.id === S.settlementId)?.layer && Math.hypot(at.x - (S.world.settlements.find((s) => s.id === S.settlementId)?.x ?? 0), at.y - (S.world.settlements.find((s) => s.id === S.settlementId)?.y ?? 0)) < 60;

function passDay(t: Times, day: number) {
	const rng = new RNG(hash(S.world.seed, 'war', day));
	for (const b of beginningOn(S.world.seed, places(), day)) {
		const at = town(b.id);
		if (!at || t.aid?.[b.id] === day || !nearPlayer(at)) continue;
		if (b.kind === 'famine') report(t, day, at, `The harvest failed around ${at.name}; bread is dear and the poor are hungry.`, `${at.name} is starving, and they say the dead lie in the streets.`);
		else report(t, day, at, `A sickness has come to ${at.name}.`, `${at.name} has been shut up and left to die of the plague.`);
	}
	for (const st of S.world.states) {
		if (!startsToday(S.world.seed, st.id, day)) continue;
		const at = S.world.settlements.find((s) => s.stateId === st.id && nearPlayer(s));
		if (!at) continue;
		const r = reign(S.world.seed, st.id, day, estate().backed, st.ruler);
		const text = r.way === 'coup' ? `${r.ruler} has seized ${st.name} by force.` : r.way === 'election' ? `${r.ruler} has won the vote and rules ${st.name}.` : `${r.ruler} succeeds to the throne of ${st.name}.`;
		report(t, day, at, text, r.way === 'coup' ? `${st.name} is in flames; the old ruler is dead.` : text);
	}
	for (const f of [...t.fronts]) {
		const at = town(f.target);
		if (!at) continue;
		f.progress += rng.int(-8, 14);
		if (f.progress >= 100) {
			t.fronts.splice(t.fronts.indexOf(f), 1);
			t.taken[at.id] = { by: f.attacker, day };
			const havens = S.world.settlements
				.filter((s) => s.id !== at.id && s.layer === at.layer && realmOfTown(s) === f.defender)
				.sort((a, b) => gap(a, at) - gap(b, at))
				.slice(0, 3);
			for (const h of havens) t.refugees[h.id] = day + 20;
			report(t, day, at, `${at.name} has fallen to ${realmName(f.attacker)}.`, `${at.name} has been burned to the ground by ${realmName(f.attacker)}.`);
		} else if (f.progress <= 0 && day - f.since >= 5) {
			t.fronts.splice(t.fronts.indexOf(f), 1);
			report(t, day, at, `The siege of ${at.name} is broken; ${realmName(f.attacker)} has drawn off.`, `${at.name} was relieved by a great army and not one besieger got away.`);
		} else f.progress = Math.max(0, f.progress);
	}
	if (t.fronts.length < MAX_FRONTS && rng.chance(0.35)) {
		const open = quarrels().filter((q) => !t.fronts.some((f) => f.target === q.target.id) && day - (t.taken[q.target.id]?.day ?? -99) > 25);
		if (open.length) {
			const q = rng.pick(open);
			t.fronts.push({ id: `w${day}_${q.target.id}`, attacker: q.attacker, defender: q.defender, target: q.target.id, progress: rng.int(15, 35), since: day });
			report(t, day, q.target, `${realmName(q.attacker)} has laid siege to ${q.target.name}.`, `${q.target.name} has already opened its gates to ${realmName(q.attacker)}.`);
		}
	}
}

/** brings the world up to today; returns news that happened close enough to be heard at once */
export function tickTimes(): string[] {
	const t = times();
	if (t.lastDay >= S.day) return [];
	const before = new Set(t.news);
	const from = Math.max(t.lastDay + 1, S.day - CATCH_UP);
	for (let day = from; day <= S.day; day++) passDay(t, day);
	t.lastDay = S.day;
	const here = town(S.settlementId);
	return here ? t.news.filter((n) => !before.has(n) && gap(n, here) <= PACE).map((n) => n.text) : [];
}

// ---------- word of mouth ----------
const arrived = (at: Settlement, n: { day: number; x: number; y: number }) => S.day >= n.day + Math.floor(gap(at, n) / PACE);

/** news that has reached a town, newest first; the further it came, the likelier it is wrong */
export function tidingsAt(at: Settlement): string[] {
	return times()
		.news.filter((n) => arrived(at, n) && S.day - n.day <= 30)
		.reverse()
		.map((n) => {
			const miles = gap(at, n);
			if (miles <= PACE * 2 || !n.garbled) return n.text;
			return hash(at.id, n.text) % 100 < Math.min(60, miles * 1.5) ? `or so the tale goes: ${n.garbled}` : n.text;
		});
}

export function recordDeed(settlementId: string, text: string, weight: number) {
	const at = town(settlementId);
	if (!at) return;
	const t = times();
	t.deeds.push({ day: S.day, x: at.x, y: at.y, text, weight });
	if (t.deeds.length > 40) t.deeds.shift();
}

/** what a town has heard about the player: the sum of it and the tale told most */
export function renownAt(at: Settlement): { score: number; known: Deed | null } {
	let score = 0;
	let known: Deed | null = null;
	for (const d of times().deeds) {
		// the further off it was done, the weightier it must be to be worth repeating
		if (!arrived(at, d) || gap(at, d) > 6 + Math.abs(d.weight) * 2) continue;
		score += d.weight;
		if (!known || Math.abs(d.weight) >= Math.abs(known.weight)) known = d;
	}
	return { score, known };
}

// ---------- markets ----------
/** how much dearer than usual things are here, and why */
export function marketAt(at: Settlement): { factor: number; why: string[] } {
	const t = times();
	let factor = 1;
	const why: string[] = [];
	const add = (amount: number, reason: string) => {
		factor += amount;
		why.push(reason);
	};
	if (siegeOf(at.id)) add(0.4, 'the siege');
	else if (t.fronts.some((f) => { const s = town(f.target); return !!s && gap(s, at) <= 5; })) add(0.12, 'fighting on the roads');
	if (shelters(at.id)) add(0.15, 'refugees to feed');
	if (hungry(at.id)) add(0.45, 'famine');
	if (sick(at.id)) add(0.12, 'sickness in the streets');
	const realm = realmOfTown(at);
	if (realm !== undefined && unrest(S.world.seed, realm, S.day)) add(0.1, 'unrest after a coup');
	if (t.taken[at.id] && S.day - t.taken[at.id].day <= 15 && (t.aid?.[at.id] ?? 0) < t.taken[at.id].day) add(0.18, 'a new master and new levies');
	if (S.worldSim.disasters.some((d) => d.settlementId === at.id && d.dayEnd >= S.day)) add(0.25, 'the disaster');
	const trade = S.livingWorld?.economy.priceIndex ?? 1;
	if (Math.abs(trade - 1) >= 0.08) add(trade - 1, trade > 1 ? 'raided supply trains' : 'plentiful convoys');
	return { factor: Math.max(0.75, Math.min(2.4, factor)), why };
}

// ---------- help for the stricken ----------
/** a town in trouble that money could ease: hunger, sickness, or walls lately thrown down */
export function troubleOf(at: Settlement): string | null {
	const aid = times().aid?.[at.id] ?? 0;
	const taken = times().taken[at.id];
	if (hungry(at.id) && aid < S.day) return 'hunger';
	if (sick(at.id) && aid < S.day) return 'sickness';
	if (taken && S.day - taken.day <= 60 && aid < taken.day) return 'ruin';
	return null;
}

export function giveAid(at: Settlement, cost: number): boolean {
	if (!troubleOf(at) || S.player.gold < cost) return false;
	S.player.gold -= cost;
	(times().aid ??= {})[at.id] = S.day;
	recordDeed(at.id, `paid to ease the suffering of ${at.name}`, 4);
	return true;
}
