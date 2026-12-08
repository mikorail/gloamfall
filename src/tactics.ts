// How foes fight with their heads: breaking off, circling and calling friends.
import { hash } from './rng';

/** creatures without fear */
const FEARLESS = /skeleton|lich|wraith|golem|construct|mimic|gargoyle|slime|drone|spider_clock|clockwork/;
/** creatures that shout for help */
const CALLERS = /bandit|orc|goblin|cultist|pirate|guard|raider|imp/;

export const callsHelp = (type: string) => CALLERS.test(type);

/** whether this one turns and runs, now that it is badly hurt: about one in three, decided once and for all */
export const flees = (type: string, key: string, hp: number, maxHp: number, boss: boolean) => !boss && !FEARLESS.test(type) && hp > 0 && hp < maxHp * 0.25 && hash(key, 'nerve') % 3 === 0;

/** the heading to close on the player; while others already press in front, latecomers swing wide to a side */
export function approachAngle(toPlayer: number, distance: number, rank: number): number {
	if (rank === 0 || distance < 1.7 || distance > 9) return toPlayer;
	const side = rank % 2 ? 1 : -1;
	return toPlayer + side * 0.9 * Math.min(1, (distance - 1.7) / 2);
}
