// Moving water: rivers run along their channel and downhill, lakes only drift, banks are found.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const W = await load('water');
const WATER = 16;

/** a map w x h of land with water where `wet(x, y)` */
const map = (w, h, wet) => Array.from({ length: w * h }, (_, i) => (wet(i % w, Math.floor(i / w)) ? WATER : 0));
const isW = (k) => k === WATER;

test('a river runs one way along its channel, downhill', () => {
	const w = 40, h = 12;
	// a channel three tiles wide running east-west; the land falls to the east
	const t = map(w, h, (x, y) => y >= 4 && y <= 6);
	const f = W.waterField(t, w, h, isW, 0, 0, () => [1, 0]);
	for (let x = 2; x < w - 2; x++) {
		const [fx, fz] = W.currentAt(f, x + 0.5, 5.5);
		assert.ok(fx > 0.3, `flow east at ${x}: ${fx}`);
		assert.ok(Math.abs(fz) < 0.2);
	}
	const back = W.waterField(t, w, h, isW, 0, 0, () => [-1, 0]);
	assert.ok(W.currentAt(back, 20.5, 5.5)[0] < -0.3);
});

test('a bending river keeps its current running on round the bend', () => {
	const w = 30, h = 30;
	// an L: down the west side, then along the bottom
	const t = map(w, h, (x, y) => (x >= 4 && x <= 6 && y <= 24) || (y >= 22 && y <= 24 && x >= 4));
	const f = W.waterField(t, w, h, isW, 0, 0, () => [0, 1]);
	assert.ok(W.currentAt(f, 5.5, 8.5)[1] > 0.3, 'south down the arm');
	assert.ok(W.currentAt(f, 20.5, 23.5)[0] > 0.3, 'then east along the foot');
});

test('a wide lake only drifts, and banks are one step out', () => {
	const w = 30, h = 30;
	const t = map(w, h, (x, y) => x > 3 && x < 26 && y > 3 && y < 26);
	const f = W.waterField(t, w, h, isW);
	const [fx, fz] = W.currentAt(f, 15.5, 15.5);
	assert.ok(Math.hypot(fx, fz) < 0.2);
	assert.equal(f.dist[4 * w + 4], 1);
	assert.ok(f.dist[15 * w + 15] > 3);
	assert.deepEqual(W.currentAt(f, 1.5, 1.5), [0, 0]);
});
