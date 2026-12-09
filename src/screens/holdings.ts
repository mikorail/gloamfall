// Screens for what you own and owe: the town hall's ledger, your home's trophies and furniture,
// the forge for legendary pieces, and the night market.
import { audio } from '../audio';
import { ASK, HEAT, HEAT_FINE, fencePrice, fenceable, isNight, stock } from '../blackmarket';
import { GUARD, WORKER, WORKER_BOOST, BUSINESS, FURNISH, MAX_HOLDINGS, MAX_LEVEL, TITLES, TAX_EVERY, canRise, estate, forgeLegend, isRemains, nextTitle, taxOwed, taxPeriods, titleCost, titleName, townMood, upgradeCost, perDay, type BusinessKind } from '../estate';
import { broadsheet } from '../gazette';
import { S, save } from '../state';
import { reliefCost } from '../hardship';
import { BACK_COST, CONTESTS, PRIZE, RANKS, candidates, contest, electionAhead, rankIn, rankIndex, reign, standChance, termEnds, winner, type Contest } from '../folklife';
import { effAttr } from '../player';
import { gainXp } from '../player';
import { localCalendar } from '../culture';
import { h, ui } from '../ui';
import { realmName, realmOfTown, siegeOf, giveAid, recordDeed, troubleOf } from '../worldlife';
import { btn, curRegionRep, hooks } from './shared';

const row = (title: string, detail: string, ...right: (HTMLElement | string)[]) =>
	h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, title), h('div', { class: 'd' }, detail)), ...right);

const TROUBLE_TEXT: Record<string, string> = { hunger: 'The granaries are bare. Grain bought now ends the hunger.', sickness: 'Physicians and quarantine, paid for, would end the sickness.', ruin: 'The walls were lately thrown down. Masons would cost money.' };

/** the town hall's parts: news, help, your businesses, your rank */
export function townHall(b: HTMLElement, again: () => void): void {
	const town = S.world.settlements.find((s) => s.id === S.settlementId);
	if (!town) return;
	const p = S.player;
	const e = estate();
	const day = S.day;
	const done = () => {
		save();
		hooks.refresh();
		again();
	};

	const news = broadsheet(town);
	b.append(h('h3', null, 'The broadsheet'), ...(news.length ? news.map((l) => h('div', { class: 'dim' }, `• ${l}`)) : [h('div', { class: 'dim' }, 'Nothing is printed today.')]));

	const trouble = troubleOf(town);
	if (trouble) {
		const cost = reliefCost(town.pop);
		b.append(row('Relief for the town', TROUBLE_TEXT[trouble], h('span', { class: 'p' }, `${cost}g`), btn('Give', () => {
			if (!giveAid(town, cost)) return;
			audio.sfx('coin');
			ui.log(`${town.name} will not forget it.`, 'good');
			done();
		}, p.gold < cost)));
	}

	b.append(h('h3', null, 'Your holdings'));
	const here = e.holdings.filter((x) => x.town === town.id);
	for (const biz of here) {
		const info = BUSINESS[biz.kind];
		b.append(row(`${info.name} (level ${biz.level})`, `Earns about ${perDay(biz, townMood(town.id))}g a day here.`, biz.level < MAX_LEVEL ? btn(`Improve ${upgradeCost(biz)}g`, () => {
			if (p.gold < upgradeCost(biz)) return;
			p.gold -= upgradeCost(biz);
			biz.level++;
			done();
		}, p.gold < upgradeCost(biz)) : h('span', { class: 'p' }, 'finest')));
	}
	if (e.holdings.length < MAX_HOLDINGS) {
		for (const kind of Object.keys(BUSINESS) as BusinessKind[]) {
			if (here.some((x) => x.kind === kind)) continue;
			const info = BUSINESS[kind];
			b.append(row(`Open ${/^[aeiou]/i.test(info.name) ? 'an' : 'a'} ${info.name.toLowerCase()}`, info.blurb, h('span', { class: 'p' }, `${info.cost}g`), btn('Open', () => {
				if (p.gold < info.cost) return;
				p.gold -= info.cost;
				e.holdings.push({ kind, town: town.id, level: 1 });
				e.lastTick ||= day;
				recordDeed(town.id, `opened a ${info.name.toLowerCase()} in ${town.name}`, 1);
				done();
			}, p.gold < info.cost)));
		}
	}
	b.append(row('Takings waiting', 'Earnings of every holding, rent and fees, kept for up to a month.', h('span', { class: 'p' }, `${Math.floor(e.purse)}g`), btn('Collect', () => {
		p.gold += Math.floor(e.purse);
		e.purse = 0;
		audio.sfx('coin');
		done();
	}, e.purse < 1)));

	b.append(h('h3', null, 'Staff'));
	b.append(
		row(`Guards (${e.guards}/${GUARD.max})`, `${GUARD.wage}g a day each; trade holds up better in a siege.`, h('span', { class: 'p' }, `${GUARD.hire}g`), btn('Hire', () => {
			if (p.gold < GUARD.hire) return;
			p.gold -= GUARD.hire;
			e.guards++;
			done();
		}, e.guards >= GUARD.max || p.gold < GUARD.hire)),
		row(`Workers (${e.workers}/${WORKER.max})`, `${WORKER.wage}g a day each; two to a holding raise takings ${Math.round(WORKER_BOOST * 100)}% apiece.`, h('span', { class: 'p' }, `${WORKER.hire}g`), btn('Hire', () => {
			if (p.gold < WORKER.hire) return;
			p.gold -= WORKER.hire;
			e.workers++;
			done();
		}, e.workers >= WORKER.max || p.gold < WORKER.hire)),
		(e.guards || e.workers) ? btn('Dismiss all', () => {
			e.guards = 0;
			e.workers = 0;
			done();
		}) : h('span', null),
	);

	politics(b, town, done);
	feast(b, town, done);

	const title = titleName(e);
	b.append(h('h3', null, title ? `Your rank: ${title}` : 'Rank and land'));
	const next = nextTitle(e);
	if (title) {
		const t = TITLES[e.title - 1];
		const owed = taxOwed(e, day);
		b.append(row(`Rent ${t.rent}g a day, tax ${t.tax}g every ${TAX_EVERY} days`, taxPeriods(e, day) ? `${taxPeriods(e, day)} period${taxPeriods(e, day) > 1 ? 's' : ''} unpaid. Three lose the title.` : 'Paid up.', btn(`Pay ${owed}g`, () => {
			if (p.gold < owed) return;
			p.gold -= owed;
			e.taxPaid += taxPeriods(e, day) * TAX_EVERY;
			done();
		}, !owed || p.gold < owed)));
	}
	if (next) {
		const why = canRise(e, curRegionRep(), p.gold);
		b.append(row(`Petition to be ${next.name}`, why ?? `Land worth ${next.rent}g a day, taxed ${next.tax}g every ${TAX_EVERY} days.`, h('span', { class: 'p' }, `${titleCost(e)}g`), btn('Petition', () => {
			if (canRise(e, curRegionRep(), p.gold)) return;
			p.gold -= titleCost(e);
			e.title++;
			e.taxPaid = day;
			recordDeed(town.id, `was made ${next.name}`, 3);
			ui.log(`You are made ${next.name}.`, 'gold');
			audio.sfx('levelup');
			done();
		}, !!why)));
	}
}

const WAY_TEXT = { reign: 'reigns', election: 'was elected', coup: 'took the throne by force', succession: 'inherited the throne' };

/** who rules, the next vote, and service in the realm's army */
function politics(b: HTMLElement, town: import('../types').Settlement, done: () => void): void {
	const realm = realmOfTown(town);
	if (realm === undefined) return;
	const p = S.player;
	const e = estate();
	const seed = S.world.seed;
	const st = S.world.states.find((x) => x.id === realm);
	const r = reign(seed, realm, S.day, e.backed, st?.ruler);
	b.append(h('h3', null, `The realm of ${realmName(realm)}`), h('div', { class: 'dim' }, `${r.ruler} ${WAY_TEXT[r.way]}. The next term begins in ${termEnds(S.day)} days.`));
	if (electionAhead(seed, realm, S.day)) {
		const term = Math.floor((S.day - 1) / (4 * 360)) + 1;
		const key = `${realm}:${term}`;
		const [a, c] = candidates(seed, realm, term);
		const backed = e.backed[key];
		b.append(h('div', { class: 'dim' }, `A vote is coming: ${a} or ${c}.${backed !== undefined ? ` You have backed ${backed ? c : a}.` : ''}`));
		if (backed === undefined) {
			([a, c] as const).forEach((name, side) => b.append(row(`Back ${name}`, 'Gold to the right hands may tip the vote.', h('span', { class: 'p' }, `${BACK_COST}g`), btn('Back', () => {
				if (p.gold < BACK_COST) return;
				p.gold -= BACK_COST;
				e.backed[key] = side as 0 | 1;
				done();
			}, p.gold < BACK_COST))));
		}
	}
	const owed = Object.entries(e.backed).find(([k]) => {
		const [rl, tm] = k.split(':').map(Number);
		return rl === realm && Math.floor((S.day - 1) / (4 * 360)) >= tm && !(e.settled ??= {})[k] && reign(seed, rl, S.day, e.backed, st?.ruler).term >= tm;
	});
	if (owed) {
		const [rl, tm] = owed[0].split(':').map(Number);
		(e.settled ??= {})[owed[0]] = true;
		if (winner(seed, rl, tm, e.backed[owed[0]]) === e.backed[owed[0]]) {
			e.favours = Math.min(3, e.favours + 1);
			ui.log('The one you backed won, and has not forgotten. Titles cost less.', 'gold');
		} else ui.log('The one you backed lost. The gold is gone.', 'bad');
	}

	const sv = e.service;
	b.append(h('h3', null, sv ? `In the army of ${realmName(sv.realm)}` : 'The army'));
	if (!sv) {
		b.append(row('Enlist', `Pay from ${RANKS[0].pay}g a day, rising with service.`, btn('Enlist', () => {
			e.service = { realm, since: S.day, lastStand: 0 };
			ui.log(`You take the oath to ${realmName(realm)}.`, 'gold');
			done();
		})));
		return;
	}
	const rk = rankIn(sv.since, S.day);
	b.append(h('div', { class: 'dim' }, `${rk.name}, ${S.day - sv.since} days served, ${rk.pay}g a day.`));
	const siege = siegeOf(town.id);
	if (siege && realm === sv.realm) {
		b.append(row('Man the walls', `${town.name} is under siege. A stand may break it, or cost you.`, btn('Fight', () => {
			if (sv.lastStand === S.day) return;
			sv.lastStand = S.day;
			if (Math.random() < standChance(rankIndex(sv.since, S.day), effAttr(p, 'str'))) {
				siege.progress = Math.max(0, siege.progress - 30);
				p.gold += 100;
				gainXp(p, 40 + p.lvl * 3).forEach((m) => ui.log(m, 'gold'));
				recordDeed(town.id, `held the walls of ${town.name}`, 3);
				ui.log('You hold your stretch of wall. The enemy falls back a little.', 'good');
			} else {
				siege.progress = Math.min(100, siege.progress + 10);
				p.hp = Math.max(1, p.hp - Math.round(p.hp * 0.4));
				ui.log('The wall is breached under you, and you are hurt.', 'bad');
			}
			done();
		}, sv.lastStand === S.day)));
	}
	if (realm !== sv.realm) b.append(h('div', { class: 'dim' }, 'You serve another realm; here you are only a visitor in uniform.'));
	b.append(btn('Take your discharge', () => {
		e.service = undefined;
		done();
	}));
}

/** a feast's contests, once each per feast */
function feast(b: HTMLElement, town: import('../types').Settlement, done: () => void): void {
	const cal = localCalendar(S.world, town, S.day);
	if (!cal.feast) return;
	const p = S.player;
	const e = estate();
	const key = `${town.id}:${cal.feast.name}:${cal.year}`;
	const entered = (e.contests[key] ??= []);
	b.append(h('h3', null, `${cal.feast.name}: contests`), h('div', { class: 'dim' }, 'Banners are up and the square is crowded.'));
	for (const [id, c] of Object.entries(CONTESTS) as [Contest, (typeof CONTESTS)[Contest]][]) {
		b.append(row(c.name, `Entry ${c.fee}g; the winner takes ${PRIZE}g and the crowd's good word.`, btn(entered.includes(id) ? 'Entered' : 'Enter', () => {
			if (p.gold < c.fee) return;
			p.gold -= c.fee;
			entered.push(id);
			const skill = id === 'archery' ? (p.skills.archery ?? 0) / 10 : id === 'wrestling' ? (p.skills.handToHand ?? 0) / 10 : 0;
			const res = contest(id, effAttr(p, c.attr), skill, Math.random(), town.id, S.day);
			if (res.won) {
				p.gold += PRIZE;
				recordDeed(town.id, `won the ${c.name.toLowerCase()} at ${cal.feast!.name}`, 2);
				ui.log(`You win the ${c.name.toLowerCase()}! (${res.mine} to ${res.best})`, 'gold');
			} else ui.log(`You lose the ${c.name.toLowerCase()}. (${res.mine} to ${res.best})`, 'info');
			done();
		}, entered.includes(id) || p.gold < c.fee)));
	}
}

/** your home: the trophy wall, furniture, and the forge for legendary pieces */
export function homeExtras(b: HTMLElement, again: () => void): void {
	const p = S.player;
	const e = estate();
	const done = () => {
		save();
		hooks.refresh();
		again();
	};
	b.append(h('h3', null, 'Trophy wall'));
	b.append(...(e.trophies.length ? e.trophies.map((t) => h('div', { class: 'dim' }, `• ${t.name}, taken on day ${t.day}`)) : [h('div', { class: 'dim' }, 'Bare. Great beasts, once slain, hang here.')]));
	b.append(h('h3', null, 'Furnishing'));
	for (const [id, f] of Object.entries(FURNISH)) {
		const has = e.furnishings.includes(id);
		b.append(row(f.name, f.desc, h('span', { class: 'p' }, has ? 'placed' : `${f.cost}g`), btn('Buy', () => {
			if (p.gold < f.cost) return;
			p.gold -= f.cost;
			e.furnishings.push(id);
			audio.sfx('coin');
			done();
		}, has || p.gold < f.cost)));
	}
	const rem = p.inv.filter(isRemains);
	b.append(h('h3', null, 'Legend forge'));
	if (!rem.length) b.append(h('div', { class: 'dim' }, 'A great beast’s remains, and a good blade or plate to remake, are needed.'));
	for (const r of rem) {
		for (const base of p.inv.filter((it) => (it.kind === 'weapon' || it.kind === 'armor' || it.kind === 'shield') && !it.legend)) {
			b.append(row(`${r.lore?.replace(/^The /, '')} → ${base.name}`, 'Consumes the remains and the piece, and leaves something worse to meet.', btn('Forge', () => {
				const made = forgeLegend(base, r);
				if (!made) return;
				p.inv.splice(p.inv.indexOf(r), 1);
				p.inv.splice(p.inv.indexOf(base), 1);
				p.inv.push(made);
				audio.sfx('levelup');
				ui.log(`You forge ${made.name}.`, 'gold');
				done();
			})));
		}
	}
}

/** after dark, a fence's goods at two thirds off, and a buyer who asks no questions */
export function nightMarket(): void {
	const render = (b: HTMLElement) => {
		const town = S.world.settlements.find((s) => s.id === S.settlementId);
		if (!town) return;
		const p = S.player;
		const open = isNight(S.clock / 60);
		const goods = stock(town.id, S.day, p.lvl);
		const taken = (S.nightSold ??= {});
		const bought = (taken[`${town.id}:${S.day}`] ??= []);
		const again = () => {
			save();
			hooks.refresh();
			ui.rerender(render);
		};
		b.append(h('h2', null, `Night market — ${town.name}`), h('div', { class: 'gold' }, `${p.gold}g`));
		if (!open) {
			b.append(h('div', { class: 'dim' }, 'The stalls are shuttered. Come back after dusk.'), h('div', { class: 'foot' }, btn('Leave', () => ui.close())));
			return;
		}
		b.append(h('h3', null, `For sale (${Math.round(ASK * 100)}% of fair price)`));
		goods.forEach((g, i) => {
			if (bought.includes(i)) return;
			b.append(row(g.item.name, 'No questions asked, and none answered.', h('span', { class: 'p' }, `${g.price}g`), btn('Buy', () => {
				if (p.gold < g.price) return;
				p.gold -= g.price;
				p.inv.push({ ...g.item });
				bought.push(i);
				audio.sfx('coin');
				if (Math.random() < HEAT) {
					S.society.bounty += HEAT_FINE;
					ui.log(`A watchman saw you pay for stolen goods. (+${HEAT_FINE} bounty)`, 'bad');
				}
				again();
			}, p.gold < g.price)));
		});
		b.append(h('h3', null, 'The fence buys'));
		const sellable = p.inv.filter(fenceable).slice(0, 12);
		if (!sellable.length) b.append(h('div', { class: 'dim' }, 'You carry nothing the fence wants.'));
		for (const it of sellable) {
			const price = fencePrice(it);
			b.append(row(it.name, 'Paid in coin, at once.', h('span', { class: 'p' }, `${price}g`), btn('Sell', () => {
				p.inv.splice(p.inv.indexOf(it), 1);
				p.gold += price;
				audio.sfx('coin');
				again();
			})));
		}
		b.append(h('div', { class: 'foot' }, btn('Leave', () => ui.close())));
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
