import { lifeStory } from '../saga';
import { keysScreen, savesScreen } from './records';
import { artGallery } from './gallery';
import { SLOTS, slotLabel } from '../saves';
import { audio, prefs,savePrefs } from '../audio';
import { CLASSES, className,newPlayer } from '../player';
import { importWorld } from '../importing';
import { SKILLS, TRAITS,daggerGauge } from '../skills';
import { S, hasSave,save } from '../state';
import type { Attrs,Cls,CustomClassDef,OverworldData,SkillId,TraitId } from '../types';
import { h, ui } from '../ui';
import { hooks, btn } from './shared';

export let pendingImportWorld: OverworldData | undefined;

/** shown on the title screen, where the HUD log is hidden */
export let importError = '';

export function triggerWorldImport(onLoaded: (w: OverworldData) => void, onError = (msg: string) => ui.log(msg, 'bad')) {
	const inp = document.createElement('input');
	inp.type = 'file';
	inp.accept = '.json,application/json';
	inp.onchange = () => {
		const f = inp.files?.[0];
		if (!f) return;
		const reader = new FileReader();
		reader.onload = () => {
			importWorld(String(reader.result)).then(onLoaded, (err: Error) => onError(`Import failed: ${err.message}`));
		};
		reader.readAsText(f);
	};
	inp.click();
}

// ---------- title ----------
export function titleScreen() {
	ui.showHud(false);
	ui.panel(
		(b) => {
			b.append(
				h('h1', null, 'GLOAMFALL'),
				h('div', { class: 'sub' }, pendingImportWorld ? `Loaded Realmforge Province: ${pendingImportWorld.name}` : '44 Regions · 1,280+ Locations · True 3D Labyrinths · Seamless Wilderness'),
				importError && h('div', { class: 'sub bad' }, importError),
				h(
					'div',
					{ class: 'menu' },
					btn('New Game', chargen),
					btn(
						'Continue',
						() => {
							ui.close();
							hooks.continueGame();
						},
						!hasSave(),
					),
					SLOTS.some((n) => slotLabel(n)) ? btn('Load a slot', () => savesScreen(false)) : '',
					btn('Load save file', () => savesScreen(false)),
					btn('Import Realmforge World (.json)', () =>
						triggerWorldImport((w) => {
							importError = '';
							pendingImportWorld = w;
							ui.log(`Imported Realmforge world: ${w.name} (${w.settlements.length} settlements, ${w.dungeons.length} dungeons).`, 'good');
							titleScreen();
						}, (msg) => {
							importError = msg;
							titleScreen();
						}),
					),
				),
			);
		},
		{ closable: false, narrow: true },
	);
}

// ---------- character creation + custom class builder ----------
export function chargen() {
	let cls: Cls = 'warrior';
	let name = '';
	let pool = 6;
	let extra: Attrs = { str: 0, agi: 0, int: 0, end: 0 };
	let custom: CustomClassDef = {
		name: 'Spellsword',
		hpPer: 6,
		mpPer: 3,
		primary: ['longBlade', 'destruction', 'athletics'],
		major: ['restoration', 'critical', 'dodging'],
		minor: ['lockpicking', 'alteration', 'climbing', 'jumping', 'mercantile', 'thaumaturgy'],
		traits: [],
	};

	const render = (b: HTMLElement) => {
		const base: Attrs = cls === 'custom' ? { str: 8, agi: 8, int: 8, end: 8 } : CLASSES[cls].base;
		const cards = h('div', { class: 'cards' });
		(['warrior', 'mage', 'rogue'] as Exclude<Cls, 'custom'>[]).forEach((c) => {
			cards.append(
				h(
					'div',
					{
						class: 'card' + (c === cls ? ' sel' : ''),
						onclick: () => {
							cls = c;
							pool = 6;
							extra = { str: 0, agi: 0, int: 0, end: 0 };
							ui.rerender(render);
						},
					},
					h('b', null, CLASSES[c].name),
					h('small', null, CLASSES[c].blurb),
				),
			);
		});
		cards.append(
			h(
				'div',
				{
					class: 'card' + (cls === 'custom' ? ' sel' : ''),
					onclick: () => {
						cls = 'custom';
						pool = 8;
						extra = { str: 0, agi: 0, int: 0, end: 0 };
						ui.rerender(render);
					},
				},
				h('b', null, 'Custom Class'),
				h('small', null, 'Pick from 30 skills, advantages and disadvantages.'),
			),
		);

		const attrs = h('div', null);
		(Object.keys(base) as (keyof Attrs)[]).forEach((k) => {
			attrs.append(
				h(
					'div',
					{ class: 'attr' },
					h('span', null, k.toUpperCase()),
					btn('−', () => {
						if (extra[k] > 0) {
							extra[k]--;
							pool++;
							ui.rerender(render);
						}
					}),
					h('b', null, String(base[k] + extra[k])),
					btn('+', () => {
						if (pool > 0) {
							extra[k]++;
							pool--;
							ui.rerender(render);
						}
					}),
				),
			);
		});

		const nameIn = h('input', { type: 'text', placeholder: 'Character Name', maxlength: 20, value: name }) as HTMLInputElement;
		nameIn.addEventListener('input', () => (name = nameIn.value));

		const customBox = h('div', null);
		if (cls === 'custom') {
			const cName = h('input', { type: 'text', placeholder: 'Class Name', maxlength: 20, value: custom.name }) as HTMLInputElement;
			cName.addEventListener('input', () => (custom.name = cName.value || 'Adventurer'));
			const gauge = daggerGauge(custom);
			const toggleSkill = (id: SkillId) => {
				if (custom.primary.includes(id)) custom.primary = custom.primary.filter((x) => x !== id);
				else if (custom.major.includes(id)) custom.major = custom.major.filter((x) => x !== id);
				else if (custom.minor.includes(id)) custom.minor = custom.minor.filter((x) => x !== id);
				else if (custom.primary.length < 3) custom.primary.push(id);
				else if (custom.major.length < 3) custom.major.push(id);
				else if (custom.minor.length < 6) custom.minor.push(id);
				ui.rerender(render);
			};
			const skillPills = h('div', { class: 'pills' });
			for (const sk of SKILLS) {
				const tag = custom.primary.includes(sk.id) ? '[P] ' : custom.major.includes(sk.id) ? '[M] ' : custom.minor.includes(sk.id) ? '[m] ' : '';
				skillPills.append(
					h('span', { class: 'pill' + (tag ? ' sel' : ''), title: sk.desc, onclick: () => toggleSkill(sk.id) }, tag + sk.name),
				);
			}
			const traitPills = h('div', { class: 'pills' });
			for (const tr of TRAITS) {
				const on = custom.traits.includes(tr.id);
				traitPills.append(
					h(
						'span',
						{
							class: 'pill' + (on ? ' sel' : ''),
							title: tr.desc,
							onclick: () => {
								custom.traits = on ? custom.traits.filter((x) => x !== tr.id) : [...custom.traits, tr.id as TraitId];
								ui.rerender(render);
							},
						},
						`${tr.name} (${tr.pts > 0 ? '+' : ''}${tr.pts})`,
					),
				);
			}
			customBox.append(
				h('h3', null, 'Custom Class Builder'),
				cName,
				h(
					'div',
					{ class: 'attr', style: 'margin-top:8px' },
					h('span', { style: 'width:90px' }, `HP/lvl: ${custom.hpPer}`),
					btn('−', () => { custom.hpPer = Math.max(4, custom.hpPer - 1); ui.rerender(render); }),
					btn('+', () => { custom.hpPer = Math.min(12, custom.hpPer + 1); ui.rerender(render); }),
					h('span', { style: 'width:90px;margin-left:16px' }, `MP/lvl: ${custom.mpPer}`),
					btn('−', () => { custom.mpPer = Math.max(1, custom.mpPer - 1); ui.rerender(render); }),
					btn('+', () => { custom.mpPer = Math.min(8, custom.mpPer + 1); ui.rerender(render); }),
				),
				h('div', { class: 'dim', style: 'font-size:12px;margin-top:4px' }, `30 Skills — click to pick Primary [P] (${custom.primary.length}/3), Major [M] (${custom.major.length}/3), Minor [m] (${custom.minor.length}/6):`),
				skillPills,
				h('div', { class: 'dim', style: 'font-size:12px;margin-top:6px' }, 'Advantages (+) & Disadvantages (−):'),
				traitPills,
				h('div', { class: 'gold', style: 'font-size:13px;margin-top:4px' }, `Advancement Dagger: ${gauge >= 0 ? '+' : ''}${gauge} (${gauge > 6 ? 'Slow' : gauge < -4 ? 'Fast' : 'Balanced'} leveling)`),
			);
		}

		b.append(
			h('h2', null, 'Create your character'),
			nameIn,
			h('h3', null, 'Class'),
			cards,
			customBox,
			h('h3', null, `Attributes — ${pool} points left`),
			attrs,
			h(
				'div',
				{ class: 'foot' },
				btn('Back', titleScreen),
				btn('Begin', () => {
					const a: Attrs = { str: base.str + extra.str, agi: base.agi + extra.agi, int: base.int + extra.int, end: base.end + extra.end };
					ui.close();
					const w = pendingImportWorld;
					pendingImportWorld = undefined;
					hooks.startNew(newPlayer(name.trim(), cls, a, cls === 'custom' ? custom : undefined), w);
				}),
			),
		);
	};
	ui.panel(render, { closable: false });
}

// ---------- pause / settings / accessibility ----------
export function pauseMenu() {
	const render = (b: HTMLElement) => {
		const chk = (label: string, val: boolean, on: (v: boolean) => void) => {
			const i = h('input', { type: 'checkbox' }) as HTMLInputElement;
			i.checked = val;
			i.addEventListener('change', () => on(i.checked));
			return h('label', { class: 'attr', style: 'cursor:pointer' }, i, h('span', null, label));
		};
		b.append(
			h('h2', null, 'Paused & Settings'),
			slider('SFX Vol', prefs.vol, 0, 1, (v) => { audio.setVolume(v); savePrefs(); audio.sfx('ui'); }),
			slider('Music Vol', prefs.musicVol, 0, 1, (v) => { audio.setMusicVolume(v); savePrefs(); }),
			slider('Brightness', prefs.bright, 0.6, 2, (v) => { prefs.bright = v; savePrefs(); hooks.applyPrefs(); }),
			slider(`FOV (${Math.round(prefs.fov)}°)`, prefs.fov, 55, 100, (v) => { prefs.fov = v; savePrefs(); hooks.applyPrefs(); }, 1),
			slider('Mouse Sens', prefs.sens, 0.4, 2.5, (v) => { prefs.sens = v; savePrefs(); }),
			chk('Invert Y-Axis', prefs.invertY, (v) => { prefs.invertY = v; savePrefs(); }),
			chk('Reduced Motion (No Head Bob)', prefs.reducedMotion, (v) => { prefs.reducedMotion = v; savePrefs(); }),
			chk('Pixel Art Look (art changes after a reload)', prefs.pixelArt, (v) => { prefs.pixelArt = v; savePrefs(); hooks.applyPrefs(); }),
			chk('3D Hands and Weapon', prefs.hands3d, (v) => { prefs.hands3d = v; savePrefs(); }),
			chk('High Contrast UI', prefs.highContrast, (v) => { prefs.highContrast = v; savePrefs(); ui.applyA11y(); }),
			chk('Large HUD Text', prefs.largeText, (v) => { prefs.largeText = v; savePrefs(); ui.applyA11y(); }),
			h('div', { class: 'attr' }, h('span', null, 'Graphics'), ...(['low', 'medium', 'high'] as const).map((q) => btn(q, () => { prefs.quality = q; savePrefs(); hooks.applyPrefs(); ui.rerender(render); }, false, prefs.quality === q ? 'sel' : ''))),
			h('div', { class: 'dim' }, 'Crowd size and the distant skyline change on entering the next area.'),
			h(
				'div',
				{ class: 'menu', style: 'margin-top:12px' },
				btn('Resume', () => ui.close()),
				btn('Save game', () => { ui.close(); void save().then((ok) => { if (ok) ui.log('Game saved.', 'info'); }); }),
				btn('Save slots & files', () => savesScreen()),
				btn('Change keys', () => keysScreen()),
				btn('Art gallery', () => artGallery(() => hooks.resume())),
				btn('Import Realmforge World (.json)', () =>
					triggerWorldImport((w) => {
						S.world = w;
						S.universe = w.universe;
						delete w.universe;
						S.settlementId = w.settlements[0]?.id ?? 'gloamford';
						save();
						ui.close();
						hooks.reloadTown();
						ui.log(`Loaded Realmforge province: ${w.name}!`, 'gold');
					}),
				),
				btn('Quit to title', () => { save(); hooks.toTitle(); }),
			),
		);
	};
	ui.panel(render, { narrow: true, onClose: () => hooks.resume() });
}

export function slider(label: string, val: number, min: number, max: number, on: (v: number) => void, step = 0.05) {
	const i = h('input', { type: 'range', min, max, step, value: val, style: 'flex:1' }) as HTMLInputElement;
	i.addEventListener('input', () => on(parseFloat(i.value)));
	return h('div', { class: 'attr' }, h('span', { style: 'width:110px' }, label), i);
}

export function deathScreen() {
	ui.panel(
		(b) => {
			b.append(
				h('h2', { class: 'bad' }, 'You have fallen'),
				h('p', null, 'You wake in town, robbed of half your coin.'),
				h('div', { class: 'foot' }, btn('Awaken', () => { ui.close(); hooks.respawn(); })),
			);
		},
		{ closable: false, narrow: true },
	);
}

export function victoryScreen() {
	const won = S.mainAct >= 5;
	ui.panel(
		(b) => {
			b.append(
				h('h2', { class: 'gold' }, won ? 'The Seal Stands Whole' : `The chronicle of ${S.player.name}`),
				won ? h('p', null, `Bards will sing of ${S.player.name}, ${className(S.player)} of legend.`) : '',
				...lifeStory().map((line) => h('p', null, line)),
				h('div', { class: 'foot' }, btn(won ? 'Continue Adventure' : 'Close', () => ui.close())),
			);
		},
		{ narrow: true, onClose: () => hooks.resume() },
	);
}
