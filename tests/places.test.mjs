import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tinyWorld } from './fixture.mjs';
import { load } from './load.mjs';

const { importRealmforgeWorld } = await load('realmforge');
const { genDungeon } = await load('dungeon');
const { T, isSolid } = await load('types');
const { S } = await load('state');
const { pastOf } = await load('ruins');
const craft = await load('crafting');
const posts = await load('outposts');
const perks = await load('perks');
const tactics = await load('tactics');

const world = importRealmforgeWorld(JSON.stringify(tinyWorld()));
const defs = ['crypt', 'cave', 'ruin', 'water', 'fire', 'ice'].flatMap((theme) => [0, 1, 2, 3].map((i) => ({ id: `t_${theme}_${i}`, name: 'x', theme, diff: 2, floors: 3, blurb: '' })));

/** tiles that can be walked to from the entrance, ignoring doors and gates */
function reach(data) {
	const { w, h, t } = data.map;
	const shut = new Set([T.WALL, T.STATUE, T.PILLAR, T.BOOKSHELF, T.BANNER, T.CRYSTAL, T.HEDGE, T.RUNESTONE, T.TORCH].filter(isSolid));
	shut.add(T.WALL);
	const seen = new Set([data.up.y * w + data.up.x]);
	for (const at of seen) for (const n of [at - 1, at + 1, at - w, at + w]) if (n >= 0 && n < w * h && !shut.has(t[n])) seen.add(n);
	return seen;
}

test('set pieces never cut off a monster, chest or stair', () => {
	let puzzles = 0;
	let guards = 0;
	for (const def of defs) {
		for (let floor = 0; floor < def.floors; floor++) {
			const data = genDungeon(def, floor, 'norse');
			const open = reach(data);
			const { w } = data.map;
			// secret alcoves are shut until found
			for (const e of data.ents) if (e.kind === 'monster') assert.ok(open.has(e.y * w + e.x), `${def.id}:${floor} monster ${e.i}`);
			if (data.down) assert.ok(open.has(data.down.y * w + data.down.x), `${def.id}:${floor} stair`);
			data.ents.forEach((e, i) => assert.equal(e.i, i));
			if (data.puzzle) {
				puzzles++;
				if (data.puzzle.kind === 'runes') assert.deepEqual([...data.puzzle.marks].sort(), [1, 2, 3]);
				assert.ok(open.has(data.puzzle.chest.y * w + data.puzzle.chest.x));
			}
			guards += data.ents.filter((e) => e.elite).length;
		}
	}
	assert.ok(puzzles > 10 && guards > 20, `${puzzles} puzzles, ${guards} guards`);
});

test('a fallen town remembers its chronicle', () => {
	const raw = tinyWorld();
	raw.events.push({ y: 9, kind: 'fall', text: 'Cinder burned to the ground.', p: 90, st: 1 });
	S.world = importRealmforgeWorld(JSON.stringify(raw));
	assert.ok(pastOf(S.world.dungeons.find((d) => d.name === 'Ruins of Cinder')).some((l) => l.includes('Cinder burned')));
});

test('crafting uses up exactly what a recipe asks', () => {
	S.player = { inv: [craft.part('bone'), craft.part('bone'), craft.part('hide')], arrows: 0, lockpicks: 0 };
	const arrows = craft.RECIPES.find((r) => r.id === 'arrows');
	assert.ok(craft.craft(arrows));
	assert.equal(S.player.arrows, 12);
	assert.equal(S.player.inv.length, 2);
	assert.equal(craft.craft(craft.RECIPES.find((r) => r.id === 'knife')), false);
	assert.equal(S.player.inv.length, 2);
});

test('plots cost money, keep apart and grow crops', () => {
	S.world = world;
	S.day = 1;
	S.outposts = [];
	S.player = { gold: 1000, inv: [] };
	const o = posts.buyPlot(100, 100);
	assert.equal(typeof o, 'object');
	assert.equal(typeof posts.buyPlot(110, 100), 'string');
	assert.ok(posts.build(o, 'garden') && !posts.build(o, 'garden'));
	S.day = 20;
	assert.equal(posts.gather(o, () => 1), 5);
	assert.equal(S.player.inv.length, 5);
	assert.equal(posts.fenced(100, 100), false);
	posts.build(o, 'palisade');
	assert.ok(posts.fenced(120, 100));
});

test('mastery is named once, as each mark is passed', () => {
	assert.equal(perks.rank('axe', 24), 0);
	assert.equal(perks.rank('axe', 75), 3);
	assert.match(perks.earned('axe', 24, 25), /Woodsplitter/);
	assert.equal(perks.earned('axe', 25, 26), null);
});

test('the fearless never run, and flankers swing wide', () => {
	for (let i = 0; i < 30; i++) assert.equal(tactics.flees('skeleton', `k${i}`, 1, 100, false), false);
	assert.ok(Array.from({ length: 30 }, (_, i) => tactics.flees('bandit', `k${i}`, 1, 100, false)).some(Boolean));
	assert.equal(tactics.approachAngle(0, 5, 0), 0);
	assert.ok(tactics.approachAngle(0, 5, 1) > 0 && tactics.approachAngle(0, 5, 2) < 0);
});
