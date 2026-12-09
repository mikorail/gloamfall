import { audio, setMusicGenre } from './audio';
import { COLOSSAL_TITANS, advanceCampaignDirector, generateSolarSystem, type PlanetaryLayer } from './cosmos';
import { generateBroadsheet } from './empire';
import { GENRE_PROFILES } from './multigenre';
import { ORIGINS, getMarketTicker, recordLegend, type OriginId } from './sandbox_plus';
import {
	PERK_NODES,
	PRESTIGE_CLASSES,
	TRIGGER_RUNES,
	respecPerks,
	unlockPerk,
	type TreeId,
	type TriggerRuneId,
} from './skilltree';
import { estate } from './estate';
import { S, save } from './state';
import { STRONGHOLD_MODULES, collectStrongholdTaxes, type StrongholdModule } from './stronghold';
import { h, ui } from './ui';

function openPanel(title: string, build: (box: HTMLElement) => void) {
	ui.panel((box) => {
		box.append(h('h2', null, title));
		build(box);
		box.append(h('div', { class: 'row', style: 'margin-top:10px' }, h('button', { onclick: () => ui.close() }, 'Close')));
	});
}

/** Milestone #37, #36, #31: 6-Constellation Skill Trees, Prestige Classes, Trigger-Runes & NG+ */
export function skillTreeScreen(tree: TreeId = 'vanguard', onRefresh?: () => void) {
	const ps = S.progression;
	openPanel(`Skill Trees & Mastery — Perk Points: ${ps.perkPoints}`, (box) => {
		const tabs = h('div', { class: 'tabs' });
		for (const t of ['vanguard', 'shadow', 'arcane', 'marksman', 'artisan', 'sovereign'] as TreeId[]) {
			tabs.append(h('button', { class: tree === t ? 'on' : '', onclick: () => skillTreeScreen(t, onRefresh) }, t.toUpperCase()));
		}
		box.append(tabs);

		const list = h('div', { class: 'list' });
		for (const node of PERK_NODES.filter((n) => n.tree === tree)) {
			const owned = ps.perks.includes(node.id);
			list.append(
				h(
					'div',
					{ class: 'row' },
					h('div', null, h('b', null, `${node.name}${owned ? ' [UNLOCKED]' : ''}`), h('div', { class: 'sub' }, node.desc)),
					h(
						'button',
						{
							disabled: owned,
							onclick: () => {
								ui.log(unlockPerk(ps, node.id), 'gold');
								save();
								onRefresh?.();
								skillTreeScreen(tree, onRefresh);
							},
						},
						owned ? 'Owned' : 'Unlock (1 Pt)',
					),
				),
			);
		}
		box.append(list);

		// Prestige Classes, Trigger-Runes & Respec
		box.append(h('b', null, `Prestige Ascension (${ps.prestige ?? 'None — opens at level 5'}) · hover for what each does`));
		const prRow = h('div', { class: 'row', style: 'flex-wrap:wrap' });
		for (const pc of PRESTIGE_CLASSES) {
			prRow.append(
				h(
					'button',
					{
						title: pc.desc,
						class: ps.prestige === pc.name ? 'on' : '',
						disabled: S.player.lvl < 5,
						onclick: () => {
							ps.prestige = pc.name;
							recordLegend(S.sandboxPlus, S.day, `Ascended: ${pc.name}`, pc.desc);
							ui.log(`Prestige Class chosen: ${pc.name}! (${pc.desc})`, 'gold');
							save();
							skillTreeScreen(tree, onRefresh);
						},
					},
					pc.name,
				),
			);
		}
		box.append(prRow);

		const runeRow = h('div', { class: 'row' });
		for (const rid of Object.keys(TRIGGER_RUNES) as TriggerRuneId[]) {
			runeRow.append(
				h(
					'button',
					{
						class: ps.activeRune === rid ? 'on' : '',
						title: TRIGGER_RUNES[rid].desc,
						onclick: () => {
							ps.activeRune = rid;
							ui.log(`Trigger-Rune equipped: ${TRIGGER_RUNES[rid].name}`, 'gold');
							save();
							skillTreeScreen(tree, onRefresh);
						},
					},
					TRIGGER_RUNES[rid].name,
				),
			);
		}
		box.append(runeRow);

		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							ui.log(respecPerks(ps, S.player), 'info');
							save();
							skillTreeScreen(tree, onRefresh);
						},
					},
					'Respec Shrine (150g)',
				),
				h(
					'button',
					{
						onclick: () => {
							ps.ngPlus++;
							ps.perkPoints += 3;
							S.day += 5 * 360;
							const est = estate();
							est.taxPaid = S.day;
							est.lastTick = S.day;
							ui.log('Five years have passed. Faces have changed, and some are gone.', 'info');
							recordLegend(S.sandboxPlus, S.day, `Entered New Game+ ${ps.ngPlus}`, 'World scaled to higher tier.');
							ui.log(`NEW GAME+ ${ps.ngPlus} ACTIVATED! (+3 Perk Points, fiercer world & higher rewards!)`, 'gold');
							save();
							skillTreeScreen(tree, onRefresh);
						},
					},
					`Activate New Game+ (Current: NG+${ps.ngPlus})`,
				),
			),
		);
	});
}

/** Milestones #26, #28, #32–#35: Stronghold Builder, Live 3D Sieges, Empires, Broadsheets, Crises, Survival & Abyss */
export function strongholdEmpireScreen(
	onVisitStronghold: () => void,
	onEnterSiege: () => void,
	onEnterPrison: () => void,
	onEnterAbyss: () => void,
	onRefresh: () => void,
) {
	const sh = S.stronghold;
	const es = S.empire;
	const taxed = collectStrongholdTaxes(sh, S.day);
	if (taxed > 0) ui.log(`Stronghold collected +${taxed}g in taxes!`, 'gold');

	openPanel('Stronghold, Sieges, Empire & Survival', (box) => {
		box.append(
			h(
				'div',
				{ class: 'card' },
				`Stronghold: ${sh.claimed ? `${sh.name} (${sh.modules.length}/8 modules · Treasury ${sh.treasury}g)` : 'Unclaimed'} · Title: ${es.coronationTitle} · Abyss Best: Floor ${es.abyssBest} · Survival: ${es.survival.enabled ? `ON (Hunger ${Math.round(es.survival.hunger)}% · Thirst ${Math.round(es.survival.thirst)}%)` : 'OFF'}`,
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
							if (!sh.claimed) {
								if (S.player.gold < 300) return ui.log('Need 300g to claim Fort Dawnwatch.', 'bad');
								S.player.gold -= 300;
								sh.claimed = true;
								recordLegend(S.sandboxPlus, S.day, `Claimed ${sh.name}`, 'Founded a personal stronghold.');
								ui.log(`Claimed ${sh.name}! Build modules or walk inside in 3D!`, 'gold');
								save();
								strongholdEmpireScreen(onVisitStronghold, onEnterSiege, onEnterPrison, onEnterAbyss, onRefresh);
							} else {
								ui.close();
								onVisitStronghold();
							}
						},
					},
					sh.claimed ? 'Walk Inside 3D Stronghold' : 'Claim Stronghold (300g)',
				),
				h(
					'button',
					{
						onclick: () => {
							if (sh.treasury <= 0) return ui.log('Stronghold treasury is empty.', 'info');
							S.player.gold += sh.treasury;
							ui.log(`Withdrew +${sh.treasury}g from Stronghold treasury!`, 'gold');
							sh.treasury = 0;
							save();
							onRefresh();
							strongholdEmpireScreen(onVisitStronghold, onEnterSiege, onEnterPrison, onEnterAbyss, onRefresh);
						},
					},
					`Collect Treasury (${sh.treasury}g)`,
				),
				h(
					'button',
					{
						onclick: () => {
							ui.close();
							onEnterSiege();
						},
					},
					'Join Live 3D City Siege!',
				),
				h(
					'button',
					{
						onclick: () => {
							ui.close();
							onEnterAbyss();
						},
					},
					`Enter Chalice Abyss (Floor ${es.abyssFloor + 1})`,
				),
				h(
					'button',
					{
						onclick: () => {
							ui.close();
							onEnterPrison();
						},
					},
					'3D Prison Break Sandbox',
				),
			),
		);

		if (sh.claimed) {
			box.append(h('b', null, 'Construct Stronghold Modules'));
			const modList = h('div', { class: 'list' });
			for (const mk of Object.keys(STRONGHOLD_MODULES) as StrongholdModule[]) {
				const def = STRONGHOLD_MODULES[mk];
				const built = sh.modules.includes(mk);
				modList.append(
					h(
						'div',
						{ class: 'row' },
						h('span', null, `${def.label} — ${def.desc}`),
						h(
							'button',
							{
								disabled: built,
								onclick: () => {
									if (S.player.gold < def.cost) return ui.log(`Need ${def.cost}g.`, 'bad');
									S.player.gold -= def.cost;
									sh.modules.push(mk);
									audio.sfx('coin');
									ui.log(`Built ${def.label} in ${sh.name}!`, 'gold');
									save();
									onRefresh();
									strongholdEmpireScreen(onVisitStronghold, onEnterSiege, onEnterPrison, onEnterAbyss, onRefresh);
								},
							},
							built ? 'Built' : `Build (${def.cost}g)`,
						),
					),
				);
			}
			box.append(modList);
		}

		// Empire, Survival, Broadsheet & Cartography actions
		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							es.survival.enabled = !es.survival.enabled;
							ui.log(`Hardcore Survival Mode: ${es.survival.enabled ? 'ENABLED' : 'DISABLED'}.`, 'info');
							save();
							strongholdEmpireScreen(onVisitStronghold, onEnterSiege, onEnterPrison, onEnterAbyss, onRefresh);
						},
					},
					`Toggle Survival (${es.survival.enabled ? 'ON' : 'OFF'})`,
				),
				h(
					'button',
					{
						onclick: () => {
							const issue = generateBroadsheet(es, S.world, S.day, S.player.kills, S.stealth.chaos);
							ui.log(issue, 'info');
							save();
						},
					},
					'Read Broadsheet Newspaper',
				),
				h(
					'button',
					{
						onclick: () => {
							const earned = 45 + S.cycleSim.discoveredSpecies.length * 10;
							S.player.gold += earned;
							es.chartsSold++;
							audio.sfx('coin');
							ui.log(`Sold Survey Cartography Chart to Royal Cartographer (+${earned}g)!`, 'gold');
							save();
							onRefresh();
						},
					},
					'Sell Cartography Chart',
				),
				h(
					'button',
					{
						onclick: () => {
							es.coronationTitle = es.coronationTitle === 'Free Citizen' ? 'Baron of the Realm' : 'Sovereign Monarch';
							recordLegend(S.sandboxPlus, S.day, `Coronation: ${es.coronationTitle}`, 'Claimed noble rule over the province.');
							ui.log(`CORONATION! You are now ${es.coronationTitle}!`, 'gold');
							save();
							strongholdEmpireScreen(onVisitStronghold, onEnterSiege, onEnterPrison, onEnterAbyss, onRefresh);
						},
					},
					'Claim Coronation Title',
				),
			),
		);
	});
}

/** Milestones #38–#41: 30-World Solar System, 4 Planetary Layers, 100-Floor Mega-Dungeon, Titans & Time-Rifts */
export function cosmosStarMapScreen(
	onWarpWorld: (starIdx: number, genre: typeof S.worldSim.genre) => void,
	onSwitchLayer: (layer: PlanetaryLayer) => void,
	onEnterMegaDungeon: () => void,
	onRefresh: () => void,
) {
	const cs = S.cosmos;
	const stars = generateSolarSystem(S.world.seed);
	const act = advanceCampaignDirector(cs, S.souls.shardbearersSlain, S.stealth.chaos, S.empire.crisis.active);

	openPanel('Solar System Star-Map (30 Worlds), Layers & Grand Scale', (box) => {
		box.append(
			h(
				'div',
				{ class: 'card' },
				`Campaign Director: ${act} · Layer: ${cs.activeLayer.toUpperCase()} · Era: ${cs.timeEra.toUpperCase()} · Fleet: ${cs.fleetShips} ship(s) · Mega-Dungeon Floor: ${cs.megaDungeonFloor}/100 · Rosetta Glyphs: ${cs.rosettaTablets}/10`,
			),
		);

		// 4 Planetary Layers + Time-Rift + 100-Floor Mega-Dungeon
		box.append(
			h(
				'div',
				{ class: 'row' },
				...(['surface', 'underdark', 'stratosphere', 'abyssal'] as PlanetaryLayer[]).map((ly) =>
					h(
						'button',
						{
							class: cs.activeLayer === ly ? 'on' : '',
							onclick: () => {
								cs.activeLayer = ly;
								ui.close();
								onSwitchLayer(ly);
							},
						},
						`Layer: ${ly.toUpperCase()}`,
					),
				),
				h(
					'button',
					{
						onclick: () => {
							cs.timeEra = cs.timeEra === 'present' ? 'ancient_past' : 'present';
							ui.log(
								cs.timeEra === 'ancient_past'
									? 'CHRONOS TIME-RIFT: Stepped 1,000 years into the Ancient Past! Megafauna & gleaming capitals await.'
									: 'Returned to the Present Era.',
								'gold',
							);
							save();
							cosmosStarMapScreen(onWarpWorld, onSwitchLayer, onEnterMegaDungeon, onRefresh);
						},
					},
					`Chronos Time-Rift (${cs.timeEra === 'present' ? 'Visit Past' : 'Return Present'})`,
				),
				h(
					'button',
					{
						onclick: () => {
							ui.close();
							onEnterMegaDungeon();
						},
					},
					`100-Floor Mega-Dungeon (F${cs.megaDungeonFloor})`,
				),
			),
		);

		// Colossal Titans & Fleet/Espionage/Faith
		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							const t = COLOSSAL_TITANS[cs.titansSlain.length % COLOSSAL_TITANS.length];
							cs.titansSlain.push(t.name);
							S.player.gold += t.reward;
							recordLegend(S.sandboxPlus, S.day, `Felled Titan: ${t.name}`, `Struck ${t.weakpoint} for +${t.reward}g.`);
							audio.sfx('grace');
							ui.log(`TITAN FELLED! Climbed ${t.name}, shattered ${t.weakpoint} (+${t.reward}g)!`, 'gold');
							save();
							onRefresh();
						},
					},
					'Hunt Colossal Roaming Titan',
				),
				h(
					'button',
					{
						onclick: () => {
							if (S.player.gold < 250) return ui.log('Need 250g to commission a fleet vessel.', 'bad');
							S.player.gold -= 250;
							cs.fleetShips++;
							ui.log(`Fleet expanded to ${cs.fleetShips} ships!`, 'gold');
							save();
							onRefresh();
							cosmosStarMapScreen(onWarpWorld, onSwitchLayer, onEnterMegaDungeon, onRefresh);
						},
					},
					'Build Fleet Ship (250g)',
				),
				h(
					'button',
					{
						onclick: () => {
							cs.spiesPlanted++;
							cs.rosettaTablets = Math.min(10, cs.rosettaTablets + 1);
							ui.log(`Espionage Agent planted (#${cs.spiesPlanted}) & recovered Rosetta Tablet (${cs.rosettaTablets}/10)!`, 'gold');
							save();
							cosmosStarMapScreen(onWarpWorld, onSwitchLayer, onEnterMegaDungeon, onRefresh);
						},
					},
					'Plant Spy & Decipher Glyph',
				),
			),
		);

		// 30-World Solar System Star-Map list
		box.append(h('b', null, '30-World Procedural Solar System Star-Map'));
		const list = h('div', { class: 'list' });
		for (const sw of stars.slice(0, 15)) {
			list.append(
				h(
					'div',
					{ class: 'row' },
					h('div', null, h('b', null, `${sw.name} (${sw.orbitAu} AU · ${sw.gravity}g)`), h('div', { class: 'sub' }, sw.desc)),
					h(
						'button',
						{
							onclick: () => {
								cs.activeStarIdx = sw.idx;
								const gp = GENRE_PROFILES[sw.genre] ?? GENRE_PROFILES.fantasy;
								setMusicGenre(gp.musicStyle);
								ui.close();
								onWarpWorld(sw.idx, sw.genre);
							},
						},
						cs.activeStarIdx === sw.idx ? 'Current' : 'Pilot Here',
					),
				),
			);
		}
		box.append(list);
	});
}

/** Milestones #42–#46: Monster Origins, Forensics, God-Mode, Heraldry, Stock Exchange & Hall of Legends */
export function sandboxPlusScreen(onRefresh: () => void) {
	const sp = S.sandboxPlus;
	const ticker = getMarketTicker(S.day, S.world.seed);

	openPanel('Sandbox+: Origins, Forensics, Stocks, Heraldry & Legends', (box) => {
		box.append(
			h(
				'div',
				{ class: 'card' },
				`Origin: ${ORIGINS[sp.origin].name} · Resolve: ${sp.resolve}/100 (${sp.mentalState.toUpperCase()}) · Formation: ${sp.squadFormation.toUpperCase()} · God-Mode: ${sp.godMode ? 'ON' : 'OFF'} · Heraldry: ${sp.heraldryPattern.toUpperCase()} (${sp.heraldryColors[0]}/${sp.heraldryColors[1]})`,
			),
		);

		// Playable Origins
		box.append(h('b', null, 'Playable Species / Monster Origin'));
		const oRow = h('div', { class: 'row' });
		for (const oid of Object.keys(ORIGINS) as OriginId[]) {
			oRow.append(
				h(
					'button',
					{
						class: sp.origin === oid ? 'on' : '',
						onclick: () => {
							sp.origin = oid;
							ui.log(`Origin shifted to ${ORIGINS[oid].name}: ${ORIGINS[oid].perk}`, 'gold');
							save();
							onRefresh();
							sandboxPlusScreen(onRefresh);
						},
					},
					ORIGINS[oid].name,
				),
			);
		}
		box.append(oRow);

		// Forensics Corkboard, God-Mode, Archaeology & Squad Formation
		box.append(
			h(
				'div',
				{ class: 'row' },
				h(
					'button',
					{
						onclick: () => {
							if (sp.activeCase.solved) return ui.log('Case already solved!', 'info');
							sp.activeCase.cluesFound++;
							if (sp.activeCase.cluesFound >= sp.activeCase.cluesNeeded) {
								sp.activeCase.solved = true;
								S.player.gold += sp.activeCase.reward;
								recordLegend(sp, S.day, `Solved: ${sp.activeCase.title}`, `Exposed ${sp.activeCase.suspect}!`);
								ui.log(`CASE SOLVED! Exposed ${sp.activeCase.suspect} (+${sp.activeCase.reward}g)!`, 'gold');
							} else {
								ui.log(`Forensics Clue ${sp.activeCase.cluesFound}/${sp.activeCase.cluesNeeded} pinned on Corkboard!`, 'info');
							}
							save();
							onRefresh();
							sandboxPlusScreen(onRefresh);
						},
					},
					`Investigate Case (${sp.activeCase.cluesFound}/${sp.activeCase.cluesNeeded})`,
				),
				h(
					'button',
					{
						onclick: () => {
							sp.godMode = !sp.godMode;
							ui.log(`3D Demiurge God-Mode: ${sp.godMode ? 'ENABLED (Invulnerable)' : 'DISABLED'}.`, 'gold');
							save();
							sandboxPlusScreen(onRefresh);
						},
					},
					`Toggle 3D God-Mode (${sp.godMode ? 'ON' : 'OFF'})`,
				),
				h(
					'button',
					{
						onclick: () => {
							sp.fossilsAssembled++;
							const bps = ['Aether Glider', 'Ancient Clockwork Mech', 'Sun-Forged Railblade'];
							const bp = bps[(sp.fossilsAssembled - 1) % bps.length];
							if (!sp.blueprintsUnlocked.includes(bp)) sp.blueprintsUnlocked.push(bp);
							ui.log(`Archaeology: Assembled relic skeleton & unlocked Blueprint: ${bp}!`, 'gold');
							save();
							sandboxPlusScreen(onRefresh);
						},
					},
					`Assemble Fossil Blueprint (${sp.fossilsAssembled})`,
				),
				h(
					'button',
					{
						onclick: () => {
							const order: SandboxPlusState['squadFormation'][] = ['vanguard', 'flank', 'protect_caster'];
							sp.squadFormation = order[(order.indexOf(sp.squadFormation) + 1) % order.length];
							ui.log(`Squad Formation: ${sp.squadFormation.toUpperCase()}`, 'info');
							save();
							sandboxPlusScreen(onRefresh);
						},
					},
					`Formation: ${sp.squadFormation}`,
				),
			),
		);

		// Live Guild Stock Exchange Ticker
		box.append(h('b', null, 'Live Province Guild Stock Exchange'));
		const sList = h('div', { class: 'list' });
		for (const tk of ticker) {
			const held = sp.stockShares[tk.id] ?? 0;
			sList.append(
				h(
					'div',
					{ class: 'row' },
					h('span', null, `${tk.name}: ${tk.price}g (${tk.delta >= 0 ? '+' : ''}${tk.delta}) · Held: ${held}`),
					h(
						'div',
						null,
						h(
							'button',
							{
								onclick: () => {
									if (S.player.gold < tk.price) return ui.log('Not enough gold.', 'bad');
									S.player.gold -= tk.price;
									sp.stockShares[tk.id] = held + 1;
									save();
									onRefresh();
									sandboxPlusScreen(onRefresh);
								},
							},
							'Buy',
						),
						h(
							'button',
							{
								disabled: held <= 0,
								onclick: () => {
									sp.stockShares[tk.id] = held - 1;
									S.player.gold += tk.price;
									save();
									onRefresh();
									sandboxPlusScreen(onRefresh);
								},
							},
							'Sell',
						),
					),
				),
			);
		}
		box.append(sList);

		// Hall of Legends Timeline
		box.append(h('b', null, 'Hall of Legends Timeline'));
		const lBox = h('div', { class: 'card' });
		for (const le of sp.legends.slice(-6).reverse()) {
			lBox.append(h('div', { class: 'sub' }, `Day ${le.day} — ${le.title}: ${le.detail}`));
		}
		box.append(lBox);
	});
}

import type { SandboxPlusState } from './sandbox_plus';
