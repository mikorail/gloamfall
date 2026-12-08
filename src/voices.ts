import type { CultureDef, CultureLife, TradeGood, VoicePack } from './types';

/** the parts of an export's culture and religion packs that Gloamfall speaks with */
export interface RfVoice {
	greet?: string[];
	farewell?: string[];
	agree?: string[];
	refuse?: string[];
	praise?: string[];
	insults?: string[];
	proverbs?: string[];
	idioms?: { say?: string; meaning?: string }[];
	gossip?: string[];
	barks?: Record<string, string[]>;
	honorifics?: { stranger?: string };
}
export interface RfCulturePack {
	voice?: RfVoice;
	customs?: {
		taboos?: { act?: string; text?: string; severity?: number; rebuke?: string }[];
		rites?: Partial<CultureLife['rites'][number]>[];
		law?: { judge?: string; entries?: { crime?: string; punish?: string; note?: string }[] };
	};
	material?: { crafts?: { name?: string; goods?: string[]; mark?: string }[]; tradeGoods?: Partial<TradeGood>[]; cuisine?: { dishes?: Partial<CultureLife['dishes'][number]>[]; drinks?: string[] }; games?: Partial<CultureLife['games'][number]>[]; music?: { instruments?: string[]; scale?: string } };
	literature?: { works?: Partial<CultureLife['works'][number]>[] };
	lang?: { phrases?: Partial<CultureLife['phrases'][number]>[]; lexicon?: [string, string][]; numerals?: string[] };
}
export interface RfReligionLore {
	liturgy?: { name?: string; steps?: string[] };
	scripture?: { title?: string; excerpts?: string[] };
	holyDays?: { name?: string; month?: number; rite?: string }[];
	prayers?: string[];
	blessings?: string[];
	saints?: { name?: string; legend?: string }[];
	afterlife?: string;
	clergy?: { greetFaithful?: string; greetStranger?: string };
	sins?: string[];
	observances?: string[];
	heresies?: { name?: string; claim?: string }[];
}

const few = (list: string[] | undefined, n = 6) => (list ?? []).filter((s) => typeof s === 'string' && s).slice(0, n);

export function importVoice(pack: RfCulturePack | undefined): VoicePack | undefined {
	const v = pack?.voice;
	if (!v?.greet?.length) return undefined;
	return {
		greet: few(v.greet),
		farewell: few(v.farewell, 4),
		agree: few(v.agree, 3),
		refuse: few(v.refuse, 3),
		praise: few(v.praise, 3),
		insults: few(v.insults, 3),
		proverbs: few(v.proverbs, 8),
		idioms: (v.idioms ?? []).flatMap((i) => (i.say && i.meaning ? [{ say: i.say, meaning: i.meaning }] : [])).slice(0, 6),
		gossip: few(v.gossip, 4),
		barks: Object.fromEntries(Object.entries(v.barks ?? {}).map(([k, list]) => [k, few(list, 5)])),
		stranger: v.honorifics?.stranger,
		taboos: few((pack?.customs?.taboos ?? []).map((t) => t.text ?? ''), 3),
	};
}

/** the rites most likely to be seen from the street come first */
const RITE_ORDER = ['birth', 'wedding', 'marriage', 'funeral', 'death', 'naming', 'coming'];

export function importLife(pack: RfCulturePack | undefined): CultureLife | undefined {
	if (!pack) return undefined;
	const rank = (id: string) => (RITE_ORDER.indexOf(id) + 1 || RITE_ORDER.length + 1);
	const life: CultureLife = {
		dishes: (pack.material?.cuisine?.dishes ?? []).flatMap((d) => (d.name ? [{ name: d.name, tag: d.tag ?? 'hearty', note: d.note }] : [])).slice(0, 5),
		drinks: few(pack.material?.cuisine?.drinks, 4),
		games: (pack.material?.games ?? []).flatMap((g) => (g.name && g.rule ? [{ name: g.name, rule: g.rule }] : [])).slice(0, 3),
		rites: (pack.customs?.rites ?? [])
			.flatMap((r) => (r.id && r.name && r.steps?.length ? [{ id: r.id, name: r.name, steps: few(r.steps, 6), song: r.song }] : []))
			.sort((a, b) => rank(a.id) - rank(b.id))
			.slice(0, 4),
		works: (pack.literature?.works ?? []).flatMap((w) => (w.title && w.lines?.length ? [{ title: w.title, author: w.author ?? 'Unknown', form: w.form ?? 'verse', lines: few(w.lines, 12), reveals: w.reveals }] : [])).slice(0, 4),
		phrases: (pack.lang?.phrases ?? []).flatMap((p) => (p.say && p.gloss ? [{ say: p.say, gloss: p.gloss.replace(/\s*\([^)]*\)\s*$/, ''), use: p.use ?? 'talk' }] : [])).slice(0, 10),
	};
	return Object.values(life).some((list) => list.length) ? life : undefined;
}

/** the words that go on shop boards and price tags, and what their music sounds like */
export function importTongue(pack: RfCulturePack | undefined): Pick<CultureDef, 'words' | 'numerals' | 'music'> {
	const lexicon = pack?.lang?.lexicon ?? [];
	const music = pack?.material?.music;
	return {
		words: lexicon.length ? Object.fromEntries(lexicon.filter((w) => w?.[0] && w[1]).map(([say, means]) => [means, say])) : undefined,
		numerals: pack?.lang?.numerals?.length === 10 ? pack.lang.numerals : undefined,
		music: music?.instruments?.length ? { instruments: few(music.instruments), scale: music.scale ?? '' } : undefined,
	};
}

export function importLaw(pack: RfCulturePack | undefined): Pick<CultureDef, 'goods' | 'crafts' | 'law' | 'taboos'> {
	const law = pack?.customs?.law;
	const entries = (law?.entries ?? []).flatMap((e) => (e.crime && e.punish ? [{ crime: e.crime, punish: e.punish, note: e.note ?? '' }] : []));
	return {
		crafts: (pack?.material?.crafts ?? []).flatMap((c) => (c.name && c.goods?.length ? [{ name: c.name, goods: few(c.goods), mark: c.mark ?? 'a mark of their own' }] : [])).slice(0, 5),
		goods: (pack?.material?.tradeGoods ?? []).flatMap((g) => (g.name && g.value ? [{ name: g.name, kind: g.kind ?? 'goods', value: g.value }] : [])).slice(0, 6),
		law: entries.length ? { judge: law?.judge, entries } : undefined,
		taboos: (pack?.customs?.taboos ?? []).flatMap((t) => (t.act && t.text ? [{ act: t.act, text: t.text, severity: t.severity ?? 1, rebuke: t.rebuke ?? 'We do not do that here.' }] : [])),
	};
}

export function importLore(lore: RfReligionLore | undefined) {
	if (!lore) return {};
	return {
		prayers: few(lore.prayers, 4),
		sins: few(lore.sins, 6),
		observances: few(lore.observances, 4),
		heresies: (lore.heresies ?? []).flatMap((h) => (h.name && h.claim ? [{ name: h.name, claim: h.claim }] : [])).slice(0, 3),
		blessings: few(lore.blessings, 4),
		saints: (lore.saints ?? []).flatMap((s) => (s.name && s.legend ? [{ name: s.name, legend: s.legend }] : [])).slice(0, 3),
		afterlife: lore.afterlife,
		liturgy: lore.liturgy?.name && lore.liturgy.steps?.length ? { name: lore.liturgy.name, steps: few(lore.liturgy.steps, 6) } : undefined,
		scripture: lore.scripture?.title && lore.scripture.excerpts?.length ? { title: lore.scripture.title, excerpts: few(lore.scripture.excerpts, 8) } : undefined,
		holyDays: (lore.holyDays ?? []).flatMap((d) => (d.name && d.rite && d.month != null ? [{ name: d.name, month: d.month, rite: d.rite }] : [])).slice(0, 4),
		clergy: lore.clergy ? { faithful: lore.clergy.greetFaithful, stranger: lore.clergy.greetStranger } : undefined,
	};
}
