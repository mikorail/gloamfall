// The long story: a main quest told from the world's own history, a foe who gathers strength while
// ignored, a rival after the same relics, and the chronicle of a life at the end of it.
import { FIRST, LAST } from './npc';
import { hash } from './rng';
import { S } from './state';
import type { OverworldData, Quest } from './types';
import { times } from './worldlife';

export interface SagaState {
	/** the day the main story last moved on; absent until it is begun */
	since?: number;
	/** the strength last told to the player, so each step is announced once */
	told: number;
	rivalWins: number;
	myWins: number;
}

export const saga = (): SagaState => (S.saga ??= { told: 0, rivalWins: 0, myWins: 0 });

// ---------- the foe ----------
const EPITHETS = ['Pale Sovereign', 'Unburied Regent', 'Hollow Heir', 'Ashen Claimant', 'Drowned Marshal', 'Last Usurper'];

/** the same enemy every time for a given world; named after one of its realms where it has any */
export function villain(world: OverworldData = S.world): string {
	const realm = world.states?.length ? world.states[hash(world.seed, 'foe') % world.states.length] : null;
	if (!world.importedFrom || !realm) return 'the Pale Sovereign';
	return `the ${EPITHETS[hash(world.seed, 'foe', 'name') % EPITHETS.length]} of ${realm.name}`;
}

const GROWTH = [
	'',
	'Cold lights are seen over the old places. {foe} is stirring.',
	'Graves are found open along the roads. {foe} is gathering followers.',
	'Whole farms stand empty. {foe} grows bold.',
	'The sky is wrong at noon. {foe} is nearly as strong as of old.',
];
/** days of neglect for each step */
const PATIENCE = 12;

const storyRunning = () => saga().since !== undefined && S.mainAct < 5;
export const villainStage = () => (storyRunning() ? Math.min(GROWTH.length - 1, Math.max(0, Math.floor((S.day - saga().since!) / PATIENCE))) : 0);
/** how much tougher the main story's masters have grown */
export const villainMight = () => 1 + villainStage() * 0.2;

/** call when a chapter is taken up or finished */
export function storyMoved() {
	const s = saga();
	s.since = S.day;
	s.told = 0;
}

// ---------- the chapters ----------
const TITLES = ['What the Annals Say', 'Echoes in the Dark', 'The Drowned Covenant', 'Reforge the Ward'];
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** four old events from this world's record, oldest first, the same each time */
function annals(): { y: number; text: string }[] {
	const pool = (S.world.chronicle ?? []).filter((e) => e.text.length > 20 && e.text.length < 150 && !/annalists/.test(e.text));
	const out: { y: number; text: string }[] = [];
	for (let i = 0; out.length < 4 && i < 24 && pool.length; i++) {
		const e = pool[hash(S.world.seed, 'annals', i) % pool.length];
		if (!out.includes(e)) out.push(e);
	}
	return out.sort((a, b) => a.y - b.y);
}

/** the title and telling of a chapter, 1 to 5 */
export function chapter(act: number, place: string): { title: string; desc: string } {
	const foe = villain();
	const old = annals()[act - 1];
	const told = old ? `The annals record, for year ${old.y}: ${old.text} Scholars say it was the work of ${foe}.` : `Old accounts speak of ${foe}, bound once and now waking.`;
	const task = [
		`Recover the First Seal Shard from the deepest hall of ${place}.`,
		`The Second Shard was carried off to ${place}. Descend and take it back.`,
		`A sworn servant of the enemy hid the Third Shard in ${place}. Seize it.`,
		`Carry the three shards to ${place} and defeat its guardian to temper the Seal.`,
		`Enter ${place}, break ${foe}, and set the Seal.`,
	][act - 1];
	return { title: `${ROMAN[act - 1]}. ${act === 5 ? foe.replace(/^the /, 'The ') : TITLES[act - 1]}`, desc: `${act === 5 ? `Only ${foe} is left.` : told} ${task}` };
}

// ---------- the rival ----------
export const rivalName = () => `${FIRST[hash(S.world.seed, 'rival') % FIRST.length]} ${LAST[hash(S.world.seed, 'rival', 2) % LAST.length]}`;

/** relics hunted for pay are raced for; a story's own errands are not */
const raced = (q: Quest) => q.kind === 'retrieve' && !q.tale;

export function relicSecured(q: Quest) {
	if (raced(q)) saga().myWins++;
}

/** once a day or so: the foe grows and the rival closes in; returns what is heard of it */
export function tickSaga(): { text: string; good: boolean }[] {
	const out: { text: string; good: boolean }[] = [];
	const s = saga();
	const stage = villainStage();
	if (stage > s.told) {
		s.told = stage;
		const line = GROWTH[stage].replace('{foe}', villain());
		out.push({ text: line.charAt(0).toUpperCase() + line.slice(1), good: false });
	}
	for (const q of [...S.quests]) {
		if (!raced(q) || q.done) continue;
		q.due ??= S.day + 8 + (hash(q.id, 'due') % 6);
		if (S.day > q.due) {
			S.quests.splice(S.quests.indexOf(q), 1);
			S.done.push(q.id);
			s.rivalWins++;
			out.push({ text: `${rivalName()} got there first: ${q.title} is lost.`, good: false });
		} else if (q.due - S.day === 3) {
			if (!q.warned) out.push({ text: `Word is that ${rivalName()} is after the same prize as you. Three days, perhaps.`, good: false });
			q.warned = true;
		}
	}
	return out;
}

// ---------- the chronicle of a life ----------
export function lifeStory(): string[] {
	const p = S.player;
	const s = saga();
	const lines = [`${p.name} has walked ${S.world.name} for ${S.day} day${S.day === 1 ? '' : 's'}, and stands at level ${p.lvl} with ${p.kills} foes slain.`];
	if (S.mainAct >= 5) lines.push(`${villain().replace(/^the /, 'The ')} was broken, and the Seal stands whole.`);
	else if (S.mainAct > 0) lines.push(`${S.mainAct} of the five chapters against ${villain()} are told.`);
	const endings = Object.entries(S.tales ?? {});
	for (const [key, way] of endings) {
		const realm = key.startsWith('realm:') && S.world.states.find((r) => `realm:${r.id}` === key);
		if (realm) lines.push(way === 'right' ? `Sworn friend of ${realm.name}.` : `Took ${realm.name}’s secrets to market.`);
	}
	const cults = endings.filter(([k]) => k.startsWith('cult:'));
	if (cults.length) lines.push(cults.some(([, w]) => w === 'coin') ? 'Keeps a secret creed.' : 'Rooted out heresy.');
	const towns = endings.filter(([k]) => !k.includes(':'));
	const kind = towns.filter(([, w]) => w === 'right').length;
	if (towns.length) lines.push(`Settled ${towns.length} town trouble${towns.length > 1 ? 's' : ''}: ${kind} honestly, ${towns.length - kind} for coin.`);
	if (s.myWins || s.rivalWins) lines.push(`Against ${rivalName()}: ${s.myWins} relics won, ${s.rivalWins} lost.`);
	// the tales people tell, weightiest first
	const deeds = [...times().deeds].sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)).slice(0, 6);
	for (const d of deeds.sort((a, b) => a.day - b.day)) lines.push(`Day ${d.day}: ${p.name} ${d.text}.`);
	for (const l of (S.sandboxPlus?.legends ?? []).slice(-4)) lines.push(`Day ${l.day}: ${l.title}.`);
	if (S.society.bounty > 0) lines.push(`A price of ${S.society.bounty}g is still on their head.`);
	lines.push('The rest is not yet written.');
	return lines;
}
