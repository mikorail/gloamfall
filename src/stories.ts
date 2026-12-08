// Town stories: three jobs that follow one another, then a choice the town remembers.
import { acceptJob, makeJob, type JobKind } from './jobs';
import { hash } from './rng';
import { S } from './state';
import type { Quest, Settlement } from './types';
import { recordDeed } from './worldlife';

export interface Choice {
	/** whether the town is the better for it */
	way: 'right' | 'coin';
	label: string;
	detail: string;
	/** said when it is done */
	after: string;
	deed: string;
}

export interface Tale {
	id: string;
	name: string;
	hook: string;
	beats: [JobKind, string][];
	ask: string;
	choices: [Choice, Choice];
}

export const TALES: Tale[] = [
	{
		id: 'granary',
		name: 'The Empty Granary',
		hook: 'The town store is half what the books say, and winter is coming.',
		beats: [
			['cull', 'The steward blames vermin and worse. Clear them out and see if the losses stop.'],
			['case', 'The losses went on. Someone here is carting grain away at night.'],
			['delivery', 'The culprit kept a ledger with a stranger’s seal. Have it witnessed along the road.'],
		],
		ask: 'The witnessed ledger names the steward. What becomes of it?',
		choices: [
			{ way: 'right', label: 'Read it in the square', detail: 'The store is refilled and the town remembers you kindly.', after: 'The steward is led away. Bread is cheap again.', deed: 'named the thief of the town granary' },
			{ way: 'coin', label: 'Sell it to the steward', detail: 'A fat purse, and a town that goes hungry.', after: 'The ledger burns. Your purse is heavy.', deed: 'was seen leaving the steward’s house with a purse the week the bread ran out' },
		],
	},
	{
		id: 'bell',
		name: 'The Silent Bell',
		hook: 'The warning bell has not rung since its clapper vanished.',
		beats: [
			['relic', 'The old accounts point to where such things were carried off.'],
			['delivery', 'It needs a founder’s hand to mend it. Take word where it can be done.'],
			['case', 'On the night it came home, someone tried to take it again.'],
		],
		ask: 'The thief took it to pay a debt to raiders. What do you do?',
		choices: [
			{ way: 'right', label: 'Bring them to the court', detail: 'The bell rings and the law is kept.', after: 'The bell rings at dusk for the first time in years.', deed: 'gave the town its warning bell again' },
			{ way: 'coin', label: 'Take their silver', detail: 'Let them go; the bell stays yours to sell.', after: 'The tower stays silent.', deed: 'is said to have carried off the town bell' },
		],
	},
	{
		id: 'road',
		name: 'The Widow’s Road',
		hook: 'A carter never came home, and the road he took is not safe.',
		beats: [
			['delivery', 'Ask after him down the road he took.'],
			['cull', 'He was taken near a lair. Make the way safe enough to search.'],
			['relic', 'His family’s one heirloom was with him. Find it.'],
		],
		ask: 'You hold the heirloom. His widow is waiting.',
		choices: [
			{ way: 'right', label: 'Give it back', detail: 'No pay but the town’s good word.', after: 'She holds it a long time before she can speak.', deed: 'brought a carter’s heirloom home to his widow' },
			{ way: 'coin', label: 'Sell it', detail: 'It fetches a good price.', after: 'A dealer pays well and asks nothing.', deed: 'sold a dead carter’s heirloom from under his widow' },
		],
	},
];

/** each town has one story, the same on every visit */
export const taleOf = (town: Settlement): Tale => TALES[hash(S.world.seed, 'tale', town.id) % TALES.length];
export const taleOpen = (town: Settlement) => !S.done.includes(`tale:${town.id}`);
export const taleById = (id: string) => TALES.find((t) => t.id === id);
export const isLastBeat = (q: Quest) => !!q.tale && q.tale.step === (taleById(q.tale.id)?.beats.length ?? 0) - 1;

/** the job for one beat; where the country offers nothing of that kind, another stands in */
export function beatJob(town: Settlement, tale: Tale, step: number): Quest | null {
	const [kind, line] = tale.beats[step];
	for (const k of [kind, 'cull', 'delivery', 'case'] as JobKind[]) {
		const q = makeJob(k, `t_${town.id}_${step}`, town, hash(S.world.seed, 'beat', town.id, step));
		if (!q) continue;
		// the title is left alone: relic chests are matched by it
		q.desc = `${tale.name}, part ${step + 1} of ${tale.beats.length}. ${line} ${q.desc}`;
		q.tale = { id: tale.id, step };
		return q;
	}
	return null;
}

export function startTale(town: Settlement): Quest | null {
	const q = beatJob(town, taleOf(town), 0);
	if (!q) return null;
	S.done.push(`tale:${town.id}`);
	acceptJob(q);
	return q;
}

/** after a beat is paid, the next one is taken up; returns it */
export function nextBeat(paid: Quest): Quest | null {
	const tale = paid.tale && taleById(paid.tale.id);
	const town = S.world.settlements.find((s) => s.id === paid.origin);
	if (!tale || !town || paid.tale!.step + 1 >= tale.beats.length) return null;
	const q = beatJob(town, tale, paid.tale!.step + 1);
	if (q) acceptJob(q);
	return q;
}

/** settles how a story ends: pay and standing change on the quest, and the town keeps the memory */
export function choose(q: Quest, c: Choice) {
	const town = q.origin!;
	(S.tales ??= {})[town] = c.way;
	if (c.way === 'right') {
		q.rewardRep = (q.rewardRep ?? 4) + 20;
		recordDeed(town, c.deed, 8);
	} else {
		q.rewardGold = q.rewardGold * 3 + 200;
		q.rewardRep = -15;
		// keeps the payout from also counting as good work
		q.contraband = true;
		recordDeed(town, c.deed, -7);
	}
}
