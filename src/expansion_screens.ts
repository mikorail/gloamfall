import { boost } from './skilltree';
import { refillGadgets } from './stealth';
import { audio, setMusicGenre } from './audio';
import { generateWorldBooks, makeBookItem, readBook } from './books';
import {
	TOTAL_BESTIARY_SPECIES,
	TOTAL_FLORA_SPECIES,
	getFloraEntry,
	getSpeciesEntry,
	getTransitTimetable,
} from './cyclesim';
import { GENRE_PROFILES, createHackPuzzle, genreDungeonsFor, makeGenreFirearm } from './multigenre';
import { maxHp, maxMp } from './player';
import { claimVaultLegendary } from './relics';
import { COVENANTS, drinkCrimsonFlask, restAtGrace, toggleTrickWeapon, type CovenantId } from './souls';
import { S, advanceClock, save } from './state';
import {
	AMMO_LABEL,
	AMMO_ORDER,
	chaosTier,
	lightGemLabel,
	type ImmersivePower,
} from './stealth';
import type { DungeonDef } from './types';
import { h, ui } from './ui';

function openModal(title: string, buildBody: (box: HTMLElement) => void) {
	ui.panel((box) => {
		box.append(h('h2', null, title));
		buildBody(box);
		box.append(h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { onclick: () => ui.close() }, 'Close')));
	});
}

/** Milestone #19: City Library & Bookseller */
export function libraryScreen(onRefresh: () => void) {
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	const worldBooks = generateWorldBooks(S.world, town?.cultureId, town?.religionId);
	openModal('Grand Library & Bookseller', (box) => {
		box.append(
			h('p', { class: 'sub' }, `Grand Library & Bookseller — ${S.codex.length} volume(s) archived in your Codex. Gold: ${S.player.gold}g`),
		);
		const list = h('div', { class: 'list' });
		for (const bk of worldBooks) {
			const owned = S.codex.some((c) => c.id === bk.id);
			const row = h('div', { class: 'row' });
			row.append(
				h(
					'div',
					null,
					h('b', null, `${bk.title}${bk.skillId ? ` [${bk.skillId} +5]` : ''}`),
					h('div', { class: 'sub' }, `${bk.author} · ${bk.category.toUpperCase()} · ${bk.value}g`),
				),
			);
			if (!bk.skillId || owned) {
				row.append(
					h(
						'button',
						{
							onclick: () => {
								const msg = readBook(bk, S.codex, S.player.skills);
								ui.log(msg, 'gold');
								save();
								onRefresh();
								libraryScreen(onRefresh);
							},
						},
						owned ? 'Read' : 'Study Free',
					),
				);
			} else {
				row.append(
					h(
						'button',
						{
							onclick: () => {
								if (S.player.gold < bk.value) {
									ui.log(`Need ${bk.value}g to buy "${bk.title}".`, 'bad');
									return;
								}
								S.player.gold -= bk.value;
								S.player.inv.push(makeBookItem(bk));
								const msg = readBook(bk, S.codex, S.player.skills);
								audio.sfx('coin');
								ui.log(msg, 'gold');
								save();
								onRefresh();
								libraryScreen(onRefresh);
							},
						},
						`Buy & Read (${bk.value}g)`,
					),
				);
			}
			list.append(row);
		}
		box.append(list);
	});
}

/** Milestone #19 & #21: Personal Codex, Cycle of Life Chronicle & 854/360 Field Guide */
export function codexScreen(tab: 'books' | 'cycle' | 'field' = 'books') {
	openModal('Codex & World Chronicle', (box) => {
		const tabs = h('div', { class: 'tabs' });
		for (const [id, label] of [
			['books', `Codex (${S.codex.length})`],
			['cycle', `Cycle of Life (Yr ${S.cycleSim.year})`],
			['field', `Field Guide (${S.cycleSim.discoveredSpecies.length}/${TOTAL_BESTIARY_SPECIES})`],
		] as const) {
			tabs.append(h('button', { class: tab === id ? 'on' : '', onclick: () => codexScreen(id) }, label));
		}
		box.append(tabs);

		if (tab === 'books') {
			if (!S.codex.length) {
				box.append(h('p', { class: 'sub' }, 'No books read yet. Visit a City Library or Bookseller to collect histories, cultural lore, and skill treatises.'));
			} else {
				for (const bk of S.codex) {
					const card = h('div', { class: 'card' }, h('b', null, `${bk.title} — ${bk.author}`));
					for (const pg of bk.pages) card.append(h('p', { class: 'sub' }, pg));
					box.append(card);
				}
			}
		} else if (tab === 'cycle') {
			const living = S.cycleSim.citizens.filter((c) => c.alive);
			box.append(
				h('p', { class: 'sub' }, `Province Year ${S.cycleSim.year} · ${living.length} tracked living citizens (${S.cycleSim.citizens.filter((c) => !c.alive).length} passed).`),
			);
			const chron = h('div', { class: 'card' }, h('b', null, 'Living Chronicle'));
			for (const line of S.cycleSim.chronicle.slice(-10).reverse()) {
				chron.append(h('div', { class: 'sub' }, `• ${line}`));
			}
			box.append(chron);
			const list = h('div', { class: 'list' });
			for (const c of living.slice(0, 14)) {
				const setName = S.world.settlements.find((s) => s.id === c.settlementId)?.name ?? c.settlementId;
				list.append(
					h(
						'div',
						{ class: 'row' },
						`${c.name} — ${c.profession}, age ${c.age}${c.retired ? ' (Retired)' : ''}${c.spouse ? ` · Spouse: ${c.spouse}` : ''}${c.children ? ` · ${c.children} heir(s)` : ''} [${setName}]`,
					),
				);
			}
			box.append(list);
		} else {
			box.append(
				h(
					'p',
					{ class: 'sub' },
					`Fauna Catalogued: ${S.cycleSim.discoveredSpecies.length} / ${TOTAL_BESTIARY_SPECIES} · Flora Catalogued: ${S.cycleSim.discoveredFlora.length} / ${TOTAL_FLORA_SPECIES} (Forage & explore wilderness to discover more!)`,
				),
			);
			const spList = S.cycleSim.discoveredSpecies.slice(-12).map((id) => `#${id + 1} ${getSpeciesEntry(id).name}`);
			box.append(
				h('div', { class: 'card' }, h('b', null, 'Discovered Fauna'), h('div', { class: 'sub' }, spList.length ? spList.join(' · ') : 'None yet — explore the seamless wilderness.')),
			);
			const flList = S.cycleSim.discoveredFlora.slice(-12).map((id) => `#${id + 1} ${getFloraEntry(id).name}`);
			box.append(
				h('div', { class: 'card' }, h('b', null, 'Discovered Flora'), h('div', { class: 'sub' }, flList.length ? flList.join(' · ') : 'None yet — press [G] in wilderness to forage.')),
			);
		}
	});
}

/** Milestone #21 & #22: Rail / Airship / Hover-Metro Timetables */
export function transitScreen(onArrive: (settlementId: string) => void) {
	const gp = GENRE_PROFILES[S.worldSim.genre] ?? GENRE_PROFILES.fantasy;
	const deps = getTransitTimetable(S.world, S.settlementId, S.clock, S.worldSim.genre);
	openModal('Transit Depot & Timetables', (box) => {
		box.append(h('p', { class: 'sub' }, `${gp.vehicle} Departures — Gold: ${S.player.gold}g`));
		const list = h('div', { class: 'list' });
		for (const d of deps) {
			const row = h(
				'div',
				{ class: 'row' },
				h(
					'div',
					null,
					h('b', null, `${d.line} → ${d.dest.name}`),
					h('div', { class: 'sub' }, `${d.vehicle} · Departs ${d.departsAt} (in ${d.minsUntil}m) · Fare ${d.fare}g`),
				),
				h(
					'button',
					{
						onclick: () => {
							if (S.player.gold < d.fare) {
								ui.log(`Need ${d.fare}g for ticket.`, 'bad');
								return;
							}
							S.player.gold -= d.fare;
							advanceClock(d.minsUntil + 90);
							audio.sfx('coin');
							ui.close();
							ui.log(`Boarded ${d.vehicle} to ${d.dest.name}!`, 'gold');
							onArrive(d.dest.id);
						},
					},
					`Board (${d.fare}g)`,
				),
			);
			list.append(row);
		}
		box.append(list);
	});
}

/** Milestone #22: Interactive Hacking / Circuit Frequency Mini-Game */
export function hackMiniGame(targetLabel: string, difficulty: number, onSuccess: () => void) {
	const pz = createHackPuzzle(targetLabel, difficulty);
	const render = () => {
		openModal('Cyberdeck / Circuit Bypass', (box) => {
			box.append(h('p', { class: 'sub' }, `Target: ${pz.targetLabel} · Align all 4 circuit frequencies! Moves left: ${pz.movesLeft}`));
			const grid = h('div', { class: 'list' });
			for (let i = 0; i < 4; i++) {
				const ok = pz.current[i] === pz.nodes[i];
				grid.append(
					h(
						'div',
						{ class: 'row' },
						h('span', { style: `color:${ok ? '#7ce8a0' : '#f0b860'}` }, `Node ${i + 1}: [${pz.current[i]} / Target ${pz.nodes[i]}] ${ok ? 'LOCKED' : 'DRIFT'}`),
						h(
							'button',
							{
								onclick: () => {
									if (pz.movesLeft <= 0) return;
									pz.current[i] = (pz.current[i] % 6) + 1;
									pz.movesLeft--;
									if (pz.current.every((v, idx) => v === pz.nodes[idx])) {
										audio.sfx('coin');
										ui.close();
										ui.log(`Circuit hacked: ${pz.targetLabel} bypassed!`, 'gold');
										onSuccess();
										return;
									}
									if (pz.movesLeft <= 0) {
										audio.sfx('hurt');
										ui.close();
										ui.log('ICE Intrusion Countermeasure triggered! Hack failed.', 'bad');
										return;
									}
									render();
								},
							},
							'Cycle Freq (+1)',
						),
					),
				);
			}
			box.append(grid);
		});
	};
	render();
}

/** Milestone #23: Site of Grace / Lantern Shrine, Covenants, Flasks, Bloodstain & World Phase */
export function soulsGraceScreen(onRest: () => void, onSummon: () => void, onRefresh: () => void) {
	const ss = S.souls;
	openModal('Site of Grace / Lantern Shrine', (box) => {
		box.append(
			h(
				'p',
				{ class: 'sub' },
				`Flasks: ${ss.flasks}/${ss.maxFlasks} · Echoes: ${ss.echoes} · Insight: ${ss.insight} · World Phase: ${ss.worldPhase.toUpperCase()} (Shardbearers Slain: ${ss.shardbearersSlain})`,
			),
		);
		if (ss.bloodstain && !ss.bloodstain.claimed) {
			box.append(
				h('div', { class: 'card' }, `Active Bloodstain: ${ss.bloodstain.echoes} Echoes waiting in ${ss.bloodstain.locId} (${Math.round(ss.bloodstain.x)}, ${Math.round(ss.bloodstain.z)}).`),
			);
		}
		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							const msg = restAtGrace(ss, S.player, maxHp(S.player), maxMp(S.player));
							if (boost.has('art_2')) refillGadgets(S.stealth);
							audio.sfx('grace');
							ui.log(msg, 'gold');
							onRest();
							save();
							onRefresh();
							soulsGraceScreen(onRest, onSummon, onRefresh);
						},
					},
					'Rest & Refill Flasks',
				),
				h(
					'button',
					{
						onclick: () => {
							ui.log(drinkCrimsonFlask(ss, S.player, maxHp(S.player)), 'good');
							onRefresh();
							soulsGraceScreen(onRest, onSummon, onRefresh);
						},
					},
					`Drink Flask (${ss.flasks})`,
				),
				h(
					'button',
					{
						onclick: () => {
							ui.log(toggleTrickWeapon(S.player), 'gold');
							onRefresh();
						},
					},
					'Transform Trick Weapon [T]',
				),
				h(
					'button',
					{
						onclick: () => {
							onSummon();
							ui.close();
						},
					},
					'Summon Allied Phantom',
				),
			),
		);

		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							if (ss.echoes < 120) return ui.log('Need 120 Echoes to channel +1 Attribute.', 'bad');
							ss.echoes -= 120;
							S.player.attrs.str++;
							S.player.attrs.end++;
							audio.sfx('grace');
							ui.log('Channeled 120 Echoes → +1 STR, +1 END!', 'gold');
							save();
							onRefresh();
							soulsGraceScreen(onRest, onSummon, onRefresh);
						},
					},
					'Channel 120 Echoes (+1 STR/END)',
				),
				h(
					'button',
					{
						onclick: () => {
							if (ss.echoes < 60) return ui.log('Need 60 Echoes to gain +5 Insight.', 'bad');
							ss.echoes -= 60;
							ss.insight = Math.min(99, ss.insight + 5);
							ui.log(`Insight raised to ${ss.insight} (hidden walls & unseen horrors revealed!).`, 'gold');
							save();
							onRefresh();
							soulsGraceScreen(onRest, onSummon, onRefresh);
						},
					},
					'Commune for +5 Insight (60 Echoes)',
				),
			),
		);

		box.append(h('b', null, 'Covenant Oath'));
		const covList = h('div', { class: 'list' });
		for (const cid of Object.keys(COVENANTS) as CovenantId[]) {
			const c = COVENANTS[cid];
			covList.append(
				h(
					'div',
					{ class: 'row' },
					h('div', null, h('b', null, `${c.name}${ss.covenant === cid ? ' [ACTIVE]' : ''}`), h('div', { class: 'sub' }, `${c.perk} · Risk: ${c.risk}`)),
					h(
						'button',
						{
							onclick: () => {
								ss.covenant = cid;
								if (cid === 'sunbound') ss.maxFlasks = 6;
								if (cid === 'bellKeepers') ss.insight = Math.min(99, ss.insight + 10);
								ui.log(`Sworn to ${c.name}!`, 'gold');
								save();
								soulsGraceScreen(onRest, onSummon, onRefresh);
							},
						},
						ss.covenant === cid ? 'Sworn' : 'Swear Oath',
					),
				),
			);
		}
		box.append(covList);
	});
}

/** Milestone #24: Immersive Sim / Thief / Dishonored Stealth Sandbox Hub */
export function stealthSandboxScreen(onCastPower: (p: ImmersivePower) => void, onDropBody: () => void) {
	const st = S.stealth;
	const lg = lightGemLabel(st.lightGem);
	const ch = chaosTier(st.chaos);
	openModal('Immersive Stealth Sandbox (Thief / Dishonored)', (box) => {
		box.append(
			h(
				'div',
				{ class: 'card' },
				`Light Gem: ${st.lightGem}% (${lg.text}) · Chaos: ${st.chaos}/100 (${ch.label}) · Non-Lethal: ${st.nonLethalCount} · Lethal: ${st.lethalCount} — ${ch.desc}`,
			),
		);
		box.append(h('b', null, 'Stealth Arrows & Gadgets (Fire with [R], cycle with [Y])'));
		const ammoGrid = h('div', { class: 'list' });
		for (const a of AMMO_ORDER) {
			ammoGrid.append(
				h(
					'div',
					{ class: 'row' },
					h('span', null, `${AMMO_LABEL[a]}${st.ammo === a ? ' [EQUIPPED]' : ''}`),
					h(
						'button',
						{
							onclick: () => {
								st.ammo = a;
								ui.log(`Equipped ${AMMO_LABEL[a]}`, 'info');
								stealthSandboxScreen(onCastPower, onDropBody);
							},
						},
						st.ammo === a ? 'Active' : 'Select',
					),
				),
			);
		}
		box.append(ammoGrid);

		box.append(h('b', null, 'Supernatural / Tech Traversal Powers'));
		const powRow = h('div', { class: 'row' });
		for (const [id, label] of [
			['blink', 'Blink / Far Reach (12 MP)'],
			['darkVision', 'Dark Vision / Cyber-Optics (10 MP)'],
			['possession', 'Possession / Drone-Hack (16 MP)'],
			['bendTime', 'Bend Time (20 MP)'],
		] as const) {
			powRow.append(
				h(
					'button',
					{
						onclick: () => {
							ui.close();
							onCastPower(id);
						},
					},
					label,
				),
			);
		}
		box.append(powRow);

		if (st.carryingBody) {
			box.append(
				h(
					'button',
					{
						onclick: () => {
							onDropBody();
							ui.close();
						},
					},
					`Hide / Drop Carried Body (${st.carryingBody.name})`,
				),
			);
		}
	});
}

/** Milestone #22 & #20: Multi-Genre Armory, Genre Dungeons & Legendary Relics */
export function genreArmoryScreen(onEnterDungeon: (def: DungeonDef) => void, onRefresh: () => void) {
	const gp = GENRE_PROFILES[S.worldSim.genre] ?? GENRE_PROFILES.fantasy;
	openModal(`${gp.name} — Multi-Genre Hub`, (box) => {
		box.append(
			h(
				'div',
				{ class: 'card' },
				`${gp.name} · Resource: ${gp.resourceName} (${gp.magicLabel}) · Vehicle: ${gp.vehicle} · Factions: ${gp.factions.join(', ')} · Economy: ${gp.economyNote}`,
			),
		);
		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							const cost = 160;
							if (S.player.gold < cost) return ui.log(`Need ${cost}g for a ${gp.name} ranged weapon.`, 'bad');
							S.player.gold -= cost;
							const gun = makeGenreFirearm(S.worldSim.genre, Math.min(5, Math.floor(S.player.lvl / 2) + 1));
							S.player.inv.push(gun);
							S.player.eq.ranged = gun;
							audio.sfx('coin');
							ui.log(`Acquired & equipped ${gun.name} (Mag: ${gun.mag}/${gun.magSize})!`, 'gold');
							save();
							onRefresh();
						},
					},
					`Acquire ${gp.name} Firearm / Energy Weapon (160g)`,
				),
				h(
					'button',
					{
						onclick: () => {
							const cost = 400;
							if (S.player.gold < cost) return ui.log(`Need ${cost}g to commission a Relic Hunt dossier.`, 'bad');
							S.player.gold -= cost;
							const leg = claimVaultLegendary(S.world, `comm_${S.day}_${S.player.inv.length}`);
							S.player.inv.push(leg);
							audio.sfx('grace');
							ui.log(`Relic recovered: ${leg.name}! Check Inventory to equip.`, 'gold');
							save();
							onRefresh();
						},
					},
					'Claim Vault Legendary Relic (400g)',
				),
			),
		);

		box.append(h('b', null, `${gp.name} Legacy Dungeons`));
		const dList = h('div', { class: 'list' });
		for (const d of genreDungeonsFor(S.worldSim.genre)) {
			dList.append(
				h(
					'div',
					{ class: 'row' },
					h('div', null, h('b', null, d.name), h('div', { class: 'sub' }, d.blurb)),
					h(
						'button',
						{
							onclick: () => {
								setMusicGenre(gp.musicStyle);
								ui.close();
								onEnterDungeon(d);
							},
						},
						'Enter Sector',
					),
				),
			);
		}
		box.append(dList);
	});
}
