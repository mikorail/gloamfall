// A people's crafts as things you can wear: pieces their smiths sell, and patterns their workbenches teach.
import type { Recipe } from './crafting';
import { localCulture } from './culturelife';
import { WEAPON_BASES, makeArmor, makeBow, makeJewelry, makeShield, makeWeapon, nextUid } from './items';
import { RNG, hash } from './rng';
import { S } from './state';
import type { CultureDef, Item } from './types';

type Form = 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow' | 'shield' | 'head' | 'body' | 'hands' | 'feet' | 'jewel';

/** which of a craft's goods can be worn or wielded, and as what */
const FORMS: [RegExp, Form][] = [
	[/^(blades|knives|harpoons|hooks)$/, 'dagger'],
	[/^(swords)$/, 'sword'],
	[/^(spears|staffs|paddles|oars)$/, 'staff'],
	[/bows$/, 'bow'],
	[/shields$/, 'shield'],
	[/^(helms|caps|crowns|headdresses|masks)$/, 'head'],
	[/^(mail|cloaks|parkas|ponchos|plaids|wraps|ritual wraps|sarongs|furs|pelts)$/, 'body'],
	[/^(mitts|mittens|gloves)$/, 'hands'],
	[/^(boots|snowshoes)$/, 'feet'],
	[/^(rings|arm rings|brooches|pendants|collars|torcs|charms|beads|crosses|pins)$/, 'jewel'],
	// work tools make a poor weapon, so only where a craft has nothing better
	[/^(tools|hoes|picks)$/, 'axe'],
];

export interface Pattern {
	craft: string;
	mark: string;
	good: string;
	form: Form;
}

/** the wearable things a people are known for, at most `most` of them, one to a craft */
export function patterns(c: CultureDef, most = 3): Pattern[] {
	const out: Pattern[] = [];
	for (const craft of c.crafts ?? []) {
		// the first kind of thing in the table that this craft makes
		for (const [re, form] of FORMS) {
			const good = craft.goods.find((g) => re.test(g));
			if (!good) continue;
			out.push({ craft: craft.name, mark: craft.mark, good, form });
			break;
		}
		if (out.length >= most) break;
	}
	return out;
}

const singular = (g: string) => (/(mail|boots|mittens|mitts|snowshoes|furs)$/.test(g) ? g : g.replace(/ves$/, 'fe').replace(/s$/, ''));
const title = (s: string) => s.replace(/\b[a-z]/g, (l) => l.toUpperCase());

/** one piece in a people's manner: the usual gear under their name, a little finer and dearer */
export function craftPiece(c: CultureDef, p: Pattern, tier: number, rng: RNG): Item {
	const base = (wtype: string) => WEAPON_BASES.findIndex((b) => b.wtype === wtype);
	const made: Item =
		p.form === 'bow' ? makeBow(rng, tier)
		: p.form === 'shield' ? makeShield(rng, tier)
		: p.form === 'jewel' ? makeJewelry(rng, tier)
		: p.form === 'head' || p.form === 'body' || p.form === 'hands' || p.form === 'feet' ? makeArmor(rng, tier, p.form)
		: makeWeapon(rng, tier, base(p.form));
	return {
		...made,
		name: `${c.name} ${title(singular(p.good))}`,
		value: Math.round(made.value * 1.3),
		dmg: made.dmg && [made.dmg[0] + 1, made.dmg[1] + 1],
		arm: made.arm !== undefined ? made.arm + 1 : undefined,
		maker: `${p.craft}: ${p.mark}`,
	};
}

/** what the local smithy has today of its own people's work */
export function localPieces(): Item[] {
	const c = localCulture();
	const rng = new RNG(hash('craftwork', S.day, S.settlementId));
	const top = Math.min(6, 1 + Math.floor(S.player.lvl / 3));
	return patterns(c).map((p) => craftPiece(c, p, rng.int(1, top), rng));
}

const NEEDS: Record<Form, Recipe['needs']> = {
	dagger: [{ what: 'fang', count: 1 }, { what: 'bone', count: 2 }],
	sword: [{ what: 'fang', count: 2 }, { what: 'bone', count: 2 }],
	axe: [{ what: 'bone', count: 3 }, { what: 'hide', count: 1 }],
	mace: [{ what: 'bone', count: 4 }],
	staff: [{ what: 'bone', count: 3 }],
	bow: [{ what: 'bone', count: 2 }, { what: 'hide', count: 2 }],
	shield: [{ what: 'hide', count: 3 }, { what: 'bone', count: 2 }],
	head: [{ what: 'hide', count: 2 }, { what: 'bone', count: 1 }],
	body: [{ what: 'hide', count: 5 }],
	hands: [{ what: 'hide', count: 2 }],
	feet: [{ what: 'hide', count: 3 }],
	jewel: [{ what: 'fang', count: 2 }],
};

/** the local patterns a town's workbench can follow; none out in the wilds */
export function localRecipes(): Recipe[] {
	if (!S.world.settlements.some((s) => s.id === S.settlementId)) return [];
	const c = localCulture();
	return patterns(c).map((p) => ({
		id: `craft:${c.id}:${p.good}`,
		name: `${c.name} ${title(singular(p.good))}`,
		desc: `${p.craft}, as made here.`,
		needs: NEEDS[p.form],
		make: () => void S.player.inv.push(craftPiece(c, p, Math.min(6, 2 + Math.floor(S.player.lvl / 4)), new RNG(nextUid()))),
	}));
}
