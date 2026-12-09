import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const f = await load('folklife');
const e = await load('estate');

test('a post passes to an heir when its holder dies', () => {
	const key = 'town|smith';
	const d = f.deathDay(key, 0);
	const before = f.holder(key, d - 1);
	const after = f.holder(key, d + 1);
	assert.equal(before.gen, 0);
	assert.equal(after.gen, 1);
	assert.equal(after.late, before.name);
	assert.ok(after.since <= 2 && after.age >= 17 && after.age <= 19);
	assert.deepEqual(f.holder(key, 500), f.holder(key, 500));
});

test('nobody lives past ninety, and the post always has someone', () => {
	for (let day = 1; day < 40000; day += 977) {
		const h = f.holder('x|inn', day);
		assert.ok(h.age >= 16 && h.age <= 92, `age ${h.age} on ${day}`);
	}
});

test('recent deaths are reported once the heir is in place', () => {
	const key = 'a|inn';
	const d = f.deathDay(key, 0);
	assert.equal(f.recentPassing(key, d - 5), null);
	assert.ok(f.recentPassing(key, d + 3));
	assert.equal(f.recentPassing(key, d + 200), null);
});

test('rulers change by term, in the way the term was decided', () => {
	const seed = 9;
	assert.equal(f.reign(seed, 1, 10, {}, 'Queen Ro').ruler, 'Queen Ro');
	const t = f.TERM_DAYS + 5;
	const r = f.reign(seed, 1, t);
	assert.ok(['election', 'coup', 'succession'].includes(r.way));
	assert.equal(r.startDay, f.TERM_DAYS + 1);
	assert.ok(f.termEnds(10) > 0);
});

test('backing a side usually carries the vote', () => {
	let tipped = 0;
	for (let term = 1; term < 60; term++) {
		const natural = f.winner(9, 2, term);
		const other = natural === 0 ? 1 : 0;
		if (f.winner(9, 2, term, other) === other) tipped++;
	}
	assert.ok(tipped > 25 && tipped < 60);
});

test('rank rises with service and the stand favours the strong', () => {
	assert.equal(f.rankIn(1, 10).name, 'Recruit');
	assert.equal(f.rankIn(1, 200).name, 'Sergeant');
	assert.ok(f.standChance(3, 20) > f.standChance(0, 5) && f.standChance(3, 99) <= 0.9);
});

test('contests turn on the attribute', () => {
	const strong = f.contest('wrestling', 60, 0, 0, 't', 5);
	const weak = f.contest('wrestling', 1, 0, 0, 't', 5);
	assert.ok(strong.won && !weak.won);
});

test('courtship needs warmth and gifts', () => {
	assert.match(f.canCourt(5, 10, 1), /gifts/);
	assert.match(f.canCourt(0, 500, 1), /know/);
	assert.equal(f.canCourt(5, 500, 1), null);
});

test('hired hands raise takings but cost wages, and favours cut a title price', () => {
	const est = e.emptyEstate();
	est.holdings.push({ kind: 'shop', town: 'a', level: 1 });
	const plain = e.dailyTake(est, () => 1);
	est.workers = 2;
	assert.ok(e.dailyTake(est, () => 1) > plain - e.WORKER.wage * 2 - 1);
	assert.equal(e.mood({ famine: false, plague: false, siege: true, renown: 0, guards: 3 }) > e.mood({ famine: false, plague: false, siege: true, renown: 0 }), true);
	const price = e.titleCost(est);
	est.favours = 2;
	assert.ok(e.titleCost(est) < price);
});
