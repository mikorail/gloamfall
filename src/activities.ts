import { rank } from './perks';
import { audio } from './audio';
import { nextUid, randomLoot } from './items';
import { RNG, hash } from './rng';
import { useSkill } from './skills';
import { S, save } from './state';
import type { Climate, Item } from './types';
import type { TreasureMap } from './underworld';
import { h, ui } from './ui';

export function openLockpickGame(
	difficulty: number,
	indestructible: boolean,
	onSuccess: () => void,
	onBash: (() => void) | null,
	onClose: () => void,
) {
	const p = S.player;
	const sk = p.skills?.lockpicking ?? 10;
	const pins = Math.min(5, Math.max(2, difficulty));
	let curPin = 0;
	let pos = 0;
	let dir = 1;
	let raf = 0;
	const sweetW = Math.min(38, 14 + sk * 0.28);
	let sweetStart = 25 + Math.random() * (75 - sweetW);
	let msg = `Set ${pins} tumbler pins. Click "Set Pin" inside the gold zone!`;

	const cleanup = () => {
		if (raf) cancelAnimationFrame(raf);
		raf = 0;
	};

	const render = (b: HTMLElement) => {
		const bar = h('div', { style: 'position:relative;height:28px;background:#0e0b07;border:1px solid var(--edge);margin:14px 0' });
		const zone = h('div', {
			style: `position:absolute;top:0;bottom:0;left:${sweetStart}%;width:${sweetW}%;background:rgba(216,176,80,0.35);border-left:1px solid var(--gold);border-right:1px solid var(--gold)`,
		});
		const needle = h('div', { style: `position:absolute;top:0;bottom:0;left:${pos}%;width:4px;background:#fff` });
		bar.append(zone, needle);

		const step = () => {
			if (!ui.open) return;
			pos += dir * (1.2 + difficulty * 0.35);
			if (pos >= 98) { pos = 98; dir = -1; }
			if (pos <= 0) { pos = 0; dir = 1; }
			needle.style.left = `${pos}%`;
			raf = requestAnimationFrame(step);
		};
		cleanup();
		raf = requestAnimationFrame(step);

		const attemptPin = () => {
			if (p.lockpicks <= 0) {
				msg = 'Out of lockpicks!';
				ui.rerender(render);
				return;
			}
			audio.sfx('lock');
			if (pos >= sweetStart && pos <= sweetStart + sweetW) {
				curPin++;
				if (curPin >= pins) {
					cleanup();
					useSkill(p, 'lockpicking', 4);
					ui.close();
					onSuccess();
					return;
				}
				sweetStart = 15 + Math.random() * (85 - sweetW);
				msg = `Pin ${curPin}/${pins} clicked into place!`;
			} else {
				// a practised hand sometimes saves the pick
				if (Math.random() >= rank('lockpicking') * 0.2) p.lockpicks--;
				msg = `Pin slipped! Lockpick snapped (${p.lockpicks} left).`;
			}
			ui.rerender(render);
		};

		b.append(
			h('h2', null, `Lockpicking — Pin ${curPin + 1}/${pins} (Picks: ${p.lockpicks})`),
			h('div', { class: 'dim' }, msg),
			bar,
			h(
				'div',
				{ class: 'foot' },
				h('button', { onclick: attemptPin, disabled: p.lockpicks <= 0 }, 'Set Pin'),
				!indestructible && onBash
					? h('button', { onclick: () => { cleanup(); ui.close(); onBash(); } }, 'Bash Door (STR)')
					: indestructible
						? h('span', { class: 'dim', style: 'margin-right:auto' }, 'Indestructible steel — cannot be bashed')
						: '',
				h('button', { onclick: () => { cleanup(); ui.close(); } }, 'Cancel'),
			),
		);
	};

	ui.panel(render, {
		narrow: true,
		onClose: () => {
			cleanup();
			onClose();
		},
	});
}

export function makeTreasureMap(seed: number): TreasureMap {
	const rng = new RNG(hash(seed, 'tmap', S.day, S.underworld.treasureMaps.length));
	const wx = rng.int(4, Math.max(6, S.world.w - 5));
	const wy = rng.int(4, Math.max(6, S.world.h - 5));
	const region = S.world.regions[rng.int(0, S.world.regions.length - 1)] ?? 'Gloamshire';
	const names = ['Dead Man’s Chart', 'Smuggler’s Split Map', 'Sunken Hoard Sketch', 'Gilded Compass Map'];
	return {
		id: `tm_${Date.now() % 100000}_${rng.int(1, 99)}`,
		name: rng.pick(names),
		region,
		wx,
		wy,
		found: false,
		clue: `Buried hoard marked at province coords (${wx}, ${wy}) in ${region}.`,
	};
}

export function fishAtWater(seed: number, climate: Climate): { text: string; item?: Item; gold?: number; map?: TreasureMap } {
	const rng = new RNG(hash(seed, 'fish', Date.now() % 100000));
	const fishByClimate: Record<Climate, [string, Item['foodTag']]> = {
		temperate: ['Silver Trout', 'spry'],
		moor: ['Bog Eel', 'mending'],
		highland: ['Mountain Salmon', 'hearty'],
		frost: ['Arctic Char', 'rime'],
		mire: ['Swamp Catfish', 'thick'],
		ash: ['Cinder Carp', 'ember'],
		desert: ['Oasis Perch', 'spry'],
	};
	const roll = rng.next();
	if (roll < 0.6) {
		const [name, tag] = fishByClimate[climate];
		const item: Item = { uid: nextUid(), kind: 'ingredient', name, value: 14, weight: 0.4, tier: 0, foodTag: tag };
		return { text: `You reel in a fresh ${name} (cooking ingredient)!`, item };
	}
	if (roll < 0.78) {
		const map = makeTreasureMap(seed);
		S.underworld.treasureMaps.push(map);
		save();
		return { text: `You fish up a corked bottle containing a ${map.name}! Check World Hub (H).`, map };
	}
	if (roll < 0.9) {
		const gold = rng.int(14, 45);
		return { text: `Your hook snags a sunken coin pouch (+${gold}g)!`, gold };
	}
	const item = randomLoot(rng, Math.min(5, 1 + Math.floor(S.player.lvl / 2)));
	return { text: `You dredge up a waterlogged ${item.name}!`, item };
}
