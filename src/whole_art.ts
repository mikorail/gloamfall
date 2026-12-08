// Whole-form 64x64 16-bit pixel-art synthesizer matching docs/ART_PROMPTS.md.
// Produces thousands of structurally distinct silhouettes, anatomies, weapons,
// and seamless architectural masonry/timber/roof patterns (not hue-shift-only recolors).
import * as THREE from 'three';
import { RNG } from './rng';
import { TexCache } from './lru';

// Muted earthy 32-color 16-bit palette (3-tone ramps: [shadow, mid, highlight])
type Ramp = [string, string, string];
const RAMPS: Record<string, Ramp> = {
	steel: ['#38424e', '#6c7c8e', '#aebcc8'],
	iron: ['#242228', '#484852', '#787c86'],
	bronze: ['#4a321e', '#886036', '#c69856'],
	gold: ['#684818', '#b8882c', '#ebd068'],
	leather: ['#3a2416', '#6e462a', '#9c6c46'],
	wood: ['#342014', '#5c3c24', '#8a5e3c'],
	bone: ['#6a6050', '#b4aa92', '#e2dac4'],
	orcSkin: ['#284422', '#4c7438', '#78a256'],
	ogreSkin: ['#5a4634', '#8c7054', '#b89c7c'],
	frostSkin: ['#365870', '#6898b4', '#a8d4ec'],
	stoneSkin: ['#3c3a38', '#686460', '#969088'],
	crimson: ['#4a181c', '#842c30', '#b84c48'],
	forest: ['#1e3a24', '#38643c', '#5c9058'],
	navy: ['#1c2844', '#344a74', '#5876a8'],
	ochre: ['#5e401c', '#9c6e30', '#cfa052'],
	slate: ['#2e343c', '#525c68', '#808c98'],
	plaster: ['#847660', '#b8a88c', '#dfd4bc'],
	brick: ['#4e241c', '#843e2e', '#b4624c'],
	sand: ['#7a6038', '#b49258', '#d8bc80'],
	terracotta: ['#5a281c', '#94442e', '#c46848'],
	thatch: ['#5c4820', '#967838', '#c8aa58'],
	copper: ['#224a40', '#3e7c6c', '#6cb29c'],
	moss: ['#243c1e', '#446834', '#6c964c'],
	basalt: ['#18161a', '#2e2a32', '#4a4650'],
	ember: ['#8c2810', '#d85818', '#f8b838'],
	cyan: ['#1c5064', '#388ca4', '#74d4e4'],
	shadow: ['#18141c', '#2e2636', '#4c4058'],
};

const OUTLINE = '#0e0a0c';
const sprCache = new TexCache(256);
const texCache = new TexCache(256);

function outline1px(g: CanvasRenderingContext2D, w: number, h: number) {
	const img = g.getImageData(0, 0, w, h);
	const d = img.data;
	const out = new Uint8ClampedArray(d);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const i = (y * w + x) * 4;
			if (d[i + 3] > 0) continue;
			const hit =
				(x > 0 && d[i - 4 + 3] > 0) ||
				(x < w - 1 && d[i + 4 + 3] > 0) ||
				(y > 0 && d[i - w * 4 + 3] > 0) ||
				(y < h - 1 && d[i + w * 4 + 3] > 0);
			if (hit) {
				out[i] = 14;
				out[i + 1] = 10;
				out[i + 2] = 12;
				out[i + 3] = 255;
			}
		}
	}
	img.data.set(out);
	g.putImageData(img, 0, 0);
}

// Helper for crisp shaded pixel blocks (top-left lit, bottom-right shaded)
function shadedRect(g: CanvasRenderingContext2D, ramp: Ramp, x: number, y: number, w: number, h: number) {
	const ix = Math.round(x), iy = Math.round(y), iw = Math.max(1, Math.round(w)), ih = Math.max(1, Math.round(h));
	g.fillStyle = ramp[1];
	g.fillRect(ix, iy, iw, ih);
	if (iw >= 3 && ih >= 3) {
		g.fillStyle = ramp[2];
		g.fillRect(ix, iy, iw, 1);
		g.fillRect(ix, iy, 1, Math.max(1, ih - 1));
		g.fillStyle = ramp[0];
		g.fillRect(ix, iy + ih - 1, iw, 1);
		g.fillRect(ix + iw - 1, iy + 1, 1, ih - 1);
	}
}

function shadedPoly(g: CanvasRenderingContext2D, ramp: Ramp, pts: [number, number][]) {
	if (pts.length < 3) return;
	g.fillStyle = ramp[1];
	g.beginPath();
	g.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
	for (let i = 1; i < pts.length; i++) g.lineTo(Math.round(pts[i][0]), Math.round(pts[i][1]));
	g.closePath();
	g.fill();
	// Top highlight edge & bottom shadow edge
	g.strokeStyle = ramp[2];
	g.lineWidth = 1;
	g.beginPath();
	g.moveTo(Math.round(pts[0][0]), Math.round(pts[0][1]));
	g.lineTo(Math.round(pts[1][0]), Math.round(pts[1][1]));
	g.stroke();
}

type Anatomy = 'brute' | 'armored' | 'robed' | 'skeletal' | 'winged' | 'quadruped' | 'arachnid' | 'eldritch';

function pickAnatomy(cat: string, r: RNG): Anatomy {
	if (cat === 'orc') return r.pick(['brute', 'brute', 'armored', 'quadruped']);
	if (cat === 'undead') return r.pick(['skeletal', 'skeletal', 'robed', 'armored', 'quadruped']);
	if (cat === 'dragon') return r.pick(['winged', 'winged', 'eldritch', 'quadruped']);
	if (cat === 'guard' || cat === 'knight') return r.pick(['armored', 'armored', 'brute']);
	if (cat === 'mage') return r.pick(['robed', 'robed', 'eldritch']);
	return r.pick(['brute', 'armored', 'robed', 'skeletal', 'winged', 'quadruped', 'arachnid', 'eldritch']);
}

function drawWeapon(g: CanvasRenderingContext2D, kind: number, wx: number, wy: number, metal: Ramp, wood: Ramp, glow: Ramp) {
	switch (kind % 10) {
		case 0: // Broadsword
			shadedRect(g, wood, wx, wy + 12, 2, 7);
			shadedRect(g, metal, wx - 3, wy + 10, 8, 2);
			shadedRect(g, metal, wx - 1, wy - 10, 4, 20);
			g.fillStyle = metal[2];
			g.fillRect(wx, wy - 12, 2, 3);
			break;
		case 1: // Heavy Cleaver
			shadedRect(g, wood, wx, wy + 10, 2, 8);
			shadedRect(g, metal, wx - 2, wy - 8, 6, 18);
			g.fillStyle = metal[2];
			g.fillRect(wx - 3, wy - 6, 2, 14);
			break;
		case 2: // Battleaxe
			shadedRect(g, wood, wx, wy - 6, 2, 26);
			shadedPoly(g, metal, [[wx - 1, wy - 4], [wx - 8, wy - 8], [wx - 9, wy + 4], [wx - 1, wy + 2]]);
			shadedPoly(g, metal, [[wx + 2, wy - 4], [wx + 9, wy - 8], [wx + 10, wy + 4], [wx + 2, wy + 2]]);
			break;
		case 3: // Gnarled Staff + Orb
			shadedRect(g, wood, wx, wy - 12, 2, 34);
			shadedRect(g, glow, wx - 2, wy - 17, 6, 6);
			g.fillStyle = '#ffffff';
			g.fillRect(wx, wy - 15, 2, 2);
			break;
		case 4: // Halberd / Spear
			shadedRect(g, wood, wx, wy - 14, 2, 36);
			shadedPoly(g, metal, [[wx + 1, wy - 20], [wx - 3, wy - 12], [wx + 5, wy - 12]]);
			shadedRect(g, metal, wx - 5, wy - 12, 5, 6);
			break;
		case 5: // Spiked Club / Warhammer
			shadedRect(g, wood, wx, wy + 4, 2, 16);
			shadedRect(g, metal, wx - 5, wy - 6, 12, 10);
			g.fillStyle = metal[2];
			g.fillRect(wx - 6, wy - 3, 2, 2);
			g.fillRect(wx + 6, wy - 3, 2, 2);
			break;
		case 6: // Recurve Bow
			g.fillStyle = wood[1];
			g.fillRect(wx + 2, wy - 10, 2, 24);
			g.fillRect(wx, wy - 12, 3, 3);
			g.fillRect(wx, wy + 13, 3, 3);
			g.fillStyle = '#d8d0c0';
			g.fillRect(wx - 1, wy - 10, 1, 24);
			break;
		case 7: // Scythe / Sickle
			shadedRect(g, wood, wx, wy - 10, 2, 32);
			shadedPoly(g, metal, [[wx + 1, wy - 10], [wx - 11, wy - 8], [wx - 13, wy - 2], [wx - 4, wy - 5]]);
			break;
		case 8: // Flail / Mace
			shadedRect(g, wood, wx, wy + 6, 2, 14);
			g.fillStyle = metal[0];
			g.fillRect(wx, wy, 2, 6);
			shadedRect(g, metal, wx - 3, wy - 6, 8, 7);
			break;
		default: // Twin Daggers / Claws
			shadedRect(g, metal, wx - 1, wy - 4, 3, 14);
			shadedRect(g, wood, wx - 1, wy + 10, 3, 4);
			break;
	}
}

function drawWholeMonster(g: CanvasRenderingContext2D, cat: string, seed: number) {
	const r = new RNG(seed ^ 0x5f3759df);
	const anat = pickAnatomy(cat, r);
	const skinPool: Ramp[] =
		cat === 'orc'
			? [RAMPS.orcSkin, RAMPS.ogreSkin, RAMPS.frostSkin, RAMPS.stoneSkin]
			: cat === 'undead'
				? [RAMPS.bone, RAMPS.slate, RAMPS.frostSkin, RAMPS.shadow]
				: cat === 'dragon'
					? [RAMPS.crimson, RAMPS.forest, RAMPS.basalt, RAMPS.frostSkin, RAMPS.ochre, RAMPS.copper]
					: [RAMPS.steel, RAMPS.iron, RAMPS.bronze, RAMPS.orcSkin, RAMPS.bone, RAMPS.crimson, RAMPS.forest, RAMPS.stoneSkin];
	const skin = r.pick(skinPool);
	const cloth = r.pick([RAMPS.crimson, RAMPS.forest, RAMPS.navy, RAMPS.ochre, RAMPS.leather, RAMPS.shadow, RAMPS.slate, RAMPS.bronze]);
	const metal = r.pick([RAMPS.steel, RAMPS.iron, RAMPS.bronze, RAMPS.gold, RAMPS.basalt]);
	const wood = r.pick([RAMPS.wood, RAMPS.leather, RAMPS.bone]);
	const glow = r.pick([RAMPS.ember, RAMPS.cyan, RAMPS.gold, RAMPS.moss]);
	const eyeCol = r.pick(['#ffe050', '#ff5038', '#68f0ff', '#a8ff58', '#ffffff']);

	const backStyle = r.int(0, 7);
	const headStyle = r.int(0, 9);
	const weaponKind = r.int(0, 9);
	const hasShield = r.chance(0.45);
	const shieldStyle = r.int(0, 3);

	// Back layer (wings, cape, spines, tail)
	if (anat === 'winged' || backStyle === 0 || backStyle === 1) {
		const wingRamp = anat === 'winged' ? skin : backStyle === 0 ? RAMPS.bone : cloth;
		const span = anat === 'winged' ? r.int(22, 27) : r.int(16, 22);
		for (const s of [-1, 1]) {
			shadedPoly(g, wingRamp, [
				[32 + s * 6, 26],
				[32 + s * span, 10 + r.int(-3, 4)],
				[32 + s * (span - 2), 28],
				[32 + s * (span - 8), 36],
				[32 + s * 6, 36],
			]);
			// Wing ribs
			g.fillStyle = wingRamp[0];
			g.fillRect(32 + s * Math.round(span * 0.55), 18, 2, 14);
		}
	} else if (backStyle === 2 && (anat === 'armored' || anat === 'robed' || anat === 'brute')) {
		// Flowing cape
		shadedPoly(g, cloth, [[21, 22], [43, 22], [48, 56], [16, 56]]);
	} else if (backStyle === 3) {
		// Spiky dorsal ridge
		for (const s of [-1, 1]) {
			for (let i = 0; i < 3; i++) {
				shadedPoly(g, RAMPS.bone, [[32 + s * 8, 20 + i * 7], [32 + s * (18 - i), 16 + i * 7], [32 + s * 8, 25 + i * 7]]);
			}
		}
	}

	if (anat === 'quadruped') {
		// Four-legged beast (wolf, manticore, bone hound, boar)
		const bx = 18, by = 28, bw = 28, bh = 16;
		shadedRect(g, skin, bx, by, bw, bh);
		// Mane or armored saddle
		shadedRect(g, cloth, bx + 2, by - 3, 14, 14);
		// 4 legs touching bottom y=62
		for (const lx of [20, 26, 36, 42]) {
			shadedRect(g, skin, lx, by + bh - 2, 4, 62 - (by + bh - 2));
			shadedRect(g, metal, lx - 1, 58, 5, 4);
		}
		// Tail
		shadedPoly(g, skin, [[45, 30], [56, 20], [58, 24], [47, 35]]);
		// Head front-left
		shadedRect(g, skin, 11, 18, 15, 13);
		shadedRect(g, skin, 8, 23, 8, 6); // snout
		g.fillStyle = eyeCol;
		g.fillRect(14, 21, 2, 2);
		g.fillRect(19, 21, 2, 2);
		// Ears or horns
		shadedPoly(g, RAMPS.bone, [[13, 18], [10, 10], [17, 17]]);
		shadedPoly(g, RAMPS.bone, [[22, 18], [25, 10], [20, 17]]);
	} else if (anat === 'arachnid') {
		// Giant spider / scarab / chitin crawler
		shadedRect(g, skin, 20, 20, 24, 18); // abdomen
		shadedRect(g, cloth, 24, 34, 16, 12); // thorax
		for (const s of [-1, 1]) {
			for (let leg = 0; leg < 4; leg++) {
				const ly = 32 + leg * 5;
				const reach = 18 + (leg % 2) * 5;
				shadedPoly(g, metal, [
					[32 + s * 7, ly],
					[32 + s * reach, ly - 5],
					[32 + s * (reach + 3), 58 - leg * 2],
					[32 + s * (reach + 1), 60 - leg * 2],
					[32 + s * (reach - 2), ly - 1],
					[32 + s * 7, ly + 3],
				]);
			}
		}
		// Cluster eyes & mandibles
		g.fillStyle = eyeCol;
		for (let ex = 26; ex <= 36; ex += 3) g.fillRect(ex, 41, 2, 2);
		shadedPoly(g, RAMPS.bone, [[26, 46], [28, 54], [30, 46]]);
		shadedPoly(g, RAMPS.bone, [[34, 46], [36, 54], [38, 46]]);
	} else if (anat === 'eldritch') {
		// Floating eldritch horror / elemental / crystal core
		shadedPoly(g, skin, [[32, 10], [46, 24], [42, 42], [22, 42], [18, 24]]);
		shadedRect(g, glow, 27, 22, 10, 10);
		g.fillStyle = '#0e0a0c';
		g.fillRect(30, 25, 4, 4);
		g.fillStyle = eyeCol;
		g.fillRect(31, 26, 2, 2);
		// Writhing tentacles down to y=60
		for (let t = 0; t < 5; t++) {
			const tx = 20 + t * 6;
			const sway = (t % 2 === 0 ? -3 : 3);
			shadedPoly(g, cloth, [[tx, 41], [tx + 4, 41], [tx + 4 + sway, 52], [tx + sway, 61], [tx - 1, 52]]);
		}
		// Orbiting runes / crystals
		shadedRect(g, glow, 10, 18, 5, 9);
		shadedRect(g, glow, 49, 18, 5, 9);
	} else {
		// Biped anatomies: brute, armored, robed, skeletal, winged (humanoid drake/gargoyle/harpy)
		const bw = anat === 'brute' ? r.int(20, 26) : anat === 'skeletal' ? 14 : anat === 'robed' ? 18 : r.int(16, 22);
		const bh = anat === 'brute' ? 22 : anat === 'robed' ? 36 : 20;
		const ty = anat === 'brute' ? 20 : 22;
		const tx = 32 - Math.floor(bw / 2);

		// Legs & boots (feet touch y=62)
		if (anat === 'robed') {
			shadedPoly(g, cloth, [[tx, ty + 4], [tx + bw, ty + 4], [tx + bw + 6, 60], [tx - 6, 60]]);
			shadedRect(g, metal, tx - 5, 57, bw + 10, 3);
			shadedRect(g, RAMPS.leather, 25, 59, 5, 4);
			shadedRect(g, RAMPS.leather, 34, 59, 5, 4);
		} else {
			const lw = anat === 'skeletal' ? 4 : Math.max(5, Math.floor(bw * 0.34));
			const legRamp = anat === 'armored' ? metal : anat === 'skeletal' ? skin : cloth;
			shadedRect(g, legRamp, tx + 1, ty + bh - 2, lw, 60 - (ty + bh - 2));
			shadedRect(g, legRamp, tx + bw - lw - 1, ty + bh - 2, lw, 60 - (ty + bh - 2));
			// Boots/claws
			shadedRect(g, RAMPS.leather, tx, 56, lw + 2, 7);
			shadedRect(g, RAMPS.leather, tx + bw - lw - 2, 56, lw + 2, 7);
		}

		// Torso
		if (anat === 'skeletal') {
			shadedRect(g, skin, 29, ty, 6, 20);
			for (let ry = ty + 3; ry < ty + 17; ry += 4) shadedRect(g, skin, tx, ry, bw, 2);
			shadedRect(g, cloth, tx - 1, ty + 18, bw + 2, 4);
		} else {
			const torsoRamp = anat === 'armored' ? metal : anat === 'robed' ? cloth : skin;
			shadedRect(g, torsoRamp, tx, ty, bw, Math.min(22, bh));
			// Belt / tabard / chestplate motif
			shadedRect(g, metal, tx - 1, ty + 16, bw + 2, 4);
			if (r.chance(0.6)) shadedRect(g, cloth, 29, ty + 2, 6, 18);
			// Pauldrons
			if (anat === 'armored' || anat === 'brute' || r.chance(0.5)) {
				shadedRect(g, metal, tx - 5, ty - 1, 7, 8);
				shadedRect(g, metal, tx + bw - 2, ty - 1, 7, 8);
			}
		}

		// Arms
		const aw = anat === 'brute' ? 7 : anat === 'skeletal' ? 3 : 5;
		const armRamp = anat === 'armored' ? metal : anat === 'robed' ? cloth : skin;
		shadedRect(g, armRamp, tx - aw - 1, ty + 3, aw, 18);
		shadedRect(g, armRamp, tx + bw + 1, ty + 3, aw, 18);

		// Head (10 distinct silhouettes)
		const hw = anat === 'brute' ? 14 : 12;
		const hh = 13;
		const hx = 32 - Math.floor(hw / 2);
		const hy = ty - hh + 1;
		shadedRect(g, anat === 'armored' ? metal : skin, hx, hy, hw, hh);
		// Eyes
		g.fillStyle = eyeCol;
		g.fillRect(hx + 3, hy + 5, 2, 2);
		g.fillRect(hx + hw - 5, hy + 5, 2, 2);

		if (headStyle === 0 || headStyle === 1) {
			// Curved horns
			for (const s of [-1, 1]) {
				shadedPoly(g, RAMPS.bone, [[32 + s * 5, hy + 2], [32 + s * 13, hy - 7], [32 + s * 7, hy + 5]]);
			}
		} else if (headStyle === 2) {
			// Tall pointed wizard / executioner hood
			shadedPoly(g, cloth, [[hx - 3, hy + 5], [32, hy - 9], [hx + hw + 3, hy + 5]]);
		} else if (headStyle === 3) {
			// Crown / Lich diadem
			shadedRect(g, RAMPS.gold, hx, hy - 2, hw, 4);
			for (let cx = hx; cx < hx + hw; cx += 4) shadedRect(g, RAMPS.gold, cx, hy - 6, 2, 4);
		} else if (headStyle === 4) {
			// Plumed helmet crest
			shadedRect(g, metal, hx - 1, hy - 2, hw + 2, 5);
			shadedPoly(g, RAMPS.crimson, [[30, hy - 2], [32, hy - 10], [36, hy - 7], [34, hy - 2]]);
		} else if (headStyle === 5) {
			// Tusks & heavy jaw
			g.fillStyle = RAMPS.bone[2];
			g.fillRect(hx + 2, hy + 9, 2, 4);
			g.fillRect(hx + hw - 4, hy + 9, 2, 4);
		} else if (headStyle === 6) {
			// Visor slit + faceplate
			g.fillStyle = '#0e0a0c';
			g.fillRect(hx + 2, hy + 5, hw - 4, 2);
			g.fillStyle = eyeCol;
			g.fillRect(hx + 4, hy + 5, 4, 2);
		} else if (headStyle === 7) {
			// Broad-brimmed witch / hunter hat
			shadedRect(g, cloth, hx - 7, hy, hw + 14, 3);
			shadedPoly(g, cloth, [[hx, hy], [32, hy - 9], [hx + hw, hy]]);
		}

		// Right-hand Weapon
		drawWeapon(g, weaponKind, tx + bw + aw + 2, ty + 14, metal, wood, glow);

		// Left-hand Shield or Off-hand
		if (hasShield && anat !== 'robed') {
			const sx = tx - aw - 5;
			const sy = ty + 8;
			if (shieldStyle === 0) {
				// Round wooden/iron shield
				shadedRect(g, wood, sx, sy, 12, 14);
				shadedRect(g, metal, sx + 4, sy + 5, 4, 4);
			} else if (shieldStyle === 1) {
				// Tower kite shield
				shadedPoly(g, metal, [[sx, sy - 2], [sx + 12, sy - 2], [sx + 11, sy + 14], [sx + 6, sy + 20], [sx + 1, sy + 14]]);
				shadedRect(g, cloth, sx + 4, sy + 2, 4, 12);
			} else {
				// Spiked buckler
				shadedRect(g, metal, sx + 1, sy + 2, 10, 10);
				shadedRect(g, glow, sx + 4, sy + 5, 4, 4);
			}
		} else if (anat === 'robed') {
			// Floating grimoire or lantern in left hand
			shadedRect(g, glow, tx - aw - 3, ty + 12, 6, 7);
		}

		// Tail for winged/brute creatures
		if (anat === 'winged') {
			shadedPoly(g, skin, [[38, 44], [54, 48], [58, 40], [55, 52], [38, 48]]);
		}
	}

	// Crisp 1px #0E0A0C outline around the whole sprite
	outline1px(g, 64, 64);
}

/**
 * Returns a structurally unique 64x64 16-bit pixel-art creature/monster sprite texture.
 */
export function wholeMonsterTex(cat: string, seed: number): THREE.CanvasTexture {
	const key = `wm:${cat}:${seed}`;
	const hit = sprCache.get(key);
	if (hit) return hit;
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.imageSmoothingEnabled = false;
	drawWholeMonster(g, cat, seed);
	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	sprCache.set(key, t);
	return t;
}

// Seamless 64x64 architectural & surface texture synthesizer
function drawWholeTexture(g: CanvasRenderingContext2D, master: string, seed: number) {
	const r = new RNG(seed ^ 0x9e3779b9);
	const S = 64;

	if (master === 'medieval') {
		const plaster = r.pick([RAMPS.plaster, RAMPS.sand, RAMPS.ochre, RAMPS.stoneSkin]);
		const beam = r.pick([RAMPS.wood, RAMPS.leather, RAMPS.basalt]);
		const stone = r.pick([RAMPS.slate, RAMPS.stoneSkin, RAMPS.brick]);
		const style = r.int(0, 5);
		const winStyle = r.int(0, 4);

		// Base plaster with subtle pixel grain
		g.fillStyle = plaster[1];
		g.fillRect(0, 0, S, S);
		for (let i = 0; i < 180; i++) {
			g.fillStyle = r.chance(0.5) ? plaster[2] : plaster[0];
			g.fillRect(r.int(0, S - 1), r.int(0, S - 1), r.int(1, 3), 1);
		}
		// Stone footing along bottom (y=48..64)
		for (let y = 48; y < 64; y += 8) {
			const off = (y / 8) % 2 ? 8 : 0;
			for (let x = -16; x < 64; x += 16) {
				shadedRect(g, stone, (x + off + 64) % 64, y, 15, 7);
			}
		}
		// Timber framing geometry (6 distinct architectural layouts)
		shadedRect(g, beam, 0, 0, S, 4);
		shadedRect(g, beam, 0, 44, S, 4);
		shadedRect(g, beam, 0, 0, 4, 48);
		shadedRect(g, beam, 60, 0, 4, 48);
		if (style === 0) {
			// Classic center post + horizontal rail
			shadedRect(g, beam, 30, 0, 4, 48);
			shadedRect(g, beam, 0, 22, S, 4);
		} else if (style === 1) {
			// Diagonal X-bracing
			for (let i = 0; i < 40; i++) {
				g.fillStyle = beam[1];
				g.fillRect(4 + Math.round(i * 1.35), 4 + i, 4, 2);
				g.fillRect(56 - Math.round(i * 1.35), 4 + i, 4, 2);
			}
		} else if (style === 2) {
			// Triple vertical posts + chevron upper braces
			shadedRect(g, beam, 20, 0, 4, 48);
			shadedRect(g, beam, 40, 0, 4, 48);
			for (let i = 0; i < 16; i++) {
				g.fillStyle = beam[0];
				g.fillRect(4 + i, 20 - i, 3, 2);
				g.fillRect(57 - i, 20 - i, 3, 2);
			}
		} else if (style === 3) {
			// Horizontal plank cabin
			for (let y = 4; y < 44; y += 8) shadedRect(g, beam, 0, y, S, 7);
		} else if (style === 4) {
			// Brick quoins + stucco
			for (let y = 0; y < 48; y += 8) {
				shadedRect(g, RAMPS.brick, 0, y, (y / 8) % 2 ? 10 : 6, 7);
				shadedRect(g, RAMPS.brick, 64 - ((y / 8) % 2 ? 10 : 6), y, (y / 8) % 2 ? 10 : 6, 7);
			}
		} else {
			// Diamond lattice framing
			shadedRect(g, beam, 0, 22, S, 3);
			for (let i = 0; i < 20; i++) {
				g.fillStyle = beam[1];
				g.fillRect(32 - i, 4 + i, 3, 2);
				g.fillRect(30 + i, 4 + i, 3, 2);
			}
		}
		// Window / shutter design (5 distinct styles)
		const warmGlow = r.chance(0.65) ? RAMPS.ochre : RAMPS.slate;
		if (winStyle === 0) {
			// Shuttered square window
			shadedRect(g, beam, 22, 12, 20, 18);
			shadedRect(g, warmGlow, 25, 15, 14, 12);
			g.fillStyle = beam[0];
			g.fillRect(31, 15, 2, 12);
			g.fillRect(25, 20, 14, 2);
			shadedRect(g, RAMPS.forest, 15, 12, 7, 18);
			shadedRect(g, RAMPS.forest, 42, 12, 7, 18);
		} else if (winStyle === 1) {
			// Twin narrow arched windows
			for (const wx of [14, 38]) {
				shadedRect(g, beam, wx, 11, 12, 20);
				shadedRect(g, warmGlow, wx + 2, 14, 8, 15);
				g.fillStyle = beam[0];
				g.fillRect(wx + 5, 14, 2, 15);
			}
		} else if (winStyle === 2) {
			// Wide leaded bay window + flowerbox
			shadedRect(g, beam, 16, 12, 32, 16);
			shadedRect(g, warmGlow, 18, 14, 28, 12);
			g.fillStyle = beam[0];
			for (let x = 25; x < 44; x += 7) g.fillRect(x, 14, 1, 12);
			shadedRect(g, RAMPS.terracotta, 16, 28, 32, 5);
			g.fillStyle = RAMPS.moss[2];
			g.fillRect(18, 26, 28, 3);
		} else if (winStyle === 3) {
			// Round porthole / rose window
			shadedRect(g, stone, 24, 12, 16, 16);
			shadedRect(g, warmGlow, 27, 15, 10, 10);
			g.fillStyle = beam[0];
			g.fillRect(31, 15, 2, 10);
			g.fillRect(27, 19, 10, 2);
		}
		// Optional ivy tendrils
		if (r.chance(0.35)) {
			for (let i = 0; i < 24; i++) {
				g.fillStyle = r.pick(RAMPS.moss);
				g.fillRect(r.int(2, 18), r.int(2, 58), r.int(2, 5), r.int(2, 4));
			}
		}
	} else if (master === 'castle') {
		const stone = r.pick([RAMPS.slate, RAMPS.stoneSkin, RAMPS.sand, RAMPS.brick, RAMPS.basalt, RAMPS.frostSkin]);
		const bond = r.int(0, 4);
		g.fillStyle = '#18161a';
		g.fillRect(0, 0, S, S);
		if (bond === 0 || bond === 1) {
			// Ashlar or running brick courses (seamless wrap)
			const bh = bond === 0 ? 16 : 8;
			const bw = bond === 0 ? 32 : 16;
			for (let row = 0; row < S / bh; row++) {
				const off = row % 2 ? bw / 2 : 0;
				for (let x = -bw; x < S + bw; x += bw) {
					const bx = x + off;
					if (bx + bw <= 0 || bx >= S) continue;
					shadedRect(g, stone, bx + 1, row * bh + 1, bw - 2, bh - 2);
				}
			}
		} else if (bond === 2) {
			// Gothic pointed arch alcove + flanking ashlar
			for (let y = 0; y < S; y += 16) {
				shadedRect(g, stone, 0, y + 1, 16, 14);
				shadedRect(g, stone, 48, y + 1, 16, 14);
			}
			shadedRect(g, stone, 16, 0, 32, 64);
			g.fillStyle = '#141218';
			g.fillRect(26, 14, 12, 34);
			g.fillRect(29, 8, 6, 8);
			g.fillStyle = stone[2];
			g.fillRect(24, 12, 2, 36);
			g.fillRect(38, 12, 2, 36);
		} else if (bond === 3) {
			// Carved temple frieze + large blocks
			for (let y = 0; y < S; y += 16) {
				const bw = y === 16 ? 16 : 32;
				for (let x = 0; x < S; x += bw) shadedRect(g, stone, x + 1, y + 1, bw - 2, 14);
			}
			// Geometric frieze band at y=18..28
			for (let x = 2; x < S; x += 8) shadedRect(g, RAMPS.ochre, x, 20, 4, 8);
		} else {
			// Rough irregular boulders / cyclopean wall
			for (let y = 0; y < S; y += 16) {
				let x = (y % 32 === 0) ? 0 : -8;
				while (x < S) {
					const bw = r.pick([14, 18, 22, 26]);
					shadedRect(g, stone, x + 1, y + 1, bw - 2, 14);
					x += bw;
				}
			}
		}
		// Weathering: moss, cracks, or ember fissures
		const cond = r.int(0, 3);
		if (cond === 1) {
			for (let i = 0; i < 36; i++) {
				g.fillStyle = r.pick(RAMPS.moss);
				g.fillRect(r.int(0, 60), r.int(0, 60), r.int(2, 6), r.int(2, 4));
			}
		} else if (cond === 2) {
			g.fillStyle = '#0e0a0c';
			for (let i = 0; i < 8; i++) g.fillRect(r.int(4, 58), r.int(4, 58), 1, r.int(6, 14));
		}
	} else if (master === 'roof') {
		const ramp = r.pick([RAMPS.terracotta, RAMPS.slate, RAMPS.thatch, RAMPS.copper, RAMPS.wood, RAMPS.crimson]);
		const style = r.int(0, 4);
		g.fillStyle = ramp[0];
		g.fillRect(0, 0, S, S);
		if (style === 0) {
			// Barrel clay tiles (horizontal courses)
			for (let y = 0; y < S; y += 16) {
				const off = (y / 16) % 2 ? 8 : 0;
				for (let x = -16; x < S + 16; x += 16) shadedRect(g, ramp, x + off + 1, y + 1, 14, 14);
			}
		} else if (style === 1) {
			// Scalloped overlapping slate shingles
			for (let y = 0; y < S; y += 8) {
				const off = (y / 8) % 2 ? 6 : 0;
				for (let x = -12; x < S + 12; x += 12) {
					shadedRect(g, ramp, x + off + 1, y, 10, 7);
					g.fillStyle = ramp[0];
					g.fillRect(x + off + 1, y + 6, 2, 1);
					g.fillRect(x + off + 9, y + 6, 2, 1);
				}
			}
		} else if (style === 2) {
			// Bundled straw thatch
			for (let y = 0; y < S; y += 8) {
				for (let x = 0; x < S; x += 4) {
					g.fillStyle = r.pick(ramp);
					g.fillRect(x, y, 3, 7);
				}
				g.fillStyle = ramp[0];
				g.fillRect(0, y + 7, S, 1);
			}
		} else if (style === 3) {
			// Standing-seam copper / metal plates
			for (let x = 0; x < S; x += 16) {
				shadedRect(g, ramp, x + 1, 0, 14, S);
				g.fillStyle = ramp[0];
				g.fillRect(x, 0, 2, S);
			}
			for (let y = 16; y < S; y += 32) {
				g.fillStyle = ramp[0];
				g.fillRect(0, y, S, 2);
			}
		} else {
			// Wooden shake planks
			for (let y = 0; y < S; y += 12) {
				for (let x = 0; x < S; x += 8) shadedRect(g, ramp, x, y, 7, 11);
			}
		}
	} else if (master === 'cobble') {
		const stone = r.pick([RAMPS.slate, RAMPS.stoneSkin, RAMPS.sand, RAMPS.brick, RAMPS.basalt]);
		const pat = r.int(0, 3);
		g.fillStyle = '#1c1816';
		g.fillRect(0, 0, S, S);
		if (pat === 0) {
			// Rounded cobblestones
			for (let y = 0; y < S; y += 8) {
				const off = (y / 8) % 2 ? 4 : 0;
				for (let x = -8; x < S + 8; x += 8) shadedRect(g, stone, x + off + 1, y + 1, 6, 6);
			}
		} else if (pat === 1) {
			// Large square plaza flagstones
			for (let y = 0; y < S; y += 16) {
				const off = (y / 16) % 2 ? 8 : 0;
				for (let x = -16; x < S + 16; x += 16) shadedRect(g, stone, x + off + 1, y + 1, 14, 14);
			}
		} else if (pat === 2) {
			// Herringbone brick pavers
			for (let y = 0; y < S; y += 8) {
				for (let x = 0; x < S; x += 16) {
					shadedRect(g, stone, x + 1, y + 1, 14, 6);
				}
			}
		} else {
			// Mossy crypt slabs
			for (let y = 0; y < S; y += 32) {
				for (let x = 0; x < S; x += 32) shadedRect(g, stone, x + 1, y + 1, 30, 30);
			}
			for (let i = 0; i < 24; i++) {
				g.fillStyle = r.pick(RAMPS.moss);
				g.fillRect(r.int(0, 62), r.int(0, 62), 3, 2);
			}
		}
	} else if (master === 'grass') {
		const base = r.pick([RAMPS.moss, RAMPS.forest, RAMPS.ochre, RAMPS.sand]);
		g.fillStyle = base[1];
		g.fillRect(0, 0, S, S);
		for (let i = 0; i < 220; i++) {
			g.fillStyle = r.chance(0.5) ? base[0] : base[2];
			g.fillRect(r.int(0, S - 2), r.int(0, S - 2), r.int(1, 3), r.int(1, 2));
		}
		// Distinct flora clumps / pebbles / wildflowers
		const feat = r.int(0, 3);
		if (feat === 0) {
			for (let i = 0; i < 18; i++) {
				g.fillStyle = r.pick(['#e8dc90', '#e08860', '#c8d8f0']);
				g.fillRect(r.int(2, 61), r.int(2, 61), 2, 2);
			}
		} else if (feat === 1) {
			for (let i = 0; i < 12; i++) shadedRect(g, RAMPS.stoneSkin, r.int(2, 58), r.int(2, 58), r.int(3, 5), r.int(2, 4));
		}
	} else {
		// Cyber / steampunk / cosmic metal panels
		const hull = r.pick([RAMPS.iron, RAMPS.steel, RAMPS.basalt, RAMPS.bronze]);
		const led = r.pick([RAMPS.cyan, RAMPS.ember, RAMPS.gold, RAMPS.moss]);
		g.fillStyle = hull[0];
		g.fillRect(0, 0, S, S);
		shadedRect(g, hull, 2, 2, 28, 28);
		shadedRect(g, hull, 34, 2, 28, 28);
		shadedRect(g, hull, 2, 34, 28, 28);
		shadedRect(g, hull, 34, 34, 28, 28);
		// Rivets & indicator lights / cable runs
		g.fillStyle = hull[2];
		for (const p of [5, 25, 37, 57]) {
			g.fillRect(p, 5, 2, 2);
			g.fillRect(p, 57, 2, 2);
		}
		g.fillStyle = led[2];
		g.fillRect(10, 14, 12, 2);
		g.fillRect(42, 46, 12, 2);
		g.fillStyle = led[1];
		g.fillRect(31, 0, 2, 64);
	}
}

/**
 * Returns a structurally unique seamless 64x64 16-bit pixel-art texture.
 */
export function wholeTex(master: string, seed: number): THREE.CanvasTexture {
	const key = `wt:${master}:${seed}`;
	const hit = texCache.get(key);
	if (hit) return hit;
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d', { willReadFrequently: true })!;
	g.imageSmoothingEnabled = false;
	drawWholeTexture(g, master, seed);
	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	texCache.set(key, t);
	return t;
}
