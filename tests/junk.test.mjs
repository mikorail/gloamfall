import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { isJunk, compare } = await load('items');

const sword = (lo, hi, more = {}) => ({ uid: 1, kind: 'weapon', slot: 'weapon', name: `Sword ${hi}`, value: hi, weight: 3, tier: 1, dmg: [lo, hi], speed: 0.5, ...more });

test('only plain gear no better than what is worn counts as junk', () => {
	const eq = { weapon: sword(5, 9) };
	assert.equal(isJunk(sword(2, 4), eq), true);
	assert.equal(isJunk(sword(8, 14), eq), false);
	assert.equal(isJunk(sword(2, 4, { fav: true }), eq), false);
	assert.equal(isJunk(sword(2, 4, { enchant: { bonusDmg: 3 } }), eq), false);
	assert.equal(isJunk(sword(2, 4), { weapon: null }), false);
	assert.match(compare(sword(8, 14), eq.weapon), /damage\/sec \+8/);
});
