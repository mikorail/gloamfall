// The mod folder: JSON files of items, monsters and jobs, checked before they touch the game. Pure.
import type { Item } from '../types';

export interface ModMonster {
	id: string;
	name: string;
	hp: number;
	dmg: [number, number];
	speed: number;
	xp: number;
	minL: number;
	size: number;
	aggro: number;
	like?: string;
}
export interface ModJob {
	title: string;
	desc: string;
	target: string;
	need: number;
	rewardGold: number;
	rewardXp: number;
}
export interface Mod {
	name: string;
	items: Omit<Item, 'uid'>[];
	monsters: ModMonster[];
	quests: ModJob[];
}

const str = (v: unknown, max = 200) => (typeof v === 'string' && v.trim() ? v.slice(0, max) : null);
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const pair = (v: unknown): [number, number] => {
	const a = Array.isArray(v) ? v : [];
	const x = num(a[0], 1, 999, 1);
	return [x, num(a[1], x, 999, x)];
};
const list = (v: unknown) => (Array.isArray(v) ? (v.filter((x) => x && typeof x === 'object') as Record<string, unknown>[]).slice(0, 100) : []);
const KINDS = ['weapon', 'armor', 'shield', 'bow', 'jewelry', 'potion', 'material'];

/** reads one mod file; throws with a plain reason when it is not one */
export function readMod(text: string): Mod {
	const raw = JSON.parse(text) as Record<string, unknown>;
	if (!raw || typeof raw !== 'object') throw new Error('A mod is a JSON object.');
	const items = list(raw.items).flatMap((i): Omit<Item, 'uid'>[] => {
		const name = str(i.name, 60);
		if (!name || !KINDS.includes(i.kind as string)) return [];
		const out: Omit<Item, 'uid'> = { kind: i.kind as Item['kind'], name, value: num(i.value, 1, 100000, 10), weight: num(i.weight, 0, 100, 1), tier: num(i.tier, 1, 6, 1) };
		if (out.kind === 'weapon' || out.kind === 'bow') Object.assign(out, { dmg: pair(i.dmg), speed: num(i.speed, 0.3, 3, 1), reach: num(i.reach, 0.5, 3, 1.4), wtype: ['dagger', 'sword', 'mace', 'axe', 'staff', 'bow'].includes(i.wtype as string) ? i.wtype : 'sword' });
		if (out.kind === 'armor' || out.kind === 'shield') Object.assign(out, { arm: num(i.arm, 0, 40, 1), slot: out.kind === 'shield' ? 'offhand' : 'body' });
		if (out.kind === 'potion') out.heal = num(i.heal, 0, 500, 20);
		return [out];
	});
	const monsters = list(raw.monsters).flatMap((m): ModMonster[] => {
		const id = str(m.id, 40);
		const name = str(m.name, 60);
		if (!id || !name || !/^[a-z0-9_]+$/.test(id)) return [];
		return [{ id, name, hp: num(m.hp, 1, 5000, 20), dmg: pair(m.dmg), speed: num(m.speed, 0.3, 4, 1.4), xp: num(m.xp, 0, 5000, 10), minL: num(m.minL, 0, 30, 0), size: num(m.size, 0.3, 2.5, 0.9), aggro: num(m.aggro, 1, 20, 8), like: str(m.like, 40) ?? undefined }];
	});
	const quests = list(raw.quests).flatMap((q): ModJob[] => {
		const title = str(q.title, 80);
		const target = str(q.target, 40);
		if (!title || !target) return [];
		return [{ title, target, desc: str(q.desc, 400) ?? title, need: num(q.need, 1, 100, 3), rewardGold: num(q.rewardGold, 0, 10000, 50), rewardXp: num(q.rewardXp, 0, 10000, 50) }];
	});
	if (!items.length && !monsters.length && !quests.length) throw new Error('No items, monsters or quests found in that file.');
	return { name: str(raw.name, 60) ?? 'Unnamed mod', items, monsters, quests };
}
