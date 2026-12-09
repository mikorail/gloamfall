// How word of you and of the world is spread by voice and print: the broadsheet, the town crier,
// and what neighbours say to each other.
import { hash } from './rng';
import { recentPassing } from './folklife';
import { hungry, renownAt, sick, siegeOf, tidingsAt, times } from './worldlife';
import { FIRST, LAST } from './npc';
import { S } from './state';
import type { Settlement } from './types';

const MAX_LINES = 8;

/** the deeds of the player that a town has heard, as news */
function deedLines(at: Settlement): string[] {
	const { known, score } = renownAt(at);
	if (!known) return [];
	const lines = [score < -2 ? `A dangerous stranger is said to be loose: the one who ${known.text}.` : score > 2 ? `Folk speak well of a wanderer: the one who ${known.text}.` : `A wanderer has been talked of: the one who ${known.text}.`];
	return lines;
}

/** what the printers say of this town today */
function troubleLines(at: Settlement): string[] {
	const out: string[] = [];
	if (siegeOf(at.id)) out.push(`The town is besieged. Prices are not to be trusted.`);
	if (hungry(at.id)) out.push('Grain is short; the granaries are being watched.');
	if (sick(at.id)) out.push('A sickness is in the streets. The Temple asks for help.');
	return out;
}

const POSTS = ['smith', 'alch', 'inn', 'guild', 'temple', 'bank'];
const POST_TEXT: Record<string, string> = { smith: 'smith', alch: 'alchemist', inn: 'innkeeper', guild: 'guildmaster', temple: 'priest', bank: 'banker' };

/** deaths in the town's trades this month, and who has taken the work on */
function passings(at: Settlement): string[] {
	return POSTS.flatMap((role) => {
		const r = recentPassing(`${at.id}|${role}`, S.day);
		return r ? [`The ${POST_TEXT[role]} of ${at.name}, ${r.late}, has died ${r.ago < 2 ? 'this week' : 'lately'}. ${r.heir}, their heir, carries on.`] : [];
	});
}

export function broadsheet(at: Settlement): string[] {
	return [...troubleLines(at), ...passings(at), ...deedLines(at), ...tidingsAt(at).slice(0, 5)].slice(0, MAX_LINES);
}

/** a crier's call as you arrive, when there is something to cry */
export function crier(at: Settlement): string | null {
	const lines = [...deedLines(at), ...troubleLines(at)];
	if (!lines.length) return null;
	return `“Hear ye!” a crier calls. ${lines[hash(at.id, S.day) % lines.length]}`;
}

/** a neighbour's name for the one passing the tale on, so word seems to come from someone */
export function neighbour(seed: number | string): string {
	return `${FIRST[hash(seed, 'gf') % FIRST.length]} ${LAST[hash(seed, 'gl') % LAST.length]}`;
}

/** something a named person has heard, from another named person; once in a few days per person */
export function gossipLine(npcId: string, at: Settlement): string | null {
	if (hash(npcId, Math.floor(S.day / 3)) % 3 !== 0) return null;
	const deed = times().deeds.filter((d) => renownAt(at).known === d)[0] ?? renownAt(at).known;
	if (!deed) return null;
	const who = neighbour(`${npcId}:${deed.day}`);
	return `${who} was telling me about the one who ${deed.text}. Was that you?`;
}
