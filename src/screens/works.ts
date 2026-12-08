// The workbench, and the running of an outpost.
import { audio } from '../audio';
import { RECIPES, canMake, craft, needText } from '../crafting';
import { localRecipes } from '../craftwork';
import { nextUid } from '../items';
import { WORKS, build, gather, ripe, type Outpost } from '../outposts';
import { maxHp, maxMp } from '../player';
import { S, save, sleepUntilMorning } from '../state';
import { h, ui } from '../ui';
import { cookingScreen } from './gear';
import { btn, hooks } from './shared';

const row = (name: string, detail: string, ...right: (HTMLElement | string)[]) =>
	h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, name), h('div', { class: 'd' }, detail)), ...right);

export function craftingScreen() {
	const render = (b: HTMLElement) => {
		b.append(
			h('h2', null, 'Workbench'),
			...[...RECIPES, ...localRecipes()].map((r) =>
				row(r.name, `${r.desc} Needs ${needText(r)}.`, btn('Make', () => {
					if (!craft(r)) return;
					audio.sfx('mine');
					ui.log(`Made: ${r.name}.`, 'good');
					save();
					hooks.refresh();
					ui.rerender(render);
				}, !canMake(r))),
			),
			h('div', { class: 'foot' }, btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

export function outpostScreen(o: Outpost, changed: () => void) {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const again = () => {
			save();
			hooks.refresh();
			ui.rerender(render);
		};
		const has = (id: string) => o.built.includes(id);
		b.append(
			h('h2', null, 'Your outpost'),
			h('div', { class: 'gold' }, `${p.gold}g`),
			h(
				'div',
				{ class: 'pills' },
				has('tent') && btn('Sleep until morning', () => {
					sleepUntilMorning();
					p.hp = maxHp(p);
					p.mp = maxMp(p);
					for (const c of S.companions) c.hp = c.maxHp;
					ui.log('You wake rested on your own ground.', 'good');
					again();
					ui.close();
				}),
				has('fire') && btn('Cook', () => cookingScreen()),
				has('bench') && btn('Workbench', () => craftingScreen()),
				has('garden') && btn(`Gather garden (${ripe(o)})`, () => {
					const n = gather(o, nextUid);
					audio.sfx('harvest');
					ui.log(`You gather ${n} crop${n === 1 ? '' : 's'}.`, 'good');
					again();
				}, !ripe(o)),
			),
			h('h3', null, 'Building'),
			...Object.entries(WORKS).map(([id, w]) =>
				row(w.name, w.desc, h('span', { class: 'p' }, has(id) ? 'built' : `${w.cost}g`), btn('Build', () => {
					if (!build(o, id)) return;
					audio.sfx('mine');
					changed();
					again();
				}, has(id) || p.gold < w.cost)),
			),
			h('div', { class: 'foot' }, btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
