import { stepTaken } from '../tutorial';
import { townHall } from './holdings';
import { dailyDungeon, dailyPrize, today } from '../lairs';
// The town notice board: new work, work to be paid, and the place to name a culprit.
import { PASS_DAYS, hasPass, passPrice } from '../lawcraft';
import { realmOfTown, recordDeed } from '../worldlife';
import { audio } from '../audio';
import { acceptJob, accuse, CLUES, notices } from '../jobs';
import { choose, isLastBeat, realmOpen, realmTale, startRealm, startTale, taleById, taleOf, taleOpen } from '../stories';
import { S, save } from '../state';
import { sin } from '../faith';
import type { Quest, Suspect } from '../types';
import { h, ui } from '../ui';
import { settleQuest } from './services';
import { btn, curRegionRep, hooks } from './shared';

const row = (title: string, detail: string, ...right: (HTMLElement | string)[]) =>
	h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, title), h('div', { class: 'd' }, detail)), ...right);

export function noticeBoard() {
	stepTaken('board');
	const render = (b: HTMLElement) => {
		const town = S.world.settlements.find((s) => s.id === S.settlementId);
		if (!town) return;
		const again = () => ui.rerender(render);
		const mine = S.quests.filter((q) => q.origin === town.id);

		const name = (q: Quest, s: Suspect) => {
			if (accuse(q, s)) {
				audio.sfx('levelup');
				ui.log(`${s.name} is taken by the watch. You named rightly.`, 'good');
			} else {
				S.society.regionRep[town.region] = curRegionRep() - 15;
				recordDeed(town.id, `had an innocent seized for ${q.crime}`, -5);
				const guilt = sin('falseWitness');
				if (guilt) ui.log(guilt, 'bad');
				audio.sfx('miss');
				ui.log(`${s.name} was innocent. The town will remember it. (-15 standing)`, 'bad');
			}
			save();
			hooks.refresh();
			again();
		};

		const realm = S.world.states.find((s) => s.id === realmOfTown(town));
		const held = mine.map((q) => {
			// a story's last job is not simply paid: it is decided
			const ending = q.done && isLastBeat(q) ? taleById(q.tale!.id) : undefined;
			const box = h('div', null, row(q.title, `${q.desc} · ${q.done ? 'complete' : `${q.have}/${q.need}`}`, h('span', { class: 'p' }, `${q.rewardGold}g`), ending ? '' : btn('Collect', () => settleQuest(q, again), !q.done)));
			if (ending) {
				box.append(h('div', { class: 'gold' }, ending.ask));
				for (const c of ending.choices) {
					box.append(row(c.label, c.detail, btn('Choose', () => {
						choose(q, c);
						ui.log(c.after, c.way === 'right' ? 'good' : 'bad');
						settleQuest(q, again);
					})));
				}
			}
			if (q.kind === 'case' && !q.done) {
				for (const clue of q.clues ?? []) box.append(h('div', { class: 'dim' }, `• ${clue}`));
				for (const s of q.suspects ?? []) {
					box.append(row(s.name, q.murder ? `Says they were at ${s.alibi} that night.` : `Wears ${s.mark}; spends the day at ${s.haunt}.`, btn('Accuse', () => name(q, s), q.have < CLUES)));
				}
			}
			return box;
		});

		const tale = taleOpen(town) ? taleOf(town) : null;
		const story = tale
			? row(tale.name, `${tale.hook} Three jobs, then a choice.`, btn('Take', () => {
					const q = startTale(town);
					if (!q) return;
					save();
					ui.log(`Story begun: ${tale.name}`, 'gold');
					again();
				}))
			: '';

		const crown = realm && realmOpen(realm.id) ? realmTale(realm.id) : undefined;
		const service = crown
			? row(crown.name, `${crown.hook} Three errands, then a choice.`, btn('Take', () => {
					if (!startRealm(town, realm!.id)) return;
					save();
					ui.log(`Taken into service: ${crown.name}`, 'gold');
					again();
				}))
			: '';

		const posted = notices(town, S.day).map((q) =>
			row(q.title, q.desc, h('span', { class: 'p' }, `${q.rewardGold}g`), btn('Take', () => {
				acceptJob(q);
				save();
				hooks.syncCompanions();
				ui.log(`Job taken: ${q.title}`, 'info');
				again();
			})),
		);

		const pass = realm
			? row(`Travel pass for ${realm.name}`, hasPass(realm.id) ? `Held until day ${S.passes![realm.id]}.` : `Spares you border tolls for ${PASS_DAYS} days.`, h('span', { class: 'p' }, `${passPrice}g`), btn('Buy', () => {
					if (S.player.gold < passPrice) return;
					S.player.gold -= passPrice;
					(S.passes ??= {})[realm.id] = S.day + PASS_DAYS;
					save();
					hooks.refresh();
					again();
				}, hasPass(realm.id) || S.player.gold < passPrice))
			: '';

		const townHallBox = h('div', null);
		townHall(townHallBox, again);
		const trial = dailyDungeon(today(), S.player.lvl);
		const beaten = !!S.dungeons[trial.id]?.cleared;
		const challenge = row(trial.name, `${trial.blurb} Two floors of ${trial.theme}; ${dailyPrize(S.player.lvl)}g for its master.`, btn(beaten ? 'Won' : 'Enter', () => {
			// yesterday's trial is gone
			S.world.dungeons = S.world.dungeons.filter((d) => !d.id.startsWith('daily_') || d.id === trial.id);
			ui.close();
			hooks.delve(trial);
		}, beaten));

		b.append(
			h('h2', null, `Notice Board — ${town.name}`),
			pass,
			townHallBox,
			h('h3', null, 'The day’s trial'),
			challenge,
			h('h3', null, 'Your jobs from here'),
			...(held.length ? held : [h('div', { class: 'dim' }, 'You hold no work from this town.')]),
			story ? h('h3', null, 'Troubling the town') : '',
			story,
			service ? h('h3', null, 'The crown’s business') : '',
			service,
			h('h3', null, 'Pinned today'),
			...(posted.length ? posted : [h('div', { class: 'dim' }, 'Nothing new until tomorrow.')]),
			h('div', { class: 'foot' }, btn('Leave', () => ui.close())),
		);
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}
