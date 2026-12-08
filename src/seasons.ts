// How the year changes the land.
import type { Season } from './culture';
import { T, type Climate, type GameMap } from './types';

/** colour laid over grass and leaves; spring is the land as painted */
export const SEASON_TINT: Record<Season, number> = { Spring: 0xffffff, Summer: 0xfff2c8, Autumn: 0xffa860, Winter: 0xcfe0f4 };

const TURNING: Climate[] = ['temperate', 'moor', 'highland', 'frost', 'mire'];
export const feelsSeasons = (climate: Climate) => TURNING.includes(climate);

/** winter turns open water in cold country to ice that bears weight */
export function freeze(map: GameMap, climate: Climate, season: Season): number {
	if (season !== 'Winter' || !feelsSeasons(climate) || climate === 'mire') return 0;
	let frozen = 0;
	for (let i = 0; i < map.t.length; i++) {
		if (map.t[i] === T.WATER) {
			map.t[i] = T.ICE;
			frozen++;
		}
	}
	return frozen;
}
