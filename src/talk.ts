import { localGuild } from './guilds';
import { isNight } from './blackmarket';
import { estate } from './estate';
import { QUESTIONS, TEMPERS, answer, persona, tongueFee, willAnswer, type Question } from './persona';
import { hash } from './rng';
import { COURT_COST, canCourt, lifeLine } from './folklife';
import { hungry, renownAt, recordDeed, sick, siegeOf } from './worldlife';
import { gossipLine } from './gazette';
import { headBox } from './feel';
import { comrades } from './banter';
import { audio } from './audio';
import { festivalDish } from './cooking';
import { cultureOf, localCalendar } from './culture';
import { AUGMENTS, GENRE_SKINS, healAllLimbs, type LimbSlot } from './limbs';
import { playTable, styleOf } from './games';
import { PLACES, ROLE_LABEL, type Npc } from './npc';
import { makeCompanion } from './people';
import { gainXp } from './player';
import { useSkill } from './skills';
import { farewell, greet, rootTopics, type Topic } from './speech';
import { S, npcMemory, save } from './state';
import { h, ui } from './ui';

const btn = (label: string, onclick: () => void, disabled = false, cls = '') => h('button', { onclick, disabled, class: cls }, label);

export interface TalkCallbacks {
	shop: (k: 'smith' | 'alch') => void;
	inn: () => void;
	guild: () => void;
	magesGuild: () => void;
	thievesGuild: () => void;
	nightMarket: () => void;
	templeScreen: () => void;
	bankScreen: () => void;
	arrestDialog: () => void;
	where: (key: string) => string;
	applyBuff: (b: { kind: 'shield' | 'str' | 'speed' | 'invis' | 'cure' | 'levitate' | 'waterBreath'; power: number; dur: number }) => void;
	pickpocket: (npc: Npc) => void;
	syncCompanions: () => void;
	refresh: () => void;
	resume: () => void;
}

/**
 * Wanderer-style deep Conversation Hub:
 * - Water/Oath Ritual (+rep, reveals world secret / villain hideout / lost world)
 * - Inner-voice Skill Checks (Etiquette, Streetwise, Mercantile, Intimidation)
 * - Courtship & Marriage (Family system)
 * - Augmenter installation & limb restoration
 * - Inn Table Games (Crown & Anchor)
 * - Feast participation, Companion recruitment, Rumours, Directions, Thievery
 */
/** recorded events of this town's spot, then of its realm, newest first */
function localHistory(): string[] {
	const set = S.world.settlements.find((s) => s.id === S.settlementId);
	if (!set) return [];
	const cell = set.y * S.world.w + set.x;
	const all = S.world.chronicle ?? [];
	const here = all.filter((e) => e.p === cell);
	const realm = all.filter((e) => e.p !== cell && !!set.stateId && e.st === set.stateId);
	return [...here.reverse(), ...realm.reverse()].map((e) => `In year ${e.y}: ${e.text}`);
}

/** a close view of whoever is speaking, cut from their own drawing */
function portrait(npc: Npc): HTMLCanvasElement | null {
	const img = (npc.sprite?.material.map?.image ?? npc.face) as (CanvasImageSource & { width: number; height: number }) | undefined;
	if (!img?.width) return null;
	const whole = document.createElement('canvas');
	whole.width = img.width;
	whole.height = img.height;
	const g = whole.getContext('2d', { willReadFrequently: true })!;
	g.drawImage(img, 0, 0);
	const rgba = g.getImageData(0, 0, img.width, img.height).data;
	const alpha = new Uint8Array(img.width * img.height);
	for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
	const box = headBox(alpha, img.width, img.height);
	const face = document.createElement('canvas');
	face.className = 'portrait';
	face.width = face.height = box.size;
	face.getContext('2d')!.drawImage(whole, box.x, box.y, box.size, box.size, 0, 0, box.size, box.size);
	return face;
}

export function openTalkHub(npc: Npc, cb: TalkCallbacks) {
	if (npc.role === 'guard' && S.society.bounty > 0 && !S.worldSim.disguised) {
		cb.arrestDialog();
		return;
	}
	const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
	const cal = localCalendar(S.world, curSet, S.day);
	const cu = cultureOf(S.world, curSet);
	const mem = npcMemory(npc.id);
	const skin = GENRE_SKINS[S.worldSim.genre];
	const feastKey = cal.feast ? `${S.settlementId}:${cal.feast.name}:${cal.year}` : '';

	const face = portrait(npc);
	let line = greet(npc);
	const hearsay = curSet ? gossipLine(npc.id, curSet) : null;
	if (hearsay) line += ` ${hearsay}`;
	if (curSet && npc.role !== 'villager' && hash(npc.id, Math.floor(S.day / 5)) % 4 === 0) line += ` ${lifeLine(`${curSet.id}|${npc.role}`, S.day)}`;
	const roots = rootTopics(npc);
	let followUps: Topic[] = [];
	let voiceNote = '';
	let sub: 'none' | 'way' | 'checks' | 'augment' | 'game' | 'world' = 'none';

	const who = persona(npc.id);
	const temper = TEMPERS[who.temper];
	const ease = () => Math.floor(Math.max(0, curSet ? renownAt(curSet).score : 0) / 3) + Math.floor(((S.player.skills.etiquette ?? 0) + (S.player.skills.streetwise ?? 0)) / 40);
	/** what someone on watch can tell of the real state of things */
	const watchNews = () => {
		if (!curSet) return undefined;
		if (siegeOf(curSet.id)) return 'We are under siege. Stay off the walls unless you mean to hold them.';
		if (S.society.bounty > 0) return 'There is a price on someone’s head. You would not know anything about that?';
		if (sick(curSet.id)) return 'Keep your distance. The sickness is in the lower streets.';
		if (hungry(curSet.id)) return 'Bread thieves, mostly. Cannot say I blame them.';
		return undefined;
	};
	let asking = false;
	let paid = false;
	let history = 0;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const menu = h('div', { class: 'pills', style: 'margin:8px 0' });

		// Role services
		if (npc.role === 'smith') menu.append(btn('Smithy Wares', () => cb.shop('smith')));
		if (npc.role === 'alch') menu.append(btn('Apothecary & Alchemy', () => cb.shop('alch')));
		if (npc.role === 'inn') menu.append(btn('Inn, Food & Hearth', () => cb.inn()));
		if (npc.role === 'guild') menu.append(btn('Fighters Guild', () => cb.guild()));
		if (npc.role === 'mages') menu.append(btn('Mages Guild', () => cb.magesGuild()));
		if (npc.role === 'thieves' && isNight(S.clock / 60)) menu.append(btn('Night market', () => cb.nightMarket()));
		if (npc.role === 'thieves') menu.append(btn('Thieves Guild', () => cb.thievesGuild()));
		if (npc.role === 'temple') menu.append(btn('Temple Services', () => cb.templeScreen()));
		if (npc.role === 'bank') menu.append(btn('Province Bank', () => cb.bankScreen()));
		if (npc.role === 'ruler') menu.append(btn('Royal Court', () => cb.guild()));
		if (npc.role === 'villager' && curSet) {
			const e = estate();
			const fav = curSet ? renownAt(curSet).score : 0;
			if (e.spouse) menu.append(h('div', { class: 'dim' }, `You are wed to ${e.spouse.name}.`));
			else menu.append(btn(`Court ${npc.name} (${COURT_COST}g)`, () => {
				const t = canCourt(fav, p.gold, hash(npc.id, S.day));
				if (t) { ui.log(t, 'info'); return; }
				p.gold -= COURT_COST;
				e.spouse = { name: npc.name, town: curSet.id, since: S.day };
				recordDeed(curSet.id, `wed ${npc.name}`, 2);
				ui.log(`${npc.name} says yes. You are wed, and a household is kept for you.`, 'gold');
				cb.refresh();
			}));
		}

		menu.append(btn(asking ? 'Stop questioning' : 'Question them', () => {
			asking = !asking;
			if (asking) line = temper.open;
			ui.rerender(render);
		}));
		if (asking) {
			const qs = (['self', 'seen', 'want', 'fear', 'watch'] as Question[]).filter((q) => q !== 'watch' || npc.role === 'guard');
			for (const q of qs) menu.append(btn(QUESTIONS[q], () => {
				if (willAnswer(who, q, ease(), paid)) line = answer(who, q, npc.name, ROLE_LABEL[npc.role], watchNews());
				else line = temper.balk;
				ui.rerender(render);
			}));
			const fee = tongueFee(who);
			if (!paid && temper.guarded > 0) menu.append(btn(`Slip them ${fee}g`, () => {
				if (p.gold < fee) return;
				p.gold -= fee;
				paid = true;
				line = 'Well. Ask what you like.';
				cb.refresh();
				ui.rerender(render);
			}, p.gold < fee));
		}

		// Wanderer Oath / Hospitality Ritual
		const didRitual = S.ritualsDone.includes(npc.id);
		if (!didRitual) {
			menu.append(
				btn('Share Oath Ritual (+Rep & Secret)', () => {
					S.ritualsDone.push(npc.id);
					mem.attitude += 12;
					const reg = curSet?.region ?? 'Gloamshire';
					S.society.regionRep[reg] = (S.society.regionRep[reg] ?? 0) + 6;
					useSkill(p, 'etiquette', 2);
					const vil = S.worldSim.hunters.find((x) => x.alive && x.kind === 'villain');
					const secret = vil
						? `Secret: ${vil.name} hides near ${vil.region}${vil.dungeonId ? ` (${vil.dungeonId})` : ''}.`
						: `Secret: Ancient Pleistocene & Mesozoic fossils lie in the wilderness of ${reg}.`;
					if (!S.secretsFound.includes(secret)) S.secretsFound.push(secret);
					line = `We share bread and oath in the ${cu.name} way. Hear this in confidence — ${secret}`;
					voiceNote = `[ETIQUETTE — Success] Your bearing honors the ${cu.name} custom. They trust you now.`;
					audio.sfx('skillup');
					save();
					cb.refresh();
					ui.rerender(render);
				}),
			);
		}

		// Feast
		if (cal.feast && !S.feastsSeen.includes(feastKey)) {
			menu.append(
				btn(`★ Join ${cal.feast.name}`, () => {
					S.feastsSeen.push(feastKey);
					const fd = festivalDish(S.world, curSet, cal.feast!.name);
					p.inv.push(fd);
					cb.applyBuff({ kind: 'shield', power: 5, dur: 180 });
					const reg = curSet?.region ?? 'Gloamshire';
					S.society.regionRep[reg] = (S.society.regionRep[reg] ?? 0) + 15;
					gainXp(p, 25);
					audio.sfx('levelup');
					line = `To ${cal.feast!.name}! Take this ${fd.name} and drink with us!`;
					save();
					cb.refresh();
					ui.rerender(render);
				}),
			);
		}

		// Sub-menus
		menu.append(
			btn('Skill Checks', () => { sub = sub === 'checks' ? 'none' : 'checks'; ui.rerender(render); }, false, sub === 'checks' ? 'sel' : ''),
			btn('World & Hunters', () => { sub = sub === 'world' ? 'none' : 'world'; ui.rerender(render); }, false, sub === 'world' ? 'sel' : ''),
			btn('Local History', () => {
				const past = localHistory();
				line = past.length ? past[history++ % past.length] : 'Nothing worth writing down ever happened here.';
				voiceNote = '';
				sub = 'none';
				ui.rerender(render);
			}, !S.world.chronicle?.length),
			btn('Directions', () => { sub = sub === 'way' ? 'none' : 'way'; ui.rerender(render); }, false, sub === 'way' ? 'sel' : ''),
		);

		// Augmenter / Limb surgery at Mages, Smith, or Temple
		if (npc.role === 'mages' || npc.role === 'smith' || npc.role === 'temple') {
			menu.append(btn(`${skin.augWord}s & Limbs`, () => { sub = sub === 'augment' ? 'none' : 'augment'; ui.rerender(render); }, false, sub === 'augment' ? 'sel' : ''));
		}
		// Table Games at Inn or Patrons
		if (npc.role === 'inn' || npc.role === 'patron') {
			menu.append(btn('Table Games', () => { sub = sub === 'game' ? 'none' : 'game'; ui.rerender(render); }, false, sub === 'game' ? 'sel' : ''));
		}

		// Recruit Companion
		const canRecruit = (npc.role === 'patron' || npc.role === 'notable') && comrades().length < 3 && !S.companions.some((c) => c.name === npc.name);
		if (canRecruit) {
			const hireCost = didRitual ? 40 : npc.role === 'notable' ? 110 : 60;
			menu.append(
				btn(`Recruit (${hireCost}g)`, () => {
					if (p.gold < hireCost) return ui.log('Not enough gold.', 'bad');
					p.gold -= hireCost;
					const comp = makeCompanion(
						npc.name,
						npc.person?.title ?? ROLE_LABEL[npc.role],
						npc.person?.bio ?? `Recruited in ${curSet?.name ?? 'town'}.`,
						npc.role === 'notable' ? 'guard' : 'villager',
						Math.max(1, p.lvl),
					);
					S.companions.push(comp);
					cb.syncCompanions();
					save();
					cb.refresh();
					ui.log(`${npc.name} joins your party! Press P to command companions.`, 'gold');
					ui.close();
				}, p.gold < hireCost),
			);
		}

		// Courtship & Marriage (Family system)
		if ((npc.role === 'notable' || npc.role === 'villager' || npc.role === 'patron') && mem.attitude >= 10 && !S.lifeSim.family.spouse) {
			menu.append(
				btn('Propose Marriage', () => {
					S.lifeSim.family.spouse = { name: npc.name, title: npc.person?.title ?? ROLE_LABEL[npc.role], settlementId: S.settlementId, affection: 80 };
					line = `Yes, ${p.name}! Let the hearthfire witness our bond.`;
					voiceNote = '[FAMILY] You are now wed! Your spouse shares blessings and household income.';
					audio.sfx('levelup');
					save();
					ui.rerender(render);
				}),
			);
		}

		// Thievery
		if (npc.role === 'villager' || npc.role === 'patron' || npc.role === 'notable') {
			menu.append(btn('Pickpocket', () => { ui.close(); cb.pickpocket(npc); }));
		}

		const subBox = h('div', { style: 'margin-top:8px' });
		if (sub === 'checks') {
			const etiq = p.skills?.etiquette ?? 10;
			const stw = p.skills?.streetwise ?? 10;
			const merc = p.skills?.mercantile ?? 10;
			subBox.append(
				h('div', { class: 'pills' },
					btn(`[Etiquette ${etiq}] Flatter & Gather Favor`, () => {
						const ok = Math.random() < Math.min(0.9, 0.35 + etiq * 0.008);
						useSkill(p, 'etiquette', 2);
						if (ok) {
							mem.attitude += 6;
							line = 'Well spoken indeed! Folk like you bring credit to this town.';
							voiceNote = '[ETIQUETTE — Success] Their posture softens (+6 attitude).';
						} else {
							line = 'Save the courtly airs for the castle, stranger.';
							voiceNote = '[ETIQUETTE — Failure] Too stiff. Try a simpler approach.';
						}
						ui.rerender(render);
					}),
					btn(`[Streetwise ${stw}] Ask About Black Market / Smugglers`, () => {
						const ok = Math.random() < Math.min(0.9, 0.3 + stw * 0.008);
						useSkill(p, 'streetwise', 2);
						if (ok) {
							S.worldSim.smugglerPass = true;
							line = 'Keep this brass token. Show it at any quarantined gate and the watch looks away.';
							voiceNote = '[STREETWISE — Success] Acquired Smuggler Pass for quarantined towns!';
							save();
						} else {
							line = 'I know nothing about smugglers. Move along.';
							voiceNote = '[STREETWISE — Failure] They pretend not to hear you.';
						}
						ui.rerender(render);
					}),
					btn(`[Mercantile ${merc}] Haggle Tip (+Gold)`, () => {
						const ok = Math.random() < Math.min(0.85, 0.3 + merc * 0.007);
						useSkill(p, 'mercantile', 2);
						if (ok) {
							const tip = 15 + Math.floor(merc * 0.5);
							p.gold += tip;
							line = `Fair trade advice! Take ${tip}g for the tip on caravan prices.`;
							voiceNote = `[MERCANTILE — Success] Earned +${tip}g.`;
							audio.sfx('coin');
							cb.refresh();
						} else {
							line = 'Sounds like guesswork to me.';
							voiceNote = '[MERCANTILE — Failure] They don’t buy it.';
						}
						ui.rerender(render);
					}),
				),
			);
		} else if (sub === 'world') {
			const nem = S.worldSim.hunters.find((x) => x.kind === 'nemesis' && x.alive);
			const dis = S.worldSim.disasters[0];
			subBox.append(
				h('div', { class: 'pills' },
					btn('Ask about Nemesis / Villains', () => {
						line = nem ? `Word is ${nem.name} (${nem.title}) has been asking after you in ${nem.region}. Watch your back!` : 'The roads are quiet of named hunters for now.';
						ui.rerender(render);
					}),
					btn('Ask about Disasters & Outbreaks', () => {
						line = dis ? `Terrible news: ${dis.name}. ${dis.quarantined ? 'The gates are quarantined—only a smuggler pass gets you in.' : 'Folk are fleeing the tremors.'}` : 'No major disasters plague the province today.';
						ui.rerender(render);
					}),
					btn('Aid Refugees (15g, +Rep)', () => {
						if (p.gold < 15) return ui.log('Need 15g.', 'bad');
						p.gold -= 15;
						S.lifeSim.refugeesHelped++;
						const reg = curSet?.region ?? 'Gloamshire';
						S.society.regionRep[reg] = (S.society.regionRep[reg] ?? 0) + 8;
						line = 'Bless you! The displaced families will remember your kindness.';
						voiceNote = '[SOCIAL] Regional reputation +8.';
						save();
						cb.refresh();
						ui.rerender(render);
					}, p.gold < 15),
				),
			);
		} else if (sub === 'way') {
			const row = h('div', { class: 'pills' });
			for (const pl of PLACES) row.append(btn(pl.key === 'guild' || pl.key === 'mages' || pl.key === 'thieves' ? localGuild(pl.key) : pl.label, () => { line = cb.where(pl.key); sub = 'none'; ui.rerender(render); }));
			subBox.append(row);
		} else if (sub === 'augment') {
			const limbRow = h('div', { class: 'dim', style: 'margin-bottom:6px' }, Object.values(S.limbs).map((l) => `${l.label}: ${l.status}${l.augment ? ' [AUG]' : ''}`).join(' · '));
			subBox.append(
				limbRow,
				btn('Restore / Regrow All Injured Limbs (45g)', () => {
					if (p.gold < 45) return ui.log('Need 45g.', 'bad');
					p.gold -= 45;
					healAllLimbs(S.limbs);
					audio.sfx('levelup');
					line = 'Your limbs are mended and restored to full strength.';
					save();
					cb.refresh();
					ui.rerender(render);
				}, p.gold < 45),
			);
			for (const aug of AUGMENTS) {
				const installed = S.limbs[aug.slot as LimbSlot]?.augment === aug.id;
				subBox.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', null, `${aug.name} (${skin.augWord} · ${aug.slot})`), h('div', { class: 'd' }, aug.desc)),
						h('span', { class: 'p' }, installed ? 'Fitted' : `${aug.cost}g`),
						btn('Install', () => {
							if (p.gold < aug.cost) return;
							p.gold -= aug.cost;
							S.limbs[aug.slot].augment = aug.id;
							S.limbs[aug.slot].status = 'ok';
							S.limbs[aug.slot].hp = S.limbs[aug.slot].maxHp;
							audio.sfx('levelup');
							line = `${aug.name} fitted cleanly to your ${S.limbs[aug.slot].label}.`;
							save();
							cb.refresh();
							ui.rerender(render);
						}, installed || p.gold < aug.cost),
					),
				);
			}
		} else if (sub === 'game') {
			const tables = cu.life?.games.length ? cu.life.games : [{ name: 'Crown & Anchor', rule: 'Roll 8 or more, or a lucky 7, to double your wager.' }];
			subBox.append(
				...tables.flatMap((game) => [
				h('div', { class: 'dim', style: 'margin-top:6px' }, `${game.name} — ${game.rule}`),
				h('div', { class: 'pills' },
					...[10, 25, 50].map((w) =>
						btn(`Wager ${w}g`, () => {
							if (p.gold < w) return ui.log('Not enough gold.', 'bad');
							const res = playTable(styleOf(game.name, game.rule), w, p.skills?.streetwise ?? 10);
							p.gold += res.delta;
							if (res.win) S.lifeSim.gamesWon++;
							useSkill(p, 'streetwise', 1);
							audio.sfx(res.win ? 'coin' : 'miss');
							line = res.rollText;
							save();
							cb.refresh();
							ui.rerender(render);
						}, p.gold < w),
					),
				),
				]),
			);
		}

		const ask = (t: Topic) =>
			btn(t.label, () => {
				const reply = t.say();
				line = reply.line;
				followUps = reply.next ?? [];
				if (t.about) mem.asked = t.about;
				const town = S.world.settlements.find((s) => s.id === S.settlementId)?.name ?? '';
				if (reply.line.length > 24 && !S.heard?.some((x) => x.who === npc.name && x.text === reply.line)) S.heard = [...(S.heard ?? []).slice(-299), { day: S.day, who: npc.name, town, text: reply.line }];
				voiceNote = '';
				sub = 'none';
				cb.syncCompanions();
				ui.rerender(render);
			});
		const talkRow = h('div', { class: 'pills', style: 'margin:8px 0 0' }, ...roots.map(ask));
		const followRow = followUps.length ? h('div', { class: 'pills', style: 'margin:6px 0 0' }, h('span', { class: 'dim' }, 'Ask further:'), ...followUps.map(ask)) : '';

		const subtitle = npc.person ? `${npc.person.title} · Renown ${npc.person.renown} · Att ${mem.attitude}` : `${ROLE_LABEL[npc.role]} · Att ${mem.attitude}`;
		b.append(
			h('h2', null, `${npc.name} — ${subtitle}`),
			h('div', { class: 'speaker' }, face ?? '', h('p', null, `“${line}”`)),
			voiceNote ? h('div', { class: 'gold', style: 'font-size:13px;margin-bottom:6px' }, voiceNote) : '',
			talkRow,
			followRow,
			menu,
			subBox,
			h('div', { class: 'foot' }, btn('Goodbye', () => { ui.close(); ui.log(`${npc.name}: “${farewell(npc)}”`, 'info'); })),
		);
	};
	ui.panel(render, { onClose: () => cb.resume() });
}
