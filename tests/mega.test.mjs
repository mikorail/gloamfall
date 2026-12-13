import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const m = await load('mega');
const { T, isSolid } = await load('types');

const kinds = Object.keys(m.MEGA);

function reach(d) {
	const { w, h, t } = d.map;
	const seen = new Uint8Array(w * h);
	const queue = [Math.floor(d.spawn.z) * w + Math.floor(d.spawn.x)];
	seen[queue[0]] = 1;
	while (queue.length) {
		const c = queue.pop();
		for (const n of [c - 1, c + 1, c - w, c + w]) {
			if (n < 0 || n >= w * h || seen[n] || isSolid(t[n]) || t[n] === T.BDOOR || t[n] === T.GATE) continue;
			seen[n] = 1;
			queue.push(n);
		}
	}
	const near = (i) => [i - 1, i + 1, i - w, i + w].some((n) => seen[n]);
	return { seen, near };
}

test('every great work can be walked: doors, gates, people, foes and hoards', () => {
	for (const kind of kinds) {
		for (const district of kind === 'city' ? [0, 1, 2, 3] : [0]) {
			const d = m.genMega(kind, 'town1', district);
			const { w } = d.map;
			const { seen, near } = reach(d);
			const at = (x, z) => Math.floor(z) * w + Math.floor(x);
			assert.ok(d.meta.size > (m.VENTURE_PLACES.includes(kind) ? 0 : 3), `${kind} has doors`);
			for (let i = 0; i < d.map.t.length; i++) {
				if (!seen[i]) continue;
				for (const n of [i - 1, i + 1, i - w, i + w]) if (seen[n]) assert.ok(Math.abs(d.map.elev[i] - d.map.elev[n]) <= 0.5, `${kind}: a step too steep at ${i % w},${Math.floor(i / w)}`);
			}
			for (const [i, meta] of d.meta) assert.ok(near(i), `${kind} ${district}: ${meta.label} at ${i % w},${Math.floor(i / w)} cannot be reached`);
			const stuck = d.npcs.filter((n) => !seen[at(n.x, n.z)]);
			assert.ok(stuck.length <= d.npcs.length * 0.08, `${kind} ${district}: ${stuck.length}/${d.npcs.length} people cut off`);
			for (const f of d.foes.filter((f) => f.boss)) assert.ok(seen[at(f.x + 0.5, f.z + 0.5)], `${kind}: ${f.bossName} cannot be reached`);
			for (const c of d.chests) assert.ok(seen[at(c.x, c.z)] || near(at(c.x, c.z)), `${kind}: a chest at ${c.x},${c.z} cannot be reached`);
			assert.equal(new Set(d.npcs.map((n) => n.name)).size, d.npcs.length);
		}
	}
});

test('a town has four great works near it, the same each time', () => {
	const a = m.megaNear('x', 'city');
	assert.equal(a.length, 4);
	assert.equal(a[0], 'city');
	assert.equal(new Set(a).size, 4);
	assert.deepEqual(a, m.megaNear('x', 'city'));
	assert.equal(m.megaNear('y', 'keep')[0], 'castle');
});
