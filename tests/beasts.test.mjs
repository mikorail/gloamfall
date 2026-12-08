import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { load } from './load.mjs';

const { S } = await load('state');
const pets = await load('pets');
const { Fauna } = await load('fauna');
const { genomeOf } = await load('genesis');
const { T } = await load('types');

const pet = () => ({ id: 'p', name: 'Tamed ox', species: 'ox', spriteName: 'x', scale: 1, lvl: 1, hp: 10, maxHp: 30, dmg: [10, 10], fedDay: 1 });

test('an unfed beast hits half as hard until fed', () => {
	S.player = { inv: [{ kind: 'dish', name: 'pie' }] };
	const p = pet();
	S.day = 2;
	assert.equal(pets.petDamage(p), 10);
	S.day = 8;
	assert.equal(pets.petDamage(p), 5);
	assert.equal(pets.feedPet(p), 'pie');
	assert.equal(pets.petDamage(p), 10);
	assert.equal(p.hp, 30);
	assert.equal(pets.feedPet(p), null);
});

test('beasts grow by fighting', () => {
	const p = pet();
	assert.equal(pets.petGains(p, 15), null);
	assert.match(pets.petGains(p, 30), /level 2/);
	assert.ok(p.maxHp > 30 && p.dmg[0] > 10);
});

test('herds bring young and nests, hunters eat, and nothing breaks over time', () => {
	const map = { w: 64, h: 64, t: new Array(64 * 64).fill(T.GRASS) };
	const fauna = new Fauna(new THREE.Scene());
	const seen = { young: 0, nests: 0, hunters: 0, eaten: 0 };
	for (let seed = 1; seed <= 25; seed++) {
		S.day = 1;
		fauna.spawn(map, genomeOf(seed, 'meadow'), seed, 7, () => 0);
		seen.young += fauna.animals.filter((a) => a.parent).length;
		seen.nests += fauna.nests.length;
		seen.hunters += fauna.animals.filter((a) => a.hunter).length;
		const before = fauna.animals.length;
		for (let f = 0; f < 600; f++) fauna.update(0.1, -50, -50);
		seen.eaten += before - fauna.animals.length;
		assert.ok(fauna.animals.every((a) => Number.isFinite(a.x) && Number.isFinite(a.z)));
		if (fauna.nests.length) {
			const n = fauna.nests.length;
			fauna.takeNest(fauna.nests[0]);
			assert.equal(fauna.nests.length, n - 1);
		}
	}
	for (const [what, count] of Object.entries(seen)) assert.ok(count > 0, `no ${what}`);
});
