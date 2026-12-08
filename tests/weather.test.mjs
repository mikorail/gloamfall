import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { weatherAt, WEATHER } = await load('weather');

const tally = (climate, season, place = {}, hours = [3, 8, 12, 16, 22]) => {
	const seen = new Set();
	for (let day = 0; day < 200; day++) for (const h of hours) seen.add(weatherAt(7, day, h * 60, climate, season, place).kind);
	return seen;
};

test('every weather has a look and a label', () => {
	for (const [k, w] of Object.entries(WEATHER)) {
		assert.equal(w.kind, k);
		assert.ok(w.label && w.look.far > 0 && w.look.far <= 1, k);
	}
});

test('climates bring their own weather', () => {
	const desert = tally('desert', 'Summer');
	assert.ok(desert.has('sandstorm') && desert.has('dust') && desert.has('heatwave'));
	assert.ok(!desert.has('snow') && !desert.has('rain'));
	const ash = tally('ash', 'Summer');
	assert.ok(ash.has('firestorm') && ash.has('ashfall'));
	const frost = tally('frost', 'Summer');
	assert.ok(frost.has('blizzard') && frost.has('fog'));
	assert.ok(tally('mire', 'Spring').has('fog'));
});

test('the world colours the weather', () => {
	const blood = tally('temperate', 'Summer', { phase: 'bloodMoon' });
	assert.ok(blood.has('bloodrain') && !blood.has('rain'));
	const smoky = tally('temperate', 'Summer', { genre: 'cyberpunk' });
	assert.ok(smoky.has('acidrain') && smoky.has('smog'));
	assert.ok(tally('mire', 'Summer', { look: 'fungal' }).has('spores'));
	assert.ok(tally('temperate', 'Summer', { genre: 'cosmic' }).has('starfall'));
	// heat only by day
	for (let day = 0; day < 200; day++) assert.notEqual(weatherAt(7, day, 2 * 60, 'desert', 'Summer').kind, 'heatwave');
});
