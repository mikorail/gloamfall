import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { S } = await load('state');
const tree = await load('skilltree');
const { gainXp, maxMp } = await load('player');

const reset = () => {
	S.progression = tree.initProgression();
};

test('a level gives a perk point, and a deed gives one only once', () => {
	reset();
	const p = { cls: 'mage', lvl: 1, xp: 0, attrs: { str: 5, agi: 8, int: 10, end: 7 }, eq: {}, traits: [] };
	gainXp(p, 100000);
	assert.equal(S.progression.perkPoints, 2 + p.lvl - 1);
	const had = S.progression.perkPoints;
	tree.awardDeed(S.progression, 'Slew a thing');
	tree.awardDeed(S.progression, 'Slew a thing');
	assert.equal(S.progression.perkPoints, had + 1);
});

test('perks and prestige change the numbers', () => {
	reset();
	const p = { cls: 'mage', lvl: 5, attrs: { str: 5, agi: 8, int: 10, end: 7 }, eq: {}, traits: [] };
	const before = maxMp(p);
	tree.unlockPerk(S.progression, 'arc_1');
	assert.equal(maxMp(p), before + 25);
	S.progression.prestige = 'Netrunner-Ghost';
	assert.equal(maxMp(p), Math.round((before + 25) * 1.35));
	assert.equal(tree.boost.maxStamina(), 100);
	tree.unlockPerk(S.progression, 'van_1');
	assert.equal(tree.boost.maxStamina(), 120);
	tree.unlockPerk(S.progression, 'van_2');
	assert.equal(tree.boost.swingTime(), 1, 'both starting points are spent');
});
