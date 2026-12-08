import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const b = await load('battle');
const lairs = await load('lairs');
const dungeon = await load('dungeon');
const types = await load('types');

test('each weapon has its own trick', () => {
	assert.ok(b.moveOf('sword', 'slash', 1, false).sweep > 0);
	assert.ok(b.moveOf('mace', 'slash', 1, false).breaksShield);
	assert.ok(!b.moveOf('axe', 'slash', 1, false).breaksShield);
	assert.ok(b.moveOf('axe', 'chop', 0.2, false).dmg > 1);
	assert.ok(b.moveOf('dagger', 'thrust', 1, true).bleed > 0);
	assert.ok(b.moveOf('staff', 'slash', 1, false).mana > 0);
});

test('armed bands fill every part, beasts none', () => {
	const seen = new Set(Array.from({ length: 200 }, (_, i) => b.roleOf('bandit', `k${i}`)));
	for (const r of ['shield', 'archer', 'healer', 'brute', null]) assert.ok(seen.has(r), String(r));
	assert.equal(b.roleOf('rat', 'a'), null);
});

test('only the living and armed yield, and only when beaten', () => {
	const keys = Array.from({ length: 60 }, (_, i) => `k${i}`);
	assert.ok(keys.some((k) => b.yields('bandit', k, 1, 20, false)));
	assert.ok(!keys.some((k) => b.yields('bandit', k, 15, 20, false)));
	assert.ok(!keys.some((k) => b.yields('skeleton', k, 1, 20, false)));
	assert.ok(!keys.some((k) => b.yields('bandit', k, 1, 20, true)));
});

test('elements answer to water', () => {
	assert.ok(b.afterburn('shock', true).stun > 0);
	assert.equal(b.afterburn('shock', false).stun, 0);
	assert.ok(b.afterburn('fire', false).burn > 0);
	assert.equal(b.afterburn('fire', true).burn, 0);
});

test('emptied lairs fill again after a week', () => {
	const ents = Array.from({ length: 6 }, (_, i) => ({ i, kind: 'monster', x: i, y: 1, type: 'rat', level: 1 }));
	assert.equal(lairs.squatters(ents, 0, 3).length, 0);
	const moved = lairs.squatters(ents, 0, 8);
	assert.equal(moved.length, 3);
	assert.ok(moved.every((s) => s.ent.type !== 'rat' && s.key.startsWith('s1:0:')));
});

test('floors keep their riddles solvable and their extras in place', () => {
	const kinds = new Set();
	const shapes = new Set();
	for (let n = 0; n < 40; n++) {
		const def = { ...lairs.dailyDungeon(`2026-01-${n}`, 5), floors: 3 };
		const fd = dungeon.genDungeon(def, 0);
		shapes.add(fd.shape);
		if (fd.shaft !== undefined) assert.equal(fd.map.t[fd.shaft], types.T.ROPE);
		if (!fd.puzzle) continue;
		kinds.add(fd.puzzle.kind);
		assert.equal(fd.puzzle.stones.length, fd.puzzle.kind === 'plates' ? 2 : 3);
		if (fd.puzzle.kind === 'lights') assert.ok(!fd.puzzle.marks.every(Boolean));
	}
	assert.deepEqual([...kinds].sort(), ['lights', 'plates', 'runes']);
	for (const s of ['flooded', 'library', 'collapsing']) assert.ok(shapes.has(s), s);
});
