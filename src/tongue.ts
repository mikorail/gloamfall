// A people's own words on their shop boards and price tags.
import type { CultureDef, Interact } from './types';

/** which of their words belongs over which door */
const SIGN: Record<string, string> = {
	inn: 'hearth',
	smith: 'sword',
	alch: 'water',
	temple: 'god',
	bank: 'gold',
	guild: 'kin',
	library: 'word',
	castle: 'ruler',
	mages: 'fire',
	thieves: 'night',
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** the word painted over a door of this kind, followed by their word for a hall */
export function signWord(culture: CultureDef | undefined, type: string): string | null {
	const first = culture?.words?.[SIGN[type] ?? ''];
	if (!first) return null;
	const hall = culture!.words!.hall;
	return cap(hall ? `${first} ${hall}` : first);
}

export function hangSigns(meta: Map<number, Interact>, culture: CultureDef | undefined) {
	for (const m of meta.values()) {
		const word = signWord(culture, m.type);
		if (word && m.label && !m.label.includes(' · ')) m.label = `${word} · ${m.label}`;
	}
}

/** a sum counted aloud in their numbers; null where they have none or the sum is past counting */
export function numeral(n: number, words: string[] | undefined): string | null {
	if (!words || words.length !== 10 || n < 1 || n >= 1000 || !Number.isInteger(n)) return null;
	if (n <= 10) return words[n - 1];
	const [ten, hundred] = [words[9], words[9] + words[9]];
	const part = (count: number, unit: string) => (count ? [count > 1 ? `${words[count - 1]} ${unit}` : unit] : []);
	return [...part(Math.floor(n / 100), hundred), ...part(Math.floor((n % 100) / 10), ten), ...(n % 10 ? [words[(n % 10) - 1]] : [])].join(' ');
}
