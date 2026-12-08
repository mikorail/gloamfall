import { marketScreen } from './market';
import { noticeBoard } from './board';
import { audio } from '../audio';
import { MURIM_REALMS, MURIM_SECTS,meditateCultivate } from '../lifesim';
import { GENRE_SKINS, type GenreId } from '../limbs';
import { genOverworld } from '../overworld';
import { ARENA_RANKS, ASHEN_RANKS,COMMODITIES,CONCLAVE_RANKS,commodityPrice } from '../underworld';
import { PLANETS, initWorldSim } from '../worldsim';
import { useSkill } from '../skills';
import { S, crossRift,save } from '../state';
import { h, ui } from '../ui';
import { riftsOn } from '../universe';
import { hooks, btn } from './shared';

// ---------- World Hub (H): Hunters, Secret Orgs, Trade/Caravans, Limbs/Genres, Sailing/Underwater/Sky, Murim/Family/Pets, Rifts ----------
export function worldHubScreen(startTab: 'hunters' | 'orgs' | 'trade' | 'limbs' | 'sail' | 'life' | 'rifts' = 'hunters') {
	let tab = startTab;
	let sailLog = 'Your vessel rests in harbor. Ready to weigh anchor, dive, or board pirates.';

	const render = (b: HTMLElement) => {
		const p = S.player;
		const uw = S.underworld;
		const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
		const tabs = h(
			'div',
			{ class: 'pills' },
			btn('Hunts & maps', () => { tab = 'hunters'; ui.rerender(render); }, false, tab === 'hunters' ? 'sel' : ''),
			btn('Secret orders & arena', () => { tab = 'orgs'; ui.rerender(render); }, false, tab === 'orgs' ? 'sel' : ''),
			btn('Trade', () => { tab = 'trade'; ui.rerender(render); }, false, tab === 'trade' ? 'sel' : ''),
			btn('Body & genre', () => { tab = 'limbs'; ui.rerender(render); }, false, tab === 'limbs' ? 'sel' : ''),
			btn('Sea & sky', () => { tab = 'sail'; ui.rerender(render); }, false, tab === 'sail' ? 'sel' : ''),
			btn('Training & pets', () => { tab = 'life'; ui.rerender(render); }, false, tab === 'life' ? 'sel' : ''),
			btn('Rifts', () => { tab = 'rifts'; ui.rerender(render); }, false, tab === 'rifts' ? 'sel' : ''),
		);

		const body = h('div', { style: 'margin-top:8px' });
		if (tab === 'hunters') {
			body.append(h('h3', null, 'Nemesis, Rivals & Sim Villains'));
			for (const ht of S.worldSim.hunters) {
				body.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', { class: ht.kind === 'nemesis' ? 'bad' : 'gold' }, `${ht.name} — ${ht.title} (${ht.kind})`), h('div', { class: 'd' }, `${ht.desc} · Region: ${ht.region}`)),
						h('span', { class: 'p' }, ht.alive ? (ht.bounty ? `${ht.bounty}g` : 'Active') : 'Slain'),
					),
				);
			}
			body.append(h('h3', null, `Treasure Maps (${uw.treasureMaps.filter((m) => !m.found).length} active)`));
			if (!uw.treasureMaps.length) body.append(h('div', { class: 'dim' }, 'Fish at water tiles (G) or loot chests to find buried Treasure Maps!'));
			for (const tm of uw.treasureMaps) {
				body.append(h('div', { class: tm.found ? 'dim' : 'gold' }, `${tm.name} — ${tm.found ? 'UNEARTHED' : tm.clue}`));
			}
			body.append(h('h3', null, 'Active Disasters & Outbreaks'));
			if (!S.worldSim.disasters.length) body.append(h('div', { class: 'dim' }, 'No active provincial disasters.'));
			for (const d of S.worldSim.disasters) {
				body.append(h('div', { class: 'bad' }, `${d.name}${d.quarantined ? ' [QUARANTINED]' : ''} (until Day ${d.dayEnd})`));
			}
		} else if (tab === 'orgs') {
			const ah = uw.ashenHand;
			const cc = uw.conclave;
			body.append(
				h('h3', null, `The Ashen Hand (Dark Brotherhood) — ${ASHEN_RANKS[Math.min(5, ah.rank)]}`),
				h('div', { class: 'dim' }, `Contracts: ${ah.contractsDone} · Weapon Poison Charges: ${uw.poisonCharges}`),
				h(
					'div',
					{ class: 'pills' },
					!ah.joined
						? btn('Join Ashen Hand (Blood Oath — 60g)', () => {
								if (p.gold < 60) return;
								p.gold -= 60;
								ah.joined = true;
								ah.rank = 1;
								ui.log('You swear the Blood Oath of the Ashen Hand.', 'bad');
								save();
								hooks.refresh();
								ui.rerender(render);
							}, p.gold < 60)
						: btn('Coat Blade in Nightshade Poison (30g, +5 hits)', () => {
								if (p.gold < 30) return;
								p.gold -= 30;
								uw.poisonCharges += 5;
								audio.sfx('potion');
								ui.log('Your blade drips with deadly Nightshade venom (+5 poisoned strikes).', 'good');
								save();
								hooks.refresh();
								ui.rerender(render);
							}, p.gold < 30),
					ah.joined &&
						btn('Execute Marked Contract (+110g, +Rank)', () => {
							p.gold += 110;
							ah.contractsDone++;
							ah.rank = Math.min(5, 1 + Math.floor(ah.contractsDone / 2));
							S.society.bounty += 25;
							audio.sfx('coin');
							ui.log(`Target eliminated silently (+110g). Rank: ${ASHEN_RANKS[ah.rank]}.`, 'gold');
							save();
							hooks.refresh();
							ui.rerender(render);
						}),
				),
				h('h3', null, `The Veiled Conclave (Conspiracy) — ${CONCLAVE_RANKS[Math.min(5, cc.rank)]}`),
				h('div', { class: 'dim' }, `Blackmail Dossiers: ${uw.dossiers.length}`),
				h(
					'div',
					{ class: 'pills' },
					!cc.joined
						? btn('Infiltrate Conclave (50g)', () => {
								if (p.gold < 50) return;
								p.gold -= 50;
								cc.joined = true;
								cc.rank = 1;
								ui.log('You are inducted into the Veiled Conclave.', 'info');
								save();
								hooks.refresh();
								ui.rerender(render);
							}, p.gold < 50)
						: btn('Uncover Court Conspiracy (+Dossier, +80g)', () => {
								const doss = `Dossier #${uw.dossiers.length + 1}: Secret pact in ${curSet?.region ?? 'Gloamshire'}`;
								uw.dossiers.push(doss);
								p.gold += 80;
								cc.contractsDone++;
								cc.rank = Math.min(5, 1 + Math.floor(cc.contractsDone / 2));
								ui.log(`Acquired ${doss} (+80g). Rank: ${CONCLAVE_RANKS[cc.rank]}.`, 'gold');
								save();
								hooks.refresh();
								ui.rerender(render);
							}),
				),
				h('h3', null, `3D Gladiator Arena — ${ARENA_RANKS[Math.min(5, Math.floor(uw.arenaWins / 2))]} (${uw.arenaWins} Wins)`),
				h(
					'div',
					{ class: 'pills' },
					btn('Enter 3D Gladiator Arena Pit', () => { ui.close(); hooks.enterArena(); }),
					btn('Descend into City Sewers / Underdark', () => { ui.close(); hooks.enterSewer(); }),
				),
			);
		} else if (tab === 'trade') {
			// trade now runs through each people's own goods; the old regional stock can still be sold off
			const here = S.world.settlements.find((s) => s.id === S.settlementId);
			body.append(
				h('h3', null, `Trade — ${curSet?.name ?? 'Town'} (${p.gold}g)`),
				h('p', { class: 'dim' }, 'Buy what a people make where they make it and sell it far away. Caravans to guard or rob, and goods to carry, are posted on the notice board at the inn.'),
				h('div', { class: 'pills' }, btn('Open the goods market', () => marketScreen(), S.loc.kind !== 'town' || !here), btn('Notice board', () => noticeBoard(), S.loc.kind !== 'town')),
			);
			const old = COMMODITIES.filter((cm) => (uw.cargo[cm.id] ?? 0) > 0);
			if (old.length) {
				body.append(h('h3', null, 'Old stock'));
				for (const cm of old) {
					const pr = commodityPrice(S.world.seed, curSet, cm.id, S.day);
					const qty = uw.cargo[cm.id] ?? 0;
					body.append(
						h(
							'div',
							{ class: 'row' },
							h('div', { class: 'n' }, h('div', null, `${cm.name} (held: ${qty})`), h('div', { class: 'd' }, cm.desc)),
							h('span', { class: 'p' }, `${pr}g`),
							btn('Sell', () => {
								uw.cargo[cm.id] = qty - 1;
								p.gold += pr;
								useSkill(p, 'mercantile', 1);
								audio.sfx('coin');
								save();
								hooks.refresh();
								ui.rerender(render);
							}),
						),
					);
				}
			}
			if (uw.caravan && !uw.caravan.done) {
				const arrived = uw.caravan.toId === S.settlementId;
				body.append(
					h('h3', null, 'Caravan in hand'),
					h('div', { class: 'gold' }, `Escort ${uw.caravan.goods} to ${uw.caravan.toName} (${uw.caravan.pay}g)`),
					btn('Collect Caravan Pay', () => {
						p.gold += uw.caravan!.pay;
						uw.caravan = null;
						audio.sfx('coin');
						ui.log('Caravan delivered safely!', 'gold');
						save();
						hooks.refresh();
						ui.rerender(render);
					}, !arrived),
				);
			}
		} else if (tab === 'limbs') {
			const skin = GENRE_SKINS[S.worldSim.genre];
			body.append(h('h3', null, `Body & Limbs (${skin.augWord}s installed at Mages/Smith/Temple)`));
			for (const l of Object.values(S.limbs)) {
				body.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, `${l.label} — ${l.hp}/${l.maxHp} HP`),
						h('span', { class: l.status === 'severed' ? 'bad' : l.status === 'injured' ? 'gold' : 'good' }, `${l.status.toUpperCase()}${l.augment ? ` · ${l.augment}` : ''}`),
					),
				);
			}
			body.append(h('h3', null, `Active Genre Skin: ${skin.name} (${skin.flavor})`));
			const gPills = h('div', { class: 'pills' });
			for (const gid of Object.keys(GENRE_SKINS) as GenreId[]) {
				gPills.append(
					btn(GENRE_SKINS[gid].name, () => {
						S.worldSim.genre = gid;
						save();
						ui.log(`Genre skin shifted to ${GENRE_SKINS[gid].name} (${GENRE_SKINS[gid].augWord}s).`, 'gold');
						ui.rerender(render);
					}, false, S.worldSim.genre === gid ? 'sel' : ''),
				);
			}
			body.append(gPills);
		} else if (tab === 'sail') {
			const sh = S.worldSim.ship;
			body.append(
				h('h3', null, 'Underwater World & 3D Naval Boarding'),
				h(
					'div',
					{ class: 'pills' },
					btn('Dive into 3D Underwater Reefs & Ruins', () => { ui.close(); hooks.enterUnderwater(); }),
					btn('3D Ship-to-Ship Pirate Boarding Fight', () => { ui.close(); hooks.enterShipBoard(); }, !S.society.hasShip),
				),
				h('h3', null, 'Skyworld & Airships'),
				h(
					'div',
					{ class: 'pills' },
					!uw.hasSkyship
						? btn('Buy Skyship (1,400g)', () => {
								if (p.gold < 1400) return;
								p.gold -= 1400;
								uw.hasSkyship = true;
								ui.log('You now own a Skyship! Launch to the Skyworld anytime.', 'gold');
								save();
								hooks.refresh();
								ui.rerender(render);
							}, p.gold < 1400)
						: h('span', { class: 'good' }, 'Skyship Docked · '),
					btn('Fly / Portal to Floating Sky-Islands', () => { ui.close(); hooks.enterSkyworld(); }),
				),
				h('h3', null, 'Coastal Sloop Status'),
				!S.society.hasShip
					? h('div', { class: 'dim' }, 'Buy a Coastal Sloop at any Province Bank to unlock 3D Ship Boarding and sea broadsides.')
					: h(
							'div',
							null,
							h('div', { class: 'gold' }, `${sh.name} · Hull ${sh.hull}/${sh.maxHull} · Crew ${sh.crew} · Guns ${sh.guns} · Wrecks: ${sh.wrecksFound.length}`),
							h('p', { style: 'font-style:italic' }, sailLog),
							h(
								'div',
								{ class: 'pills' },
								btn('Hire Sailor (+1 Crew — 40g)', () => { if (p.gold < 40) return; p.gold -= 40; sh.crew++; sailLog = `Hired a seasoned sailor (Crew ${sh.crew}).`; save(); hooks.refresh(); ui.rerender(render); }, p.gold < 40),
								btn('Broadside Volley vs Pirates', () => {
									const win = Math.random() < 0.65 + sh.guns * 0.03;
									if (win) { const prize = 60 + Math.floor(Math.random() * 120); p.gold += prize; sh.hull = Math.max(20, sh.hull - 8); sailLog = `Broadside victory! Seized ${prize}g.`; audio.sfx('boom'); }
									else { sh.hull = Math.max(10, sh.hull - 22); sailLog = 'Heavy cannon exchange! Hull damaged.'; audio.sfx('hurt'); }
									save(); hooks.refresh(); ui.rerender(render);
								}),
								btn('Repair Hull (35g)', () => { if (p.gold < 35) return; p.gold -= 35; sh.hull = sh.maxHull; sailLog = 'Hull repaired.'; save(); hooks.refresh(); ui.rerender(render); }, p.gold < 35 || sh.hull >= sh.maxHull),
							),
						),
			);
		} else if (tab === 'life') {
			const ls = S.lifeSim;
			body.append(
				h('h3', null, `Murim Cultivation — ${MURIM_REALMS[ls.murim.realm]}`),
				h('div', { class: 'dim' }, `Sect: ${ls.murim.sect ?? 'Unaligned'} · Qi: ${ls.murim.qi} · Bonus Melee Qi Dmg: +${ls.murim.realm * 3}`),
				h(
					'div',
					{ class: 'pills' },
					btn('Meditate & Circulate Qi', () => {
						const msg = meditateCultivate(ls, p);
						audio.sfx('cast');
						ui.log(msg, 'gold');
						save();
						hooks.refresh();
						ui.rerender(render);
					}),
					...(!ls.murim.sect
						? MURIM_SECTS.map((sec) =>
								btn(`Join ${sec}`, () => {
									ls.murim.sect = sec;
									ui.log(`You swear allegiance to the ${sec}!`, 'gold');
									save();
									ui.rerender(render);
								}),
							)
						: []),
				),
				h('h3', null, 'Family & Household'),
				h('div', { class: 'dim' }, ls.family.spouse ? `Spouse: ${ls.family.spouse.name} (${ls.family.spouse.title}) · Affection ${ls.family.spouse.affection}` : 'Unmarried — build attitude via Oath Rituals & Skill Checks in dialogue to propose!'),
				h('div', { class: 'dim' }, `Refugees Aided: ${ls.refugeesHelped} · Dice Games Won: ${ls.gamesWon} · Social Order: ${ls.socialOrder}`),
				h('h3', null, `Tamed Pets (${ls.pets.length}/2)`),
				...(ls.pets.length
					? ls.pets.map((pet) => h('div', { class: 'row' }, h('div', { class: 'n' }, `${pet.name} (Lv ${pet.lvl}, HP ${pet.hp}/${pet.maxHp})`), btn('Release', () => { ls.pets.splice(ls.pets.indexOf(pet), 1); hooks.syncCompanions(); save(); ui.rerender(render); })))
					: [h('div', { class: 'dim' }, 'Press B near a beast in the wilderness or dungeon to tame it!')]),
			);
		} else if (tab === 'rifts') {
			body.append(h('h3', null, 'Multi-Planet Rift Gates'));
			const u = S.universe;
			if (u) {
				body.append(h('div', { class: 'sub' }, `You are on ${u.names[u.current]}.`));
				for (const { rift, here, there } of riftsOn(u)) {
					const gate = S.world.settlements.find((s) => s.id === here.settlementId)!;
					const atGate = S.loc.kind === 'town' && S.settlementId === gate.id;
					const where = `${gate.name}${gate.layer ? ` (${gate.layer === 'deep' ? 'underground' : gate.layer === 'sea' ? 'undersea' : 'sky'})` : ''}`;
					body.append(
						h(
							'div',
							{ class: 'row' },
							h('div', { class: 'n' }, h('div', { class: atGate ? 'good' : 'gold' }, `${rift.name} → ${u.names[there.planet]}`), h('div', { class: 'd' }, atGate ? 'The rift is open here.' : `Stands at ${where}.`)),
							atGate
								? btn('Step Through Rift', () => {
										if (!crossRift(there.planet, there.settlementId)) return;
										save();
										ui.close();
										hooks.reloadTown();
										ui.log(`Stepped through ${rift.name} onto ${S.world.name}!`, 'gold');
									})
								: btn(gate.layer || S.world.settlements.find((x) => x.id === S.settlementId)?.layer ? `Travel to ${gate.name}` : `Set course for ${gate.name}`, () => {
										ui.close();
										hooks.travelTo({ kind: 'settlement', id: gate.id }, S.society.hasHorse ? 'horse' : 'foot', 'cautious');
									}),
						),
					);
				}
				if (!riftsOn(u).length) body.append(h('div', { class: 'dim' }, 'No rift opens on this planet.'));
			} else if (S.world.importedFrom) {
				body.append(h('div', { class: 'dim' }, 'This imported world has no rifts.'));
			}
			for (const pl of u || S.world.importedFrom ? [] : PLANETS) {
				const cur = S.worldSim.planetIdx === pl.idx;
				body.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', { class: cur ? 'good' : 'gold' }, `${pl.name} (${GENRE_SKINS[pl.genre].name})`), h('div', { class: 'd' }, pl.desc)),
						btn(cur ? 'Current' : 'Step Through Rift', () => {
							S.worldSim.planetIdx = pl.idx;
							S.worldSim.genre = pl.genre;
							S.world = genOverworld(pl.seed);
							S.world.name = pl.name;
							S.settlementId = S.world.settlements[0].id;
							S.worldSim.hunters = initWorldSim(S.world).hunters;
							save();
							ui.close();
							hooks.reloadTown();
							ui.log(`Stepped through the Rift onto ${pl.name} (${GENRE_SKINS[pl.genre].name})!`, 'gold');
						}, cur),
					),
				);
			}
		}

		b.append(h('h2', null, 'World'), tabs, body, h('div', { class: 'foot' }, btn('Close', () => ui.close())));
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
