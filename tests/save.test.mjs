import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { writeSave, readSave, autoSaves, restoreAuto } = await load('worldsave');
const { TexCache } = await load('lru');

test('a save comes back with its world put together again', async () => {
	const world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	assert.equal(await writeSave({ world, day: 4, clock: 600 }), true);
	const back = await readSave();
	assert.equal(back.day, 4);
	assert.deepEqual(back.world.settlements, JSON.parse(JSON.stringify(world.settlements)));
	assert.equal(back.world.cultures[0].voice.farewell[0], 'Go well.');
});

test('three mornings are kept, and an older one can be brought back', async () => {
	localStorage.removeItem('gloamfall.autos');
	const world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
	for (const day of [1, 2, 2, 3, 4]) await writeSave({ world, day, clock: 600, player: { name: 'T', lvl: 1 } });
	assert.deepEqual(autoSaves().map((a) => a.day), [4, 3, 2]);
	assert.equal(await restoreAuto(autoSaves()[2].key), true);
	assert.equal((await readSave()).day, 2);
});

test('the texture cache frees the one asked for least recently', () => {
	const freed = [];
	const tex = (n) => ({ dispose: () => freed.push(n) });
	const cache = new TexCache(2);
	cache.set('a', tex('a'));
	cache.set('b', tex('b'));
	cache.get('a');
	cache.set('c', tex('c'));
	assert.deepEqual(freed, ['b']);
	assert.ok(cache.get('a') && cache.get('c') && !cache.get('b'));
});
