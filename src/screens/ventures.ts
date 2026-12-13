// The ventures panel (the ' key): companions and letters, treasure and heists, journeys, the land, the arcane,
// your own life, and mods.
import { audio } from '../audio';
import { localFaith } from '../culturelife';
import { favourOf, grace } from '../faith';
import { importWorld } from '../importing';
import { nextUid } from '../items';
import { tameMonster, type Pet } from '../lifesim';
import { maxHp, maxMp } from '../player';
import { RNG, hash } from '../rng';
import { S, advanceClock, save, sleepUntilMorning } from '../state';
import { T, type Item } from '../types';
import { h, ui } from '../ui';
import { CURSES, PRIEST_RANKS, TWIST_NAME, ensoul, priestRank, twist, type CurseKind, type Twist } from '../ventures/arcana';
import { CROPS, STOCK, breed, canBreed, catchFish, ripe, type Water } from '../ventures/husbandry';
import { BACKGROUNDS, challengeScore, dailySeed, epitaphs, keepScore, type Background } from '../ventures/replay';
import { readMod } from '../ventures/mods';
import { vx } from '../ventures/state';
import { ENTRIES, TOOLS, canCourt, chat, huntChain, huntPrize, newBond, riddle, type Entry, type Spot, type Tool } from '../ventures/story';
import { healerFee, hearRumour, writeLetter } from '../ventures/survival';
import { btn, hooks } from './shared';
import type { Game } from '../game';

type Tab = 'people' | 'adventure' | 'land' | 'arcana' | 'life' | 'mods';
const TABS: [Tab, string][] = [['people', 'People'], ['adventure', 'Adventure'], ['land', 'Land & beasts'], ['arcana', 'Arcana & body'], ['life', 'Life & records'], ['mods', 'Mods']];

let tab: Tab = 'people';
let heistCrew = false;

const row = (title: string, detail: string, ...right: (HTMLElement | string)[]) =>
	h('div', { class: 'row' }, h('div', { class: 'n' }, h('div', null, title), h('div', { class: 'd' }, detail)), ...right);
const head = (t: string) => h('h3', null, t);
const dim = (t: string) => h('div', { class: 'dim' }, t);

const town = () => S.world.settlements.find((s) => s.id === S.settlementId)!;
const spots = (): Spot[] => S.world.settlements.filter((s) => !s.layer).map((s) => ({ id: s.id, name: s.name, x: s.x, y: s.y, kind: s.kind, climate: s.climate }));

/** pays if it can be paid */
function pay(cost: number): boolean {
	if (S.player.gold < cost) {
		ui.log(`That costs ${cost}g.`, 'bad');
		return false;
	}
	S.player.gold -= cost;
	audio.sfx('coin');
	return true;
}

const thing = (name: string, value: number, weight = 1): Item => ({ uid: nextUid(), kind: 'material', name, value, weight, tier: 1 });
const has = (name: string) => S.player.inv.some((i) => i.name === name);

export function venturesScreen(game: Game): void {
	const again = () => {
		save();
		hooks.refresh();
		ui.rerender(render);
	};
	const buy = (title: string, detail: string, cost: number, act: () => void, off = false) => row(title, detail, h('span', { class: 'p' }, `${cost}g`), btn('Buy', () => {
		if (!pay(cost)) return;
		act();
		again();
	}, off || S.player.gold < cost));
	const act = (title: string, detail: string, label: string, fn: () => void, off = false) => row(title, detail, btn(label, () => {
		fn();
		again();
	}, off));
	const inTown = () => game.map.kind === 'town';

	const people = (b: HTMLElement) => {
		const v = vx();
		const p = S.player;
		b.append(head('Companions'));
		if (!S.companions.length) b.append(dim('You walk alone. Hire a companion at an inn or guild.'));
		for (const c of S.companions) {
			const bond = (v.bonds[c.id] ??= newBond());
			b.append(row(`${c.name}${bond.lover ? ' ♥' : ''}`, `Closeness ${bond.heart}/100 · loyalty ${Math.round(c.loyalty)}. Neglect them and they will leave, or worse.`,
				btn('Talk by the fire', () => {
					if (!chat(bond, S.day, (p.skills.mercantile ?? 10) / 4)) return;
					c.loyalty = Math.min(100, c.loyalty + 5);
					ui.log(`You and ${c.name} talk long into the night.`, 'good');
					again();
				}, bond.lastTalk === S.day),
				canCourt(bond) ? btn('Speak your heart', () => {
					bond.lover = true;
					c.dmg = [c.dmg[0] + 2, c.dmg[1] + 3];
					ui.log(`${c.name} takes your hand. You fight as one now.`, 'gold');
					again();
				}) : ''));
		}

		b.append(head('Letters'));
		for (const l of v.letters) b.append(dim(`Letter to ${l.to}: reply expected in ${l.due - S.day} day(s).`));
		const here = town();
		for (const s of spots().filter((s) => s.id !== here.id).sort((a, c) => Math.hypot(a.x - here.x, a.y - here.y) - Math.hypot(c.x - here.x, c.y - here.y)).slice(0, 4)) {
			b.append(buy(`Write to ${s.name}`, 'A courier carries it. The answer takes days.', 3, () => {
				v.letters.push(writeLetter(s.name, S.day, Math.hypot(s.x - here.x, s.y - here.y), new RNG(hash('letter', s.id, S.day))));
			}, !inTown() || v.letters.some((l) => l.to === s.name)));
		}

		b.append(head('Tavern talk'));
		b.append(buy('Buy a round', 'You will hear something. It may not be true.', 4, () => {
			v.rumours = [...v.rumours, hearRumour(S.day, spots().map((s) => s.name), new RNG(hash('rumour', S.day, v.rumours.length, S.clock)))].slice(-6);
		}, !inTown()));
		for (const r of v.rumours) {
			b.append(row(r.text, r.checked ? (r.lie ? 'A lie.' : 'This one is true.') : 'Unchecked.', r.checked ? '' : btn('Ask around (10g)', () => {
				if (!pay(10)) return;
				r.checked = true;
				advanceClock(120);
				again();
			})));
		}

		b.append(head('A false name'));
		if (v.disguise) b.append(dim(`You go about as ${v.disguise.name} until day ${v.disguise.until}. The watch does not know you.`));
		else b.append(buy('Papers and a change of clothes', `Shed your bounty of ${S.society.bounty}g for three days, if nobody sees through it.`, 60, () => {
			const name = new RNG(hash('alias', S.day, p.name)).pick(['Edwin Marsh', 'Sister Odile', 'Corporal Vance', 'Mother Teal', 'Jory Flint']);
			v.disguise = { name, until: S.day + 3, hidden: S.society.bounty };
			S.society.bounty = 0;
		}));

		b.append(head('Faith'));
		const faith = localFaith();
		if (!faith) b.append(dim('No faith holds sway here.'));
		else if (!v.priest) b.append(act(`Take vows in ${faith.name}`, `Needs a favour of 20 (yours: ${favourOf(faith)}). Give to the temple and keep its holy days.`, 'Take vows', () => {
			v.priest = { faith: faith.name, rank: 0, flock: 1 };
			ui.log(`You are a lay brother of ${faith.name}.`, 'gold');
		}, favourOf(faith) < 20));
		else {
			const pr = v.priest;
			pr.rank = priestRank(favourOf(faith), pr.flock);
			b.append(act(`${PRIEST_RANKS[pr.rank]} of ${pr.faith}`, `A flock of ${pr.flock}, who tithe daily.`, 'Preach', () => {
				pr.flock += 1 + Math.floor((p.skills.mercantile ?? 10) / 15);
				grace(3, faith);
				advanceClock(180);
			}, !inTown()));
		}
		if (!v.sect) b.append(buy('Found your own sect', 'Rent a hall, print a creed, gather followers.', 500, () => {
			v.sect = { name: `The Lamp of ${p.name.split(' ')[0]}`, followers: 3 };
		}));
		else {
			const sect = v.sect;
			b.append(act(sect.name, `${sect.followers} followers. Offerings come with preaching.`, 'Hold a meeting', () => {
				sect.followers += 1 + Math.floor(Math.random() * 3);
				p.gold += sect.followers * 2;
				advanceClock(240);
				if (inTown() && Math.random() < 0.15) {
					S.society.bounty += 25;
					ui.log('The established priests complain of you. (Bounty +25g)', 'bad');
				}
			}));
		}
	};

	const adventure = (b: HTMLElement) => {
		const v = vx();
		const p = S.player;
		b.append(head('Riddle treasure'));
		const all = spots();
		if (!v.hunt) b.append(buy('A water-stained map', `A riddle in three parts. The hoard at the end is worth about ${huntPrize(v.huntsDone)}g.`, 25, () => {
			v.hunt = { id: S.settlementId, step: 0, targets: huntChain(all, S.settlementId, hash('hunt', S.world.seed, v.huntsDone, S.day)) };
		}, !inTown()));
		else {
			const hunt = v.hunt;
			const from = all.find((s) => s.id === (hunt.step ? hunt.targets[hunt.step - 1] : hunt.id)) ?? all[0];
			const to = all.find((s) => s.id === hunt.targets[hunt.step]);
			if (!to) b.append(act('The map is useless here', 'Its places are on another world.', 'Burn it', () => (v.hunt = undefined)));
			else b.append(act(`Verse ${hunt.step + 1} of ${hunt.targets.length}`, riddle(from, to, hash(to.id, hunt.step)), 'Dig here', () => {
				advanceClock(120);
				if (S.settlementId !== to.id) return ui.log('You dig until your hands blister. Nothing.', 'bad');
				hunt.step++;
				if (hunt.step < hunt.targets.length) return ui.log('A box, and in it the next verse.', 'gold');
				const prize = huntPrize(v.huntsDone++);
				p.gold += prize;
				p.inv.push({ uid: nextUid(), kind: 'jewelry', name: 'Hoard-Keeper’s Signet', value: prize, weight: 0.2, tier: 4, slot: 'ring' as never });
				v.hunt = undefined;
				ui.log(`The hoard! ${prize}g and a signet.`, 'gold');
			}, !inTown()));
		}

		b.append(head('Heist'));
		b.append(dim(`Rob the strongroom here at two in the morning. Pulled here before: ${v.heists[S.settlementId] ?? 0}. Unseen, no bounty.`));
		b.append(act('Take a companion', S.companions.length ? 'They watch the door.' : 'You have none to take.', heistCrew ? 'Yes' : 'No', () => (heistCrew = !heistCrew), !S.companions.length));
		for (const [e, entry] of Object.entries(ENTRIES) as [Entry, (typeof ENTRIES)[Entry]][]) {
			b.append(row(entry.name, entry.blurb, ...(Object.entries(TOOLS) as [Tool, (typeof TOOLS)[Tool]][]).map(([t, tool]) => btn(`${tool.name} ${tool.cost}g`, () => {
				if (!pay(tool.cost)) return;
				game.startHeist(e, t, heistCrew && S.companions.length > 0);
			}, !inTown() || p.gold < tool.cost))));
		}

		b.append(head('Journeys'));
		const go = (title: string, detail: string, label: string, fn: () => void, off = false) => row(title, detail, btn(label, fn, off));
		b.append(
			go('Climb the high peak', 'Four hours. Switchbacks to a summit with the country laid out below.', 'Climb', () => game.journey('summit', 4), !inTown()),
			go('Go down into the linked caverns', 'Two hours. They come up in another town’s country.', 'Descend', () => game.journey('grotto', 2), !inTown()),
			go('Board an airship (40g)', 'A walk on deck between ports.', 'Board', () => pay(40) && game.journey('airship', 1), !inTown()),
			go(`Sail to a far isle${S.hasBoat ? '' : ' (60g passage)'}`, 'Eight hours over open water.', 'Sail', () => (S.hasBoat || pay(60)) && game.journey('isle', 8), !inTown()),
		);

		b.append(head('The sky above the sky'));
		if (!S.underworld.hasSkyship) b.append(buy('A void-going ship', 'Second hand. It holds air, mostly.', 900, () => (S.underworld.hasSkyship = true)));
		else {
			b.append(
				go('Walk your ship', 'Crew, cargo and a view.', 'Board', () => game.journey('starship', 1)),
				go('Asteroid diggings', 'Weak pull, thin air. Ore and strange things.', 'Fly out', () => game.journey('asteroid', 6)),
				go('Board a derelict', 'Salvage for the brave.', 'Dock', () => game.journey('derelict', 8)),
				buy('Air mask', has('Air mask') ? 'You own one.' : 'Without it you have under a minute out there.', 80, () => p.inv.push(thing('Air mask', 40)), has('Air mask')),
			);
		}

		b.append(head('Cargo between worlds'));
		for (const good of ['Spiced ore', 'Glass seed', 'Void silk']) {
			const price = 40 + (hash(S.world.seed, good) % 90);
			const held = p.inv.filter((i) => i.name.startsWith(`${good} of `));
			const foreign = held.find((i) => i.name !== `${good} of ${S.world.name}`);
			b.append(row(good, `Crate costs ${price}g here. Carry it to another world and it sells for far more. Held: ${held.length}.`,
				btn(`Buy ${price}g`, () => {
					if (!pay(price)) return;
					p.inv.push(thing(`${good} of ${S.world.name}`, price, 4));
					again();
				}, !inTown() || p.gold < price),
				btn(`Sell ${foreign ? price * 2 : Math.floor(price * 0.7)}g`, () => {
					const crate = foreign ?? held[0];
					p.inv.splice(p.inv.indexOf(crate), 1);
					p.gold += foreign ? price * 2 : Math.floor(price * 0.7);
					again();
				}, !inTown() || !held.length)));
		}
	};

	const land = (b: HTMLElement) => {
		const v = vx();
		const p = S.player;
		const home = S.society.houses.length > 0 || (S.outposts?.length ?? 0) > 0;
		b.append(head('Fishing'));
		const nearWater = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2], [0, 0]].some(([x, z]) => game.tileAt(game.px + x, game.pz + z) === T.WATER);
		const set = town();
		const water: Water = set.layer === 'sea' || set.harbourName ? 'sea' : hash(set.id, 'water') % 2 ? 'river' : 'lake';
		b.append(act(`Cast a line (${water})`, nearWater ? `Caught so far: ${Object.entries(v.fish).map(([n, c]) => `${n} ×${c}`).join(', ') || 'nothing'}.` : 'Stand beside water.', 'Cast', () => {
			advanceClock(45);
			const f = catchFish(water, p.skills.swimming ?? 10, new RNG(hash('fish', S.day, S.clock, v.fish.total ?? 0)));
			if (!f) return ui.log('Nothing takes the hook.', '');
			v.fish[f.name] = (v.fish[f.name] ?? 0) + 1;
			p.inv.push({ ...thing(f.name, f.value), kind: 'ingredient' });
			ui.log(`You land a ${f.name}.`, 'good');
		}, !nearWater));

		b.append(head('Fields'));
		if (!home) b.append(dim('You need a house or claimed land to farm.'));
		for (const plot of v.plots) {
			const c = CROPS[plot.crop];
			b.append(act(c.name, ripe(plot, S.day) ? 'Ripe.' : `Ripe in ${c.days - (S.day - plot.sown)} day(s).`, 'Harvest', () => {
				p.gold += c.yield;
				v.plots.splice(v.plots.indexOf(plot), 1);
			}, !ripe(plot, S.day)));
		}
		for (const [id, c] of Object.entries(CROPS)) b.append(buy(`Sow ${c.name.toLowerCase()}`, `${c.days} days, sells for ${c.yield}g.`, c.seed, () => v.plots.push({ crop: id, sown: S.day }), !home || v.plots.length >= 8));

		b.append(head('Livestock'));
		for (const hd of v.herds) {
			b.append(row(`${STOCK[hd.kind].name} ×${hd.count}`, hd.fed > 0 ? `Fed for ${hd.fed} day(s). Earning.` : 'Hungry. They will dwindle.', btn(`Feed a week (${hd.count * 3}g)`, () => {
				if (!pay(hd.count * 3)) return;
				hd.fed += 7;
				again();
			})));
		}
		for (const [id, s] of Object.entries(STOCK)) b.append(buy(`${s.name} (pair)`, `Give ${s.gives}.`, s.cost, () => {
			const hd = v.herds.find((x) => x.kind === id);
			if (hd) hd.count += 2;
			else v.herds.push({ kind: id, count: 2, fed: 3 });
		}, !home));

		b.append(head('Breeding'));
		const pets = S.lifeSim.pets;
		const pairs: [Pet, Pet][] = pets.flatMap((a, i) => pets.slice(i + 1).filter((c) => canBreed(a, c)).map((c): [Pet, Pet] => [a, c]));
		if (!pairs.length) b.append(dim('Tame two of a kind to breed them.'));
		for (const [a, c] of pairs.slice(0, 6)) {
			b.append(act(`${a.name} × ${c.name}`, 'The young takes after both.', 'Breed', () => {
				const young = breed(a, c, new RNG(hash(a.id, c.id, S.day)));
				const pet = { ...tameMonster(young.species, young.spriteName, young.scale, 1), name: young.name, species: young.species, maxHp: young.maxHp, hp: young.maxHp, dmg: young.dmg, scale: young.scale, id: `pet_${hash(a.id, c.id, S.day)}`, fedDay: S.day };
				pets.push(pet);
				ui.log(`A young ${young.species} is born: ${young.name}.`, 'gold');
			}, pets.some((x) => x.id === `pet_${hash(a.id, c.id, S.day)}`)));
		}

		if (v.raid) b.append(head('Trouble'), dim(`A great ${v.raid.beast} raids ${S.world.settlements.find((s) => s.id === v.raid!.town)?.name}. Walk its streets to meet it; the elders pay.`));
	};

	const arcana = (b: HTMLElement) => {
		const v = vx();
		const p = S.player;
		b.append(head('Body'), dim(`Warmth ${Math.round(v.warmth)} · Water ${Math.round(v.water)}`));
		for (const i of v.injuries) b.append(dim(`Injury: ${i.part}.`));
		b.append(
			buy('See a healer', 'Sets every broken thing.', healerFee(p.lvl), () => {
				v.injuries = [];
				p.hp = maxHp(p);
			}, !inTown() || !v.injuries.length),
			buy('Fur cloak', 'Keeps off most of the cold.', 60, () => p.inv.push(thing('Fur cloak', 30, 3)), has('Fur cloak')),
			buy('Full waterskin', 'Drunk by itself when you run dry.', 12, () => p.inv.push(thing('Full waterskin', 4)), !inTown()),
		);

		b.append(head('Reworking spells'));
		for (const sp of p.spells ?? []) {
			b.append(row(sp.name, `${sp.effect} · ${sp.target} · force ${sp.power}${sp.duration ? ` · ${sp.duration}s` : ''} · ${sp.cost} MP`, ...(Object.keys(TWIST_NAME) as Twist[]).map((t) => {
				const next = twist(sp, t);
				return btn(`${TWIST_NAME[t]} 60g`, () => {
					if (!next || !pay(60)) return;
					p.spells[p.spells.indexOf(sp)] = next;
					again();
				}, !next || p.gold < 60);
			})));
		}

		b.append(head(`Soul stones: ${v.soulStones}`));
		b.append(buy('Buy a soul stone', 'Or take them from the restless dead.', 200, () => v.soulStones++, !inTown()));
		for (const it of Object.values(p.eq).filter((x): x is Item => !!x && ['weapon', 'armor', 'shield', 'bow'].includes(x.kind))) {
			b.append(act(it.name, 'Pour a stone into it.', 'Enchant', () => {
				if (ensoul(it)) v.soulStones--;
			}, v.soulStones < 1));
		}

		b.append(head('Curses'));
		if (!v.curse && (p.affliction === 'vampire' || p.affliction === 'werewolf')) v.curse = { kind: p.affliction === 'vampire' ? 'vampire' : 'werebeast', since: S.day, cureStep: 0, kills: 0 };
		if (!v.curse) {
			for (const [id, c] of Object.entries(CURSES) as [CurseKind, (typeof CURSES)[CurseKind]][]) {
				b.append(act(`Embrace: ${c.name}`, `${c.gift} ${c.price}`, 'Accept', () => {
					v.curse = { kind: id, since: S.day, cureStep: 0, kills: 0 };
					if (id !== 'lich') p.affliction = id === 'vampire' ? 'vampire' : 'werewolf';
					ui.log(`Something in you changes. You are ${c.name.toLowerCase()} now.`, 'bad');
				}));
			}
		} else {
			const curse = v.curse;
			const c = CURSES[curse.kind];
			const fee = curse.kind === 'werebeast' ? 120 : curse.kind === 'vampire' ? 150 : 200;
			const lift = () => {
				v.curse = undefined;
				p.affliction = 'none';
				p.beastForm = false;
				p.mp = maxMp(p);
				ui.log('It lifts from you. You are only yourself.', 'gold');
			};
			b.append(dim(`${c.name}: ${c.gift} ${c.price}`), ...c.cure.map((step, i) => dim(`${i < curse.cureStep ? '✓' : '·'} ${step}`)));
			if (curse.cureStep === 0) b.append(buy('First step', c.cure[0], fee, () => (curse.cureStep = 1), !inTown()));
			else if (curse.cureStep === 1) b.append(act('Second step', c.cure[1], 'Keep vigil', () => {
				sleepUntilMorning();
				curse.cureStep = 2;
				curse.kills = 0;
			}, !inTown()));
			else b.append(act('Last step', `${c.cure[2]} — ${Math.min(3, curse.kills)}/3`, 'Lift the curse', lift, curse.kills < 3));
		}
	};

	const life = (b: HTMLElement) => {
		const v = vx();
		const p = S.player;
		b.append(head('Where you came from'));
		if (v.background) b.append(dim(BACKGROUNDS[v.background as Background].name));
		else if (S.day > 3) b.append(dim('Too late to choose: that is settled in the first days.'));
		else for (const [id, bg] of Object.entries(BACKGROUNDS) as [Background, (typeof BACKGROUNDS)[Background]][]) {
			b.append(act(bg.name, bg.blurb, 'This was me', () => {
				v.background = id;
				p.gold = Math.max(0, p.gold + bg.gold);
				p.lockpicks += bg.items * 3;
				S.society.bounty += bg.bounty;
				if (id === 'shipwreck') {
					v.soulStones++;
					v.warmth = 30;
				}
			}));
		}
		b.append(act('Permadeath', v.permadeath ? 'On. When you die, an heir takes up your sword, poorer and greener.' : 'Death becomes final; an heir carries on. Cannot be undone.', v.permadeath ? 'On' : 'Turn on', () => (v.permadeath = true), v.permadeath));

		b.append(head('Challenge'));
		if (!v.challenge) b.append(act('Seeded challenge', `Seed ${dailySeed(S.world.seed, S.day) % 100000}. Score: kills and gold, less the days taken.`, 'Begin', () => (v.challenge = { seed: dailySeed(S.world.seed, S.day) % 100000, start: S.day, kills: 0, gold: p.gold })));
		else {
			const ch = v.challenge;
			const score = challengeScore(S.day - ch.start, ch.kills, p.gold - ch.gold);
			b.append(act(`Running: seed ${ch.seed}`, `${ch.kills} kills · score ${score}`, 'Finish', () => {
				const table = keepScore(JSON.parse(localStorage.getItem('gloamfall.scores') ?? '[]'), { seed: ch.seed, score, day: S.day });
				localStorage.setItem('gloamfall.scores', JSON.stringify(table));
				v.challenge = undefined;
			}));
		}
		for (const [i, s] of (JSON.parse(localStorage.getItem('gloamfall.scores') ?? '[]') as { seed: number; score: number }[]).entries()) b.append(dim(`${i + 1}. ${s.score} (seed ${s.seed})`));

		const set = town();
		b.append(head('Surveys and landmarks'));
		b.append(act(`Draw a survey of ${set.name}`, v.surveys.includes(set.name) ? 'Already drawn.' : 'Three hours with ink and chain.', 'Draw', () => {
			advanceClock(180);
			v.surveys.push(set.name);
		}, !inTown() || v.surveys.includes(set.name)));
		const unsold = v.surveys.filter((s) => s !== set.name && !v.surveys.includes(`sold:${s}`));
		b.append(act('Sell surveys', `${unsold.length} to sell. A survey is worth nothing where it was drawn.`, `Sell ${unsold.length * 35}g`, () => {
			p.gold += unsold.length * 35;
			v.surveys.push(...unsold.map((s) => `sold:${s}`));
		}, !inTown() || !unsold.length));
		b.append(dim(`Landmarks seen: ${v.landmarks.join(', ') || 'none yet'}.`));

		b.append(head('Museum'));
		b.append(dim(`Given: ${v.museum.join(', ') || 'nothing yet'}.`));
		for (const it of p.inv.filter((i) => (i.kind === 'jewelry' || (i.kind === 'relic' && !S.quests.some((q) => !q.done))) && i.value > 0).slice(0, 6)) {
			b.append(act(it.name, `The curators pay ${Math.floor(it.value * 0.6)}g.`, 'Give', () => {
				p.inv.splice(p.inv.indexOf(it), 1);
				p.gold += Math.floor(it.value * 0.6);
				v.museum.push(it.name);
				if (v.museum.length % 5 === 0) {
					p.gold += 250;
					ui.log('The museum names a room for you. (+250g)', 'gold');
				}
			}, !inTown()));
		}

		b.append(head(`Stones in the churchyard of ${set.name}`));
		const rng = new RNG(hash('stones', set.id));
		const names = Array.from({ length: 6 }, () => `${rng.pick(['Ada', 'Bram', 'Celia', 'Dunstan', 'Esme', 'Falk', 'Greta', 'Hobb', 'Isolde', 'Jarl'])} ${rng.pick(['Vane', 'Thatcher', 'Marsh', 'Cole', 'Birch', 'Sallow', 'Wick'])}`);
		const chronicle = ((S.world as { chronicle?: unknown[] }).chronicle ?? []).map((c) => (typeof c === 'string' ? c : ((c as { text?: string }).text ?? ''))).filter(Boolean);
		for (const line of epitaphs(hash('stones', set.id), set.name, chronicle, names)) b.append(dim(line));
	};

	const mods = (b: HTMLElement) => {
		const stored = () => JSON.parse(localStorage.getItem('gloamfall.mods') ?? '[]') as string[];
		const pick = (accept: string, done: (text: string) => void | Promise<void>) => h('input', { type: 'file', accept, onchange: async (e: Event) => {
			const file = (e.target as HTMLInputElement).files?.[0];
			if (!file) return;
			try {
				await done(await file.text());
			} catch (err) {
				ui.log(err instanceof Error ? err.message : 'That file could not be read.', 'bad');
			}
			ui.rerender(render);
		} });
		b.append(head('Mod folder'), dim('A JSON file with "items", "monsters" and "quests". See docs/MODS.md.'), pick('.json', (text) => {
			readMod(text);
			localStorage.setItem('gloamfall.mods', JSON.stringify([...stored(), text]));
			game.loadMods();
		}));
		for (const [i, mod] of game.mods.entries()) {
			b.append(row(mod.name, `${mod.items.length} items · ${mod.monsters.length} monsters · ${mod.quests.length} jobs`, btn('Remove', () => {
				localStorage.setItem('gloamfall.mods', JSON.stringify(stored().filter((_, k) => k !== i)));
				game.loadMods();
				ui.rerender(render);
			})));
			for (const it of mod.items) b.append(buy(it.name, `From ${mod.name}.`, it.value, () => S.player.inv.push({ ...it, uid: nextUid() }), !inTown()));
			for (const [n, q] of mod.quests.entries()) {
				const id = `mod:${mod.name}:${n}`;
				b.append(act(q.title, `${q.desc} (${q.need} × ${q.target}, ${q.rewardGold}g)`, 'Take job', () => {
					S.quests.push({ id, kind: 'slay', title: q.title, desc: q.desc, target: q.target, need: q.need, have: 0, done: false, rewardGold: q.rewardGold, rewardXp: q.rewardXp, origin: S.settlementId });
				}, S.quests.some((x) => x.id === id) || S.done.includes(id)));
			}
		}

		b.append(head('World editor'), dim('In a town press F2 and type: edit wall, edit tree, edit water, edit grass, edit path, edit plaza, edit sand, edit crate, edit pillar, or edit clear.'));

		b.append(head('Another world'), dim('Load a second Realmforge world. A rift opens to it from this town.'), pick('.json', async (text) => {
			const w = await importWorld(text);
			const u = (S.universe ??= { current: 0, names: [S.world.name], planets: [null], rifts: [] });
			const n = u.planets.length;
			const prefix = (id: string) => `w${n}_${id}`;
			for (const s of w.settlements) s.id = prefix(s.id);
			for (const d of w.dungeons) {
				d.id = prefix(d.id);
				if (d.settlementId) d.settlementId = prefix(d.settlementId);
			}
			u.planets.push({ world: w });
			u.names.push(w.name);
			u.rifts.push({ id: 1000 + n, name: `Rift to ${w.name}`, a: { planet: u.current, settlementId: S.settlementId }, b: { planet: n, settlementId: w.settlements[0].id } });
			save();
			ui.log(`A rift to ${w.name} stands open. Cross it from the province map.`, 'gold');
		}));
	};

	const PAGES: Record<Tab, (b: HTMLElement) => void> = { people, adventure, land, arcana, life, mods };
	const render = (b: HTMLElement) => {
		b.append(
			h('h2', null, 'Ventures'),
			h('div', { class: 'gold' }, `${S.player.gold} gold · day ${S.day}`),
			h('div', { class: 'pills' }, ...TABS.map(([id, label]) => btn(id === tab ? `▸ ${label}` : label, () => {
				tab = id;
				ui.rerender(render);
			}))),
		);
		PAGES[tab](b);
		b.append(h('div', { class: 'foot' }, btn('Close', () => ui.close())));
	};
	ui.panel(render, { onClose: () => hooks.resume() });
}

/** every tab in turn, for the smoke test */
export function venturesTabs(game: Game): [string, () => void][] {
	return TABS.map(([id]) => [`ventures ${id}`, () => {
		tab = id;
		venturesScreen(game);
	}]);
}
