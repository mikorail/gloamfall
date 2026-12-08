import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const law = await load('lawcraft');

function reset() {
	const raw = tinyWorld();
	raw.states = [
		{ id: 1, name: 'Asterlund', culture: 1, religion: 1, alive: true, wars: [], relations: { 2: -80, 3: 10 } },
		{ id: 2, name: 'Birchmark', culture: 1, religion: 1, alive: true, wars: [] },
	];
	raw.burgs[1].state = 2;
	raw.burgs[1].p = 56;
	raw.cultures[0].pack.material.tradeGoods = [{ name: 'wool', kind: 'cloth', value: 100 }];
	raw.cultures[0].pack.customs.law = { judge: 'the reeve', entries: [{ crime: 'theft', punish: 'exile', note: 'Out.' }, { crime: 'assault', punish: 'hang' }] };
	raw.cultures[0].pack.customs.taboos = [{ act: 'public_anger', text: 'No shouting.', severity: 3, rebuke: 'Hush.' }];
	S.world = importRealmforgeWorld(JSON.stringify(raw));
	Object.assign(S, { day: 1, times: {}, offences: [], banished: {}, passes: {}, lastRealm: undefined, settlementId: S.world.settlements[0].id });
	S.player = { gold: 100 };
	S.society = { regionRep: {}, bounty: 0 };
	S.worldSim = { disasters: [] };
	S.livingWorld = { economy: { priceIndex: 1 } };
}
reset();
const a = () => S.world.settlements.find((s) => s.name === 'Aster');
const b = () => S.world.settlements.find((s) => s.name === 'Birch');

test('goods never turn a profit where they were bought, but do far away', () => {
	reset();
	const [wool] = law.goodsOf(a());
	for (S.day = 1; S.day < 60; S.day++) {
		const key = law.cargoKey(wool, a());
		assert.ok(law.sellPrice(key, a()) < law.buyPrice(wool, a()));
	}
	S.day = 1;
	const far = { ...a(), id: 'far', x: a().x + 40 };
	assert.ok(law.sellPrice(law.cargoKey(wool, a()), far) > law.buyPrice(wool, a()));
});

test('the sentence follows local law, with harsh penalties served as time', () => {
	reset();
	const culture = S.world.cultures[0];
	assert.equal(law.sentenceFor('theft', 90, culture).kind, 'exile');
	assert.equal(law.sentenceFor('assault', 90, culture).kind, 'gaol');
	assert.equal(law.sentenceFor('trespass', 90, culture).kind, 'fine');
});

test('exile lasts its days', () => {
	reset();
	law.banish(a().id, 3);
	assert.ok(law.banishedFrom(a().id));
	S.day = 5;
	assert.ok(!law.banishedFrom(a().id));
});

test('a taboo costs standing once a day', () => {
	reset();
	assert.match(law.breakTaboo('public_anger'), /Hush/);
	assert.equal(law.breakTaboo('public_anger'), null);
	assert.equal(S.society.regionRep[a().region], -9);
	assert.equal(law.breakTaboo('stare'), null);
});

test('crossing from an enemy realm costs a toll unless a pass is held', () => {
	reset();
	assert.equal(law.crossBorder(b()), null);
	assert.match(law.crossBorder(a()), /toll/);
	assert.ok(S.player.gold < 100);
	law.crossBorder(b());
	S.passes = { 1: 30 };
	assert.equal(law.crossBorder(a()), null);
});
