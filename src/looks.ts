import { hash } from './rng';
import type { Climate, OverworldData } from './types';

/** Landscape appearance of a place: finer grained than climate, taken from the world's biome when it has one. */
export type Look = 'meadow' | 'forest' | 'jungle' | 'savanna' | 'taiga' | 'moor' | 'highland' | 'frost' | 'mire' | 'ash' | 'desert' | 'crystal' | 'fungal';

export interface Palette {
	ground: number;
	foliage: number;
	foliage2: number;
	trunk: number;
	rock: number;
	/** snow caps, lava glow, crystal shine */
	accent: number;
	/** multiplies the ground and tree textures near the player */
	groundTint: number;
	leafTint: number;
	giant: GiantKind[];
}

export type GiantKind = 'tree' | 'acacia' | 'pine' | 'mushroom' | 'rock' | 'mesa' | 'crystal' | 'spire' | 'basalt' | 'tower' | 'chimney' | 'headframe' | 'mast' | 'pagoda' | 'greatdome' | 'pyramid' | 'watchtower' | 'ribs' | 'tents' | 'windmill' | 'lighthouse' | 'observatory' | 'wreckhull';

export const PALETTES: Record<Look, Palette> = {
	meadow: { ground: 0x5d8a3c, foliage: 0x3f7a32, foliage2: 0x6b9c3a, trunk: 0x5a4028, rock: 0x7d7a70, accent: 0xe8eef0, groundTint: 0xffffff, leafTint: 0xffffff, giant: ['tree', 'tree', 'rock'] },
	forest: { ground: 0x3f6b30, foliage: 0x23572a, foliage2: 0x3a7032, trunk: 0x4a3220, rock: 0x666a60, accent: 0xdfe8e0, groundTint: 0xb8d0a8, leafTint: 0xa8d8a0, giant: ['tree', 'tree', 'tree', 'rock'] },
	jungle: { ground: 0x2f6a2a, foliage: 0x12662c, foliage2: 0x58941e, trunk: 0x5c4a2c, rock: 0x5c6a52, accent: 0xd0f0c0, groundTint: 0x9cd888, leafTint: 0x80ff80, giant: ['tree', 'tree', 'mesa'] },
	savanna: { ground: 0xa89a48, foliage: 0x7d8c30, foliage2: 0xa0982c, trunk: 0x6a4a28, rock: 0x9a7850, accent: 0xf0e0b0, groundTint: 0xffe090, leafTint: 0xe8e070, giant: ['acacia', 'acacia', 'rock', 'mesa'] },
	taiga: { ground: 0x4c6248, foliage: 0x1f4a38, foliage2: 0x2e5c44, trunk: 0x3c2c20, rock: 0x72787c, accent: 0xf0f6ff, groundTint: 0xb0c4b8, leafTint: 0x90c0b0, giant: ['pine', 'pine', 'rock'] },
	moor: { ground: 0x6a6444, foliage: 0x5c5a38, foliage2: 0x7a5068, trunk: 0x3a2e24, rock: 0x62605a, accent: 0xc8c4b8, groundTint: 0xd0c0a0, leafTint: 0xc0a890, giant: ['rock', 'spire', 'rock'] },
	highland: { ground: 0x66745a, foliage: 0x2f5538, foliage2: 0x4a6a40, trunk: 0x44321f, rock: 0x84807a, accent: 0xf4f8ff, groundTint: 0xd0d0c0, leafTint: 0xc0d8c0, giant: ['rock', 'spire', 'pine'] },
	frost: { ground: 0xd4e2ec, foliage: 0x4a7078, foliage2: 0x9cc0cc, trunk: 0x4a4038, rock: 0x8898a8, accent: 0xffffff, groundTint: 0xe8f4ff, leafTint: 0xd8f0ff, giant: ['pine', 'crystal', 'spire'] },
	mire: { ground: 0x46503a, foliage: 0x42582e, foliage2: 0x6a7040, trunk: 0x2e261c, rock: 0x4c5448, accent: 0x9cffb0, groundTint: 0xa0b088, leafTint: 0xa8b878, giant: ['tree', 'mushroom', 'rock'] },
	ash: { ground: 0x40343a, foliage: 0x2a2422, foliage2: 0x4a342c, trunk: 0x201814, rock: 0x3a3034, accent: 0xff6a20, groundTint: 0xb09898, leafTint: 0x807070, giant: ['basalt', 'spire', 'basalt'] },
	desert: { ground: 0xd0ae6a, foliage: 0x6c7c34, foliage2: 0x8a9040, trunk: 0x7a5a34, rock: 0xb4784a, accent: 0xf6dca0, groundTint: 0xffffff, leafTint: 0xd8d090, giant: ['mesa', 'mesa', 'rock'] },
	crystal: { ground: 0x7a6c98, foliage: 0x9c80e0, foliage2: 0x60d8e8, trunk: 0x4a3c68, rock: 0x6a5c88, accent: 0xd8f8ff, groundTint: 0xd0b8ff, leafTint: 0xc0a0ff, giant: ['crystal', 'crystal', 'spire'] },
	fungal: { ground: 0x5c4868, foliage: 0xb0508c, foliage2: 0xd8884a, trunk: 0xd8ccb8, rock: 0x584c60, accent: 0xffd0f0, groundTint: 0xc8a8d8, leafTint: 0xff90d0, giant: ['mushroom', 'mushroom', 'rock'] },
};

// indices into Realmforge's BIOMES table
const BIOME_LOOK: Record<number, Look> = { 1: 'desert', 2: 'desert', 3: 'savanna', 4: 'meadow', 5: 'jungle', 6: 'forest', 7: 'jungle', 8: 'forest', 9: 'taiga', 10: 'frost', 11: 'frost', 12: 'mire', 13: 'ash', 14: 'crystal', 15: 'fungal', 16: 'ash' };
const CLIMATE_LOOKS: Record<Climate, Look[]> = {
	temperate: ['meadow', 'forest', 'meadow', 'savanna'],
	moor: ['moor'],
	highland: ['highland', 'taiga'],
	frost: ['frost', 'taiga'],
	mire: ['mire', 'fungal'],
	ash: ['ash'],
	desert: ['desert'],
};

export function lookAt(world: OverworldData, x: number, y: number, climate: Climate): Look {
	const biome = world.biomes?.[y * world.w + x];
	if (biome !== undefined && BIOME_LOOK[biome]) return BIOME_LOOK[biome];
	// generated worlds: vary by patches of a few cells
	const pool = CLIMATE_LOOKS[climate];
	return pool[hash(world.seed, 'look', x >> 2, y >> 2) % pool.length];
}
