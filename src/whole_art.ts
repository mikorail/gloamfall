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

const texCache = new TexCache(256);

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
