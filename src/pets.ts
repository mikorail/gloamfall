// Tamed beasts: what they eat, how they grow, and which of them will carry you.
import type { Pet } from './lifesim';
import { S } from './state';

/** days without food before a beast weakens */
export const HUNGER = 3;
/** how large a wild animal must be to be ridden once tamed */
export const RIDING_SIZE = 1.15;

export const hungry = (p: Pet) => S.day - (p.fedDay ?? S.day) >= HUNGER;

/** a hungry beast puts half its weight into a blow */
export const petDamage = (p: Pet, roll = Math.random()) => {
	const hit = p.dmg[0] + Math.floor(roll * (p.dmg[1] - p.dmg[0] + 1));
	return hungry(p) ? Math.max(1, Math.round(hit / 2)) : hit;
};

export function petGains(p: Pet, xp: number): string | null {
	p.xp = (p.xp ?? 0) + xp;
	if (p.xp < p.lvl * 40) return null;
	p.xp = 0;
	p.lvl++;
	p.maxHp += 8;
	p.hp = p.maxHp;
	p.dmg = [p.dmg[0] + 2, p.dmg[1] + 2];
	return `${p.name} reached level ${p.lvl}!`;
}

/** gives the first thing in the pack it would eat; returns what, or null when there is nothing */
export function feedPet(p: Pet): string | null {
	const i = S.player.inv.findIndex((it) => it.kind === 'ingredient' || it.kind === 'dish');
	if (i < 0) return null;
	const [food] = S.player.inv.splice(i, 1);
	p.fedDay = S.day;
	p.hp = Math.min(p.maxHp, p.hp + (food.kind === 'dish' ? 25 : 12));
	return food.name;
}

export const mountPet = () => S.lifeSim.pets.find((p) => p.id === S.mount && p.rideable) ?? null;
