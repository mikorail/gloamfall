// What the chronicle remembers about the place you are standing under.
import { S } from './state';
import type { DungeonDef } from './types';

/** recorded events of a dungeon's own ground, a fallen town's by name first, then the country round */
export function pastOf(def: DungeonDef): string[] {
	const w = S.world.w;
	const name = def.id.startsWith('rf_ruin_') ? def.name.replace(/^Ruins of /, '').replace(/ near .*$/, '') : '';
	const all = (S.world.chronicle ?? []).filter((e) => !/annalists of .* will remember/.test(e.text));
	const own = all.filter((e) => (name && e.text.includes(name)) || (e.p >= 0 && e.p === (def.y ?? -9) * w + (def.x ?? -9)));
	const near = own.length >= 3 ? [] : all.filter((e) => !own.includes(e) && e.p >= 0 && Math.hypot((e.p % w) - (def.x ?? -99), Math.floor(e.p / w) - (def.y ?? -99)) <= 3);
	return [...own, ...near.slice(-8)].sort((a, b) => a.y - b.y).map((e) => (e.y ? `Year ${e.y}: ${e.text}` : e.text));
}
