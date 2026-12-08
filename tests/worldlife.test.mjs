import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const life = await load('worldlife');
const { findPath, errandAt } = await load('routine');
const { freeze } = await load('seasons');
const { T } = await load('types');

/** two realms at war, a few tiles apart */
function atWar() {
	const raw = tinyWorld();
	raw.states = [
		{ id: 1, name: 'Asterlund', culture: 1, religion: 1, alive: true, wars: [2] },
		{ id: 2, name: 'Birchmark', culture: 1, religion: 1, alive: true, wars: [1] },
	];
	raw.burgs[1].state = 2;
	raw.burgs.push({ id: 4, name: 'Dale', kind: 'Town', layer: 'surface', state: 2, culture: 1, pop: 4, alive: true, p: 47 });
	S.world = importRealmforgeWorld(JSON.stringify(raw));
	S.times = {};
	S.day = 1;
	S.settlementId = S.world.settlements[0].id;
	S.worldSim = { disasters: [] };
	S.livingWorld = { economy: { priceIndex: 1 } };
}

test('war lays sieges, takes towns and leaves the world itself untouched', () => {
	atWar();
	const before = JSON.stringify(S.world);
	let sieges = 0;
	for (S.day = 1; S.day <= 300; S.day++) {
		life.tickTimes();
		sieges = Math.max(sieges, life.times().fronts.length);
	}
	assert.ok(sieges > 0, 'no siege ever started');
	assert.ok(Object.keys(life.times().taken).length > 0, 'no town ever fell');
	assert.ok(life.times().news.length > 0 && life.times().news.length <= 60);
	assert.equal(JSON.stringify(S.world), before);
});

test('the same days make the same history, and each day counts once', () => {
	const run = () => {
		atWar();
		for (S.day = 1; S.day <= 80; S.day++) life.tickTimes();
		return JSON.stringify(life.times());
	};
	const first = run();
	assert.equal(run(), first);
	S.day -= 1;
	assert.deepEqual(life.tickTimes(), []);
});

test('word takes days to travel, and a besieged market is dear', () => {
	atWar();
	const here = S.world.settlements[0];
	life.times().news.push({ day: 1, x: here.x + 70, y: here.y, text: 'Far news.' });
	assert.deepEqual(life.tidingsAt(here), []);
	S.day = 11;
	assert.deepEqual(life.tidingsAt(here), ['Far news.']);
	assert.equal(life.marketAt(here).factor, 1);
	life.times().fronts.push({ id: 'f', attacker: 2, defender: 1, target: here.id, progress: 20, since: 11 });
	assert.ok(life.marketAt(here).factor > 1.3);
});

test('deeds are known nearby, and only great ones far off', () => {
	atWar();
	const [a] = S.world.settlements;
	const far = { ...a, id: 'far', x: a.x + 14 };
	life.recordDeed(a.id, 'did a small thing', 1);
	S.day = 20;
	assert.equal(life.renownAt(a).score, 1);
	assert.equal(life.renownAt(far).score, 0);
	life.recordDeed(a.id, 'did a great thing', 6);
	S.day = 30;
	assert.equal(life.renownAt(far).score, 6);
});

test('walks go round walls, and give up when there is no way', () => {
	const w = 5;
	const wall = new Set([2, 7, 12, 17]);
	const path = findPath(w, 5, (i) => !wall.has(i), 0, 4);
	assert.ok(path.length > 4);
	assert.deepEqual(path.at(-1), [4.5, 0.5]);
	wall.add(22);
	assert.deepEqual(findPath(w, 5, (i) => !wall.has(i), 0, 4), []);
});

test('the day has its errands', () => {
	assert.equal(errandAt(10, 'a'), 'work');
	assert.equal(errandAt(13, 'a'), 'market');
	assert.equal(errandAt(20, 'a'), 'inn');
	assert.equal(errandAt(2, 'a'), 'home');
});

test('only winter in cold country freezes water', () => {
	const map = () => ({ t: [T.WATER, T.GRASS] });
	assert.equal(freeze(map(), 'frost', 'Summer'), 0);
	assert.equal(freeze(map(), 'desert', 'Winter'), 0);
	const m = map();
	assert.equal(freeze(m, 'temperate', 'Winter'), 1);
	assert.equal(m.t[0], T.ICE);
});
