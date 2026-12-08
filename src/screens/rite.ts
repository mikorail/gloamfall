// Standing witness to a rite held in the street.
import { breakTaboo } from '../lawcraft';
import { audio } from '../audio';
import { localCulture, markAttended } from '../culturelife';
import { fill, settingOf } from '../speech';
import { S, save } from '../state';
import type { CultureRite } from '../types';
import { h, ui } from '../ui';
import { btn, curRegionRep, hooks } from './shared';

export function riteScreen(rite: CultureRite, done: () => void) {
	const people = localCulture().name;
	let step = 0;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const last = step >= rite.steps.length - 1;
		const finish = (gift: number) => {
			p.gold -= gift;
			const region = S.world.settlements.find((s) => s.id === S.settlementId)?.region ?? '';
			S.society.regionRep[region] = curRegionRep() + (gift ? 8 : 3);
			markAttended(rite.name);
			audio.sfx('grace');
			ui.log(gift ? `Your gift is received with thanks. (+8 standing with the ${people})` : `You stood with them to the end. (+3 standing with the ${people})`, 'good');
			save();
			done();
			hooks.refresh();
			ui.close();
		};
		b.append(
			h('h2', null, `${rite.name} — a ${people} rite`),
			h('p', { style: 'font-style:italic;min-height:3em' }, fill(rite.steps[step], settingOf())),
			rite.song && last ? h('p', { class: 'dim' }, fill(rite.song, settingOf())) : '',
			h(
				'div',
				{ class: 'pills' },
				!last && btn('Watch on', () => { step++; ui.rerender(render); }),
				last && btn('Bow and take your leave', () => finish(0)),
				last && btn('Offer a gift (15g)', () => finish(15), p.gold < 15),
			),
			h('div', { class: 'foot' }, btn('Slip away', () => {
				ui.close();
				const rebuke = last ? null : breakTaboo('turn_back');
				if (rebuke) ui.log(rebuke, 'bad');
			})),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
