// Land of your own in the open country, and what you raise on it.
import { S } from './state';
import type { Item } from './types';

export interface Outpost {
	/** world tile coordinates */
	x: number;
	z: number;
	/** the planet it stands on */
	world: number;
	built: string[];
	/** the day the garden was last gathered */
	picked: number;
}

export const PLOT_COST = 250;
export const MAX_OUTPOSTS = 3;
/** how close two plots may lie, and how far a palisade keeps beasts off */
export const REACH = 40;

export const WORKS: Record<string, { name: string; cost: number; desc: string }> = {
	tent: { name: 'Tent', cost: 60, desc: 'Sleep until morning and wake whole.' },
	fire: { name: 'Fire pit', cost: 40, desc: 'Cook here.' },
	bench: { name: 'Workbench', cost: 90, desc: 'Craft from what you carry.' },
	garden: { name: 'Garden', cost: 110, desc: 'Yields a crop each day, up to five waiting.' },
	palisade: { name: 'Palisade', cost: 160, desc: 'No beasts or raiders settle nearby.' },
};

export const mine = () => (S.outposts ?? []).filter((o) => o.world === S.world.seed);
export const outpostNear = (x: number, z: number, range = REACH) => mine().find((o) => Math.hypot(o.x - x, o.z - z) < range) ?? null;
export const fenced = (x: number, z: number) => !!outpostNear(x, z)?.built.includes('palisade');

export function buyPlot(x: number, z: number): Outpost | string {
	if ((S.outposts ?? []).length >= MAX_OUTPOSTS) return `You already hold ${MAX_OUTPOSTS} plots.`;
	if (outpostNear(x, z)) return 'Too close to land you already hold.';
	if (S.player.gold < PLOT_COST) return `A deed costs ${PLOT_COST}g.`;
	S.player.gold -= PLOT_COST;
	const o: Outpost = { x: Math.round(x), z: Math.round(z), world: S.world.seed, built: [], picked: S.day };
	(S.outposts ??= []).push(o);
	return o;
}

export function build(o: Outpost, id: string): boolean {
	const work = WORKS[id];
	if (!work || o.built.includes(id) || S.player.gold < work.cost) return false;
	S.player.gold -= work.cost;
	o.built.push(id);
	if (id === 'garden') o.picked = S.day;
	return true;
}

export const ripe = (o: Outpost) => (o.built.includes('garden') ? Math.min(5, Math.max(0, S.day - o.picked)) : 0);

export function gather(o: Outpost, uid: () => number): number {
	const n = ripe(o);
	for (let i = 0; i < n; i++) {
		const crop: Item = { uid: uid(), kind: 'ingredient', name: 'Garden greens', value: 6, weight: 0.3, tier: 0, foodTag: 'mending' };
		S.player.inv.push(crop);
	}
	if (n) o.picked = S.day;
	return n;
}
