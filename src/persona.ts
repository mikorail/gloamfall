// Who a person is: a name of their own, a temper, something they want and something they fear,
// and what they will say when questioned. Worked out from their id, so they stay the same person.
import { hash } from './rng';

const GIVEN = ['Aldric', 'Bryn', 'Cedra', 'Doran', 'Elsa', 'Fenwick', 'Gilda', 'Hob', 'Isolde', 'Jory', 'Kess', 'Lorn', 'Mira', 'Nell', 'Osric', 'Pell', 'Quin', 'Rowan', 'Sela', 'Tamsin', 'Ulric', 'Wynn', 'Agna', 'Berrin', 'Corra', 'Dace', 'Edda', 'Ferris', 'Greta', 'Hollis', 'Ivo', 'Junia', 'Kael', 'Liss', 'Merrin', 'Nils', 'Orla', 'Perrin', 'Ramsay', 'Sunniva', 'Tobin', 'Una', 'Vesna', 'Willa', 'Yorick', 'Zella'];
const FAMILY = ['Ashby', 'Brook', 'Cole', 'Dunmore', 'Fenn', 'Greaves', 'Hale', 'Marsh', 'Thatcher', 'Vane', 'Wick', 'Alder', 'Birch', 'Crane', 'Drover', 'Ember', 'Frost', 'Gorse', 'Hedge', 'Ironside', 'Kettle', 'Larch', 'Moss', 'Nettle', 'Oake', 'Pike', 'Reed', 'Sallow', 'Tarn', 'Weir'];

/** a full name no one else in `taken` carries; `firsts` lets a culture give its own given names */
export function fullName(key: string | number, taken: Set<string> = new Set(), firsts: readonly string[] = GIVEN): string {
	const pool = firsts.length ? firsts : GIVEN;
	for (let i = 0; ; i++) {
		const name = `${pool[hash(key, 'given', i) % pool.length]} ${FAMILY[hash(key, 'family', i) % FAMILY.length]}`;
		// after many collisions a byname settles it
		const out = i < 60 ? name : `${name} the ${i - 59 + 1}th`;
		if (!taken.has(out)) {
			taken.add(out);
			return out;
		}
	}
}

export type Temper = 'gruff' | 'cheerful' | 'nervous' | 'sly' | 'pious' | 'proud' | 'kind' | 'greedy' | 'curious' | 'weary';

interface TemperDef {
	/** how they open when questioned */
	open: string;
	/** how they refuse */
	balk: string;
	/** how hard they are to draw out: 0 talks freely */
	guarded: number;
}

export const TEMPERS: Record<Temper, TemperDef> = {
	gruff: { open: 'Make it quick.', balk: 'I have work. Shove off.', guarded: 2 },
	cheerful: { open: 'Ask away, I love a chat!', balk: 'Ha, that one stays with me.', guarded: 0 },
	nervous: { open: 'M-me? All right…', balk: 'I should not say. Someone might hear.', guarded: 2 },
	sly: { open: 'Questions have a price, friend.', balk: 'What is it worth to you?', guarded: 3 },
	pious: { open: 'I will answer, as my faith asks honesty.', balk: 'Some things are between me and the gods.', guarded: 1 },
	proud: { open: 'You may ask.', balk: 'I do not account for myself to strangers.', guarded: 2 },
	kind: { open: 'Of course. Are you keeping well?', balk: 'Forgive me, not that one.', guarded: 0 },
	greedy: { open: 'Is there coin in this?', balk: 'Not for free, there is not.', guarded: 3 },
	curious: { open: 'Only if I may ask you one after.', balk: 'Tell me something of yourself first.', guarded: 1 },
	weary: { open: 'Go on, then.', balk: 'I am too tired for that.', guarded: 1 },
};

const TRAITS = ['hums off-key', 'counts things under their breath', 'never sits with their back to a door', 'keeps a lucky button', 'talks to stray cats', 'laughs a beat late', 'chews liquorice root', 'corrects other people’s grammar', 'collects odd stones', 'swears by their grandmother', 'cannot abide the smell of fish', 'whittles when idle', 'remembers every debt', 'sings at dawn', 'hates crowds', 'sleeps with a knife'];
const WANTS = ['to see the sea once', 'to clear an old debt', 'a house with a south window', 'to find a lost brother', 'to be taken seriously', 'one quiet year', 'to open a stall of their own', 'to learn their letters', 'to get even with a neighbour', 'to marry well', 'to leave and never come back', 'for their child to have it easier'];
const FEARS = ['the dark under the old well', 'the tax collector', 'dying unremembered', 'fire in the night', 'deep water', 'what the watch might find in the cellar', 'another hungry winter', 'being found out', 'dogs', 'the sickness', 'soldiers', 'their own temper'];
const RUMOURS = ['a light moves in the empty house past the wall', 'the miller weighs short', 'someone has been digging by the graveyard', 'a stranger paid in very old coin', 'the well water tasted of iron this week', 'two of the watch are not on speaking terms', 'a caravan is days overdue', 'the dogs will not go down one certain lane', 'somebody sold the same pig twice', 'the temple bell rang with no hand on it', 'a letter came under a black seal', 'the old bridge stones are shifting'];

const pick = <T,>(list: readonly T[], key: string, salt: string): T => list[hash(key, salt) % list.length];

export interface Persona {
	temper: Temper;
	trait: string;
	want: string;
	fear: string;
	rumour: string;
	age: number;
}

export function persona(key: string): Persona {
	return {
		temper: pick(Object.keys(TEMPERS) as Temper[], key, 'temper'),
		trait: pick(TRAITS, key, 'trait'),
		want: pick(WANTS, key, 'want'),
		fear: pick(FEARS, key, 'fear'),
		rumour: pick(RUMOURS, key, 'rumour'),
		age: 18 + (hash(key, 'age') % 50),
	};
}

export type Question = 'self' | 'seen' | 'want' | 'fear' | 'watch';
export const QUESTIONS: Record<Question, string> = {
	self: 'Who are you?',
	seen: 'What have you seen lately?',
	want: 'What do you want out of life?',
	fear: 'What are you afraid of?',
	watch: 'Anything on your watch?',
};

/** how far a person must be drawn out before they answer each */
const DEPTH: Record<Question, number> = { self: 0, watch: 1, seen: 1, want: 2, fear: 3 };

/** whether they answer: `ease` is the asker's charm and standing, `paid` a coin already given */
export const willAnswer = (p: Persona, q: Question, ease: number, paid: boolean) => paid || DEPTH[q] === 0 || TEMPERS[p.temper].guarded + DEPTH[q] <= 2 + ease;

export function answer(p: Persona, q: Question, name: string, trade: string, news?: string): string {
	switch (q) {
		case 'self':
			return `${name}. ${trade}, ${p.age} years old. People will tell you I ${p.trait.replace(/^(\w+)s\b/, '$1')}.`;
		case 'seen':
			return `Well… ${p.rumour}.`;
		case 'want':
			return `Truly? ${p.want.charAt(0).toUpperCase()}${p.want.slice(1)}.`;
		case 'fear':
			return `Keep it to yourself: ${p.fear}.`;
		case 'watch':
			return news ?? `Quiet, mostly. Though ${p.rumour}.`;
	}
}

/** what a coin costs to loosen this tongue */
export const tongueFee = (p: Persona) => 5 + TEMPERS[p.temper].guarded * 8;

// ---------- parley with those who mean harm ----------
export type Parley = 'threaten' | 'bribe' | 'persuade' | 'surrender';

/** the price a foe asks to walk away */
export const foeFee = (level: number, temper: Temper) => 20 + level * 12 + (temper === 'greedy' || temper === 'sly' ? 25 : 0);

/**
 * whether words work. `might` is the player's level over the foe's, `charm` speech skill / 10,
 * `hurt` the foe's lost share of health, `roll` in [0,1)
 */
export function sways(kind: 'threaten' | 'persuade', temper: Temper, might: number, charm: number, hurt: number, roll: number): boolean {
	const stubborn = temper === 'proud' || temper === 'gruff' ? 0.15 : temper === 'nervous' ? -0.2 : temper === 'kind' && kind === 'persuade' ? -0.15 : 0;
	const base = kind === 'threaten' ? 0.15 + might * 0.08 + hurt * 0.6 : 0.15 + charm * 0.07 + hurt * 0.2;
	return roll < Math.max(0.03, Math.min(0.92, base - stubborn));
}

/** foes who can think, and so can be spoken to and have names */
export const SPEAKERS = new Set(['bandit', 'goblin', 'orc', 'ogre', 'necromancer', 'vampire_lord', 'lich', 'frostgiant', 'minotaur', 'invader', 'field_boss', 'drowned', 'imp', 'harpy', 'wraith', 'skeleton']);
/** those no coin tempts */
export const UNBOUGHT = new Set(['drowned', 'wraith', 'skeleton', 'lich']);

/** how a foe is written in a sentence: a person by name, anything else with "the" */
export const foe = (m: { name: string; person?: string }, start = false) => (m.person ? m.name : `${start ? 'The' : 'the'} ${m.name.replace(/^The /, '')}`);
