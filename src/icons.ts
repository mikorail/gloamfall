// Pixel icons for gear and goods, drawn on a 16-pixel grid in the materials of the setting.
import { dollKey } from './doll';
import { hash } from './rng';
import type { EquipSlot, Item, Player } from './types';

export type IconKind =
	| 'dagger' | 'sword' | 'mace' | 'axe' | 'staff' | 'bow' | 'gun' | 'shield' | 'head' | 'body' | 'legs' | 'hands' | 'feet'
	| 'ring' | 'amulet' | 'potion' | 'food' | 'herb' | 'part' | 'relic' | 'book' | 'pick';

export function iconKind(it: Item): IconKind {
	if (it.firearm) return 'gun';
	if (it.kind === 'weapon') return it.wtype ?? 'sword';
	if (it.kind === 'bow') return 'bow';
	if (it.kind === 'shield') return 'shield';
	if (it.kind === 'jewelry') return it.slot === 'amulet' ? 'amulet' : 'ring';
	if (it.kind === 'armor') return it.slot === 'head' || it.slot === 'legs' || it.slot === 'hands' || it.slot === 'feet' ? it.slot : 'body';
	if (it.kind === 'dish') return 'food';
	if (it.kind === 'ingredient' || it.kind === 'reagent') return 'herb';
	if (it.kind === 'material') return 'part';
	if (it.kind === 'lockpick') return 'pick';
	return it.kind;
}

export const SLOT_ICON: Record<EquipSlot, IconKind> = {
	weapon: 'sword', offhand: 'shield', ranged: 'bow', head: 'head', body: 'body', legs: 'legs', hands: 'hands', feet: 'feet', ring1: 'ring', ring2: 'ring', amulet: 'amulet',
};

/** what things are made of in a setting: handles, cloth, and whether edges glow */
const SETTINGS: Record<string, { grip: string; cloth: string; accent: string; glow?: boolean }> = {
	fantasy: { grip: '#7a4f2a', cloth: '#8c6a3c', accent: '#e0b04a' },
	mythic: { grip: '#8a6a3a', cloth: '#d8ccb0', accent: '#ffd24a' },
	cyberpunk: { grip: '#2a2a3a', cloth: '#35405a', accent: '#35f0e0', glow: true },
	steampunk: { grip: '#6a3a20', cloth: '#7a5030', accent: '#d89048' },
	dieselpunk: { grip: '#3a342a', cloth: '#5c6040', accent: '#c8a050' },
	wasteland: { grip: '#5a4030', cloth: '#8a7050', accent: '#d86a30' },
	solarpunk: { grip: '#8a6a40', cloth: '#5a9a60', accent: '#ffe070' },
	biopunk: { grip: '#5a2a3a', cloth: '#7a4a5a', accent: '#9cf050', glow: true },
	twilight: { grip: '#2e1a20', cloth: '#4a2430', accent: '#e04050' },
	cosmic: { grip: '#2a2040', cloth: '#403068', accent: '#c090ff', glow: true },
};

/** rusty, iron, steel, silver, dwarven, ebony, daedric */
const METALS = ['#8a6048', '#8c929a', '#aeb8c4', '#dfe6ee', '#c89048', '#4a4458', '#a83a38'];

const N = 16;

/** a draught's colour by what it does */
export const liquidOf = (it: Item | undefined | null) => (it?.kind !== 'potion' ? undefined : it.heal ? '#d83a40' : it.mana ? '#3a70e0' : it.buff?.kind === 'cure' ? '#50c060' : it.buff ? '#b060d8' : undefined);

export function drawIcon(kind: IconKind, genre: string, tier = 1, size = 48, liquid?: string): HTMLCanvasElement {
	const c = document.createElement('canvas');
	c.width = c.height = N;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const s = SETTINGS[genre] ?? SETTINGS.fantasy;
	const metal = METALS[Math.max(0, Math.min(6, tier))];
	const light = 'rgba(255,255,255,0.55)';
	const r = (col: string, x: number, y: number, w = 1, h = 1) => {
		g.fillStyle = col;
		g.fillRect(x, y, w, h);
	};
	const line = (col: string, x0: number, y0: number, x1: number, y1: number, thick = 1) => {
		const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
		for (let i = 0; i <= n; i++) r(col, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), thick, thick);
	};
	switch (kind) {
		case 'dagger':
		case 'sword': {
			const tip = kind === 'sword' ? 2 : 6;
			line(metal, 12, tip, 6, tip + 6, 2);
			line(s.glow ? s.accent : light, 12, tip, 7, tip + 5);
			line(s.accent, 4, tip + 5, 8, tip + 9);
			line(s.grip, 4, tip + 8, 3, Math.min(13, tip + 10), 2);
			break;
		}
		case 'mace':
			line(s.grip, 3, 12, 9, 6, 2);
			r(metal, 8, 2, 6, 6);
			r(light, 9, 3, 2, 2);
			for (const [x, y] of [[10, 1], [14, 4], [7, 4], [11, 8]]) r(metal, x, y);
			break;
		case 'axe':
			line(s.grip, 3, 12, 11, 4, 2);
			r(metal, 7, 2, 4, 3);
			r(metal, 10, 3, 4, 6);
			r(s.glow ? s.accent : light, 13, 3, 1, 6);
			break;
		case 'staff':
			line(s.grip, 3, 13, 11, 5, 2);
			r(s.accent, 10, 2, 4, 4);
			r(light, 11, 3);
			break;
		case 'bow':
			for (const [x, y] of [[4, 1], [6, 2], [8, 3], [9, 5], [10, 7], [9, 9], [8, 11], [6, 12], [4, 13]]) r(s.grip, x, y, 2, 2);
			line(s.accent, 4, 2, 4, 13);
			break;
		case 'gun':
			r(metal, 2, 5, 12, 3);
			r(light, 2, 5, 12, 1);
			r(s.grip, 8, 8, 3, 5);
			r(s.grip, 11, 7, 2, 3);
			r(s.accent, 3, 6, 4, 1);
			break;
		case 'shield':
			r(metal, 3, 2, 10, 7);
			r(metal, 4, 9, 8, 2);
			r(metal, 6, 11, 4, 2);
			r(s.accent, 7, 3, 2, 9);
			r(s.accent, 4, 5, 8, 2);
			break;
		case 'head':
			r(metal, 4, 3, 8, 3);
			r(metal, 3, 5, 10, 5);
			r('#101014', 5, 8, 6, 2);
			r(s.accent, 7, 1, 2, 4);
			r(light, 4, 4, 2, 2);
			break;
		case 'body':
			r(metal, 4, 3, 8, 10);
			r(metal, 2, 3, 2, 5);
			r(metal, 12, 3, 2, 5);
			r('#101014', 6, 3, 4, 2);
			r(s.grip, 4, 10, 8, 1);
			r(s.accent, 7, 6, 2, 2);
			break;
		case 'legs':
			r(s.grip, 4, 2, 8, 2);
			r(metal, 4, 4, 3, 10);
			r(metal, 9, 4, 3, 10);
			r(metal, 7, 4, 2, 3);
			r(light, 4, 8, 3, 1);
			r(light, 9, 8, 3, 1);
			break;
		case 'hands':
			r(metal, 4, 4, 7, 7);
			r(metal, 11, 7, 2, 3);
			for (const x of [4, 6, 8, 10]) r(metal, x, 2, 1, 2);
			r(s.grip, 4, 11, 7, 3);
			break;
		case 'feet':
			r(s.cloth, 4, 2, 5, 8);
			r(s.cloth, 4, 10, 9, 3);
			r(s.grip, 4, 13, 10, 1);
			r(metal, 4, 4, 5, 2);
			break;
		case 'ring':
			for (const [x, y] of [[6, 5], [8, 5], [4, 7], [10, 7], [4, 9], [10, 9], [6, 11], [8, 11]]) r(s.accent, x, y, 2, 2);
			r(metal, 6, 2, 4, 3);
			r(light, 7, 2);
			break;
		case 'amulet':
			line(s.accent, 3, 2, 7, 8);
			line(s.accent, 12, 2, 8, 8);
			r(metal, 5, 8, 6, 5);
			r(s.accent, 7, 9, 2, 3);
			break;
		case 'potion':
			r(s.grip, 6, 1, 4, 2);
			r('#cfe0e8', 6, 3, 4, 3);
			r('#cfe0e8', 4, 6, 8, 8);
			r(liquid ?? s.accent, 5, 8, 6, 5);
			r(light, 5, 7, 1, 4);
			break;
		case 'food':
			r(s.grip, 2, 9, 12, 3);
			r(s.grip, 4, 12, 8, 2);
			r('#c8783a', 3, 6, 10, 3);
			r('#7aa84a', 5, 5, 3, 2);
			r(s.accent, 9, 4, 3, 3);
			break;
		case 'herb':
			line('#4a7a3a', 8, 14, 8, 4);
			for (const [x, y] of [[4, 4], [9, 3], [3, 8], [10, 7], [6, 1]]) r('#6aae4a', x, y, 3, 3);
			r(s.accent, 7, 2, 2, 2);
			break;
		case 'part':
			line('#e6dcc4', 4, 11, 10, 5, 2);
			for (const [x, y] of [[2, 11], [4, 13], [10, 3], [12, 5]]) r('#e6dcc4', x, y, 2, 2);
			break;
		case 'relic':
			r(s.accent, 3, 8, 10, 4);
			for (const x of [3, 7, 11]) r(s.accent, x, 4, 2, 4);
			for (const x of [3, 7, 11]) r(light, x, 3, 2, 1);
			r(metal, 3, 12, 10, 1);
			break;
		case 'book':
			r(s.cloth, 3, 2, 10, 12);
			r(s.grip, 3, 2, 2, 12);
			r('#e8e0cc', 12, 3, 1, 10);
			r(s.accent, 6, 5, 5, 2);
			break;
		case 'pick':
			line(metal, 3, 12, 12, 3);
			r(metal, 12, 4, 2, 1);
			r(s.grip, 2, 11, 3, 3);
			break;
	}
	// a dark rim so every icon reads on any background
	const img = g.getImageData(0, 0, N, N);
	const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < N && y < N && img.data[(y * N + x) * 4 + 3] > 0;
	for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) r('#140f0c', x, y);
	c.style.width = c.style.height = `${size}px`;
	c.style.imageRendering = 'pixelated';
	return c;
}

export const itemIcon = (it: Item, genre: string, size = 32) => drawIcon(iconKind(it), genre, it.tier || 1, size, liquidOf(it));

/** gear the doll's own parts cannot show, laid over it (`parts.ts` names) */
export function avatarParts(p: Player): string[] {
	const out: string[] = [];
	if (/cloak|cape/i.test(p.eq.body?.name ?? '')) out.push('c1');
	if (p.eq.offhand?.kind === 'shield') out.push(/buckler/i.test(p.eq.offhand.name) ? 's2' : 's1');
	return out;
}

/**
 * A helmet or cap pulled down over the doll's head. It is measured from the figure itself: the topmost solid row
 * gives the crown, and the widest run just below it gives the head's width.
 */
export function drawHelm(c: HTMLCanvasElement, it: Item) {
	const g = c.getContext('2d', { willReadFrequently: true })!;
	const { width: w, height: h } = c;
	const d = g.getImageData(0, 0, w, h).data;
	const u = Math.max(1, Math.round(w / 64));
	const mid = w >> 1;
	let top = 0;
	// look only down the middle, so a raised weapon is not taken for the head
	while (top < h && ![-3, -2, -1, 0, 1, 2, 3].some((k) => d[(top * w + mid + k * u) * 4 + 3] > 127)) top++;
	if (top >= h) return;
	let a = mid;
	let b = mid;
	const row = Math.min(h - 1, top + 5 * u);
	while (a > 0 && d[(row * w + a - 1) * 4 + 3] > 127) a--;
	while (b < w - 1 && d[(row * w + b + 1) * 4 + 3] > 127) b++;
	const x = a - u;
	const wide = Math.min(b - a + 1 + 2 * u, 20 * u);
	const heavy = it.heavy || /helm/i.test(it.name);
	const col = heavy ? METALS[Math.max(0, Math.min(6, it.tier))] : '#6a4428';
	const block = (fill: string, bx: number, by: number, bw: number, bh: number) => {
		g.fillStyle = fill;
		g.fillRect(bx, by, bw, bh);
	};
	// rim, then a stepped dome and a brim
	block('#140f0c', x + u, top - 2 * u, wide - 2 * u, 8 * u);
	block('#140f0c', x - u, top + 3 * u, wide + 2 * u, 3 * u);
	block(col, x + 2 * u, top - u, wide - 4 * u, 3 * u);
	block(col, x + u, top + u, wide - 2 * u, 3 * u);
	block(col, x, top + 3 * u, wide, 2 * u);
	block('rgba(255,255,255,0.45)', x + 3 * u, top, 2 * u, 2 * u);
	if (heavy) block(col, x + (wide >> 1) - u, top + 5 * u, 2 * u, 4 * u);
}

/** the player as a paper doll wearing what they carry equipped */
export function avatarKey(p: Player, genre: string): string {
	const seed = hash('avatar', p.name);
	const tech = !['fantasy', 'mythic', 'twilight'].includes(genre);
	const chest = p.eq.body;
	const body = !chest
		? tech ? (genre === 'wasteland' ? 9 : genre === 'dieselpunk' ? 14 : 15) : p.eq.weapon?.wtype === 'staff' ? 6 : p.cls === 'rogue' ? 13 : 3
		: /cuirass|plate/i.test(chest.name) ? 11
		: /hauberk|mail/i.test(chest.name) ? 1
		: /cloak|parka|wrap|poncho|plaid/i.test(chest.name) ? 13
		: /fur|pelt/i.test(chest.name) ? 10
		: chest.heavy ? 1 : 2;
	const legs = p.eq.legs?.heavy ? 6 : p.eq.feet ? 12 : tech ? 16 : 1;
	const w = p.eq.weapon?.wtype;
	const item = !w ? 0 : w === 'staff' ? 2 : w === 'mace' || w === 'axe' ? 7 : 16;
	const key = dollKey('human', 'villager', 1, seed)!.split(':');
	[key[2], key[3], key[4], key[5], key[6], key[7], key[8]] = [String(body), String(legs), String(item), '0', '0', '0', '100'];
	return key.join(':');
}
