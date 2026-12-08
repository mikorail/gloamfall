import { stepTaken } from './tutorial';
// Work that grows out of the world: town notices, favours asked in talk, hunts, cases and long errands.
import { FIRST, LAST } from './npc';
import { makeCompanion } from './people';
import { MONSTERS, POOLS } from './monsters';
import { RNG, hash } from './rng';
import { S } from './state';
import type { DungeonDef, Quest, Settlement, Suspect } from './types';

export type JobKind = 'delivery' | 'smuggle' | 'escort' | 'hunt' | 'case' | 'relic' | 'cull' | 'murder';

/** tracks to find before a hunted beast's lair is known */
export const TRACKS = 3;
/** clues needed before an accusation means anything */
export const CLUES = 2;

const town = (id: string) => S.world.settlements.find((s) => s.id === id);
const far = (a: { x?: number; y?: number }, b: { x?: number; y?: number }) => Math.hypot((a.x ?? 0) - (b.x ?? 0), (a.y ?? 0) - (b.y ?? 0));
/** surface places only: the others cannot be walked to */
const roadTowns = (from: Settlement) =>
	S.world.settlements
		.filter((s) => s.id !== from.id && !s.layer)
		.sort((a, b) => far(a, from) - far(b, from))
		.slice(0, 12);
const nearestDungeons = (x: number, y: number, n: number) => [...S.world.dungeons].filter((d) => d.x != null).sort((a, b) => far(a, { x, y }) - far(b, { x, y })).slice(0, n);

const base = (id: string, from: Settlement, kind: Quest['kind']) => ({ id, kind, origin: from.id, have: 0, done: false });

function errand(id: string, from: Settlement, rng: RNG, kind: 'delivery' | 'smuggle'): Quest | null {
	const pool = roadTowns(from);
	if (!pool.length) return null;
	const stops: string[] = [];
	const wanted = kind === 'delivery' ? rng.int(1, 3) : 1;
	while (stops.length < wanted && pool.length) stops.push(pool.splice(rng.int(0, pool.length - 1), 1)[0].id);
	let reach = 0;
	let at = from;
	for (const s of stops) {
		reach += far(at, town(s)!);
		at = town(s)!;
	}
	const names = stops.map((s) => town(s)!.name);
	const illicit = kind === 'smuggle';
	return {
		...base(id, from, 'chain'),
		stops,
		contraband: illicit,
		need: stops.length,
		title: illicit ? `A quiet parcel for ${names[0]}` : stops.length > 1 ? `Rounds: ${names.join(', ')}` : `Parcel for ${names[0]}`,
		desc: illicit
			? `Carry a sealed crate to ${names[0]}. Do not let the gate watch look inside.`
			: `Deliver, in order, to ${names.join(', then ')}.`,
		rewardGold: Math.round((60 + reach * 9) * (illicit ? 2.2 : 1)),
		rewardXp: 30 + stops.length * 20,
		rewardRep: illicit ? 0 : 6,
	};
}

function escort(id: string, from: Settlement, rng: RNG): Quest | null {
	const to = roadTowns(from)[rng.int(0, 5)] ?? roadTowns(from)[0];
	if (!to) return null;
	const client = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
	return {
		...base(id, from, 'escort'),
		stops: [to.id],
		client,
		need: 1,
		title: `Escort ${client} to ${to.name}`,
		desc: `${client} will walk with you to ${to.name}. They must arrive alive.`,
		rewardGold: Math.round(110 + far(from, to) * 12),
		rewardXp: 70,
		rewardRep: 9,
	};
}

function hunt(id: string, from: Settlement, rng: RNG): Quest | null {
	const lairs = nearestDungeons(from.x, from.y, 40).filter((d) => d.bossName && !S.done.includes(`hunted:${d.id}`) && !S.quests.some((q) => q.kind === 'hunt' && q.dungeon === d.id));
	if (!lairs.length) return null;
	const lair = lairs[rng.int(0, Math.min(5, lairs.length - 1))];
	return {
		...base(id, from, 'hunt'),
		dungeon: lair.id,
		need: TRACKS + 1,
		title: `The hunt for ${lair.bossName}`,
		desc: `Find ${TRACKS} signs of ${lair.bossName} in the country around ${lair.name}, then kill it in its lair.`,
		rewardGold: 220 + lair.diff * 90,
		rewardXp: 140 + lair.diff * 45,
		rewardRep: 14,
	};
}

/** something the chronicle says happened nearby, and the thing that went missing in it */
function lostRelic(id: string, from: Settlement, rng: RNG): Quest | null {
	const w = S.world.w;
	const events = (S.world.chronicle ?? []).filter((e) => e.p >= 0 && e.text.length < 170 && far({ x: e.p % w, y: Math.floor(e.p / w) }, from) <= 9 && !/annalists/.test(e.text));
	if (!events.length) return null;
	const e = rng.pick(events);
	const where = rng.pick(nearestDungeons(e.p % w, Math.floor(e.p / w), 3));
	if (!where) return null;
	const thing = rng.pick(['seal', 'standard', 'ledger', 'reliquary', 'signet', 'chart', 'cup']);
	const relic = `lost ${thing} of year ${e.y} (${from.name})`;
	return {
		...base(id, from, 'retrieve'),
		dungeon: where.id,
		need: 1,
		title: `Recover the ${relic}`,
		desc: `In year ${e.y}: ${e.text} A ${thing} went missing in it, and was last traced to ${where.name}.`,
		rewardGold: 130 + where.diff * 85,
		rewardXp: 60 + where.diff * 40,
		rewardRep: 12,
	};
}

function cull(id: string, from: Settlement, rng: RNG): Quest | null {
	const d = rng.pick(nearestDungeons(from.x, from.y, 6)) as DungeonDef | undefined;
	if (!d) return null;
	// the same level rule the dungeon spawns by, up to its deepest floor
	const living = POOLS[d.theme].filter((m) => MONSTERS[m].minL <= (d.diff - 1) * 2 + d.floors - 1);
	const target = d.bossType === 'bandit' ? 'bandit' : rng.pick(living.length ? living : POOLS[d.theme]);
	const need = rng.int(3, 5);
	return {
		...base(id, from, 'slay'),
		dungeon: d.id,
		target,
		need,
		title: `Clear out the ${MONSTERS[target].name}s`,
		desc: `Slay ${need} ${MONSTERS[target].name}s in ${d.name}.`,
		rewardGold: need * (16 + d.diff * 9),
		rewardXp: need * 7 * d.diff,
		rewardRep: 8,
	};
}

const shuffled = <T>(list: T[], rng: RNG): T[] => {
	const out = [...list];
	for (let i = out.length - 1; i > 0; i--) {
		const j = rng.int(0, i);
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
};

// ---------- investigations ----------
const MARKS = ['a green scarf', 'mud to the knees', 'a bandaged hand', 'a smell of lamp oil', 'a brass ring', 'a limp'];
const HAUNTS = ['the tavern', 'the market', 'the temple steps', 'the gate', 'the smithy yard', 'the library'];
const CRIMES = ['the strongbox taken from the toll house', 'the poisoned well-bucket', 'the fire in the grain loft', 'the forged deed', 'the idol missing from the shrine'];

function investigation(id: string, from: Settlement, rng: RNG): Quest {
	const draw = <T>(list: T[], n: number) => {
		const pool = [...list];
		return Array.from({ length: n }, () => pool.splice(rng.int(0, pool.length - 1), 1)[0]);
	};
	const names = draw(FIRST, 3);
	const [markA, markB] = draw(MARKS, 2);
	const [hauntA, hauntB] = draw(HAUNTS, 2);
	// the culprit shares one trait with each innocent, so it takes both clues to settle it
	const suspects: Suspect[] = shuffled(
		[
			{ name: `${names[0]} ${rng.pick(LAST)}`, mark: markA, haunt: hauntA, guilty: true },
			{ name: `${names[1]} ${rng.pick(LAST)}`, mark: markA, haunt: hauntB, guilty: false },
			{ name: `${names[2]} ${rng.pick(LAST)}`, mark: markB, haunt: hauntA, guilty: false },
		],
		rng,
	);
	const crime = rng.pick(CRIMES);
	return {
		...base(id, from, 'case'),
		suspects,
		crime,
		need: CLUES + 1,
		title: `The case of ${crime}`,
		desc: `Someone answers for ${crime}. Ask people here what they saw, then name the culprit at the notice board.`,
		rewardGold: 190,
		rewardXp: 130,
		rewardRep: 16,
	};
}

/** two of three were where they say, and someone saw them there; the third was not */
function murder(id: string, from: Settlement, rng: RNG): Quest {
	const places = [...HAUNTS];
	const names = [...FIRST];
	const marks = [...MARKS];
	const draw = (list: string[]) => list.splice(rng.int(0, list.length - 1), 1)[0];
	const suspects: Suspect[] = shuffled(
		[true, false, false].map((guilty) => ({ name: `${draw(names)} ${rng.pick(LAST)}`, mark: draw(marks), haunt: draw(places), alibi: draw(places), guilty })),
		rng,
	);
	const dead = `${draw(names)} ${rng.pick(LAST)}`;
	return {
		...base(id, from, 'case'),
		murder: true,
		suspects,
		crime: `the killing of ${dead}`,
		need: CLUES + 1,
		title: `The death of ${dead}`,
		desc: `${dead} was killed after dark. Three people had cause, and each says they were elsewhere. Ask around town who was seen, then name the killer at the notice board.`,
		rewardGold: 260,
		rewardXp: 180,
		rewardRep: 18,
	};
}

export function makeJob(kind: JobKind, id: string, from: Settlement, seed: number): Quest | null {
	const rng = new RNG(seed);
	if (kind === 'delivery' || kind === 'smuggle') return errand(id, from, rng, kind);
	if (kind === 'escort') return escort(id, from, rng);
	if (kind === 'hunt') return hunt(id, from, rng);
	if (kind === 'relic') return lostRelic(id, from, rng);
	if (kind === 'cull') return cull(id, from, rng);
	if (kind === 'murder') return murder(id, from, rng);
	return investigation(id, from, rng);
}

const taken = (id: string) => S.done.includes(id) || S.quests.some((q) => q.id === id);

/** the notices pinned up in a town today */
export function notices(from: Settlement, day: number): Quest[] {
	const rng = new RNG(hash('notices', from.id, day));
	const kinds = shuffled<JobKind>(['delivery', 'smuggle', 'escort', 'hunt', 'case', 'relic', 'cull', 'murder'], rng).slice(0, 5);
	return kinds.flatMap((k, i) => {
		const q = makeJob(k, `n${day}_${from.id}_${i}`, from, hash('notice', from.id, day, i));
		return q && !taken(q.id) ? [q] : [];
	});
}

const BY_ROLE: Record<string, JobKind[]> = {
	smith: ['cull', 'delivery'],
	alch: ['cull', 'delivery'],
	inn: ['delivery', 'escort'],
	guard: ['cull', 'case'],
	temple: ['relic', 'case'],
	bookseller: ['relic'],
	notable: ['case', 'relic', 'escort'],
	ruler: ['hunt', 'case'],
	farmer: ['hunt', 'cull'],
	thieves: ['smuggle'],
	patron: ['escort', 'smuggle'],
	villager: ['delivery', 'cull', 'case', 'hunt'],
};

/** the one favour this person might ask today; about half have nothing */
export function favour(npc: { id: string; role: string }, from: Settlement, day: number): Quest | null {
	const roll = hash('favour', npc.id, day);
	if (roll % 2) return null;
	const kinds = BY_ROLE[npc.role] ?? BY_ROLE.villager;
	const q = makeJob(kinds[(roll >>> 3) % kinds.length], `f${day}_${npc.id}`, from, roll);
	return q && !taken(q.id) ? q : null;
}

export function acceptJob(q: Quest) {
	stepTaken('job');
	S.quests.push(q);
	if (q.kind === 'escort' && q.client) {
		const c = makeCompanion(q.client, 'Under your escort', 'Paying to reach the next town alive.', 'villager', 1);
		c.id = `escort:${q.id}`;
		S.companions.push(c);
	}
}

/** what happens to errands on reaching a town; returns the news to tell the player */
export function arriveWithJobs(settlementId: string, roll = Math.random): { text: string; good: boolean }[] {
	const news: { text: string; good: boolean }[] = [];
	for (const q of [...S.quests]) {
		if (q.done || q.stops?.[0] !== settlementId) continue;
		if (q.kind === 'chain') {
			const sharp = S.player.skills?.streetwise ?? 10;
			if (q.contraband && roll() < Math.max(0.08, 0.4 - sharp * 0.005)) {
				const fine = Math.min(S.player.gold, 60);
				S.player.gold -= fine;
				S.society.bounty += 40;
				S.lastCrime = 'smuggling';
				S.quests.splice(S.quests.indexOf(q), 1);
				news.push({ text: `The gate watch opens your crate. Fined ${fine}g, and a bounty is posted.`, good: false });
				continue;
			}
			q.stops.shift();
			q.have++;
			q.done = q.stops.length === 0;
			news.push({ text: q.done ? `${q.title}: delivered. Collect your pay.` : `${q.title}: ${q.have}/${q.need} delivered.`, good: true });
		} else if (q.kind === 'escort') {
			const at = S.companions.findIndex((c) => c.id === `escort:${q.id}`);
			if (at < 0 || S.companions[at].hp <= 0) {
				S.quests.splice(S.quests.indexOf(q), 1);
				news.push({ text: `${q.client} did not make it. The job is lost.`, good: false });
			} else {
				q.have = 1;
				q.done = true;
				news.push({ text: `${q.client} is safely here. Collect your pay.`, good: true });
			}
			if (at >= 0) S.companions.splice(at, 1);
		}
	}
	return news;
}

/** hunts whose trail can be picked up around this spot on the province grid */
export function huntsNear(cellX: number, cellY: number): Quest[] {
	return S.quests.filter((q) => {
		if (q.kind !== 'hunt' || q.done || q.have >= TRACKS) return false;
		const lair = S.world.dungeons.find((d) => d.id === q.dungeon);
		return !!lair && far(lair, { x: cellX, y: cellY }) <= 4;
	});
}

/** a boss has died in `dungeon`; returns the hunts that ends */
export function bossSlain(dungeon: string): Quest[] {
	return S.quests.filter((q) => {
		if (q.kind !== 'hunt' || q.done || q.dungeon !== dungeon) return false;
		q.have = q.need;
		S.done.push(`hunted:${dungeon}`);
		return (q.done = true);
	});
}

const clueLine = (q: Quest, k: number) => {
	if (q.murder) {
		const seen = q.suspects!.filter((s) => !s.guilty)[k];
		return `${seen.name} was at ${seen.alibi} when it happened. I saw them there myself.`;
	}
	const guilty = q.suspects!.find((s) => s.guilty)!;
	return k === 0 ? `Whoever it was had ${guilty.mark}. I saw that much.` : `I saw someone hurry off toward ${guilty.haunt}, where they spend their days.`;
};

/** open cases of this town that this witness can still add to */
export function openCases(settlementId: string, witness: string): Quest[] {
	return S.quests.filter((q) => q.kind === 'case' && !q.done && q.origin === settlementId && q.have < CLUES && !q.witnesses?.includes(witness));
}

export function takeClue(q: Quest, witness: string): string {
	const line = clueLine(q, q.have);
	(q.witnesses ??= []).push(witness);
	(q.clues ??= []).push(line);
	q.have++;
	return line;
}

export function accuse(q: Quest, suspect: Suspect): boolean {
	if (suspect.guilty) {
		q.have = q.need;
		q.done = true;
		return true;
	}
	S.quests.splice(S.quests.indexOf(q), 1);
	S.done.push(q.id);
	return false;
}
