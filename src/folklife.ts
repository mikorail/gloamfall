// The lives of people and of realms, worked out from a day and a seed so that nothing is stored:
// who held a post, who they wed, who rules, how they came to, and what a feast's contests pay.
import { hash } from './rng';

const NAMES = ['Aldric', 'Bryn', 'Cedra', 'Doran', 'Elsa', 'Fenwick', 'Gilda', 'Hob', 'Isolde', 'Jory', 'Kess', 'Lorn', 'Mira', 'Nell', 'Osric', 'Pell', 'Quin', 'Rowan', 'Sela', 'Tamsin', 'Ulric', 'Wynn'];
const HOUSES = ['Ashby', 'Brandt', 'Corvane', 'Dunmere', 'Elric', 'Faulk', 'Greaves', 'Harrow', 'Ives', 'Kestrel'];
const YEAR = 360;
const HEIR_AGE = 18;

export const given = (seed: string | number, ...k: (string | number)[]) => NAMES[hash(seed, ...k) % NAMES.length];

// ---------- people ----------
const spanOf = (key: string, gen: number) => 58 + (hash(key, 'span', gen) % 32);
const startAge = (key: string) => 20 + (hash(key, 'age') % 40);

/** the day generation `gen` of a post died, or Infinity before it has */
export function deathDay(key: string, gen: number): number {
	let birth = 1 - startAge(key) * YEAR;
	let die = 0;
	for (let g = 0; g <= gen; g++) {
		die = birth + spanOf(key, g) * YEAR + (hash(key, 'dd', g) % YEAR);
		birth = die - HEIR_AGE * YEAR;
	}
	return die;
}

export interface Holder {
	gen: number;
	age: number;
	name: string;
	/** the one before, if the post has passed */
	late?: string;
	/** days since the last holder died, when it was recent */
	since?: number;
}

/** who holds a post on a day: the same person until they die, then their heir */
export function holder(key: string, day: number): Holder {
	let gen = 0;
	while (deathDay(key, gen) <= day && gen < 40) gen++;
	const born = gen === 0 ? 1 - startAge(key) * YEAR : deathDay(key, gen - 1) - HEIR_AGE * YEAR;
	const h: Holder = { gen, age: Math.floor((day - born) / YEAR), name: given(key, 'n', gen) };
	if (gen) {
		h.late = given(key, 'n', gen - 1);
		const since = day - deathDay(key, gen - 1);
		if (since <= 40) h.since = since;
	}
	return h;
}

/** a spouse, for most grown people; a widow or widower for some */
export function spouse(key: string, day: number): { name: string; widowed: boolean } | null {
	const h = holder(key, day);
	if (h.age < 22 || hash(key, 'wed', h.gen) % 5 === 0) return null;
	return { name: given(key, 'sp', h.gen), widowed: hash(key, 'wid', h.gen) % 6 === 0 };
}

/** what a post-holder might say about their own life */
export function lifeLine(key: string, day: number): string {
	const h = holder(key, day);
	const sp = spouse(key, day);
	const parts = [`I am ${h.age}.`];
	if (h.late) parts.push(h.since !== undefined ? `My parent ${h.late} died not long ago, and the work is mine now.` : `I took this over from my late parent ${h.late}.`);
	if (sp) parts.push(sp.widowed ? `${sp.name}, my spouse, is gone.` : `${sp.name} is my spouse.`);
	return parts.join(' ');
}

/** a post whose holder died in the last month: for the notice board */
export const recentPassing = (key: string, day: number): { late: string; heir: string; ago: number } | null => {
	const h = holder(key, day);
	return h.since !== undefined && h.late ? { late: h.late, heir: h.name, ago: h.since } : null;
};

// ---------- rulers ----------
export const TERM_DAYS = 4 * YEAR;
export type Way = 'reign' | 'election' | 'coup' | 'succession';

export interface Reign {
	term: number;
	ruler: string;
	way: Way;
	startDay: number;
}

const termOf = (day: number) => Math.floor((day - 1) / TERM_DAYS);
const wayOf = (seed: number, realm: number, term: number): Way => (term === 0 ? 'reign' : (['election', 'coup', 'succession', 'succession'] as const)[hash(seed, realm, 'way', term) % 4]);

/** the two who stand when a term is decided by vote */
export const candidates = (seed: number, realm: number, term: number): [string, string] => [`${given(seed, realm, 'a', term)} ${HOUSES[hash(seed, realm, 'ha', term) % HOUSES.length]}`, `${given(seed, realm, 'b', term)} ${HOUSES[hash(seed, realm, 'hb', term) % HOUSES.length]}`];

/** who won: the vote, tipped to the backed side when enough was paid */
export const winner = (seed: number, realm: number, term: number, backed?: 0 | 1): 0 | 1 => {
	const natural = (hash(seed, realm, 'win', term) % 2) as 0 | 1;
	return backed !== undefined && hash(seed, realm, 'tip', term) % 3 !== 0 ? backed : natural;
};

export function reign(seed: number, realm: number, day: number, backed?: Record<string, 0 | 1>, sitting?: string): Reign {
	const term = termOf(day);
	const way = wayOf(seed, realm, term);
	const cand = candidates(seed, realm, term);
	const ruler = way === 'reign' ? (sitting ?? 'the Sovereign') : way === 'election' ? cand[winner(seed, realm, term, backed?.[`${realm}:${term}`])] : `${given(seed, realm, 'r', term)} ${HOUSES[hash(seed, realm, 'hr', term) % HOUSES.length]}`;
	return { term, ruler, way, startDay: term * TERM_DAYS + 1 };
}

/** days left in this term */
export const termEnds = (day: number) => (termOf(day) + 1) * TERM_DAYS + 1 - day;
/** whether the coming term is an election, so a side can be backed */
export const electionAhead = (seed: number, realm: number, day: number) => wayOf(seed, realm, termOf(day) + 1) === 'election' && termEnds(day) <= 120;
/** a coup leaves the streets restless for a month */
export const unrest = (seed: number, realm: number, day: number) => {
	const t = termOf(day);
	return wayOf(seed, realm, t) === 'coup' && day - (t * TERM_DAYS + 1) < 30;
};
export const startsToday = (seed: number, realm: number, day: number) => day > 1 && (day - 1) % TERM_DAYS === 0 && wayOf(seed, realm, termOf(day)) !== 'reign';

export const BACK_COST = 300;

// ---------- the army ----------
export const RANKS = [
	{ name: 'Recruit', days: 0, pay: 3 },
	{ name: 'Soldier', days: 30, pay: 5 },
	{ name: 'Sergeant', days: 120, pay: 9 },
	{ name: 'Captain', days: 360, pay: 16 },
] as const;
export const rankIn = (since: number, day: number) => [...RANKS].reverse().find((r) => day - since >= r.days) ?? RANKS[0];
export const rankIndex = (since: number, day: number) => RANKS.indexOf(rankIn(since, day));

/** a stand on the walls: the better the rank and body, the likelier it holds */
export const standChance = (rank: number, strength: number) => Math.min(0.9, 0.4 + rank * 0.1 + strength * 0.015);

// ---------- feasts ----------
export const CONTESTS = {
	wrestling: { name: 'Wrestling', attr: 'str', fee: 20 },
	archery: { name: 'Archery', attr: 'agi', fee: 20 },
	riddles: { name: 'Riddles', attr: 'int', fee: 20 },
} as const;
export type Contest = keyof typeof CONTESTS;

/** score against a field whose strength depends on the town and the day */
export function contest(kind: Contest, attr: number, bonus: number, roll: number, townId: string, day: number): { won: boolean; mine: number; best: number } {
	const best = 10 + (hash(townId, day, kind) % 8) + roll * 9;
	const mine = attr + bonus + roll * 10;
	return { won: mine >= best, mine: Math.round(mine), best: Math.round(best) };
}
export const PRIZE = 70;

// ---------- courtship ----------
export const COURT_COST = 150;
/** why a suit fails, or null when it is accepted; `warmth` is how well the town thinks of you */
export function canCourt(warmth: number, gold: number, roll: number): string | null {
	if (gold < COURT_COST) return `A suit takes ${COURT_COST}g in gifts.`;
	if (warmth < 2) return 'They do not know you well enough, or not well of you.';
	if (roll % 4 === 0) return 'They thank you kindly, and decline.';
	return null;
}
