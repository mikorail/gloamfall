// Every painting in every livery, to judge the art in one place and note the bad ones.
import { LIVERIES } from '../liveries';
import { ART_FILES, artPreview, drawDoll, pinkLeft } from '../sprites';
import { DOLL_PEOPLES, dollKey } from '../doll';
import { h, ui } from '../ui';
import { btn } from './shared';

const STORE = 'gloamfall.badArt';
/** more leftover backdrop than this and the painting is flagged */
const PINK_LIMIT = 3;

const loadBad = (): Set<string> => {
	try {
		return new Set(JSON.parse(localStorage.getItem(STORE) ?? '[]'));
	} catch {
		return new Set();
	}
};
const saveBad = (b: Set<string>) => localStorage.setItem(STORE, JSON.stringify([...b]));

/** marks shown under each painting: kit pasted on, and two dungeon tints */
const SAMPLES = ['h1.w1', 'h3.s1', 'h2.c1', 'tcrypt', 'tfire', 'hd'];

export function artGallery(onClose?: () => void) {
	const bad = loadBad();
	const pink = new Map<string, number>();
	let onlyFlagged = false;
	const tags = new Map<string, HTMLElement>();
	const showPink = (file: string) => {
		const n = pink.get(file) ?? 0;
		const tag = tags.get(file);
		if (!tag || n <= PINK_LIMIT) return;
		tag.textContent = `${n} pink pixels left`;
		tag.style.color = '#ff7070';
	};
	const thumb = (file: string, livery: number, marks?: string) => {
		const id = `${file}:${livery}${marks ? `:${marks}` : ''}`;
		const box = h('div', { class: 'art-thumb', title: `${id} (click to mark bad)`, style: `width:52px;height:52px;display:inline-flex;align-items:flex-end;justify-content:center;margin:2px;cursor:pointer;background:#1c1a20;border:2px solid ${bad.has(id) ? '#d04040' : 'transparent'}` });
		box.addEventListener('click', () => {
			if (bad.has(id)) bad.delete(id);
			else bad.add(id);
			saveBad(bad);
			box.style.borderColor = bad.has(id) ? '#d04040' : 'transparent';
			count.textContent = `${bad.size} marked bad`;
		});
		artPreview(file, livery, marks, (c, plain) => {
			c.style.cssText = 'width:48px;height:48px;image-rendering:pixelated';
			box.append(c);
			if (!pink.has(file)) {
				pink.set(file, pinkLeft(plain));
				showPink(file);
			}
		});
		return box;
	};
	const count = h('span', { class: 'dim' }, `${bad.size} marked bad`);
	let dollRoll = 1;
	/** a row of people put together from parts, fresh on each reroll */
	const dolls = () =>
		Array.from({ length: 48 }, (_, i) => {
			const seed = dollRoll * 7919 + i * 104729;
			const people = DOLL_PEOPLES[i % DOLL_PEOPLES.length];
			const job = ['villager', 'villager', 'merchant', 'guard', 'priest', 'mage', 'ruler'][i % 7];
			const name = dollKey(people, job, i % 9 === 0 ? 0 : i % 11 === 0 ? 2 : 1, seed)!;
			const c = document.createElement('canvas');
			c.style.cssText = 'width:64px;height:64px;image-rendering:pixelated;background:#1c1a20;margin:2px';
			c.title = `${people} ${job} ${name}`;
			drawDoll(c, name, () => {});
			return c;
		});
	const render = (b: HTMLElement) => {
		const files = ART_FILES().filter((f) => !onlyFlagged || (pink.get(f) ?? 0) > PINK_LIMIT || [...bad].some((k) => k.startsWith(`${f}:`)));
		const list = h('textarea', { readonly: true, style: 'width:100%;height:60px;display:none' }) as HTMLTextAreaElement;
		b.append(
			h('h2', null, 'Art gallery'),
			h('div', { class: 'dim' }, `${ART_FILES().length} paintings, ${LIVERIES} liveries each. Click a picture to mark it bad. A red note means backdrop pink was left after cutting out.`),
			h(
				'div',
				{ class: 'menu', style: 'margin:8px 0' },
				count,
				btn(onlyFlagged ? 'Show all' : 'Only flagged or marked', () => {
					onlyFlagged = !onlyFlagged;
					ui.rerender(render);
				}),
				btn('List marked', () => {
					list.value = [...bad].sort().join('\n');
					list.style.display = 'block';
					list.select();
				}),
				btn('Clear marks', () => {
					bad.clear();
					saveBad(bad);
					ui.rerender(render);
				}),
			),
			list,
			...files.map((f) => {
				const tag = h('span', { class: 'dim' }, '');
				tags.set(f, tag);
				showPink(f);
				return h(
					'div',
					{ style: 'margin:10px 0;border-top:1px solid #333;padding-top:6px' },
					h('div', null, h('b', null, f), ' ', tag),
					h('div', null, ...Array.from({ length: LIVERIES }, (_, i) => thumb(f, i))),
					h('div', null, ...SAMPLES.map((m) => thumb(f, 0, m))),
				);
			}),
		);
	};
	ui.panel(render, { onClose });
}
