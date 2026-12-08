// Sky dome drawn behind everything: gradient, sun, two moons with phases, stars, a galaxy band and drifting clouds.
import * as THREE from 'three';

export function makeSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
	const material = new THREE.ShaderMaterial({
		side: THREE.BackSide,
		depthWrite: false,
		depthTest: false,
		uniforms: {
			uHorizon: { value: new THREE.Color() },
			uZenith: { value: new THREE.Color() },
			uCloud: { value: new THREE.Color() },
			uSun: { value: new THREE.Vector3(0, 1, 0) },
			uMoonA: { value: new THREE.Vector3(0, -1, 0) },
			uMoonB: { value: new THREE.Vector3(0, -1, 0) },
			uPhaseA: { value: 0.5 },
			uPhaseB: { value: 0.2 },
			uDay: { value: 1 },
			uDusk: { value: 0 },
			uCover: { value: 0.35 },
			uTime: { value: 0 },
			uSpin: { value: 0 },
			// painted skies: two day skies crossfaded by weather, one for dusk, one for night
			uPaint: { value: 0 },
			uDayA: { value: null as THREE.Texture | null },
			uDayB: { value: null as THREE.Texture | null },
			uDayMix: { value: 0 },
			uDuskSky: { value: null as THREE.Texture | null },
			uNightSky: { value: null as THREE.Texture | null },
			// thick weather hides the sky behind its own haze
			uVeilCol: { value: new THREE.Color() },
			uVeil: { value: 0 },
			// volumetric clouds: 0 off, 1 light, 2 full; lit by the sun by day and the big moon by night
			uVol: { value: 0 },
			uPos: { value: new THREE.Vector3() },
			uLight: { value: new THREE.Vector3(0, 1, 0) },
			uLightCol: { value: new THREE.Color() },
			uAmb: { value: new THREE.Color() },
		},
		vertexShader: `
			varying vec3 vDir;
			void main() {
				vDir = position;
				gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
			}`,
		fragmentShader: `
			uniform vec3 uHorizon, uZenith, uCloud, uSun, uMoonA, uMoonB, uVeilCol, uPos, uLight, uLightCol, uAmb;
			uniform float uPhaseA, uPhaseB, uDay, uDusk, uCover, uTime, uSpin, uPaint, uDayMix, uVeil, uVol;
			uniform sampler2D uDayA, uDayB, uDuskSky, uNightSky;
			varying vec3 vDir;
			// a painting spans half the circle and is mirrored for the other half, so it always joins; it drifts slowly
			vec3 painted(vec3 d) {
				float az = atan(d.z, d.x) / 6.28318 + 0.5 + uTime * 0.0006;
				vec2 uv = vec2(1.0 - abs(fract(az * 2.0) * 2.0 - 1.0), clamp(pow(max(d.y, 0.0), 0.7), 0.004, 0.996));
				vec3 day = mix(texture2D(uDayA, uv).rgb, texture2D(uDayB, uv).rgb, uDayMix);
				vec3 c = mix(texture2D(uNightSky, uv).rgb, day, uDay);
				return mix(c, texture2D(uDuskSky, uv).rgb, uDusk * 0.85);
			}
			float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
			float noise(vec3 p) {
				vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
				return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
					mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
			}
			float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
			// Volumetric clouds: a slab 1.4–3 km up, marched along the view ray, each step lit by a short march toward
			// the sun or moon. Units are kilometres; the slab slides past as the player walks.
			const float CB = 1.4, CT = 3.0;
			float shape(vec3 p) {
				vec3 q = p * 0.55 + vec3(uTime * 0.004, 0.0, uTime * 0.0015);
				return noise(q) * 0.55 + noise(q * 2.1) * 0.3 + noise(q * 4.3) * 0.15;
			}
			float density(vec3 p, bool fine) {
				float hgt = clamp((p.y - CB) / (CT - CB), 0.0, 1.0);
				float cov = 0.12 + uCover * 0.62;
				// flat-ish bellies, rounded tops that thin as they climb
				float g = smoothstep(0.0, 0.12, hgt) * smoothstep(1.0, 0.35, hgt);
				float d = (shape(p) * g - (1.0 - cov)) / cov;
				if (fine && d > 0.0) d -= noise(p * 3.7 + vec3(uTime * 0.01, 0.0, 0.0)) * 0.22 * (1.0 - hgt * 0.4);
				return max(d, 0.0) * 2.4;
			}
			float hg(float c, float g) { float g2 = g * g; return (1.0 - g2) / (12.566 * pow(1.0 + g2 - 2.0 * g * c, 1.5)); }
			// rgb premultiplied light, a coverage
			vec4 clouds(vec3 d) {
				if (uVol < 0.5 || d.y < 0.015) return vec4(0.0);
				int steps = uVol > 1.5 ? 18 : 10;
				float t0 = CB / d.y;
				float t1 = min(CT / d.y, t0 + 9.0);
				float dt = (t1 - t0) / float(steps);
				float jit = hash3(vec3(floor(gl_FragCoord.xy), 1.0));
				vec3 o = vec3(uPos.x, 0.0, uPos.z) * 0.001;
				float c = dot(d, uLight);
				float phase = mix(hg(c, 0.55), hg(c, -0.2), 0.35) * 6.0;
				float trans = 1.0;
				vec3 light = vec3(0.0);
				for (int i = 0; i < 18; i++) {
					if (i >= steps) break;
					vec3 p = o + d * (t0 + dt * (float(i) + jit));
					float den = density(p, true);
					if (den > 0.01) {
						float sh = 0.0;
						for (int j = 1; j <= 3; j++) sh += density(p + uLight * (0.22 * float(j)), false);
						float beer = exp(-sh * 0.45);
						float powder = 1.0 - exp(-den * 2.0);
						float hgt = (p.y - CB) / (CT - CB);
						vec3 lum = uAmb * (0.55 + 0.45 * hgt) + uLightCol * beer * mix(1.0, powder, 0.5) * phase;
						float a = 1.0 - exp(-den * dt * 2.2);
						light += trans * a * lum;
						trans *= 1.0 - a;
						if (trans < 0.03) break;
					}
				}
				// far clouds sink into the haze at the horizon
				float fade = exp(-t0 * 0.05) * smoothstep(0.015, 0.08, d.y);
				return vec4(mix(uHorizon * (1.0 - trans), light, fade), (1.0 - trans) * mix(0.6, 1.0, fade));
			}
			// lit disc: rgb colour, a coverage
			vec4 moon(vec3 d, vec3 m, float size, float phase, vec3 tone) {
				float c = dot(d, m);
				if (c < 0.9) return vec4(0.0);
				vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), m));
				vec3 up = cross(m, right);
				vec2 q = vec2(dot(d, right), dot(d, up)) / size;
				float r = length(q);
				if (r > 1.0) return vec4(tone, 0.0);
				float z = sqrt(1.0 - r * r);
				float a = phase * 6.28318;
				float lit = smoothstep(-0.05, 0.15, q.x * sin(a) - z * cos(a));
				float craters = 0.75 + 0.25 * noise(vec3(q * 4.0, size * 40.0));
				return vec4(tone * craters * (0.12 + 0.88 * lit), smoothstep(1.0, 0.94, r));
			}
			void main() {
				vec3 d = normalize(vDir);
				float h = max(d.y, 0.0);
				vec3 col = mix(uHorizon, uZenith, pow(h, 0.55));
				bool paint = uPaint > 0.5;
				// the painting meets the haze at the horizon, so the far land fades into it
				if (paint) col = mix(painted(d), uHorizon, (1.0 - smoothstep(0.0, 0.2, d.y)) * 0.65);
				float night = paint ? 0.0 : 1.0 - uDay;
				float sd = max(dot(d, uSun), 0.0);
				// sunrise and sunset glow hugging the horizon
				col = mix(col, vec3(1.0, 0.38, 0.12), uDusk * pow(1.0 - h, 3.0) * (0.35 + 0.65 * pow(sd, 3.0)) * (paint ? 0.3 : 1.0));
				if (night > 0.01 && d.y > -0.05) {
					float c = cos(uSpin), s = sin(uSpin);
					vec3 sdir = vec3(c * d.x - s * d.z, d.y, s * d.x + c * d.z);
					vec3 cell = floor(sdir * 190.0);
					float star = step(0.9965, hash3(cell)) * (0.5 + 0.5 * sin(uTime * 2.0 + hash3(cell + 7.0) * 40.0) * 0.5 + 0.25);
					// galaxy: a tilted band of dust, cloud light and crowded stars
					float band = dot(sdir, normalize(vec3(0.55, 0.45, -0.7)));
					float glow = exp(-band * band * 22.0);
					float dust = fbm(sdir * 7.0);
					vec3 galaxy = mix(vec3(0.22, 0.2, 0.55), vec3(0.65, 0.35, 0.6), fbm(sdir * 3.0)) * glow * smoothstep(0.25, 0.8, dust);
					galaxy += vec3(0.9, 0.8, 0.7) * exp(-band * band * 90.0) * pow(fbm(sdir * 12.0), 3.0) * 1.6;
					galaxy += vec3(1.0) * step(0.985, hash3(floor(sdir * 330.0))) * glow * 0.6;
					col += (galaxy * 1.35 + vec3(star)) * night * smoothstep(-0.02, 0.2, d.y);
				}
				// the sun: a glow, then a disc that only adds light, so haze and cloud dim it evenly
				float sunUp = smoothstep(-0.12, 0.05, uSun.y) * (1.0 - uVeil * 0.6);
				col += vec3(1.0, 0.82, 0.5) * (pow(sd, 700.0) * 1.2 + pow(sd, 24.0) * 0.35) * sunUp;
				col += vec3(1.0, 0.96, 0.82) * 1.6 * smoothstep(0.99935, 0.99955, sd) * smoothstep(-0.05, 0.02, d.y) * sunUp;
				vec4 a = moon(d, uMoonA, 0.055, uPhaseA, vec3(0.9, 0.9, 0.84));
				vec4 b = moon(d, uMoonB, 0.027, uPhaseB, vec3(0.95, 0.5, 0.38));
				float seen = smoothstep(-0.04, 0.04, d.y) * (0.35 + 0.65 * (1.0 - uDay));
				col = mix(col, a.rgb, a.a * seen);
				col = mix(col, b.rgb, b.a * seen);
				vec4 vc = clouds(d);
				col = col * (1.0 - vc.a * (paint ? 0.85 : 1.0)) + vc.rgb * (paint ? 0.85 : 1.0);
				if (d.y > 0.0 && !paint && uVol < 0.5) {
					vec2 p = d.xz / (d.y + 0.16);
					float n = fbm(vec3(p * 1.5 + vec2(uTime * 0.012, uTime * 0.004), uTime * 0.006));
					float cover = smoothstep(0.78 - uCover * 0.55, 0.95 - uCover * 0.4, n) * smoothstep(0.0, 0.14, d.y);
					float shade = fbm(vec3(p * 3.1 + vec2(uTime * 0.02, 0.0), 3.0));
					vec3 cloud = uCloud * (0.72 + 0.5 * shade) + vec3(1.0, 0.55, 0.25) * (uDusk * 0.5 + pow(sd, 8.0) * 0.25 * uDay);
					col = mix(col, cloud, cover * 0.92);
				}
				col = mix(col, uVeilCol, uVeil * (1.0 - 0.3 * smoothstep(0.15, 1.0, d.y)));
				gl_FragColor = vec4(col, 1.0);
				#include <colorspace_fragment>
			}`,
	});
	const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), material);
	mesh.renderOrder = -10;
	mesh.frustumCulled = false;
	return mesh;
}

/** the painted skies in /assets, `sky_01.webp` onward */
export const SKIES = ['day-clear', 'day-clouds', 'overcast', 'dusk', 'night', 'aurora', 'ash', 'nebula'] as const;
export type SkyName = (typeof SKIES)[number];
/** the sky paintings are installed */
export const SKY_READY = true;

const skyTex = new Map<SkyName, THREE.Texture>();
const loader = new THREE.TextureLoader();
function skyPicture(want: SkyName): THREE.Texture {
	const name = want;
	let t = skyTex.get(name);
	if (!t) {
		t = loader.load(`/assets/sky_${String(SKIES.indexOf(name) + 1).padStart(2, '0')}.webp`);
		t.colorSpace = THREE.SRGBColorSpace;
		t.magFilter = THREE.NearestFilter;
		t.wrapS = THREE.ClampToEdgeWrapping;
		skyTex.set(name, t);
	}
	return t;
}

export interface SkyPlace {
	/** under rock or water, or under a strange sky (blood moon, eclipse): no painting */
	plain: boolean;
	ash: boolean;
	frost: boolean;
	/** an alien or crystal world: a nebula by night */
	strange: boolean;
	cover: number;
}

/** which paintings the sky shows here, the day ones crossfaded by cloud cover */
export function skyPaintings(p: SkyPlace): { dayA: SkyName; dayB: SkyName; mix: number; dusk: SkyName; night: SkyName } | null {
	if (p.plain) return null;
	if (p.ash) return { dayA: 'ash', dayB: 'ash', mix: 0, dusk: 'ash', night: 'night' };
	const c = Math.max(0, Math.min(1, p.cover));
	const [dayA, dayB, mix]: [SkyName, SkyName, number] = c < 0.45 ? ['day-clear', 'day-clouds', c / 0.45] : ['day-clouds', 'overcast', Math.min(1, (c - 0.45) / 0.4)];
	return { dayA, dayB, mix, dusk: c > 0.8 ? 'overcast' : 'dusk', night: p.strange ? 'nebula' : p.frost ? 'aurora' : 'night' };
}

/** sets the sky's paintings for the place, or turns them off */
export function paintSky(sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>, place: SkyPlace) {
	const u = sky.material.uniforms;
	const set = SKY_READY ? skyPaintings(place) : null;
	u.uPaint.value = set ? 1 : 0;
	if (!set) return;
	u.uDayA.value = skyPicture(set.dayA);
	u.uDayB.value = skyPicture(set.dayB);
	u.uDayMix.value = set.mix;
	u.uDuskSky.value = skyPicture(set.dusk);
	u.uNightSky.value = skyPicture(set.night);
}

/** unit vector of a body that rises in the east at `rise` o'clock and sets 12 hours later */
export function skyPath(hour: number, rise: number, tilt: number, out: THREE.Vector3): THREE.Vector3 {
	const a = ((hour - rise) / 12) * Math.PI;
	return out.set(Math.cos(a), Math.sin(a), tilt).normalize();
}
