// Words with someone who means you harm: ask their business, threaten, persuade, buy them off or yield.
import { audio } from '../audio';
import type { Monster } from '../game/shared';
import { QUESTIONS, TEMPERS, UNBOUGHT, answer, foeFee, persona, sways, type Question } from '../persona';
import { S, save } from '../state';
import { h, ui } from '../ui';
import { btn, hooks } from './shared';

export interface ParleyEnd {
	/** they walk away for good */
	leave: (m: Monster) => void;
	/** they stand down but stay (a great one is not so easily sent off) */
	calm: (m: Monster) => void;
	enrage: (m: Monster) => void;
}

export function parleyScreen(m: Monster, trade: string, end: ParleyEnd): void {
	const who = persona(m.key);
	const temper = TEMPERS[who.temper];
	let line = m.boss ? 'You would speak? Speak, then.' : temper.open;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const again = () => ui.rerender(render);
		const hurt = 1 - m.hp / m.maxHp;
		const tried = (m.tried ??= []);
		const fee = foeFee(p.lvl, who.temper);
		const charm = ((p.skills.etiquette ?? 0) + (p.skills.streetwise ?? 0)) / 20;
		const settle = (text: string) => {
			ui.close();
			ui.log(text, 'good');
			if (m.boss) end.calm(m);
			else end.leave(m);
			save();
		};
		const fail = (text: string) => {
			ui.close();
			ui.log(text, 'bad');
			end.enrage(m);
		};
		const trySway = (kind: 'threaten' | 'persuade') => {
			tried.push(kind);
			const roll = Math.random() * (m.boss ? 0.5 : 1) + (m.boss ? 0.5 : 0);
			if (sways(kind, who.temper, p.lvl - m.level, charm, hurt, roll)) settle(kind === 'threaten' ? `${m.name} thinks better of it and backs away.` : `${m.name} hears you out, and lets it go.`);
			else fail(kind === 'threaten' ? `${m.name} only laughs, and comes on.` : `${m.name} has heard enough.`);
		};
		b.append(
			h('h2', null, m.name),
			h('div', { class: 'dim' }, `${trade} · ${who.temper}`),
			h('p', null, `“${line}”`),
			h('div', { class: 'pills' }, ...(['self', 'seen', 'want', 'fear'] as Question[]).map((q) => btn(QUESTIONS[q], () => {
				line = answer(who, q, m.person ?? m.name, trade);
				again();
			}))),
			h('div', { class: 'pills', style: 'margin:8px 0' },
				btn('Threaten', () => trySway('threaten'), tried.includes('threaten')),
				btn('Persuade', () => trySway('persuade'), tried.includes('persuade')),
				UNBOUGHT.has(m.type) ? h('span', null) : btn(`Bribe (${fee}g)`, () => {
					if (p.gold < fee) return;
					p.gold -= fee;
					audio.sfx('coin');
					settle(`${m.name} pockets ${fee}g and finds somewhere else to be.`);
				}, p.gold < fee),
				UNBOUGHT.has(m.type) || m.boss ? h('span', null) : btn('Surrender your purse', () => {
					const lost = p.gold;
					p.gold = 0;
					settle(lost ? `You hand over ${lost}g. ${m.name} leaves you your life.` : `You have nothing to give; ${m.name} shrugs and walks off.`);
				}),
			),
			h('div', { class: 'foot' }, btn('Enough talk', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
