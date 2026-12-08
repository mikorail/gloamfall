import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const world = () => importRealmforgeWorld(JSON.stringify(tinyWorld()));

test('living burgs become settlements and fallen ones become ruins', () => {
	const w = world();
	assert.deepEqual(w.settlements.map((s) => s.name).sort(), ['Aster', 'Birch']);
	assert.ok(w.dungeons.some((d) => d.name === 'Ruins of Cinder'));
});

test('population is read in thousands and the biggest place ranks highest', () => {
	const [city, village] = ['Aster', 'Birch'].map((n) => world().settlements.find((s) => s.name === n));
	assert.ok(city.pop > village.pop);
	assert.ok(city.pop >= 1000);
});

test('culture voices, faith lore and personal lines come across', () => {
	const w = world();
	assert.equal(w.cultures[0].voice.greet[0], 'Hail, {title} {name}, welcome to {town}.');
	assert.equal(w.religions[0].prayers.length, 1);
	assert.equal(w.people[0].quirk, 'Counts on fingers.');
});

test('a world without voice packs still imports', () => {
	const bare = tinyWorld();
	delete bare.cultures[0].pack;
	delete bare.religions[0].lore;
	assert.equal(importRealmforgeWorld(JSON.stringify(bare)).cultures[0].voice, undefined);
});

test('rubbish input is refused with an error', () => {
	assert.throws(() => importRealmforgeWorld('{"nope":1}'));
	assert.throws(() => importRealmforgeWorld('not json'));
});

test('an outlaw lair is held mostly by outlaws and regenerates the same', async () => {
	const { genDungeon } = await load('dungeon');
	const lair = world().dungeons.find((d) => d.id.startsWith('rf_o_'));
	const floor = genDungeon(lair, 0);
	const monsters = floor.ents.filter((e) => e.kind === 'monster' && !e.boss);
	assert.ok(monsters.filter((e) => e.type === 'bandit').length > monsters.length / 2);
	assert.deepEqual(genDungeon(lair, 0).ents, floor.ents);
});
