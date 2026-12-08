import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const stories = await load('stories');

const reset = () => {
	S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	S.quests = [];
	S.done = [];
	S.companions = [];
	S.tales = {};
	S.day = 1;
	S.player = { gold: 100, skills: { streetwise: 10 } };
	S.society = { bounty: 0 };
};
reset();
const aster = () => S.world.settlements.find((s) => s.name === 'Aster');

test('every story can be walked through its three beats', () => {
	for (const tale of stories.TALES) {
		reset();
		for (let i = 0; i < tale.beats.length; i++) {
			const q = stories.beatJob(aster(), tale, i);
			assert.ok(q, `${tale.id} beat ${i}`);
			assert.equal(stories.isLastBeat(q), i === tale.beats.length - 1);
		}
	}
});

test('a story is offered once, and paying a beat brings the next', () => {
	reset();
	const first = stories.startTale(aster());
	assert.equal(stories.taleOpen(aster()), false);
	const second = stories.nextBeat(first);
	assert.equal(second.tale.step, 1);
});

test('the ending is remembered and changes the pay', () => {
	reset();
	const tale = stories.taleOf(aster());
	const q = stories.beatJob(aster(), tale, 2);
	const pay = q.rewardGold;
	stories.choose(q, tale.choices[1]);
	assert.equal(S.tales[aster().id], 'coin');
	assert.ok(q.rewardGold > pay);
});
