import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const life = await load('culturelife');
const { generateWorldBooks } = await load('books');
const { playTable, styleOf } = await load('games');

S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
S.settlementId = S.world.settlements.find((s) => s.name === 'Aster').id;
S.day = 1;
const culture = S.world.cultures[0];

test('dishes come to table with a usable food kind', () => {
	const [pie] = life.localDishes(culture);
	assert.equal(pie.item.name, 'Aster pie');
	assert.equal(pie.item.foodTag, 'hearty');
});

test('each phrase is learned once and earns a small discount', () => {
	assert.equal(life.phraseDiscount(culture), 0);
	assert.equal(life.learnPhrase(culture).gloss, 'Good day.');
	assert.equal(life.learnPhrase(culture), null);
	assert.ok(life.phraseDiscount(culture) > 0 && life.phraseDiscount(culture) <= 0.15);
});

test('local writing and scripture are on the library shelves', () => {
	const titles = generateWorldBooks(S.world, culture.id, S.world.religions[0].id).map((b) => b.title);
	assert.ok(titles.includes('Of Aster') && titles.includes('Wick Book'));
});

test('a rite is held on some days and not others', () => {
	const town = life.localTown();
	const days = Array.from({ length: 60 }, (_, i) => ((S.day = i + 1), life.riteToday(town)));
	assert.ok(days.some(Boolean) && days.some((d) => !d));
	S.day = 1;
});

test('table games win or lose exactly the wager', () => {
	assert.equal(styleOf('Nine dice', ''), 'dice');
	assert.equal(styleOf('Card tricks', ''), 'cards');
	for (const style of ['dice', 'cards', 'tiles']) {
		for (let i = 0; i < 50; i++) assert.equal(Math.abs(playTable(style, 10, 20).delta), 10);
	}
});
