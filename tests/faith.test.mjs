import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const faith = await load('faith');
const stories = await load('stories');
const { numeral } = await load('tongue');
const { importTongue } = await load('voices');

const reset = () => {
	S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	if (!S.world.religions.length) S.world.religions = [{ id: 1, name: 'Grove', deity: 'Kia', doctrine: 'grove' }];
	for (const s of S.world.settlements) s.religionId = S.world.religions[0].id;
	Object.assign(S, { quests: [], done: [], companions: [], tales: {}, favour: {}, sparedDay: undefined, times: {}, day: 1, progression: { perkPoints: 0 } });
	S.settlementId = S.world.settlements[0].id;
	S.player = { gold: 100, skills: { streetwise: 10 } };
	S.society = { bounty: 0 };
};
reset();

test('a faith minds the sins it names, and theft always', () => {
	reset();
	const f = S.world.religions[0];
	f.sins = ['killing in the grove', 'plucking the holy mistletoe in haste'];
	assert.match(faith.sin('felling'), /mistletoe/);
	assert.ok(faith.sin('theft'));
	assert.equal(faith.sin('drink'), null);
	assert.equal(faith.favourOf(), -16);
	faith.grace(-30);
	assert.equal(faith.curseMelee(), 0.85);
});

test('the beloved are spared by death once in thirty days', () => {
	reset();
	faith.grace(80);
	assert.equal(faith.deathSpared(), S.world.religions[0].deity);
	assert.equal(faith.deathSpared(), null);
	S.day += 30;
	assert.ok(faith.deathSpared());
});

test('a pilgrimage walked home raises favour', () => {
	reset();
	const q = faith.pilgrimage(S.world.settlements[0], S.world.religions[0]);
	assert.ok(q.stops.length);
	faith.pilgrimDone(q);
	assert.equal(faith.favourOf(), 30);
});

test('joining a secret creed costs favour and teaches something', () => {
	reset();
	let town;
	for (let seed = 1; !town && seed < 200; seed++) {
		S.world.seed = seed;
		town = S.world.settlements.find((s) => faith.cultIn(s));
	}
	assert.ok(town);
	let q = stories.startCult(town);
	q = stories.nextBeat(q);
	assert.ok(stories.isLastBeat(q));
	stories.choose(q, stories.cultTale(town).choices[1]);
	assert.equal(faith.favourOf(), -25);
	assert.equal(S.progression.perkPoints, 1);
});

test('sums are counted in their own words', () => {
	const w = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'X'];
	assert.equal(numeral(7, w), 'g');
	assert.equal(numeral(23, w), 'b X c');
	assert.equal(numeral(110, w), 'XX X');
	assert.equal(numeral(5000, w), null);
	const t = importTongue({ lang: { lexicon: [['ti', 'hall']], numerals: w }, material: { music: { instruments: ['bells'], scale: 'five' } } });
	assert.equal(t.words.hall, 'ti');
});
