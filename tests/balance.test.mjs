// Rough fight math from the real monster table: a typical foe should cost a share of health that neither
// vanishes nor kills, at every stage of a career.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load } from './load.mjs';

const MAT = [0.8, 1, 1.3, 1.65, 2.05, 2.5, 3.1];

/** share of health a warrior with gear of their level loses killing one of `id` a level below them */
function cost(m, lvl) {
	const tier = Math.min(6, Math.floor(lvl / 2));
	const str = 12 + Math.floor(lvl / 2);
	const agi = 8 + Math.floor(lvl / 3);
	const end = 11 + Math.floor(lvl / 2);
	const sk = 10 + lvl * 4;
	const hit = Math.min(0.97, 0.68 + agi * 0.008 + sk * 0.003);
	const dmg = ((Math.round(4 * MAT[tier]) + Math.round(9 * MAT[tier])) / 2 + Math.floor(str / 4) + Math.floor(sk / 12)) * hit;
	const ac = Math.round(12 * Math.max(0.6, MAT[tier]) * 0.7);
	const hp = 14 + end * 3 + (lvl - 1) * 8;
	const L = Math.max(0, lvl - 1);
	const seconds = Math.ceil((m.hp * (1 + 0.18 * L)) / dmg) * 0.48;
	const land = Math.max(0.25, Math.min(0.9, 0.8 - agi * 0.01 - sk * 0.003 - ac * 0.004));
	const blow = ((m.dmg[0] + m.dmg[1]) / 2) * (1 + 0.15 * L) * (1 - ac / (ac + 25)) * land;
	return (blow * (seconds / 1.1)) / hp;
}

// at higher levels tougher kinds turn up, so each stage is judged by what it meets
test('the foes of each stage stay a fair fight', async () => {
	const { MONSTERS } = await load('monsters');
	const seen = [];
	for (const [lvl, id] of [[1, 'orc'], [3, 'orc'], [5, 'orc'], [8, 'ogre'], [12, 'ogre']]) {
		const c = cost(MONSTERS[id], lvl);
		seen.push(`${lvl}:${id} ${Math.round(c * 100)}%`);
		assert.ok(c > 0.05 && c < 0.45, `level ${lvl}: a ${id} costs ${Math.round(c * 100)}% health`);
	}
	console.log(seen.join(' · '));
});

test('no haggler can buy and sell back at a gain', async () => {
	const { buyPriceMult, sellPriceMult, shopSell } = await load('society');
	for (const merc of [5, 50, 100]) {
		const p = { skills: { mercantile: merc }, traits: ['silverTongue'] };
		// the deepest discounts the game stacks on top, and the richest bonuses
		const buy = buyPriceMult(p, 100) * 0.85 * 0.8 * 0.7 * 0.91 * 0.9;
		const sell = shopSell(sellPriceMult(p, 100) * 1.3 * 1.25, buy);
		assert.ok(sell < buy, `mercantile ${merc}: sells at ${sell}, buys at ${buy}`);
	}
});
