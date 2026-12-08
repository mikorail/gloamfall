import type { Theme } from './types';

export interface MDef {
	id: string;
	name: string;
	hp: number;
	dmg: [number, number];
	speed: number;
	xp: number;
	minL: number;
	size: number;
	aggro: number;
	undead?: boolean;
	fire?: boolean;
	flying?: boolean;
	aquatic?: boolean;
}

export const MONSTERS: Record<string, MDef> = {
	rat: { id: 'rat', name: 'Giant Rat', hp: 7, dmg: [1, 3], speed: 1.9, xp: 4, minL: 0, size: 0.5, aggro: 6 },
	wolf: { id: 'wolf', name: 'Timber Wolf', hp: 13, dmg: [2, 5], speed: 2.3, xp: 10, minL: 0, size: 0.65, aggro: 8 },
	spider: { id: 'spider', name: 'Cave Spider', hp: 12, dmg: [2, 5], speed: 2.1, xp: 9, minL: 0, size: 0.6, aggro: 7 },
	goblin: { id: 'goblin', name: 'Goblin', hp: 14, dmg: [2, 5], speed: 1.5, xp: 9, minL: 0, size: 0.8, aggro: 8 },
	bandit: { id: 'bandit', name: 'Highwayman', hp: 22, dmg: [3, 7], speed: 1.6, xp: 16, minL: 0, size: 0.88, aggro: 9 },
	skeleton: { id: 'skeleton', name: 'Skeleton', hp: 20, dmg: [3, 7], speed: 1.2, xp: 13, minL: 1, size: 0.9, aggro: 8, undead: true },
	drowned: { id: 'drowned', name: 'Drowned Dead', hp: 28, dmg: [4, 9], speed: 1.15, xp: 20, minL: 2, size: 0.92, aggro: 8, undead: true },
	orc: { id: 'orc', name: 'Orc', hp: 34, dmg: [5, 10], speed: 1.3, xp: 22, minL: 2, size: 0.95, aggro: 8 },
	imp: { id: 'imp', name: 'Fire Imp', hp: 26, dmg: [5, 11], speed: 2.0, xp: 26, minL: 2, size: 0.72, aggro: 9, fire: true },
	wraith: { id: 'wraith', name: 'Wraith', hp: 28, dmg: [6, 11], speed: 1.7, xp: 30, minL: 3, size: 0.9, aggro: 9, undead: true },
	golem: { id: 'golem', name: 'Magma Golem', hp: 62, dmg: [8, 15], speed: 1.0, xp: 52, minL: 4, size: 1.12, aggro: 8, fire: true },
	frostgiant: { id: 'frostgiant', name: 'Frost Giant', hp: 74, dmg: [9, 17], speed: 1.15, xp: 64, minL: 4, size: 1.2, aggro: 9 },
	ogre: { id: 'ogre', name: 'Ogre', hp: 70, dmg: [8, 16], speed: 1.1, xp: 60, minL: 5, size: 1.15, aggro: 8 },
	lich: { id: 'lich', name: 'Ancient Lich', hp: 82, dmg: [10, 19], speed: 1.35, xp: 85, minL: 5, size: 0.98, aggro: 10, undead: true },
	harpy: { id: 'harpy', name: 'Harpy', hp: 26, dmg: [4, 9], speed: 2.3, xp: 24, minL: 1, size: 0.85, aggro: 10, flying: true },
	wyvern: { id: 'wyvern', name: 'Sky Wyvern', hp: 54, dmg: [7, 14], speed: 2.1, xp: 52, minL: 3, size: 1.25, aggro: 11, flying: true },
	drake: { id: 'drake', name: 'Shadow Drake', hp: 78, dmg: [9, 17], speed: 1.9, xp: 76, minL: 4, size: 1.4, aggro: 11, flying: true, fire: true },
	skywisp: { id: 'skywisp', name: 'Astral Wisp', hp: 22, dmg: [5, 10], speed: 2.4, xp: 26, minL: 1, size: 0.7, aggro: 10, flying: true },
	shark: { id: 'shark', name: 'Reef Shark', hp: 38, dmg: [6, 12], speed: 2.2, xp: 34, minL: 2, size: 1.05, aggro: 10, aquatic: true },
	kraken: { id: 'kraken', name: 'Abyssal Kraken', hp: 96, dmg: [11, 20], speed: 1.4, xp: 95, minL: 4, size: 1.5, aggro: 11, aquatic: true },
	invader: { id: 'invader', name: 'Crimson Invader', hp: 64, dmg: [9, 17], speed: 2.1, xp: 75, minL: 2, size: 0.98, aggro: 12 },
	field_boss: { id: 'field_boss', name: 'Mounted Dusk Knight', hp: 145, dmg: [13, 24], speed: 1.85, xp: 180, minL: 3, size: 1.55, aggro: 13 },
	bear: { id: 'bear', name: 'Dire Bear', hp: 46, dmg: [6, 12], speed: 1.8, xp: 34, minL: 1, size: 1.1, aggro: 8 },
	boar: { id: 'boar', name: 'Tusked Boar', hp: 24, dmg: [4, 8], speed: 2.2, xp: 16, minL: 0, size: 0.78, aggro: 7 },
	giant_bat: { id: 'giant_bat', name: 'Cavern Bat', hp: 18, dmg: [3, 7], speed: 2.4, xp: 14, minL: 0, size: 0.72, aggro: 9, flying: true },
	slime: { id: 'slime', name: 'Acidic Slime', hp: 28, dmg: [4, 9], speed: 1.1, xp: 18, minL: 1, size: 0.72, aggro: 7 },
	mimic: { id: 'mimic', name: 'Vault Mimic', hp: 52, dmg: [8, 15], speed: 1.5, xp: 48, minL: 2, size: 0.85, aggro: 7 },
	gargoyle: { id: 'gargoyle', name: 'Stone Gargoyle', hp: 58, dmg: [7, 14], speed: 1.9, xp: 50, minL: 3, size: 1.1, aggro: 10, flying: true },
	minotaur: { id: 'minotaur', name: 'Labyrinth Minotaur', hp: 84, dmg: [10, 19], speed: 1.55, xp: 74, minL: 4, size: 1.32, aggro: 10 },
	vampire_lord: { id: 'vampire_lord', name: 'Vampire Lord', hp: 92, dmg: [11, 20], speed: 2.0, xp: 92, minL: 4, size: 1.05, aggro: 11, undead: true },
	necromancer: { id: 'necromancer', name: 'Grave Necromancer', hp: 54, dmg: [8, 15], speed: 1.4, xp: 58, minL: 3, size: 0.95, aggro: 10 },
	clockwork_spider: { id: 'clockwork_spider', name: 'Clockwork Spider', hp: 44, dmg: [6, 13], speed: 2.0, xp: 40, minL: 2, size: 0.85, aggro: 9 },
	cyber_drone: { id: 'cyber_drone', name: 'Security Hover-Drone', hp: 36, dmg: [6, 12], speed: 2.3, xp: 36, minL: 1, size: 0.78, aggro: 11, flying: true },
	rad_scorpion: { id: 'rad_scorpion', name: 'Rad-Scorpion', hp: 48, dmg: [7, 14], speed: 1.9, xp: 42, minL: 2, size: 0.92, aggro: 9 },
	void_horror: { id: 'void_horror', name: 'Abyssal Void-Horror', hp: 88, dmg: [11, 21], speed: 1.75, xp: 88, minL: 4, size: 1.25, aggro: 11 },
	treant: { id: 'treant', name: 'Ancient Treant', hp: 78, dmg: [9, 17], speed: 1.1, xp: 68, minL: 3, size: 1.45, aggro: 8 },
	phoenix: { id: 'phoenix', name: 'Solar Phoenix', hp: 86, dmg: [11, 20], speed: 2.2, xp: 90, minL: 4, size: 1.35, aggro: 11, flying: true, fire: true },
};

export const POOLS: Record<Theme, string[]> = {
	crypt: ['rat', 'skeleton', 'wraith', 'necromancer', 'vampire_lord', 'giant_bat'],
	cave: ['rat', 'spider', 'goblin', 'orc', 'giant_bat', 'slime', 'bear'],
	ruin: ['goblin', 'skeleton', 'orc', 'wraith', 'gargoyle', 'minotaur', 'mimic'],
	water: ['rat', 'drowned', 'slime', 'wraith', 'drowned', 'shark'],
	fire: ['imp', 'orc', 'golem', 'phoenix', 'gargoyle', 'minotaur'],
	ice: ['wolf', 'bear', 'wraith', 'frostgiant', 'skeleton', 'gargoyle'],
	cyber: ['cyber_drone', 'bandit', 'golem', 'clockwork_spider', 'skywisp'],
	steam: ['clockwork_spider', 'golem', 'bandit', 'imp', 'gargoyle'],
	waste: ['rad_scorpion', 'rat', 'bandit', 'ogre', 'boar', 'slime'],
	bio: ['slime', 'spider', 'rad_scorpion', 'treant', 'kraken', 'harpy'],
	cosmic: ['void_horror', 'wraith', 'skywisp', 'lich', 'drake', 'phoenix'],
};

export const BOSSES: Record<Theme, { type: string; name: string }> = {
	crypt: { type: 'wraith', name: 'The Gravewarden' },
	cave: { type: 'ogre', name: 'Hollowfang, Cave-King' },
	ruin: { type: 'ogre', name: 'The Drowned Tyrant' },
	water: { type: 'lich', name: 'Vael of the Cistern' },
	fire: { type: 'golem', name: 'Cindermaw the Forged' },
	ice: { type: 'frostgiant', name: 'Rimeheart Sovereign' },
	cyber: { type: 'golem', name: 'OMEGA-ICE Security Core' },
	steam: { type: 'golem', name: 'Arch-Automaton Brassheart' },
	waste: { type: 'ogre', name: 'Warlord Isotope-Rex' },
	bio: { type: 'kraken', name: 'Brood-Queen Mycelia' },
	cosmic: { type: 'lich', name: 'Herald of the Pale Star' },
};
