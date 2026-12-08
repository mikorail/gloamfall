// What people say: greetings in their culture's voice, and topics drawn from the world's own records.
import { hostile } from './lawcraft';
import { realmOfTown, renownAt, siegeOf, tidingsAt, times } from './worldlife';
import { cultureOf, localCalendar } from './culture';
import { learnPhrase, learned } from './culturelife';
import { CLUES, acceptJob, favour, openCases, takeClue } from './jobs';
import { ROLE_LABEL, roleLine, type Npc } from './npc';
import { hash } from './rng';
import { S, npcMemory, save } from './state';
import type { CultureDef, Settlement, VoicePack, WorldPerson } from './types';
import { weatherAt } from './weather';

export interface Reply {
	line: string;
	/** follow-up questions this answer opens */
	next?: Topic[];
}
export interface Topic {
	label: string;
	/** how they would refer to it when you meet again */
	about?: string;
	say: () => Reply;
}

/** spoken where a world brings no voices of its own */
const PLAIN: VoicePack = {
	greet: ['Fair {time} to you, {title}.', 'Well met in {town}.', 'A good {time} to you.', 'You look travelled, {title}.'],
	farewell: ['Safe roads, {name}.', 'Go well.', 'Mind how you go.', 'Until next time.'],
	agree: ['Just so.', 'True enough.', 'I would say the same.'],
	refuse: ['Not today.', 'I have nothing for you.', 'Ask someone who cares to answer.'],
	praise: ['Folk speak well of you, {name}.', 'That was well done.'],
	insults: ['You again. Keep your distance.', 'I know your sort.'],
	proverbs: ['A dry roof is worth two promises.', 'Count the sheep before you praise the dog.', 'The road is longer going home.', 'Salt keeps, talk spoils.'],
	idioms: [{ say: 'to bank the fire', meaning: 'to save something for later' }],
	gossip: ['Word is,', 'They are saying at the inn:', 'I had it from a carter:', 'It is written that'],
	barks: {
		market: ['Fresh today!', 'Two for the price of one, if you are quick.'],
		guard: ['Move along.', 'All quiet. Keep it so.'],
		tavern: ['Another round here!', 'Did you hear about the miller?'],
		temple: ['Peace on this house.', 'Light one for the absent.'],
		road: ['Watch the ruts.', 'Long way yet.'],
		night: ['Late again.', 'Bar your door tonight.'],
		rain: ['Wet through, I am.', 'Good for the fields, bad for the boots.'],
		crowd: ['Excuse me.', 'Mind yourself!'],
		smith: ['Hot iron, stand back.', 'That edge will hold.'],
		farm: ['Weeds never rest.', 'A fair crop, if the frost holds off.'],
		harbor: ['Tide turns within the hour.', 'Heave!'],
		school: ['Once more, from the first line.', 'Copy it cleanly.'],
	},
	taboos: [],
};

export interface Setting {
	town?: Settlement;
	culture: CultureDef;
	voice: VoicePack;
}

export function settingOf(person?: WorldPerson): Setting {
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	const culture = S.world.cultures.find((c) => c.id === person?.cultureId) ?? cultureOf(S.world, town);
	return { town, culture, voice: culture.voice ?? PLAIN };
}

const timeWord = () => (S.clock < 300 || S.clock >= 1260 ? 'night' : S.clock < 720 ? 'morning' : S.clock < 1020 ? 'afternoon' : 'evening');
const realmOf = (town?: Settlement) => S.world.states.find((x) => x.id === (town && realmOfTown(town)));
const faithOf = (town?: Settlement, person?: WorldPerson) => S.world.religions.find((r) => r.id === (person?.religionId ?? town?.religionId));
export const pickLine = <T>(list: T[], ...keys: (string | number)[]): T => list[hash(...keys) % list.length];

export function fill(text: string, at: Setting, title = 'traveller'): string {
	const out = text
		.replaceAll('{name}', S.player.name)
		.replaceAll('{title}', title)
		.replaceAll('{town}', at.town?.name ?? 'town')
		.replaceAll('{realm}', realmOf(at.town)?.name ?? S.world.name)
		.replaceAll('{deity}', faithOf(at.town)?.deity ?? 'the Dawn')
		.replaceAll('{faith}', faithOf(at.town)?.name ?? 'the faith')
		.replaceAll('{time}', timeWord())
		.trim();
	return out.charAt(0).toUpperCase() + out.slice(1);
}

function weatherNow(town?: Settlement) {
	if (!town || town.layer === 'deep' || town.layer === 'sea') return 'clear';
	return weatherAt(S.world.seed, S.day, S.clock, town.climate, localCalendar(S.world, town, S.day).season).kind;
}

/** opens a conversation: notes the meeting and answers according to what they think of you */
export function greet(n: Npc): string {
	const mem = npcMemory(n.id);
	const returning = mem.met;
	mem.met = true;
	mem.talks++;
	mem.lastDay = S.day;
	if (mem.talks > 2) mem.attitude = Math.min(20, mem.attitude + 1);
	if (n.role === 'guard' && S.society.bounty > 0) return `Halt! You have a bounty of ${S.society.bounty} gold on your head, ${S.player.name}.`;

	const at = settingOf(n.person);
	const v = at.voice;
	const title = mem.attitude >= 10 ? 'friend' : returning ? 'neighbour' : v.stranger ?? 'traveller';
	const say = (list: string[], salt: string) => fill(pickLine(list, n.id, S.day, salt), at, title);
	const fame = at.town ? renownAt(at.town) : null;
	if (!returning && fame && fame.score <= -6) return `I know who you are: the one who ${fame.known!.text}. ${say(v.refuse.length ? v.refuse : PLAIN.refuse, 'no')}`;
	if (mem.attitude <= -5) return `${say(v.insults.length ? v.insults : PLAIN.insults, 'cold')} ${say(v.refuse.length ? v.refuse : PLAIN.refuse, 'no')}`;

	const parts: string[] = [];
	const clergy = n.role === 'temple' ? faithOf(at.town, n.person)?.clergy : undefined;
	const holy = mem.attitude >= 10 ? clergy?.faithful : clergy?.stranger;
	if (returning && mem.attitude >= 10) parts.push(`Good to see you again, ${S.player.name}.`);
	else parts.push(holy ? fill(holy, at, title) : say(v.greet, 'hello'));
	if (!returning && fame?.known) {
		parts.push(`You are the one who ${fame.known.text}, are you not?`);
		mem.attitude = Math.max(-10, Math.min(20, mem.attitude + Math.sign(fame.score) * 2));
	}
	const here = at.town && realmOfTown(at.town);
	if ((n.role === 'guard' || n.role === 'ruler') && here && S.lastVisited && hostile(here, S.lastVisited)) parts.push('Your road came through enemy country. We have noted it.');
	if (at.town && siegeOf(at.town.id)) parts.push('There is an army at the walls. Speak quickly.');
	if (returning && mem.asked) parts.push(`Still wondering about ${mem.asked}?`);

	const feast = localCalendar(S.world, at.town, S.day).feast;
	const weather = weatherNow(at.town);
	if (feast && !returning) parts.push(`Happy ${feast.name}!`);
	else if (/rain|storm|hail/.test(weather) && weather !== 'firestorm' && v.barks.rain?.length) parts.push(say(v.barks.rain, 'wet'));

	if (n.person) parts.push(tic(`I am ${n.person.name}, ${n.person.title}.`, n.person, n.id));
	else {
		// those with a trade talk shop in their people's own way
		const shop = TRADE_TALK[n.role];
		if (shop && v.barks[shop]?.length) parts.push(say(v.barks[shop], 'shop'));
		const work = roleLine(n);
		if (work) parts.push(work);
	}
	return parts.join(' ');
}

const TRADE_TALK: Partial<Record<Npc['role'], string>> = { smith: 'smith', inn: 'tavern', temple: 'temple', guard: 'guard', farmer: 'farm', shipwright: 'harbor', bookseller: 'school', traveller: 'road', bank: 'market', tailor: 'market' };

/** some people lean on a favourite turn of speech */
function tic(line: string, p: WorldPerson, key: string): string {
	if (!p.tics?.length || hash(key, line) % 2) return line;
	const word = pickLine(p.tics, key, line);
	return `${word.charAt(0).toUpperCase()}${word.slice(1)} — ${line}`;
}

export function farewell(n: Npc): string {
	const at = settingOf(n.person);
	return fill(pickLine(at.voice.farewell.length ? at.voice.farewell : PLAIN.farewell, n.id, S.day), at, npcMemory(n.id).attitude >= 10 ? 'friend' : at.voice.stranger ?? 'traveller');
}

const list = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] ?? '');
const heading = (dx: number, dy: number) => ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];

function cultureTopic(c: CultureDef): Topic {
	return {
		label: `The ${c.name} way`,
		about: `the ${c.name} way`,
		say: () => {
			const v = c.voice ?? PLAIN;
			const next: Topic[] = [
				{ label: 'Food and dress', say: () => ({ line: `We eat ${list(c.food.slice(0, 4))}. You will know us by our ${c.dress}.` }) },
				{ label: 'A proverb', say: () => ({ line: `My elders had it so: “${pickLine(v.proverbs.length ? v.proverbs : PLAIN.proverbs, S.day, c.id, Math.random() * 999)}”` }) },
			];
			if (c.life?.phrases.length) {
				const teach = (): Reply => {
					const p = learnPhrase(c);
					if (!p) return { line: 'You have all the words I can give you.' };
					save();
					return { line: `Say “${p.say}”. It means: ${p.gloss} (${learned(c).length} learned; locals will deal more kindly.)`, next: [{ label: 'Another word', say: teach }] };
				};
				next.push({ label: 'Teach me your words', say: teach });
			}
			if (v.idioms.length) next.push({ label: 'A turn of phrase', say: () => { const i = pickLine(v.idioms, c.id, Math.random() * 999); return { line: `We say “${i.say}”. It means ${i.meaning}.` }; } });
			if (v.taboos.length) next.push({ label: 'What gives offence', say: () => ({ line: fill(pickLine(v.taboos, c.id, Math.random() * 999), settingOf()) }) });
			return { line: `We are ${c.name}. What we hold dear is ${c.values}, and we build ${c.architecture}.`, next };
		},
	};
}

function faithTopic(town?: Settlement, person?: WorldPerson): Topic | null {
	const r = faithOf(town, person);
	if (!r) return null;
	return {
		label: r.name,
		about: r.name,
		say: () => {
			const next: Topic[] = [];
			if (r.prayers?.length) next.push({ label: 'A prayer', say: () => ({ line: fill(pickLine(r.prayers!, r.id, Math.random() * 999), settingOf(person)) }) });
			for (const s of (r.saints ?? []).slice(0, 2)) next.push({ label: s.name, say: () => ({ line: fill(s.legend, settingOf(person)) }) });
			if (r.afterlife) next.push({ label: 'After death', say: () => ({ line: fill(r.afterlife!, settingOf(person)) }) });
			if (r.blessings?.length) next.push({ label: 'A blessing', say: () => ({ line: fill(pickLine(r.blessings!, r.id, S.day), settingOf(person)) }) });
			return { line: `We keep ${r.name}. Our devotion is to ${r.deity}; its teaching is ${r.doctrine.replaceAll('_', ' ')}.`, next };
		},
	};
}

function realmTopic(id: number | undefined): Topic | null {
	const st = S.world.states.find((x) => x.id === id);
	if (!st) return null;
	return {
		label: st.name,
		about: st.name,
		say: () => {
			const foes = st.wars.flatMap((w) => S.world.states.find((x) => x.id === w) ?? []);
			const towns = S.world.settlements.filter((s) => realmOfTown(s) === st.id);
			const parts = [`${st.name} is ${st.form ? `a ${st.form.toLowerCase()}` : 'a realm'}${st.ruler ? ` under ${st.ruler}` : ''}.`];
			if (towns.length) parts.push(`It counts ${towns.length} settlement${towns.length > 1 ? 's' : ''}, ${list(towns.slice(0, 3).map((s) => s.name))} among them.`);
			parts.push(foes.length ? `We are at war with ${list(foes.slice(0, 3).map((f) => f.name))}.` : 'For now we are at peace.');
			return { line: parts.join(' '), next: foes.slice(0, 2).flatMap((f) => realmTopic(f.id) ?? []) };
		},
	};
}

function placeTopic(s: Settlement): Topic {
	return {
		label: s.name,
		about: s.name,
		say: () => {
			const here = S.world.settlements.find((x) => x.id === S.settlementId);
			const parts = [`${s.name} is a ${(s.trade ?? s.kind).toLowerCase()}${s.culture ? ` of the ${s.culture}` : ''}.`];
			if (s.industries?.length) parts.push(`It lives by ${list(s.industries)}.`);
			if (s.ruler) parts.push(`${s.ruler} has charge of it.`);
			if (s.lawless) parts.push('Outlaws hold it, so go armed.');
			if (here && here.id !== s.id) parts.push(`It lies ${heading(s.x - here.x, s.y - here.y)} of here${s.layer ? `, in the ${s.layer}` : ''}.`);
			const notable = S.world.people.filter((p) => p.settlementId === s.id).slice(0, 2);
			if (siegeOf(s.id)) parts.push('It is under siege.');
			else if (times().taken[s.id]) parts.push(`${realmOf(s)?.name ?? 'New masters'} took it not long ago.`);
			const realm = realmTopic(realmOfTown(s));
			return { line: parts.join(' '), next: [...notable.map(personTopic), ...(realm ? [realm] : [])] };
		},
	};
}

function personTopic(p: WorldPerson): Topic {
	return {
		label: p.name,
		about: p.name,
		say: () => {
			const parts = [`${p.name}? ${p.title}. ${p.look}`];
			if (p.quirk) parts.push(p.quirk);
			if (p.belief) parts.push(`Holds to this: “${p.belief}”`);
			return { line: tic(fill(parts.join(' '), settingOf(p)), p, p.id) };
		},
	};
}

/** recorded events near this town or in its realm, newest first */
function newsHere(town?: Settlement): string[] {
	if (!town) return S.world.rumours;
	const w = S.world.w;
	const all = S.world.chronicle ?? [];
	const near = all.filter((e) => {
		if (/annalists of .* will remember/.test(e.text)) return false;
		if (!!town.stateId && e.st === town.stateId) return true;
		return e.p >= 0 && Math.hypot((e.p % w) - town.x, Math.floor(e.p / w) - town.y) <= 8;
	});
	const found = near.slice(-40).reverse().map((e) => (e.y ? `in year ${e.y}, ${e.text}` : e.text));
	const trouble: string[] = [];
	for (const d of S.worldSim.disasters.slice(0, 2)) trouble.push(`${d.name} is on everyone's lips${d.quarantined ? ', and the gates are shut for it' : ''}.`);
	const hunter = S.worldSim.hunters.find((x) => x.alive);
	if (hunter) trouble.push(`${hunter.name} (${hunter.title}) was seen in ${hunter.region}.`);
	// what has happened lately comes before old history
	return [...tidingsAt(town).slice(0, 6), ...trouble, ...found, ...(found.length ? [] : S.world.rumours)];
}

function newsTopic(n: Npc): Topic {
	let k = hash(n.id, S.day) % 5;
	const say = (): Reply => {
		const at = settingOf(n.person);
		const news = newsHere(at.town);
		if (!news.length) return { line: 'Nothing worth the telling.' };
		const item = news[k++ % news.length];
		const opener = fill(pickLine(at.voice.gossip.length ? at.voice.gossip : PLAIN.gossip, n.id, k), at, at.voice.stranger);
		const about: Topic[] = [];
		const named = new Set<string>();
		for (const s of S.world.settlements) if (about.length < 2 && s.name.length > 3 && item.includes(s.name)) (about.push(placeTopic(s)), named.add(s.name));
		for (const st of S.world.states) if (about.length < 4 && st.name.length > 3 && !named.has(st.name) && item.includes(st.name)) (about.push(realmTopic(st.id)!), named.add(st.name));
		// an opener that ends mid-sentence takes the item on in lower case
			const told = /[.!?:]$/.test(opener) ? item.charAt(0).toUpperCase() + item.slice(1) : item.replace(/^In year/, 'in year');
			return { line: `${opener} ${told}`, next: [{ label: 'What else?', say }, ...about] };
	};
	return { label: 'What news?', say };
}

function selfTopic(n: Npc): Topic {
	return {
		label: 'Who are you?',
		say: () => {
			const p = n.person;
			const at = settingOf(p);
			const v = at.voice;
			const title = p ? p.title : ROLE_LABEL[n.role].toLowerCase();
			const from = at.town && !title.includes(at.town.name) ? ` of ${at.town.name}` : '';
			const parts = [`I am ${n.name}, ${title}${from}.`];
			if (p) {
				parts.push(p.look);
				if (p.quirk) parts.push(p.quirk);
				if (p.belief) parts.push(`I hold to this: “${p.belief}”`);
				if (p.traits.length) parts.push(`Some call me ${list(p.traits.map((t) => t.toLowerCase()))}.`);
				if (p.temper) parts.push(`People call my manner ${p.temper}.`);
			} else if (v.proverbs.length) parts.push(`${pickLine(['My mother always said', 'I live by this:', 'As we say,'], n.id)} “${pickLine(v.proverbs, n.id)}”`);
			const next = [cultureTopic(at.culture), faithTopic(at.town, p), realmTopic(at.town && realmOfTown(at.town))].flatMap((t) => t ?? []);
			if (p?.topic) next.push({ label: 'What is on your mind?', say: () => ({ line: fill(`I keep coming back to ${p.topic}.`, at) }) });
			const told = fill(parts.join(' '), at);
			return { line: p ? tic(told, p, n.id) : told, next };
		},
	};
}

const ADVICE = [
	'Cook what you gather; an inn hearth will do. A cooked meal lasts longer than a raw one.',
	'Drag the mouse as you swing: up to thrust, sideways to slash, down to chop.',
	'Leave by a north or south gate to walk the open country.',
	'Your province map shows every region and the layers beneath and above them.',
	'Hold jump against a rough dungeon wall and you can climb it.',
	'A levitation spell carries you over chasms and up high vaults.',
	'Give your companions orders, and share your meals with them.',
];

export function rootTopics(n: Npc): Topic[] {
	const at = settingOf(n.person);
	const topics: Topic[] = [selfTopic(n), newsTopic(n)];
	if (at.town) {
		const here = at.town;
		for (const q of openCases(here.id, n.id)) {
			topics.push({
				label: `About ${q.crime}…`,
				say: () => {
					if (q.witnesses?.includes(n.id) || q.have >= CLUES) return { line: 'I have told you what I know.' };
					const line = takeClue(q, n.id);
					save();
					return { line: `${line} (clue ${q.have} of ${CLUES}${q.have >= CLUES ? ': name the culprit at the notice board' : ''})` };
				},
			});
		}
		topics.push({
			label: 'Any work going?',
			say: () => {
				const job = favour(n, here, S.day);
				if (!job) return { line: 'Nothing from me today. Try the notice board at the inn.' };
				return {
					line: `${job.desc} It pays ${job.rewardGold} gold.`,
					next: [{
						label: 'I will do it',
						say: () => {
							if (S.quests.some((q) => q.id === job.id)) return { line: 'We have shaken on it already.' };
							acceptJob(job);
							save();
							return { line: 'Good. Come to the notice board here for your pay.' };
						},
					}],
				};
			},
		});
	}
	const words = at.culture.life?.phrases ?? [];
	const hail = words.find((p) => p.use === 'greet' && learned(at.culture).includes(p.say));
	const mem = npcMemory(n.id);
	if (hail && mem.tongueDay !== S.day) {
		topics.push({
			label: `Greet: “${hail.say}”`,
			say: () => {
				if (mem.tongueDay === S.day) return { line: 'You said so already, and well.' };
				mem.tongueDay = S.day;
				mem.attitude = Math.min(20, mem.attitude + 3);
				save();
				return { line: `Their face opens. “${pickLine(words, n.id, S.day).say}!” (+3 attitude)` };
			},
		});
	}
	if (at.town) topics.push({ ...placeTopic(at.town), label: 'About this town', about: 'the town' });
	const notable = S.world.people.filter((p) => p.settlementId === at.town?.id && p.id !== n.person?.id).slice(0, 4);
	if (notable.length) topics.push({ label: 'Who matters here?', say: () => ({ line: `${list(notable.map((p) => `${p.name}, ${p.title}`))}.`, next: notable.map(personTopic) }) });
	if (n.role === 'inn' || n.role === 'traveller' || n.role === 'patron' || n.role === 'bard') {
		let k = hash(n.id) % ADVICE.length;
		const say = (): Reply => ({ line: ADVICE[k++ % ADVICE.length], next: [{ label: 'Anything else?', say }] });
		topics.push({ label: 'Advice', say });
	}
	return topics;
}

/** something called out by someone of this town, in a given setting */
export function bark(setting: string, seed: number): string {
	const at = settingOf();
	const lines = at.voice.barks[setting]?.length ? at.voice.barks[setting] : PLAIN.barks[setting] ?? PLAIN.barks.crowd;
	return fill(pickLine(lines, seed), at, at.voice.stranger);
}

/** two lines passed between neighbours: a piece of news and what the other makes of it */
export function gossipPair(seed: number): [string, string] | null {
	const at = settingOf();
	const news = newsHere(at.town);
	if (!news.length) return null;
	const v = at.voice;
	const opener = fill(pickLine(v.gossip.length ? v.gossip : PLAIN.gossip, seed, 'open'), at, 'friend');
	const item = pickLine(news, seed, 'item').replace(/^In year/, 'in year');
	const answers = [...v.agree, ...v.proverbs, ...PLAIN.agree];
	return [`${opener} ${item}`, fill(pickLine(answers, seed, 'answer'), at, 'friend')];
}
