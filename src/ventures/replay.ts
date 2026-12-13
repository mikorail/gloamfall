// Where a life starts, how it is scored, and what the dead leave on their stones.
import { RNG, hash } from '../rng';

export const BACKGROUNDS = {
	wanderer: { name: 'Wanderer', blurb: 'No past worth telling.', gold: 0, items: 0, bounty: 0 },
	prisoner: { name: 'Escaped prisoner', blurb: 'Nothing but rags, picks and a price on your head.', gold: -999, items: 3, bounty: 150 },
	merchant: { name: 'Ruined merchant', blurb: 'A purse that survived the creditors.', gold: 300, items: 0, bounty: 0 },
	shipwreck: { name: 'Shipwrecked', blurb: 'Washed up cold, with a soul stone in your fist.', gold: -999, items: 0, bounty: 0 },
} as const;
export type Background = keyof typeof BACKGROUNDS;

export const challengeScore = (days: number, kills: number, gold: number) => Math.max(0, kills * 25 + gold - days * 10);

export function keepScore(list: { seed: number; score: number; day: number }[], e: { seed: number; score: number; day: number }) {
	return [...list, e].sort((a, b) => b.score - a.score).slice(0, 10);
}

export const dailySeed = (worldSeed: number, day: number) => hash('challenge', worldSeed, day);

const EPITAPH = ['fell to fever', 'went out in the snow', 'was taken by wolves', 'would not pay the toll', 'died abed, much surprised', 'held the gate', 'sang too loudly of the wrong lord'];
/** stones in a graveyard, naming real places and what the chronicle says happened there */
export function epitaphs(seed: number, place: string, chronicle: string[], names: string[]): string[] {
	const rng = new RNG(seed);
	return names.map((n) => {
		const born = rng.int(900, 1180);
		const tail = chronicle.length && rng.next() < 0.4 ? `lived to see this: ${rng.pick(chronicle)}` : rng.pick(EPITAPH);
		return `${n} of ${place}, ${born}–${born + rng.int(7, 80)}. ${tail[0].toUpperCase()}${tail.slice(1)}`.replace(/\.?$/, '.');
	});
}
