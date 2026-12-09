import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const h = await load('hardship');
const e = await load('estate');
const bm = await load('blackmarket');
const ag = await load('aging');
const op = await load('outposts');
const { S } = await load('state');

const towns = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, x: (i % 6) * 3, y: Math.floor(i / 6) * 3, pop: 4 + (i % 3) }));

test('some harvests fail and hunger follows, once', () => {
	const failed = towns.filter((t) => h.famineStart(7, t.id, 100) !== null);
	assert.ok(failed.length > 0 && failed.length < towns.length / 2);
	const t = failed[0];
	const start = h.famineStart(7, t.id, 100);
	assert.equal(h.famineAt(7, t.id, start - 1), false);
	assert.equal(h.famineAt(7, t.id, start + 5), true);
	assert.equal(h.famineAt(7, t.id, start + h.FAMINE_DAYS), false);
	assert.equal(h.famineAt(7, t.id, start + 5, start + 1), false, 'relief ends it');
});

test('sickness spreads outward from one town, nearer first', () => {
	const from = h.plagueOrigin(7, towns, 0);
	const start = (id) => h.plagueStart(7, towns, id, 10);
	assert.equal(start(from.id), 20);
	const reached = towns.filter((t) => start(t.id) !== null && t.id !== from.id);
	assert.ok(reached.length > 0);
	const near = reached.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y));
	assert.ok(start(near[0].id) <= start(near.at(-1).id));
});

test('hardship news fires on the first day only', () => {
	let famine = 0;
	for (let d = 1; d < 400; d++) famine += h.beginningOn(7, towns, d).filter((b) => b.kind === 'famine').length;
	assert.equal(famine, towns.filter((t) => h.famineStart(7, t.id, 241) !== null).length);
});

test('trade suffers in bad times and the purse caps', () => {
	const calm = e.mood({ famine: false, plague: false, siege: false, renown: 0 });
	assert.ok(e.mood({ famine: true, plague: false, siege: false, renown: 0 }) < calm / 2);
	const est = e.emptyEstate();
	est.holdings.push({ kind: 'shop', town: 'a', level: 1 });
	e.tick(est, 10, () => 1);
	e.tick(est, 100, () => 1);
	assert.equal(est.purse, e.BUSINESS.shop.daily * e.PURSE_DAYS);
});

test('a title is bought by standing and gold, and lost to unpaid tax', () => {
	const est = e.emptyEstate();
	assert.match(e.canRise(est, 5, 9999), /standing/);
	assert.match(e.canRise(est, 99, 10), /costs/);
	assert.equal(e.canRise(est, 20, 500), null);
	est.title = 1;
	est.taxPaid = 10;
	e.tick(est, 11, () => 1);
	assert.equal(e.taxOwed(est, 71), 40);
	const lost = e.tick(est, 10 + e.TAX_EVERY * e.LAPSE, () => 1);
	assert.match(lost, /taken back/);
	assert.equal(est.title, 0);
});

test('scars harden, years wear', () => {
	const est = e.emptyEstate();
	assert.equal(e.scar(est, 0.9, 0), null);
	for (let i = 0; i < 9; i++) e.scar(est, 0.1, i);
	assert.equal(est.scars.length, e.MAX_SCARS);
	assert.ok(e.hardened(est) > 0.08);
	assert.equal(ag.agingMod(30, 'str'), 0);
	assert.ok(ag.agingMod(60, 'str') < 0 && ag.agingMod(60, 'int') > 0);
});

test('remains are forged into a legend, once', () => {
	const rem = e.remains('The Drowned Tyrant');
	const blade = { uid: 1, kind: 'weapon', name: 'Longsword', value: 40, weight: 4, tier: 2, dmg: [4, 9] };
	const made = e.forgeLegend(blade, rem);
	assert.match(made.name, /^Drowned Tyrant-forged/);
	assert.ok(made.dmg[1] > blade.dmg[1] * 1.4 && made.legend);
	assert.equal(e.forgeLegend(made, rem), null);
	assert.equal(e.forgeLegend({ ...blade, kind: 'potion' }, rem), null);
});

test('the night market opens at dusk and keeps one stock a night', () => {
	assert.ok(bm.isNight(22) && bm.isNight(3) && !bm.isNight(12));
	const a = bm.stock('x', 4, 5);
	assert.deepEqual(a.map((g) => g.item.name), bm.stock('x', 4, 5).map((g) => g.item.name));
	assert.ok(a.every((g) => g.price <= g.item.value));
});

test('a village grows on its own and pays by the head', () => {
	S.day = 10;
	S.player = { gold: 1000 };
	const o = { x: 0, z: 0, world: 1, built: ['tent', 'garden', 'palisade'], picked: 10 };
	assert.ok(op.canFound(o) && op.found(o));
	assert.equal(op.settlers(o, 10 + op.ARRIVAL_DAYS * 3), 3);
	assert.equal(op.settlers(o, 10 + 999), op.MAX_SETTLERS);
	assert.equal(op.levyDue(o, 15), op.settlers(o, 15) * op.LEVY_PER_HEAD * 5);
});
