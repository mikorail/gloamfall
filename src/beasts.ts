// Meeting an animal: watch it, feed it, soothe it, speak with it if you have the Wild Tongue, or take it in.
import { rank } from './perks';
import { audio } from './audio';
import { gainXp } from './player';
import { hash } from './rng';
import { S, save } from './state';
import type { Item } from './types';
import { h, ui } from './ui';

/** the Wild Tongue skill needed before animals' meaning comes through as words */
export const TONGUE = 20;

export interface Beast {
	id: string;
	name: string;
	/** what can be seen of it */
	look: string;
	temper: 'docile' | 'skittish' | 'curious' | 'wary';
	diet: string;
	trust: number;
	fed: boolean;
	calm: boolean;
}

export interface BeastCallbacks {
	soothe: () => void;
	flee: () => void;
	tame: () => void;
	skill: () => number;
	practise: (amount: number) => void;
	/** what the animal knows of the country around */
	water: () => string;
	danger: () => string;
	sights: () => string;
	resume: () => void;
}

const SOUNDS = ['chirrs low in its throat', 'clicks twice and tilts its head', 'huffs and stamps', 'trills and watches your hands', 'rumbles, ears forward', 'whistles through its nose'];
const MIND = {
	docile: ['Grass is good here. Stand quiet and it stays good.', 'You walk loud. You mean no harm. Strange, both.'],
	skittish: ['Everything big eats something. Do you?', 'I know where to run. I am looking at it now.'],
	curious: ['You smell of far places. Tell me. No. Let me smell.', 'What is the shining thing? Is it food? A shame.'],
	wary: ['I let you stand there. Do not take more than that.', 'My herd is mine. Walk around it.'],
};

const foodIn = (inv: Item[]) => inv.findIndex((i) => i.kind === 'ingredient' || i.kind === 'dish');

export function approach(b: Beast, cb: BeastCallbacks) {
	let line = `It ${SOUNDS[hash(b.id) % SOUNDS.length]}.`;
	let thought = 0;
	const mood = () => (b.fed && b.trust >= 3 ? 'at ease with you' : b.calm ? 'calm' : b.temper === 'skittish' ? 'ready to bolt' : b.temper === 'curious' ? 'interested' : 'watchful');
	const button = (label: string, run: () => void, off = false, title = '') => h('button', { onclick: () => { run(); }, disabled: off, title }, label);

	const render = (body: HTMLElement) => {
		const p = S.player;
		const skill = cb.skill();
		const speaks = skill >= TONGUE;
		const say = (text: string) => {
			line = text;
			ui.rerender(render);
		};
		const menu = h(
			'div',
			{ class: 'pills', style: 'margin:8px 0' },
			button('Observe', () => {
				const known = (S.discovered ?? []).includes(b.name);
				if (!known) {
					S.discovered = [...(S.discovered ?? []), b.name];
					gainXp(p, 6).forEach((m) => ui.log(m, 'gold'));
					ui.log(`DISCOVERY: ${b.name}. (${S.discovered.length} species recorded)`, 'gold');
					save();
				}
				say(`${b.look} It is ${mood()}.`);
			}),
			button(b.fed ? 'Already fed' : 'Offer food', () => {
				const i = foodIn(p.inv);
				if (i < 0) return say('You have nothing it would eat. Gather or cook something first.');
				const [food] = p.inv.splice(i, 1);
				b.fed = true;
				b.trust += 2;
				cb.soothe();
				cb.practise(1);
				audio.sfx('harvest');
				save();
				say(`It takes the ${food.name} from your hand and lingers.`);
			}, b.fed),
			button('Soothe', () => {
				if (b.calm || Math.random() < Math.min(0.96, 0.45 + skill * 0.012 + rank('centaurian') * 0.08)) {
					b.trust += b.trust < 3 ? 1 : 0;
					cb.soothe();
					cb.practise(2);
					say('You hold still and murmur. Its breathing slows.');
				} else {
					cb.practise(1);
					ui.close();
					cb.flee();
					ui.log(`The ${b.name} shies away.`, 'info');
				}
			}),
			button('Tame', () => {
				if (S.lifeSim.pets.length >= 2) return say('Two beasts already follow you. It can tell.');
				ui.close();
				cb.tame();
			}, !b.fed || b.trust < 3, !b.fed || b.trust < 3 ? 'Feed it, then soothe it, to win its trust' : ''),
		);
		const words = h('div', { class: 'pills', style: 'margin:6px 0' });
		if (speaks) {
			words.append(
				h('span', { class: 'dim' }, 'Ask it:'),
				button('What are you thinking?', () => {
					cb.practise(1);
					say(`“${MIND[b.temper][(hash(b.id) + thought++) % MIND[b.temper].length]}”`);
				}),
				button('Where is water?', () => say(`“${cb.water()}”`)),
				button('What hunts here?', () => say(`“${cb.danger()}”`)),
				button('What have you seen?', () => say(`“${cb.sights()}”`)),
			);
		} else words.append(h('span', { class: 'dim' }, `Its meaning escapes you. Wild Tongue ${skill} of ${TONGUE}: soothing and feeding animals teaches it.`));
		body.append(
			h('h2', null, `${b.name} — ${mood()}`),
			h('p', { style: 'font-style:italic;min-height:2.4em' }, line),
			menu,
			words,
			h('div', { class: 'foot' }, button('Leave it be', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => cb.resume() });
}
