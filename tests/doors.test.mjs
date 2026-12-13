import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const { genTown } = await load('town');
const { T } = await load('types');
const p = await load('persona');

test('every building in a town has a door that can be walked up to', () => {
	for (const kind of ['city', 'town', 'keep', 'village']) {
		for (let seed = 1; seed < 9; seed++) {
			const set = { id: `${kind}${seed}`, name: 'Testby', kind, seed, x: 1, y: 1, region: 'r', climate: 'temperate', pop: 20 };
			const { map } = genTown(set, []);
			const { w, h, t } = map;
			const wall = (v) => v === T.BWALL || v === T.BWALL2 || v === T.BWALL3 || (v >= T.BWALL4 && v <= T.BWALL9) || v === T.BDOOR;
			const seen = new Uint8Array(w * h);
			for (let i = 0; i < w * h; i++) {
				if (seen[i] || !wall(t[i])) continue;
				const queue = [i];
				seen[i] = 1;
				let door = false;
				while (queue.length) {
					const c = queue.pop();
					if (t[c] === T.BDOOR) door = true;
					for (const n of [c - 1, c + 1, c - w, c + w]) if (n >= 0 && n < w * h && !seen[n] && wall(t[n])) { seen[n] = 1; queue.push(n); }
				}
				assert.ok(door, `${kind} ${seed}: building at ${i % w},${Math.floor(i / w)} has no door`);
			}
		}
	}
});

test('names are never shared, and a person stays who they are', () => {
	const taken = new Set();
	const names = Array.from({ length: 1500 }, (_, i) => p.fullName(`k${i}`, taken));
	assert.equal(new Set(names).size, names.length);
	assert.ok(names.every((n) => /^\S+ \S+/.test(n)));
	assert.deepEqual(p.persona('x'), p.persona('x'));
});

test('guarded tongues open for coin or charm', () => {
	const sly = { ...p.persona('x'), temper: 'sly' };
	assert.equal(p.willAnswer(sly, 'fear', 0, false), false);
	assert.equal(p.willAnswer(sly, 'fear', 0, true), true);
	assert.equal(p.willAnswer(sly, 'fear', 4, false), true);
	assert.equal(p.willAnswer(sly, 'self', 0, false), true);
});

test('threats work better on the badly hurt', () => {
	const wins = (hurt) => Array.from({ length: 100 }, (_, i) => p.sways('threaten', 'weary', 0, 0, hurt, i / 100)).filter(Boolean).length;
	assert.ok(wins(0.8) > wins(0));
});
