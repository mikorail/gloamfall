import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const f = await load('feel');
const { T } = await load('types');

test('a blow draws back before it goes in, and ends at rest', () => {
	assert.ok(f.lunge(f.LUNGE_TIME * 0.85) < 0);
	assert.ok(f.lunge(f.LUNGE_TIME * 0.3) > 0.8);
	assert.equal(f.lunge(0), 0);
});

test('the slain end up flat and gone', () => {
	assert.equal(f.fall(f.FALL_TIME, 1).rot, 0);
	const down = f.fall(0, 1);
	assert.ok(down.rot > 1.3 && down.fade === 0);
});

test('only walkers leave the ground', () => {
	assert.equal(f.gait(1, false).dy, 0);
	assert.ok(f.gait(1, true).dy > 0);
});

test('floors sound as they are', () => {
	assert.equal(f.surfaceOf(T.WATER, false), 'water');
	assert.equal(f.surfaceOf(T.FLOOR, true), 'wood');
	assert.equal(f.surfaceOf(T.FLOOR, false), 'stone');
});

test('the portrait finds the head', () => {
	const w = 64;
	const alpha = new Uint8Array(w * w);
	for (let y = 10; y < 60; y++) for (let x = 20; x < 36; x++) alpha[y * w + x] = 255;
	const box = f.headBox(alpha, w, w);
	assert.equal(box.size, 23);
	assert.ok(box.y <= 10 && Math.abs(box.x + box.size / 2 - 27.5) <= 1);
});
