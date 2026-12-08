// Trade in what each people make: buy at the source, sell far from it.
import { audio } from '../audio';
import { buyPrice, cargoKey, goodsOf, readCargo, sellPrice } from '../lawcraft';
import { useSkill } from '../skills';
import { S, save } from '../state';
import { h, ui } from '../ui';
import { btn, hooks } from './shared';

/** loads one traveller can manage, more with a wagon */
export const holdSize = () => (S.society.hasWagon ? 40 : 12);

export function marketScreen() {
	const render = (b: HTMLElement) => {
		const town = S.world.settlements.find((s) => s.id === S.settlementId);
		if (!town) return;
		const p = S.player;
		const cargo = S.underworld.cargo;
		const held = Object.entries(cargo).filter(([k, n]) => n > 0 && readCargo(k));
		const load = held.reduce((sum, [, n]) => sum + n, 0);
		const done = () => {
			useSkill(p, 'mercantile', 1);
			audio.sfx('coin');
			save();
			hooks.refresh();
			ui.rerender(render);
		};
		const row = (name: string, detail: string, price: number, label: string, act: () => void, off: boolean) =>
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, name), h('div', { class: 'd' }, detail)), h('span', { class: 'p' }, `${price}g`), btn(label, act, off));

		const stock = goodsOf(town).map((g) => {
			const price = buyPrice(g, town);
			const key = cargoKey(g, town);
			return row(g.name, `${g.kind} · held from here: ${cargo[key] ?? 0}`, price, 'Buy', () => {
				if (p.gold < price) return;
				p.gold -= price;
				cargo[key] = (cargo[key] ?? 0) + 1;
				done();
			}, p.gold < price || load >= holdSize());
		});
		const mine = held.map(([key, n]) => {
			const c = readCargo(key)!;
			const price = sellPrice(key, town);
			const origin = S.world.settlements.find((s) => s.id === c.from)?.name ?? 'another world';
			return row(`${c.name} × ${n}`, `bought in ${origin}`, price, 'Sell', () => {
				p.gold += price;
				if (n <= 1) delete cargo[key];
				else cargo[key] = n - 1;
				done();
			}, false);
		});

		b.append(
			h('h2', null, `Market — ${town.name}`),
			h('div', { class: 'gold' }, `${p.gold}g · carrying ${load} of ${holdSize()}`),
			h('h3', null, 'Made here'),
			...(stock.length ? stock : [h('div', { class: 'dim' }, 'Nothing is made here for sale.')]),
			h('h3', null, 'Your goods'),
			...(mine.length ? mine : [h('div', { class: 'dim' }, 'You carry no trade goods.')]),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
