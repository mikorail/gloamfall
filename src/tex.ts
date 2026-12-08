import { whenArt } from './art';
import { pixelate, pixelLook } from './pixel';
import { wholeTex } from './whole_art';
import * as THREE from 'three';
import { RNG } from './rng';

type RGB = [number, number, number];
const cache = new Map<string, THREE.CanvasTexture>();
const rgb = (r: number, g: number, b: number) => `rgb(${Math.max(0, Math.min(255, r | 0))},${Math.max(0, Math.min(255, g | 0))},${Math.max(0, Math.min(255, b | 0))})`;

function make(name: string, draw: (g: CanvasRenderingContext2D, r: RNG, s: number) => void, size = 64): THREE.CanvasTexture {
	const hit = cache.get(name);
	if (hit) return hit;
	const c = document.createElement('canvas');
	c.width = c.height = size;
	const g = c.getContext('2d')!;
	let seed = 7;
	for (const ch of name) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
	draw(g, new RNG(seed), size);
	const t = new THREE.CanvasTexture(c);
	t.magFilter = THREE.NearestFilter;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.colorSpace = THREE.SRGBColorSpace;
	cache.set(name, t);
	return t;
}

function noise(g: CanvasRenderingContext2D, r: RNG, s: number, base: RGB, v: number) {
	for (let y = 0; y < s; y++)
		for (let x = 0; x < s; x++) {
			const d = (r.next() - 0.5) * v;
			g.fillStyle = rgb(base[0] + d, base[1] + d, base[2] + d);
			g.fillRect(x, y, 1, 1);
		}
}

function bricks(g: CanvasRenderingContext2D, r: RNG, s: number, base: RGB, mortar: RGB, rows: number, bw: number, tint = 16) {
	g.fillStyle = rgb(...mortar);
	g.fillRect(0, 0, s, s);
	const bh = s / rows;
	for (let row = 0; row < rows; row++) {
		const off = row % 2 ? bw / 2 : 0;
		for (let bx = -bw; bx < s + bw; bx += bw) {
			const d = (r.next() - 0.5) * tint * 2;
			const x0 = Math.round(bx + off);
			const y0 = Math.round(row * bh);
			for (let yy = 1; yy < bh; yy++)
				for (let xx = 1; xx < bw; xx++) {
					const px = x0 + xx;
					if (px < 0 || px >= s) continue;
					const n = (r.next() - 0.5) * 12;
					g.fillStyle = rgb(base[0] + d + n, base[1] + d + n, base[2] + d + n);
					g.fillRect(px, y0 + yy, 1, 1);
				}
		}
	}
}

function speckle(g: CanvasRenderingContext2D, r: RNG, s: number, col: RGB, n: number, a = 0.6) {
	g.globalAlpha = a;
	g.fillStyle = rgb(...col);
	for (let i = 0; i < n; i++) g.fillRect(r.int(0, s - 1), r.int(0, s - 1), r.int(1, 2), r.int(1, 2));
	g.globalAlpha = 1;
}

/** a building's front door: one of the plain doors set in a pale frame */
function framed(g: CanvasRenderingContext2D, r: RNG, s: number, door: string) {
	noise(g, r, s, [204, 186, 150], 10);
	const c = document.createElement('canvas');
	c.width = c.height = s;
	drawers[door](c.getContext('2d')!, r, s);
	g.fillStyle = rgb(70, 46, 26);
	g.fillRect(8, 6, s - 16, s - 6);
	g.drawImage(c, 11, 9, s - 22, s - 9);
}

const drawers: Record<string, (g: CanvasRenderingContext2D, r: RNG, s: number) => void> = {
	moss(g, r, s) {
		bricks(g, r, s, [88, 98, 84], [46, 52, 44], 8, 16);
		speckle(g, r, s, [60, 120, 50], 70, 0.55);
	},
	ruin(g, r, s) {
		bricks(g, r, s, [128, 104, 90], [66, 54, 48], 8, 16, 20);
		speckle(g, r, s, [70, 110, 120], 40, 0.4);
	},
	rock(g, r, s) {
		noise(g, r, s, [92, 76, 62], 26);
		for (let i = 0; i < 14; i++) {
			g.fillStyle = rgb(60, 48, 40);
			g.globalAlpha = 0.5;
			g.beginPath();
			g.ellipse(r.int(0, s), r.int(0, s), r.int(3, 9), r.int(2, 6), 0, 0, 7);
			g.fill();
		}
		g.globalAlpha = 1;
	},
	water_wall(g, r, s) {
		bricks(g, r, s, [68, 96, 112], [36, 54, 68], 8, 16, 16);
		speckle(g, r, s, [50, 140, 130], 75, 0.5);
	},
	fire_wall(g, r, s) {
		bricks(g, r, s, [54, 44, 46], [28, 18, 20], 8, 16, 14);
		speckle(g, r, s, [220, 86, 28], 55, 0.55);
	},
	ice_wall(g, r, s) {
		bricks(g, r, s, [140, 186, 212], [86, 132, 168], 8, 16, 18);
		speckle(g, r, s, [225, 244, 255], 80, 0.6);
	},
	f_crypt(g, r, s) {
		bricks(g, r, s, [74, 76, 72], [38, 40, 38], 4, 32, 10);
	},
	f_ruin(g, r, s) {
		bricks(g, r, s, [96, 86, 74], [50, 44, 38], 4, 32, 12);
		speckle(g, r, s, [60, 90, 100], 30, 0.35);
	},
	cave_rock(g, r, s) {
		noise(g, r, s, [112, 94, 82], 24);
		// uneven strata and pockets, with no masonry or openings
		for (let i = 0; i < 26; i++) {
			g.fillStyle = r.chance(0.5) ? 'rgba(46,36,32,0.45)' : 'rgba(156,132,112,0.3)';
			g.beginPath();
			g.ellipse(r.int(0, s), r.int(0, s), r.int(4, 16), r.int(2, 6), r.range(-0.4, 0.4), 0, 7);
			g.fill();
		}
		speckle(g, r, s, [30, 24, 22], 60, 0.6);
	},
	flora(g, r, s) {
		// near-white grain so each species' own colour shows through
		noise(g, r, s, [222, 222, 222], 40);
		speckle(g, r, s, [160, 160, 160], 90, 0.5);
	},
	f_cave(g, r, s) {
		noise(g, r, s, [70, 56, 44], 22);
		speckle(g, r, s, [40, 32, 26], 40, 0.5);
	},
	f_water(g, r, s) {
		bricks(g, r, s, [62, 84, 96], [32, 48, 58], 4, 32, 10);
		speckle(g, r, s, [80, 150, 180], 45, 0.45);
	},
	f_fire(g, r, s) {
		noise(g, r, s, [48, 38, 36], 18);
		speckle(g, r, s, [200, 72, 20], 40, 0.5);
	},
	f_ice(g, r, s) {
		noise(g, r, s, [156, 198, 224], 20);
		speckle(g, r, s, [230, 248, 255], 60, 0.65);
	},
	water(g, r, s) {
		noise(g, r, s, [34, 96, 140], 12);
		// short scattered ripples, never whole rows, so tiles side by side show no stripes
		g.fillStyle = rgb(78, 150, 196);
		g.globalAlpha = 0.45;
		for (let i = 0; i < 14; i++) g.fillRect(r.int(0, s - 10), r.int(0, s - 2), r.int(4, 10), 1);
		g.globalAlpha = 1;
		speckle(g, r, s, [150, 206, 232], 18, 0.45);
	},
	water_shallow(g, r, s) {
		noise(g, r, s, [42, 110, 150], 12);
		speckle(g, r, s, [96, 168, 204], 30, 0.5);
		speckle(g, r, s, [170, 216, 236], 14, 0.4);
	},
	lava(g, r, s) {
		noise(g, r, s, [215, 62, 14], 38);
		for (let i = 0; i < 6; i++) {
			g.fillStyle = rgb(255, 224, 72);
			g.globalAlpha = 0.72;
			g.fillRect(r.int(0, s - 18), r.int(0, s - 4), r.int(10, 24), 3);
		}
		g.globalAlpha = 1;
		speckle(g, r, s, [255, 240, 130], 70, 0.8);
		speckle(g, r, s, [58, 18, 14], 65, 0.65);
	},
	lava_crust(g, r, s) {
		noise(g, r, s, [46, 36, 36], 18);
		g.strokeStyle = rgb(255, 118, 24);
		g.lineWidth = 2;
		for (let i = 0; i < 6; i++) {
			g.beginPath();
			g.moveTo(r.int(0, s), r.int(0, s));
			g.lineTo(r.int(0, s), r.int(0, s));
			g.stroke();
		}
		speckle(g, r, s, [255, 195, 50], 30, 0.75);
	},
	ice(g, r, s) {
		noise(g, r, s, [178, 214, 232], 10);
		speckle(g, r, s, [220, 238, 246], 30, 0.5);
		speckle(g, r, s, [138, 186, 214], 24, 0.45);
	},
	ice_deep(g, r, s) {
		noise(g, r, s, [156, 198, 222], 12);
		speckle(g, r, s, [212, 234, 244], 36, 0.5);
	},
	sand_dune(g, r, s) {
		noise(g, r, s, [214, 182, 122], 20);
		for (let y = 4; y < s; y += 8) {
			g.fillStyle = rgb(192, 156, 98);
			g.globalAlpha = 0.45;
			g.fillRect(0, y, s, 2);
		}
		g.globalAlpha = 1;
	},
	poison_water(g, r, s) {
		noise(g, r, s, [44, 108, 38], 24);
		speckle(g, r, s, [145, 245, 62], 85, 0.78);
		speckle(g, r, s, [120, 48, 138], 35, 0.55);
	},
	trap(g, r, s) {
		bricks(g, r, s, [76, 72, 68], [40, 38, 36], 4, 32, 8);
		g.fillStyle = rgb(28, 24, 24);
		for (let y = 12; y < s; y += 16)
			for (let x = 12; x < s; x += 16) {
				g.fillRect(x, y, 4, 4);
				g.fillStyle = rgb(160, 150, 130);
				g.fillRect(x + 1, y + 1, 2, 2);
				g.fillStyle = rgb(28, 24, 24);
			}
	},
	plate(g, r, s) {
		bricks(g, r, s, [70, 66, 62], [36, 34, 32], 4, 32, 8);
		g.fillStyle = rgb(34, 30, 28);
		g.fillRect(8, 8, s - 16, s - 16);
		g.fillStyle = rgb(148, 132, 100);
		g.fillRect(11, 11, s - 22, s - 22);
		g.fillStyle = rgb(190, 172, 130);
		g.fillRect(15, 15, s - 30, 3);
	},
	door(g, r, s) {
		for (let x = 0; x < s; x += 8) {
			const d = (r.next() - 0.5) * 20;
			g.fillStyle = rgb(110 + d, 74 + d, 40 + d);
			g.fillRect(x, 0, 7, s);
			g.fillStyle = rgb(50, 32, 18);
			g.fillRect(x + 7, 0, 1, s);
		}
		g.fillStyle = rgb(60, 60, 66);
		g.fillRect(0, 12, s, 4);
		g.fillRect(0, 48, s, 4);
		g.fillStyle = rgb(200, 180, 80);
		g.fillRect(s - 14, 30, 4, 4);
	},
	/** an arched door of broad planks with studded bands */
	door_2(g, r, s) {
		noise(g, r, s, [96, 92, 86], 10);
		g.fillStyle = rgb(18, 12, 10);
		g.fillRect(6, 10, s - 12, s - 10);
		g.beginPath();
		g.arc(s / 2, 12, s / 2 - 6, Math.PI, 0);
		g.fill();
		for (let x = 8; x < s - 8; x += 12) {
			const d = (r.next() - 0.5) * 18;
			g.fillStyle = rgb(124 + d, 84 + d, 46 + d);
			g.fillRect(x, 8, 11, s - 8);
		}
		g.fillStyle = rgb(40, 40, 46);
		for (const y of [20, 44]) {
			g.fillRect(8, y, s - 16, 3);
			for (let x = 10; x < s - 10; x += 6) g.fillRect(x, y - 1, 2, 5);
		}
		g.fillStyle = rgb(200, 170, 70);
		g.fillRect(s - 18, 32, 4, 4);
	},
	/** a painted door with a small barred window */
	door_3(g, r, s) {
		const paint = r.pick([[120, 40, 34], [40, 70, 110], [50, 90, 56], [140, 110, 50]] as RGB[]);
		noise(g, r, s, paint, 12);
		g.fillStyle = rgb(paint[0] * 0.6, paint[1] * 0.6, paint[2] * 0.6);
		g.fillRect(6, 6, s - 12, 2);
		g.fillRect(6, s / 2, s - 12, 2);
		g.fillRect(6, 6, 2, s - 6);
		g.fillRect(s - 8, 6, 2, s - 6);
		g.fillStyle = rgb(16, 14, 18);
		g.fillRect(s / 2 - 8, 14, 16, 10);
		g.fillStyle = rgb(80, 80, 88);
		for (let x = s / 2 - 6; x < s / 2 + 8; x += 4) g.fillRect(x, 14, 1, 10);
		g.fillStyle = rgb(220, 190, 80);
		g.fillRect(s - 16, 36, 4, 4);
	},
	/** a woven or hide hanging in a dark doorway */
	door_4(g, r, s) {
		noise(g, r, s, [30, 22, 18], 8);
		const cloth = r.pick([[150, 60, 40], [60, 90, 100], [170, 130, 70], [110, 70, 110]] as RGB[]);
		for (let x = 6; x < s - 6; x += 7) {
			const k = x % 14 < 7 ? 1 : 0.78;
			g.fillStyle = rgb(cloth[0] * k, cloth[1] * k, cloth[2] * k);
			g.fillRect(x, 6, 7, s - 10 - (x % 3) * 2);
		}
		g.fillStyle = rgb(230, 200, 130);
		for (const y of [20, 44]) for (let x = 8; x < s - 8; x += 8) g.fillRect(x, y, 4, 3);
		g.fillStyle = rgb(90, 60, 36);
		g.fillRect(2, 2, s - 4, 5);
	},
	/** carved double doors with bronze ring pulls */
	door_5(g, r, s) {
		noise(g, r, s, r.pick([[92, 58, 36], [70, 66, 62], [120, 36, 30]] as RGB[]), 10);
		g.fillStyle = 'rgba(0,0,0,0.45)';
		g.fillRect(s / 2 - 1, 0, 2, s);
		for (const x of [5, s / 2 + 4]) for (const y of [6, 36]) {
			g.fillStyle = 'rgba(0,0,0,0.35)';
			g.fillRect(x, y, s / 2 - 9, 22);
			g.fillStyle = 'rgba(255,230,180,0.14)';
			g.fillRect(x + 3, y + 3, s / 2 - 15, 16);
		}
		g.fillStyle = rgb(196, 150, 70);
		for (const x of [s / 2 - 8, s / 2 + 4]) {
			g.fillRect(x, 30, 5, 2);
			g.fillRect(x, 36, 5, 2);
			g.fillRect(x, 30, 2, 8);
			g.fillRect(x + 3, 30, 2, 8);
		}
	},
	/** a sliding lattice screen */
	door_6(g, r, s) {
		noise(g, r, s, [214, 204, 176], 8);
		g.fillStyle = rgb(78, 50, 32);
		for (let x = 2; x < s; x += 12) g.fillRect(x, 0, 2, s - 14);
		for (let y = 2; y < s - 14; y += 12) g.fillRect(0, y, s, 2);
		g.fillRect(0, s - 14, s, 14);
		g.fillRect(s / 2 - 2, 0, 4, s);
	},
	locked_door(g, r, s) {
		drawers.door(g, r, s);
		g.fillStyle = rgb(36, 36, 42);
		g.fillRect(0, 26, s, 12);
		g.fillStyle = rgb(230, 190, 60);
		g.fillRect(s / 2 - 4, 28, 8, 8);
		g.fillStyle = rgb(16, 12, 10);
		g.fillRect(s / 2 - 1, 30, 2, 4);
	},
	grass(g, r, s) {
		noise(g, r, s, [62, 112, 48], 22);
		speckle(g, r, s, [90, 150, 60], 60, 0.7);
		speckle(g, r, s, [40, 80, 34], 40, 0.7);
	},
	path(g, r, s) {
		noise(g, r, s, [156, 134, 98], 20);
		speckle(g, r, s, [110, 96, 72], 50, 0.7);
		speckle(g, r, s, [190, 170, 130], 30, 0.7);
	},
	bwall(g, r, s) {
		noise(g, r, s, [204, 186, 150], 14);
		g.fillStyle = rgb(86, 58, 34);
		g.fillRect(0, 0, s, 6);
		g.fillRect(0, s - 6, s, 6);
		g.fillRect(0, 0, 5, s);
		g.fillRect(s - 5, 0, 5, s);
		g.fillRect(s / 2 - 2, 0, 4, s);
		g.fillRect(8, 24, s - 16, 3);
	},
	bwall2(g, r, s) {
		bricks(g, r, s, [144, 138, 132], [86, 82, 78], 8, 16, 14);
		g.fillStyle = rgb(70, 56, 42);
		g.fillRect(18, 16, 28, 22);
		g.fillStyle = rgb(210, 180, 110);
		g.fillRect(21, 19, 10, 16);
		g.fillRect(33, 19, 10, 16);
	},
	bwall3(g, r, s) {
		noise(g, r, s, [168, 126, 98], 18);
		g.fillStyle = rgb(92, 56, 36);
		for (let y = 0; y < s; y += 16) g.fillRect(0, y, s, 2);
		g.fillStyle = rgb(58, 42, 30);
		g.fillRect(0, 0, 4, s);
		g.fillRect(s - 4, 0, 4, s);
	},
	bdoor_2(g, r, s) {
		framed(g, r, s, 'door_2');
	},
	bdoor_3(g, r, s) {
		framed(g, r, s, 'door_3');
	},
	bdoor_4(g, r, s) {
		framed(g, r, s, 'door_4');
	},
	bdoor_5(g, r, s) {
		framed(g, r, s, 'door_5');
	},
	bdoor_6(g, r, s) {
		framed(g, r, s, 'door_6');
	},
	bdoor(g, r, s) {
		noise(g, r, s, [204, 186, 150], 10);
		g.fillStyle = rgb(70, 46, 26);
		g.fillRect(8, 6, s - 16, s - 6);
		g.fillStyle = rgb(110, 76, 42);
		g.fillRect(11, 9, s - 22, s - 9);
		g.fillStyle = rgb(60, 40, 22);
		g.fillRect(s / 2 - 1, 9, 2, s - 9);
		g.fillStyle = rgb(210, 180, 70);
		g.fillRect(s / 2 + 5, 36, 4, 4);
	},
	gate(g, r, s) {
		bricks(g, r, s, [112, 108, 102], [60, 58, 54], 8, 16);
		g.fillStyle = rgb(12, 10, 14);
		g.beginPath();
		g.moveTo(12, s);
		g.lineTo(12, 28);
		g.arc(s / 2, 28, 20, Math.PI, 0);
		g.lineTo(s - 12, s);
		g.fill();
		g.fillStyle = rgb(190, 60, 40);
		g.fillRect(s / 2 - 2, 6, 4, 8);
	},
	tree(g, r, s) {
		noise(g, r, s, [36, 82, 36], 26);
		for (let i = 0; i < 26; i++) {
			g.fillStyle = rgb(24 + r.int(0, 40), 70 + r.int(0, 50), 28 + r.int(0, 30));
			g.beginPath();
			g.arc(r.int(0, s), r.int(0, s), r.int(3, 8), 0, 7);
			g.fill();
		}
	},
	wood(g, r, s) {
		for (let y = 0; y < s; y += 8) {
			const d = (r.next() - 0.5) * 24;
			g.fillStyle = rgb(124 + d, 88 + d, 52 + d);
			g.fillRect(0, y, s, 7);
			g.fillStyle = rgb(60, 40, 24);
			g.fillRect(0, y + 7, s, 1);
			g.fillRect(r.int(0, s - 1), y, 1, 7);
		}
		speckle(g, r, s, [80, 56, 32], 40, 0.5);
	},
	iwall(g, r, s) {
		noise(g, r, s, [196, 176, 140], 12);
		for (let x = 0; x < s; x += 10) {
			g.fillStyle = rgb(96 + r.int(0, 20), 64 + r.int(0, 14), 36);
			g.fillRect(x, 34, 9, 30);
			g.fillStyle = rgb(50, 32, 18);
			g.fillRect(x + 9, 34, 1, 30);
		}
		g.fillStyle = rgb(70, 46, 26);
		g.fillRect(0, 31, s, 4);
	},
	table(g, r, s) {
		for (let x = 0; x < s; x += 8) {
			const d = (r.next() - 0.5) * 18;
			g.fillStyle = rgb(140 + d, 100 + d, 60 + d);
			g.fillRect(x, 0, 7, s);
			g.fillStyle = rgb(60, 40, 22);
			g.fillRect(x + 7, 0, 1, s);
		}
	},
	bed(g, r, s) {
		noise(g, r, s, [146, 48, 48], 16);
		g.fillStyle = rgb(230, 222, 200);
		g.fillRect(4, 4, s - 8, 16);
		g.fillStyle = rgb(88, 58, 32);
		g.fillRect(0, 0, s, 4);
		g.fillRect(0, s - 4, s, 4);
	},
	altar(g, r, s) {
		bricks(g, r, s, [196, 192, 182], [130, 126, 118], 4, 16, 10);
		g.fillStyle = rgb(220, 180, 60);
		g.fillRect(8, 20, s - 16, 6);
		g.fillRect(s / 2 - 4, 8, 8, 34);
	},
	city_wall(g, r, s) {
		bricks(g, r, s, [132, 128, 120], [72, 68, 64], 6, 20, 14);
		g.fillStyle = rgb(60, 56, 52);
		for (let x = 0; x < s; x += 16) g.fillRect(x, 0, 8, 8);
	},
	bridge(g, r, s) {
		for (let y = 0; y < s; y += 8) {
			const d = (r.next() - 0.5) * 18;
			g.fillStyle = rgb(138 + d, 96 + d, 56 + d);
			g.fillRect(0, y, s, 7);
			g.fillStyle = rgb(52, 34, 18);
			g.fillRect(0, y + 7, s, 1);
		}
		g.fillStyle = rgb(90, 64, 34);
		g.fillRect(0, 0, 4, s);
		g.fillRect(s - 4, 0, 4, s);
	},
	portcullis(g, r, s) {
		g.fillStyle = rgb(22, 20, 22);
		g.fillRect(0, 0, s, s);
		g.fillStyle = rgb(94, 98, 106);
		for (let x = 4; x < s; x += 10) g.fillRect(x, 0, 4, s);
		for (let y = 12; y < s; y += 18) g.fillRect(0, y, s, 4);
		void r;
	},
	lever(g, r, s) {
		bricks(g, r, s, [96, 92, 86], [48, 46, 42], 4, 32, 10);
		g.fillStyle = rgb(60, 62, 68);
		g.fillRect(20, 20, 24, 24);
		g.fillStyle = rgb(210, 160, 50);
		g.fillRect(29, 8, 6, 28);
		g.fillStyle = rgb(220, 60, 40);
		g.fillRect(26, 6, 12, 8);
	},
	teleport(g, r, s) {
		noise(g, r, s, [40, 24, 72], 18);
		g.strokeStyle = rgb(170, 110, 255);
		g.lineWidth = 3;
		g.beginPath();
		g.arc(s / 2, s / 2, 22, 0, Math.PI * 2);
		g.stroke();
		g.strokeStyle = rgb(230, 190, 255);
		g.beginPath();
		g.arc(s / 2, s / 2, 11, 0, Math.PI * 2);
		g.stroke();
	},
	throne(g, r, s) {
		noise(g, r, s, [140, 32, 38], 16);
		g.fillStyle = rgb(215, 175, 55);
		g.fillRect(4, 4, s - 8, 6);
		g.fillRect(4, 4, 6, s - 8);
		g.fillRect(s - 10, 4, 6, s - 8);
		g.fillRect(14, 18, s - 28, 28);
	},
	hatch(g, r, s) {
		noise(g, r, s, [70, 68, 64], 14);
		g.fillStyle = rgb(36, 38, 42);
		g.fillRect(8, 8, s - 16, s - 16);
		g.fillStyle = rgb(88, 92, 98);
		for (let x = 14; x < s - 12; x += 8) g.fillRect(x, 10, 4, s - 20);
		g.fillStyle = rgb(210, 175, 65);
		g.fillRect(s / 2 - 4, s / 2 - 4, 8, 8);
	},
	ladder(g, r, s) {
		noise(g, r, s, [84, 78, 70], 14);
		g.fillStyle = rgb(120, 82, 42);
		g.fillRect(14, 0, 5, s);
		g.fillRect(s - 19, 0, 5, s);
		for (let y = 6; y < s; y += 12) g.fillRect(14, y, s - 28, 4);
	},
	reinforced_door(g, r, s) {
		noise(g, r, s, [64, 68, 78], 14);
		g.fillStyle = rgb(40, 44, 52);
		g.fillRect(0, 0, s, 6);
		g.fillRect(0, s - 6, s, 6);
		g.fillRect(0, 26, s, 12);
		g.fillStyle = rgb(120, 200, 255);
		g.fillRect(s / 2 - 5, 27, 10, 10);
	},
	portal(g, r, s) {
		noise(g, r, s, [30, 18, 64], 20);
		g.strokeStyle = rgb(120, 210, 255);
		g.lineWidth = 4;
		g.beginPath();
		g.arc(s / 2, s / 2, 24, 0, Math.PI * 2);
		g.stroke();
		g.fillStyle = rgb(210, 240, 255);
		g.beginPath();
		g.arc(s / 2, s / 2, 10, 0, Math.PI * 2);
		g.fill();
	},
	campfire(g, r, s) {
		noise(g, r, s, [54, 48, 42], 14);
		g.fillStyle = rgb(90, 56, 30);
		g.fillRect(14, 28, 36, 8);
		g.fillRect(28, 14, 8, 36);
		g.fillStyle = rgb(255, 130, 25);
		g.beginPath();
		g.arc(s / 2, s / 2, 14, 0, Math.PI * 2);
		g.fill();
		g.fillStyle = rgb(255, 235, 110);
		g.beginPath();
		g.arc(s / 2, s / 2, 7, 0, Math.PI * 2);
		g.fill();
	},
	cloud(g, r, s) {
		noise(g, r, s, [215, 230, 248], 18);
		speckle(g, r, s, [255, 255, 255], 70, 0.7);
	},
	kelp(g, r, s) {
		noise(g, r, s, [32, 82, 66], 16);
		speckle(g, r, s, [52, 120, 78], 70, 0.7);
		speckle(g, r, s, [20, 54, 50], 40, 0.6);
	},
	coral(g, r, s) {
		noise(g, r, s, [150, 98, 96], 22);
		speckle(g, r, s, [198, 136, 112], 60, 0.7);
		speckle(g, r, s, [92, 66, 80], 50, 0.6);
	},
	deck(g, r, s) {
		for (let y = 0; y < s; y += 8) {
			const d = (r.next() - 0.5) * 18;
			g.fillStyle = rgb(134 + d, 92 + d, 50 + d);
			g.fillRect(0, y, s, 7);
			g.fillStyle = rgb(48, 32, 18);
			g.fillRect(0, y + 7, s, 1);
		}
	},
	up(g, r, s) {
		noise(g, r, s, [120, 112, 98], 14);
		g.fillStyle = rgb(230, 220, 160);
		g.beginPath();
		g.moveTo(s / 2, 10);
		g.lineTo(s - 14, 34);
		g.lineTo(s / 2 + 6, 34);
		g.lineTo(s / 2 + 6, 54);
		g.lineTo(s / 2 - 6, 54);
		g.lineTo(s / 2 - 6, 34);
		g.lineTo(14, 34);
		g.fill();
	},
	down(g, r, s) {
		noise(g, r, s, [40, 36, 34], 10);
		for (let i = 0; i < 6; i++) {
			g.fillStyle = rgb(70 - i * 9, 64 - i * 9, 58 - i * 9);
			g.fillRect(4 + i * 4, 4 + i * 9, s - 8 - i * 8, 7);
		}
	},
	// Milestone #22: Multi-Genre Procedural Textures
	cyber_wall(g, r, s) {
		bricks(g, r, s, [26, 30, 48], [14, 16, 28], 8, 16, 8);
		g.fillStyle = rgb(0, 235, 255);
		g.fillRect(0, 12, s, 2);
		g.fillStyle = rgb(255, 48, 190);
		g.fillRect(0, 44, s, 2);
		speckle(g, r, s, [120, 220, 255], 24, 0.5);
	},
	cyber_floor(g, r, s) {
		noise(g, r, s, [22, 24, 34], 10);
		g.strokeStyle = rgb(0, 180, 220);
		g.globalAlpha = 0.35;
		g.strokeRect(2, 2, s - 4, s - 4);
		g.globalAlpha = 1;
	},
	steam_wall(g, r, s) {
		bricks(g, r, s, [122, 74, 48], [54, 36, 24], 8, 16, 14);
		g.fillStyle = rgb(188, 148, 66);
		g.fillRect(0, 28, s, 4);
		speckle(g, r, s, [220, 180, 90], 20, 0.5);
	},
	steam_floor(g, r, s) {
		bricks(g, r, s, [72, 66, 58], [38, 34, 30], 4, 16, 10);
		speckle(g, r, s, [175, 135, 60], 25, 0.35);
	},
	waste_wall(g, r, s) {
		noise(g, r, s, [118, 74, 48], 26);
		for (let y = 0; y < s; y += 6) {
			g.fillStyle = rgb(78, 48, 32);
			g.fillRect(0, y, s, 2);
		}
		speckle(g, r, s, [175, 86, 36], 60, 0.55);
	},
	waste_floor(g, r, s) {
		noise(g, r, s, [104, 82, 58], 24);
		speckle(g, r, s, [62, 48, 34], 55, 0.45);
	},
	solar_wall(g, r, s) {
		bricks(g, r, s, [226, 232, 222], [176, 194, 180], 6, 32, 8);
		g.fillStyle = rgb(72, 188, 148);
		g.fillRect(8, 10, s - 16, 16);
		speckle(g, r, s, [60, 168, 72], 45, 0.55);
	},
	solar_floor(g, r, s) {
		noise(g, r, s, [202, 214, 196], 12);
		speckle(g, r, s, [84, 172, 110], 40, 0.4);
	},
	bio_wall(g, r, s) {
		noise(g, r, s, [86, 52, 66], 24);
		for (let i = 0; i < 6; i++) {
			g.fillStyle = rgb(144, 198, 110);
			g.globalAlpha = 0.45;
			g.fillRect(r.int(4, s - 12), r.int(4, s - 12), r.int(4, 10), r.int(4, 10));
		}
		g.globalAlpha = 1;
	},
	bio_floor(g, r, s) {
		noise(g, r, s, [58, 74, 54], 20);
		speckle(g, r, s, [120, 235, 160], 35, 0.5);
	},
	cosmic_wall(g, r, s) {
		noise(g, r, s, [22, 16, 44], 16);
		speckle(g, r, s, [180, 140, 255], 50, 0.65);
		speckle(g, r, s, [255, 255, 255], 25, 0.8);
	},
	cosmic_floor(g, r, s) {
		noise(g, r, s, [16, 12, 32], 14);
		speckle(g, r, s, [130, 90, 220], 45, 0.55);
	},
	// Milestones #19, #23, #24: Grace, One-Way Gate, Mist Wall, Torch, Bookshelf, Rope, Moss
	grace(g, r, s) {
		noise(g, r, s, [46, 42, 38], 14);
		const gr = g.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s * 0.45);
		gr.addColorStop(0, '#fff8c0');
		gr.addColorStop(0.45, '#f0b838');
		gr.addColorStop(1, 'rgba(180,100,10,0)');
		g.fillStyle = gr;
		g.fillRect(0, 0, s, s);
	},
	oneway_gate(g, r, s) {
		noise(g, r, s, [42, 36, 34], 12);
		for (let x = 6; x < s; x += 10) {
			g.fillStyle = rgb(120, 96, 70);
			g.fillRect(x, 0, 4, s);
		}
		g.fillStyle = rgb(200, 150, 60);
		g.fillRect(4, s / 2 - 4, s - 8, 8);
	},
	mist_wall(g, r, s) {
		noise(g, r, s, [188, 196, 212], 32);
		speckle(g, r, s, [245, 248, 255], 90, 0.6);
	},
	torch(g, r, s) {
		noise(g, r, s, [58, 42, 28], 12);
		g.fillStyle = rgb(255, 190, 60);
		g.fillRect(s / 2 - 8, 6, 16, 20);
		g.fillStyle = rgb(255, 245, 180);
		g.fillRect(s / 2 - 4, 10, 8, 12);
	},
	torch_out(g, r, s) {
		noise(g, r, s, [44, 38, 34], 10);
		g.fillStyle = rgb(26, 24, 24);
		g.fillRect(s / 2 - 6, 8, 12, 16);
	},
	bookshelf(g, r, s) {
		noise(g, r, s, [82, 52, 30], 10);
		const cols: RGB[] = [[160, 42, 42], [46, 88, 152], [58, 124, 62], [176, 134, 48], [110, 56, 130]];
		for (let row = 4; row < s - 6; row += 15) {
			g.fillStyle = rgb(54, 34, 18);
			g.fillRect(2, row + 11, s - 4, 3);
			for (let x = 4; x < s - 6; x += 6) {
				const c = cols[r.int(0, cols.length - 1)];
				g.fillStyle = rgb(...c);
				g.fillRect(x, row, 5, 11);
			}
		}
	},
	rope(g, r, s) {
		noise(g, r, s, [140, 112, 68], 16);
		for (let y = 0; y < s; y += 6) {
			g.fillStyle = rgb(94, 70, 36);
			g.fillRect(0, y, s, 2);
		}
	},
	moss_pad(g, r, s) {
		noise(g, r, s, [46, 98, 48], 22);
		speckle(g, r, s, [72, 148, 64], 80, 0.65);
	},
	// Massive Architecture Facade Expansion (bwall4..bwall9 + roofs)
	bwall4(g, r, s) {
		// Warm terracotta brick + green shutters & warm window
		bricks(g, r, s, [146, 76, 58], [72, 42, 34], 10, 14, 14);
		g.fillStyle = rgb(44, 86, 56);
		g.fillRect(10, 14, 7, 22);
		g.fillRect(s - 17, 14, 7, 22);
		g.fillStyle = rgb(250, 212, 118);
		g.fillRect(18, 15, s - 36, 20);
		g.fillStyle = rgb(58, 38, 24);
		g.fillRect(s / 2 - 1, 15, 2, 20);
		g.fillRect(18, 24, s - 36, 2);
	},
	bwall5(g, r, s) {
		// Sunlit cream plaster + arched stained glass window
		noise(g, r, s, [218, 208, 188], 12);
		g.fillStyle = rgb(134, 122, 102);
		g.fillRect(0, 0, s, 4);
		g.fillRect(0, s - 6, s, 6);
		g.fillStyle = rgb(46, 54, 74);
		g.fillRect(18, 12, 28, 34);
		g.fillStyle = rgb(90, 160, 235);
		g.fillRect(20, 14, 11, 15);
		g.fillStyle = rgb(225, 175, 65);
		g.fillRect(33, 14, 11, 15);
		g.fillStyle = rgb(195, 70, 95);
		g.fillRect(20, 31, 24, 13);
	},
	bwall6(g, r, s) {
		// Dark Gothic slate masonry + tall narrow lancet windows
		bricks(g, r, s, [72, 74, 84], [36, 38, 46], 8, 16, 12);
		g.fillStyle = rgb(24, 28, 42);
		g.fillRect(14, 10, 10, 34);
		g.fillRect(40, 10, 10, 34);
		g.fillStyle = rgb(150, 190, 230);
		g.fillRect(16, 12, 6, 30);
		g.fillRect(42, 12, 6, 30);
	},
	bwall7(g, r, s) {
		// Royal white marble + gilded trim & pilasters
		bricks(g, r, s, [224, 222, 214], [176, 172, 162], 6, 32, 8);
		g.fillStyle = rgb(212, 172, 62);
		g.fillRect(0, 8, s, 3);
		g.fillRect(0, s - 10, s, 3);
		g.fillStyle = rgb(196, 192, 184);
		g.fillRect(4, 0, 8, s);
		g.fillRect(s - 12, 0, 8, s);
	},
	bwall8(g, r, s) {
		// Half-timbered Tudor tavern facade with glowing mullioned windows
		noise(g, r, s, [202, 186, 154], 16);
		g.fillStyle = rgb(68, 44, 24);
		for (const x of [0, 28, 34, s - 6]) g.fillRect(x, 0, 6, s);
		for (const y of [0, 28, s - 6]) g.fillRect(0, y, s, 6);
		g.fillStyle = rgb(255, 206, 98);
		g.fillRect(10, 10, 14, 14);
		g.fillRect(42, 10, 14, 14);
	},
	bwall9(g, r, s) {
		// Guildhall dressed stone with crimson & gold banner tapestry
		bricks(g, r, s, [118, 114, 106], [62, 60, 56], 8, 16, 14);
		g.fillStyle = rgb(154, 34, 38);
		g.fillRect(22, 6, 20, 44);
		g.fillStyle = rgb(228, 186, 62);
		g.fillRect(22, 6, 20, 4);
		g.fillRect(30, 16, 4, 22);
		g.fillRect(25, 23, 14, 4);
	},
	roof_red(g, r, s) {
		bricks(g, r, s, [152, 62, 46], [88, 34, 24], 12, 12, 14);
	},
	roof_slate(g, r, s) {
		bricks(g, r, s, [68, 78, 92], [38, 44, 54], 12, 12, 12);
	},
	roof_thatch(g, r, s) {
		noise(g, r, s, [168, 138, 76], 28);
		for (let y = 0; y < s; y += 4) {
			g.fillStyle = rgb(124, 98, 48);
			g.fillRect(0, y, s, 1);
		}
	},
	roof_copper(g, r, s) {
		bricks(g, r, s, [72, 138, 122], [44, 88, 78], 8, 16, 14);
	},
	// 3D Street & Dungeon Props
	stall(g, r, s) {
		for (let x = 0; x < s; x += 8) {
			g.fillStyle = (x / 8) % 2 === 0 ? rgb(188, 48, 44) : rgb(236, 226, 202);
			g.fillRect(x, 0, 8, 26);
		}
		noise(g, r, s, [116, 80, 46], 14);
		for (let x = 0; x < s; x += 8) {
			g.fillStyle = (x / 8) % 2 === 0 ? rgb(188, 48, 44) : rgb(236, 226, 202);
			g.fillRect(x, 0, 8, 22);
		}
		g.fillStyle = rgb(90, 58, 30);
		g.fillRect(0, 22, s, 4);
		g.fillRect(4, 26, 6, s - 26);
		g.fillRect(s - 10, 26, 6, s - 26);
	},
	fountain(g, r, s) {
		bricks(g, r, s, [162, 164, 168], [96, 98, 104], 6, 16, 10);
		g.fillStyle = rgb(62, 152, 214);
		g.fillRect(6, 6, s - 12, 22);
		speckle(g, r, s, [200, 240, 255], 50, 0.7);
	},
	banner(g, r, s) {
		g.fillStyle = rgb(138, 28, 46);
		g.fillRect(10, 0, s - 20, s);
		g.fillStyle = rgb(232, 192, 64);
		g.fillRect(10, 0, 4, s);
		g.fillRect(s - 14, 0, 4, s);
		g.fillRect(s / 2 - 4, 14, 8, 28);
	},
	crate(g, r, s) {
		noise(g, r, s, [132, 92, 52], 18);
		g.strokeStyle = rgb(68, 44, 22);
		g.lineWidth = 4;
		g.strokeRect(2, 2, s - 4, s - 4);
		g.beginPath();
		g.moveTo(4, 4);
		g.lineTo(s - 4, s - 4);
		g.stroke();
	},
	statue(g, r, s) {
		noise(g, r, s, [174, 178, 172], 14);
		g.fillStyle = rgb(120, 124, 118);
		g.fillRect(10, 44, s - 20, 20);
		g.fillStyle = rgb(206, 210, 204);
		g.fillRect(20, 10, 24, 34);
		g.fillStyle = rgb(228, 196, 88);
		g.fillRect(26, 4, 12, 8);
	},
	hedge(g, r, s) {
		noise(g, r, s, [36, 94, 42], 24);
		speckle(g, r, s, [66, 148, 58], 90, 0.7);
		speckle(g, r, s, [235, 92, 130], 24, 0.85);
		speckle(g, r, s, [245, 220, 75], 20, 0.85);
	},
	boulder(g, r, s) {
		noise(g, r, s, [104, 102, 98], 26);
		speckle(g, r, s, [58, 96, 52], 45, 0.5);
		speckle(g, r, s, [60, 58, 54], 55, 0.5);
	},
	crystal(g, r, s) {
		noise(g, r, s, [96, 56, 186], 28);
		g.fillStyle = rgb(190, 130, 255);
		g.fillRect(12, 4, 16, s - 8);
		g.fillStyle = rgb(235, 210, 255);
		g.fillRect(22, 8, 8, s - 16);
		speckle(g, r, s, [120, 240, 255], 45, 0.75);
	},
	pillar(g, r, s) {
		noise(g, r, s, [148, 142, 132], 14);
		for (let x = 6; x < s; x += 10) {
			g.fillStyle = rgb(98, 92, 84);
			g.fillRect(x, 0, 3, s);
		}
		g.fillStyle = rgb(184, 176, 162);
		g.fillRect(0, 0, s, 8);
		g.fillRect(0, s - 8, s, 8);
	},
	carpet(g, r, s) {
		noise(g, r, s, [136, 28, 36], 14);
		g.strokeStyle = rgb(216, 174, 62);
		g.lineWidth = 3;
		g.strokeRect(4, 4, s - 8, s - 8);
		g.strokeRect(12, 12, s - 24, s - 24);
	},
	// 6 Biome Trees & Grounds
	tree_oak(g, r, s) {
		noise(g, r, s, [38, 104, 42], 24);
		speckle(g, r, s, [72, 152, 54], 110, 0.7);
		g.fillStyle = rgb(92, 62, 34);
		g.fillRect(24, 44, 16, 20);
	},
	tree_pine(g, r, s) {
		noise(g, r, s, [24, 68, 52], 20);
		speckle(g, r, s, [198, 228, 244], 75, 0.65);
		g.fillStyle = rgb(72, 48, 28);
		g.fillRect(26, 48, 12, 16);
	},
	tree_palm(g, r, s) {
		noise(g, r, s, [62, 134, 54], 22);
		speckle(g, r, s, [132, 188, 66], 70, 0.6);
		g.fillStyle = rgb(146, 108, 64);
		g.fillRect(25, 34, 14, 30);
	},
	tree_willow(g, r, s) {
		noise(g, r, s, [48, 84, 54], 22);
		for (let x = 6; x < s - 6; x += 6) {
			g.fillStyle = rgb(76, 118, 68);
			g.fillRect(x, 12, 2, 44);
		}
	},
	tree_dead(g, r, s) {
		noise(g, r, s, [64, 56, 52], 18);
		g.fillStyle = rgb(44, 36, 32);
		g.fillRect(26, 8, 12, 56);
		g.fillRect(10, 18, 44, 5);
		g.fillRect(16, 32, 32, 4);
	},
	grass_moor(g, r, s) {
		noise(g, r, s, [76, 88, 58], 20);
		speckle(g, r, s, [112, 82, 104], 45, 0.45);
	},
	grass_highland(g, r, s) {
		noise(g, r, s, [86, 108, 66], 20);
		speckle(g, r, s, [132, 130, 122], 50, 0.45);
	},
	ash_ground(g, r, s) {
		noise(g, r, s, [66, 58, 56], 22);
		speckle(g, r, s, [190, 82, 34], 28, 0.4);
	},
	mire_mud(g, r, s) {
		noise(g, r, s, [58, 68, 46], 20);
		speckle(g, r, s, [38, 72, 64], 55, 0.5);
	},
	cobble_plaza(g, r, s) {
		bricks(g, r, s, [134, 128, 118], [76, 72, 66], 8, 10, 16);
	},
	runestone(g, r, s) {
		noise(g, r, s, [86, 92, 98], 20);
		g.fillStyle = rgb(48, 52, 58);
		g.fillRect(6, 4, s - 12, s - 8);
		g.fillStyle = rgb(90, 225, 255);
		for (let y = 10; y < s - 12; y += 9) {
			g.fillRect(14, y, s - 28, 2);
			g.fillRect(20 + (y % 12), y - 3, 2, 7);
		}
		speckle(g, r, s, [160, 245, 255], 35, 0.75);
	},
	waterfall(g, r, s) {
		noise(g, r, s, [44, 134, 206], 24);
		for (let x = 2; x < s; x += 5) {
			g.fillStyle = x % 2 === 0 ? rgb(140, 215, 255) : rgb(225, 246, 255);
			g.globalAlpha = 0.7;
			g.fillRect(x, 0, 2, s);
		}
		g.globalAlpha = 1;
		// Foaming white mist at base & crest
		speckle(g, r, s, [240, 252, 255], 95, 0.85);
		g.fillStyle = 'rgba(235,250,255,0.65)';
		g.fillRect(0, s - 10, s, 10);
	},
};

interface TexVariant {
	url: string;
	filter?: string;
}

const FILE_TEX_MAP: Record<string, TexVariant> = {
	// Distinct 16-bit pixel-art building facades (whole unique tiles, no hue-only clones)
	bwall: { url: '/assets/tex_wall_01.webp' },
	bwall3: { url: '/assets/tex_wall_02.webp' },
	bwall4: { url: '/assets/tex_wall_03.webp' },
	bwall8: { url: '/assets/tex_wall_04.webp' },
	bwall2: { url: '/assets/tex_wall_05.webp' },
	bwall5: { url: '/assets/tex_wall_09.webp' },
	bwall6: { url: '/assets/tex_wall_11.webp' },
	bwall7: { url: '/assets/tex_wall_12.webp' },
	bwall9: { url: '/assets/tex_wall_16.webp' },
	city_wall: { url: '/assets/tex_wall_05.webp' },
	// Distinct 16-bit roof materials
	roof_red: { url: '/assets/tex_surf_01.webp' },
	roof_slate: { url: '/assets/tex_surf_02.webp' },
	roof_thatch: { url: '/assets/tex_surf_03.webp' },
	roof_copper: { url: '/assets/tex_surf_04.webp' },
	// Roads, plazas & dungeon floors
	path: { url: '/assets/tex_surf_05.webp' },
	cobble_plaza: { url: '/assets/tex_surf_06.webp' },
	f_crypt: { url: '/assets/tex_surf_07.webp' },
	f_ruin: { url: '/assets/tex_surf_06.webp' },
	f_cave: { url: '/assets/tex_surf_16.webp' },
	f_water: { url: '/assets/tex_surf_07.webp' },
	f_fire: { url: '/assets/tex_surf_14.webp' },
	f_ice: { url: '/assets/tex_surf_12.webp' },
	// Dungeon & multi-genre walls
	moss: { url: '/assets/tex_wall_06.webp' },
	ruin: { url: '/assets/tex_wall_07.webp' },
	rock: { url: '/assets/tex_wall_15.webp' },
	water_wall: { url: '/assets/tex_wall_06.webp' },
	fire_wall: { url: '/assets/tex_wall_08.webp' },
	ice_wall: { url: '/assets/tex_wall_10.webp' },
	cyber_wall: { url: '/assets/tex_wall_14.webp' },
	cyber_floor: { url: '/assets/tex_surf_15.webp' },
	steam_wall: { url: '/assets/tex_wall_13.webp' },
	steam_floor: { url: '/assets/tex_surf_08.webp' },
	waste_wall: { url: '/assets/tex_wall_07.webp' },
	waste_floor: { url: '/assets/tex_surf_11.webp' },
	solar_wall: { url: '/assets/tex_wall_16.webp' },
	solar_floor: { url: '/assets/tex_surf_06.webp' },
	bio_wall: { url: '/assets/tex_wall_06.webp' },
	bio_floor: { url: '/assets/tex_surf_13.webp' },
	cosmic_wall: { url: '/assets/tex_wall_15.webp' },
	cosmic_floor: { url: '/assets/tex_surf_15.webp' },
	// Biome grounds & foliage
	grass: { url: '/assets/tex_surf_09.webp' },
	grass_moor: { url: '/assets/tex_surf_10.webp' },
	grass_highland: { url: '/assets/tex_surf_09.webp' },
	mire_mud: { url: '/assets/tex_surf_13.webp' },
	ash_ground: { url: '/assets/tex_surf_14.webp' },
	tree_oak: { url: '/assets/tex_surf_09.webp' },
	tree_pine: { url: '/assets/tex_surf_10.webp' },
	tree_willow: { url: '/assets/tex_surf_09.webp' },
	hedge: { url: '/assets/tex_surf_09.webp' },
};

const NB_TEX_MASTERS: Record<string, string[]> = {
	medieval: ['/assets/tex_wall_01.webp', '/assets/tex_wall_02.webp', '/assets/tex_wall_03.webp', '/assets/tex_wall_04.webp', '/assets/tex_wall_09.webp', '/assets/tex_wall_12.webp'],
	castle: ['/assets/tex_wall_05.webp', '/assets/tex_wall_06.webp', '/assets/tex_wall_07.webp', '/assets/tex_wall_08.webp', '/assets/tex_wall_10.webp', '/assets/tex_wall_11.webp', '/assets/tex_wall_15.webp', '/assets/tex_wall_16.webp'],
	cobble: ['/assets/tex_surf_05.webp', '/assets/tex_surf_06.webp', '/assets/tex_surf_07.webp', '/assets/tex_surf_08.webp', '/assets/tex_surf_16.webp'],
	grass: ['/assets/tex_surf_09.webp', '/assets/tex_surf_10.webp', '/assets/tex_surf_11.webp', '/assets/tex_surf_12.webp', '/assets/tex_surf_13.webp', '/assets/tex_surf_14.webp'],
	roof: ['/assets/tex_surf_01.webp', '/assets/tex_surf_02.webp', '/assets/tex_surf_03.webp', '/assets/tex_surf_04.webp'],
	cyber: ['/assets/tex_wall_13.webp', '/assets/tex_wall_14.webp', '/assets/tex_surf_15.webp'],
};
/**
 * Wall paintings (`tex_wall_NN`) by building material, matched against the words of a people's `architecture`.
 * The last field is the drawn pattern family used for the procedural half of the variants.
 */
const MATERIAL_WALLS: [RegExp, number[], 'm' | 'c'][] = [
	[/timber|wood|log|cedar|plank|longhouse|stave|bamboo|stilt|paper/, [1, 2, 4], 'm'],
	[/plaster|whitewash|stucco|adobe|mud|clay|daub|earthen|courtyard|minaret|mosque|souk|iwan/, [3, 7], 'm'],
	[/brick/, [9], 'c'],
	[/sandstone|sand|desert|ochre|pyramid|stepwell/, [7], 'c'],
	[/marble|column|pillar|colonnade|forum|aqueduct|arches/, [16, 11], 'c'],
	[/ice|snow|frost/, [10], 'c'],
	[/basalt|obsidian|volcanic|lava|black stone|dark stone/, [8, 5], 'c'],
	[/moss/, [6], 'c'],
	[/fieldstone|rubble|dry-?stone|enclosure|cairn/, [12], 'c'],
	[/stone|granite|rock|masonry/, [5, 12, 11], 'c'],
	[/iron|steel|metal|scrap|rivet|pipe|brass/, [13], 'c'],
	[/concrete|glass|neon|plast|chrome/, [14], 'c'],
];
/** roof paintings (`tex_surf_01–04`: red tile, slate, thatch, copper) by the words for a roof */
const MATERIAL_ROOFS: [RegExp, number][] = [
	[/thatch|reed|straw|turf|sod|round/, 3],
	[/slate|steep|stone/, 2],
	[/tile|eave|terracotta|brick/, 1],
	[/copper|dome|bronze|brass/, 4],
];

/**
 * The wall master (`arch-<m|c>-<n>-<n>…`) for a people's way of building, from the first two materials named; null
 * where no material is named. Masters of this shape are read by `nbtex:` like the fixed ones.
 */
export function archWalls(arch: string | undefined): string | null {
	if (!arch) return null;
	const a = arch.toLowerCase();
	const hits = MATERIAL_WALLS.filter(([re]) => re.test(a)).slice(0, 2);
	if (!hits.length) return null;
	const files = [...new Set(hits.flatMap(([, f]) => f))];
	return `arch-${hits[0][2]}-${files.join('-')}`;
}

/** the roof master (`roof-<n>…`) for a people's way of building; null for the usual mix */
export function archRoofs(arch: string | undefined): string | null {
	if (!arch) return null;
	const a = arch.toLowerCase();
	const hits = MATERIAL_ROOFS.filter(([re]) => re.test(a)).map(([, n]) => n);
	// the roof named first is the commonest
	return hits.length ? `roof-${[hits[0], ...new Set(hits)].join('-')}` : null;
}

/** the cut-stone master for a people's halls and temples, from the hard materials they name; null for the usual */
export function archCivic(arch: string | undefined): string | null {
	if (!arch) return null;
	const a = arch.toLowerCase();
	const hits = MATERIAL_WALLS.filter(([re, , family]) => family === 'c' && re.test(a)).slice(0, 2);
	return hits.length ? `arch-c-${[...new Set(hits.flatMap(([, f]) => f))].join('-')}` : null;
}

/** the door paintings a people hang, by how they build */
export function archDoors(arch: string | undefined): string[] {
	const a = (arch ?? '').toLowerCase();
	if (/tent|felt|yurt|hide/.test(a)) return ['door_4'];
	if (/paper|screen|eave|pagoda|bamboo|stilt/.test(a)) return ['door_6', 'door_6', 'door', 'door_5'];
	if (/adobe|mud|earthen|courtyard|souk|iwan|desert|thatch|snow|sod/.test(a)) return ['door_4', 'door_2', 'door_3'];
	if (/marble|temple|forum|palace|dome|pyramid/.test(a)) return ['door_5', 'door_2', 'door_3'];
	return ['door', 'door_2', 'door_3', 'door_5'];
}

/** the paintings and drawn pattern family behind a master name, fixed or material-made */
function masterPool(master: string): { pool: string[]; drawn: string } {
	const m = /^arch-([mc])((?:-\d+)+)$/.exec(master);
	if (m) return { pool: m[2].slice(1).split('-').map((n) => `/assets/tex_wall_${n.padStart(2, '0')}.webp`), drawn: m[1] === 'm' ? 'medieval' : 'castle' };
	const r = /^roof((?:-\d+)+)$/.exec(master);
	if (r) return { pool: r[1].slice(1).split('-').map((n) => `/assets/tex_surf_${n.padStart(2, '0')}.webp`), drawn: 'roof' };
	return { pool: NB_TEX_MASTERS[master] ?? NB_TEX_MASTERS.medieval, drawn: master };
}

/**
 * Wear laid over one variant of a painted surface: a crack, creeping moss, soot or a stain. Drawn at the game's
 * grain, so it reads as part of the painting.
 */
function decal(c: HTMLCanvasElement, r: RNG, master: string) {
	if (master === 'roof' || master === 'cyber' || !r.chance(0.45)) return;
	const g = c.getContext('2d')!;
	const s = c.width;
	const u = s / 64;
	const kind = master === 'grass' ? r.pick(['moss', 'stain']) : r.pick(['crack', 'crack', 'moss', 'soot', 'stain', master === 'cobble' ? 'blood' : 'moss']);
	if (kind === 'crack') {
		g.fillStyle = 'rgba(14,10,12,0.85)';
		let x = r.int(8, 56);
		let y = r.int(0, 20);
		const len = r.int(14, 34);
		for (let i = 0; i < len; i++) {
			g.fillRect(x * u, y * u, u, u);
			x += r.int(-1, 1);
			y += 1;
			// a short branch
			if (r.chance(0.12)) for (let k = 1; k < 4; k++) g.fillRect((x + k) * u, (y + k) * u, u, u);
		}
	} else if (kind === 'moss') {
		// grows up from the foot
		for (let i = 0; i < 90; i++) {
			const x = r.int(0, 63);
			const y = 63 - Math.floor(Math.abs(r.range(0, 1) * r.range(0, 1)) * 30);
			g.fillStyle = r.pick(['#3a5a28', '#4a6c30', '#2c4420']);
			g.fillRect(x * u, y * u, u * r.int(1, 2), u);
		}
	} else if (kind === 'soot') {
		const x = r.int(4, 40);
		for (let y = 0; y < 30; y++) {
			g.fillStyle = `rgba(20,16,14,${0.45 - y / 70})`;
			g.fillRect((x + r.int(-1, 1)) * u, y * u, (12 + y / 3) * u, u);
		}
	} else {
		const red = kind === 'blood';
		const cx = r.int(10, 54);
		const cy = r.int(10, 54);
		for (let i = 0; i < 26; i++) {
			g.fillStyle = red ? 'rgba(110,16,14,0.6)' : 'rgba(40,34,24,0.3)';
			g.fillRect((cx + r.int(-5, 5)) * u, (cy + r.int(-4, 4) + (red ? 0 : r.int(0, 8))) * u, u * r.int(1, 2), u * r.int(1, 2));
		}
	}
}

const nbTexLru: string[] = [];
const MAX_NB_TEX = 128;

/**
 * Whole-Form 16-Bit Pixel-Art Texture Synthesizer (`nbtex:<master>:<seed>`).
 * Alternates between 32 hand-drawn Nano Banana 16-bit architectural tiles (native palette, no color-only recolor)
 * and 1,000+ structurally distinct whole-form 64x64 seamless masonry/timber/roof patterns from wholeTex().
 */
function makeNbTexVariant(key: string, master: string, seed: number): THREE.CanvasTexture {
	const hit = cache.get(key);
	if (hit) return hit;
	// Half of variants use unique whole-form 64x64 architectural patterns (distinct beam/window/bond geometry)
	const { pool, drawn } = masterPool(master);
	if ((Math.abs(seed) & 1) === 1) {
		return wholeTex(drawn, seed);
	}
	if (nbTexLru.length >= MAX_NB_TEX) {
		const old = nbTexLru.shift();
		if (old) {
			cache.get(old)?.dispose();
			cache.delete(old);
		}
	}
	nbTexLru.push(key);
	const fallback = make(key, drawers.rock);
	const url = pool[Math.abs(seed >> 1) % pool.length];
	whenArt(url, (img) => {
		const r = new RNG(seed ^ 0x9e3779b9);
		const c = fallback.image as HTMLCanvasElement;
		c.width = img.width;
		c.height = img.height;
		const g = c.getContext('2d')!;
		const fx = r.chance(0.5) ? -1 : 1;
		const fy = master === 'cobble' || master === 'grass' ? (r.chance(0.5) ? -1 : 1) : 1;
		g.save();
		g.translate(fx < 0 ? c.width : 0, fy < 0 ? c.height : 0);
		g.scale(fx, fy);
		g.drawImage(img, 0, 0);
		g.restore();
		pixelate(c);
		decal(c, r, drawn);
		fallback.magFilter = pixelLook() ? THREE.NearestFilter : THREE.LinearFilter;
		fallback.minFilter = THREE.LinearMipmapLinearFilter;
		// a picture of a new size needs a fresh upload
		fallback.dispose();
		fallback.needsUpdate = true;
	});
	return fallback;
}

export const FILE_TEXTURES = () => Object.keys(FILE_TEX_MAP);
export const TEX_MASTER_URLS = () => Object.values(NB_TEX_MASTERS).flat();

export function tex(name: string): THREE.CanvasTexture {
	if (name.startsWith('nbtex:')) {
		const [, master, seedStr] = name.split(':');
		return makeNbTexVariant(name, master || 'medieval', Number(seedStr ?? 1));
	}
	const spec = FILE_TEX_MAP[name];
	if (spec) {
		const hit = cache.get(name);
		if (hit) return hit;
		const fallback = drawers[name] ? make(name, drawers[name]) : make(name, drawers.rock);
		whenArt(spec.url, (img) => {
			const c = fallback.image as HTMLCanvasElement;
			c.width = img.width;
			c.height = img.height;
			const g = c.getContext('2d')!;
			if (spec.filter) g.filter = spec.filter;
			g.drawImage(img, 0, 0);
			g.filter = 'none';
			pixelate(c);
			fallback.magFilter = pixelLook() ? THREE.NearestFilter : THREE.LinearFilter;
			fallback.minFilter = THREE.LinearMipmapLinearFilter;
			fallback.dispose();
			fallback.needsUpdate = true;
		});
		return fallback;
	}
	const d = drawers[name];
	if (!d) throw new Error('no texture ' + name);
	return make(name, d);
}

export const THEME_TEX = {
	crypt: { wall: 'moss', floor: 'f_crypt' },
	cave: { wall: 'rock', floor: 'f_cave' },
	ruin: { wall: 'ruin', floor: 'f_ruin' },
	water: { wall: 'water_wall', floor: 'f_water' },
	fire: { wall: 'fire_wall', floor: 'f_fire' },
	ice: { wall: 'ice_wall', floor: 'f_ice' },
	cyber: { wall: 'cyber_wall', floor: 'cyber_floor' },
	steam: { wall: 'steam_wall', floor: 'steam_floor' },
	waste: { wall: 'waste_wall', floor: 'waste_floor' },
	bio: { wall: 'bio_wall', floor: 'bio_floor' },
	cosmic: { wall: 'cosmic_wall', floor: 'cosmic_floor' },
	interior: { wall: 'iwall', floor: 'wood' },
	wild: { wall: 'tree', floor: 'grass' },
	sky: { wall: 'ice_wall', floor: 'cloud' },
	underwater: { wall: 'coral', floor: 'water' },
} as const;
