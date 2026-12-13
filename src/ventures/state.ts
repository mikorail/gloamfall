// Everything the ventures keep, under one field of the save. Read it through vx().
import { S } from '../state';

export interface Bond {
	/** how close you are, 0..100 */
	heart: number;
	lover?: boolean;
	/** days running with loyalty low */
	sour: number;
	lastTalk?: number;
}

export interface Hunt {
	id: string;
	step: number;
	targets: string[];
}

export interface Herd {
	kind: string;
	count: number;
	fed: number;
}

export interface Plot {
	crop: string;
	sown: number;
}

export interface Letter {
	to: string;
	sent: number;
	due: number;
	reply: string;
	gold?: number;
}

export interface Rumour {
	day: number;
	text: string;
	/** decided when it was heard, told only when checked */
	lie: boolean;
	checked?: boolean;
}

export interface Ventures {
	day: number;
	bonds: Record<string, Bond>;
	hunt?: Hunt;
	huntsDone: number;
	/** heists pulled, by town */
	heists: Record<string, number>;
	heist?: { town: string; entry: string; tool: string; crew?: string; alarm: boolean };
	warmth: number;
	water: number;
	injuries: { part: string; day: number }[];
	letters: Letter[];
	rumours: Rumour[];
	disguise?: { name: string; until: number; hidden: number };
	herds: Herd[];
	plots: Plot[];
	/** fish caught by kind */
	fish: Record<string, number>;
	/** a wild beast troubling a town */
	raid?: { town: string; beast: string; until: number };
	soulStones: number;
	priest?: { faith: string; rank: number; flock: number };
	sect?: { name: string; followers: number };
	curse?: { kind: 'werebeast' | 'vampire' | 'lich'; since: number; cureStep: number; kills: number };
	museum: string[];
	surveys: string[];
	landmarks: string[];
	/** the life started with */
	background?: string;
	permadeath?: boolean;
	heirs: number;
	challenge?: { seed: number; start: number; kills: number; gold: number };
	scores: { seed: number; score: number; day: number }[];
	/** tiles the player has changed in the editor, by town */
	edits: Record<string, Record<number, number>>;
}

export function fresh(): Ventures {
	return { day: 0, bonds: {}, huntsDone: 0, heists: {}, warmth: 100, water: 100, injuries: [], letters: [], rumours: [], herds: [], plots: [], fish: {}, soulStones: 0, museum: [], surveys: [], landmarks: [], heirs: 0, scores: [], edits: {} };
}

/** the ventures of this game, made on first use (older saves have none) */
export function vx(): Ventures {
	S.ventures ??= fresh();
	return S.ventures;
}
