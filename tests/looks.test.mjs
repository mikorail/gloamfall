// The look given to one individual: bands share a colour, upright figures carry kit, dungeons mark their own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const L = await load('liveries');
const tone = (name) => Number(name.split(':')[2]) >> 1;

test('a band shares one tone, and strangers do not all match', () => {
	const gang = Array.from({ length: 20 }, (_, i) => L.creatureLook('bandit', i * 7919, { band: 'dg:barrow' }));
	assert.equal(new Set(gang.map(tone)).size, 1);
	const loose = Array.from({ length: 20 }, (_, i) => L.creatureLook('bandit', i * 7919));
	assert.ok(new Set(loose.map(tone)).size > 2);
});

test('upright figures sometimes carry kit, beasts never do', () => {
	const men = Array.from({ length: 60 }, (_, i) => L.parseMarks(L.creatureLook('orc', i).split(':')[3]));
	assert.ok(men.some((m) => m.parts.length));
	assert.ok(men.every((m) => m.parts.length <= 2));
	const wolves = Array.from({ length: 60 }, (_, i) => L.parseMarks(L.creatureLook('wolf', i).split(':')[3]));
	assert.ok(wolves.every((m) => !m.parts.length));
});

test('a dungeon theme and the close-up size come through the name', () => {
	const m = L.parseMarks(L.creatureLook('skeleton', 3, { theme: 'crypt', hd: true }).split(':')[3]);
	assert.equal(m.theme, 'crypt');
	assert.ok(m.hd);
	assert.equal(L.creatureLook('rat_king_unknown', 1), 'rat_king_unknown');
});

test('runts and giants turn up, but rarely', () => {
	const sizes = Array.from({ length: 2000 }, (_, i) => L.girthOf(`k${i}`).tall);
	const giants = sizes.filter((t) => t > 1.15).length;
	const runts = sizes.filter((t) => t < 0.8).length;
	assert.ok(giants > 40 && giants < 200, `giants ${giants}`);
	assert.ok(runts > 50 && runts < 220, `runts ${runts}`);
});

test('bosses get their own painting by name first, then by dungeon theme', () => {
	assert.match(L.bossLook('Captain Blackfin', 'cave', 1), /^art:spr_boss_13:\d:hd$/);
	assert.match(L.bossLook('The Barrow King', 'crypt', 1), /^art:spr_boss_01:/);
	assert.match(L.bossLook('Mounted Dusk Knight (Field Boss)', null, 2), /^art:spr_boss_12:/);
	assert.equal(L.bossLook('Nameless', null, 1), null);
});
