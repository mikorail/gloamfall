import { nextUid } from './items';
import { RNG, hash } from './rng';
import type { Climate, Item } from './types';

export interface DeepCreature {
	id: string;
	name: string;
	era: 'Living' | 'Pleistocene' | 'Mesozoic' | 'Paleozoic';
	climate: Climate[];
	baseType: string; // sprite/stat template
	scale: number;
	hpMult: number;
	dmgMult: number;
	tameable: boolean;
	desc: string;
}

export const DEEP_BESTIARY: DeepCreature[] = [
	{ id: 'mammoth', name: 'Woolly Mammoth', era: 'Pleistocene', climate: ['frost', 'highland'], baseType: 'ogre', scale: 1.75, hpMult: 1.5, dmgMult: 1.3, tameable: true, desc: 'Shaggy Ice Age titan of the frozen steppes.' },
	{ id: 'smilodon', name: 'Sabretooth Cat', era: 'Pleistocene', climate: ['frost', 'temperate', 'highland'], baseType: 'wolf', scale: 1.35, hpMult: 1.4, dmgMult: 1.5, tameable: true, desc: 'Pleistocene ambush predator with twin ivory blades.' },
	{ id: 'rex', name: 'Tyrannosaur', era: 'Mesozoic', climate: ['mire', 'temperate', 'ash', 'desert'], baseType: 'ogre', scale: 2.05, hpMult: 1.9, dmgMult: 1.7, tameable: false, desc: 'Late Cretaceous apex predator (~68 million years ago).' },
	{ id: 'raptor', name: 'Deinonychus', era: 'Mesozoic', climate: ['temperate', 'moor', 'ash'], baseType: 'wolf', scale: 1.25, hpMult: 1.25, dmgMult: 1.4, tameable: true, desc: 'Pack-hunting sickle-clawed dinosaur.' },
	{ id: 'arthro', name: 'Giant Arthropleura', era: 'Paleozoic', climate: ['mire', 'moor'], baseType: 'spider', scale: 1.55, hpMult: 1.4, dmgMult: 1.2, tameable: true, desc: 'Carboniferous armored millipede two metres long.' },
	{ id: 'direbear', name: 'Short-Faced Bear', era: 'Pleistocene', climate: ['frost', 'temperate'], baseType: 'ogre', scale: 1.45, hpMult: 1.4, dmgMult: 1.35, tameable: true, desc: 'Towering Pleistocene omnivore.' },
	{ id: 'stag', name: 'Irish Elk', era: 'Pleistocene', climate: ['temperate', 'moor', 'highland'], baseType: 'wolf', scale: 1.4, hpMult: 1.1, dmgMult: 0.9, tameable: true, desc: 'Massive antlered deer of ancient meadows.' },
	{ id: 'trilo', name: 'Abyssal Trilobite', era: 'Paleozoic', climate: ['mire'], baseType: 'spider', scale: 1.1, hpMult: 1.1, dmgMult: 1.0, tameable: true, desc: 'Cambrian sea-floor arthropod.' },
];

export interface FloraSpec {
	name: string;
	climate: Climate[];
	kind: 'ingredient' | 'reagent';
	foodTag?: Item['foodTag'];
	reagentId?: string;
	value: number;
}

export const FLORA_CATALOG: FloraSpec[] = [
	{ name: 'Wild Morel', climate: ['temperate', 'moor'], kind: 'ingredient', foodTag: 'hearty', value: 11 },
	{ name: 'Frostberry', climate: ['frost', 'highland'], kind: 'ingredient', foodTag: 'rime', value: 14 },
	{ name: 'Marsh Lotus', climate: ['mire'], kind: 'ingredient', foodTag: 'mending', value: 16 },
	{ name: 'Cinder Fig', climate: ['ash', 'desert'], kind: 'ingredient', foodTag: 'ember', value: 15 },
	{ name: 'Silverleaf Sprig', climate: ['temperate', 'highland', 'frost'], kind: 'reagent', reagentId: 'silverleaf', value: 14 },
	{ name: 'Nightshade Blossom', climate: ['mire', 'moor', 'ash', 'desert'], kind: 'reagent', reagentId: 'nightshade', value: 18 },
	{ name: 'Bloodmoss Clump', climate: ['temperate', 'mire', 'moor'], kind: 'reagent', reagentId: 'bloodmoss', value: 13 },
	{ name: 'Skyfeather Fern', climate: ['highland', 'frost'], kind: 'reagent', reagentId: 'skyfeather', value: 22 },
];

export function forageFlora(seed: number, x: number, z: number, climate: Climate): { item: Item; fossil?: Item } {
	const rng = new RNG(hash(seed, 'forage', Math.floor(x), Math.floor(z)));
	const pool = FLORA_CATALOG.filter((f) => f.climate.includes(climate));
	const pick = rng.pick(pool.length ? pool : FLORA_CATALOG);
	const item: Item =
		pick.kind === 'reagent'
			? { uid: nextUid(), kind: 'reagent', name: pick.name, value: pick.value, weight: 0.2, tier: 0, reagentId: pick.reagentId }
			: { uid: nextUid(), kind: 'ingredient', name: pick.name, value: pick.value, weight: 0.3, tier: 0, foodTag: pick.foodTag };

	let fossil: Item | undefined;
	if (rng.chance(0.18)) {
		const dc = rng.pick(DEEP_BESTIARY);
		fossil = {
			uid: nextUid(),
			kind: 'relic',
			name: `Fossilized ${dc.name} (${dc.era})`,
			value: 85 + (dc.era === 'Paleozoic' ? 60 : dc.era === 'Mesozoic' ? 40 : 20),
			weight: 1.2,
			tier: 2,
		};
	}
	return { item, fossil };
}

export function fellTreeWood(climate: Climate): Item {
	const woods: Record<Climate, string> = {
		temperate: 'Heartwood Oak Log',
		moor: 'Bog-Cedar Timber',
		highland: 'Ironpine Log',
		frost: 'Frostbirch Timber',
		mire: 'Cypress Log',
		ash: 'Charred Ashwood',
		desert: 'Ironwood Acacia',
	};
	return { uid: nextUid(), kind: 'reagent', name: woods[climate], value: 18, weight: 2.5, tier: 0, reagentId: 'emberroot' };
}

export function pickDeepCreature(rng: RNG, climate: Climate): DeepCreature | null {
	if (!rng.chance(0.32)) return null;
	const pool = DEEP_BESTIARY.filter((c) => c.climate.includes(climate));
	return pool.length ? rng.pick(pool) : rng.pick(DEEP_BESTIARY);
}
