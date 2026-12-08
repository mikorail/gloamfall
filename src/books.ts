import { RNG, hash } from './rng';
import { nextUid } from './items';
import type { Item, OverworldData, SkillId } from './types';

export interface LoreBook {
	id: string;
	title: string;
	author: string;
	category: 'history' | 'culture' | 'religion' | 'bestiary' | 'arcana' | 'skill';
	pages: string[];
	skillId?: SkillId;
	skillRead?: boolean;
	value: number;
}

const SKILL_BOOKS: { title: string; author: string; skill: SkillId; text: string }[] = [
	{ title: 'Treatise of the Three Guards', author: 'Swordmaster Vaelen', skill: 'longBlade', text: 'A blade is not swung with the wrist alone. Step into the slash, turn the hip on the thrust, and let gravity carry the chop.' },
	{ title: 'Shadowstep & Silent Soles', author: 'Whisper-of-Ash', skill: 'stealth', text: 'Stone betrays the hurried foot; moss and carpet forgive it. Douse the sconce before you cross the threshold.' },
	{ title: 'Tumblers of the Iron Guild', author: 'Master Locksmith Pell', skill: 'lockpicking', text: 'Listen for the soft click before the spring resists. Force snaps steel; patience opens treasuries.' },
	{ title: 'The Six Schools of Aether', author: 'Arch-Scholar Isolde', skill: 'destruction', text: 'Flame consumes, frost binds, shock shatters. Shape the sigil cleanly or the backlash will sear your own hands.' },
	{ title: 'Anatomy of Wounds & Remedies', author: 'Physician Doran', skill: 'medical', text: 'Tourniquet above the severed artery, pack with silverleaf ash, and never let fever settle in the marrow.' },
	{ title: 'Ledger of the Nine Tradeways', author: 'Factor Greaves', skill: 'mercantile', text: 'Buy salt where the sea meets the quay, sell it where the mountain snows seal the pass. Never pay the first price asked.' },
	{ title: 'Verticality: Ropes & Ledges', author: 'Scout Bryn', skill: 'climbing', text: 'Three points of contact keep a climber alive. Test every mortar joint before trusting it with your pack.' },
	{ title: 'Courtly Grace & Subtle Knives', author: 'Lady Cedra Vane', skill: 'etiquette', text: 'A bow two inches too shallow can cost a barony; a compliment placed at the right pause buys a battalion.' },
	{ title: 'Cant of the Back-Alleys', author: 'Old Hob', skill: 'streetwise', text: 'Chalk marks on a doorpost tell who is watched, who pays protection, and where the sewer grate lifts.' },
	{ title: 'Arrows on the Wind', author: 'Ranger Tamsin', skill: 'archery', text: 'Draw to the jaw, exhale half a breath, and aim a handbreadth upwind when the coastal gales blow.' },
	{ title: 'The Unseen Hand', author: 'Sela of the Market', skill: 'pickpocket', text: 'A bumping shoulder steals attention; two fingers lift the purse while the mark still checks their collar.' },
	{ title: 'Rites of Mending Light', author: 'High Prelate Osric', skill: 'restoration', text: 'Hold the image of unbroken bone in your mind. Restoration does not create flesh—it reminds the body what it was.' },
];

/** what the local people have written, and their faith's scripture */
function localWorks(world: OverworldData, cultureId?: number, religionId?: number): LoreBook[] {
	const out: LoreBook[] = [];
	const culture = world.cultures.find((c) => c.id === cultureId);
	for (const [i, work] of (culture?.life?.works ?? []).entries()) {
		const pages: string[] = [];
		for (let k = 0; k < work.lines.length; k += 4) pages.push(work.lines.slice(k, k + 4).join('\n'));
		if (work.reveals) pages.push(`A reader's note: ${work.reveals}`);
		out.push({ id: `book_lit_${culture!.id}_${i}`, title: work.title, author: work.author, category: 'culture', value: 28 + work.lines.length, pages });
	}
	const faith = world.religions.find((r) => r.id === religionId);
	if (faith?.scripture) {
		out.push({ id: `book_scr_${faith.id}`, title: faith.scripture.title, author: `The keepers of ${faith.name}`, category: 'religion', value: 40, pages: faith.scripture.excerpts });
	}
	return out;
}

export function generateWorldBooks(world: OverworldData, cultureId?: number, religionId?: number): LoreBook[] {
	const books: LoreBook[] = [];
	const rng = new RNG(hash(world.seed, 'books'));

	// Chronicle & History books
	const stateLines = world.states.slice(0, 6).map(
		(st) => `${st.name} (${st.form}), ruled by ${st.ruler}. ${st.wars.length ? `Locked in conflict with ${st.wars.length} rival realm(s).` : 'Currently enjoying an uneasy peace.'}`,
	);
	books.push({
		id: 'book_chronicle',
		title: `Annals of ${world.name}`,
		author: 'Royal Chronicler',
		category: 'history',
		value: 45,
		pages: [
			`The province of ${world.name} spans ${world.regions.length} regions and ${world.settlements.length} chartered settlements.`,
			stateLines.join(' ') || 'Many banners have risen and fallen beneath these skies.',
			world.rumours.slice(0, 4).join(' ') || 'Ancient seals still hum beneath the oldest keeps.',
		],
	});

	// Culture books
	for (const c of world.cultures.slice(0, 5)) {
		books.push({
			id: `book_cul_${c.id}`,
			title: `Customs of the ${c.name}`,
			author: `${rng.pick(['Scholar', 'Traveller', 'Envoy'])} ${rng.pick(c.given.length ? c.given : ['Aldric'])}`,
			category: 'culture',
			value: 35,
			pages: [
				`The ${c.name} (${c.species}) prize ${c.values}. Their halls are built in ${c.architecture} style, and citizens favour ${c.dress}.`,
				`Staple fare includes ${c.food.join(', ')}. Their calendar counts twelve moons: ${c.months.slice(0, 6).join(', ')}...`,
				c.feasts.length
					? `Key feasts: ${c.feasts.map((f) => `${f.name} (Month ${f.month + 1})`).join('; ')}.`
					: 'They keep quiet vigils at the turning of the seasons.',
			],
		});
	}

	// Religion books
	for (const rel of world.religions.slice(0, 4)) {
		books.push({
			id: `book_rel_${rel.id}`,
			title: `Scriptures of ${rel.name}`,
			author: `Keeper of ${rel.deity}`,
			category: 'religion',
			value: 40,
			pages: [
				`Devotees of ${rel.name} revere ${rel.deity}.`,
				`Core doctrine: ${rel.doctrine}. Temples across the province preserve these rites for pilgrims and oath-sworn alike.`,
			],
		});
	}

	// Deep-Time Bestiary & Arcane Lore
	books.push({
		id: 'book_bestiary',
		title: 'Field Notes on Deep-Time Megafauna',
		author: 'Naturalist Fenwick',
		category: 'bestiary',
		value: 55,
		pages: [
			'Beyond the walled roads roam beasts older than any kingdom: Woolly Mammoths on the frost steppe, Tyrant Lizards in warm basins, and feathered pack-hunters in the canopy.',
			'Winged horrors—Harpies, Sky Wyverns, and Shadow Drakes—can be grounded by crippling their wings with ranged fire or jumping chops.',
		],
	});

	books.push({
		id: 'book_eclipse',
		title: 'On the Blood Moon & Sites of Grace',
		author: 'Anonymous Watcher',
		category: 'arcana',
		value: 65,
		pages: [
			'Where ancient seals fracture, golden Sites of Grace still kindle in the dark. Resting restores a traveller’s crimson flask, yet stirs the dead back to their posts.',
			'Those with high Insight see bridges where none appear and hear whispers in the stone. Beware when the Shardbearers fall, for the sky itself remembers.',
		],
	});

	// Skill Books
	for (let i = 0; i < SKILL_BOOKS.length; i++) {
		const sb = SKILL_BOOKS[i];
		books.push({
			id: `book_skill_${sb.skill}`,
			title: sb.title,
			author: sb.author,
			category: 'skill',
			skillId: sb.skill,
			value: 140 + i * 10,
			pages: [sb.text, `(Reading this volume permanently trains your ${sb.skill} skill by +5.)`],
		});
	}

	return [...localWorks(world, cultureId, religionId), ...books];
}

export function makeBookItem(book: LoreBook): Item {
	return {
		uid: nextUid(),
		kind: 'book',
		name: book.skillId ? `${book.title} [Skill]` : book.title,
		value: book.value,
		weight: 0.8,
		tier: book.skillId ? 3 : 1,
		reagentId: book.id, // store book id in reagentId for inventory lookup
	};
}

export function readBook(book: LoreBook, codex: LoreBook[], skills: Record<SkillId, number>): string {
	let entry = codex.find((b) => b.id === book.id);
	if (!entry) {
		entry = { ...book };
		codex.push(entry);
	}
	if (entry.skillId && !entry.skillRead) {
		entry.skillRead = true;
		skills[entry.skillId] = Math.min(100, (skills[entry.skillId] ?? 10) + 5);
		return `Read "${entry.title}" — ${entry.skillId} permanently increased by +5! Added to your Codex.`;
	}
	return `Read "${entry.title}" — archived in your personal Codex.`;
}
