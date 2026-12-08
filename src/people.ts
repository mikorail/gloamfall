import type { OverworldData, WorldPerson } from './types';

export type CompOrder = 'follow' | 'stay' | 'guard' | 'passive';

export interface Companion {
	id: string;
	name: string;
	title: string;
	bio: string;
	spriteName: string;
	lvl: number;
	xp: number;
	hp: number;
	maxHp: number;
	dmg: [number, number];
	loyalty: number; // 0..100
	order: CompOrder;
	kills: number;
}

export function settlementNotables(world: OverworldData, settlementId: string): WorldPerson[] {
	return (world.people ?? []).filter((p) => p.alive && p.settlementId === settlementId);
}

export function makeCompanion(name: string, title: string, bio: string, spriteName: string, lvl: number): Companion {
	const maxHp = 28 + lvl * 10;
	return {
		id: `comp_${name}_${Date.now() % 10000}`,
		name,
		title,
		bio,
		spriteName,
		lvl,
		xp: 0,
		hp: maxHp,
		maxHp,
		dmg: [4 + lvl * 2, 8 + lvl * 3],
		loyalty: 65,
		order: 'follow',
		kills: 0,
	};
}

export function companionBanter(c: Companion, trigger: 'town' | 'dungeon' | 'kill' | 'weather' | 'feast', place = ''): string {
	const lines: Record<typeof trigger, string[]> = {
		town: [
			`${c.name}: "Good to see walls and a warm hearth in ${place || 'town'}."`,
			`${c.name}: "Let’s check the market and local rumours while we’re here."`,
		],
		dungeon: [
			`${c.name}: "Keep your torch up. I’ve got your back in ${place || 'these halls'}."`,
			`${c.name}: "Watch the floor for traps—I’ll cover the flank."`,
		],
		kill: [
			`${c.name}: "One less monster in the dark!"`,
			`${c.name}: "Clean strike! Keep moving."`,
		],
		weather: [
			`${c.name}: "Foul weather rolling in. Best pull our cloaks tight."`,
		],
		feast: [
			`${c.name}: "Nothing beats a local feast day—drink up!"`,
		],
	};
	const arr = lines[trigger];
	return arr[Math.floor(Math.random() * arr.length)];
}
