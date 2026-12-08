// Paper dolls: townsfolk put together from part paintings.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const D = await load('doll');

test('one people and trade can come out as thousands of people', () => {
	assert.ok(D.dollCount('human', 'villager') > 100000);
	assert.ok(D.dollCount('orc', 'guard') > 1000);
	const many = new Set(Array.from({ length: 500 }, (_, i) => D.dollKey('human', 'villager', 1, i * 7919)));
	assert.ok(many.size > 450);
});

test('a name reads back into the parts it names, within the part files', () => {
	for (let i = 0; i < 300; i++) {
		const p = D.parseDoll(D.dollKey(D.DOLL_PEOPLES[i % D.DOLL_PEOPLES.length], 'merchant', i % 3, i * 31));
		assert.ok(p.head >= 1 && p.head <= D.DOLL_PARTS.head);
		assert.ok(p.body >= 1 && p.body <= D.DOLL_PARTS.body);
		assert.ok(p.legs >= 1 && p.legs <= D.DOLL_PARTS.legs);
		assert.ok(p.item >= 0 && p.item <= D.DOLL_PARTS.item);
		assert.equal(p.age, i % 3);
	}
});

test('children carry nothing, a town tone is kept, peoples without heads get none', () => {
	assert.equal(D.parseDoll(D.dollKey('elf', 'villager', 0, 5)).item, 0);
	const guards = Array.from({ length: 20 }, (_, i) => D.parseDoll(D.dollKey('dwarf', 'guard', 1, i, 1, 3)).bodyTone);
	assert.ok(guards.every((t) => t === 3));
	assert.equal(D.dollKey('merfolk', 'villager', 1, 1), null);
});
