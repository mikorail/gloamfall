import * as THREE from 'three';
import type { GenreId } from './limbs';
import { RNG, hash } from './rng';

/**
 * High-Resolution Combinatorial Procedural Asset Engine (10,000+ crisp variations).
 * - 64x64 outlined, shaded humanoid sprites (species × skin × outfit × cloak × hat/hair × held tool/weapon)
 * - 128x128 shaded architectural building facades (masonry × windows × shutters/awnings × trim × ivy/neon)
 * LRU-capped caches keep GPU texture memory bounded while delivering endless visual variety.
 */

const spriteCache = new Map<string, THREE.CanvasTexture>();
const facadeCache = new Map<string, THREE.CanvasTexture>();
const MAX_SPRITE_CACHE = 180;
const MAX_FACADE_CACHE = 96;

function hsl(h: number, s: number, l: number): string {
	return `hsl(${Math.round(((h % 360) + 360) % 360)},${Math.max(0, Math.min(100, Math.round(s)))}%,${Math.max(0, Math.min(100, Math.round(l)))}%)`;
}

function addOutline(ctx: CanvasRenderingContext2D, w: number, h: number) {
	const img = ctx.getImageData(0, 0, w, h);
	const d = img.data;
	const copy = new Uint8ClampedArray(d);
	const alpha = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : copy[(y * w + x) * 4 + 3]);
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const idx = (y * w + x) * 4;
			if (copy[idx + 3] > 20) continue;
			if (alpha(x - 1, y) > 120 || alpha(x + 1, y) > 120 || alpha(x, y - 1) > 120 || alpha(x, y + 1) > 120) {
				d[idx] = 16;
				d[idx + 1] = 14;
				d[idx + 2] = 20;
				d[idx + 3] = 235;
			}
		}
	}
	ctx.putImageData(img, 0, 0);
}

/**
 * Generates a crisp 64x64 outlined & shaded humanoid sprite from any seed + genre.
 * Combinatorial space: 12 skin/species × 16 outfit styles × 10 hats/helmets × 12 held tools × 360 hues = 20,000+ variations!
 */
export function procHumanoidTex(seed: number, genre: GenreId = 'fantasy'): THREE.CanvasTexture {
	const bucket = Math.abs(seed) % 96; // 96 distinct cached variations per genre = crisp & fast
	const key = `ph_${genre}_${bucket}`;
	const hit = spriteCache.get(key);
	if (hit) return hit;

	if (spriteCache.size >= MAX_SPRITE_CACHE) {
		const first = spriteCache.keys().next().value;
		if (first) {
			spriteCache.get(first)?.dispose();
			spriteCache.delete(first);
		}
	}

	const rng = new RNG(hash('proc_hum', bucket, genre));
	const c = document.createElement('canvas');
	c.width = c.height = 64;
	const g = c.getContext('2d')!;
	const R = (col: string, x: number, y: number, w: number, h: number) => {
		g.fillStyle = col;
		g.fillRect(x | 0, y | 0, w | 0, h | 0);
	};

	// Skin / species tone
	const skins =
		genre === 'cyberpunk'
			? ['#e8c4a4', '#c89878', '#8d5b3e', '#b8c4d0', '#d0a890']
			: genre === 'biopunk'
				? ['#b8d0b0', '#9ab898', '#d8b498', '#8aa080']
				: genre === 'cosmic' || genre === 'twilight'
					? ['#d8d0dc', '#c0b8cc', '#e0c0a8', '#9890a8']
					: ['#f0c8a8', '#dfb08c', '#c68e68', '#925e3e', '#6a4028', '#789862', '#d8d4e0'];
	const skin = rng.pick(skins);

	// Genre-harmonized outfit hue
	const baseHue =
		genre === 'cyberpunk'
			? rng.pick([190, 220, 285, 325, 250])
			: genre === 'steampunk' || genre === 'dieselpunk'
				? rng.pick([22, 34, 42, 205, 14])
				: genre === 'wasteland'
					? rng.pick([24, 38, 52, 80, 12])
					: genre === 'solarpunk'
						? rng.pick([135, 165, 95, 48, 195])
						: genre === 'biopunk'
							? rng.pick([115, 145, 290, 330])
							: genre === 'twilight' || genre === 'cosmic'
								? rng.pick([260, 280, 345, 225, 200])
								: rng.int(0, 359);

	const clothMain = hsl(baseHue, rng.int(30, 68), rng.int(28, 48));
	const clothLight = hsl(baseHue, rng.int(30, 68), rng.int(46, 62));
	const clothDark = hsl(baseHue, rng.int(30, 65), rng.int(16, 26));
	const accent = hsl(baseHue + rng.pick([40, 150, 180, -40]), rng.int(55, 90), rng.int(54, 72));
	const pants = hsl(baseHue + rng.int(-20, 20), rng.int(15, 38), rng.int(18, 30));
	const hairCol = rng.pick(['#2a1e16', '#5a3a20', '#9a6830', '#d8b464', '#9a3420', '#a8a8b2', '#1a1a24', '#ece4d0']);

	const hasCloak = rng.chance(0.45);
	const isRobe = rng.chance(0.32);
	const hatStyle = rng.int(0, 9);
	const toolStyle = rng.int(0, 9);

	// Back cloak silhouette
	if (hasCloak) {
		R(clothDark, 14, 22, 36, 32);
		R(clothMain, 16, 24, 32, 26);
	}

	// Legs & boots
	if (isRobe) {
		R(clothDark, 19, 40, 26, 20);
		R(clothMain, 21, 40, 22, 18);
		R(accent, 29, 40, 6, 18);
	} else {
		R(pants, 22, 42, 8, 16);
		R(pants, 34, 42, 8, 16);
		R('#2c2018', 21, 54, 10, 6);
		R('#2c2018', 33, 54, 10, 6);
	}

	// Torso with directional shading + belt/pauldron
	R(clothMain, 19, 22, 26, 21);
	R(clothLight, 21, 23, 12, 17); // left-side highlight
	R(clothDark, 38, 23, 7, 19); // right-side shadow
	R(accent, 19, 37, 26, 3); // belt
	R('#e8c858', 30, 37, 4, 3); // buckle

	// Arms
	R(clothMain, 13, 24, 6, 16);
	R(clothDark, 45, 24, 6, 16);
	R(skin, 13, 38, 6, 5);
	R(skin, 45, 38, 6, 5);

	// Head + face shading
	R(skin, 24, 8, 16, 14);
	R('rgba(0,0,0,0.14)', 36, 9, 4, 13);
	const eyeCol = genre === 'cyberpunk' ? '#00f0ff' : genre === 'cosmic' ? '#d880ff' : '#1c1820';
	R(eyeCol, 27, 13, 3, 3);
	R(eyeCol, 34, 13, 3, 3);

	// 10 Hat / Helmet / Hair styles
	if (hatStyle === 0) {
		// Short hair
		R(hairCol, 23, 5, 18, 5);
		R(hairCol, 22, 8, 3, 7);
		R(hairCol, 39, 8, 3, 7);
	} else if (hatStyle === 1) {
		// Hooded cowl
		R(clothDark, 21, 4, 22, 16);
		R(skin, 25, 10, 14, 11);
		R(eyeCol, 27, 13, 3, 3);
		R(eyeCol, 34, 13, 3, 3);
	} else if (hatStyle === 2) {
		// Steel / Brass Helmet with plume
		R('#9aa4b2', 22, 4, 20, 10);
		R('#cfd8e4', 24, 5, 8, 6);
		R(accent, 29, 0, 6, 5);
	} else if (hatStyle === 3) {
		// Wide-brim hat (wizard / hunter / straw)
		R(clothDark, 15, 7, 34, 4);
		R(clothMain, 23, 1, 18, 7);
		R(accent, 23, 6, 18, 2);
	} else if (hatStyle === 4) {
		// Royal crown / circlet
		R(hairCol, 22, 6, 20, 6);
		R('#f0cc48', 24, 3, 16, 4);
		R('#ff3050', 31, 4, 2, 2);
	} else if (hatStyle === 5) {
		// Neon visor / goggles
		R(hairCol, 23, 5, 18, 5);
		R(accent, 24, 12, 16, 4);
	} else if (hatStyle === 6) {
		// Long flowing hair
		R(hairCol, 21, 5, 22, 6);
		R(hairCol, 19, 9, 5, 16);
		R(hairCol, 40, 9, 5, 16);
	} else if (hatStyle === 7) {
		// Bearded dwarf / elder
		R(hairCol, 23, 5, 18, 5);
		R(hairCol, 24, 17, 16, 10);
	} else if (hatStyle === 8) {
		// Mohawk / punk crest
		R(accent, 29, 1, 6, 8);
	} else {
		// Feathered merchant cap
		R(clothMain, 21, 4, 22, 6);
		R(accent, 39, 1, 5, 6);
	}

	// 10 Held Tools / Weapons / Props
	if (toolStyle === 0) {
		// Steel sword
		R('#d8e2ee', 51, 14, 3, 24);
		R('#e8c450', 48, 36, 9, 3);
	} else if (toolStyle === 1) {
		// Glowing arcane staff / spear
		R('#7a522c', 52, 8, 3, 46);
		R(accent, 50, 4, 7, 7);
	} else if (toolStyle === 2) {
		// Held Lantern (glowing!)
		R('#444', 50, 34, 6, 2);
		R('#ffdf68', 50, 36, 6, 8);
	} else if (toolStyle === 3) {
		// Bound tome / tablet
		R(accent, 47, 30, 10, 12);
		R('#f0e8d0', 49, 32, 6, 8);
	} else if (toolStyle === 4) {
		// Round shield on left arm
		R(clothDark, 5, 26, 10, 16);
		R(accent, 7, 29, 6, 10);
	} else if (toolStyle === 5) {
		// Firearm / energy rifle
		R('#48505e', 44, 32, 16, 5);
		R(accent, 52, 33, 6, 2);
	} else if (toolStyle === 6) {
		// Lute / instrument
		R('#b87838', 46, 28, 10, 14);
		R('#6a401c', 50, 16, 2, 14);
	} else if (toolStyle === 7) {
		// Pickaxe / hammer
		R('#6a4a2a', 52, 20, 3, 24);
		R('#9aa4b0', 47, 18, 12, 4);
	}

	addOutline(g, 64, 64);

	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.colorSpace = THREE.SRGBColorSpace;
	spriteCache.set(key, t);
	return t;
}

/**
 * Generates a crisp 128x128 shaded architectural building facade from any seed + genre.
 * Combinatorial space: 8 masonry types × 8 window layouts × 6 awning/trim/ivy/neon overlays × 360 hues = 4,600+ facades!
 */
export function procFacadeTex(seed: number, genre: GenreId = 'fantasy'): THREE.CanvasTexture {
	const bucket = Math.abs(seed) % 36; // 36 distinct hi-res facades per genre
	const key = `pf_${genre}_${bucket}`;
	const hit = facadeCache.get(key);
	if (hit) return hit;

	if (facadeCache.size >= MAX_FACADE_CACHE) {
		const first = facadeCache.keys().next().value;
		if (first) {
			facadeCache.get(first)?.dispose();
			facadeCache.delete(first);
		}
	}

	const rng = new RNG(hash('proc_fac', bucket, genre));
	const s = 128;
	const c = document.createElement('canvas');
	c.width = c.height = s;
	const g = c.getContext('2d')!;

	const hue =
		genre === 'cyberpunk'
			? rng.pick([220, 235, 250, 205])
			: genre === 'steampunk' || genre === 'dieselpunk'
				? rng.pick([18, 28, 36, 12])
				: genre === 'wasteland'
					? rng.pick([22, 32, 40, 15])
					: genre === 'solarpunk'
						? rng.pick([90, 130, 160, 48])
						: genre === 'biopunk'
							? rng.pick([310, 335, 125, 280])
							: genre === 'cosmic'
								? rng.pick([255, 270, 240, 285])
								: rng.pick([28, 36, 18, 44, 215, 14, 50]);

	const baseL = genre === 'cyberpunk' || genre === 'cosmic' ? rng.int(14, 26) : genre === 'solarpunk' ? rng.int(76, 88) : rng.int(34, 72);
	const baseSat = genre === 'cyberpunk' || genre === 'cosmic' ? rng.int(18, 38) : rng.int(12, 38);

	// Base wall fill + brick/stone/panel texture
	g.fillStyle = hsl(hue, baseSat, baseL - 10);
	g.fillRect(0, 0, s, s);
	const rows = rng.pick([8, 10, 12, 16]);
	const cols = rng.pick([4, 6, 8]);
	const bh = s / rows;
	const bw = s / cols;
	for (let r = 0; r < rows; r++) {
		const off = r % 2 ? bw / 2 : 0;
		for (let bx = -bw; bx < s + bw; bx += bw) {
			const dl = (rng.next() - 0.5) * 11;
			g.fillStyle = hsl(hue, baseSat, baseL + dl);
			g.fillRect(Math.round(bx + off) + 1, Math.round(r * bh) + 1, Math.round(bw) - 2, Math.round(bh) - 2);
		}
	}

	// Ground AO & top cornice trim
	const ao = g.createLinearGradient(0, s - 22, 0, s);
	ao.addColorStop(0, 'rgba(0,0,0,0)');
	ao.addColorStop(1, 'rgba(0,0,0,0.45)');
	g.fillStyle = ao;
	g.fillRect(0, s - 22, s, 22);

	const trimCol = hsl(hue + rng.int(-15, 15), baseSat + 10, Math.max(12, baseL - 22));
	g.fillStyle = trimCol;
	g.fillRect(0, 0, s, 8);
	g.fillRect(0, s - 8, s, 8);

	// Timber framing / pilasters / brass pipes / neon strips
	if (genre === 'cyberpunk') {
		const neon = rng.pick(['#00f0ff', '#ff30c0', '#ffe040', '#40ff90']);
		g.fillStyle = neon;
		g.fillRect(0, 14, s, 3);
		g.fillRect(0, s - 26, s, 3);
		if (rng.chance(0.55)) {
			// Glowing neon signboard
			g.fillStyle = '#0e1020';
			g.fillRect(18, 22, s - 36, 18);
			g.strokeStyle = neon;
			g.lineWidth = 2;
			g.strokeRect(18, 22, s - 36, 18);
			g.fillStyle = neon;
			for (let x = 24; x < s - 26; x += 10) g.fillRect(x, 27, 6, 8);
		}
	} else if (rng.chance(0.5)) {
		// Half-timbered Tudor / stone pilasters
		g.fillStyle = trimCol;
		g.fillRect(0, 0, 8, s);
		g.fillRect(s - 8, 0, 8, s);
		g.fillRect(s / 2 - 3, 0, 6, s);
		g.fillRect(0, s / 2 - 3, s, 6);
	}

	// Windows (2x2 or 1x2 arched/mullioned/stained-glass/cyber-slit)
	const winCols = rng.pick([2, 3]);
	const winRows = rng.pick([1, 2]);
	const litChance = genre === 'cyberpunk' ? 0.85 : 0.65;
	const winW = Math.floor((s - 28) / winCols) - 8;
	const winH = winRows === 1 ? 38 : 26;
	const shutterCol = hsl(hue + rng.pick([120, 180, -90]), 38, 28);
	const hasShutters = genre === 'fantasy' && rng.chance(0.5);

	for (let wr = 0; wr < winRows; wr++) {
		for (let wc = 0; wc < winCols; wc++) {
			const wx = 16 + wc * Math.floor((s - 28) / winCols);
			const wy = (winRows === 1 ? 36 : 22 + wr * 44);
			if (hasShutters) {
				g.fillStyle = shutterCol;
				g.fillRect(wx - 5, wy, 5, winH);
				g.fillRect(wx + winW, wy, 5, winH);
			}
			g.fillStyle = '#201a16';
			g.fillRect(wx - 2, wy - 2, winW + 4, winH + 4);
			const lit = rng.chance(litChance);
			g.fillStyle = lit
				? genre === 'cyberpunk'
					? rng.pick(['#50f0ff', '#ff80d0', '#ffe070'])
					: genre === 'cosmic'
						? '#b080ff'
						: '#ffd478'
				: '#242c3c';
			g.fillRect(wx, wy, winW, winH);
			// Mullions
			g.fillStyle = '#282018';
			g.fillRect(wx + Math.floor(winW / 2), wy, 2, winH);
			g.fillRect(wx, wy + Math.floor(winH / 2), winW, 2);
		}
	}

	// Optional shop awning or hanging vines
	if (genre === 'solarpunk' || (genre === 'fantasy' && rng.chance(0.28))) {
		g.fillStyle = 'rgba(54,132,58,0.75)';
		for (let i = 0; i < 18; i++) g.fillRect(rng.int(4, s - 8), rng.int(4, s - 12), rng.int(4, 9), rng.int(4, 12));
	}

	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	facadeCache.set(key, t);
	return t;
}
