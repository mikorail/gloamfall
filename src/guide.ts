// Finding the way: pinned places, the job being followed, and which way it lies.
import { S } from './state';
import type { Quest } from './types';

export interface Pin {
	kind: 'settlement' | 'dungeon';
	id: string;
}

export interface Goal {
	name: string;
	/** province grid cell */
	x: number;
	y: number;
}

export const pinKey = (p: Pin) => `pin:${p.kind}:${p.id}`;

export function placeOf(pin: Pin): Goal | null {
	const at = pin.kind === 'settlement' ? S.world.settlements.find((s) => s.id === pin.id) : S.world.dungeons.find((d) => d.id === pin.id);
	return at?.x == null || at.y == null ? null : { name: at.name, x: at.x, y: at.y };
}

/** where a job wants the player next */
export function goalOfQuest(q: Quest): Goal | null {
	if (q.done) return q.origin ? placeOf({ kind: 'settlement', id: q.origin }) : null;
	if (q.stops?.length) return placeOf({ kind: 'settlement', id: q.stops[0] });
	if (q.dungeon) return placeOf({ kind: 'dungeon', id: q.dungeon });
	if (q.settlement) return placeOf({ kind: 'settlement', id: q.settlement });
	return q.origin ? placeOf({ kind: 'settlement', id: q.origin }) : null;
}

export function currentGoal(): Goal | null {
	const key = S.tracked;
	if (!key) return null;
	const pin = S.pins?.find((p) => pinKey(p) === key);
	if (pin) return placeOf(pin);
	const quest = S.quests.find((q) => q.id === key);
	return quest ? goalOfQuest(quest) : null;
}

export function togglePin(pin: Pin): boolean {
	const key = pinKey(pin);
	const had = S.pins?.some((p) => pinKey(p) === key);
	S.pins = had ? S.pins!.filter((p) => pinKey(p) !== key) : [...(S.pins ?? []), pin].slice(-12);
	if (had && S.tracked === key) S.tracked = undefined;
	else if (!had) S.tracked = key;
	return !had;
}

const POINTS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
const eighth = (a: number) => ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;

/** compass point from one place to another; north is up the map */
export const bearing = (dx: number, dy: number) => POINTS[eighth(Math.atan2(dx, -dy))];
/** an arrow relative to the way the player faces (yaw 0 looks north, turning left raises it) */
export const arrow = (dx: number, dy: number, yaw: number) => ARROWS[eighth(Math.atan2(dx, -dy) + yaw)];
