// What a town's wonder does for you, and what belonging to a league or holding a charter does for its prices.
import { localTown } from './culturelife';
import { hash } from './rng';
import { S } from './state';
import type { Settlement } from './types';

export type WonderBoon = 'trade' | 'learning' | 'might' | 'fortune' | 'faith';

/** the export describes a wonder's work in words; the first that fits wins */
export function boonOf(effect: string | undefined): WonderBoon {
	const e = (effect ?? '').toLowerCase();
	if (/trade|treasury|gold|maritime/.test(e)) return 'trade';
	if (/innovation|thinker|learning|knowledge/.test(e)) return 'learning';
	if (/martial|army|champion heroes|weapon/.test(e)) return 'might';
	if (/intrigue|treasure|secret/.test(e)) return 'fortune';
	return 'faith';
}

export const BOON_TEXT: Record<WonderBoon, string> = {
	trade: 'Shops here sell cheaper and pay better.',
	learning: 'Once a day: study it for experience.',
	might: 'Once a day: stand before it to hit harder for a while.',
	fortune: 'Once a day: search its foot for lost coin.',
	faith: 'Once a day: pray there to be healed and shielded.',
};

export const wonderOf = (s: Settlement | undefined) => s?.wonders?.[0];

const visitKey = () => `wonder:${S.settlementId}:${S.day}`;
export const wonderUsed = () => !!S.attended?.includes(visitKey());
export const useWonder = () => void (S.attended = [...(S.attended ?? []).slice(-60), visitKey()]);
export const wonderGold = (lvl: number) => 18 + (hash(S.world.seed, visitKey()) % 30) + lvl * 3;

/**
 * Multipliers on what you pay and what you are paid in this town. A trade wonder, a free charter and membership of
 * a trading league each count.
 */
export function townPerks(s: Settlement | undefined = localTown()): { buy: number; sell: number; why: string[] } {
	let buy = 1;
	let sell = 1;
	const why: string[] = [];
	const w = wonderOf(s);
	if (w && boonOf(w.effect) === 'trade') {
		buy *= 0.9;
		sell *= 1.1;
		why.push(w.name);
	}
	if (s?.league) {
		buy *= 0.95;
		sell *= 1.05;
		why.push(`member of ${s.league}`);
	}
	if (s?.charter) {
		sell *= 1.08;
		why.push('chartered free market');
	}
	const ending = s && S.tales?.[s.id];
	if (ending === 'right') {
		buy *= 0.9;
		why.push('they remember what you did for them');
	} else if (ending === 'coin') {
		buy *= 1.12;
		sell *= 0.9;
		why.push('they have not forgiven you');
	}
	return { buy, sell, why };
}

/** goods carried between two towns of one league pass without its tolls and fetch more */
export const leagueCargo = (from: Settlement | undefined | null, to: Settlement) => (from?.league && from.league === to.league && from.id !== to.id ? 1.15 : 1);
