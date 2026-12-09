import { localGuild } from '../guilds';
import { BOMB_PRICE, SNARE_PRICE } from '../game/skirmish';
import { BOAT_COST } from '../game/boating';
import { priceBonus } from '../perks';
import { boost } from '../skilltree';
import { refillGadgets } from '../stealth';
import { craftingScreen } from './works';
import { fill, settingOf } from '../speech';
import { marketScreen } from './market';
import { homeExtras, nightMarket } from './holdings';
import { estate } from '../estate';
import { banish, breakTaboo, sentenceFor } from '../lawcraft';
import { rewardLoyalty } from '../banter';
import { marketAt, recordDeed } from '../worldlife';
import { noticeBoard } from './board';
import { hasAttended, holyDayToday, localCulture, localDishes, localFaith, markAttended, phraseDiscount } from '../culturelife';
import { audio } from '../audio';
import { townPerks } from '../boons';
import { nextBeat, cultTale, cultOpen, startCult } from '../stories';
import { CURSE_AT, MIRACLE_AT, cultIn, favourOf, favourWord, grace, observancesOf, pilgrimDone, pilgrimage, sin, sinsOf } from '../faith';
import { relicSecured, storyMoved } from '../saga';
import { itemIcon } from '../icons';
import { localPieces } from '../craftwork';
import { calendarDate } from '../combat';
import { numeral } from '../tongue';
import { culturalStaples, describeFoodTag,festivalDish } from '../cooking';
import { localCalendar } from '../culture';
import { POTIONS, REAGENTS,describe,makeArmor,makeBow,makeJewelry,makeReagent,makeShield,makeWeapon,nextUid, isJunk } from '../items';
import { BASE_SPELLS, ENCHANTS,brewPotion,calcCustomSpellCost,craftCustomSpell } from '../magic';
import { type Npc } from '../npc';
import { openTalkHub } from '../talk';
import { gainXp, maxHp,maxMp } from '../player';
import { board, nextMainQuest } from '../quests';
import { RNG, hash } from '../rng';
import { useSkill } from '../skills';
import { HORSE_COST, HOUSE_COST,SHIP_COST,WAGON_COST,addGuildRep,buyPriceMult,guildRankName,sellPriceMult,shopSell } from '../society';
import { S, advanceClock,save,sleepUntilMorning } from '../state';
import type { Element,GuildId,Item,Quest,Spell } from '../types';
import { h, ui } from '../ui';
import { hooks, btn,curRegionRep } from './shared';
import { slider, victoryScreen } from './title';
import { cookingScreen } from './gear';

// ---------- shops + alchemy ----------
export function smithStock(): Item[] {
	const rng = new RNG(hash('smith', S.day, S.settlementId));
	const top = Math.min(6, 1 + Math.floor(S.player.lvl / 3));
	const out: Item[] = [];
	for (let i = 0; i < 3; i++) out.push(makeWeapon(rng, rng.int(0, top)));
	out.push(makeBow(rng, rng.int(0, top)));
	out.push(makeShield(rng, rng.int(0, top)));
	for (let i = 0; i < 3; i++) out.push(makeArmor(rng, rng.int(0, top)));
	out.push(makeJewelry(rng, rng.int(0, top)));
	// the smithy shows its own people's work first
	return [...localPieces(), ...out];
}

const localMarket = () => {
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	return town ? marketAt(town) : { factor: 1, why: [] };
};

export function shop(kind: 'smith' | 'alch') {
	const stock =
		kind === 'smith'
			? smithStock()
			: [POTIONS.heal(), POTIONS.greater(), POTIONS.mana(), POTIONS.cure(), POTIONS.shield(), POTIONS.invis(), POTIONS.levitate(), ...REAGENTS.map((r) => makeReagent(r.id))];
	const render = (b: HTMLElement) => {
		const p = S.player;
		const cal = calendarDate(S.day);
		const holidayDisc = cal.holiday?.name === 'Longnight Gifting' ? 0.85 : 1;
		const bm = buyPriceMult(p, curRegionRep()) * holidayDisc * (1 - phraseDiscount(localCulture())) * localMarket().factor * (1 - priceBonus()) * boost.buy() * townPerks().buy;
		const sm = shopSell(sellPriceMult(p, curRegionRep()) * townPerks().sell * boost.sell(), bm);
		const buy = h('div', null);
		if (kind === 'smith') {
			const pickPrice = Math.max(4, Math.round(12 * bm));
			const arrowPrice = Math.max(4, Math.round(10 * bm));
			const ware = (name: string, what: string, base: number, give: () => void) => {
				const price = Math.max(4, Math.round(base * bm));
				return h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, name), h('div', { class: 'd' }, what)), h('span', { class: 'p' }, `${price}g`), btn('Buy', () => { if (p.gold < price) return; p.gold -= price; give(); useSkill(p, 'mercantile', 1); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < price));
			};
			buy.append(
				ware('Bomb', 'Lobbed with 8; catches you too if close', BOMB_PRICE, () => void (p.bombs = (p.bombs ?? 0) + 1)),
				ware('Snare', 'Set with 9 underground or in the wild', SNARE_PRICE, () => void (p.snares = (p.snares ?? 0) + 1)),
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, 'Lockpicks (×3)'), h('div', { class: 'd' }, 'For locked doors and chests')),
					h('span', { class: 'p' }, `${pickPrice}g`),
					btn('Buy', () => { if (p.gold < pickPrice) return; p.gold -= pickPrice; p.lockpicks += 3; useSkill(p, 'mercantile', 1); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < pickPrice),
				),
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, 'Arrows (×20)'), h('div', { class: 'd' }, 'Ammunition for bows (R to fire)')),
					h('span', { class: 'p' }, `${arrowPrice}g`),
					btn('Buy', () => { if (p.gold < arrowPrice) return; p.gold -= arrowPrice; p.arrows += 20; useSkill(p, 'mercantile', 1); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < arrowPrice),
				),
			);
		}
		for (const it of stock) {
			const cost = Math.max(1, Math.round(it.value * bm));
			buy.append(
				h(
					'div',
					{ class: 'row' },
					itemIcon(it, S.worldSim.genre),
					h('div', { class: 'n' }, h('div', null, it.name), h('div', { class: 'd' }, describe(it))),
					h('span', { class: 'p' }, `${cost}g`, h('div', { class: 'd', style: 'max-width:84px;font-size:10px;line-height:1.2' }, numeral(cost, localCulture()?.numerals) ?? '')),
					btn(
						'Buy',
						() => {
							if (p.gold < cost) return ui.log('Not enough gold.', 'bad');
							p.gold -= cost;
							p.inv.push({ ...it, uid: nextUid() });
							useSkill(p, 'mercantile', 1);
							audio.sfx('coin');
							hooks.refresh();
							ui.rerender(render);
						},
						p.gold < cost,
					),
				),
			);
		}
		const sell = h('div', null);
		const junk = p.inv.filter((it) => isJunk(it, p.eq));
		const junkGold = junk.reduce((sum, it) => sum + Math.max(1, Math.floor(it.value * sm)), 0);
		if (junk.length)
			sell.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, `Junk (${junk.length})`), h('div', { class: 'd', title: junk.map((j) => j.name).join(', ') }, junk.map((j) => j.name).join(', '))),
					h('span', { class: 'p' }, `${junkGold}g`),
					btn('Sell junk', () => {
						p.inv = p.inv.filter((it) => !junk.includes(it));
						p.gold += junkGold;
						useSkill(p, 'mercantile', 1);
						audio.sfx('coin');
						hooks.refresh();
						ui.rerender(render);
					}),
				),
			);
		for (const it of p.inv) {
			if (it.kind === 'relic') continue;
			const price = Math.max(1, Math.floor(it.value * sm));
			sell.append(
				h(
					'div',
					{ class: 'row' },
					itemIcon(it, S.worldSim.genre),
					h('div', { class: 'n' }, h('div', null, it.name), h('div', { class: 'd' }, describe(it))),
					h('span', { class: 'p' }, `${price}g`),
					btn(it.fav ? '★ Kept' : 'Sell', () => {
						p.inv.splice(p.inv.indexOf(it), 1);
						p.gold += price;
						useSkill(p, 'mercantile', 1);
						audio.sfx('coin');
						hooks.refresh();
						ui.rerender(render);
					}, !!it.fav),
				),
			);
		}
		if (!sell.children.length) sell.append(h('div', { class: 'dim' }, 'Nothing to sell.'));
		b.classList.add('sheet', `theme-${S.worldSim.genre}`);
		b.append(
			h('h2', null, kind === 'smith' ? 'Smithy' : 'Apothecary'),
			localMarket().why.length ? h('div', { class: 'dim' }, `Prices are ${Math.round((localMarket().factor - 1) * 100)}% off the usual: ${localMarket().why.join(', ')}.`) : '',
			townPerks().why.length ? h('div', { class: 'dim' }, `Your dealings here: ${townPerks().why.join(', ')}.`) : '',
			h('div', { class: 'gold' }, `You have ${p.gold} gold`),
			h('div', { class: 'cols' }, h('div', null, h('h3', null, 'For sale'), buy), h('div', null, h('h3', null, `Your pack (sell at ${Math.round(sm * 100)}%)`), sell)),
			h(
				'div',
				{ class: 'foot' },
				kind === 'alch' && btn('Alchemy Bench', () => alchemyScreen()),
				btn('Leave', () => ui.close()),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

export function alchemyScreen() {
	let selA: Item | null = null;
	let selB: Item | null = null;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const reags = p.inv.filter((i) => i.kind === 'reagent');
		const list = h('div', null);
		if (reags.length < 2) list.append(h('div', { class: 'dim' }, 'You need at least 2 reagents to brew a potion.'));
		for (const r of reags) {
			const picked = r === selA || r === selB;
			list.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, r.name),
					btn(picked ? 'Selected' : 'Pick', () => {
						if (r === selA) selA = null;
						else if (r === selB) selB = null;
						else if (!selA) selA = r;
						else if (!selB) selB = r;
						ui.rerender(render);
					}, false, picked ? 'sel' : ''),
				),
			);
		}
		b.append(
			h('h2', null, 'Alchemy Bench'),
			h('div', { class: 'dim' }, `Combine 2 reagents to brew a custom potion. Selected: ${selA?.name ?? '—'} + ${selB?.name ?? '—'}`),
			list,
			h(
				'div',
				{ class: 'foot' },
				btn(
					'Brew Potion',
					() => {
						if (!selA || !selB) return;
						const pot = brewPotion(selA, selB, p.skills?.restoration ?? 10);
						p.inv.splice(p.inv.indexOf(selA), 1);
						p.inv.splice(p.inv.indexOf(selB), 1);
						p.inv.push(pot);
						useSkill(p, 'restoration', 2);
						audio.sfx('potion');
						ui.log(`Brewed ${pot.name}!`, 'good');
						selA = selB = null;
						ui.rerender(render);
					},
					!selA || !selB,
				),
				btn('Back', () => shop('alch')),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- mages guild ----------
export function magesGuild() {
	let tab: 'spells' | 'maker' | 'enchant' | 'quests' = 'spells';
	let spName = 'Arcane Blast';
	let spEff: Spell['effect'] = 'damage';
	let spTgt: Spell['target'] = 'bolt';
	let spEl: Element = 'fire';
	let spPow = 18;
	let spDur = 25;

	const render = (b: HTMLElement) => {
		const p = S.player;
		const gs = S.society.guilds.mages;
		const head = h(
			'div',
			{ class: 'pills' },
			btn('Buy Spells', () => { tab = 'spells'; ui.rerender(render); }, false, tab === 'spells' ? 'sel' : ''),
			btn('Spellmaker', () => { tab = 'maker'; ui.rerender(render); }, false, tab === 'maker' ? 'sel' : ''),
			btn('Enchanting', () => { tab = 'enchant'; ui.rerender(render); }, false, tab === 'enchant' ? 'sel' : ''),
			btn('Guild Contracts', () => { tab = 'quests'; ui.rerender(render); }, false, tab === 'quests' ? 'sel' : ''),
		);
		const body = h('div', null);

		if (!gs.joined) {
			body.append(
				h('p', null, `Join ${localGuild('mages')} (50g) to access Spellmaker, Enchanting, and guild contracts.`),
				btn(`Join ${localGuild('mages')} (50g)`, () => {
					if (p.gold < 50) return;
					p.gold -= 50;
					gs.joined = true;
					gs.rep += 5;
					save();
					hooks.refresh();
					ui.log(`Welcome to ${localGuild('mages')}, Novice.`, 'good');
					ui.rerender(render);
				}, p.gold < 50),
			);
		}

		if (tab === 'spells') {
			for (const sp of BASE_SPELLS) {
				const known = p.spells.some((x) => x.id === sp.id);
				const cost = sp.cost * 14;
				body.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', null, sp.name), h('div', { class: 'd' }, `${sp.effect} · ${sp.target} · ${sp.cost} MP`)),
						h('span', { class: 'p' }, known ? 'Known' : `${cost}g`),
						btn('Learn', () => {
							if (p.gold < cost) return;
							p.gold -= cost;
							p.spells.push({ ...sp });
							audio.sfx('coin');
							ui.log(`Learned spell: ${sp.name}`, 'good');
							hooks.refresh();
							ui.rerender(render);
						}, known || p.gold < cost),
					),
				);
			}
		} else if (tab === 'maker') {
			if (!gs.joined) body.append(h('div', { class: 'bad' }, `Membership of ${localGuild('mages')} required.`));
			else {
				const { mana, gold } = calcCustomSpellCost(spEff, spTgt, spPow, spDur);
				const nameIn = h('input', { type: 'text', value: spName, maxlength: 24 }) as HTMLInputElement;
				nameIn.addEventListener('input', () => (spName = nameIn.value));
				body.append(
					h('h3', null, 'Spellmaker'),
					nameIn,
					h('div', { class: 'pills' }, ...(['damage', 'heal', 'shield', 'light', 'unlock', 'drain', 'invis', 'levitate', 'waterBreath', 'cure', 'pacify'] as Spell['effect'][]).map((e) => btn(e, () => { spEff = e; ui.rerender(render); }, false, spEff === e ? 'sel' : ''))),
					h('div', { class: 'pills' }, ...(['self', 'touch', 'bolt', 'area'] as Spell['target'][]).map((t) => btn(t, () => { spTgt = t; ui.rerender(render); }, false, spTgt === t ? 'sel' : ''))),
					h('div', { class: 'pills' }, ...(['fire', 'frost', 'shock', 'arcane'] as Element[]).map((el) => btn(el, () => { spEl = el; ui.rerender(render); }, false, spEl === el ? 'sel' : ''))),
					slider(`Power (${spPow})`, spPow, 6, 60, (v) => { spPow = Math.round(v); ui.rerender(render); }, 2),
					slider(`Duration (${spDur}s)`, spDur, 0, 90, (v) => { spDur = Math.round(v); ui.rerender(render); }, 5),
					h('div', { class: 'gold', style: 'margin:8px 0' }, `Mana Cost: ${mana} MP · Crafting Fee: ${gold}g`),
					btn(`Craft Spell (${gold}g)`, () => {
						if (p.gold < gold) return;
						p.gold -= gold;
						const sp = craftCustomSpell(spName, spEff, spTgt, spEl, spPow, spDur);
						p.spells.push(sp);
						p.activeSpell = sp.id;
						useSkill(p, 'thaumaturgy', 3);
						audio.sfx('levelup');
						ui.log(`Crafted custom spell: ${sp.name}!`, 'gold');
						save();
						hooks.refresh();
						ui.rerender(render);
					}, p.gold < gold),
				);
			}
		} else if (tab === 'enchant') {
			if (!gs.joined) body.append(h('div', { class: 'bad' }, `Membership of ${localGuild('mages')} required.`));
			else {
				const gear = [...Object.values(p.eq), ...p.inv].filter((i): i is Item => !!i && (i.kind === 'weapon' || i.kind === 'armor' || i.kind === 'shield' || i.kind === 'bow'));
				if (!gear.length) body.append(h('div', { class: 'dim' }, 'No gear to enchant.'));
				for (const it of gear) {
					const opts = ENCHANTS.filter((e) => (it.kind === 'weapon' || it.kind === 'bow' ? e.forKind === 'weapon' : e.forKind === 'armor'));
					body.append(
						h(
							'div',
							{ class: 'row' },
							h('div', { class: 'n' }, h('div', null, it.name), h('div', { class: 'd' }, describe(it))),
							...opts.map((opt) =>
								btn(`${opt.name.split(' ')[0]} (${opt.cost}g)`, () => {
									if (p.gold < opt.cost) return;
									p.gold -= opt.cost;
									opt.apply(it);
									audio.sfx('levelup');
									ui.log(`Enchanted ${it.name}!`, 'gold');
									save();
									hooks.refresh();
									ui.rerender(render);
								}, p.gold < opt.cost),
							),
						),
					);
				}
			}
		} else if (tab === 'quests') {
			body.append(renderGuildBoard('mages', () => ui.rerender(render)));
		}

		b.append(h('h2', null, `${localGuild('mages')} — ${guildRankName(S.society, 'mages')} (${p.gold}g)`), head, body, h('div', { class: 'foot' }, btn('Leave', () => ui.close())));
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- thieves guild ----------
export function thievesGuild() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const gs = S.society.guilds.thieves;
		b.append(
			h('h2', null, `${localGuild('thieves')} — ${guildRankName(S.society, 'thieves')}`),
			h('p', null, 'Keep your hood low. We train nimble fingers and clear bounties for a price.'),
			h(
				'div',
				{ class: 'pills' },
				!gs.joined && btn(`Join ${localGuild('thieves')} (40g)`, () => { if (p.gold < 40) return; p.gold -= 40; gs.joined = true; gs.rep += 5; save(); ui.log(`Joined ${localGuild('thieves')}.`, 'good'); ui.rerender(render); }, p.gold < 40),
				btn('Buy 5 Lockpicks (15g)', () => { if (p.gold < 15) return; p.gold -= 15; p.lockpicks += 5; audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < 15),
				gs.joined && btn('Train Stealth/Backstab (+3 — 55g)', () => {
					if (p.gold < 55) return;
					p.gold -= 55;
					p.skills.stealth = Math.min(100, (p.skills.stealth ?? 10) + 3);
					p.skills.backstabbing = Math.min(100, (p.skills.backstabbing ?? 10) + 3);
					audio.sfx('skillup');
					ui.log('Shadowmaster sharpens your stealth & backstabbing.', 'good');
					ui.rerender(render);
				}, p.gold < 55),
				gs.joined && btn('Buy Disguise Cloak (75g — hide from Watch)', () => {
					if (p.gold < 75) return;
					p.gold -= 75;
					S.worldSim.disguised = true;
					ui.log('You don a guild disguise! The watch will overlook your bounty.', 'good');
					save();
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < 75 || S.worldSim.disguised),
				gs.joined && btn('Buy Smuggler Pass (90g — bypass Quarantine)', () => {
					if (p.gold < 90) return;
					p.gold -= 90;
					S.worldSim.smugglerPass = true;
					ui.log('Acquired Smuggler Pass for quarantined towns.', 'good');
					save();
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < 90 || S.worldSim.smugglerPass),
				gs.joined && S.society.bounty > 0 && btn(`Bribe Watch to Clear Bounty (${Math.ceil(S.society.bounty * 0.5)}g)`, () => {
					const cost = Math.ceil(S.society.bounty * 0.5);
					if (p.gold < cost) return;
					p.gold -= cost;
					S.society.bounty = 0;
					ui.log('Your bounty has quietly vanished from the watch ledger.', 'good');
					save();
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < Math.ceil(S.society.bounty * 0.5)),
			),
			renderGuildBoard('thieves', () => ui.rerender(render)),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- temple ----------
export function templeScreen() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const gs = S.society.guilds.temple;
		const healCost = Math.max(1, Math.round((gs.joined ? 10 : 25) * (favourOf() >= 20 ? 0.5 : 1)));
		const cureCost = 80;
		const faith = localFaith();
		const house = faith?.name ?? 'Temple of the Dawn';
		const deity = faith?.deity ?? 'Dawn';
		b.append(
			h('h2', null, `${house} — ${guildRankName(S.society, 'temple')}`),
			observances(() => ui.rerender(render)),
			devotion(() => ui.rerender(render)),
			h('p', null, 'The priests mend wounds, cure plagues, and banish vampiric or lycanthropic curses.'),
			h(
				'div',
				{ class: 'pills' },
				btn(`Restore HP & MP (${healCost}g)`, () => {
					if (p.gold < healCost) return;
					p.gold -= healCost;
					p.hp = maxHp(p);
					p.mp = maxMp(p);
					audio.sfx('potion');
					ui.log('The Temple restores your body and spirit.', 'good');
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < healCost),
				p.affliction !== 'none' &&
					btn(`Cleanse ${p.affliction.toUpperCase()} (${cureCost}g)`, () => {
						if (p.gold < cureCost) return;
						p.gold -= cureCost;
						p.affliction = 'none';
						p.beastForm = false;
						audio.sfx('levelup');
						ui.log('The priests cleanse the affliction from your blood!', 'good');
						save();
						hooks.refresh();
						ui.rerender(render);
					}, p.gold < cureCost),
				btn(`Blessing of ${deity} (+6 AC, 120s — 35g)`, () => {
					if (p.gold < 35) return;
					p.gold -= 35;
					hooks.applyBuff({ kind: 'shield', power: 6, dur: 120 });
					audio.sfx('levelup');
					ui.log(`You receive the blessing of ${deity}.`, 'good');
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < 35),
				!gs.joined && btn('Join Temple (30g)', () => { if (p.gold < 30) return; p.gold -= 30; gs.joined = true; gs.rep += 5; ui.log(`Joined ${house}.`, 'good'); ui.rerender(render); }, p.gold < 30),
			),
			renderGuildBoard('temple', () => ui.rerender(render)),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

/** where you stand with the local god, and what can be asked or offered */
function devotion(refresh: () => void): HTMLElement {
	const faith = localFaith();
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	const box = h('div', null);
	if (!faith || !town) return box;
	const p = S.player;
	const n = favourOf(faith);
	const done = () => {
		save();
		hooks.refresh();
		refresh();
	};
	box.append(
		h('div', { class: n <= CURSE_AT ? 'bad' : n >= 20 ? 'good' : 'dim' }, `${faith.deity}: ${favourWord(n)} (${n})${n <= CURSE_AT ? ' — your blows land weakly among these people' : n >= MIRACLE_AT ? ' — death will not rob you' : ''}`),
		h('div', { class: 'dim' }, `Asked of you: ${observancesOf(faith).join(' ')}`),
		h('div', { class: 'dim' }, `Held to be sin: ${sinsOf(faith).join('; ')}.`),
	);
	const offering = n < 0 ? 40 : 20;
	const pills = h('div', { class: 'pills' },
		btn(`${n < 0 ? 'Do penance' : 'Make an offering'} (${offering}g)`, () => {
			if (p.gold < offering || hasAttended('offering')) return;
			p.gold -= offering;
			markAttended('offering');
			grace(n < 0 ? 12 : 5);
			audio.sfx('coin');
			done();
		}, p.gold < offering || hasAttended('offering')),
	);
	if (n >= MIRACLE_AT)
		pills.append(btn('Ask a miracle (once a day)', () => {
			markAttended('miracle');
			grace(-15);
			p.hp = maxHp(p);
			p.mp = maxMp(p);
			p.affliction = 'none';
			p.beastForm = false;
			hooks.applyBuff({ kind: 'shield', power: 12, dur: 600 });
			audio.sfx('grace');
			ui.log(`${faith.deity} answers. You are whole, clean and warded.`, 'gold');
			done();
		}, hasAttended('miracle')));
	if (!S.quests.some((q) => q.pilgrim))
		pills.append(btn('Set out on pilgrimage', () => {
			const q = pilgrimage(town, faith);
			if (!q) return;
			S.quests.push(q);
			ui.log(`Pilgrimage begun: ${q.title}`, 'gold');
			done();
		}));
	box.append(pills);
	const creed = cultIn(town);
	if (creed && cultOpen(town)) {
		const tale = cultTale(town)!;
		box.append(h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, tale.name), h('div', { class: 'd' }, tale.hook)), btn('Look into it', () => {
			if (!startCult(town)) return;
			ui.log(`A priest’s quiet request: ${tale.name}`, 'gold');
			done();
		})));
	}
	return box;
}

/** the day's service, holy day and scripture of the local faith */
function observances(refresh: () => void): HTMLElement {
	const faith = localFaith();
	const box = h('div', null);
	if (!faith) return box;
	const holy = holyDayToday();
	if (holy) box.append(h('div', { class: 'gold' }, `★ ${holy.name}: ${holy.rite}`));
	const pills = h('div', { class: 'pills' });
	const text = h('p', { style: 'font-style:italic' });
	const service = faith.liturgy;
	if (service) {
		const done = hasAttended(service.name);
		let step = 0;
		const attend = btn(done ? `${service.name} (attended)` : `Attend ${service.name}`, () => {
			if (step < service.steps.length) {
				text.textContent = service.steps[step++];
				attend.textContent = step < service.steps.length ? 'Stay with the service' : 'Receive the blessing';
				return;
			}
			markAttended(service.name);
			grace(holy ? 10 : 4);
			S.society.guilds.temple.rep += holy ? 5 : 2;
			hooks.applyBuff({ kind: 'shield', power: holy ? 8 : 3, dur: holy ? 300 : 120 });
			audio.sfx('grace');
			ui.log(`${faith.blessings?.[0] ?? 'Go in peace.'} (+temple standing)`, 'good');
			save();
			hooks.refresh();
			refresh();
		}, done);
		pills.append(attend);
	}
	const book = faith.scripture;
	if (book) {
		let verse = S.day;
		pills.append(btn(`Read “${book.title}”`, () => { text.textContent = book.excerpts[verse++ % book.excerpts.length]; }));
	}
	box.append(pills, text);
	return box;
}

// ---------- bank ----------
export function bankScreen() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const bk = S.society.bank;
		const ownsHere = S.society.houses.includes(S.settlementId);
		const curSet = S.world.settlements.find((s) => s.id === S.settlementId);

		b.append(
			h('h2', null, `Province Bank — ${curSet?.name ?? 'Gloamford'}`),
			h('div', { class: 'gold' }, `Purse: ${p.gold}g · Account: ${bk.balance}g (0.5%/day) · Loan: ${bk.loan}g${bk.loan ? ` (due Day ${bk.loanDueDay})` : ''}`),
			h('h3', null, 'Accounts & Loans'),
			h(
				'div',
				{ class: 'pills' },
				btn('Deposit 100g', () => { if (p.gold >= 100) { p.gold -= 100; bk.balance += 100; save(); hooks.refresh(); ui.rerender(render); } }, p.gold < 100),
				btn('Withdraw 100g', () => { const a = Math.min(100, bk.balance); if (a > 0) { bk.balance -= a; p.gold += a; save(); hooks.refresh(); ui.rerender(render); } }, bk.balance <= 0),
				btn('Take 300g Loan (14d)', () => { bk.loan += 330; bk.loanDueDay = S.day + 14; p.gold += 300; ui.log('Borrowed 300g (330g due in 14 days).', 'gold'); save(); hooks.refresh(); ui.rerender(render); }, bk.loan > 0),
				btn('Repay Loan', () => { const pay = Math.min(p.gold, bk.loan); if (pay > 0) { p.gold -= pay; bk.loan -= pay; ui.log(`Repaid ${pay}g toward your loan.`, 'good'); save(); hooks.refresh(); ui.rerender(render); } }, bk.loan <= 0 || p.gold <= 0),
			),
			h('h3', null, 'Property & Transport'),
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, `House Deed in ${curSet?.name ?? 'Town'}`), h('div', { class: 'd' }, 'Free rest & personal storage chest')), h('span', { class: 'p' }, ownsHere ? 'Owned' : `${HOUSE_COST}g`), btn('Buy', () => { if (p.gold < HOUSE_COST) return; p.gold -= HOUSE_COST; S.society.houses.push(S.settlementId); ui.log(`Purchased residence in ${curSet?.name}!`, 'gold'); save(); hooks.reloadTown(); ui.rerender(render); }, ownsHere || p.gold < HOUSE_COST)),
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, 'Riding Horse'), h('div', { class: 'd' }, '2.4× faster overworld & wilderness riding')), h('span', { class: 'p' }, S.society.hasHorse ? 'Owned' : `${HORSE_COST}g`), btn('Buy', () => { if (p.gold < HORSE_COST) return; p.gold -= HORSE_COST; S.society.hasHorse = true; save(); hooks.refresh(); ui.rerender(render); }, S.society.hasHorse || p.gold < HORSE_COST)),
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, 'Rowing Boat'), h('div', { class: 'd' }, 'Launch on any water with the , key')), h('span', { class: 'p' }, S.hasBoat ? 'Owned' : `${BOAT_COST}g`), btn('Buy', () => { if (p.gold < BOAT_COST) return; p.gold -= BOAT_COST; S.hasBoat = true; save(); hooks.refresh(); ui.rerender(render); }, !!S.hasBoat || p.gold < BOAT_COST)),
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, 'Covered Wagon'), h('div', { class: 'd' }, 'Mobile cargo stash in inventory')), h('span', { class: 'p' }, S.society.hasWagon ? 'Owned' : `${WAGON_COST}g`), btn('Buy', () => { if (p.gold < WAGON_COST) return; p.gold -= WAGON_COST; S.society.hasWagon = true; save(); hooks.refresh(); ui.rerender(render); }, S.society.hasWagon || p.gold < WAGON_COST)),
			h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, 'Coastal Sloop (Ship)'), h('div', { class: 'd' }, 'Fast sea travel between port cities')), h('span', { class: 'p' }, S.society.hasShip ? 'Owned' : `${SHIP_COST}g`), btn('Buy', () => { if (p.gold < SHIP_COST) return; p.gold -= SHIP_COST; S.society.hasShip = true; save(); hooks.refresh(); ui.rerender(render); }, S.society.hasShip || p.gold < SHIP_COST)),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- player house ----------
/** what a furnished home gives for a night's sleep */
function homeRest(): string {
	const p = S.player;
	const f = estate().furnishings;
	const out: string[] = [];
	if (f.includes('bed') && p.affliction !== 'none') {
		p.affliction = 'none';
		p.beastForm = false;
		out.push('The sickness is gone by morning.');
	}
	if (f.includes('hearth')) {
		hooks.applyBuff({ kind: 'shield', power: 5, dur: 240 });
		out.push('The hearth’s warmth stays with you.');
	}
	if (f.includes('shelves')) {
		gainXp(p, 20 + p.lvl * 2).forEach((m) => ui.log(m, 'gold'));
		out.push('You read late and learn something.');
	}
	return out.length ? ` ${out.join(' ')}` : '';
}

export function houseScreen() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const stash = (S.society.houseStash[S.settlementId] ??= []);
		const sList = h('div', null);
		if (!stash.length) sList.append(h('div', { class: 'dim' }, 'House chest is empty.'));
		for (const it of stash) {
			sList.append(h('div', { class: 'row' }, h('div', { class: 'n' }, it.name), btn('Take', () => { stash.splice(stash.indexOf(it), 1); p.inv.push(it); save(); ui.rerender(render); })));
		}
		const pList = h('div', null);
		for (const it of p.inv) {
			if (it.kind === 'relic') continue;
			pList.append(h('div', { class: 'row' }, h('div', { class: 'n' }, it.name), btn('Store', () => { p.inv.splice(p.inv.indexOf(it), 1); stash.push(it); save(); ui.rerender(render); })));
		}
		const homeBox = h('div', null);
		homeExtras(homeBox, () => ui.rerender(render));
		b.append(
			h('h2', null, 'Your Residence'),
			btn('Sleep Until Morning (Free)', () => {
				p.hp = maxHp(p);
				p.mp = maxMp(p);
				sleepUntilMorning();
				const gifts = homeRest();
				save();
				hooks.refresh();
				ui.log('You sleep soundly in your own bed.' + gifts, 'good');
				ui.close();
			}),
			h('div', { class: 'cols' }, h('div', null, h('h3', null, 'House Chest'), sList), h('div', null, h('h3', null, 'Your Pack'), pList)),
			homeBox,
			h('div', { class: 'foot' }, btn('Close', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- inn + cultural staples + cooking ----------
export function inn() {
	const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
	const cal = localCalendar(S.world, curSet, S.day);
	const cost = cal.feast ? 6 : 10;
	const staples = culturalStaples(S.world, curSet);
	let cups = 0;
	const render = (b: HTMLElement) => {
		const p = S.player;
		const foodList = h('div', null);
		if (cal.feast) {
			const fd = festivalDish(S.world, curSet, cal.feast.name);
			foodList.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', { class: 'gold' }, `★ ${fd.name}`), h('div', { class: 'd' }, 'Festival special dish')),
					h('span', { class: 'p' }, `${fd.value}g`),
					btn('Buy', () => { if (p.gold < fd.value) return; p.gold -= fd.value; p.inv.push({ ...fd, uid: nextUid() }); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < fd.value),
				),
			);
		}
		for (const it of staples) {
			foodList.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, it.name), h('div', { class: 'd' }, describeFoodTag(it.foodTag))),
					h('span', { class: 'p' }, `${it.value}g`),
					btn('Buy', () => { if (p.gold < it.value) return; p.gold -= it.value; p.inv.push({ ...it, uid: nextUid() }); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < it.value),
				),
			);
		}
		const culture = localCulture();
		for (const { item, note } of localDishes(culture)) {
			foodList.append(
				h(
					'div',
					{ class: 'row' },
					h('div', { class: 'n' }, h('div', null, item.name), h('div', { class: 'd' }, `${note} ${describeFoodTag(item.foodTag)}`)),
					h('span', { class: 'p' }, `${item.value}g`),
					btn('Buy', () => { if (p.gold < item.value) return; p.gold -= item.value; p.inv.push({ ...item, uid: nextUid() }); audio.sfx('coin'); hooks.refresh(); ui.rerender(render); }, p.gold < item.value),
				),
			);
		}
		const drinks = culture.life?.drinks ?? [];
		if (drinks.length) {
			foodList.append(
				h('div', { class: 'pills' }, ...drinks.map((name) => btn(`${name} (3g)`, () => {
					if (p.gold < 3) return;
					p.gold -= 3;
					p.hp = Math.min(maxHp(p), p.hp + 4);
					audio.sfx('potion');
					ui.log(`You drink ${name}.`, 'good');
					const guilt = cups >= 3 ? sin('drink') : null;
					if (guilt) ui.log(guilt, 'bad');
					const rebuke = ++cups > 3 ? breakTaboo('drink_to_excess') : null;
					if (rebuke) ui.log(rebuke, 'bad');
					hooks.refresh();
					ui.rerender(render);
				}, p.gold < 3))),
			);
		}
		b.append(
			h('h2', null, `The Tavern & Inn — ${curSet?.name ?? 'Town'}`),
			h('p', null, 'A warm bed, regional staples, and a crackling hearth for cooking.'),
			h('div', { class: 'gold' }, `You have ${p.gold} gold`),
			h('div', { class: 'pills' }, btn('Town notice board', () => noticeBoard()), btn('Workbench', () => craftingScreen()), btn('Trade goods market', () => marketScreen())),
			h('h3', null, 'Local Cultural Provisions'),
			foodList,
			h(
				'div',
				{ class: 'foot' },
				btn('Cook at Hearth (V)', () => cookingScreen()),
				btn(`Rest the night (${cost}g)`, () => {
					if (p.gold < cost) return ui.log('Not enough gold.', 'bad');
					p.gold -= cost;
					if (boost.has('art_2')) refillGadgets(S.stealth);
					p.hp = maxHp(p);
					p.mp = maxMp(p);
					for (const c of S.companions) c.hp = c.maxHp;
					sleepUntilMorning();
					save();
					hooks.refresh();
					ui.log('You and your companions wake rested. A new day dawns.', 'good');
					ui.close();
				}, p.gold < cost),
				btn('Leave', () => ui.close()),
			),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

/** pays out a finished contract */
export function settleQuest(q: Quest, onUpdate: () => void) {
	const p = S.player;
	p.gold += q.rewardGold;
	const lv = gainXp(p, q.rewardXp);
	S.quests.splice(S.quests.indexOf(q), 1);
	S.done.push(q.id);
	p.inv = p.inv.filter((i) => i.quest !== q.id);
	if (q.kind === 'gather' && q.target) {
		let rem = q.need;
		p.inv = p.inv.filter((i) => {
			if (rem > 0 && i.kind === 'reagent' && i.reagentId === q.target) {
				rem--;
				return false;
			}
			return true;
		});
	}
	if (q.guild) {
		const promo = addGuildRep(S.society, q.guild, q.rewardRep ?? 10);
		if (promo) ui.log(promo, 'gold');
	}
	const reg = S.world.settlements.find((s) => s.id === S.settlementId)?.region ?? 'Gloamshire';
	S.society.regionRep[reg] = (S.society.regionRep[reg] ?? 0) + (q.origin ? q.rewardRep ?? 4 : 4);
	if (!q.contraband) recordDeed(q.origin ?? S.settlementId, `saw through “${q.title}”`, q.kind === 'hunt' ? 5 : q.kind === 'case' ? 4 : 2);
	ui.log(`Contract fulfilled: +${q.rewardGold}g, +${q.rewardXp} xp.`, 'gold');
	const guilt = holyDayToday() && !q.pilgrim ? sin('holyWork') : null;
	if (guilt) ui.log(guilt, 'bad');
	pilgrimDone(q);
	const rebuke = holyDayToday() ? breakTaboo('work_on_holy_day') : null;
	if (rebuke) ui.log(rebuke, 'bad');
	const bond = rewardLoyalty(q.id);
	if (bond) ui.log(bond, 'gold');
	lv.forEach((m) => ui.log(m, 'good'));
	relicSecured(q);
	const next = nextBeat(q);
	if (next) ui.log(`The story goes on: ${next.title}`, 'gold');
	if (q.kind === 'main' && q.mainAct) {
		S.mainAct = Math.max(S.mainAct, q.mainAct);
		storyMoved();
		if (S.mainAct >= 5) {
			save();
			hooks.refresh();
			victoryScreen();
			return;
		}
	}
	save();
	hooks.refresh();
	onUpdate();
}

// ---------- guild board helper ----------
export function renderGuildBoard(guildId: GuildId, onUpdate: () => void): HTMLElement {
	const wrap = h('div', null);
	const p = S.player;
	const active = h('div', null);
	const turnIn = (q: Quest) => settleQuest(q, onUpdate);

	for (const q of S.quests) {
		if (q.kind === 'gather' && q.target) {
			const count = p.inv.filter((i) => i.kind === 'reagent' && i.reagentId === q.target).length;
			q.have = Math.min(q.need, count);
			q.done = q.have >= q.need;
		}
		if (q.kind === 'deliver' && q.settlement === S.settlementId) {
			q.have = 1;
			q.done = true;
		}
	}

	if (!S.quests.some((q) => !q.origin)) active.append(h('div', { class: 'dim' }, 'No open contracts.'));
	// jobs asked for by a town are collected at its notice board
	for (const q of S.quests.filter((q) => !q.origin))
		active.append(
			h(
				'div',
				{ class: 'row' },
				h('div', { class: 'n' }, h('div', { class: q.kind === 'main' ? 'gold' : '' }, q.title), h('div', { class: 'd' }, `${q.desc} · ${q.done ? 'complete' : q.have + '/' + q.need}`)),
				h('span', { class: 'p' }, `${q.rewardGold}g`),
				btn('Turn in', () => turnIn(q), !q.done),
			),
		);

	const avail = h('div', null);
	const mq = nextMainQuest();
	if (mq && guildId === 'fighters') {
		avail.append(
			h(
				'div',
				{ class: 'row' },
				h('div', { class: 'n' }, h('div', { class: 'gold' }, `[MAIN] ${mq.title}`), h('div', { class: 'd' }, mq.desc)),
				h('span', { class: 'p' }, `${mq.rewardGold}g`),
				btn('Accept', () => { S.quests.push(mq); save(); ui.log(`Main Quest accepted: ${mq.title}`, 'gold'); onUpdate(); }),
			),
		);
	}
	const open = board(S.day, guildId);
	if (!open.length && !mq) avail.append(h('div', { class: 'dim' }, 'The board is bare. Check back tomorrow.'));
	for (const q of open)
		avail.append(
			h(
				'div',
				{ class: 'row' },
				h('div', { class: 'n' }, h('div', null, q.title), h('div', { class: 'd' }, q.desc)),
				h('span', { class: 'p' }, `${q.rewardGold}g`),
				btn('Accept', () => { S.quests.push(q); save(); ui.log(`Contract accepted: ${q.title}`, 'info'); onUpdate(); }),
			),
		);

	wrap.append(h('h3', null, 'Your contracts'), active, h('h3', null, 'Posted today'), avail);
	return wrap;
}

export function guild() {
	const render = (b: HTMLElement) => {
		const p = S.player;
		const gs = S.society.guilds.fighters;
		b.append(
			h('h2', null, `${localGuild('guild')} — ${guildRankName(S.society, 'fighters')}`),
			!gs.joined
				? btn(`Join ${localGuild('guild')} (40g)`, () => { if (p.gold < 40) return; p.gold -= 40; gs.joined = true; gs.rep += 5; save(); hooks.refresh(); ui.log(`Joined ${localGuild('guild')}!`, 'good'); ui.rerender(render); }, p.gold < 40)
				: btn('Train Weapons & Climbing (+3 — 60g)', () => {
						if (p.gold < 60) return;
						p.gold -= 60;
						p.skills.longBlade = Math.min(100, (p.skills.longBlade ?? 10) + 3);
						p.skills.climbing = Math.min(100, (p.skills.climbing ?? 10) + 3);
						audio.sfx('skillup');
						ui.log('Guildmaster drills your bladework and climbing.', 'good');
						hooks.refresh();
						ui.rerender(render);
					}, p.gold < 60),
			renderGuildBoard('fighters', () => ui.rerender(render)),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

// ---------- guard arrest / Daggerfall court trial ----------
export function arrestDialog() {
	ui.panel(
		(b) => {
			const p = S.player;
			const fine = S.society.bounty;
			const people = localCulture();
			const sentence = sentenceFor(S.lastCrime ?? 'theft', fine, people);
			const pleaChance = Math.min(0.85, 0.2 + ((p.skills?.etiquette ?? 10) + (p.skills?.streetwise ?? 10)) * 0.006);
			b.append(
				h('h2', { class: 'bad' }, 'Halt! City Watch & Magistrate Court'),
				h('p', null, `You stand accused of crimes against the province. Bounty: ${fine} gold.`),
				people.law ? h('p', { class: 'dim' }, fill(`By the law of the ${people.name}, before ${people.law.judge ?? 'the court'}: ${S.lastCrime ?? 'theft'}. ${sentence.note}`, settingOf())) : '',
				h(
					'div',
					{ class: 'menu' },
					btn(`Stand Trial (Argue Not Guilty — ${Math.round(pleaChance * 100)}% chance)`, () => {
						useSkill(p, 'etiquette', 3);
						if (Math.random() < pleaChance) {
							S.society.bounty = 0;
							save();
							hooks.refresh();
							ui.log('The Magistrate acquits you! You walk free of all charges.', 'good');
							ui.close();
						} else {
							const days = Math.max(2, Math.min(16, Math.ceil(fine / 35)));
							advanceClock(days * 1440);
							S.society.bounty = 0;
							p.hp = maxHp(p);
							p.mp = maxMp(p);
							save();
							hooks.refresh();
							ui.log(`Found guilty! You serve ${days} days in the dungeon gaol.`, 'bad');
							ui.close();
						}
					}),
					btn(`Pay Fine (${fine}g)`, () => {
						p.gold -= fine;
						S.society.bounty = 0;
						save();
						hooks.refresh();
						ui.log('You pay your fine and walk free.', 'info');
						ui.close();
					}, p.gold < fine),
					btn(sentence.label, () => {
						if (p.gold < sentence.gold) return;
						p.gold -= sentence.gold;
						if (sentence.days && sentence.kind !== 'exile') advanceClock(sentence.days * 1440);
						S.society.bounty = 0;
						if (sentence.kind === 'lash') p.hp = Math.max(1, Math.round(maxHp(p) * 0.3));
						else if (sentence.kind === 'gaol') {
							p.hp = maxHp(p);
							p.mp = maxMp(p);
						} else if (sentence.kind === 'scorn') recordDeed(S.settlementId, 'stood shamed before the court', -4);
						else if (sentence.kind === 'exile') banish(S.settlementId, sentence.days);
						save();
						hooks.refresh();
						ui.log(sentence.kind === 'exile' ? `You are put out of the town for ${sentence.days} days. Do not return.` : sentence.kind === 'lash' ? 'The sentence is carried out. You walk away bleeding but free.' : 'Your debt to the court is settled.', 'bad');
						ui.close();
						if (sentence.kind === 'exile') hooks.expel();
					}, p.gold < sentence.gold),
					btn('Resist Arrest!', () => { ui.close(); hooks.resistArrest(); }),
				),
			);
		},
		{ narrow: true, closable: false },
	);
}

// ---------- dialogue (Wanderer Talk Hub) ----------
export function dialogue(npc: Npc) {
	openTalkHub(npc, {
		shop,
		inn,
		guild,
		magesGuild,
		thievesGuild,
		nightMarket,
		templeScreen,
		bankScreen,
		arrestDialog,
		where: hooks.where,
		applyBuff: hooks.applyBuff,
		pickpocket: hooks.pickpocket,
		syncCompanions: hooks.syncCompanions,
		refresh: hooks.refresh,
		resume: hooks.resume,
	});
}
