// Painted skies: weather crossfades the day paintings, places choose their night, strange skies stay unpainted.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const K = await load('sky');
const place = (o) => ({ plain: false, ash: false, frost: false, strange: false, cover: 0.2, ...o });

test('clear to clouded to overcast as cover rises', () => {
	assert.equal(K.skyPaintings(place({ cover: 0 })).dayA, 'day-clear');
	const mid = K.skyPaintings(place({ cover: 0.6 }));
	assert.deepEqual([mid.dayA, mid.dayB], ['day-clouds', 'overcast']);
	assert.equal(K.skyPaintings(place({ cover: 1 })).mix, 1);
	assert.equal(K.skyPaintings(place({ cover: 0.95 })).dusk, 'overcast');
});

test('places pick their own skies', () => {
	assert.equal(K.skyPaintings(place({ frost: true })).night, 'aurora');
	assert.equal(K.skyPaintings(place({ strange: true, frost: true })).night, 'nebula');
	assert.equal(K.skyPaintings(place({ ash: true })).dayA, 'ash');
	assert.equal(K.skyPaintings(place({ plain: true })), null);
	for (const n of ['day-clear', 'day-clouds', 'overcast', 'dusk', 'night', 'aurora', 'ash', 'nebula']) assert.ok(K.SKIES.includes(n));
});
