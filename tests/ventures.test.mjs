import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const story = await load('ventures/story');
const sur = await load('ventures/survival');
const farm = await load('ventures/husbandry');
const arc = await load('ventures/arcana');
const rep = await load('ventures/replay');
const { RNG } = await load('rng');

test('a neglected companion leaves or betrays; a lover stays', () => {
	const b = story.newBond();
	assert.equal(story.companionDay(b, 10, 0.9), 'grumbles');
	story.companionDay(b, 10, 0.9);
	assert.equal(story.companionDay(b, 10, 0.1), 'betrays');
	assert.equal(story.companionDay({ heart: 80, sour: 0, lover: true }, 0, 0), 'stays');
});

test('a hunt is three different places with a riddle naming each', () => {
	const spots = Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, name: `Town${i}`, x: i * 5, y: i, kind: 'town' }));
	const chain = story.huntChain(spots, 's0', 3);
	assert.equal(new Set(chain).size, 3);
	assert.ok(!chain.includes('s0'));
	assert.match(story.riddle(spots[0], spots[5], 1), /east.*begins with T/);
});

test('heist odds stay within bounds and improve with preparation', () => {
	assert.ok(story.alarmRisk('sewer', 'forged', true, 90, 0) >= 0.05);
	assert.ok(story.alarmRisk('front', 'picks', false, 0, 0) > story.alarmRisk('roof', 'draught', true, 30, 0));
});

test('cold bites less with warm gear and not at all indoors', () => {
	const e = { climate: 'frost', weather: 'Snow', night: true, outdoors: true, warmGear: false };
	assert.ok(sur.exposure(e).warmth < sur.exposure({ ...e, warmGear: true }).warmth);
	assert.ok(sur.exposure({ ...e, outdoors: false }).warmth > 0);
});

test('breeding keeps the species; fish and herds behave', () => {
	const a = { name: 'Bramble', species: 'wolf', spriteName: 'wolf', scale: 1, lvl: 3, maxHp: 40, dmg: [3, 7] };
	const young = farm.breed(a, { ...a, name: 'Thorn' }, new RNG(1));
	assert.equal(young.species, 'wolf');
	assert.ok(young.maxHp > 0 && young.name.length > 2);
	const herd = { kind: 'goats', count: 3, fed: 0 };
	farm.herdDay(herd, 0.1);
	assert.equal(herd.count, 2);
});

test('a spell can be pushed only so far', () => {
	let s = { id: 'x', name: 'Bolt', effect: 'damage', target: 'bolt', element: 'fire', power: 10, duration: 0, cost: 10 };
	for (let i = 0; i < 40; i++) s = arc.twist(s, 'power') ?? s;
	assert.ok(s.power >= 90 && s.power < 130);
	assert.equal(arc.twist(s, 'duration'), null);
});

test('scores keep the best ten and stones name the dead', () => {
	let list = [];
	for (let i = 0; i < 14; i++) list = rep.keepScore(list, { seed: i, score: i, day: 1 });
	assert.equal(list.length, 10);
	assert.equal(list[0].score, 13);
	assert.match(rep.epitaphs(1, 'Ash', [], ['Ana Vane'])[0], /^Ana Vane of Ash, \d+–\d+\. .+\.$/);
});
