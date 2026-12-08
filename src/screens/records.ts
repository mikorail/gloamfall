// What you have heard, which keys you use, and the games you keep.
import { audio } from '../audio';
import { importWorld } from '../importing';
import { ACTIONS, keyFor, keyName, rebind, resetKeys } from '../keys';
import { refreshWorld } from '../refresh';
import { SLOTS, adoptSave, loadSlot, saveSlot, slotLabel, wholeSave, loadAuto } from '../saves';
import { autoSaves } from '../worldsave';
import { S, save } from '../state';
import { h, ui } from '../ui';
import { btn, hooks } from './shared';

const row = (name: string, detail: string, ...right: (HTMLElement | string)[]) =>
	h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, name), h('div', { class: 'd' }, detail)), ...right);

export function heardScreen() {
	ui.panel(
		(b) => {
			const list = h('div', null);
			const search = h('input', { type: 'text', placeholder: 'Search what you have heard…' }) as HTMLInputElement;
			const show = () => {
				const q = search.value.trim().toLowerCase();
				const found = [...(S.heard ?? [])].reverse().filter((x) => !q || `${x.who} ${x.town} ${x.text}`.toLowerCase().includes(q));
				list.replaceChildren(
					...(found.length ? found.slice(0, 60).map((x) => row(x.text, `${x.who} · ${x.town} · day ${x.day}`)) : [h('div', { class: 'dim' }, q ? 'Nothing like that.' : 'You have heard nothing worth noting yet.')]),
				);
			};
			search.addEventListener('input', show);
			show();
			b.append(h('h2', null, `Talk journal (${S.heard?.length ?? 0})`), search, list, h('div', { class: 'foot' }, btn('Close', () => ui.close())));
		},
		{ onClose: () => hooks.resume() },
	);
}

export function keysScreen() {
	let waiting = '';
	const render = (b: HTMLElement) => {
		b.append(
			h('h2', null, 'Keys'),
			h('div', { class: 'dim' }, waiting ? 'Press the new key (Escape to keep the old one).' : 'Choose an action to change its key. A key already in use is swapped.'),
			...ACTIONS.map(([action, name]) =>
				row(name, '', h('span', { class: 'p' }, keyName(keyFor(action))), btn(waiting === action ? 'Waiting…' : 'Change', () => {
					waiting = action;
					ui.rerender(render);
					const take = (e: KeyboardEvent) => {
						e.preventDefault();
						e.stopImmediatePropagation();
						window.removeEventListener('keydown', take, true);
						if (e.code !== 'Escape') rebind(action, e.code);
						waiting = '';
						ui.rerender(render);
					};
					window.addEventListener('keydown', take, true);
				}, !!waiting)),
			),
			h('div', { class: 'foot' }, btn('Reset all', () => { resetKeys(); ui.rerender(render); }, !!waiting), btn('Close', () => ui.close(), !!waiting)),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

const pickFile = (then: (text: string) => void) => {
	const input = h('input', { type: 'file', accept: '.json,application/json' }) as HTMLInputElement;
	input.addEventListener('change', () => void input.files?.[0]?.text().then(then));
	input.click();
};

export function savesScreen(inGame = true) {
	let note = '';
	const render = (b: HTMLElement) => {
		const told = (text: string) => {
			note = text;
			ui.rerender(render);
		};
		const resumeLoaded = () => {
			ui.close();
			hooks.reloadSaved();
		};
		b.append(
			h('h2', null, 'Save slots'),
			note ? h('div', { class: 'gold' }, note) : '',
			...SLOTS.map((n) => {
				const label = slotLabel(n);
				return row(`Slot ${n}`, label ?? 'Empty',
					...(inGame ? [btn(label ? 'Overwrite' : 'Save here', () => void saveSlot(n).then((ok) => told(ok ? `Saved to slot ${n}.` : 'Could not save: storage is full.')))] : []),
					btn('Load', () => void loadSlot(n).then((ok) => (ok ? resumeLoaded() : told('That slot could not be read.'))), !label),
				);
			}),
			autoSaves().length ? h('h3', null, 'Autosaves (one a day, last three)') : '',
			...autoSaves().map((a) =>
				row('Autosave', a.label, btn('Load', () => void loadAuto(a.key).then((ok) => (ok ? resumeLoaded() : told('That autosave could not be read.'))))),
			),
			h(
				'div',
				{ class: 'pills' },
				inGame ? btn('Export to file', () => {
					const url = URL.createObjectURL(new Blob([wholeSave()], { type: 'application/json' }));
					h('a', { href: url, download: `gloamfall-${S.player.name}-day${S.day}.json` }).click();
					setTimeout(() => URL.revokeObjectURL(url), 5000);
					audio.sfx('coin');
				}) : '',
				btn('Load from file', () => pickFile((text) => void adoptSave(text).then((ok) => (ok ? resumeLoaded() : told('That file is not a Gloamfall save.'))))),
			),
			inGame && S.world.importedFrom
				? h('div', null,
						h('h3', null, 'This world'),
						h('div', { class: 'dim' }, 'Read its file again to pick up speech, customs, faiths and trade without losing progress.'),
						btn('Refresh from world file', () => pickFile((text) => void importWorld(text).then((fresh) => {
							const planets = [fresh, ...(fresh.universe?.planets.flatMap((p) => (p ? [p.world] : [])) ?? [])];
							const mine = [S.world, ...(S.universe?.planets.flatMap((p) => (p ? [p.world] : [])) ?? [])];
							const done = mine.filter((w) => planets.some((f) => refreshWorld(w, f))).length;
							if (done) void save();
							told(done ? `Refreshed ${done} planet${done > 1 ? 's' : ''}.` : 'That file describes a different world.');
						}, () => told('That file could not be read as a world.')))),
					)
				: '',
			h('div', { class: 'foot' }, btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => (inGame ? hooks.resume() : hooks.toTitle()) });
}
