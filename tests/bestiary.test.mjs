import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { BESTIARY, dwellers, herdOf } = await load('bestiary');
const { RNG } = await load('rng');

test('every animal lives somewhere and has a whole body', () => {
	const names = new Set();
	for (const e of BESTIARY) {
		assert.ok(e.where.length, e.c.name);
		assert.ok(e.group[0] >= 1 && e.group[1] >= e.group[0], e.c.name);
		assert.ok(e.c.size > 0 && e.c.body.length === 3, e.c.name);
		assert.ok(!names.has(e.c.name), `twice: ${e.c.name}`);
		names.add(e.c.name);
	}
	assert.ok(BESTIARY.length >= 80);
});

test('towns, waters and every country have animals', () => {
	for (const h of ['town', 'farm', 'meadow', 'forest', 'jungle', 'savanna', 'taiga', 'moor', 'highland', 'frost', 'mire', 'ash', 'desert', 'crystal', 'fungal', 'deep']) assert.ok(dwellers(h).length, h);
	for (const h of ['river', 'lake', 'sea']) assert.ok(dwellers(h).some((e) => e.c.swim || e.c.plan === 'swimmer'), h);
	assert.ok(dwellers('sea').some((e) => e.c.name === 'whale'));
	assert.ok(dwellers('town').some((e) => e.c.name === 'house cat') && dwellers('town').some((e) => e.c.name === 'dog'));
});

test('genre sets how much is fabled or unearthly', () => {
	const own = [{ ...BESTIARY[0].c, name: 'own thing' }];
	const count = (genre) => {
		const rng = new RNG(5);
		const n = { own: 0, fabled: 0, real: 0 };
		for (let i = 0; i < 2000; i++) {
			const p = herdOf(rng, own, 'meadow', genre);
			if (p.c.name === 'own thing') n.own++;
			else if (p.c.fabled) n.fabled++;
			else n.real++;
		}
		return n;
	};
	const cosmic = count('cosmic');
	const fantasy = count('fantasy');
	const steam = count('steampunk');
	assert.ok(cosmic.own > fantasy.own);
	assert.ok(fantasy.fabled > steam.fabled);
	assert.ok(steam.real > steam.own);
});
