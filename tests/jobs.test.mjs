import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const jobs = await load('jobs');

const reset = () => {
	S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	S.quests = [];
	S.done = [];
	S.companions = [];
	S.player = { gold: 100, skills: { streetwise: 10 } };
	S.society = { bounty: 0 };
};
reset();
const aster = () => S.world.settlements.find((s) => s.name === 'Aster');
const birch = () => S.world.settlements.find((s) => s.name === 'Birch');

test('a parcel is delivered on reaching the town', () => {
	reset();
	const q = jobs.makeJob('delivery', 'a', aster(), 3);
	jobs.acceptJob(q);
	jobs.arriveWithJobs(birch().id);
	assert.equal(q.done, true);
});

test('a searched smuggler loses the job and gains a bounty', () => {
	reset();
	jobs.acceptJob(jobs.makeJob('smuggle', 'b', aster(), 3));
	jobs.arriveWithJobs(birch().id, () => 0);
	assert.equal(S.quests.length, 0);
	assert.ok(S.society.bounty > 0);
});

test('an escorted client joins, arrives and leaves', () => {
	reset();
	const q = jobs.makeJob('escort', 'c', aster(), 3);
	jobs.acceptJob(q);
	assert.equal(S.companions.length, 1);
	jobs.arriveWithJobs(birch().id);
	assert.equal(q.done, true);
	assert.equal(S.companions.length, 0);
});

test('two clues single out exactly one suspect', () => {
	for (let seed = 0; seed < 200; seed++) {
		const q = jobs.makeJob('case', 'd', aster(), seed);
		const guilty = q.suspects.filter((s) => s.guilty);
		assert.equal(guilty.length, 1);
		const fits = q.suspects.filter((s) => s.mark === guilty[0].mark && s.haunt === guilty[0].haunt);
		assert.equal(fits.length, 1, JSON.stringify(q.suspects));
	}
});

test('each witness helps once, and a wrong accusation ends the case', () => {
	reset();
	const q = jobs.makeJob('case', 'e', aster(), 5);
	jobs.acceptJob(q);
	jobs.takeClue(q, 'n1');
	assert.equal(jobs.openCases(aster().id, 'n1').length, 0);
	assert.equal(jobs.openCases(aster().id, 'n2').length, 1);
	assert.equal(jobs.accuse(q, q.suspects.find((s) => !s.guilty)), false);
	assert.equal(S.quests.length, 0);
});

test('notices repeat within a day and drop what was taken', () => {
	reset();
	const first = jobs.notices(aster(), 4);
	assert.deepEqual(jobs.notices(aster(), 4).map((q) => q.title), first.map((q) => q.title));
	jobs.acceptJob(first[0]);
	assert.ok(!jobs.notices(aster(), 4).some((q) => q.id === first[0].id));
});

test('a lair is hunted only once', () => {
	reset();
	const q = jobs.makeJob('hunt', 'h1', aster(), 1);
	jobs.acceptJob(q);
	jobs.bossSlain(q.dungeon);
	S.quests = [];
	for (let seed = 0; seed < 60; seed++) assert.notEqual(jobs.makeJob('hunt', `h${seed}`, aster(), seed)?.dungeon, q.dungeon);
});

test('a cull only asks for monsters that live in that dungeon', async () => {
	const { MONSTERS } = await load('monsters');
	reset();
	for (let seed = 0; seed < 100; seed++) {
		const q = jobs.makeJob('cull', 'c', aster(), seed);
		const d = S.world.dungeons.find((x) => x.id === q.dungeon);
		assert.ok(MONSTERS[q.target].minL <= (d.diff - 1) * 2 + d.floors - 1 || d.bossType === 'bandit', `${q.target} in ${d.name}`);
	}
});
