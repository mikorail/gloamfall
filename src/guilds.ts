// What the guilds are called in each town: by its people's tradition and its own name, fixed per town.
import { hash } from './rng';
import { S } from './state';
import type { Settlement } from './types';

type Kind = 'guild' | 'mages' | 'thieves';

/** naming traditions, each with fighters, mages and thieves patterns; {t} is the town */
const STYLES: Record<string, Record<Kind, string[]>> = {
	north: {
		guild: ['the Shieldhall of {t}', 'the {t} Sword-Brothers', 'the Oathbound of {t}'],
		mages: ['the Rune-House of {t}', 'the Seers of {t}', 'the Galdr Circle'],
		thieves: ['the Night Ravens', 'the Wolf-Kin Cellar', 'the Ash-Hands'],
	},
	east: {
		guild: ['the {t} Hall of Blades', 'the Iron Lotus Company', 'the Banner Guard of {t}'],
		mages: ['the Jade Academy of {t}', 'the Hall of Ten Thousand Scrolls', 'the Cloud Sages'],
		thieves: ['the Silk Shadows', 'the Ninth Lantern', 'the Paper Masks'],
	},
	south: {
		guild: ['the Spear Lodge of {t}', 'the {t} Shield-Bearers', 'the Lion Company'],
		mages: ['the House of Diviners', 'the {t} Circle of Bones', 'the Rain-Callers'],
		thieves: ['the Market Ghosts', 'the Hyena Den', 'the Quiet Feet'],
	},
	desert: {
		guild: ['the Caravan Blades of {t}', 'the Sand Lancers', 'the House of the Scimitar'],
		mages: ['the House of Wisdom of {t}', 'the Star-Readers', 'the Djinn Binders'],
		thieves: ['the Brothers of the Veil', 'the Souk Rats', 'the Scorpion Court'],
	},
	sun: {
		guild: ['the Jaguar Warriors of {t}', 'the Eagle Lodge', 'the Obsidian Order'],
		mages: ['the Temple of Counted Days', 'the {t} Feathered Seers', 'the Mirror-Smoke Circle'],
		thieves: ['the Night Wind', 'the Cave of Masks', 'the Hummingbird Hands'],
	},
	classic: {
		guild: ['the {t} Legion Hall', 'the Company of the Bronze Shield', 'the Fighters Guild of {t}'],
		mages: ['the {t} Lyceum', 'the College of Arcana', 'the Mages Guild of {t}'],
		thieves: ['the Crooked Cellar', 'the Gentlemen of the Gutter', 'the Thieves Guild of {t}'],
	},
};

const SPHERE: Record<string, keyof typeof STYLES> = {
	norse: 'north', celtic: 'north', slavic: 'north', inuit: 'north', steppe: 'north',
	sinic: 'east', japonic: 'east', indic: 'east',
	bantu: 'south', yoruba: 'south', mande: 'south', ethiopic: 'south', polynesian: 'south', sea: 'south',
	arabic: 'desert', persian: 'desert',
	nahua: 'sun', maya: 'sun', andean: 'sun',
	latin: 'classic', hellenic: 'classic',
};

const FALLBACK: Record<Kind, string> = { guild: 'Fighters Guild', mages: 'Mages Guild', thieves: 'Thieves Guild' };

/** the local name of a guild in a town; worlds without cultures keep the plain names */
export function guildName(kind: Kind, set?: Settlement): string {
	if (!set || !S.world?.importedFrom) return FALLBACK[kind];
	const culture = S.world.cultures.find((c) => c.id === set.cultureId);
	const style = STYLES[SPHERE[culture?.sphere ?? ''] ?? 'classic'];
	const list = style[kind];
	const name = list[(hash('guildname', set.id, kind) >>> 0) % list.length].replace('{t}', set.name);
	return name.charAt(0).toUpperCase() + name.slice(1);
}

/** the same, for the guild of the town the player is in */
export const localGuild = (kind: Kind) => guildName(kind, S.world?.settlements.find((s) => s.id === S.settlementId));
