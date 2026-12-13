import { fullName } from './persona';
import type * as THREE from 'three';
import { hash } from './rng';
import { guildRankName } from './society';
import { S } from './state';
import type { WorldPerson } from './types';

export type NpcRole =
	| 'smith'
	| 'alch'
	| 'inn'
	| 'guild'
	| 'mages'
	| 'thieves'
	| 'temple'
	| 'bank'
	| 'ruler'
	| 'notable'
	| 'villager'
	| 'guard'
	| 'patron'
	| 'bookseller'
	| 'tailor'
	| 'tanner'
	| 'shipwright'
	| 'locksmith'
	| 'physician'
	| 'farmer'
	| 'miner'
	| 'bard'
	| 'stablemaster'
	| 'traveller';

export interface Npc {
	/** their picture seen from the front, kept while their back is turned */
	front?: import('three').Texture;
	phase?: number;
	last?: { x: number; z: number };
	/** the drawing to take a portrait from, when there is no sprite */
	face?: CanvasImageSource;
	id: string;
	name: string;
	role: NpcRole;
	x: number;
	z: number;
	hx: number;
	hz: number;
	tx: number;
	tz: number;
	wait: number;
	wander: boolean;
	size: number;
	sprite: THREE.Sprite;
	homeX?: number;
	homeZ?: number;
	person?: WorldPerson;
	/** what they are about at this hour, and the walk there */
	errand?: string;
	path?: [number, number][];
}

export const FIRST = ['Aldric', 'Bryn', 'Cedra', 'Doran', 'Elsa', 'Fenwick', 'Gilda', 'Hob', 'Isolde', 'Jory', 'Kess', 'Lorn', 'Mira', 'Nell', 'Osric', 'Pell', 'Quin', 'Rowan', 'Sela', 'Tamsin', 'Ulric', 'Wynn'];
/** in an imported world, townsfolk take names from the local culture; otherwise the fallback is kept */
export function localName(fallback: string): string {
	if (!S.world.importedFrom) return fallback;
	const set = S.world.settlements.find((s) => s.id === S.settlementId);
	const given = S.world.cultures.find((c) => c.id === set?.cultureId)?.given;
	return given?.length ? given[hash(S.settlementId, fallback) % given.length] : fallback;
}

/** a full name of the town's own people, carried by no one else in `taken` */
export function townName(key: string, taken: Set<string> = new Set()): string {
	const set = S.world.settlements.find((s) => s.id === S.settlementId);
	const given = S.world.importedFrom ? S.world.cultures.find((c) => c.id === set?.cultureId)?.given : undefined;
	return fullName(`${S.world.seed}:${key}`, taken, given ?? []);
}

export const LAST = ['Ashby', 'Brook', 'Cole', 'Dunmore', 'Fenn', 'Greaves', 'Hale', 'Marsh', 'Thatcher', 'Vane', 'Wick'];

export const ROLE_LABEL: Record<NpcRole, string> = {
	smith: 'Smith',
	alch: 'Apothecary',
	inn: 'Innkeeper',
	guild: 'Fighters Guildmaster',
	mages: 'Arch-Scholar',
	thieves: 'Shadowmaster',
	temple: 'Priest of the Dawn',
	bank: 'Province Banker',
	ruler: 'Noble Ruler',
	notable: 'Notable',
	villager: 'Citizen',
	guard: 'City Watch',
	patron: 'Traveller',
	bookseller: 'Librarian & Bookseller',
	tailor: 'Master Tailor',
	tanner: 'Leather Tanner',
	shipwright: 'Shipwright',
	locksmith: 'Master Locksmith',
	physician: 'Physician',
	farmer: 'Farmer',
	miner: 'Miner',
	bard: 'Wandering Bard',
	stablemaster: 'Stablemaster',
	traveller: 'Road Traveller',
};

export const PLACES: { key: string; label: string }[] = [
	{ key: 'inn', label: 'the Inn' },
	{ key: 'smith', label: 'the Smithy' },
	{ key: 'alch', label: 'the Apothecary' },
	{ key: 'library', label: 'the City Library' },
	{ key: 'guild', label: 'the Fighters Guild' },
	{ key: 'mages', label: 'the Mages Guild' },
	{ key: 'thieves', label: 'the Thieves Guild' },
	{ key: 'temple', label: 'the Temple' },
	{ key: 'bank', label: 'the Bank' },
	{ key: 'castle', label: 'the Castle' },
	{ key: 'gate', label: 'the dungeon gates' },
];

/** what someone in this line of work says about it */
export function roleLine(n: Npc): string {
	const night = S.clock < 360 || S.clock > 1200;
	switch (n.role) {
		case 'smith':
			return 'Arms, shields and picks, made on the premises.';
		case 'alch':
			return 'Tonics, cures and reagents, and a still if you brew your own.';
		case 'inn':
			return night ? 'Late one, aren’t you? There is a bed to be had.' : 'Food is hot and the beds are clean.';
		case 'guild':
			return `Standing: ${guildRankName(S.society, 'fighters')}. Contracts don’t fill themselves.`;
		case 'mages':
			return `Standing: ${guildRankName(S.society, 'mages')}. Study, spellcraft and enchanting are open to members.`;
		case 'thieves':
			return `Standing: ${guildRankName(S.society, 'thieves')}. Keep your voice down. Lockpicks, stealth training, and shady work.`;
		case 'temple':
			{
			const town = S.world.settlements.find((s) => s.id === S.settlementId);
			const deity = S.world.religions.find((r) => r.id === town?.religionId)?.deity ?? 'the Dawn';
			return `May ${deity} mend your wounds. We cleanse sickness and curse alike.`;
		}
		case 'bank':
			return 'Deposits, loans, property deeds, and mounts—all handled by the Province Bank.';
		case 'ruler':
			return `Welcome to my court, ${S.player.name}. Many look to this seat in troubled times.`;
		case 'guard':
			return night ? 'Keep to the lit streets after dark.' : 'Move along, citizen. Watch yourself.';
		case 'bookseller':
			return 'Histories, cultural chronicles, bestiaries, and rare skill treatises—browse the shelves!';
		case 'tailor':
			return 'Fine cloaks, disguises, and stitched doublets tailored to any guild.';
		case 'tanner':
			return 'Cured hides and soft boots, good for quiet steps.';
		case 'shipwright':
			return 'Hulls and rigging. Find me at the harbour when you sail.';
		case 'locksmith':
			return 'Locks, picks and bolts. I ask no questions about the picks.';
		case 'physician':
			return 'Fever, broken limbs or venom: bring herbs and steady nerves.';
		case 'farmer':
			return 'Rain holds good this season. Watch the deep woods for megafauna.';
		case 'miner':
			return 'Deep veins hum down below. We broke into an old sewer-crypt last week.';
		case 'bard':
			return 'A song of fallen rulers? Coin keeps the strings tuned!';
		case 'stablemaster':
			return 'Fresh mounts, pack beasts, and coaches leaving on the hour.';
		case 'traveller':
			return 'Safe roads, wanderer. Keep a campfire lit if dusk catches you out here.';
		default:
			if (S.mainAct >= 5) return `The savior of ${S.world.name}! It is an honour, ${S.player.name}.`;
			return night ? 'Out late, are you?' : '';
	}
}

const DIRS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];

export function compass(fromX: number, fromZ: number, toX: number, toZ: number, yaw: number | null): string {
	const dx = toX - fromX;
	const dz = toZ - fromZ;
	const dist = Math.round(Math.hypot(dx, dz));
	if (dist < 5) return 'right nearby. Look around you.';
	const a = Math.atan2(dx, -dz);
	const dir = DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
	let rel = '';
	if (yaw != null) {
		const fx = -Math.sin(yaw);
		const fz = -Math.cos(yaw);
		const cross = fx * dz - fz * dx;
		const dot = fx * dx + fz * dz;
		const ang = Math.atan2(cross, dot);
		const side = Math.abs(ang) < 0.6 ? 'straight ahead' : Math.abs(ang) > 2.5 ? 'behind you' : ang > 0 ? 'to your right' : 'to your left';
		rel = ` (${side})`;
	}
	return `to the ${dir}${rel}, about ${dist} paces.`;
}
