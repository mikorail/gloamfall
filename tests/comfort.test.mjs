import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const keys = await load('keys');
const guide = await load('guide');
const saves = await load('saves');
const { refreshWorld } = await load('refresh');

const fresh = () => importRealmforgeWorld(JSON.stringify(tinyWorld()));

test('a rebound key does the job and the old one stops', () => {
	keys.resetKeys();
	keys.rebind('KeyE', 'KeyX');
	assert.equal(keys.translate('KeyX'), 'KeyE');
	assert.equal(keys.translate('KeyE'), null);
	assert.equal(keys.translate('KeyW'), 'KeyW');
	assert.equal(keys.translate('Escape'), 'Escape');
});

test('taking a key already in use swaps the two', () => {
	keys.resetKeys();
	keys.rebind('KeyE', 'KeyQ');
	assert.equal(keys.translate('KeyQ'), 'KeyE');
	assert.equal(keys.translate('KeyE'), 'KeyQ');
	keys.rebind('KeyE', 'KeyE');
	assert.equal(keys.translate('KeyQ'), 'KeyQ');
	keys.resetKeys();
});

test('arrows turn with the player, bearings do not', () => {
	assert.equal(guide.bearing(0, -5), 'north');
	assert.equal(guide.bearing(5, 0), 'east');
	assert.equal(guide.arrow(0, -5, 0), '↑');
	assert.equal(guide.arrow(5, 0, 0), '→');
	// facing east, what lies east is ahead
	assert.equal(guide.arrow(5, 0, -Math.PI / 2), '↑');
});

test('pinning follows a place and unpinning lets it go', () => {
	S.world = fresh();
	S.quests = [];
	S.pins = [];
	const town = S.world.settlements[1];
	assert.equal(guide.togglePin({ kind: 'settlement', id: town.id }), true);
	assert.equal(guide.currentGoal().name, town.name);
	assert.equal(guide.togglePin({ kind: 'settlement', id: town.id }), false);
	assert.equal(guide.currentGoal(), null);
});

test('refreshing adds what an older import lacked and keeps progress', () => {
	const bare = tinyWorld();
	delete bare.cultures[0].pack;
	const old = importRealmforgeWorld(JSON.stringify(bare));
	old.blobId = 'world:old';
	old.settlements[0].name = 'Renamed In Play';
	assert.equal(refreshWorld(old, fresh()), true);
	assert.equal(old.cultures[0].voice.farewell[0], 'Go well.');
	assert.equal(old.settlements[0].name, 'Renamed In Play');
	assert.equal(old.blobId, undefined);
	assert.equal(refreshWorld(old, { ...fresh(), seed: 1 }), false);
});

test('a slot gives the game back, and rubbish is refused', async () => {
	Object.assign(S, { world: fresh(), day: 9, quests: [] });
	S.player = { name: 'Tess', lvl: 3, inv: [], eq: {}, cls: 'warrior', attrs: { str: 10, agi: 10, int: 10, end: 10 } };
	assert.equal(await saves.saveSlot(1), true);
	assert.match(saves.slotLabel(1), /Tess/);
	S.day = 50;
	assert.equal(await saves.loadSlot(1), true);
	assert.equal(S.day, 9);
	assert.equal(await saves.adoptSave('{"hello":1}'), false);
	assert.equal(await saves.adoptSave('nonsense'), false);
	assert.equal(S.day, 9);
});
