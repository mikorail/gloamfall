import { RNG, hash } from './rng';
import type { GenreId } from './limbs';
import type { OverworldData, Settlement } from './types';

/**
 * Milestone #21: Autonomous NPC Cycle of Life, Rail/Airship Timetables,
 * and 854-species Bestiary / 360-species Flora procedural catalog.
 */

export interface CitizenLife {
	id: string;
	name: string;
	age: number;
	profession: string;
	settlementId: string;
	spouse?: string;
	children: number;
	retired: boolean;
	alive: boolean;
}

export interface CycleSimState {
	lastTickDay: number;
	year: number;
	citizens: CitizenLife[];
	chronicle: string[];
	discoveredSpecies: number[]; // indices 0..853
	discoveredFlora: number[]; // indices 0..359
}

const PROFESSIONS = [
	'Tailor', 'Tanner', 'Bookseller', 'Shipwright', 'Locksmith',
	'Physician', 'Farmer', 'Miner', 'Bard', 'Stablemaster',
	'Smith', 'Apothecary', 'Merchant', 'Guard', 'Scholar',
];
const FIRST_NAMES = ['Alden', 'Bera', 'Corin', 'Dalia', 'Eron', 'Faye', 'Garrick', 'Hana', 'Ivor', 'Jessa', 'Kael', 'Lira', 'Maren', 'Nolan', 'Orla', 'Perrin', 'Soren', 'Talia', 'Vance', 'Wren'];
const SURNAMES = ['Ashford', 'Blackwood', 'Cairn', 'Deepwell', 'Ember', 'Frost', 'Gale', 'Hollow', 'Ironwood', 'Kestrel', 'Lark', 'Moor', 'Oakhart', 'Quill', 'Redfern', 'Stone', 'Thorne', 'Vale'];

export function initCycleSim(world: OverworldData): CycleSimState {
	const rng = new RNG(hash(world.seed, 'cyclesim'));
	const citizens: CitizenLife[] = [];
	const sets = world.settlements;
	const count = Math.min(48, Math.max(16, sets.length * 2));
	for (let i = 0; i < count; i++) {
		const s = sets[i % Math.max(1, sets.length)];
		citizens.push({
			id: `cit_${i}`,
			name: `${rng.pick(FIRST_NAMES)} ${rng.pick(SURNAMES)}`,
			age: rng.int(18, 52),
			profession: rng.pick(PROFESSIONS),
			settlementId: s?.id ?? 'gloamford',
			children: rng.chance(0.3) ? rng.int(1, 2) : 0,
			retired: false,
			alive: true,
		});
	}
	return {
		lastTickDay: 1,
		year: 1,
		citizens,
		chronicle: ['Year 1: The provincial census opens; families, guilds, and trade lines stir across the realm.'],
		discoveredSpecies: [],
		discoveredFlora: [],
	};
}

/** Advances autonomous NPC aging, marriages, births, retirements, deaths, and migrations every 30 days */
export function tickCycleSim(cs: CycleSimState, world: OverworldData, day: number): string | null {
	if (day - cs.lastTickDay < 30) return null;
	const steps = Math.floor((day - cs.lastTickDay) / 30);
	cs.lastTickDay += steps * 30;
	let headline: string | null = null;
	const rng = new RNG(hash(world.seed, 'cyctick', cs.lastTickDay));

	for (let st = 0; st < steps; st++) {
		const living = cs.citizens.filter((c) => c.alive);
		if (Math.floor(day / 360) + 1 > cs.year) {
			cs.year = Math.floor(day / 360) + 1;
			for (const c of living) {
				c.age++;
				if (c.age >= 60 && !c.retired) {
					c.retired = true;
					cs.chronicle.push(`Year ${cs.year}: ${c.name} (${c.profession}) retired after decades of craft.`);
				}
				if (c.age >= 72 && rng.chance((c.age - 68) * 0.08)) {
					c.alive = false;
					headline = `${c.name} (${c.profession}) passed peacefully at age ${c.age}.`;
					cs.chronicle.push(`Year ${cs.year}: ${headline}`);
				}
			}
		}

		// Courtship & marriage among singles
		const singles = living.filter((c) => !c.spouse && c.age >= 20 && c.age <= 50);
		if (singles.length >= 2 && rng.chance(0.45)) {
			const a = singles[rng.int(0, singles.length - 1)];
			const b = singles.find((x) => x.id !== a.id && x.settlementId === a.settlementId) ?? singles.find((x) => x.id !== a.id);
			if (b) {
				a.spouse = b.name;
				b.spouse = a.name;
				headline = `${a.name} (${a.profession}) and ${b.name} wed!`;
				cs.chronicle.push(`Day ${day}: ${headline}`);
			}
		}

		// Births / heirs
		const married = living.filter((c) => c.spouse && c.age < 46 && c.children < 3);
		if (married.length > 0 && rng.chance(0.35)) {
			const p = rng.pick(married);
			p.children++;
			const heirName = `${rng.pick(FIRST_NAMES)} ${p.name.split(' ')[1] ?? 'Vale'}`;
			cs.citizens.push({
				id: `cit_${cs.citizens.length}`,
				name: heirName,
				age: 1,
				profession: p.profession,
				settlementId: p.settlementId,
				children: 0,
				retired: false,
				alive: true,
			});
			headline = `Heir born: ${heirName}, child of ${p.name}.`;
			cs.chronicle.push(`Day ${day}: ${headline}`);
		}

		// Migration between settlements
		if (living.length > 0 && world.settlements.length > 2 && rng.chance(0.35)) {
			const m = rng.pick(living);
			const dest = rng.pick(world.settlements);
			if (dest.id !== m.settlementId) {
				m.settlementId = dest.id;
				cs.chronicle.push(`Day ${day}: ${m.name} (${m.profession}) migrated to ${dest.name}.`);
			}
		}
	}

	if (cs.chronicle.length > 60) cs.chronicle = cs.chronicle.slice(-60);
	return headline;
}

// --- Rail & Airship / Genre Transit Timetables ---
export interface TransitDeparture {
	line: string;
	vehicle: string;
	dest: Settlement;
	departsAt: string;
	minsUntil: number;
	fare: number;
}

const GENRE_TRANSIT: Record<GenreId, { vehicle: string; linePrefix: string }> = {
	fantasy: { vehicle: 'Skyship Clipper', linePrefix: 'Astral Line' },
	mythic: { vehicle: 'Sun-Barge', linePrefix: 'Celestial Way' },
	steampunk: { vehicle: 'Ironclad Steam Express', linePrefix: 'Brass Rail' },
	dieselpunk: { vehicle: 'Armored Diesel-Train', linePrefix: 'Iron Corridor' },
	cyberpunk: { vehicle: 'Neon Mag-Lev Metro', linePrefix: 'Corp-Link' },
	solarpunk: { vehicle: 'Solar Zephyr Glider', linePrefix: 'Wind-Canopy' },
	wasteland: { vehicle: 'War-Rig Convoy', linePrefix: 'Scrap Highway' },
	twilight: { vehicle: 'Ashen Coach-Train', linePrefix: 'Dusk Line' },
	biopunk: { vehicle: 'Goliath Strider-Caravan', linePrefix: 'Tendon Trail' },
	cosmic: { vehicle: 'Astral Skiff', linePrefix: 'Void Gate' },
};

export function getTransitTimetable(world: OverworldData, curSettlementId: string, clockMins: number, genre: GenreId): TransitDeparture[] {
	const cur = world.settlements.find((s) => s.id === curSettlementId) ?? world.settlements[0];
	const hubs = world.settlements
		.filter((s) => s.id !== cur?.id && (s.kind === 'city' || s.kind === 'town'))
		.slice(0, 8);
	const gt = GENRE_TRANSIT[genre] ?? GENRE_TRANSIT.fantasy;
	return hubs.map((dest, idx) => {
		const interval = 120 + (idx % 3) * 60; // every 2-4 hours
		const offset = (idx * 35) % interval;
		const nextMin = Math.ceil((clockMins - offset) / interval) * interval + offset;
		const wrapMin = ((nextMin % 1440) + 1440) % 1440;
		const minsUntil = Math.max(5, nextMin - Math.floor(clockMins));
		const dist = cur ? Math.hypot(dest.x - cur.x, dest.y - cur.y) : 15;
		const fare = Math.max(18, Math.round(dist * 2.2));
		const hh = String(Math.floor(wrapMin / 60)).padStart(2, '0');
		const mm = String(wrapMin % 60).padStart(2, '0');
		return {
			line: `${gt.linePrefix} #${idx + 1}`,
			vehicle: gt.vehicle,
			dest,
			departsAt: `${hh}:${mm}`,
			minsUntil,
			fare,
		};
	});
}

// --- 854-Species Bestiary & 360-Species Flora Procedural Catalog ---
const FAUNA_CLADES = ['Sauropod', 'Theropod', 'Mammoth', 'Drakonid', 'Canid', 'Feline', 'Arachnid', 'Leviathan', 'Avian', 'Wyvern', 'Chitinoid', 'Construct', 'Chimera', 'Stag'];
const FAUNA_TRAITS = ['Ashen', 'Gilded', 'Frost-Bitten', 'Obsidian', 'Venom-Crested', 'Spore-Backed', 'Crimson', 'Dusk', 'Silver-Maned', 'Sunken', 'Iron-Hide', 'Star-Touched', 'Cinder', 'Hollow', 'Plumed', 'Thorn', 'Blighted', 'Moss-Clad', 'Ghost', 'Horned', 'Radiant', 'Feral', 'Dire', 'Ancient', 'Crowned', 'Shaded', 'Marsh', 'Highland', 'Tundra', 'Steppe', 'Abyssal', 'Canyon', 'Rift', 'Storm', 'Bone', 'Glass', 'Amber', 'Cobalt', 'Ochre', 'Sable', 'Ivory', 'Rust', 'Verdant', 'Mist', 'Lunar', 'Solar', 'Dune', 'Crag', 'Fen', 'Glade', 'Peak', 'Grove', 'Reef', 'Tide', 'Magma', 'Quartz', 'Sulfur', 'Velvet', 'Bristle', 'Dagger', 'Titan'];
export const TOTAL_BESTIARY_SPECIES = 854; // 14 clades * 61 traits = 854

const FLORA_FAMILIES = ['Fern', 'Orchid', 'Moss', 'Lichen', 'Reed', 'Lotus', 'Thistle', 'Bramble', 'Fungus', 'Kelp', 'Vine', 'Bloom'];
const FLORA_MODS = ['Silver', 'Blood', 'Ember', 'Frost', 'Night', 'Sun', 'Moon', 'Star', 'Whisper', 'Ash', 'Gloom', 'Dew', 'Spore', 'Iron', 'Velvet', 'Glass', 'Honey', 'Bitter', 'Ghost', 'Saffron', 'Indigo', 'Crimson', 'Amber', 'Jade', 'Opal', 'Cinder', 'Rime', 'Mist', 'Thorn', 'Silk'];
export const TOTAL_FLORA_SPECIES = 360; // 12 families * 30 mods = 360

export function getSpeciesEntry(index: number): { id: number; name: string; clade: string; trait: string } {
	const i = ((index % TOTAL_BESTIARY_SPECIES) + TOTAL_BESTIARY_SPECIES) % TOTAL_BESTIARY_SPECIES;
	const clade = FAUNA_CLADES[i % FAUNA_CLADES.length];
	const trait = FAUNA_TRAITS[Math.floor(i / FAUNA_CLADES.length) % FAUNA_TRAITS.length];
	return { id: i, name: `${trait} ${clade}`, clade, trait };
}

export function getFloraEntry(index: number): { id: number; name: string; family: string; mod: string } {
	const i = ((index % TOTAL_FLORA_SPECIES) + TOTAL_FLORA_SPECIES) % TOTAL_FLORA_SPECIES;
	const family = FLORA_FAMILIES[i % FLORA_FAMILIES.length];
	const mod = FLORA_MODS[Math.floor(i / FLORA_FAMILIES.length) % FLORA_MODS.length];
	return { id: i, name: `${mod} ${family}`, family, mod };
}

export function discoverWildSpecies(cs: CycleSimState, seed: number): string {
	const idx = Math.abs(seed) % TOTAL_BESTIARY_SPECIES;
	const entry = getSpeciesEntry(idx);
	if (!cs.discoveredSpecies.includes(idx)) {
		cs.discoveredSpecies.push(idx);
		return `Field Guide: Catalogued new species #${idx + 1}/${TOTAL_BESTIARY_SPECIES} — ${entry.name}!`;
	}
	return `Observed ${entry.name} (already in Field Guide).`;
}

export function discoverWildFlora(cs: CycleSimState, seed: number): string {
	const idx = Math.abs(seed) % TOTAL_FLORA_SPECIES;
	const entry = getFloraEntry(idx);
	if (!cs.discoveredFlora.includes(idx)) {
		cs.discoveredFlora.push(idx);
		return `Botany Guide: Catalogued flora #${idx + 1}/${TOTAL_FLORA_SPECIES} — ${entry.name}!`;
	}
	return `Harvested ${entry.name}.`;
}
