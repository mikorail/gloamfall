import { STEPS, nextStep, stepsDone } from '../tutorial';
import { goalOfQuest, pinKey, placeOf, togglePin } from '../guide';
import { heardScreen } from './records';
import { MASTERY, edgeKey, rank, unchosen } from '../perks';
import { estate } from '../estate';
import { cultureOf, localCalendar } from '../culture';
import { nextMainQuest } from '../quests';
import { GUILD_INFO, guildRankName } from '../society';
import { S, save } from '../state';
import type { GuildId, Quest, SkillId } from '../types';
import { h, ui } from '../ui';
import { hooks, btn } from './shared';
import { victoryScreen } from './title';
import { rivalName, saga, storyMoved, villain, villainStage } from '../saga';

const FILTERS: Record<string, (q: Quest) => boolean> = {
	All: () => true,
	Ready: (q) => q.done,
	'This town': (q) => q.origin === S.settlementId || q.settlement === S.settlementId || q.stops?.[0] === S.settlementId,
	Stories: (q) => q.kind === 'main' || q.kind === 'chain' || !!q.tale,
	Followed: (q) => S.tracked === q.id,
};
let filter = 'All';

// ---------- journal + culture + cookbook ----------
export function journal() {
	ui.panel(
		(b) => {
			const curSet = S.world.settlements.find((s) => s.id === S.settlementId);
			const cal = localCalendar(S.world, curSet, S.day);
			const cu = cultureOf(S.world, curSet);
			b.append(
				h('h2', null, `Journal — ${cal.text} (${cu.name} Calendar)`),
				cal.feast ? h('div', { class: 'gold', style: 'margin-bottom:8px' }, `★ Feast Day: ${cal.feast.name} — ${cal.feast.text}`) : '',
				h('div', { class: 'dim', style: 'margin-bottom:8px' }, `Local Culture: ${cu.name} (${cu.species}) · Food: ${cu.food.join(', ')} · Dress: ${cu.dress} · Values: ${cu.values}`),
			);
			const mq = nextMainQuest();
			if (mq) {
				b.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', { class: 'gold' }, `Main Quest Available: ${mq.title}`), h('div', { class: 'd' }, mq.desc)),
						btn('Accept', () => {
							S.quests.push(mq);
							storyMoved();
							save();
							ui.log(`Main Quest begun: ${mq.title}`, 'gold');
							journal();
						}),
					),
				);
			} else if (S.mainAct >= 5) {
				b.append(h('div', { class: 'good', style: 'margin-bottom:8px' }, `${villain().replace(/^the /, 'The ')} is vanquished. The Seal stands whole.`));
			}

			if (villainStage()) b.append(h('div', { class: 'bad' }, `${villain().replace(/^the /, 'The ')} has grown stronger while you were elsewhere (${villainStage()} of 4). Move the main story on.`));
			if (saga().myWins || saga().rivalWins) b.append(h('div', { class: 'dim' }, `Your rival ${rivalName()}: you ${saga().myWins}, them ${saga().rivalWins}.`));

			if (S.tutorial && stepsDone() < STEPS.length) {
				b.append(
					h('h3', null, `First steps (${stepsDone()}/${STEPS.length})`),
					...STEPS.map((st) => h('div', { class: S.tutorial!.includes(st.id) ? 'good' : st === nextStep() ? 'gold' : 'dim' }, `${S.tutorial!.includes(st.id) ? '✓' : '·'} ${st.title} (${st.pay}g)${st === nextStep() ? ` — ${st.hint}` : ''}`)),
				);
			}
			const titles = (Object.keys(MASTERY) as (keyof typeof MASTERY)[]).flatMap((id) => {
				const m = MASTERY[id]!;
				return m.names.slice(0, rank(id)).map((name) => `${name} (${m.each})`);
			});
			b.append(h('h3', null, `Masteries (${titles.length})`), h('div', { class: 'dim' }, titles.length ? titles.join(' · ') : 'A skill grants its first mastery at 25.'));
			const picks = (Object.keys(MASTERY) as SkillId[]).flatMap((id) => unchosen(id).map((r) => ({ id, r })));
			if (picks.length) {
				b.append(h('h3', null, 'Choose an edge'));
				for (const { id, r } of picks) {
					b.append(h('div', { class: 'row' }, h('div', { class: 'n' }, `${MASTERY[id]!.names[r - 1]}`),
						btn('Keen (+4% to its gift)', () => { estate().edges[edgeKey(id, r)] = 'keen'; save(); journal(); }),
						btn('Steady (−1% damage taken)', () => { estate().edges[edgeKey(id, r)] = 'steady'; save(); journal(); })));
				}
			}
			const pins = (S.pins ?? []).flatMap((p) => (placeOf(p) ? [{ p, at: placeOf(p)! }] : []));
			if (pins.length) {
				b.append(
					h('h3', null, 'Pinned places'),
					...pins.map(({ p, at }) =>
						h('div', { class: 'row' }, h('div', { class: 'n' }, at.name),
							btn(S.tracked === pinKey(p) ? 'Following' : 'Follow', () => { S.tracked = pinKey(p); save(); hooks.refresh(); journal(); }, false, S.tracked === pinKey(p) ? 'sel' : ''),
							btn('Remove', () => { togglePin(p); save(); hooks.refresh(); journal(); }),
						),
					),
				);
			}
			b.append(h('div', { class: 'pills' }, btn('Talk journal', () => heardScreen()), btn('Your chronicle', () => victoryScreen())));
			b.append(h('h3', null, 'Active Quests'));
			if (!S.quests.length) b.append(h('div', { class: 'dim' }, 'No active contracts. Visit any Guild Hall or Temple.'));
			else b.append(h('div', { class: 'pills' }, ...Object.entries(FILTERS).map(([name, keep]) => btn(`${name} (${S.quests.filter(keep).length})`, () => { filter = name; journal(); }, false, filter === name ? 'sel' : ''))));
			const shown = S.quests.filter(FILTERS[filter]);
			if (S.quests.length && !shown.length) b.append(h('div', { class: 'dim' }, 'Nothing under that heading.'));
			// what can be turned in comes first
			for (const q of [...shown].sort((a, c) => Number(c.done) - Number(a.done)))
				b.append(
					h(
						'div',
						{ class: 'row' },
						h('div', { class: 'n' }, h('div', { class: q.kind === 'main' ? 'gold' : '' }, q.title), h('div', { class: 'd' }, [q.desc, q.stops?.length ? `Next: ${S.world.settlements.find((s) => s.id === q.stops![0])?.name}.` : '', ...(q.clues ?? []), q.origin ? `Paid at ${S.world.settlements.find((s) => s.id === q.origin)?.name}.` : ''].filter(Boolean).join(' '))),
						h('span', { class: q.done ? 'good' : 'dim' }, q.done ? 'Complete — turn in' : `${q.have}/${q.need}${q.due !== undefined ? ` · rival in ${Math.max(0, q.due - S.day)}d` : ''}`),
						goalOfQuest(q) ? btn(S.tracked === q.id ? 'Following' : 'Follow', () => { S.tracked = S.tracked === q.id ? undefined : q.id; save(); hooks.refresh(); journal(); }, false, S.tracked === q.id ? 'sel' : '') : '',
					),
				);

			b.append(h('h3', null, 'Guilds & Standing'));
			for (const gid of ['fighters', 'mages', 'thieves', 'temple'] as GuildId[]) {
				const gs = S.society.guilds[gid];
				b.append(h('div', { class: 'dim' }, `${GUILD_INFO[gid].name}: ${guildRankName(S.society, gid)} (Rep ${gs.rep})`));
			}
			b.append(
				h('div', { class: 'dim', style: 'margin-top:6px' }, `Bounty: ${S.society.bounty}g · Bank: ${S.society.bank.balance}g · Loan: ${S.society.bank.loan}g · Houses: ${S.society.houses.length} · Party: ${S.companions.length}`),
				h('h3', null, `Cookbook (${S.cookbook.length} recipes)`),
				h('div', { class: 'dim' }, S.cookbook.length ? S.cookbook.join(' · ') : 'No dishes cooked yet. Press V or visit an Inn hearth.'),
			);
			b.append(h('div', { class: 'foot' }, btn('Close', () => ui.close())));
		},
		{ onClose: () => hooks.resume() },
	);
}
