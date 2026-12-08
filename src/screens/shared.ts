import { type Npc } from '../npc';
import type { DungeonDef } from '../types';
import { type TravelMode, type TravelPace } from '../overworld';
import { newPlayer } from '../player';
import { S } from '../state';
import type { Item,OverworldData } from '../types';
import { h } from '../ui';

export const hooks = {
	refresh: () => {},
	startNew: (_p: ReturnType<typeof newPlayer>, _world?: OverworldData) => {},
	continueGame: () => {},
	resume: () => {},
	respawn: () => {},
	toTitle: () => {},
	drawMap: (_c: HTMLCanvasElement) => {},
	applyPrefs: () => {},
	where: (_k: string) => '',
	travelTo: (_dest: { kind: 'settlement' | 'dungeon'; id: string }, _mode: TravelMode, _pace: TravelPace) => {},
	walkWilderness: () => {},
	camp: () => {},
	applyBuff: (_b: NonNullable<Item['buff']>) => {},
	pickpocket: (_npc: Npc) => {},
	resistArrest: () => {},
	/** puts an exile outside the walls */
	expel: () => {},
	reloadTown: () => {},
	delve: (_def: DungeonDef) => {},
	/** takes up the game just loaded from a slot or file */
	reloadSaved: () => {},
	syncCompanions: () => {},
	enterSewer: () => {},
	enterSkyworld: () => {},
	enterArena: () => {},
	enterUnderwater: () => {},
	enterShipBoard: () => {},
	pitchCampfire: () => {},
	/** where the player stands in the wide world, in the wilderness only */
	worldPos: (): { x: number; z: number } | null => null,
};

export const btn = (label: string, onclick: () => void, disabled = false, cls = '') => h('button', { onclick, disabled, class: cls }, label);

export function curRegionRep(): number {
	const s = S.world.settlements.find((x) => x.id === S.settlementId);
	return S.society.regionRep[s?.region ?? 'Gloamshire'] ?? 0;
}
