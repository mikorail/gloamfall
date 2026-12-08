// The character sheet: the player's figure with a slot for each thing worn, and the pack as a grid of icons.
import { SLOT_ICON, avatarKey, avatarParts, drawHelm, drawIcon, iconKind, itemIcon } from '../icons';
import { drawParts } from '../parts';
import { hash } from '../rng';
import { compare, describe, slotFor } from '../items';
import { EQUIP_SLOTS, armorOf, carryWeight, effAttr, hasTrait, maxCarryWeight, maxHp, maxMp, weaponOf } from '../player';
import { MOVE_TEXT } from '../battle';
import { drawDoll } from '../sprites';
import { S } from '../state';
import type { EquipSlot, Item } from '../types';
import { h, ui } from '../ui';
import { btn, hooks } from './shared';

/** what the sheet is called and what its parts are named, by setting */
export const SHEET_WORDS: Record<string, { title: string; pack: string }> = {
	fantasy: { title: 'Adventurer’s Ledger', pack: 'Satchel' },
	mythic: { title: 'Roll of Deeds', pack: 'Offerings' },
	cyberpunk: { title: 'BIOMONITOR // LOADOUT', pack: 'STORAGE' },
	steampunk: { title: 'Outfitting Gauge', pack: 'Valise' },
	dieselpunk: { title: 'FIELD KIT — ISSUE CARD', pack: 'HAVERSACK' },
	wasteland: { title: 'SURVIVOR TALLY', pack: 'SCAVENGE' },
	solarpunk: { title: 'Wayfarer’s Almanac', pack: 'Basket' },
	biopunk: { title: 'Host Readout', pack: 'Pouches' },
	twilight: { title: 'The Hunter’s Book', pack: 'Coffer' },
	cosmic: { title: 'Star Chart of the Self', pack: 'Reliquary' },
};

export interface SheetActions {
	equip: (it: Item) => void;
	drink: (it: Item) => void;
}

type Picked = { slot: EquipSlot } | { item: Item } | null;
let picked: Picked = null;

const SORTS: Record<string, ((a: Item, b: Item) => number) | null> = {
	Newest: null,
	Kind: (a, b) => a.kind.localeCompare(b.kind) || b.value - a.value,
	Value: (a, b) => b.value - a.value,
	Weight: (a, b) => b.weight - a.weight,
};
let order = 'Kind';

export function sheetBody(labels: Record<EquipSlot, string>, actions: SheetActions, redraw: () => void): HTMLElement {
	const p = S.player;
	const genre = S.worldSim.genre;
	const words = SHEET_WORDS[genre] ?? SHEET_WORDS.fantasy;
	// forget a choice that has since been dropped, drunk or stowed
	if (picked && 'item' in picked && !p.inv.includes(picked.item)) picked = null;

	const tile = (icon: HTMLCanvasElement, label: string, on: boolean, empty: boolean, pick: () => void) =>
		h('button', { class: `tile${on ? ' sel' : ''}${empty ? ' empty' : ''}`, title: label, 'aria-label': label, onclick: pick }, icon);

	const slotTile = (sl: EquipSlot) => {
		const it = p.eq[sl];
		const on = !!picked && 'slot' in picked && picked.slot === sl;
		return h(
			'div',
			{ class: 'slot' },
			tile(drawIcon(it ? iconKind(it) : SLOT_ICON[sl], genre, it?.tier ?? 1, 40), `${labels[sl]}: ${it?.name ?? 'empty'}`, on, !it, () => {
				picked = { slot: sl };
				redraw();
			}),
			h('span', null, labels[sl]),
		);
	};

	const doll = document.createElement('canvas');
	doll.className = 'avatar';
	drawDoll(doll, avatarKey(p, genre), () => {
		if (p.eq.head) drawHelm(doll, p.eq.head);
		drawParts(doll, avatarParts(p), hash('kit', p.name));
	});
	const bar = (label: string, now: number, max: number, cls: string) =>
		h('div', { class: `bar ${cls}` }, h('i', { style: `width:${Math.round((100 * now) / Math.max(1, max))}%` }), h('b', null, `${label} ${Math.ceil(now)}/${max}`));
	const hp = p.hp / maxHp(p);
	const state = p.affliction !== 'none' ? p.affliction.toUpperCase() : hp > 0.7 ? 'Hale' : hp > 0.34 ? 'Wounded' : 'Badly hurt';
	const w = weaponOf(p);
	const cw = carryWeight(p);
	const mw = Math.round(maxCarryWeight(p));

	const left: EquipSlot[] = ['head', 'amulet', 'body', 'hands', 'legs', 'feet'];
	const figure = h(
		'div',
		{ class: 'figure' },
		h('div', { class: 'slots' }, ...left.map(slotTile)),
		h(
			'div',
			{ class: 'middle' },
			h('div', { class: `frame${hp <= 0.34 ? ' hurt' : ''}` }, doll),
			h('div', { class: 'state' }, state),
			bar('HP', p.hp, maxHp(p), 'hp'),
			bar('MP', p.mp, maxMp(p), 'mp'),
		),
		h('div', { class: 'slots' }, ...EQUIP_SLOTS.filter((s) => !left.includes(s)).map(slotTile)),
	);

	// like goods share a tile with a count
	const stacks = new Map<string, Item[]>();
	const by = SORTS[order];
	// favourites lead whatever the order
	const sorted = [...p.inv].reverse().sort((a, b) => Number(!!b.fav) - Number(!!a.fav) || (by ? by(a, b) : 0));
	for (const it of sorted) {
		const key = it.slot ? `${it.uid}` : `${it.kind}:${it.name}`;
		stacks.set(key, [...(stacks.get(key) ?? []), it]);
	}
	const grid = h('div', { class: 'grid' });
	for (const list of stacks.values()) {
		const it = list[0];
		const on = !!picked && 'item' in picked && list.includes(picked.item);
		const t = tile(itemIcon(it, genre, 40), it.name, on, false, () => {
			picked = { item: it };
			redraw();
		});
		if (list.length > 1) t.append(h('em', null, `×${list.length}`));
		if (it.fav) t.append(h('em', { style: 'left:2px;right:auto;top:0;bottom:auto' }, '★'));
		grid.append(t);
	}
	if (!p.inv.length) grid.append(h('div', { class: 'dim' }, 'Nothing carried.'));

	const chosen = !picked ? null : 'item' in picked ? picked.item : p.eq[picked.slot];
	const detail = h('div', { class: 'detail' });
	if (chosen) {
		const acts: HTMLElement[] = [];
		if (picked && 'slot' in picked) {
			const sl = picked.slot;
			acts.push(btn('Unequip', () => {
				p.eq[sl] = null;
				p.inv.push(chosen);
				picked = { item: chosen };
				hooks.refresh();
				redraw();
			}));
		} else {
			if (['weapon', 'armor', 'shield', 'bow', 'jewelry'].includes(chosen.kind)) acts.push(btn('Equip', () => actions.equip(chosen), (chosen.heavy && hasTrait(p, 'noPlate')) || false));
			if (chosen.kind === 'potion' || chosen.kind === 'dish') acts.push(btn(chosen.kind === 'dish' ? 'Eat' : 'Drink', () => actions.drink(chosen)));
			const take = () => p.inv.splice(p.inv.indexOf(chosen), 1);
			if (S.society.hasWagon && chosen.kind !== 'relic') acts.push(btn('Wagon', () => { take(); S.society.wagonStash.push(chosen); redraw(); }));
			if (chosen.kind !== 'relic') acts.push(btn('Drop', () => { take(); redraw(); }, !!chosen.fav));
			acts.push(btn(chosen.fav ? 'Unmark ★' : 'Favourite ★', () => {
				const on = !chosen.fav;
				for (const it of p.inv) if (it === chosen || (!chosen.slot && it.kind === chosen.kind && it.name === chosen.name)) it.fav = on;
				redraw();
			}));
		}
		detail.append(
			itemIcon(chosen, genre, 56),
			h('div', { class: 'n' }, h('div', null, chosen.name), h('div', { class: 'd' }, describe(chosen)), chosen.wtype && chosen.kind === 'weapon' ? h('div', { class: 'd' }, MOVE_TEXT[chosen.wtype]) : '', picked && 'item' in picked ? h('div', { class: 'd' }, compare(chosen, p.eq[slotFor(chosen)])) : '', chosen.lore ? h('div', { class: 'd' }, chosen.lore) : ''),
			h('div', { class: 'acts' }, ...acts),
		);
	} else detail.append(h('div', { class: 'dim' }, picked && 'slot' in picked ? 'Nothing worn there.' : 'Choose a thing to see it.'));

	return h(
		'div',
		{ class: 'sheet-body' },
		h(
			'div',
			null,
			figure,
			h('div', { class: 'stats' }, ...(['str', 'agi', 'int', 'end'] as const).map((a) => h('div', null, h('b', null, String(effAttr(p, a))), h('span', null, a.toUpperCase())))),
			h('div', { class: 'dim' }, `Damage ${w.dmg![0]}-${w.dmg![1]} (+${Math.floor(effAttr(p, 'str') / 4)}) · Armour ${armorOf(p)} · Arrows ${p.arrows} · Picks ${p.lockpicks}`),
		),
		h('div', null, h('h3', null, `${words.pack} · ${cw}/${mw}kg${cw > mw ? ' · OVERBURDENED' : ''}`), h('div', { class: 'pills' }, ...Object.keys(SORTS).map((k) => btn(k, () => { order = k; redraw(); }, false, order === k ? 'sel' : ''))), grid, detail),
	);
}
