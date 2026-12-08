import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { S } = await load('state');
const speech = await load('speech');

S.world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
S.settlementId = S.world.settlements.find((s) => s.name === 'Aster').id;
S.player = { name: 'Tess' };
S.day = 1;
S.clock = 600;
S.npcMem = {};
S.society = { bounty: 0 };
S.worldSim = { genre: 'fantasy', disasters: [], hunters: [] };
S.mainAct = 0;

test('no line is ever shown with a blank left unfilled', () => {
	const person = S.world.people[0];
	const npc = { id: 'n1', name: person.name, role: 'inn', person };
	const lines = [speech.greet(npc), speech.farewell(npc), speech.bark('market', 1), ...speech.gossipPair(2)];
	const walk = (topic, depth) => {
		const reply = topic.say();
		lines.push(reply.line);
		if (depth < 3) for (const next of reply.next ?? []) if (!/else\?$/.test(next.label)) walk(next, depth + 1);
	};
	for (const t of speech.rootTopics(npc)) walk(t, 0);
	for (const line of lines) assert.doesNotMatch(line, /[{}]|undefined|NaN/, line);
});
