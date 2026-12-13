import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { FX, SKY_COUNT, skyAt, skyFor } = await load('skies');

test('hundreds of skies, every kind of life used', () => {
	assert.ok(SKY_COUNT > 500);
	const seen = new Set();
	for (let i = 0; i < SKY_COUNT; i++) for (const f of skyAt(i).fx) seen.add(f);
	assert.deepEqual([...seen].sort(), [...FX].sort());
});

test('a sky holds for a day in one place and changes with travel and time', () => {
	const at = (region, day) => skyFor({ seed: 7, region, day, climate: 'temperate', genre: 'fantasy' });
	assert.deepEqual(at('a', 1), at('a', 1));
	const names = new Set();
	for (let d = 0; d < 40; d++) names.add(at('a', d).name).add(at(`r${d}`, 1).name);
	assert.ok(names.size > 50);
});
