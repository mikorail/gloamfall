// Standing with a faith: what its people call sin, what pleases it, and what that earns or costs.
import { localFaith, localTown } from './culturelife';
import { hash } from './rng';
import { S } from './state';
import type { Quest, ReligionDef, Settlement } from './types';

/** things the player can do that a faith may hold against them */
export type SinAct = 'theft' | 'felling' | 'drink' | 'holyWork' | 'falseWitness' | 'violence';

const MARKS: Record<SinAct, RegExp> = {
	theft: /steal|stole|theft|thief|rob|cheat|short measure|usury|hoard/i,
	felling: /\bwood|\btree|\baxe|branch|mistletoe|sapling|\bfell/i,
	drink: /drunk|drink|wine|excess|glutton|intoxic/i,
	holyWork: /holy day|work|labou?r|sabbath|rest day/i,
	falseWitness: /\blie\b|lying|false|slander|oath|perjur|deceiv/i,
	violence: /\bkill|blood|violence|strike|blade|weapon|murder|slay/i,
};
/** what any faith without its own list holds */
const COMMON_SINS = ['taking what is another’s', 'bearing false witness', 'shedding blood without cause'];
const COMMON_OBSERVANCES = ['Give to those with less.', 'Keep the holy days.', 'Visit the shrines of the saints.'];

export const sinsOf = (f: ReligionDef) => (f.sins?.length ? f.sins : COMMON_SINS);
export const observancesOf = (f: ReligionDef) => (f.observances?.length ? f.observances : COMMON_OBSERVANCES);

/** which of the faith's sins this act is, if any; theft is wrong everywhere */
export function sinNamed(f: ReligionDef, act: SinAct): string | null {
	return sinsOf(f).find((s) => MARKS[act].test(s)) ?? (act === 'theft' ? 'taking what is another’s' : null);
}

const key = (f: ReligionDef) => String(f.id);
export const favourOf = (f: ReligionDef | undefined = localFaith()) => (f ? (S.favour?.[key(f)] ?? 0) : 0);

export function grace(amount: number, f: ReligionDef | undefined = localFaith()): number {
	if (!f) return 0;
	const next = Math.max(-100, Math.min(100, favourOf(f) + amount));
	(S.favour ??= {})[key(f)] = next;
	return next;
}

/** records an act against the local faith; returns what to say, or null if they do not mind */
export function sin(act: SinAct): string | null {
	const f = localFaith();
	const named = f && sinNamed(f, act);
	if (!f || !named) return null;
	grace(-8, f);
	return `That is a sin to ${f.name}: ${named}. (favour of ${f.deity} −8)`;
}

export const MIRACLE_AT = 50;
export const CURSE_AT = -30;
export const favourWord = (n: number) => (n >= MIRACLE_AT ? 'Beloved' : n >= 20 ? 'Favoured' : n > -10 ? 'Unremarked' : n > CURSE_AT ? 'Frowned upon' : 'Accursed');

/** a god who has turned against you weighs down your arm while you stand among their people */
export const curseMelee = () => (favourOf() <= CURSE_AT ? 0.85 : 1);

/** once in thirty days the beloved are not robbed by death; returns the faith that stepped in */
export function deathSpared(): string | null {
	const f = localFaith();
	if (!f || favourOf(f) < MIRACLE_AT || (S.sparedDay !== undefined && S.day - S.sparedDay < 30)) return null;
	S.sparedDay = S.day;
	return f.deity;
}

// ---------- pilgrimage ----------
/** three shrines of the same faith, to be walked to in turn */
export function pilgrimage(from: Settlement, f: ReligionDef): Quest | null {
	const dist = (s: Settlement) => Math.hypot(s.x - from.x, s.y - from.y);
	const near = S.world.settlements.filter((s) => s.id !== from.id && !s.layer).sort((a, b) => Number(b.religionId === f.id) - Number(a.religionId === f.id) || dist(a) - dist(b));
	const stops = near.slice(0, 3).sort((a, b) => dist(a) - dist(b));
	if (!stops.length) return null;
	const saint = f.saints?.[hash(f.id, from.id) % f.saints.length];
	return {
		id: `pilgrim_${from.id}_${S.day}`,
		kind: 'chain',
		pilgrim: key(f),
		origin: from.id,
		stops: stops.map((s) => s.id),
		title: saint ? `The road of ${saint.name}` : `Pilgrimage for ${f.deity}`,
		desc: `Walk to ${stops.map((s) => s.name).join(', then ')}, and come back to ${from.name}.${saint ? ` ${saint.legend}` : ''}`,
		need: stops.length,
		have: 0,
		done: false,
		rewardGold: 0,
		rewardXp: 90 + stops.length * 30,
		rewardRep: 8,
	};
}

/** called when a pilgrimage is brought home */
export function pilgrimDone(q: Quest) {
	if (!q.pilgrim) return;
	(S.favour ??= {})[q.pilgrim] = Math.min(100, (S.favour?.[q.pilgrim] ?? 0) + 30);
}

// ---------- heresy ----------
const HERESY = ['The Quiet Rite', 'The Second Voice', 'The Unlit Lamp'];
/** about one town in three has people meeting where the priests cannot see */
export function cultIn(town: Settlement | undefined = localTown()): { name: string; claim: string } | null {
	const f = S.world.religions.find((r) => r.id === town?.religionId);
	if (!town || !f || hash(S.world.seed, 'cult', town.id) % 3 !== 0) return null;
	const roll = hash(S.world.seed, 'creed', town.id);
	return f.heresies?.length ? f.heresies[roll % f.heresies.length] : { name: HERESY[roll % HERESY.length], claim: `Holds that ${f.deity} has long since stopped listening.` };
}
