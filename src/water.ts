// Moving water: how far each water tile lies from the shore and which way its current runs. Rivers run along their
// channel and downhill; lakes and the sea only drift. The surface itself is animated in `waterMaterial`.
import * as THREE from 'three';
import { hash } from './rng';

export interface WaterField {
	w: number;
	h: number;
	/** steps to the nearest dry tile, 0 on land, capped */
	dist: Uint8Array;
	/** current per tile, tiles per second, x then z */
	flow: Float32Array;
}

const CAP = 8;
/** water no wider than this from bank to middle is a river with a real current */
const RIVER = 3;
const N4 = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
] as const;

/**
 * `downhill(wx, wz)` gives the way the land falls at a world position, if known; it decides which way a river runs.
 * `wox`, `woz` place the map in the world, so a river keeps its direction as the window moves.
 */
export function waterField(t: ArrayLike<number>, w: number, h: number, isWater: (k: number) => boolean, wox = 0, woz = 0, downhill?: (wx: number, wz: number) => [number, number]): WaterField {
	const n = w * h;
	const wet = new Uint8Array(n);
	for (let i = 0; i < n; i++) wet[i] = isWater(t[i]) ? 1 : 0;
	const dist = new Uint8Array(n);
	const flow = new Float32Array(n * 2);
	// distance from the bank: water touching land is 1; the map edge does not count as land
	const queue: number[] = [];
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			if (!wet[i]) continue;
			dist[i] = CAP;
			for (const [dx, dy] of N4) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx >= 0 && ny >= 0 && nx < w && ny < h && !wet[ny * w + nx]) {
					dist[i] = 1;
					queue.push(i);
					break;
				}
			}
		}
	for (let q = 0; q < queue.length; q++) {
		const i = queue[q];
		const x = i % w;
		const y = (i - x) / w;
		for (const [dx, dy] of N4) {
			const nx = x + dx;
			const ny = y + dy;
			if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
			const j = ny * w + nx;
			if (wet[j] && dist[j] > dist[i] + 1) {
				dist[j] = dist[i] + 1;
				queue.push(j);
			}
		}
	}
	// past the map edge the water goes on as it was at the edge
	const D = (x: number, y: number) => dist[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
	/** across the channel, so the current runs along it */
	const along = (x: number, y: number): [number, number] => {
		const gx = D(x + 1, y) - D(x - 1, y);
		const gy = D(x, y + 1) - D(x, y - 1);
		const l = Math.hypot(gx, gy);
		if (l > 1e-6) return [-gy / l, gx / l];
		// mid-channel the bank is equally far either side: follow the line of equally deep water instead
		const d = D(x, y);
		const same = (nx: number, ny: number) => (nx >= 0 && ny >= 0 && nx < w && ny < h && wet[ny * w + nx] && dist[ny * w + nx] === d ? 1 : 0);
		const axes: [number, number, number][] = [
			[same(x + 1, y) + same(x - 1, y), 1, 0],
			[same(x, y + 1) + same(x, y - 1), 0, 1],
			[same(x + 1, y + 1) + same(x - 1, y - 1), Math.SQRT1_2, Math.SQRT1_2],
			[same(x + 1, y - 1) + same(x - 1, y + 1), Math.SQRT1_2, -Math.SQRT1_2],
		];
		const best = axes.reduce((a, b) => (b[0] > a[0] ? b : a));
		return best[0] ? [best[1], best[2]] : [0, 0];
	};
	// each body of water on its own: a river carries a current, a lake or sea a slow drift
	const seen = new Uint8Array(n);
	for (let s = 0; s < n; s++) {
		if (!wet[s] || seen[s]) continue;
		const body: number[] = [s];
		seen[s] = 1;
		let deepest = s;
		for (let q = 0; q < body.length; q++) {
			const i = body[q];
			if (dist[i] > dist[deepest]) deepest = i;
			const x = i % w;
			const y = (i - x) / w;
			for (const [dx, dy] of N4) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
				const j = ny * w + nx;
				if (wet[j] && !seen[j]) {
					seen[j] = 1;
					body.push(j);
				}
			}
		}
		const river = dist[deepest] <= RIVER && body.length >= 6;
		if (!river) {
			// still water stirs with the wind of the place
			const a = ((hash(Math.floor((wox + (deepest % w)) / 64), Math.floor((woz + Math.floor(deepest / w)) / 64), 'drift') >>> 0) % 628) / 100;
			for (const i of body) {
				flow[i * 2] = Math.cos(a) * 0.12;
				flow[i * 2 + 1] = Math.sin(a) * 0.12;
			}
			continue;
		}
		// walk the river from its middle, keeping each tile's current in line with the one it came from
		const sx = deepest % w;
		const sy = (deepest - sx) / w;
		let [fx, fy] = along(sx, sy);
		if (!fx && !fy) [fx, fy] = [1, 0];
		const fall = downhill?.(wox + sx, woz + sy);
		const sign = fall && Math.hypot(fall[0], fall[1]) > 1e-4 ? (fx * fall[0] + fy * fall[1] < 0 ? -1 : 1) : hash(wox + sx, woz + sy, 'river') % 2 ? 1 : -1;
		const set = new Uint8Array(n);
		const dir = new Float32Array(n * 2);
		dir[deepest * 2] = fx * sign;
		dir[deepest * 2 + 1] = fy * sign;
		set[deepest] = 1;
		const walk = [deepest];
		for (let q = 0; q < walk.length; q++) {
			const i = walk[q];
			const x = i % w;
			const y = (i - x) / w;
			for (const [dx, dy] of N4) {
				const nx = x + dx;
				const ny = y + dy;
				if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
				const j = ny * w + nx;
				if (!wet[j] || set[j]) continue;
				let [ax, ay] = along(nx, ny);
				if (!ax && !ay) [ax, ay] = [dir[i * 2], dir[i * 2 + 1]];
				if (ax * dir[i * 2] + ay * dir[i * 2 + 1] < 0) [ax, ay] = [-ax, -ay];
				dir[j * 2] = ax;
				dir[j * 2 + 1] = ay;
				set[j] = 1;
				walk.push(j);
			}
		}
		// smoothed, and fastest mid-channel
		for (let pass = 0; pass < 2; pass++) {
			const next = dir.slice();
			for (const i of body) {
				const x = i % w;
				const y = (i - x) / w;
				let ax = dir[i * 2] * 2;
				let ay = dir[i * 2 + 1] * 2;
				for (const [dx, dy] of N4) {
					const nx = x + dx;
					const ny = y + dy;
					if (nx < 0 || ny < 0 || nx >= w || ny >= h || !wet[ny * w + nx]) continue;
					ax += dir[(ny * w + nx) * 2];
					ay += dir[(ny * w + nx) * 2 + 1];
				}
				const l = Math.hypot(ax, ay) || 1;
				next[i * 2] = ax / l;
				next[i * 2 + 1] = ay / l;
			}
			dir.set(next);
		}
		for (const i of body) {
			const speed = 0.45 + 0.35 * Math.min(1, (dist[i] - 1) / 2);
			flow[i * 2] = dir[i * 2] * speed;
			flow[i * 2 + 1] = dir[i * 2 + 1] * speed;
		}
	}
	return { w, h, dist, flow };
}

/** the current at a point, for swimmers and boats: tiles per second */
export function currentAt(f: WaterField | null, x: number, z: number): [number, number] {
	if (!f) return [0, 0];
	const tx = Math.floor(x);
	const tz = Math.floor(z);
	if (tx < 0 || tz < 0 || tx >= f.w || tz >= f.h) return [0, 0];
	const i = tz * f.w + tx;
	return [f.flow[i * 2], f.flow[i * 2 + 1]];
}
/** the surface sits this far below the bank, so every river and pond has a lip like a cut in the ground */
export const SURFACE_DROP = 0.12;
/** samples of the bank-distance field per tile */
export const BANK_RES = 4;
const BANK_CAP = 3;

/** how deep the bed lies below the bank top, from how far the point is from dry ground (tiles); the shaders match it */
export const bedDepth = (bank: number) => {
	const k = Math.min(1, Math.max(0, bank / BANK_CAP));
	return 0.34 + 0.86 * k * k * (3 - 2 * k);
};
const DEPTH_GLSL = `float bedDepth(float bank) { return 0.34 + 0.86 * smoothstep(0.0, ${BANK_CAP.toFixed(1)}, bank); }`;

export interface WaterMeshes {
	/** the moving surface, one quad a tile, carrying the current */
	surface: THREE.BufferGeometry;
	/** the sunken bed and the banks down to it */
	bed: THREE.BufferGeometry;
	/** distance to dry ground, BANK_RES samples a tile, for foam and depth in the surface shader */
	bank: THREE.DataTexture;
}

/** distance in tiles from each sample point to the nearest dry tile, capped; outside the map counts as water */
export function bankField(w: number, h: number, isWater: (i: number) => boolean): Float32Array<ArrayBuffer> {
	const R = BANK_RES;
	const out = new Float32Array(w * R * h * R).fill(BANK_CAP);
	const reach = BANK_CAP;
	// a summed table of water, so dry tiles with no water near them are skipped at once
	const sum = new Int32Array((w + 1) * (h + 1));
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) sum[(y + 1) * (w + 1) + x + 1] = (isWater(y * w + x) ? 1 : 0) + sum[y * (w + 1) + x + 1] + sum[(y + 1) * (w + 1) + x] - sum[y * (w + 1) + x];
	const wetIn = (x0: number, y0: number, x1: number, y1: number) => {
		x0 = Math.max(0, x0);
		y0 = Math.max(0, y0);
		x1 = Math.min(w, x1);
		y1 = Math.min(h, y1);
		return sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0];
	};
	for (let ty = 0; ty < h; ty++)
		for (let tx = 0; tx < w; tx++) {
			if (isWater(ty * w + tx) || !wetIn(tx - reach, ty - reach, tx + reach + 1, ty + reach + 1)) continue;
			// every dry tile pushes its distance into the samples around it
			const x0 = Math.max(0, (tx - reach) * R);
			const x1 = Math.min(w * R - 1, (tx + 1 + reach) * R);
			const y0 = Math.max(0, (ty - reach) * R);
			const y1 = Math.min(h * R - 1, (ty + 1 + reach) * R);
			for (let sy = y0; sy <= y1; sy++) {
				const py = (sy + 0.5) / R;
				const dy = py < ty ? ty - py : py > ty + 1 ? py - ty - 1 : 0;
				for (let sx = x0; sx <= x1; sx++) {
					const px = (sx + 0.5) / R;
					const dx = px < tx ? tx - px : px > tx + 1 ? px - tx - 1 : 0;
					const d = Math.hypot(dx, dy);
					const k = sy * w * R + sx;
					if (d < out[k]) out[k] = d;
				}
			}
		}
	return out;
}

/** the field at a point (tile units), bilinear like the texture */
function bankAt(field: Float32Array<ArrayBuffer>, w: number, h: number, x: number, z: number): number {
	const R = BANK_RES;
	const fx = Math.min(w * R - 1, Math.max(0, x * R - 0.5));
	const fz = Math.min(h * R - 1, Math.max(0, z * R - 0.5));
	const x0 = Math.floor(fx);
	const z0 = Math.floor(fz);
	const x1 = Math.min(w * R - 1, x0 + 1);
	const z1 = Math.min(h * R - 1, z0 + 1);
	const ax = fx - x0;
	const az = fz - z0;
	const W = w * R;
	const top = field[z0 * W + x0] * (1 - ax) + field[z0 * W + x1] * ax;
	const bot = field[z1 * W + x0] * (1 - ax) + field[z1 * W + x1] * ax;
	return top * (1 - az) + bot * az;
}

/**
 * All water of an area: a see-through surface, and under it a sunken bed that shelves from the bank to the deep
 * middle, with earth banks down to it. Rivers of one tile are as deep in the middle as the field lets them be.
 */
export function waterGeometry(f: WaterField, elev: ArrayLike<number> | undefined, isWater: (i: number) => boolean): WaterMeshes | null {
	const { w, h } = f;
	const field = bankField(w, h, isWater);
	const sPos: number[] = [];
	const fl: number[] = [];
	const bPos: number[] = [];
	const bd: number[] = [];
	const bw: number[] = [];
	const flowAt = (cx: number, cy: number) => {
		let ax = 0, ay = 0, c = 0;
		for (const [dx, dy] of [
			[-1, -1],
			[0, -1],
			[-1, 0],
			[0, 0],
		]) {
			const x = cx + dx;
			const y = cy + dy;
			if (x < 0 || y < 0 || x >= w || y >= h || !isWater(y * w + x)) continue;
			ax += f.flow[(y * w + x) * 2];
			ay += f.flow[(y * w + x) * 2 + 1];
			c++;
		}
		return c ? [ax / c, ay / c] : [0, 0];
	};
	const wet = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || isWater(y * w + x);
	const D = 3; // bed quads a tile, a side
	const tri = [
		[0, 0],
		[0, 1],
		[1, 0],
		[1, 0],
		[0, 1],
		[1, 1],
	];
	for (let y = 0; y < h; y++)
		for (let x = 0; x < w; x++) {
			const i = y * w + x;
			if (!isWater(i)) continue;
			const top = elev ? elev[i] : 0;
			for (const [cx, cy] of tri) {
				const [ax, ay] = flowAt(x + cx, y + cy);
				sPos.push(x + cx, top - SURFACE_DROP, y + cy);
				fl.push(ax, ay);
			}
			for (let sy = 0; sy < D; sy++)
				for (let sx = 0; sx < D; sx++)
					for (const [cx, cy] of tri) {
						const px = x + (sx + cx) / D;
						const pz = y + (sy + cy) / D;
						const d = bedDepth(bankAt(field, w, h, px, pz));
						bPos.push(px, top - d, pz);
						bd.push(d);
						bw.push(0);
					}
			// an earth bank down to the bed on every side that meets dry ground
			const side = (ax: number, ay: number, bx: number, by: number) => {
				for (let s = 0; s < D; s++) {
					const p0x = ax + ((bx - ax) * s) / D;
					const p0z = ay + ((by - ay) * s) / D;
					const p1x = ax + ((bx - ax) * (s + 1)) / D;
					const p1z = ay + ((by - ay) * (s + 1)) / D;
					const d0 = bedDepth(bankAt(field, w, h, p0x, p0z));
					const d1 = bedDepth(bankAt(field, w, h, p1x, p1z));
					for (const [px, py, pz, d] of [
						[p0x, top, p0z, 0],
						[p0x, top - d0, p0z, d0],
						[p1x, top, p1z, 0],
						[p1x, top, p1z, 0],
						[p0x, top - d0, p0z, d0],
						[p1x, top - d1, p1z, d1],
					]) {
						bPos.push(px, py, pz);
						bd.push(d);
						bw.push(1);
					}
				}
			};
			if (!wet(x, y - 1)) side(x + 1, y, x, y);
			if (!wet(x, y + 1)) side(x, y + 1, x + 1, y + 1);
			if (!wet(x - 1, y)) side(x, y, x, y + 1);
			if (!wet(x + 1, y)) side(x + 1, y + 1, x + 1, y);
		}
	if (!sPos.length) return null;
	const surface = new THREE.BufferGeometry();
	surface.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3));
	surface.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(sPos.length).fill(0).map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
	surface.setAttribute('aFlow', new THREE.Float32BufferAttribute(fl, 2));
	surface.computeBoundingSphere();
	const bed = new THREE.BufferGeometry();
	bed.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
	bed.setAttribute('aDepth', new THREE.Float32BufferAttribute(bd, 1));
	bed.setAttribute('aWall', new THREE.Float32BufferAttribute(bw, 1));
	bed.computeVertexNormals();
	bed.computeBoundingSphere();
	const bank = new THREE.DataTexture(field, w * BANK_RES, h * BANK_RES, THREE.RedFormat, THREE.FloatType);
	bank.magFilter = bank.minFilter = THREE.LinearFilter;
	bank.needsUpdate = true;
	return { surface, bed, bank };
}

/** shared noise for both water shaders */
const NOISE = `
	// a hash without sin, so it stays steady far from the origin
	float wh(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
	float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
		return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }
	// light focused by the moving surface, drawn on the bed: thin bright webs that crawl
	float caustic(vec2 p, float t) {
		float a = wn(p * 2.6 + vec2(t * 0.35, t * 0.2));
		float b = wn(p * 3.4 - vec2(t * 0.25, -t * 0.3) + 4.0);
		return pow(1.0 - abs(sin((a + b) * 6.2832)), 8.0);
	}`;

export interface WaterMats {
	surface: THREE.MeshLambertMaterial;
	bed: THREE.MeshLambertMaterial;
	/** shared uniforms: set the time, origin, colours, sky and sun on these */
	u: {
		uTime: { value: number };
		uOrigin: { value: THREE.Vector2 };
		uDeep: { value: THREE.Color };
		uShallow: { value: THREE.Color };
		uFoam: { value: THREE.Color };
		uSand: { value: THREE.Color };
		uSilt: { value: THREE.Color };
		uSky: { value: THREE.Color };
		uSun: { value: THREE.Vector3 };
		uSunK: { value: number };
		uBank: { value: THREE.Texture | null };
		uMapSize: { value: THREE.Vector2 };
	};
}

/**
 * The surface is see-through where shallow and thickens to its own colour where deep. Its pattern is carried down a
 * river along the current (two offset phases blended, so it never smears), it mirrors the sky at a glancing look,
 * glints in the sun, and foams at the bank and in fast water. The bed below has sand, pebbles and caustics.
 */
export function waterMaterial(): WaterMats {
	const u: WaterMats['u'] = {
		uTime: { value: 0 },
		uOrigin: { value: new THREE.Vector2() },
		uDeep: { value: new THREE.Color(0x0e3450) },
		uShallow: { value: new THREE.Color(0x2c8a98) },
		uFoam: { value: new THREE.Color(0xe4f2f4) },
		uSand: { value: new THREE.Color(0xb8a47c) },
		uSilt: { value: new THREE.Color(0x4c5444) },
		uSky: { value: new THREE.Color(0x9cc0e0) },
		uSun: { value: new THREE.Vector3(0, 1, 0) },
		uSunK: { value: 1 },
		uBank: { value: null },
		uMapSize: { value: new THREE.Vector2(1, 1) },
	};
	const surface = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, depthWrite: false });
	surface.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, u);
		s.vertexShader = s.vertexShader
			.replace(
				'void main() {',
				'attribute vec2 aFlow;\nuniform float uTime;\nuniform vec2 uOrigin;\nvarying vec2 vFlow;\nvarying vec2 vXZ, vLocal;\nvarying vec3 vWorld;\nvoid main() {',
			)
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
				vFlow = aFlow;
				vLocal = transformed.xz;
				vXZ = (modelMatrix * vec4(transformed, 1.0)).xz + uOrigin;
				transformed.y += sin(vXZ.x * 1.7 + uTime * 1.3) * cos(vXZ.y * 1.3 + uTime * 1.1) * 0.015;
				vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				'void main() {',
				`uniform float uTime, uSunK;
				uniform vec3 uDeep, uShallow, uFoam, uSky, uSun;
				varying vec2 vFlow;
				uniform sampler2D uBank;
				uniform vec2 uMapSize;
				varying vec2 vXZ, vLocal;
				varying vec3 vWorld;
				${DEPTH_GLSL}
				${NOISE}
				// the pattern of the surface in the current's own frame: long ribbons in a river, round ripples in still water
				float pattern(vec2 q, float speed) {
					vec2 st = mix(vec2(1.0), vec2(0.55, 2.2), smoothstep(0.1, 0.5, speed));
					return wn(q * st * 1.3) * 0.6 + wn(q * st * 2.9 + 11.0) * 0.4;
				}
				// carried downstream: two copies half a cycle apart, each reset while the other is in full view
				float flowing(vec2 p, vec2 dir, vec2 side, float speed, float t) {
					float ph0 = fract(t * 0.35);
					float ph1 = fract(t * 0.35 + 0.5);
					float drift = speed * 2.6 + 0.12;
					vec2 q = vec2(dot(p, dir), dot(p, side));
					float a = pattern(q - vec2(ph0 * drift / 0.35, 0.0), speed);
					float b = pattern(q - vec2(ph1 * drift / 0.35, 0.0) + vec2(3.7, 1.3), speed);
					return mix(a, b, abs(1.0 - 2.0 * ph0));
				}
				void main() {`,
			)
			.replace(
				'#include <map_fragment>',
				`vec3 wN = vec3(0.0, 1.0, 0.0);
				float foam = 0.0;
				float detail = 1.0;
				{
				// one grain with the rest of the art: sixteen steps to a tile
				vec2 p = floor(vXZ * 16.0) / 16.0;
				float speed = length(vFlow);
				vec2 dir = speed > 0.001 ? vFlow / speed : vec2(1.0, 0.0);
				vec2 side = vec2(-dir.y, dir.x);
				float t = uTime;
				float h0 = flowing(p, dir, side, speed, t);
				float hx = flowing(p + vec2(0.0625, 0.0), dir, side, speed, t);
				float hz = flowing(p + vec2(0.0, 0.0625), dir, side, speed, t);
				// detail fades out where one grain of the pattern is smaller than a pixel, so far water does not glitter
				detail = 1.0 - smoothstep(0.6, 1.6, length(fwidth(vXZ * 16.0)));
				wN = normalize(vec3((h0 - hx) * 2.4 * detail, 1.0, (h0 - hz) * 2.4 * detail));
				h0 = mix(0.5, h0, detail);
				// how far to dry ground, read at the art's grain so the shoreline steps like everything else
				float bank = texture2D(uBank, (floor(vLocal * 16.0) + 0.5) / 16.0 / uMapSize).r;
				float vShore = 1.0 - smoothstep(0.0, 0.55, bank);
				float vDepth = bedDepth(bank) - ${SURFACE_DROP.toFixed(2)};
				float deep = 1.0 - exp(-vDepth * 2.2);
				vec3 col = mix(uShallow, uDeep, deep);
				col *= 0.86 + 0.28 * h0;
				// streaks drawn out along a fast current, and white water where it is quickest
				float streak = wn(vec2(dot(p, dir) * 0.7 - t * speed * 2.4, dot(p, side) * 8.0));
				foam = max(foam, step(0.84, streak) * smoothstep(0.35, 0.75, speed) * 0.7 * detail);
				// foam lapping at the bank, coming and going
				float lap = wn(p * 3.0 + vec2(t * 0.15, -t * 0.1));
				foam = max(foam, step(bank, 0.07 + 0.06 * sin(t * 1.4 + lap * 6.0) + lap * 0.05) * 0.9);
				// a second, fainter line of lapping water a little out from the bank
				float ring = abs(bank - (0.22 + 0.1 * fract(t * 0.25 + lap * 0.5)));
				foam = max(foam, step(ring, 0.025) * step(0.45, lap) * 0.5 * vShore);
				// crests catching white
				foam = max(foam, step(0.94, h0) * 0.22 * detail);
				col = mix(col, uFoam, foam);
				diffuseColor.rgb *= col;
				// see-through in the shallows, its own colour in the deep, opaque where it foams
				diffuseColor.a = clamp(mix(0.4, 0.93, deep) + foam, 0.0, 1.0);
				}`,
			)
			.replace(
				'#include <opaque_fragment>',
				`{
				vec3 V = normalize(cameraPosition - vWorld);
				float fres = pow(1.0 - max(dot(wN, V), 0.0), 4.0);
				// the sky in the water at a glancing look
				outgoingLight = mix(outgoingLight, mix(outgoingLight, uSky * (0.55 + 0.45 * uSunK), 0.6), fres * 0.8 * (1.0 - foam));
				diffuseColor.a = max(diffuseColor.a, fres * 0.95);
				// sun glints, hard-edged like the painted art
				vec3 H = normalize(uSun + V);
				float g = pow(max(dot(wN, H), 0.0), 160.0) * uSunK;
				float glint = step(0.35, g) * detail;
				outgoingLight += vec3(1.0, 0.95, 0.82) * glint * 0.9;
				diffuseColor.a = max(diffuseColor.a, glint);
				outgoingLight = floor(outgoingLight * 16.0 + 0.5) / 16.0;
				}
				#include <opaque_fragment>`,
			);
	};
	surface.customProgramCacheKey = () => 'water-surface';

	const bed = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });
	bed.onBeforeCompile = (s) => {
		Object.assign(s.uniforms, u);
		s.vertexShader = s.vertexShader
			.replace('void main() {', 'attribute float aDepth, aWall;\nuniform vec2 uOrigin;\nvarying float vDepth, vWall, vY;\nvarying vec2 vXZ;\nvoid main() {')
			.replace(
				'#include <begin_vertex>',
				`#include <begin_vertex>
				vDepth = aDepth;
				vWall = aWall;
				vec4 wp = modelMatrix * vec4(transformed, 1.0);
				vXZ = wp.xz + uOrigin;
				vY = wp.y;`,
			);
		s.fragmentShader = s.fragmentShader
			.replace(
				'void main() {',
				`uniform float uTime, uSunK;
				uniform vec3 uSand, uSilt, uShallow;
				varying float vDepth, vWall, vY;
				varying vec2 vXZ;
				${NOISE}
				void main() {`,
			)
			.replace(
				'#include <map_fragment>',
				`{
				vec2 p = floor(vXZ * 16.0) / 16.0;
				float deep = smoothstep(0.25, 1.1, vDepth);
				vec3 col = mix(uSand, uSilt, deep);
				// pebbles and grit, fading where they would be smaller than a pixel
				float detail = 1.0 - smoothstep(0.6, 1.6, length(fwidth(vXZ * 16.0)));
				float n = mix(0.5, wn(p * 5.0), detail);
				float peb = wn(p * 2.2 + 9.0);
				col *= 0.85 + 0.25 * n;
				col = mix(col, col * vec3(0.7, 0.72, 0.75), step(0.78, peb) * 0.8 * detail);
				col = mix(col, col * 1.25, step(0.9, wn(p * 7.0 + 3.0)) * 0.6 * detail);
				// banks: earth in layers, darker the deeper they go
				if (vWall > 0.5) {
					float row = floor(vY * 16.0);
					col = mix(uSand, uSilt, 0.55) * (0.62 + 0.18 * wh(vec2(row, floor(vXZ.x * 4.0 + vXZ.y * 4.0))));
				}
				// seen through water: tinted toward the water's colour, and the deep swallows light
				col = mix(col, col * uShallow * 2.6, 0.55 + 0.3 * deep);
				col *= mix(0.95, 0.45, deep);
				// caustics, strongest in sunlit shallows
				float c = caustic(p, uTime) * detail * (1.0 - deep) * (1.0 - vWall * 0.6) * uSunK;
				col += vec3(0.85, 0.95, 1.0) * c * 0.3;
				col = floor(col * 16.0 + 0.5) / 16.0;
				diffuseColor.rgb *= col;
				}`,
			);
	};
	bed.customProgramCacheKey = () => 'water-bed';
	return { surface, bed, u };
}
