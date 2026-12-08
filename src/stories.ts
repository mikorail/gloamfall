// Town stories: three jobs that follow one another, then a choice the town remembers.
import { acceptJob, makeJob, type JobKind } from './jobs';
import { hash } from './rng';
import { S } from './state';
import type { Quest, Settlement } from './types';
import { recordDeed } from './worldlife';
import { cultIn, grace } from './faith';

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
	{
		id: 'well',
		name: 'The Bitter Well',
		hook: 'Children are sick, and the well tastes of iron.',
		beats: [
			['cull', 'Something may be fouling the water from below. Clear out what lives near the spring.'],
			['delivery', 'A herbalist down the road may know the taint. Take them a flask.'],
			['case', 'It is no accident: someone has been at the well by night.'],
		],
		ask: 'A tanner has been tipping vats upstream. He has five children of his own.',
		choices: [
			{ way: 'right', label: 'Have the vats moved', detail: 'The water clears; the tanner pays what he can.', after: 'The vats go downhill of the town. The water runs sweet.', deed: 'cleared the town well' },
			{ way: 'coin', label: 'Take hush money', detail: 'The vats stay where they are.', after: 'You drink only ale on your way out.', deed: 'was paid to say nothing about the poisoned well' },
		],
	},
	{
		id: 'wake',
		name: 'The Restless Wake',
		hook: 'A burial has twice been dug up, and the family dare not sleep.',
		beats: [
			['murder', 'The family say the death itself was never looked into.'],
			['relic', 'Something was buried with the dead that someone wants badly.'],
			['cull', 'The diggers have friends in the dark. Put an end to them.'],
		],
		ask: 'The grave goods are in your hands. Where do they go?',
		choices: [
			{ way: 'right', label: 'Back into the earth', detail: 'The dead rest and the family thank you.', after: 'You fill in the grave yourself.', deed: 'laid a troubled grave to rest' },
			{ way: 'coin', label: 'Into your pack', detail: 'The dead have no use for silver.', after: 'The family do not ask. They know.', deed: 'robbed the grave they were hired to guard' },
		],
	},
	{
		id: 'blood',
		name: 'Blood at the Crossroads',
		hook: 'Two killings in a month, and the town is ready to hang a stranger.',
		beats: [
			['murder', 'Find who did the first, before the crowd picks someone.'],
			['murder', 'A second death, and the first answer does not cover it.'],
			['delivery', 'The sworn account must reach the magistrate down the road.'],
		],
		ask: 'The account names a family the town depends on. Do you stand by it?',
		choices: [
			{ way: 'right', label: 'Swear to it', detail: 'The stranger goes free.', after: 'The stranger weeps. Doors close on the family.', deed: 'saved an innocent stranger from the rope' },
			{ way: 'coin', label: 'Let the stranger hang', detail: 'The family are very grateful, in coin.', after: 'The crowd gets what it wanted.', deed: 'let an innocent hang for silver' },
		],
	},
];

// ---------- service to a realm ----------
const ERRANDS: Tale['beats'][] = [
	[['cull', 'The roads must be safe before anything else.'], ['delivery', 'Sealed orders, for hands that can be trusted.'], ['case', 'Someone is selling what was in those orders.']],
	[['relic', 'A token of the right to rule was lost. Bring it home.'], ['murder', 'A loyal officer is dead.'], ['delivery', 'Carry the truth of it to the garrisons.']],
	[['delivery', 'Word must go to the outlying towns before the enemy’s does.'], ['cull', 'Deserters have gone to ground and prey on the farms.'], ['relic', 'The old treaty may yet stop a war, if it can be found.']],
];

export const realmTaleId = (realm: number) => `realm:${realm}`;
export const realmOpen = (realm: number) => !S.done.includes(`tale:${realmTaleId(realm)}`);

/** three errands for whoever rules, worded from the world's own records */
export function realmTale(realm: number): Tale | undefined {
	const r = S.world.states.find((s) => s.id === realm);
	if (!r) return undefined;
	const foe = S.world.states.find((s) => r.wars.includes(s.id));
	return {
		id: realmTaleId(realm),
		name: `In the service of ${r.name}`,
		hook: `${r.ruler} of ${r.name} has need of someone with no ties.${foe ? ` ${foe.name} is at war with them.` : ''}`,
		beats: ERRANDS[hash(S.world.seed, 'errands', realm) % ERRANDS.length],
		ask: `You now know enough to hurt ${r.ruler}. What do you do with it?`,
		choices: [
			{ way: 'right', label: `Swear to ${r.name}`, detail: 'No tolls at their borders again.', after: `${r.ruler} names you a friend of the realm.`, deed: `was sworn a friend of ${r.name}` },
			{ way: 'coin', label: foe ? `Sell it to ${foe.name}` : 'Sell it to the highest bidder', detail: 'A great deal of money, and a closed door.', after: 'The money is counted out without a word.', deed: `sold the secrets of ${r.name}` },
		],
	};
}

export function startRealm(town: Settlement, realm: number): Quest | null {
	const tale = realmTale(realm);
	const q = tale && beatJob(town, tale, 0);
	if (!q) return null;
	S.done.push(`tale:${tale.id}`);
	acceptJob(q);
	return q;
}

// ---------- heresy ----------
export const cultTaleId = (townId: string) => `cult:${townId}`;
export const cultOpen = (town: Settlement) => !S.done.includes(`tale:${cultTaleId(town.id)}`);

/** two errands into a secret meeting, then whose side you are on */
export function cultTale(town: Settlement | undefined): Tale | undefined {
	const creed = town && cultIn(town);
	if (!town || !creed) return undefined;
	return {
		id: cultTaleId(town.id),
		name: creed.name,
		hook: `People in ${town.name} meet in secret. ${creed.claim}`,
		beats: [
			['case', 'Find out who calls the meetings.'],
			['relic', 'They are after an old thing that would prove their creed. Reach it first.'],
		],
		ask: 'You have the proof in your hands, and they have asked you to join them.',
		choices: [
			{ way: 'right', label: 'Give them up to the priests', detail: 'The faith will not forget it.', after: 'The meetings stop. The temple lamps burn high.', deed: `broke up the secret meetings of ${creed.name}` },
			{ way: 'coin', label: 'Join them', detail: 'Their silver and their secrets (+1 perk point), and your god’s anger.', after: 'They give you the sign by which they know each other.', deed: `was seen leaving a meeting of ${creed.name}` },
		],
	};
}

export function startCult(town: Settlement): Quest | null {
	const tale = cultTale(town);
	const q = tale && beatJob(town, tale, 0);
	if (!q) return null;
	S.done.push(`tale:${tale.id}`);
	acceptJob(q);
	return q;
}

/** each town has one story, the same on every visit */
export const taleOf = (town: Settlement): Tale => TALES[hash(S.world.seed, 'tale', town.id) % TALES.length];
export const taleOpen = (town: Settlement) => !S.done.includes(`tale:${town.id}`);
export const taleById = (id: string) =>
	id.startsWith('realm:') ? realmTale(Number(id.slice(6))) : id.startsWith('cult:') ? cultTale(S.world.settlements.find((s) => s.id === id.slice(5))) : TALES.find((t) => t.id === id);
export const isLastBeat = (q: Quest) => !!q.tale && q.tale.step === (taleById(q.tale.id)?.beats.length ?? 0) - 1;

/** the job for one beat; where the country offers nothing of that kind, another stands in */
export function beatJob(town: Settlement, tale: Tale, step: number): Quest | null {
	const [kind, line] = tale.beats[step];
	// a town's story and its realm's errands may both be under way there
	const tag = `${tale.id.startsWith('realm:') ? 'r' : tale.id.startsWith('cult:') ? 'c' : 't'}_${town.id}`;
	for (const k of [kind, 'cull', 'delivery', 'case'] as JobKind[]) {
		const q = makeJob(k, `${tag}_${step}`, town, hash(S.world.seed, 'beat', tale.id, town.id, step));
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
	const realm = q.tale?.id.startsWith('realm:') ? Number(q.tale.id.slice(6)) : null;
	const cult = !!q.tale?.id.startsWith('cult:');
	(S.tales ??= {})[realm === null && !cult ? town : q.tale!.id] = c.way;
	if (cult) {
		const faith = S.world.religions.find((r) => r.id === S.world.settlements.find((s) => s.id === town)?.religionId);
		grace(c.way === 'right' ? 25 : -25, faith);
		if (c.way === 'coin' && S.progression) S.progression.perkPoints++;
	}
	if (realm !== null && c.way === 'right') (S.passes ??= {})[realm] = S.day + 9999;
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
