// Painted flora: species choose trunk, crown and plant paintings by habit, the same wherever they grow.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const F = await load('flora');
const G = await load('genesis');
const LOOKS = ['meadow', 'forest', 'jungle', 'savanna', 'taiga', 'moor', 'highland', 'frost', 'mire', 'ash', 'desert', 'crystal', 'fungal'];

test('every species of every landscape gets paintings within the sheets', () => {
	for (const look of LOOKS)
		for (const seed of [1, 77, 4242]) {
			const g = G.genomeOf(seed, look);
			for (const sp of g.flora) {
				const t = F.paintedTree(sp);
				assert.ok(sp.habit && typeof sp.leaf === 'number');
				assert.ok(t.trunk ? t.trunk <= F.FLORA_PARTS && t.crown <= F.FLORA_PARTS : t.solo >= 1 && t.solo <= F.FLORA_PARTS);
				assert.ok(t.height >= 1.3 && t.height <= 3.4);
			}
			for (const sp of g.cover) {
				const p = F.paintedPlant(sp);
				assert.ok(p.plant >= 1 && p.plant <= F.FLORA_PARTS);
			}
		}
});

test('a species is painted the same each time, and fungal woods grow mushrooms', () => {
	const g = G.genomeOf(9, 'fungal');
	for (const sp of g.flora) assert.deepEqual(F.paintedTree(sp), F.paintedTree(sp));
	assert.ok(g.flora.some((sp) => F.paintedTree(sp).crown === 9));
});

test('stones are painted by their form, and only veined ones can be geodes', () => {
	for (const look of LOOKS)
		for (const seed of [3, 91]) {
			for (const sp of G.genomeOf(seed, look).stones) {
				const r = F.paintedStone(sp);
				assert.ok(r.rock >= 1 && r.rock <= F.FLORA_PARTS);
				if (r.rock === 16) assert.ok(sp.veined);
				assert.equal(typeof r.tint, 'number');
			}
		}
});
