import { craftingScreen } from './works';
import { outpostNear } from '../outposts';
import { bestiaryScreen, petsScreen } from './beastbook';
import { comrades, troubleOf } from '../banter';
import { acceptJob } from '../jobs';
import { audio } from '../audio';
import { cookDish, describeFoodTag } from '../cooking';
import { describe } from '../items';
import { spellManaCost } from '../magic';
import { type CompOrder } from '../people';
import { className,hasTrait,maxHp,maxMp } from '../player';
import { SKILLS, TRAITS } from '../skills';
import { S, save } from '../state';
import type { EquipSlot,Item } from '../types';
import { h, ui } from '../ui';
import { hooks, btn } from './shared';
import { SHEET_WORDS, sheetBody } from './sheet';
import { itemIcon } from '../icons';

export const SLOT_LABELS: Record<EquipSlot, string> = {
	weapon: 'Weapon',
	offhand: 'Offhand/Shield',
	ranged: 'Ranged/Bow',
	head: 'Head',
	body: 'Torso',
	legs: 'Legs',
	hands: 'Hands',
	feet: 'Feet',
	ring1: 'Ring 1',
	ring2: 'Ring 2',
	amulet: 'Amulet',
};

// ---------- inventory + 11-slot paperdoll + 30 skills + wagon ----------
/** crafting needs a bench: any town lends one, or the workbench at your own outpost */
function craftAllowed() {
	if (S.loc.kind === 'town') return true;
	const g = hooks.worldPos();
	return !!g && !!outpostNear(g.x, g.z, 6)?.built.includes('bench');
}

export function inventory(tab: 'pack' | 'skills' | 'wagon' = 'pack') {
	let cur = tab;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const tabs = h(
			'div',
			{ class: 'pills' },
			btn('Figure & Pack', () => { cur = 'pack'; ui.rerender(render); }, false, cur === 'pack' ? 'sel' : ''),
			btn('30 Skills & Traits', () => { cur = 'skills'; ui.rerender(render); }, false, cur === 'skills' ? 'sel' : ''),
			S.society.hasWagon && btn(`Wagon Stash (${S.society.wagonStash.length})`, () => { cur = 'wagon'; ui.rerender(render); }, false, cur === 'wagon' ? 'sel' : ''),
		);

		const body = h('div', null);
		if (cur === 'pack') {
			const equip = (it: Item) => {
				if ((it.kind === 'armor' || it.kind === 'shield') && it.heavy && hasTrait(p, 'noPlate')) {
					return ui.log('Your class forbids heavy armor.', 'bad');
				}
				let key: EquipSlot = it.slot ?? (it.kind === 'weapon' ? 'weapon' : it.kind === 'bow' ? 'ranged' : it.kind === 'shield' ? 'offhand' : 'body');
				if (key === 'ring1' && p.eq.ring1 && !p.eq.ring2) key = 'ring2';
				const old = p.eq[key];
				p.inv.splice(p.inv.indexOf(it), 1);
				if (old) p.inv.push(old);
				p.eq[key] = it;
				hooks.refresh();
				ui.rerender(render);
			};
			body.append(sheetBody(SLOT_LABELS, { equip, drink: (it) => { drink(it); ui.rerender(render); } }, () => ui.rerender(render)));
		} else if (cur === 'skills') {
			const skList = h('div', { class: 'cols' });
			const cats: ('combat' | 'magic' | 'stealth' | 'social')[] = ['combat', 'magic', 'stealth', 'social'];
			for (const cat of cats) {
				const col = h('div', null, h('h3', null, cat.toUpperCase()));
				for (const sk of SKILLS.filter((x) => x.cat === cat)) {
					col.append(
						h(
							'div',
							{ class: 'row' },
							h('div', { class: 'n' }, h('div', null, sk.name), h('div', { class: 'd' }, sk.desc)),
							h('span', { class: 'p' }, String(p.skills?.[sk.id] ?? 5)),
						),
					);
				}
				skList.append(col);
			}
			body.append(
				skList,
				p.traits?.length
					? h('div', { style: 'margin-top:10px' }, h('h3', null, 'Traits'), h('div', { class: 'dim' }, p.traits.map((t) => TRAITS.find((x) => x.id === t)?.name ?? t).join(' · ')))
					: '',
			);
		} else if (cur === 'wagon') {
			const list = h('div', null);
			if (!S.society.wagonStash.length) list.append(h('div', { class: 'dim' }, 'Your wagon is empty.'));
			for (const it of S.society.wagonStash) {
				list.append(
					h(
						'div',
						{ class: 'row' },
						itemIcon(it, S.worldSim.genre),
						h('div', { class: 'n' }, h('div', null, it.name), h('div', { class: 'd' }, describe(it))),
						btn('Take', () => {
							S.society.wagonStash.splice(S.society.wagonStash.indexOf(it), 1);
							p.inv.push(it);
							ui.rerender(render);
						}),
					),
				);
			}
			body.append(h('h3', null, 'Wagon Cargo'), list);
		}

		// the sheet takes the look of the setting it is read in
		b.classList.add('sheet', `theme-${S.worldSim.genre}`);
		b.append(
			h('h2', null, (SHEET_WORDS[S.worldSim.genre] ?? SHEET_WORDS.fantasy).title),
			h('div', { class: 'dim' }, `${p.name} — ${className(p)} level ${p.lvl} · ${p.gold}g${p.affliction !== 'none' ? ` · Affliction: ${p.affliction.toUpperCase()}` : ''}`),
			tabs,
			body,
			h(
				'div',
				{ class: 'foot' },
				// a bench can be borrowed in any town; in the wild you need your own
				btn('Craft', () => craftingScreen(), !craftAllowed(), craftAllowed() ? '' : 'dim'),
				btn('Close', () => ui.close()),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

export function drink(it: Item): boolean {
	const p = S.player;
	if (it.heal) {
		if (p.hp >= maxHp(p)) {
			ui.log('You are already healthy.', 'info');
			return false;
		}
		p.hp = Math.min(maxHp(p), p.hp + it.heal);
	} else if (it.mana) {
		if (p.mp >= maxMp(p)) {
			ui.log('Your mana is full.', 'info');
			return false;
		}
		p.mp = Math.min(maxMp(p), p.mp + it.mana);
	} else if (it.buff) {
		if (it.buff.kind === 'cure' && p.affliction !== 'none') {
			p.affliction = 'none';
			p.beastForm = false;
			ui.log('Your affliction is cured!', 'good');
		}
		hooks.applyBuff(it.buff);
	}
	p.inv.splice(p.inv.indexOf(it), 1);
	audio.sfx('potion');
	if (it.kind === 'dish' && S.companions.length) {
		for (const c of S.companions) {
			c.hp = Math.min(c.maxHp, c.hp + 20);
			c.loyalty = Math.min(100, c.loyalty + 5);
		}
		ui.log(`You share ${it.name} with your companions (+loyalty, +HP).`, 'good');
	} else {
		ui.log(`You ${it.kind === 'dish' ? 'eat' : 'drink'} the ${it.name}.`, 'good');
	}
	hooks.refresh();
	return true;
}

// ---------- spellbook ----------
export function spellbook() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const list = h('div', null);
		for (const sp of p.spells) {
			const sel = p.activeSpell === sp.id;
			const cost = spellManaCost(sp, p);
			list.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', { class: sel ? 'gold' : '' }, sp.name + (sp.custom ? ' [Custom]' : '')), h('div', { class: 'd' }, `${sp.effect} · ${sp.target} · ${sp.element} · power ${sp.power}${sp.duration ? ` · ${sp.duration}s` : ''}`)),
					h('span', { class: 'p' }, `${cost} MP`),
					btn(sel ? 'Active' : 'Select', () => {
						p.activeSpell = sp.id;
						hooks.refresh();
						ui.rerender(render);
					}, sel),
				),
			);
		}
		b.append(
			h('h2', null, 'Spellbook'),
			h('div', { class: 'dim', style: 'margin-bottom:8px' }, 'Press F or Right-Click to cast your active spell.'),
			list,
			h('div', { class: 'foot' }, btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

export function cookingScreen() {
	let selA: Item | null = null;
	let selB: Item | null = null;
	const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
	const render = (b: HTMLElement) => {
		const p = S.player;
		const ings = p.inv.filter((i) => i.kind === 'ingredient');
		const list = h('div', null);
		if (ings.length < 2) list.append(h('div', { class: 'dim' }, 'You need at least 2 cooking ingredients. Buy local staples at an Inn or hunt wildlife!'));
		for (const ing of ings) {
			const picked = ing === selA || ing === selB;
			list.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, ing.name), h('div', { class: 'd' }, describeFoodTag(ing.foodTag))),
					btn(picked ? 'Selected' : 'Pick', () => {
						if (ing === selA) selA = null;
						else if (ing === selB) selB = null;
						else if (!selA) selA = ing;
						else if (!selB) selB = ing;
						ui.rerender(render);
					}, false, picked ? 'sel' : ''),
				),
			);
		}
		b.append(
			h('h2', null, 'Hearth & Campfire Cooking'),
			h('div', { class: 'dim' }, `Combine 2 ingredients into a regional dish (shared with Companions when eaten). Selected: ${selA?.name ?? '—'} + ${selB?.name ?? '—'}`),
			list,
			h(
				'div',
				{ class: 'foot' },
				btn(
					'Cook Dish',
					() => {
						if (!selA || !selB) return;
						const { dish, recipeName } = cookDish(selA, selB, S.world, curSet);
						p.inv.splice(p.inv.indexOf(selA), 1);
						p.inv.splice(p.inv.indexOf(selB), 1);
						p.inv.push(dish);
						if (!S.cookbook.includes(recipeName)) S.cookbook.push(recipeName);
						audio.sfx('potion');
						ui.log(`Cooked ${dish.name}!`, 'gold');
						selA = selB = null;
						save();
						hooks.refresh();
						ui.rerender(render);
					},
					!selA || !selB,
				),
				btn('Close', () => ui.close()),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- companions screen (P) ----------
export function companionsScreen() {
	const render = (b: HTMLElement) => {
		const list = h('div', null);
		if (!S.companions.length) {
			list.append(h('div', { class: 'dim' }, 'No companions yet. Talk to travellers or world notables in towns and taverns to recruit them!'));
		}
		for (const c of S.companions) {
			list.append(
				h(
					'div',
					{ class: 'row' },
					h(
						'div',
						{ class: 'n' },
						h('div', { class: 'gold' }, `${c.name} — ${c.title} (Lv ${c.lvl})`),
						h('div', { class: 'd' }, `HP ${Math.ceil(c.hp)}/${c.maxHp} · Loyalty ${c.loyalty}/100 · Kills ${c.kills} · ${c.bio}`),
						h(
							'div',
							{ class: 'pills' },
							...(['follow', 'stay', 'guard', 'passive'] as CompOrder[]).map((ord) =>
								btn(ord, () => { c.order = ord; save(); ui.rerender(render); }, false, c.order === ord ? 'sel' : ''),
							),
							...(troubleOf(c)
								? [btn('Ask what troubles them', () => {
										const job = troubleOf(c);
										if (!job) return;
										acceptJob(job);
										save();
										ui.log(job.desc, 'gold');
										ui.rerender(render);
									})]
								: []),
							btn('Dismiss', () => {
								S.companions.splice(S.companions.indexOf(c), 1);
								hooks.syncCompanions();
								save();
								ui.log(`${c.name} parts ways with you.`, 'info');
								ui.rerender(render);
							}),
						),
					),
				),
			);
		}
		b.append(
			h('h2', null, `Companions (${comrades().length}/3)`),
			list,
			h('div', { class: 'foot' }, btn('Your beasts', () => petsScreen()), btn('Bestiary', () => bestiaryScreen()), btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
