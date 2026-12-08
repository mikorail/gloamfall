import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const saga = await load('saga');
const jobs = await load('jobs');
const stories = await load('stories');

const reset = () => {
	S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	Object.assign(S, { quests: [], done: [], companions: [], tales: {}, saga: undefined, times: {}, passes: {}, day: 1, mainAct: 0 });
	S.player = { name: 'T', lvl: 3, kills: 4, gold: 100, skills: { streetwise: 10 } };
	S.society = { bounty: 0 };
	S.sandboxPlus = { legends: [] };
};
reset();

test('the foe grows only while a begun story is left alone', () => {
	reset();
	S.day = 100;
	assert.equal(saga.villainStage(), 0, 'not begun');
	saga.storyMoved();
	S.day += 25;
	assert.equal(saga.villainStage(), 2);
	assert.equal(saga.tickSaga().length, 1);
	assert.equal(saga.tickSaga().length, 0, 'told once');
	saga.storyMoved();
	assert.equal(saga.villainMight(), 1);
});

test('every chapter has a title and names the place', () => {
	reset();
	for (const act of [1, 2, 3, 4, 5]) {
		const c = saga.chapter(act, 'Mossgrave Crypt');
		assert.ok(c.title && c.desc.includes('Mossgrave Crypt'), c.desc);
	}
});

test('a relic left too long goes to the rival', () => {
	reset();
	S.quests.push({ id: 'x', kind: 'retrieve', title: 'Recover the cup', have: 0, need: 1, done: false });
	saga.tickSaga();
	S.day = S.quests[0].due + 1;
	assert.match(saga.tickSaga()[0].text, /got there first/);
	assert.equal(S.quests.length, 0);
	assert.equal(saga.saga().rivalWins, 1);
});

test('the two witnesses in a killing clear everyone but the killer', () => {
	reset();
	for (let seed = 0; seed < 30; seed++) {
		const q = jobs.makeJob('murder', `m${seed}`, S.world.settlements[0], seed);
		S.quests = [q];
		jobs.takeClue(q, 'a');
		jobs.takeClue(q, 'b');
		const left = q.suspects.filter((s) => !q.clues.some((c) => c.startsWith(`${s.name} was at`)));
		assert.deepEqual(left.map((s) => s.guilty), [true]);
		assert.equal(new Set(q.suspects.map((s) => s.alibi)).size, 3);
	}
});

test('a realm can be served to the end, and swearing to it ends its tolls', () => {
	reset();
	const realm = S.world.states[0];
	const town = S.world.settlements[0];
	let q = stories.startRealm(town, realm.id);
	assert.ok(q);
	assert.equal(stories.realmOpen(realm.id), false);
	for (let step = 1; step < 3; step++) q = stories.nextBeat(q);
	assert.ok(stories.isLastBeat(q));
	stories.choose(q, stories.realmTale(realm.id).choices[0]);
	assert.ok(S.passes[realm.id] > 5000);
	assert.ok(saga.lifeStory().some((l) => l.includes(`Sworn friend of ${realm.name}`)));
});
