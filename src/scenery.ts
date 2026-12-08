// Non-collidable landscape beyond (and above) the walkable map: ground to the horizon, mountain ranges,
// landmarks in their real directions and colossal trees and rocks. Everything merges into one mesh.
import * as THREE from 'three';
import { PALETTES, type GiantKind, type Look, type Palette } from './looks';
import { RNG, hash } from './rng';
import { cutoutTex } from './sprites';

export interface Landmark {
	x: number;
	z: number;
	kind: 'city' | 'tower' | 'wonder' | 'dungeon';
	seed: number;
}

export interface Giant {
	x: number;
	z: number;
	r: number;
	kind: GiantKind;
	seed: number;
}

export interface Vista {
	seed: number;
	look: Look;
	layer?: 'deep' | 'sky' | 'sea';
	/** relief per compass sector, 0..1; negative means open sea that way */
	ring: number[];
	landmarks: Landmark[];
	giants: Giant[];
	w: number;
	h: number;
}

const SUN = new THREE.Vector3(0.45, 0.75, 0.3).normalize();

class Builder {
	pos: number[] = [];
	col: number[] = [];
	glow: number[] = [];
	private m = new THREE.Matrix4();
	private q = new THREE.Quaternion();
	private c = new THREE.Color();
	private cache = new Map<string, THREE.BufferGeometry>();
	private euler = new THREE.Euler();
	private at = new THREE.Vector3();
	private scale = new THREE.Vector3();
	private corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
	private e1 = new THREE.Vector3();
	private e2 = new THREE.Vector3();

	private geo(kind: string): THREE.BufferGeometry {
		let g = this.cache.get(kind);
		if (!g) {
			const base =
				kind === 'box'
					? new THREE.BoxGeometry(1, 1, 1)
					: kind === 'cyl'
						? new THREE.CylinderGeometry(0.5, 0.5, 1, 7)
						: kind === 'taper'
							? new THREE.CylinderGeometry(0.32, 0.5, 1, 7)
							: kind === 'pebble'
								? new THREE.IcosahedronGeometry(0.5, 0)
								: kind === 'cone'
								? new THREE.ConeGeometry(0.5, 1, 7)
								: kind === 'peak'
									? new THREE.ConeGeometry(0.5, 1, 11, 4, true)
									: kind === 'blob'
										? new THREE.IcosahedronGeometry(0.5, 1)
										: kind === 'chunk'
											? new THREE.DodecahedronGeometry(0.5, 0)
											: new THREE.OctahedronGeometry(0.5, 0);
			g = base.index ? base.toNonIndexed() : base;
			this.cache.set(kind, g);
		}
		return g;
	}

	/** adds a shape centred at (x,y,z); `jitter` roughens it, `cap` recolours everything above that fraction */
	add(kind: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number, o: { rx?: number; ry?: number; rz?: number; glow?: boolean; jitter?: number; cap?: [number, number] } = {}) {
		// round shapes need their extra facets only when large
		if (kind === 'blob' && Math.max(sx, sy, sz) < 3) kind = 'pebble';
		const src = this.geo(kind).getAttribute('position');
		this.q.setFromEuler(this.euler.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
		this.m.compose(this.at.set(x, y, z), this.q, this.scale.set(sx, sy, sz));
		const v = this.corners;
		const { e1, e2 } = this;
		for (let i = 0; i < src.count; i += 3) {
			let up = 0;
			for (let k = 0; k < 3; k++) {
				v[k].fromBufferAttribute(src, i + k);
				up += v[k].y / 3;
				if (o.jitter) {
					// keyed on the vertex position so shared corners move together
					const h = hash(Math.round(v[k].x * 97), Math.round(v[k].y * 89), Math.round(v[k].z * 83), Math.round(x), Math.round(z));
					const j = 1 + (((h & 1023) / 1023) * 2 - 1) * o.jitter;
					v[k].x *= j;
					v[k].z *= j;
					if (v[k].y < 0.49 && v[k].y > -0.49) v[k].y *= j;
				}
				v[k].applyMatrix4(this.m);
			}
			const n = e1.subVectors(v[1], v[0]).cross(e2.subVectors(v[2], v[0])).normalize();
			const lit = o.glow ? 1 : 0.55 + 0.45 * Math.max(0, n.dot(SUN));
			this.c.setHex(o.cap && up > o.cap[1] ? o.cap[0] : color).multiplyScalar(lit);
			for (let k = 0; k < 3; k++) {
				this.pos.push(v[k].x, v[k].y, v[k].z);
				this.col.push(this.c.r, this.c.g, this.c.b);
				this.glow.push(o.glow ? 1 : 0);
			}
		}
	}

	geometry(): THREE.BufferGeometry {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
		g.setAttribute('tint', new THREE.Float32BufferAttribute(this.col, 3));
		g.setAttribute('glow', new THREE.Float32BufferAttribute(this.glow, 1));
		return g;
	}

	dispose() {
		for (const g of this.cache.values()) g.dispose();
	}
}

/** spr_distant_01–16 installed: middle-distance trees, rocks, mesas, crystals, towers and mills are painted cards */
const DISTANT_READY = true;
/** the painting for a far-off giant kind in a look, and how tall it stands per unit of its size */
function distantCell(kind: string, look: string): [number, number] | null {
	switch (kind) {
		case 'tree':
			return [look === 'jungle' ? 13 : look === 'mire' ? 14 : look === 'ash' ? 11 : 1, 12];
		case 'acacia':
			return [look === 'desert' ? 12 : 2, 9];
		case 'pine':
			return [look === 'frost' ? 4 : 3, 12];
		case 'mushroom':
			return [5, 9];
		case 'rock':
			return [6, 5];
		case 'mesa':
			return [7, 7];
		case 'crystal':
			return [8, 8];
		case 'spire':
			return [9, 12];
		case 'basalt':
			return [10, 8];
		case 'tower':
			return [15, 10];
		case 'windmill':
			return [16, 9];
	}
	return null;
}

/** far-off paintings, gathered while building and drawn as one mesh per painting */
type Far = Map<number, number[]>;
const farMats = new Map<number, THREE.ShaderMaterial>();
function farMaterial(cell: number, haze: THREE.ShaderMaterial): THREE.ShaderMaterial {
	let m = farMats.get(cell);
	if (m && m.uniforms.uSky === haze.uniforms.uSky) return m;
	m = new THREE.ShaderMaterial({
		uniforms: { ...haze.uniforms, map: { value: cutoutTex(`cut:spr_distant_${String(cell).padStart(2, '0')}:b`) } },
		vertexShader: `
			attribute vec2 corner; attribute float side;
			varying vec2 vUv; varying float vDist;
			void main() {
				// stands upright and turns about the vertical to face the camera
				vec3 right = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
				vec3 p = position + right * corner.x * side + vec3(0.0, corner.y * side, 0.0);
				vUv = vec2(corner.x + 0.5, corner.y);
				vec4 mv = modelViewMatrix * vec4(p, 1.0);
				vDist = length(mv.xyz);
				gl_Position = projectionMatrix * mv;
			}`,
		fragmentShader: `
			uniform sampler2D map; uniform vec3 uSky; uniform vec3 uLight; uniform float uNear; uniform float uFar; uniform float uMax;
			varying vec2 vUv; varying float vDist;
			void main() {
				vec4 t = texture2D(map, vUv);
				if (t.a < 0.5) discard;
				float f = clamp((vDist - uNear) / (uFar - uNear), 0.0, 1.0) * uMax;
				gl_FragColor = vec4(mix(t.rgb * uLight, uSky, f), 1.0);
				#include <colorspace_fragment>
			}`,
	});
	farMats.set(cell, m);
	return m;
}
function farMeshes(far: Far, haze: THREE.ShaderMaterial): THREE.Mesh[] {
	const out: THREE.Mesh[] = [];
	const corners = [-0.5, 0, 0.5, 0, 0.5, 1, -0.5, 0, 0.5, 1, -0.5, 1];
	for (const [cell, list] of far) {
		const n = list.length / 4;
		const pos = new Float32Array(n * 18);
		const cor = new Float32Array(n * 12);
		const side = new Float32Array(n * 6);
		for (let i = 0; i < n; i++)
			for (let k = 0; k < 6; k++) {
				pos.set([list[i * 4], list[i * 4 + 1], list[i * 4 + 2]], (i * 6 + k) * 3);
				cor.set([corners[k * 2], corners[k * 2 + 1]], (i * 6 + k) * 2);
				side[i * 6 + k] = list[i * 4 + 3];
			}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
		g.setAttribute('corner', new THREE.BufferAttribute(cor, 2));
		g.setAttribute('side', new THREE.BufferAttribute(side, 1));
		const mesh = new THREE.Mesh(g, farMaterial(cell, haze));
		mesh.frustumCulled = false;
		out.push(mesh);
	}
	return out;
}

/** one material for all distant geometry: light level plus haze toward the horizon colour */
export function sceneryMaterial(): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		uniforms: { uSky: { value: new THREE.Color() }, uLight: { value: new THREE.Color(1, 1, 1) }, uNear: { value: 40 }, uFar: { value: 560 }, uMax: { value: 0.86 } },
		side: THREE.DoubleSide,
		vertexShader: `
			attribute vec3 tint; attribute float glow;
			varying vec3 vTint; varying float vGlow; varying float vDist;
			void main() {
				vTint = tint; vGlow = glow;
				vec4 mv = modelViewMatrix * vec4(position, 1.0);
				vDist = length(mv.xyz);
				gl_Position = projectionMatrix * mv;
			}`,
		fragmentShader: `
			uniform vec3 uSky; uniform vec3 uLight; uniform float uNear; uniform float uFar; uniform float uMax;
			varying vec3 vTint; varying float vGlow; varying float vDist;
			void main() {
				vec3 c = vTint * mix(uLight, vec3(1.0), vGlow);
				float f = clamp((vDist - uNear) / (uFar - uNear), 0.0, 1.0) * uMax * (1.0 - vGlow * 0.5);
				gl_FragColor = vec4(mix(c, uSky, f), 1.0);
				#include <colorspace_fragment>
			}`,
	});
}

function giant(b: Builder, g: Giant, p: Palette, base: number) {
	const rng = new RNG(g.seed);
	const { x, z, r } = g;
	const spin = rng.range(0, 6);
	switch (g.kind) {
		case 'tree': {
			const h = r * rng.range(9, 13);
			b.add('taper', x, base + h * 0.4, z, r * 2.1, h * 0.8, r * 2.1, p.trunk, { jitter: 0.18 });
			for (let i = 0; i < 5; i++) {
				const a = spin + i * 1.26;
				b.add('taper', x + Math.cos(a) * r, base + 0.7, z + Math.sin(a) * r, r * 0.7, 2.2, r * 0.7, p.trunk, { rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6 });
				b.add('blob', x + Math.cos(a) * r * 3.4, base + h * rng.range(0.66, 0.84), z + Math.sin(a) * r * 3.4, r * 6, r * 3.6, r * 6, i % 2 ? p.foliage : p.foliage2, { jitter: 0.22 });
			}
			b.add('blob', x, base + h * 0.93, z, r * 8, r * 4.6, r * 8, p.foliage, { jitter: 0.2 });
			break;
		}
		case 'acacia': {
			const h = r * rng.range(7, 10);
			b.add('taper', x, base + h * 0.45, z, r * 1.2, h * 0.9, r * 1.2, p.trunk, { rz: 0.08 });
			b.add('blob', x, base + h, z, r * 11, r * 1.7, r * 9, p.foliage, { jitter: 0.25 });
			b.add('blob', x + r * 2, base + h * 0.82, z + r, r * 6, r * 1.1, r * 5, p.foliage2, { jitter: 0.25 });
			break;
		}
		case 'pine': {
			const h = r * rng.range(11, 15);
			b.add('taper', x, base + h * 0.2, z, r * 1.3, h * 0.4, r * 1.3, p.trunk);
			for (let i = 0; i < 6; i++) b.add('cone', x, base + h * (0.28 + i * 0.13), z, r * (5.6 - i * 0.75), h * 0.24, r * (5.6 - i * 0.75), i % 2 ? p.foliage : p.foliage2, { ry: spin + i, jitter: 0.12 });
			break;
		}
		case 'mushroom': {
			const h = r * rng.range(6, 11);
			b.add('taper', x, base + h / 2, z, r * 1.5, h, r * 1.5, p.trunk, { jitter: 0.1 });
			b.add('blob', x, base + h, z, r * 8, r * 2.8, r * 8, p.foliage, { jitter: 0.1 });
			for (let i = 0; i < 9; i++) {
				const a = spin + i * 0.7;
				b.add('blob', x + Math.cos(a) * r * 2.6, base + h + r * 0.9, z + Math.sin(a) * r * 2.6, r * 0.8, r * 0.4, r * 0.8, p.accent, { glow: true });
			}
			break;
		}
		case 'rock': {
			const h = r * rng.range(5, 9);
			b.add('chunk', x, base + h * 0.38, z, r * 3.6, h, r * 3.4, p.rock, { ry: spin, jitter: 0.3, cap: [p.accent, 0.36] });
			b.add('chunk', x + r, base + r * 0.7, z - r, r * 2.4, r * 2, r * 2.4, p.rock, { ry: spin * 2, jitter: 0.35 });
			break;
		}
		case 'mesa': {
			const h = r * rng.range(6, 10);
			for (let i = 0; i < 4; i++) {
				const w = r * (4.2 - i * 0.55);
				b.add('cyl', x, base + h * (0.125 + i * 0.25), z, w, h * 0.25, w, i % 2 ? p.rock : p.ground, { ry: spin + i, jitter: 0.16 });
			}
			break;
		}
		case 'crystal': {
			const h = r * rng.range(7, 12);
			b.add('gem', x, base + h * 0.42, z, r * 2.6, h, r * 2.6, p.foliage, { ry: spin, rz: 0.1 });
			for (let i = 0; i < 4; i++) {
				const a = spin + i * 1.6;
				b.add('gem', x + Math.cos(a) * r * 1.6, base + h * 0.16, z + Math.sin(a) * r * 1.6, r * 1.2, h * 0.5, r * 1.2, i % 2 ? p.foliage2 : p.accent, { rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5, glow: i === 0 });
			}
			break;
		}
		case 'spire': {
			const h = r * rng.range(9, 14);
			b.add('peak', x, base + h / 2, z, r * 3.4, h, r * 3.4, p.rock, { ry: spin, jitter: 0.28, cap: [p.accent, 0.3] });
			b.add('peak', x + r * 1.3, base + h * 0.27, z + r * 0.6, r * 2, h * 0.55, r * 2, p.rock, { jitter: 0.3 });
			break;
		}
		case 'basalt': {
			for (let i = 0; i < 11; i++) {
				const h = r * rng.range(2.5, 8);
				b.add('cyl', x + rng.range(-1.4, 1.4) * r, base + h / 2, z + rng.range(-1.4, 1.4) * r, r * 0.9, h, r * 0.9, p.rock, { ry: spin });
			}
			b.add('cyl', x, base + 0.15, z, r * 3.2, 0.2, r * 3.2, p.accent, { glow: true });
			break;
		}
		case 'chimney': {
			const h = r * rng.range(11, 17);
			b.add('box', x, base + 1.5, z, r * 3.2, 3, r * 3, 0x7a5a4c);
			b.add('taper', x, base + h / 2, z, r * 1.5, h, r * 1.5, 0x8c4a38);
			for (const f of [0.72, 0.9]) b.add('cyl', x, base + h * f, z, r * 1.5 - f * r * 0.35, 0.6, r * 1.5 - f * r * 0.35, 0x2c2420);
			for (let i = 0; i < 6; i++) b.add('blob', x + i * r * 1.1, base + h + 1.4 + i * r * 1.2, z + i * r * 0.4, r * (1.4 + i * 0.7), r * (1.1 + i * 0.4), r * (1.4 + i * 0.7), 0x6c6a6c, { jitter: 0.25 });
			break;
		}
		case 'headframe': {
			const h = r * rng.range(9, 12);
			for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add('box', x + sx * r * 0.8, base + h / 2, z + sz * r * 0.8, 0.35, h * 1.02, 0.35, 0x4c3c30, { rz: sx * 0.12, rx: -sz * 0.12 });
			for (let i = 1; i < 5; i++) for (const a of [0, 1.571]) b.add('box', x, base + (h * i) / 5, z, r * (2.4 - i * 0.22), 0.18, 0.18, 0x5c4a38, { ry: a });
			b.add('box', x, base + h + 0.5, z, r * 1.8, 0.9, r * 1.4, 0x3c3430);
			b.add('cyl', x, base + h + 1.6, z, r * 1.5, 0.3, r * 1.5, 0x242024, { rx: 1.571 });
			break;
		}
		case 'mast': {
			const h = r * 16;
			b.add('taper', x, base + h / 2, z, r * 0.9, h, r * 0.9, 0x6c6c74);
			for (let i = 1; i < 6; i++) b.add('cyl', x, base + (h * i) / 6, z, r * (2 - i * 0.2), 0.2, r * (2 - i * 0.2), 0x50505a);
			b.add('box', x + r * 1.4, base + h * 0.96, z, r * 3, 0.3, 0.5, 0x50505a);
			b.add('blob', x + r * 6, base + h * 0.96, z, r * 9, r * 3, r * 3, 0xb8a488);
			b.add('box', x + r * 6, base + h * 0.96 - r * 2, z, r * 3, r * 0.9, r * 1.2, 0x5c4434);
			b.add('gem', x, base + h + 0.8, z, 0.7, 1.4, 0.7, 0xff5040, { glow: true });
			break;
		}
		case 'pagoda': {
			let y = base;
			for (let i = 0; i < 5; i++) {
				const w = r * (4 - i * 0.55);
				const h = r * 2.1;
				b.add('box', x, y + h / 2, z, w * 0.66, h, w * 0.66, 0xb8a080);
				b.add('cone', x, y + h + r * 0.4, z, w * 1.6, r * 1, w * 1.6, 0x8c2c24, { ry: 0.785 });
				for (const s of [-1, 1]) b.add('box', x + s * w * 0.3, y + h * 0.5, z + w * 0.34, 0.3, 0.6, 0.1, 0xffc060, { glow: true });
				y += h + r * 0.5;
			}
			b.add('gem', x, y + r, z, r * 0.6, r * 2.4, r * 0.6, 0xe8c850, { glow: true });
			break;
		}
		case 'greatdome': {
			const h = r * 6;
			b.add('cyl', x, base + h / 2, z, r * 4, h, r * 4, 0xd0c0a0);
			b.add('blob', x, base + h, z, r * 4.6, r * 4, r * 4.6, 0x3c8c9c);
			b.add('cone', x, base + h + r * 3, z, r * 0.7, r * 2.6, r * 0.7, 0xe8c850, { glow: true });
			for (let i = 0; i < 4; i++) {
				const px = x + Math.cos(i * 1.571 + 0.785) * r * 3.2;
				const pz = z + Math.sin(i * 1.571 + 0.785) * r * 3.2;
				b.add('taper', px, base + h * 0.85, pz, r * 0.8, h * 1.7, r * 0.8, 0xd8ccb0);
				b.add('blob', px, base + h * 1.75, pz, r * 1.1, r * 1.3, r * 1.1, 0x3c8c9c);
			}
			break;
		}
		case 'pyramid': {
			for (let i = 0; i < 6; i++) b.add('box', x, base + r * 0.8 + i * r * 1.4, z, r * (7 - i), r * 1.4, r * (7 - i), i % 2 ? 0xa89470 : 0x96825c);
			b.add('box', x, base + r * 9.4, z, r * 1.6, r * 1.6, r * 1.6, 0x8c3828);
			b.add('gem', x, base + r * 11, z, r * 0.7, r * 1.2, r * 0.7, 0xffd040, { glow: true });
			break;
		}
		case 'watchtower': {
			const h = r * 8;
			for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add('box', x + sx * r * 1.1, base + h / 2, z + sz * r * 1.1, 0.32, h, 0.32, 0x5c4430, { rz: sx * 0.07, rx: -sz * 0.07 });
			b.add('box', x, base + h * 0.5, z, r * 2.5, 0.2, r * 2.5, 0x6c5038);
			b.add('box', x, base + h, z, r * 3, 0.5, r * 3, 0x7c5c40);
			b.add('box', x, base + h + 0.8, z, r * 2.2, 1.1, r * 2.2, 0x8c6c48);
			b.add('cone', x, base + h + 2.4, z, r * 4, 2.2, r * 4, 0x8c3c2c, { ry: 0.785 });
			b.add('gem', x, base + h + 4.2, z, 0.5, 0.9, 0.5, 0xffd060, { glow: true });
			break;
		}
		case 'ribs': {
			for (let i = 0; i < 6; i++) {
				const h = r * (4.5 - Math.abs(i - 2.5) * 0.7);
				const at = x + (i - 2.5) * r * 1.5;
				for (const s of [-1, 1]) {
					b.add('taper', at, base + h * 0.4, z + s * r * 2, 0.45, h, 0.45, 0xe0d8c4, { rx: -s * 0.35 });
					b.add('taper', at, base + h * 0.88, z + s * r * 0.9, 0.35, r * 2.2, 0.35, 0xe8e0cc, { rx: -s * 1.2 });
				}
			}
			b.add('chunk', x + r * 6, base + r * 0.9, z, r * 3, r * 1.9, r * 2.2, 0xd8d0bc, { jitter: 0.2 });
			break;
		}
		case 'tents': {
			for (let i = 0; i < 4; i++) {
				const a = rng.range(0, 6.28);
				const px = x + (i ? Math.cos(a) * r * 3.5 : 0);
				const pz = z + (i ? Math.sin(a) * r * 2 - 1 : 0);
				const h = r * rng.range(1.8, 3);
				b.add('cone', px, base + h / 2, pz, h * 1.5, h, h * 1.5, rng.pick([0xc8a878, 0x9c5c40, 0x6c7c8c, 0xd8c8a0]), { ry: a });
				b.add('box', px, base + h + 0.5, pz, 0.12, 1.2, 0.12, 0x4c3824);
			}
			break;
		}
		case 'windmill': {
			const h = r * 8;
			b.add('taper', x, base + h / 2, z, r * 3.4, h, r * 3.4, 0xd8ccb0);
			b.add('cone', x, base + h + r, z, r * 3, r * 2, r * 3, 0x8c3c30);
			for (let i = 0; i < 4; i++) {
				const a = spin + i * 1.571;
				b.add('box', x + Math.cos(a) * r * 2.6, base + h * 0.82 + Math.sin(a) * r * 2.6, z + r * 1.5, r * 5, r * 0.9, 0.15, 0xefe6d0, { rz: a });
			}
			break;
		}
		case 'lighthouse': {
			const h = r * 13;
			for (let i = 0; i < 5; i++) b.add('taper', x, base + h * (0.1 + i * 0.2), z, r * (3.2 - i * 0.35), h * 0.2, r * (3.2 - i * 0.35), i % 2 ? 0xc84434 : 0xe8e4dc);
			b.add('cyl', x, base + h + r * 0.6, z, r * 1.5, r * 1.2, r * 1.5, 0xfff0a0, { glow: true });
			b.add('cone', x, base + h + r * 1.7, z, r * 2, r, r * 2, 0x3c3c44);
			break;
		}
		case 'observatory': {
			const h = r * 6;
			b.add('cyl', x, base + h / 2, z, r * 3.6, h, r * 3.6, 0x9c948c, { jitter: 0.04 });
			b.add('blob', x, base + h, z, r * 3.8, r * 3, r * 3.8, 0x4c5c6c);
			b.add('taper', x + r * 1.6, base + h + r * 1.8, z, r * 0.8, r * 4.5, r * 0.8, 0xc8a850, { rz: -0.7 });
			break;
		}
		case 'wreckhull': {
			b.add('chunk', x, base + r * 1.2, z, r * 9, r * 3, r * 3.4, 0x5c4430, { rz: 0.18, jitter: 0.14 });
			for (const [i, dx] of [-2.6, 0.2, 2.8].entries()) b.add('box', x + dx * r, base + r * (4.5 - i * 0.6), z, 0.3, r * (6 - i), 0.3, 0x4c3824, { rz: 0.18 + i * 0.12 });
			b.add('box', x - r * 2.4, base + r * 5, z + 0.2, r * 2.6, r * 2.2, 0.08, 0xb8ac94, { rz: 0.3 });
			break;
		}
		case 'tower': {
			const h = r * rng.range(14, 22);
			b.add('taper', x, base + h * 0.45, z, r * 2.6, h * 0.9, r * 2.6, 0x8c8478, { jitter: 0.03 });
			for (let i = 1; i < 6; i++) {
				const y = base + (h * 0.9 * i) / 6;
				b.add('cyl', x, y, z, r * 2.8 - i * r * 0.12, 0.35, r * 2.8 - i * r * 0.12, 0x6a6258);
				for (let k = 0; k < 4; k++) b.add('box', x + Math.cos(k * 1.571) * r * (1.2 - i * 0.06), y + 1.1, z + Math.sin(k * 1.571) * r * (1.2 - i * 0.06), 0.35, 0.9, 0.35, 0xffd070, { glow: true });
			}
			b.add('cone', x, base + h * 0.9 + r * 2, z, r * 3, r * 4, r * 3, 0x7c3a30);
			b.add('gem', x, base + h * 0.9 + r * 4.4, z, 0.8, 1.6, 0.8, 0xfff0a0, { glow: true });
			break;
		}
	}
}

function landmark(b: Builder, l: Landmark, p: Palette) {
	const rng = new RNG(l.seed);
	const { x, z } = l;
	if (l.kind === 'city') {
		for (let i = 0; i < 26; i++) {
			const a = rng.range(0, 6.28);
			const d = rng.range(0, 15);
			const w = rng.range(2, 4.5);
			const h = rng.range(2.5, 8);
			const bx = x + Math.cos(a) * d;
			const bz = z + Math.sin(a) * d;
			b.add('box', bx, h / 2, bz, w, h, w, rng.pick([0xa89a80, 0x8c7c68, 0xb4a894]), { ry: a });
			b.add('cone', bx, h + 1.1, bz, w * 1.4, 2.2, w * 1.4, rng.pick([0x8a3c30, 0x54606c, 0x6c5030]), { ry: a });
			if (i % 3 === 0) b.add('box', bx, h * 0.6, bz + w * 0.52, 0.5, 0.7, 0.12, 0xffc860, { glow: true });
		}
		giant(b, { x, z, r: rng.range(1.8, 2.6), kind: 'tower', seed: l.seed }, p, 0);
	} else if (l.kind === 'tower') {
		giant(b, { x, z, r: rng.range(1.6, 2.4), kind: 'tower', seed: l.seed }, p, 0);
	} else if (l.kind === 'dungeon') {
		const h = rng.range(16, 34);
		b.add('taper', x, h / 2, z, 7, h, 7, 0x4c4650, { jitter: 0.16 });
		for (let i = 0; i < 5; i++) b.add('box', x + Math.cos(i * 1.4) * 2, h + rng.range(0, 3), z + Math.sin(i * 1.4) * 2, 1.2, rng.range(2, 6), 1.2, 0x3a343e, { rz: rng.range(-0.3, 0.3) });
		b.add('gem', x, h + 9, z, 1.6, 3.2, 1.6, 0xff4060, { glow: true });
	} else {
		const kind = l.seed % 4;
		if (kind === 0) for (let i = 0; i < 7; i++) b.add('box', x, i * 4 + 2, z, 28 - i * 4, 4, 28 - i * 4, i % 2 ? 0xc8a870 : 0xb09058);
		else if (kind === 1) {
			for (const s of [-9, 9]) b.add('taper', x + s, 17, z, 6, 34, 6, 0xc0b8a8);
			b.add('box', x, 36, z, 28, 5, 6, 0xd0c8b4);
			b.add('gem', x, 44, z, 4, 8, 4, 0x80e0ff, { glow: true });
		} else if (kind === 2) {
			b.add('taper', x, 30, z, 5, 60, 5, 0xd8d0c0);
			b.add('gem', x, 64, z, 5, 9, 5, 0xffe080, { glow: true });
		} else {
			b.add('cyl', x, 9, z, 16, 18, 16, 0x9c9488, { jitter: 0.06 });
			b.add('blob', x, 21, z, 17, 15, 17, 0x5890a8);
			b.add('cone', x, 33, z, 3, 12, 3, 0xe0c060);
		}
	}
}

export function buildScenery(v: Vista, material: THREE.ShaderMaterial): THREE.Mesh {
	const b = new Builder();
	const farCards: Far = new Map();
	const p = PALETTES[v.look];
	const rng = new RNG(hash(v.seed, 'vista'));
	const cx = v.w / 2;
	const cz = v.h / 2;
	const half = Math.hypot(v.w, v.h) / 2;
	const outside = (x: number, z: number, margin: number) => x < -margin || z < -margin || x > v.w + margin || z > v.h + margin;
	/** a spot in a ring around the map, never on the walkable area */
	const around = (min: number, max: number, margin: number): [number, number, number] => {
		for (;;) {
			const a = rng.range(0, Math.PI * 2);
			const d = rng.range(min, max);
			const x = cx + Math.cos(a) * d;
			const z = cz + Math.sin(a) * d;
			if (outside(x, z, margin)) return [x, z, a];
		}
	};
	// flat plate around the map, leaving the map itself open
	const apron = (y: number, color: number, reach = 700) => {
		b.add('box', cx, y, -reach / 2 - 0.5, v.w + reach * 2, 0.1, reach, color);
		b.add('box', cx, y, v.h + reach / 2 + 0.5, v.w + reach * 2, 0.1, reach, color);
		b.add('box', -reach / 2 - 0.5, y, cz, reach, 0.1, v.h + 1, color);
		b.add('box', v.w + reach / 2 + 0.5, y, cz, reach, 0.1, v.h + 1, color);
	};

	if (v.layer === 'deep') {
		apron(-0.12, 0x2a221c, 320);
		for (let i = 0; i < 70; i++) {
			const [x, z] = around(half * 0.7, 230, 6);
			const h = rng.range(12, 60);
			const w = rng.range(5, 16);
			b.add('peak', x, h / 2, z, w, h, w, 0x4a3c34, { jitter: 0.3 });
			b.add('peak', x + rng.range(-8, 8), 62 - h / 3, z + rng.range(-8, 8), w, h * 0.7, w, 0x3c322c, { rx: Math.PI, jitter: 0.3 });
		}
		// cavern roof with hanging teeth, some over the town itself
		b.add('box', cx, 63, cz, 700, 1, 700, 0x1c1612);
		for (let i = 0; i < 90; i++) {
			const h = rng.range(5, 30);
			b.add('cone', rng.range(-60, v.w + 60), 62.5 - h / 2, rng.range(-60, v.h + 60), h * 0.28, h, h * 0.28, 0x54443a, { rx: Math.PI, jitter: 0.25 });
		}
		for (let i = 0; i < 60; i++) {
			const [x, z] = around(half * 0.6, 160, 3);
			const h = rng.range(2, 9);
			b.add('gem', x, rng.chance(0.3) ? rng.range(20, 55) : h * 0.4, z, h * 0.45, h, h * 0.45, rng.pick([0x40d8c0, 0x9070ff, 0xffa040]), { glow: true, rz: rng.range(-0.4, 0.4) });
		}
	} else if (v.layer === 'sea') {
		apron(-0.12, 0xa89870, 320);
		for (let i = 0; i < 80; i++) {
			const [x, z] = around(half * 0.75, 190, 5);
			const h = rng.range(10, 45);
			if (i % 2) {
				for (let k = 0; k < h / 3; k++) b.add('box', x + Math.sin(k * 0.7 + i) * 1.2, k * 3 + 1.5, z, 0.9, 3.2, 0.5, k % 2 ? 0x2c8c54 : 0x1c6c48, { rz: Math.cos(k * 0.7 + i) * 0.3 });
			} else b.add('peak', x, h / 2, z, h * 0.5, h, h * 0.5, rng.pick([0x3c6c74, 0x80586c, 0x4c7c6c]), { jitter: 0.35 });
		}
		// light shimmer far above
		for (let i = 0; i < 70; i++) b.add('box', rng.range(-200, v.w + 200), rng.range(70, 80), rng.range(-200, v.h + 200), rng.range(6, 26), 0.2, rng.range(1, 3), 0xa0e8ff, { glow: true, ry: 0.4 });
	} else if (v.layer === 'sky') {
		// the land far below
		for (let i = -9; i <= 9; i++)
			for (let k = -9; k <= 9; k++) b.add('box', cx + i * 70, -150 + rng.range(-3, 3), cz + k * 70, 70, 1, 70, rng.pick([p.ground, p.foliage, p.ground, 0x3c6c9c, p.rock]));
		for (let i = 0; i < 110; i++) {
			const [x, z] = around(half * 0.5, 330, 8);
			const w = rng.range(14, 50);
			b.add('blob', x, rng.range(-70, -14), z, w, w * 0.28, w * 0.8, 0xf2f6ff, { jitter: 0.2, glow: i % 4 === 0 });
		}
		// floating islands above and below, hanging rock under a green top
		for (let i = 0; i < 34; i++) {
			const [x, z] = around(half + 8, 300, 12);
			const y = rng.range(-40, 55);
			const w = rng.range(8, 30);
			b.add('cone', x, y - w * 0.45, z, w, w * 0.9, w, p.rock, { rx: Math.PI, jitter: 0.25 });
			b.add('cyl', x, y + 0.6, z, w * 0.98, 1.4, w * 0.98, p.ground, { jitter: 0.1 });
			if (i % 2 === 0) giant(b, { x, z, r: w * 0.05, kind: p.giant[0], seed: i + v.seed }, p, y + 1);
			if (i % 7 === 3) giant(b, { x: x + w * 0.2, z, r: w * 0.07, kind: 'tower', seed: i }, p, y + 1);
		}
		// the town's own rock underside
	} else {
		apron(-0.12, p.ground);
		for (let s = 0; s < v.ring.length; s++) {
			const angle = (s / v.ring.length) * Math.PI * 2;
			const relief = v.ring[s];
			if (relief < 0) {
				for (let i = 0; i < 5; i++) {
					const d = half + 60 + i * 90;
					b.add('box', cx + Math.cos(angle) * d, -0.04 + i * 0.002, cz + Math.sin(angle) * d, 100, 0.05, d * 0.34 + 20, 0x2c6496, { ry: -angle });
				}
				continue;
			}
			// two ranges: rolling foothills in front, peaks behind
			for (let i = 0; i < 3; i++) {
				const near = i === 0;
				const a = angle + rng.range(-0.16, 0.16);
				const d = near ? rng.range(half + 95, half + 170) : rng.range(360, 520);
				const h = near ? 6 + relief * rng.range(18, 42) : 14 + relief * relief * rng.range(70, 170);
				const w = h * rng.range(2, 3.4) + (near ? 40 : 90);
				const snowy = !near && h > 60 && v.look !== 'desert' && v.look !== 'ash';
				const x = cx + Math.cos(a) * d;
				const z = cz + Math.sin(a) * d;
				if (v.look === 'desert' && near) b.add('cyl', x, h * 0.35, z, w * 0.5, h * 0.7, w * 0.4, p.rock, { jitter: 0.2 });
				else b.add('peak', x, h / 2 - 1, z, w, h, w, near && relief < 0.45 ? p.foliage : p.rock, { jitter: near ? 0.16 : 0.26, ry: a, cap: snowy ? [p.accent, 0.18] : undefined });
				if (v.look === 'ash' && !near && relief > 0.5) b.add('blob', x, h - 2, z, w * 0.1, 4, w * 0.1, p.accent, { glow: true });
			}
		}
		// scattered growth and rock in the middle distance, painted where there is a painting for it
		const far = (g: Giant) => {
			const cell = DISTANT_READY && typeof document !== 'undefined' ? distantCell(g.kind, v.look) : null;
			if (!cell) return giant(b, g, p, -0.1);
			const list = farCards.get(cell[0]) ?? [];
			list.push(g.x, -0.1, g.z, g.r * cell[1] * (0.85 + (g.seed % 30) / 100));
			farCards.set(cell[0], list);
		};
		for (let i = 0; i < 90; i++) {
			const [x, z] = around(half * 0.7, half + 190, 7);
			far({ x, z, r: rng.range(0.35, 0.85), kind: rng.pick(p.giant.filter((k) => k !== 'tower')), seed: hash(v.seed, i) });
		}
		for (let i = 0; i < 9; i++) {
			const [x, z] = around(half + 40, half + 230, 30);
			far({ x, z, r: rng.range(2, 4.5), kind: rng.pick(p.giant), seed: hash(v.seed, 'big', i) });
		}
	}
	if (v.layer !== 'sky') for (const l of v.landmarks) landmark(b, l, p);
	for (const g of v.giants) giant(b, g, p, 0);
	const mesh = new THREE.Mesh(b.geometry(), material);
	mesh.frustumCulled = false;
	for (const m of farMeshes(farCards, material)) mesh.add(m);
	b.dispose();
	return mesh;
}
