import { RNG, hash } from './rng';
import type { CultureDef, OverworldData, ReligionDef, Settlement, StateDef, WorldArtifact, WorldPerson } from './types';

export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';

const NATIVE_CULTURES: CultureDef[] = [
	{
		id: 0,
		name: 'Heartlander',
		species: 'human',
		food: ['hearth bread', 'roast venison', 'honeyed turnip', 'barley ale'],
		dress: 'wool tunics and fur-trimmed cloaks',
		values: 'oaths, craftsmanship, and hospitality',
		architecture: 'half-timbered stone halls',
		crafts: [{ name: 'Smithing', goods: ['blades', 'tools'], mark: 'a struck oak leaf' }, { name: 'Leatherwork', goods: ['boots'], mark: 'double stitching' }],
		months: ['Frostwane', 'Thawtide', 'Sowing', 'Rainmonth', 'Bloomtide', 'Highsun', 'Suncrest', 'Reaping', 'Emberfall', 'Leaffall', 'Dimming', 'Longnight'],
		feasts: [
			{ name: 'Turning-Year Festival', kind: 'renewal', month: 0, text: 'Lanterns line the square as citizens toast the turning year.' },
			{ name: 'First Planting', kind: 'harvest', month: 2, text: 'Bakers share warm seed-loaves at dawn.' },
			{ name: 'High Summer Vigil', kind: 'solstice', month: 5, text: 'Bonfires burn until sunrise to ward off the deep dark.' },
			{ name: 'Hearth Harvest Feast', kind: 'harvest', month: 8, text: 'Long tables groan with autumn venison and cider.' },
			{ name: 'Longnight Gifting', kind: 'winter', month: 11, text: 'Gifts and song brighten the longest nights.' },
		],
		given: ['Aldric', 'Bryn', 'Cedra', 'Doran', 'Elsa', 'Fenwick', 'Gilda', 'Isolde', 'Osric', 'Rowan'],
	},
	{
		id: 1,
		name: 'Rimeborn',
		species: 'human',
		food: ['smoked char', 'pine-needle broth', 'rye hardtack', 'spiced mead'],
		dress: 'wolf-pelt mantles and braided iron',
		values: 'endurance, ancestry, and fierce kin',
		architecture: 'steep-roofed timber longhouses',
		crafts: [{ name: 'Shield making', goods: ['shields'], mark: 'a painted wolf' }, { name: 'Fur trapping', goods: ['caps', 'mittens'], mark: 'a knot of red thread' }],
		months: ['Icebreak', 'Wolfmoon', 'Thaw', 'Meltwater', 'Highsun', 'Berries', 'Reaping', 'Firstfrost', 'Gale', 'Deepcold', 'Longnight', 'Yule'],
		feasts: [
			{ name: 'Thaw-Breaking', kind: 'renewal', month: 2, text: 'Horns sound from the watchtowers as the ice cracks.' },
			{ name: 'Midsummer Mead-Oath', kind: 'solstice', month: 5, text: 'Warriors swear new oaths over steaming horns of mead.' },
			{ name: 'Yule Hearth', kind: 'winter', month: 11, text: 'Great pine logs burn for three days in every hall.' },
		],
		given: ['Torvald', 'Astrid', 'Hakon', 'Sigrid', 'Ulric', 'Freya', 'Bjorn', 'Ingrid'],
	},
	{
		id: 2,
		name: 'Ashlander',
		species: 'human',
		food: ['charred flatbread', 'ember-spiced stew', 'dried figs', 'salted goat'],
		dress: 'ochre silk wraps and bronze masks',
		values: 'scholarship, trade, and stoic grit',
		architecture: 'domed basalt and red brick',
		crafts: [{ name: 'Obsidian carving', goods: ['blades'], mark: 'a smoke-dark edge' }, { name: 'Gold smithing', goods: ['rings'], mark: 'a tiny sun' }],
		months: ['Cinder', 'Redwind', 'Saffron', 'Drywell', 'Scorch', 'Mirage', 'Duskfire', 'Amber', 'Ashfall', 'Obsidian', 'Quiet', 'Emberwake'],
		feasts: [
			{ name: 'Saffron Fair', kind: 'trade', month: 2, text: 'Caravans unpack silk, spice, and rare reagents.' },
			{ name: 'Emberwake', kind: 'solstice', month: 11, text: 'Censers fill the avenues with myrrh and firelight.' },
		],
		given: ['Zarek', 'Nadia', 'Tariq', 'Soraya', 'Kael', 'Leila', 'Malik', 'Samira'],
	},
	{
		id: 3,
		name: 'Fenfolk',
		species: 'human',
		food: ['eel pie', 'marsh lotus', 'bog-berry wine', 'reed cakes'],
		dress: 'waxed linen cloaks and reed hats',
		values: 'cunning, lore, and quiet survival',
		architecture: 'stilted cedar and mossy stone',
		crafts: [{ name: 'Bow making', goods: ['recurve bows'], mark: 'a cedar-bark grip' }, { name: 'Weaving', goods: ['cloaks'], mark: 'a green hem' }],
		months: ['Mist', 'Silt', 'Reeds', 'Flood', 'Frogspawn', 'Lily', 'Peat', 'Lantern', 'Fog', 'Rime-Fen', 'Stillwater', 'Darkmarsh'],
		feasts: [
			{ name: 'Lantern-Float', kind: 'renewal', month: 7, text: 'Hundreds of reed lanterns drift down the dark canals.' },
			{ name: 'Stillwater Vigil', kind: 'winter', month: 10, text: 'Elders recite the names of drowned kings.' },
		],
		given: ['Mirella', 'Corvus', 'Vesper', 'Lorn', 'Sela', 'Pell', 'Wynn', 'Tamsin'],
	},
];

const NATIVE_RELIGIONS: ReligionDef[] = [
	{ id: 0, name: 'Church of the Dawn', deity: 'Aurelia the Dawnbringer', doctrine: 'healing, light, and vigilance against undeath' },
	{ id: 1, name: 'Old Hearth Faith', deity: 'The Ancestor Spirits', doctrine: 'oaths, memory, and reverence for the elders' },
	{ id: 2, name: 'Ashen Covenant', deity: 'Solis the Forgemaster', doctrine: 'craft, trial by fire, and arcane discipline' },
];

export function defaultWorldCulturePack(seed: number, settlements: Settlement[]): {
	cultures: CultureDef[];
	religions: ReligionDef[];
	states: StateDef[];
	people: WorldPerson[];
	artifacts: WorldArtifact[];
} {
	const rng = new RNG(hash(seed, 'cultpack'));
	const states: StateDef[] = [
		{ id: 1, name: 'Kingdom of Gloamshire', form: 'Kingdom', ruler: 'Lord Oswin of Gloamford', culture: 0, religion: 0, wars: [2] },
		{ id: 2, name: 'Rimefell Jarldom', form: 'Jarldom', ruler: 'Jarl Torvald', culture: 1, religion: 1, wars: [1] },
		{ id: 3, name: 'Ashmarch Concordat', form: 'Republic', ruler: 'Archon Zarek', culture: 2, religion: 2, wars: [] },
		{ id: 4, name: 'Sunken Weald League', form: 'League', ruler: 'Elder Mirella', culture: 3, religion: 1, wars: [] },
	];

	const roles = ['hero', 'magician', 'priest', 'merchant', 'scholar', 'artist', 'ranger'];
	const traits = ['Bold', 'Shrewd', 'Pious', 'Restless', 'Generous', 'Stoic', 'Curious', 'Grim'];
	const people: WorldPerson[] = [];

	// Generate notable residents for the top 45 settlements
	for (const s of settlements.slice(0, 45)) {
		const cid = s.climate === 'frost' ? 1 : s.climate === 'ash' ? 2 : s.climate === 'mire' ? 3 : 0;
		s.cultureId = cid;
		s.culture = NATIVE_CULTURES[cid].name;
		s.religionId = cid % NATIVE_RELIGIONS.length;
		s.stateId = cid + 1;
		const cu = NATIVE_CULTURES[cid];
		const count = s.kind === 'city' ? 4 : s.kind === 'town' ? 2 : 1;
		for (let i = 0; i < count; i++) {
			const fn = rng.pick(cu.given);
			const ln = rng.pick(['Ashby', 'Vane', 'Hale', 'Thorne', 'Keld', 'Marsh', 'Frost', 'Cinder']);
			const role = i === 0 && (s.kind === 'city' || s.kind === 'keep') ? 'ruler' : rng.pick(roles);
			const t1 = rng.pick(traits);
			const t2 = rng.pick(traits.filter((x) => x !== t1));
			const name = `${fn} ${ln}`;
			people.push({
				id: `np_${s.id}_${i}`,
				name,
				role,
				title: role === 'ruler' ? `Lord of ${s.name}` : `${role[0].toUpperCase() + role.slice(1)} of ${s.name}`,
				settlementId: s.id,
				cultureId: cid,
				religionId: s.religionId,
				traits: [t1, t2],
				renown: rng.int(12, 95),
				look: `clad in ${cu.dress}`,
				bio: `${name} (${cu.name}), ${t1.toLowerCase()} and ${t2.toLowerCase()}, known across ${s.region}.`,
				alive: true,
			});
		}
	}

	const artifacts: WorldArtifact[] = [
		{ id: 'art_1', name: 'Crown of Saint Orrin', kind: 'relic', lore: 'Worn by the first warden of Gloamshire.', stat: 'end', val: 4, dungeonId: 'crypt' },
		{ id: 'art_2', name: 'Amulet of the Ashmarch', kind: 'relic', lore: 'Forged in volcanic glass by the Ashen Choir.', stat: 'int', val: 4, dungeonId: 'forge' },
		{ id: 'art_3', name: 'Signet of Rimefell', kind: 'relic', lore: 'Carved from glacial sapphire.', stat: 'str', val: 4, dungeonId: 'glacier' },
	];

	return { cultures: NATIVE_CULTURES, religions: NATIVE_RELIGIONS, states, people, artifacts };
}

export function cultureOf(world: OverworldData, s?: Settlement): CultureDef {
	if (s?.cultureId != null) {
		const hit = world.cultures?.find((c) => c.id === s.cultureId);
		if (hit) return hit;
	}
	return world.cultures?.[0] ?? NATIVE_CULTURES[0];
}

export function localCalendar(world: OverworldData, s: Settlement | undefined, day: number): {
	year: number;
	monthIdx: number;
	monthName: string;
	dom: number;
	season: Season;
	text: string;
	feast: { name: string; kind: string; text: string } | null;
} {
	const cu = cultureOf(world, s);
	const d0 = Math.max(0, day - 1);
	const year = 405 + Math.floor(d0 / 360);
	const doy = d0 % 360;
	const monthIdx = Math.floor(doy / 30);
	const dom = (doy % 30) + 1;
	const season: Season = monthIdx < 3 ? 'Winter' : monthIdx < 6 ? 'Spring' : monthIdx < 9 ? 'Summer' : 'Autumn';
	const monthName = cu.months?.[monthIdx] ?? NATIVE_CULTURES[0].months[monthIdx];

	let feast: { name: string; kind: string; text: string } | null = null;
	for (const f of cu.feasts ?? []) {
		if (f.month === monthIdx) {
			const fDay = (hash(world.seed, cu.id, f.name) % 24) + 2;
			if (dom === fDay || (dom === 1 && monthIdx === 0 && f.month === 0)) {
				const realm = world.states?.find((x) => x.id === s?.stateId)?.name ?? world.name;
				const text = (f.text || `Citizens gather to celebrate ${f.name}!`).replaceAll('{town}', s?.name ?? 'town').replaceAll('{realm}', realm);
				feast = { name: f.name, kind: f.kind, text };
				break;
			}
		}
	}
	return { year, monthIdx, monthName, dom, season, text: `${dom} ${monthName} (${season})`, feast };
}
