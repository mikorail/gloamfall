// Multi-planet Wanderer universes: planets joined by rifts. The planet being played lives in S.world;
// the others wait here together with the simulation state tied to their places.
import type { CycleSimState } from './cyclesim';
import type { LivingWorldState } from './living_world';
import type { OverworldData } from './types';
import type { TreasureMap } from './underworld';
import type { WorldSimState } from './worldsim';

export interface RiftEnd {
	planet: number;
	settlementId: string;
}

export interface Rift {
	id: number;
	name: string;
	a: RiftEnd;
	b: RiftEnd;
}

export interface PlanetSnap {
	world: OverworldData;
	cycleSim?: CycleSimState;
	livingWorld?: LivingWorldState;
	hunters?: WorldSimState['hunters'];
	disasters?: WorldSimState['disasters'];
	treasureMaps?: TreasureMap[];
}

export interface Universe {
	current: number;
	names: string[];
	/** null at the index of the planet being played */
	planets: (PlanetSnap | null)[];
	rifts: Rift[];
}

/** rift ends on the current planet, with where each one leads */
export function riftsOn(u: Universe | undefined): { rift: Rift; here: RiftEnd; there: RiftEnd }[] {
	if (!u) return [];
	return u.rifts.flatMap((rift) =>
		[
			{ rift, here: rift.a, there: rift.b },
			{ rift, here: rift.b, there: rift.a },
		].filter((r) => r.here.planet === u.current),
	);
}
