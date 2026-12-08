// Weather in the 3D view: a box of rain streaks or falling specks that travels with the camera, and lightning bolts
// out past the haze. Specks move on the GPU; the CPU only slides one offset along by the wind.
import * as THREE from 'three';
import type { WeatherLook } from './weather';

const BOX = new THREE.Vector3(36, 22, 36);
const STREAKS = 2400;
const SPECKS = 3000;

const HEAD = `
	uniform vec3 uCam, uOff, uBox, uVel, uColor;
	uniform float uTime, uSway, uCount, uLen, uFade, uView, uSize, uLit;
	attribute vec4 aSeed;
	varying float vA;
	vec3 place() {
		vec3 p = aSeed.xyz * uBox + uOff;
		p += vec3(sin(uTime * 0.9 + aSeed.y * 31.0), 0.0, cos(uTime * 0.7 + aSeed.z * 17.0)) * uSway;
		return mod(p - uCam + uBox * 0.5, uBox) - uBox * 0.5;
	}
	float fade(vec3 rel) {
		float d = length(rel);
		return (1.0 - smoothstep(uFade * 0.55, uFade, d)) * (1.0 - smoothstep(uBox.x * 0.36, uBox.x * 0.5, length(rel.xz)));
	}`;

function material(lines: boolean): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		transparent: true,
		depthWrite: false,
		fog: false,
		uniforms: {
			uCam: { value: new THREE.Vector3() },
			uOff: { value: new THREE.Vector3() },
			uBox: { value: BOX.clone() },
			uVel: { value: new THREE.Vector3(0, -18, 0) },
			uColor: { value: new THREE.Color() },
			uTime: { value: 0 },
			uSway: { value: 0 },
			uCount: { value: 0 },
			uLen: { value: 0.04 },
			uFade: { value: 18 },
			uView: { value: 600 },
			uSize: { value: 0.05 },
			uLit: { value: 1 },
		},
		vertexShader: lines
			? `${HEAD}
				attribute float aEnd;
				void main() {
					if (aSeed.w > uCount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
					vec3 rel = place() - uVel * uLen * aEnd;
					vA = fade(rel) * (1.0 - aEnd * 0.7);
					gl_Position = projectionMatrix * viewMatrix * vec4(uCam + rel, 1.0);
				}`
			: `${HEAD}
				void main() {
					if (aSeed.w > uCount) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
					vec3 rel = place();
					vA = fade(rel);
					vec4 mv = viewMatrix * vec4(uCam + rel, 1.0);
					gl_Position = projectionMatrix * mv;
					// true size in metres, never under one pixel: square specks keep the coarse grain
					gl_PointSize = max(1.0, uSize * projectionMatrix[1][1] * uView * 0.5 / max(0.3, -mv.z));
				}`,
		fragmentShader: `
			uniform vec3 uColor;
			uniform float uLit, uTime;
			varying float vA;
			void main() {
				if (vA < 0.02) discard;
				gl_FragColor = vec4(uColor * uLit, vA);
				#include <colorspace_fragment>
			}`,
	});
}

function seeds(n: number, per: number): Float32Array {
	const a = new Float32Array(n * per * 4);
	for (let i = 0; i < n; i++) {
		const s = [Math.random(), Math.random(), Math.random(), Math.random()];
		for (let k = 0; k < per; k++) a.set(s, (i * per + k) * 4);
	}
	return a;
}

export interface Strike {
	/** metres from the player, for the thunder's delay */
	dist: number;
}

export class WeatherFx {
	readonly group = new THREE.Group();
	/** 0–1 brightness of the latest lightning flash */
	flash = 0;
	private streaks: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>;
	private specks: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
	private bolt: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
	private boltLife = 0;
	private shown: WeatherLook | null = null;
	private level = 0;
	private off = new THREE.Vector3();
	private strikes: Strike[] = [];

	constructor() {
		const lg = new THREE.BufferGeometry();
		lg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(STREAKS * 2 * 3), 3));
		lg.setAttribute('aSeed', new THREE.BufferAttribute(seeds(STREAKS, 2), 4));
		const ends = new Float32Array(STREAKS * 2);
		for (let i = 0; i < STREAKS; i++) ends[i * 2 + 1] = 1;
		lg.setAttribute('aEnd', new THREE.BufferAttribute(ends, 1));
		this.streaks = new THREE.LineSegments(lg, material(true));
		const pg = new THREE.BufferGeometry();
		pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPECKS * 3), 3));
		pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds(SPECKS, 1), 4));
		this.specks = new THREE.Points(pg, material(false));
		for (const o of [this.streaks, this.specks]) {
			o.frustumCulled = false;
			o.renderOrder = 5;
			o.visible = false;
			this.group.add(o);
		}
		this.bolt = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xf0f4ff, fog: false, transparent: true }));
		this.bolt.frustumCulled = false;
		this.bolt.visible = false;
		this.group.add(this.bolt);
	}

	/** lightning strikes since last asked, for thunder */
	takeStrikes(): Strike[] {
		const s = this.strikes;
		this.strikes = [];
		return s;
	}

	update(want: WeatherLook | null, cam: THREE.Vector3, t: number, dt: number, daylight: number, viewH: number, fogFar: number) {
		// a change of weather thins the old fall away before the new one starts
		if (want !== this.shown) {
			this.level = Math.max(0, this.level - dt * 0.8);
			if (this.level <= 0) this.shown = want;
		} else if (want) this.level = Math.min(1, this.level + dt * 0.35);
		const look = this.shown;
		const lines = look?.fall === 'streak';
		this.streaks.visible = !!look && lines && this.level > 0;
		this.specks.visible = !!look && !lines && look.fall !== 'none' && this.level > 0;
		if (look && (this.streaks.visible || this.specks.visible)) {
			const m = (lines ? this.streaks : this.specks).material;
			const u = m.uniforms;
			const [vx, vy, vz] = look.vel;
			this.off.x = (this.off.x + vx * dt) % BOX.x;
			this.off.y = (this.off.y + vy * dt) % BOX.y;
			this.off.z = (this.off.z + vz * dt) % BOX.z;
			(u.uCam.value as THREE.Vector3).copy(cam);
			(u.uOff.value as THREE.Vector3).copy(this.off);
			(u.uVel.value as THREE.Vector3).set(vx, vy, vz);
			(u.uColor.value as THREE.Color).set(look.color);
			u.uTime.value = t % 6283;
			u.uSway.value = look.sway;
			u.uCount.value = look.count * this.level;
			u.uLen.value = look.len;
			u.uSize.value = look.size;
			u.uView.value = viewH;
			u.uFade.value = Math.min(18, Math.max(6, fogFar * 0.8));
			u.uLit.value = look.glow ? 1.3 : 0.3 + 0.7 * daylight + this.flash * 0.6;
			m.blending = look.glow ? THREE.AdditiveBlending : THREE.NormalBlending;
		}
		this.lightning(want, cam, dt);
	}

	private lightning(look: WeatherLook | null, cam: THREE.Vector3, dt: number) {
		this.flash = Math.max(0, this.flash - dt * 3.2);
		if (this.boltLife > 0) {
			this.boltLife -= dt;
			// a bolt flickers two or three times before it goes
			this.bolt.material.opacity = this.boltLife > 0 && Math.sin(this.boltLife * 60) > -0.4 ? 1 : 0;
			this.bolt.visible = this.boltLife > 0;
		}
		if (!look || look.flash <= 0 || Math.random() > (look.flash / 60) * dt) return;
		const a = Math.random() * Math.PI * 2;
		const dist = 45 + Math.random() * 110;
		const x = cam.x + Math.cos(a) * dist;
		const z = cam.z + Math.sin(a) * dist;
		const pts: number[] = [];
		const fork = (x0: number, y0: number, z0: number, steps: number, spread: number) => {
			let px = x0;
			let py = y0;
			let pz = z0;
			for (let i = 0; i < steps && py > cam.y - 4; i++) {
				const nx = px + (Math.random() - 0.5) * spread;
				const ny = py - 3 - Math.random() * 4;
				const nz = pz + (Math.random() - 0.5) * spread;
				pts.push(px, py, pz, nx, ny, nz);
				if (Math.random() < 0.12 && steps > 4) fork(nx, ny, nz, Math.floor(steps / 3), spread * 1.2);
				px = nx;
				py = ny;
				pz = nz;
			}
		};
		fork(x, cam.y + 55, z, 18, 6);
		this.bolt.geometry.dispose();
		this.bolt.geometry = new THREE.BufferGeometry();
		this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
		this.bolt.visible = true;
		this.boltLife = 0.28;
		this.flash = dist < 90 ? 1 : 0.6;
		this.strikes.push({ dist });
	}
}
