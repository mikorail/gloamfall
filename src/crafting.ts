// Making things from what you gather and what beasts leave behind.
import { boost } from './skilltree';
import { POTIONS, nextUid } from './items';
import { S } from './state';
import type { Item } from './types';

export type Part = 'hide' | 'bone' | 'fang';

const PART_NAME: Record<Part, string> = { hide: 'Raw hide', bone: 'Sound bone', fang: 'Sharp fang' };

export const part = (kind: Part): Item => ({ uid: nextUid(), kind: 'material', name: PART_NAME[kind], value: kind === 'fang' ? 12 : 7, weight: 0.4, tier: 0 });

/** what a slain creature leaves that a crafter can use */
export function partsFrom(type: string, roll = Math.random()): Part | null {
	if (/slime|wraith|drone|golem|construct|clockwork|skywisp|mimic/.test(type)) return null;
	if (/skeleton|lich|drowned/.test(type)) return roll < 0.5 ? 'bone' : null;
	if (/wolf|spider|drake|wyvern|vampire/.test(type)) return roll < 0.3 ? 'fang' : roll < 0.65 ? 'hide' : null;
	return roll < 0.22 ? 'hide' : roll < 0.4 ? 'bone' : null;
}

type Need = { what: Part | 'herb'; count: number };

export interface Recipe {
	id: string;
	name: string;
	desc: string;
	needs: Need[];
	make: () => void;
}

const give = (it: Item) => S.player.inv.push(it);

export const RECIPES: Recipe[] = [
	{ id: 'arrows', name: 'Bone-tipped arrows (×12)', desc: 'For any bow.', needs: [{ what: 'bone', count: 1 }], make: () => void (S.player.arrows += 12) },
	{ id: 'picks', name: 'Fang picks (×2)', desc: 'Lockpicks that hold their edge.', needs: [{ what: 'fang', count: 1 }], make: () => void (S.player.lockpicks += 2) },
	{ id: 'salve', name: 'Field salve', desc: 'Heals like a potion.', needs: [{ what: 'herb', count: 3 }], make: () => void give({ ...POTIONS.heal(), name: 'Field salve' }) },
	{
		id: 'jerkin', name: 'Hide jerkin', desc: 'Light armour for the body.', needs: [{ what: 'hide', count: 4 }],
		make: () => void give({ uid: nextUid(), kind: 'armor', name: 'Stitched hide jerkin', value: 90, weight: 6, tier: 2, slot: 'body', arm: 5 }),
	},
	{
		id: 'knife', name: 'Fang knife', desc: 'A quick, wicked blade.', needs: [{ what: 'fang', count: 3 }, { what: 'bone', count: 2 }],
		make: () => void give({ uid: nextUid(), kind: 'weapon', name: 'Fang knife', value: 120, weight: 2, tier: 3, wtype: 'dagger', dmg: [6, 12], speed: 0.45, reach: 1.4 }),
	},
];

const fits = (it: Item, what: Need['what']) => (what === 'herb' ? it.kind === 'ingredient' : it.kind === 'material' && it.name === PART_NAME[what]);
export const have = (what: Need['what']) => S.player.inv.filter((it) => fits(it, what)).length;
export const canMake = (r: Recipe) => r.needs.every((n) => have(n.what) >= n.count);

export function craft(r: Recipe): boolean {
	if (!canMake(r)) return false;
	for (const n of r.needs) {
		for (let k = 0; k < n.count; k++) S.player.inv.splice(S.player.inv.findIndex((it) => fits(it, n.what)), 1);
	}
	const before = S.player.inv.length;
	r.make();
	// a practised smith gets more out of the same stuff
	const k = boost.craft();
	if (k > 1)
		for (const it of S.player.inv.slice(before)) {
			if (it.heal) it.heal = Math.round(it.heal * k);
			if (it.mana) it.mana = Math.round(it.mana * k);
			if (it.dmg) it.dmg = [Math.round(it.dmg[0] * k), Math.round(it.dmg[1] * k)];
			if (it.arm) it.arm = Math.round(it.arm * k);
		}
	return true;
}

export const needText = (r: Recipe) => r.needs.map((n) => `${n.count} ${n.what === 'herb' ? 'gathered herbs or food' : PART_NAME[n.what].toLowerCase()} (${have(n.what)})`).join(' + ');
