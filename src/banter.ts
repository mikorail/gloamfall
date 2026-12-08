// Companions who notice where they are, differ about it, and have business of their own.
import { cultureOf, localCalendar } from './culture';
import { holyDayToday, localFaith } from './culturelife';
import { makeJob } from './jobs';
import type { Companion } from './people';
import { hash } from './rng';
import { S } from './state';
import type { Quest } from './types';
import { realmOfTown, shelters, siegeOf } from './worldlife';

/** loyalty at which a companion will share what troubles them */
export const TRUSTED = 70;

const say = (c: Companion, line: string) => `${c.name}: “${line}”`;
const pick = <T>(list: T[], ...keys: (string | number)[]) => list[hash(...keys) % list.length];
/** escorted clients and the like are not companions in this sense */
export const comrades = () => S.companions.filter((c) => !c.id.startsWith('escort:'));

/** what one of the party makes of the town just reached */
export function remarkOnTown(): string | null {
	const party = comrades();
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	if (!party.length || !town) return null;
	const c = pick(party, S.day, town.id);
	const culture = cultureOf(S.world, town);
	const lines: string[] = [];
	if (siegeOf(town.id)) lines.push('An army outside and us inside. I have had better days.', 'If the wall goes, we leave by the back way. Agreed?');
	if (shelters(town.id)) lines.push('Look at them, sleeping in doorways. Someone burned their homes.');
	const holy = holyDayToday();
	if (holy) lines.push(`It is ${holy.name} here. Mind your manners at the ${localFaith()?.name ?? 'shrine'}.`);
	if (town.lawless) lines.push('Keep a hand on your purse. This place belongs to nobody honest.');
	if (town.layer) lines.push(town.layer === 'sky' ? 'Do not look down. I looked down.' : 'No sky. I keep looking for it.');
	const season = localCalendar(S.world, town, S.day).season;
	lines.push(
		`${culture.name} country. They set great store by ${culture.values}.`,
		season === 'Winter' ? 'Find us a fire before my fingers drop off.' : season === 'Autumn' ? 'Harvest smells. Good time to be paid.' : season === 'Summer' ? 'Too hot for armour. Too dangerous without it.' : 'Mud and blossom. I will take it.',
	);
	const realm = S.world.states.find((s) => s.id === realmOfTown(town));
	if (realm?.wars.length) lines.push(`${realm.name} is at war. Watch what you say in the taverns.`);
	return say(c, pick(lines, c.id, S.day, town.id));
}

const QUARRELS: [string, string, string][] = [
	['You snore like a siege engine.', 'And you count your coins out loud at night.', 'Fair. Truce until morning.'],
	['I say we take the next paying job.', 'I say we take the next safe one.', 'There is no such thing. Paying it is.'],
	['That was my kill.', 'It was already falling when you got there.', 'It fell slower than your excuses.'],
	['We should rest more.', 'We should arrive more.', 'We can do both, if someone walks faster.'],
	['I cooked last time.', 'You called that cooking?', 'You asked for seconds.'],
];

/** two of the party falling out, as three lines */
export function quarrel(seed: number): string[] | null {
	const party = comrades();
	if (party.length < 2) return null;
	const a = party[seed % party.length];
	const b = party[(seed + 1) % party.length];
	const q = QUARRELS[hash(a.name, b.name, seed) % QUARRELS.length];
	return [say(a, q[0]), say(b, q[1]), say(a, q[2])];
}

/** the job a trusting companion asks help with, once each */
export function troubleOf(c: Companion): Quest | null {
	if (c.loyalty < TRUSTED || c.id.startsWith('escort:')) return null;
	const id = `comp:${c.id}`;
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	if (!town || S.done.includes(id) || S.quests.some((q) => q.id === id)) return null;
	const seed = hash(c.id, 'trouble');
	const job = makeJob(seed % 2 ? 'hunt' : 'relic', id, town, seed) ?? makeJob('cull', id, town, seed);
	if (!job) return null;
	const why = job.kind === 'hunt' ? 'It took someone of mine.' : job.kind === 'retrieve' ? 'It belonged to my family.' : 'I swore I would see it done.';
	return { ...job, title: `${c.name}: ${job.title}`, desc: `“${why}” ${job.desc}` };
}

/** a settled debt binds them to you */
export function rewardLoyalty(questId: string): string | null {
	const c = S.companions.find((c) => `comp:${c.id}` === questId);
	if (!c) return null;
	c.loyalty = 100;
	c.maxHp += 20;
	c.hp = c.maxHp;
	c.dmg = [c.dmg[0] + 3, c.dmg[1] + 3];
	return `${c.name} will not forget this. (Stronger, and loyal to the end)`;
}
