import * as THREE from 'three';
import type { GenreId } from './limbs';
import { RNG, hash } from './rng';
import { TexCache } from './lru';

/**
 * No Man's Sky-style Combinatorial Procedural Creature & Planet Palette Generator.
 * Synthesizes thousands of unique 32x32 pixel creature sprites on the fly from seed
 * (body plan × head/crest × limb/wing × bioluminescent markings × harmonic color palette)
 * plus per-planet tint palettes (alien foliage, sky hue, mineral glow).
 */

const procCache = new TexCache(96);

export interface PlanetPalette {
	skyTint: number;
	foliageTint: number;
	groundTint: number;
	crystalTint: number;
	biomeLabel: string;
}

const BIOME_PALETTES: PlanetPalette[] = [
	{ skyTint: 0x9cc0e0, foliageTint: 0x4ca850, groundTint: 0x628c46, crystalTint: 0x9060ff, biomeLabel: 'Verdant Nordic Pine' },
	{ skyTint: 0xd8a880, foliageTint: 0xd05838, groundTint: 0xb87848, crystalTint: 0xffaa30, biomeLabel: 'Crimson Autumn Steppe' },
	{ skyTint: 0x70c8d8, foliageTint: 0x30b898, groundTint: 0x489888, crystalTint: 0x40f0ff, biomeLabel: 'Turquoise Spore-Tundra' },
	{ skyTint: 0x9878c8, foliageTint: 0xa048b8, groundTint: 0x604880, crystalTint: 0xff60e0, biomeLabel: 'Violet Bioluminescent Wilds' },
	{ skyTint: 0xc8d890, foliageTint: 0x98b838, groundTint: 0x8a9c48, crystalTint: 0xd8ff50, biomeLabel: 'Amber Highland Savannah' },
	{ skyTint: 0x586888, foliageTint: 0x385868, groundTint: 0x485460, crystalTint: 0x80c8ff, biomeLabel: 'Mist-Shrouded Fjord' },
];

export function planetPaletteFor(seed: number, planetIdx: number, genre: GenreId): PlanetPalette {
	if (genre === 'fantasy' && planetIdx === 0) return BIOME_PALETTES[0];
	const idx = Math.abs(hash(seed, planetIdx, genre)) % BIOME_PALETTES.length;
	return BIOME_PALETTES[idx];
}

function hslHex(h: number, s: number, l: number): string {
	return `hsl(${Math.round(((h % 360) + 360) % 360)},${Math.round(s)}%,${Math.round(l)}%)`;
}

/** Synthesize a unique No Man's Sky-style hi-res 64x64 outlined & shaded procedural creature texture */
export function proceduralCreatureTex(seed: number, genre: GenreId = 'fantasy'): THREE.CanvasTexture {
	const key = `nms_${genre}_${seed & 0xffff}`;
	const hit = procCache.get(key);
	if (hit) return hit;

	const rng = new RNG(hash('nms_mob', seed, genre));
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d')!;
	const P = (col: string, x: number, y: number, w = 1, h = 1) => {
		g.fillStyle = col;
		g.fillRect((x * 2) | 0, (y * 2) | 0, (w * 2) | 0, (h * 2) | 0);
	};

	// Genre-biased base hue
	const baseHue =
		genre === 'cyberpunk'
			? rng.pick([185, 295, 210, 330])
			: genre === 'biopunk'
				? rng.pick([110, 150, 285, 85])
				: genre === 'cosmic'
					? rng.pick([260, 280, 195, 315])
					: genre === 'wasteland'
						? rng.pick([28, 42, 75, 18])
						: rng.int(0, 359);

	const bodyCol = hslHex(baseHue, rng.int(35, 72), rng.int(30, 52));
	const lightCol = hslHex(baseHue, rng.int(35, 72), rng.int(48, 66));
	const darkCol = hslHex(baseHue, rng.int(35, 65), rng.int(16, 28));
	const bellyCol = hslHex(baseHue + rng.int(-30, 30), rng.int(25, 60), rng.int(58, 74));
	const glowCol = hslHex(baseHue + 150, 92, 65);

	const plan = rng.int(0, 8); // 9 distinct body plans: quadruped, biped-titan, winged-flyer, floating-jelly, arachnid, serpentine-wyrm, sky-manta, scarab-beetle, crystal-golem

	if (plan === 0) {
		P(bodyCol, 6, 13, 18, 10);
		P(lightCol, 7, 13, 12, 4);
		P(bellyCol, 8, 19, 14, 4);
		P(bodyCol, 19, 8, 9, 8);
		P(darkCol, 7, 23, 3, 7);
		P(darkCol, 12, 23, 3, 7);
		P(darkCol, 18, 23, 3, 7);
		P(darkCol, 22, 23, 3, 6);
		P(darkCol, 2, 13, 5, 3);
		P(glowCol, 25, 10, 2, 2);
		if (rng.chance(0.65)) {
			P(bellyCol, 20, 4, 2, 5);
			P(bellyCol, 24, 3, 2, 6);
		}
		if (rng.chance(0.5)) for (let x = 8; x <= 18; x += 3) P(glowCol, x, 10, 2, 3);
	} else if (plan === 1) {
		P(bodyCol, 10, 4, 12, 9);
		P(bodyCol, 7, 13, 18, 11);
		P(lightCol, 8, 13, 8, 8);
		P(bellyCol, 11, 15, 10, 7);
		P(darkCol, 3, 13, 4, 11);
		P(darkCol, 25, 13, 4, 11);
		P(darkCol, 9, 24, 5, 7);
		P(darkCol, 18, 24, 5, 7);
		P(glowCol, 12, 7, 2, 2);
		P(glowCol, 18, 7, 2, 2);
		if (rng.chance(0.55)) P(glowCol, 14, 16, 4, 4);
	} else if (plan === 2) {
		P(bodyCol, 12, 10, 8, 12);
		P(darkCol, 2, 6, 10, 11);
		P(darkCol, 20, 6, 10, 11);
		P(lightCol, 3, 7, 7, 5);
		P(lightCol, 22, 7, 7, 5);
		P(glowCol, 4, 9, 4, 4);
		P(glowCol, 24, 9, 4, 4);
		P(bellyCol, 13, 22, 6, 7);
		P(glowCol, 13, 12, 2, 2);
		P(glowCol, 17, 12, 2, 2);
	} else if (plan === 3) {
		P(bodyCol, 8, 5, 16, 14);
		P(lightCol, 9, 6, 10, 6);
		P(bellyCol, 11, 8, 10, 8);
		P(glowCol, 13, 10, 6, 4);
		for (let x = 9; x <= 21; x += 3) P(darkCol, x, 19, 2, rng.int(6, 11));
	} else if (plan === 4) {
		P(bodyCol, 9, 12, 14, 10);
		P(lightCol, 10, 12, 8, 5);
		P(bellyCol, 12, 14, 8, 6);
		P(glowCol, 13, 15, 2, 2);
		P(glowCol, 17, 15, 2, 2);
		for (let i = 0; i < 4; i++) {
			P(darkCol, 2 + i * 2, 10 + i * 4, 7, 2);
			P(darkCol, 23 - i * 2, 10 + i * 4, 7, 2);
		}
	} else if (plan === 5) {
		// Serpentine Wyrm / Sandworm / Leviathan
		P(bodyCol, 12, 4, 9, 9);
		P(lightCol, 13, 5, 5, 5);
		P(bodyCol, 9, 12, 11, 8);
		P(darkCol, 14, 19, 11, 7);
		P(bellyCol, 7, 24, 14, 6);
		P(glowCol, 14, 7, 2, 2);
		P(glowCol, 18, 7, 2, 2);
		for (let y = 6; y <= 22; y += 4) P(glowCol, 11, y, 2, 2);
	} else if (plan === 6) {
		// Tri-Winged Sky-Manta / Glider
		P(bodyCol, 11, 8, 10, 12);
		P(lightCol, 3, 10, 26, 5);
		P(darkCol, 1, 14, 30, 3);
		P(bellyCol, 14, 20, 4, 10);
		P(glowCol, 12, 11, 2, 2);
		P(glowCol, 18, 11, 2, 2);
	} else if (plan === 7) {
		// Colossal Horned Scarab / Armored Beetle
		P(darkCol, 6, 10, 20, 14);
		P(bodyCol, 8, 11, 16, 11);
		P(lightCol, 10, 12, 12, 5);
		P(bellyCol, 13, 4, 6, 7); // giant horn
		P(glowCol, 10, 15, 3, 2);
		P(glowCol, 19, 15, 3, 2);
		for (let x = 7; x <= 23; x += 5) P(darkCol, x, 24, 3, 5);
	} else {
		// Crystalline Golem / Floating Elemental Monolith
		P(bodyCol, 10, 3, 12, 18);
		P(lightCol, 12, 5, 6, 12);
		P(glowCol, 14, 9, 4, 6);
		P(darkCol, 4, 9, 5, 11);
		P(darkCol, 23, 9, 5, 11);
		P(bellyCol, 12, 23, 8, 6);
	}

	// Crisp 1px silhouette outline for sharp readability at all distances
	const img = g.getImageData(0, 0, 64, 64);
	const d = img.data;
	const cp = new Uint8ClampedArray(d);
	const aAt = (x: number, y: number) => (x < 0 || y < 0 || x >= 64 || y >= 64 ? 0 : cp[(y * 64 + x) * 4 + 3]);
	for (let y = 0; y < 64; y++) {
		for (let x = 0; x < 64; x++) {
			const idx = (y * 64 + x) * 4;
			if (cp[idx + 3] > 20) continue;
			if (aAt(x - 1, y) > 120 || aAt(x + 1, y) > 120 || aAt(x, y - 1) > 120 || aAt(x, y + 1) > 120) {
				d[idx] = 14;
				d[idx + 1] = 12;
				d[idx + 2] = 18;
				d[idx + 3] = 235;
			}
		}
	}
	g.putImageData(img, 0, 0);

	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	procCache.set(key, t);
	return t;
}

/** Genre-specific NPC / Crowd sprite pools so every genre looks unmistakably different! */
export const GENRE_CROWD_SPRITES: Record<GenreId, string[]> = {
	fantasy: ['villager', 'villager2', 'merchant', 'banker', 'mage_npc', 'priest', 'guard', 'tailor', 'tanner', 'bookseller', 'physician', 'farmer', 'miner', 'bard', 'noble_m', 'noble_f', 'knight', 'ranger', 'monk', 'alchemist', 'elven_mage', 'dwarf_smith'],
	mythic: ['monk', 'priest', 'noble_m', 'noble_f', 'knight', 'elven_mage', 'bard', 'merchant', 'villager', 'villager2', 'guard'],
	cyberpunk: ['cyborg_npc', 'netrunner', 'corp_exec', 'street_samurai', 'cyber_guard', 'alchemist', 'locksmith'],
	steampunk: ['steam_engineer', 'airship_captain', 'clockwork_guard', 'noble_m', 'noble_f', 'bookseller', 'locksmith', 'merchant', 'miner'],
	dieselpunk: ['steam_engineer', 'clockwork_guard', 'airship_captain', 'miner', 'guard', 'physician', 'merchant'],
	wasteland: ['wasteland_scav', 'raider_npc', 'vault_dweller', 'tanner', 'miner', 'farmer', 'physician'],
	solarpunk: ['solar_gardener', 'eco_architect', 'elven_mage', 'farmer', 'bookseller', 'bard', 'physician', 'alchemist'],
	biopunk: ['gene_splicer', 'chitin_guard', 'alchemist', 'physician', 'cultist', 'tanner'],
	twilight: ['blood_hunter', 'cultist', 'priest', 'knight', 'noble_m', 'noble_f', 'physician', 'guard'],
	cosmic: ['void_scholar', 'cultist', 'elven_mage', 'mage_npc', 'monk', 'blood_hunter'],
};
