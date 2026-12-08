import { cultureOf } from './culture';
import { nextUid } from './items';
import type { Item, OverworldData, Settlement } from './types';

export type FoodTag = NonNullable<Item['foodTag']>;

const TAG_DESC: Record<FoodTag, string> = {
	hearty: '+25 HP & +15 temp shield',
	spry: '+25% movement speed',
	thick: '+6 Armor Class',
	mending: 'Restores 40 HP & cures minor fatigue',
	keen: '+3 STR & sharper strikes',
	ember: 'Warms against frost & +4 STR',
	rime: 'Restores 40 MP & focus',
};

export function describeFoodTag(tag?: FoodTag): string {
	return tag ? TAG_DESC[tag] : 'Nourishing fare';
}

export function ingredientForMonster(type: string): Item | null {
	const map: Record<string, [string, FoodTag]> = {
		wolf: ['Wolf Venison', 'spry'],
		rat: ['Cave Haunch', 'hearty'],
		spider: ['Silk-Gland Spice', 'keen'],
		goblin: ['Wild Root', 'mending'],
		orc: ['Smoked Boar-Cut', 'thick'],
		imp: ['Ember Pepper', 'ember'],
		frostgiant: ['Frost-Marrow', 'rime'],
		ogre: ['Giant Shank', 'hearty'],
	};
	const hit = map[type];
	if (!hit) return null;
	return { uid: nextUid(), kind: 'ingredient', name: hit[0], value: 12, weight: 0.4, tier: 0, foodTag: hit[1] };
}

export function culturalStaples(world: OverworldData, s?: Settlement): Item[] {
	const cu = cultureOf(world, s);
	const tags: FoodTag[] = ['hearty', 'mending', 'spry', 'thick', 'keen', 'rime'];
	return cu.food.slice(0, 4).map((name, i) => ({
		uid: nextUid(),
		kind: 'ingredient',
		name: `${cu.name} ${name}`,
		value: 10 + i * 3,
		weight: 0.4,
		tier: 0,
		foodTag: tags[i % tags.length],
	}));
}

export function festivalDish(world: OverworldData, s: Settlement | undefined, feastName: string): Item {
	const cu = cultureOf(world, s);
	return {
		uid: nextUid(),
		kind: 'dish',
		name: `${feastName} ${cu.food[0] ?? 'Feast'}`,
		value: 35,
		weight: 0.5,
		tier: 1,
		heal: 45,
		foodTag: 'hearty',
		buff: { kind: 'shield', power: 6, dur: 180 },
	};
}

export function cookDish(a: Item, b: Item, world: OverworldData, s?: Settlement): { dish: Item; recipeName: string } {
	const cu = cultureOf(world, s);
	const tag: FoodTag = a.foodTag ?? b.foodTag ?? 'hearty';
	const recipeName = `${cu.name} ${a.name.split(' ').pop()}-${b.name.split(' ').pop()} Stew`;
	const buffMap: Record<FoodTag, NonNullable<Item['buff']>> = {
		hearty: { kind: 'shield', power: 5, dur: 160 },
		spry: { kind: 'speed', power: 4, dur: 160 },
		thick: { kind: 'shield', power: 7, dur: 160 },
		mending: { kind: 'cure', power: 1, dur: 10 },
		keen: { kind: 'str', power: 4, dur: 160 },
		ember: { kind: 'str', power: 5, dur: 160 },
		rime: { kind: 'shield', power: 4, dur: 160 },
	};
	const dish: Item = {
		uid: nextUid(),
		kind: 'dish',
		name: recipeName,
		value: 30,
		weight: 0.5,
		tier: 1,
		heal: tag === 'mending' || tag === 'hearty' ? 45 : 22,
		mana: tag === 'rime' ? 40 : 10,
		foodTag: tag,
		buff: buffMap[tag],
	};
	return { dish, recipeName };
}
