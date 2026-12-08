// The daily culture of a place: its words, its table, its holy days and the rites seen in its streets.
import { cultureOf, localCalendar } from './culture';
import { hash } from './rng';
import { S } from './state';
import type { CultureDef, CultureRite, Item, Settlement } from './types';

export const localTown = () => S.world.settlements.find((s) => s.id === S.settlementId);
export const localCulture = () => cultureOf(S.world, localTown());
export const localFaith = () => S.world.religions.find((r) => r.id === localTown()?.religionId);

// ---------- phrasebook ----------
export const learned = (c: CultureDef) => S.phrases?.[c.id] ?? [];

/** the next phrase of theirs the player does not know yet, now remembered */
export function learnPhrase(c: CultureDef) {
	const known = learned(c);
	const next = c.life?.phrases.find((p) => !known.includes(p.say));
	if (next) (S.phrases ??= {})[c.id] = [...known, next.say];
	return next ?? null;
}

/** share taken off local prices for speaking some of the language */
export const phraseDiscount = (c: CultureDef) => Math.min(0.15, learned(c).length * 0.025);

// ---------- table ----------
const TAGS = ['hearty', 'spry', 'thick', 'mending', 'keen', 'ember', 'rime'] as const;
type Tag = (typeof TAGS)[number];
const BUFFS: Record<Tag, NonNullable<Item['buff']>> = {
	hearty: { kind: 'shield', power: 5, dur: 160 },
	spry: { kind: 'speed', power: 4, dur: 160 },
	thick: { kind: 'shield', power: 7, dur: 160 },
	mending: { kind: 'cure', power: 1, dur: 10 },
	keen: { kind: 'str', power: 4, dur: 160 },
	ember: { kind: 'str', power: 5, dur: 160 },
	rime: { kind: 'shield', power: 4, dur: 160 },
};

/** dishes the local inn serves, ready to be bought (give each a uid when it is) */
export function localDishes(c: CultureDef): { item: Omit<Item, 'uid'>; note: string }[] {
	return (c.life?.dishes ?? []).map((d) => {
		const tag: Tag = TAGS.find((t) => t === d.tag) ?? 'hearty';
		return {
			item: { kind: 'dish', name: d.name, value: 18 + (hash(d.name) % 12), weight: 0.5, tier: 1, heal: tag === 'mending' || tag === 'hearty' ? 38 : 22, mana: tag === 'rime' ? 30 : 8, foodTag: tag, buff: BUFFS[tag] },
			note: d.note ?? `A ${c.name} table dish.`,
		};
	});
}

// ---------- holy days and rites ----------
/** the day of their month on which a holy day falls */
const holyDom = (name: string) => (hash(S.world.seed, 'holy', name) % 24) + 2;

export function holyDayToday() {
	const faith = localFaith();
	if (!faith?.holyDays?.length) return null;
	const cal = localCalendar(S.world, localTown(), S.day);
	return faith.holyDays.find((d) => d.month % 12 === cal.monthIdx && holyDom(d.name) === cal.dom) ?? null;
}

export const attendedKey = (name: string) => `${S.settlementId}:${S.day}:${name}`;
export const hasAttended = (name: string) => !!S.attended?.includes(attendedKey(name));
export function markAttended(name: string) {
	S.attended = [...(S.attended ?? []).slice(-60), attendedKey(name)];
}

/** the rite being held in this town today, if any: about one day in three */
export function riteToday(town: Settlement): CultureRite | null {
	const rites = cultureOf(S.world, town).life?.rites;
	if (!rites?.length || town.lawless) return null;
	const roll = hash(S.world.seed, 'rite', town.id, S.day);
	return roll % 3 === 0 ? rites[(roll >>> 4) % rites.length] : null;
}
