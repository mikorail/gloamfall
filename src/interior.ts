import { townName } from './npc';
import { S } from './state';
import { RNG, hash } from './rng';
import { T, type GameMap, type Settlement } from './types';
import { FIRST, LAST, localName, type NpcRole } from './npc';

export type InteriorType = 'inn' | 'smith' | 'alch' | 'guild' | 'mages' | 'thieves' | 'temple' | 'bank' | 'castle' | 'library' | 'house' | 'playerHouse';

export interface InteriorData {
	map: GameMap;
	exit: { x: number; y: number };
	npcs: { name: string; role: NpcRole; sprite: string; x: number; z: number; wander: boolean }[];
	label: string;
}

const LABELS: Record<InteriorType, string> = {
	inn: 'The Tavern & Inn',
	smith: 'Smithy',
	alch: 'Apothecary',
	guild: 'Fighters Guild',
	mages: 'Mages Guild',
	thieves: 'Thieves Guild Cellar',
	temple: 'Temple of the Dawn',
	bank: 'Province Bank',
	castle: 'Royal Throne Room',
	library: 'Grand Library & Bookseller',
	house: 'Townhouse',
	playerHouse: 'Your Residence',
};

export function genInterior(
	type: InteriorType,
	seedKey = '',
	kind: Settlement['kind'] = 'town',
	hour = 12,
	stormShelter = false,
): InteriorData {
	const isCastle = type === 'castle';
	const isGrandInn = type === 'inn' && (kind === 'city' || kind === 'town');
	const W = isCastle ? 19 : isGrandInn ? 17 : 13;
	const H = isCastle ? 15 : isGrandInn ? 13 : 9;
	const rng = new RNG(hash('interior', type, seedKey));
	const t = new Uint8Array(W * H).fill(T.WALL);
	const elev = new Float32Array(W * H);
	const ceil = new Float32Array(W * H).fill(isCastle ? 3.4 : isGrandInn ? 2.6 : 2.1);
	const at = (x: number, y: number) => y * W + x;
	for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) t[at(x, y)] = T.FLOOR;
	// Milestone #27: Multi-story vertical interiors — elevated 2nd-floor side balconies & stair ramps!
	if (isCastle || isGrandInn || type === 'mages' || type === 'library' || type === 'bank') {
		for (let y = 2; y <= H - 4; y++) {
			elev[at(1, y)] = 1.25;
			elev[at(W - 2, y)] = 1.25;
		}
		elev[at(1, H - 3)] = 0.65;
		elev[at(W - 2, H - 3)] = 0.65;
	}
	const ex = W >> 1;
	t[at(ex, H - 1)] = T.EXIT;

	const set = (x: number, y: number, tile: number = T.TABLE) => {
		if (x > 0 && y > 0 && x < W - 1 && y < H - 1) t[at(x, y)] = tile;
	};
	const taken = new Set<string>();
	const name = () => townName(`${S.settlementId}:${type}:${seedKey}:${rng.int(0, 999999)}`, taken);
	const npcs: InteriorData['npcs'] = [];
	const tier = kind === 'city' ? 3 : kind === 'town' ? 2 : kind === 'keep' ? 2 : 1;

	const placeCrowd = (count: number, role: NpcRole, sprites: string[], minZ = 4, maxZ = H - 3) => {
		for (let i = 0; i < count; i++) {
			for (let tries = 0; tries < 20; tries++) {
				const rx = rng.int(2, W - 3);
				const rz = rng.int(minZ, Math.max(minZ, maxZ));
				if (t[at(rx, rz)] === T.FLOOR && !npcs.some((n) => Math.hypot(n.x - (rx + 0.5), n.z - (rz + 0.5)) < 1.0)) {
					npcs.push({ name: name(), role, sprite: rng.pick(sprites), x: rx + 0.5, z: rz + 0.5, wander: true });
					break;
				}
			}
		}
	};

	if (type !== 'house' && type !== 'playerHouse' && type !== 'temple' && type !== 'castle') {
		for (let x = 3; x <= W - 4; x++) set(x, 3, T.TABLE);
	}

	if (type === 'inn') {
		npcs.push({ name: name(), role: 'inn', sprite: 'merchant', x: ex + 0.5, z: 2.5, wander: false });
		// Tavern tables
		for (const tx of [2, 3, W - 4, W - 3]) {
			set(tx, 5);
			if (H >= 12) set(tx, 8);
		}
		if (H >= 12) {
			set(ex - 1, 7);
			set(ex + 1, 7);
		}
		// Time-of-day & tier-scaled tavern crowds: packed at evening/night & during storms!
		const isNightPeak = hour >= 18 || hour < 2;
		const baseCrowd = isNightPeak
			? tier === 3
				? 11
				: tier === 2
					? 7
					: 4
			: tier === 3
				? 5
				: tier === 2
					? 3
					: 2;
		const total = baseCrowd + (stormShelter ? 3 : 0);
		placeCrowd(total, 'patron', ['villager', 'villager2', 'merchant', 'guard', 'mage_npc']);
	} else if (type === 'smith') {
		npcs.push({ name: name(), role: 'smith', sprite: 'merchant', x: ex + 0.5, z: 2.5, wander: false });
		for (const x of [2, 3, 4, W - 5, W - 4, W - 3]) set(x, 1);
		if (tier >= 2 && hour >= 8 && hour < 19) placeCrowd(tier, 'villager', ['villager', 'guard', 'merchant'], 5, H - 2);
	} else if (type === 'alch') {
		npcs.push({ name: name(), role: 'alch', sprite: 'merchant', x: ex + 0.5, z: 2.5, wander: false });
		for (let y = 2; y <= H - 3; y++) {
			set(1, y);
			set(W - 2, y);
		}
		if (tier >= 2 && hour >= 8 && hour < 19) placeCrowd(tier - 1, 'patron', ['mage_npc', 'villager2'], 5, H - 2);
	} else if (type === 'guild') {
		npcs.push({ name: name(), role: 'guild', sprite: 'guard', x: ex + 0.5, z: 2.5, wander: false });
		set(3, 6);
		set(W - 4, 6);
		placeCrowd(tier * 2, 'patron', ['guard', 'villager', 'bandit'], 4, H - 2);
	} else if (type === 'mages') {
		npcs.push({ name: name(), role: 'mages', sprite: 'mage_npc', x: ex + 0.5, z: 2.5, wander: false });
		set(2, 5);
		set(W - 3, 5);
		placeCrowd(tier * 2, 'patron', ['mage_npc', 'villager2'], 4, H - 2);
	} else if (type === 'thieves') {
		npcs.push({ name: name(), role: 'thieves', sprite: 'bandit', x: ex + 0.5, z: 2.5, wander: false });
		set(2, 6);
		set(W - 3, 6);
		const nightBonus = hour >= 20 || hour < 5 ? 3 : 1;
		placeCrowd(tier + nightBonus, 'patron', ['bandit', 'assassin', 'villager'], 4, H - 2);
	} else if (type === 'temple') {
		set(ex - 1, 2, T.ALTAR);
		set(ex, 2, T.ALTAR);
		set(ex + 1, 2, T.ALTAR);
		for (let x = 2; x <= 4; x++) {
			set(x, 5);
			set(W - 1 - x, 5);
		}
		npcs.push({ name: name(), role: 'temple', sprite: 'priest', x: ex + 0.5, z: 3.4, wander: false });
		placeCrowd(tier + 1, 'villager', ['priest', 'villager', 'villager2'], 5, H - 2);
	} else if (type === 'bank') {
		npcs.push({ name: name(), role: 'bank', sprite: 'banker', x: ex + 0.5, z: 2.5, wander: false });
		set(2, 6);
		set(W - 3, 6);
		npcs.push({ name: `Bank Guard ${name()}`, role: 'guard', sprite: 'guard', x: 2.5, z: 4.5, wander: false });
		if (tier >= 2) placeCrowd(tier, 'villager', ['merchant', 'banker', 'villager'], 5, H - 2);
	} else if (type === 'castle') {
		for (const y of [4, 7, 10]) {
			set(4, y, T.PILLAR);
			set(W - 5, y, T.PILLAR);
		}
		for (let y = 3; y < H - 1; y++) {
			set(ex - 1, y, T.CARPET);
			set(ex, y, T.CARPET);
			set(ex + 1, y, T.CARPET);
		}
		set(ex, 2, T.THRONE);
		set(ex - 3, 2, T.BANNER);
		set(ex + 3, 2, T.BANNER);
		npcs.push({ name: `Lord ${name()}`, role: 'ruler', sprite: 'noble_m', x: ex + 0.5, z: 3.5, wander: false });
		npcs.push({ name: `Sir ${name()}`, role: 'guard', sprite: 'knight', x: ex - 2.5, z: 4.5, wander: false });
		npcs.push({ name: `Sir ${name()}`, role: 'guard', sprite: 'knight', x: ex + 3.5, z: 4.5, wander: false });
		npcs.push({ name: `Guard ${name()}`, role: 'guard', sprite: 'guard', x: ex - 2.5, z: 9.5, wander: false });
		npcs.push({ name: `Guard ${name()}`, role: 'guard', sprite: 'guard', x: ex + 3.5, z: 9.5, wander: false });
		// Court nobles, steward, court mage, jester
		placeCrowd(tier === 3 ? 7 : 4, 'patron', ['noble_f', 'noble_m', 'elven_mage', 'jester', 'banker', 'mage_npc'], 5, H - 3);
	} else if (type === 'library') {
		npcs.push({ name: name(), role: 'bookseller', sprite: 'bookseller', x: ex + 0.5, z: 2.5, wander: false });
		for (let y = 2; y <= H - 3; y += 2) {
			set(1, y, T.BOOKSHELF);
			set(W - 2, y, T.BOOKSHELF);
		}
		set(4, 5, T.BOOKSHELF);
		set(W - 5, 5, T.BOOKSHELF);
		placeCrowd(tier + 2, 'patron', ['mage_npc', 'bookseller', 'physician', 'villager2'], 4, H - 2);
	} else if (type === 'house') {
		set(2, 2, T.BED);
		set(10, 2, T.BED);
		set(6, 4, T.TABLE);
		const homeCount = hour < 7 || hour >= 21 || stormShelter ? 2 : 1;
		placeCrowd(homeCount, 'villager', ['villager', 'villager2', 'tailor', 'tanner'], 4, H - 2);
	} else if (type === 'playerHouse') {
		set(2, 2, T.BED);
		set(6, 4, T.TABLE);
		set(10, 2, T.TABLE);
	}

	// Milestone #24 Multi-path level design: every building has cellar sewer hatch + interior wall torches + skylight rope/ladder
	if (W >= 13 && H >= 9) {
		t[at(2, H - 2)] = T.HATCH; // Basement / sewer entry route
		t[at(W - 3, 2)] = T.LADDER; // Rooftop skylight / rafters route
		t[at(2, 4)] = T.TORCH;
		t[at(W - 3, 4)] = T.TORCH;
	}

	const map: GameMap = { w: W, h: H, t, elev, ceil, kind: 'interior', theme: 'interior', explored: new Uint8Array(W * H).fill(1) };
	return { map, exit: { x: ex, y: H - 1 }, npcs, label: LABELS[type] };
}
