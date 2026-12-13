// Sky dome drawn behind everything: gradient, sun, two moons with phases, stars, a galaxy band and drifting clouds.
import * as THREE from 'three';
import { FX, type Sky } from './skies';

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
			// which of the living things overhead are out tonight, their colours, and the wind
			uFx: { value: new Array(FX.length).fill(0) },
			uA: { value: new THREE.Color(0x40ffb0) },
			uB: { value: new THREE.Color(0x6080ff) },
			uWind: { value: 8 },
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
			uniform vec3 uA, uB;
			uniform float uWind;
			uniform float uFx[18];
			varying vec3 vDir;
			float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
			float noise(vec3 p) {
				vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
				return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
					mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z);
			}
			float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
			// a painting spans half the circle and is mirrored for the other half, so it always joins; it drifts slowly
			vec3 painted(vec3 d) {
				float warp = noise(d * 4.0 + vec3(uTime * 0.05, 0.0, uTime * 0.03)) - 0.5;
				float az = atan(d.z, d.x) / 6.28318 + 0.5 + uTime * 0.004 + warp * 0.03;
				vec2 uv = vec2(1.0 - abs(fract(az * 2.0) * 2.0 - 1.0), clamp(pow(max(d.y, 0.0), 0.7) + warp * 0.035, 0.004, 0.996));
				vec3 day = mix(texture2D(uDayA, uv).rgb, texture2D(uDayB, uv).rgb, uDayMix);
				vec3 c = mix(texture2D(uNightSky, uv).rgb, day, uDay);
				return mix(c, texture2D(uDuskSky, uv).rgb, uDusk * 0.85);
			}
			// Volumetric clouds: a slab 1.4–3 km up, marched along the view ray, each step lit by a short march toward
			// the sun or moon. Units are kilometres; the slab slides past as the player walks.
			const float CB = 1.4, CT = 3.0;
			float shape(vec3 p) {
				vec3 q = p * 0.55 + vec3(uTime * 0.004, uTime * 0.0004, uTime * 0.0015) * uWind;
				return noise(q) * 0.55 + noise(q * 2.1) * 0.3 + noise(q * 4.3) * 0.15;
			}
			float density(vec3 p, bool fine) {
				float hgt = clamp((p.y - CB) / (CT - CB), 0.0, 1.0);
				float cov = 0.12 + uCover * 0.62;
				// flat-ish bellies, rounded tops that thin as they climb
				float g = smoothstep(0.0, 0.12, hgt) * smoothstep(1.0, 0.35, hgt);
				float d = (shape(p) * g - (1.0 - cov)) / cov;
				if (fine && d > 0.0) d -= noise(p * 3.7 + vec3(uTime * 0.01 * uWind, uTime * 0.02, 0.0)) * 0.22 * (1.0 - hgt * 0.4);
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
			// ---------- things that live overhead ----------
			// the sky around one bearing, as a flat patch: x across, y up, in units of size
			vec2 patchAt(vec3 d, vec3 m, float size) {
				if (dot(d, m) < 0.5) return vec2(99.0);
				vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), m));
				vec3 up = cross(m, right);
				return vec2(dot(d, right), dot(d, up)) / size;
			}
			vec3 bearing(float az, float el) { return vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); }
			float h1(float n) { return fract(sin(n * 127.1) * 43758.5453); }

			vec3 living(vec3 col, vec3 d, float night, float day) {
				float t = uTime;
				float up = smoothstep(0.0, 0.12, d.y);
				float dark = max(night, uDusk * 0.6);
				// aurora: hanging curtains that ripple and breathe
				if (uFx[0] > 0.0) {
					for (int i = 0; i < 3; i++) {
						float f = float(i);
						float y0 = 0.22 + 0.13 * f + 0.14 * (noise(vec3(d.xz * 2.5, t * 0.09 + f * 5.0)) - 0.5);
						float band = smoothstep(y0 - 0.025, y0, d.y) * exp(-max(d.y - y0, 0.0) * 7.0);
						float rays = 0.45 + 0.55 * noise(vec3(d.xz * 34.0, t * 0.7 + f));
						float folds = smoothstep(0.3, 0.75, noise(vec3(d.xz * 5.0 + t * 0.05, t * 0.12 + f * 9.0)));
						col += mix(uA, uB, f * 0.5) * band * rays * folds * (0.25 + 0.9 * dark);
					}
				}
				// nebula: slow boiling colour
				if (uFx[1] > 0.0) {
					float w = fbm(d * 3.0 + vec3(t * 0.015, -t * 0.01, 0.0));
					float n = fbm(d * 2.2 + w * 1.6 + vec3(0.0, t * 0.012, t * 0.008));
					col += mix(uA, uB, smoothstep(0.35, 0.65, w)) * pow(smoothstep(0.42, 0.78, n), 2.0) * (0.12 + 0.85 * dark) * up;
				}
				// falling stars
				if (uFx[2] > 0.0) {
					for (int i = 0; i < 9; i++) {
						float f = float(i);
						float clock = t * (0.22 + 0.05 * h1(f)) + h1(f + 3.0) * 10.0;
						float n = floor(clock), life = fract(clock) * 1.8;
						if (life > 1.0) continue;
						vec3 from = bearing(h1(n * 7.0 + f) * 6.28, 0.25 + h1(n * 3.0 + f) * 0.8);
						vec2 q = patchAt(d, from, 0.3);
						vec2 dir = normalize(vec2(h1(n + f) - 0.5, -0.6));
						float along = dot(q, dir) - life * 1.4;
						float off = abs(dot(q, vec2(-dir.y, dir.x)));
						float streak = smoothstep(0.012, 0.0, off) * smoothstep(-0.55, 0.0, along) * step(along, 0.0);
						col += mix(vec3(1.0), uB, 0.35) * streak * (1.0 - life) * (0.4 + 1.4 * dark) * up;
					}
				}
				// a banded world with a ring, turning
				if (uFx[3] > 0.0) {
					vec3 m = normalize(bearing(2.2 + t * 0.002, 0.42));
					vec2 q = patchAt(d, m, 0.17);
					if (q.x < 50.0) {
						float r = length(q);
						vec2 e = vec2(q.x + q.y * 0.35, (q.y - q.x * 0.35) * 3.6);
						float er = length(e);
						float ring = smoothstep(1.3, 1.36, er) * smoothstep(2.3, 2.2, er) * (0.55 + 0.45 * sin(er * 34.0 - t * 0.2)) * (0.7 + 0.3 * noise(vec3(atan(e.y, e.x) * 9.0 - t * 0.6, er * 8.0, 0.0)));
						if (r < 1.0) {
							float z = sqrt(1.0 - r * r);
							float lon = atan(q.x, z) + t * 0.06;
							float bands = noise(vec3(cos(lon) * 1.5, q.y * 9.0 + noise(vec3(lon * 3.0, q.y * 6.0, t * 0.05)), sin(lon) * 1.5));
							float lit = 0.25 + 0.75 * smoothstep(-0.3, 0.7, dot(vec3(q, z), normalize(vec3(-0.6, 0.35, 0.7))));
							col = mix(col, mix(uA, uB, bands) * lit, smoothstep(1.0, 0.97, r) * (0.6 + 0.35 * dark) * up);
						}
						if (r >= 1.0 || e.y < 0.0) col = mix(col, mix(uB, vec3(1.0), 0.45), ring * 0.75 * up);
					}
				}
				// flocks wheeling
				if (uFx[4] > 0.0) {
					for (int i = 0; i < 21; i++) {
						float f = float(i);
						float flock = floor(f / 7.0), n = mod(f, 7.0);
						float az = t * (0.035 + 0.01 * flock) * (flock == 1.0 ? -1.0 : 1.0) + flock * 2.3 + abs(n - 3.0) * 0.028;
						float el = 0.16 + 0.09 * flock + abs(n - 3.0) * 0.008 * (n < 3.0 ? 1.0 : -1.0) + 0.02 * sin(t * 0.5 + flock);
						vec2 q = patchAt(d, bearing(az, el), 0.016);
						if (abs(q.x) < 1.0 && abs(q.y) < 1.0) {
							float flap = sin(t * 9.0 + f * 1.7) * 0.6;
							float wing = abs(q.y - abs(q.x) * flap + 0.1 * q.x * q.x);
							col = mix(col, vec3(0.03, 0.03, 0.06), smoothstep(0.22, 0.08, wing) * smoothstep(1.0, 0.8, abs(q.x)) * 0.9);
						}
					}
				}
				// sky whales, far off and slow
				if (uFx[5] > 0.0) {
					for (int i = 0; i < 3; i++) {
						float f = float(i);
						float way = i == 1 ? -1.0 : 1.0;
						float az = way * t * (0.012 + 0.004 * f) + f * 2.1;
						vec2 q = patchAt(d, bearing(az, 0.26 + 0.14 * f + 0.03 * sin(t * 0.25 + f)), 0.13 - 0.028 * f);
						if (abs(q.x) > 2.0 || abs(q.y) > 1.0) continue;
						q.x *= way;
						q.y -= sin(q.x * 2.2 - t * 1.4) * 0.09 * smoothstep(0.3, -1.2, q.x);
						float body = length(vec2(q.x * 0.9, q.y * 2.6 * (1.0 + max(-q.x, 0.0) * 1.6)));
						float tail = max(abs(q.x + 1.25) - 0.22, abs(q.y) - (-q.x - 1.02) * 0.9);
						float fin = max(abs(q.x - 0.15 + q.y * 0.8) - 0.12, abs(q.y + 0.38 + 0.1 * sin(t * 1.4)) - 0.22);
						float a = max(max(smoothstep(1.02, 0.94, body), smoothstep(0.03, 0.0, tail)), smoothstep(0.03, 0.0, fin));
						vec3 hide = mix(uHorizon * 0.45, uB * 0.35, 0.4) * (0.8 + 0.4 * noise(vec3(q * 6.0, f)));
						hide += uA * dark * step(0.93, noise(vec3(q * 9.0, t * 0.4))) * 1.5;
						col = mix(col, hide, a * 0.85 * up);
					}
				}
				// a great eye of turning cloud
				if (uFx[6] > 0.0) {
					vec2 q = patchAt(d, normalize(vec3(-0.35, 0.82, -0.45)), 0.75);
					if (q.x < 50.0) {
						float r = length(q);
						float a = atan(q.y, q.x) + r * 5.0 - t * 0.35;
						float n = fbm(vec3(cos(a) * 2.2, sin(a) * 2.2, r * 5.0 - t * 0.2));
						float arm = smoothstep(0.35, 0.75, n) * smoothstep(1.0, 0.2, r) * smoothstep(0.03, 0.16, r);
						col = mix(col, mix(uHorizon * 0.5, uA, n * 0.7), arm * 0.9 * up);
						col += uB * exp(-r * r * 90.0) * (0.7 + 0.3 * sin(t * 1.7));
					}
				}
				// a black hole drinking light
				if (uFx[7] > 0.0) {
					vec2 q = patchAt(d, normalize(bearing(-1.1, 0.55)), 0.16);
					if (q.x < 50.0) {
						float r = length(q);
						vec2 e = vec2(q.x, q.y * 3.0 + q.x * 0.5);
						float er = length(e);
						float swirl = noise(vec3(cos(atan(e.y, e.x) - t * 0.9 + er * 4.0) * 3.0, sin(atan(e.y, e.x) - t * 0.9 + er * 4.0) * 3.0, er * 6.0));
						vec3 disc = mix(uA, vec3(1.0, 0.95, 0.8), exp(-(er - 0.9) * 3.0)) * smoothstep(0.75, 0.95, er) * smoothstep(2.2, 1.0, er) * (0.4 + swirl);
						col = mix(col, vec3(0.0), smoothstep(0.66, 0.6, r) * up);
						col += uB * exp(-pow((r - 0.68) * 16.0, 2.0)) * (0.8 + 0.2 * swirl) * up;
						if (r > 0.62 || e.y < 0.0) col += disc * 0.9 * up;
					}
				}
				// a comet with a streaming tail
				if (uFx[8] > 0.0) {
					vec2 q = patchAt(d, bearing(0.6 + t * 0.006, 0.5), 0.5);
					if (q.x < 50.0) {
						float along = dot(q, normalize(vec2(-1.0, 0.45)));
						float off = dot(q, normalize(vec2(0.45, 1.0)));
						float spread = 0.02 + max(along, 0.0) * 0.14;
						float tail = step(0.0, along) * exp(-pow(off / spread, 2.0)) * exp(-along * 2.6) * (0.55 + 0.9 * noise(vec3(along * 14.0 - t * 2.5, off * 40.0, t * 0.3)));
						col += mix(uB, vec3(1.0), exp(-along * 5.0)) * (tail + exp(-dot(q, q) * 3000.0) * 1.5) * (0.45 + 0.8 * dark) * up;
					}
				}
				// rainbow, shimmering, opposite the sun
				if (uFx[9] > 0.0 && day > 0.2) {
					float c = dot(d, normalize(vec3(-uSun.x, -0.28, -uSun.z)));
					float k = (c - 0.70) / 0.075;
					if (k > 0.0 && k < 1.0) {
						vec3 hue = clamp(abs(fract(vec3(0.8 * (1.0 - k)) + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
						col = mix(col, hue, sin(k * 3.14159) * (0.32 + 0.1 * noise(d * 9.0 + vec3(t * 0.3))) * up * day);
					}
				}
				// high wisps tearing past
				if (uFx[10] > 0.0 && d.y > 0.0) {
					vec2 p = d.xz / (d.y + 0.12);
					float n = fbm(vec3(p.x * 0.7 + t * 0.012 * uWind, p.y * 4.5 + noise(vec3(p * 1.3, t * 0.05)) * 1.8, t * 0.02));
					col = mix(col, mix(uCloud, uB, uDusk * 0.5), smoothstep(0.52, 0.82, n) * 0.6 * up);
				}
				// lanterns rising in their hundreds
				if (uFx[11] > 0.0 && d.y > 0.02) {
					float az = atan(d.z, d.x) / 6.28318 + 0.5;
					vec2 g = vec2(az * 110.0 + sin(t * 0.4 + d.y * 9.0) * 0.4, d.y * 34.0 - t * 0.35);
					vec2 cell = floor(g), f = fract(g) - 0.5;
					float pick = hash3(vec3(mod(cell.x, 110.0), cell.y, 3.0));
					if (pick > 0.9) {
						float glow = exp(-dot(f, f) * 13.0) * (0.75 + 0.25 * sin(t * 6.0 + pick * 60.0));
						col += vec3(1.0, 0.6, 0.22) * glow * (0.35 + 1.1 * dark) * smoothstep(0.75, 0.3, d.y);
					}
				}
				// islands adrift
				if (uFx[12] > 0.0) {
					for (int i = 0; i < 8; i++) {
						float f = float(i);
						float az = f * 0.82 + h1(f) + t * 0.004 * (1.0 + h1(f + 5.0));
						vec2 q = patchAt(d, bearing(az, 0.12 + h1(f + 2.0) * 0.4 + 0.012 * sin(t * 0.6 + f * 2.0)), 0.045 + h1(f + 8.0) * 0.06);
						if (abs(q.x) > 1.3 || abs(q.y) > 2.0) continue;
						float rough = (noise(vec3(q * 4.0, f * 3.0)) - 0.5) * 0.4;
						float under = (1.0 - abs(q.x)) * 1.5 + rough;
						float a = step(q.y, 0.12 + rough * 0.4) * step(-under, q.y) * step(abs(q.x), 1.0);
						vec3 rock = mix(vec3(0.12, 0.09, 0.1), uHorizon, 0.45 - h1(f + 8.0) * 0.25);
						rock = mix(rock, mix(vec3(0.2, 0.45, 0.2), uHorizon, 0.35), step(-0.05, q.y));
						col = mix(col, rock, a * up);
						col += uA * exp(-pow(q.x * 7.0, 2.0)) * step(q.y, -under) * exp((q.y + under) * 1.6) * 0.5 * up * step(0.5, h1(f + 11.0));
					}
				}
				// a second, smaller sun
				if (uFx[13] > 0.0 && uDay > 0.05) {
					vec3 m = normalize(uSun + vec3(0.35 * cos(t * 0.02), 0.12 + 0.1 * sin(t * 0.02), 0.35 * sin(t * 0.02)));
					float c = max(dot(d, m), 0.0);
					col += uA * (pow(c, 1800.0) * 2.0 + pow(c, 90.0) * (0.35 + 0.08 * sin(t * 2.3))) * up * uDay;
				}
				// sheet lightning walking the horizon
				if (uFx[14] > 0.0) {
					float beat = floor(t * 2.5);
					if (h1(beat) > 0.82) {
						vec3 m = bearing(h1(beat + 1.0) * 6.28, 0.18);
						float near = pow(max(dot(d, m), 0.0), 14.0);
						float flick = step(0.35, h1(floor(t * 22.0)));
						col += mix(vec3(0.8, 0.85, 1.0), uA, 0.3) * near * flick * (0.3 + 0.9 * fbm(d * 7.0)) * up;
						vec2 q = patchAt(d, m, 0.25);
						if (q.x < 50.0) col += vec3(1.0) * smoothstep(0.02, 0.0, abs(q.x + (noise(vec3(q.y * 9.0, beat, 0.0)) - 0.5) * 0.5)) * step(abs(q.y), 0.8) * flick;
					}
				}
				// a river of light flowing across the whole sky
				if (uFx[15] > 0.0) {
					vec3 axis = normalize(vec3(0.62, 0.5, 0.6));
					float off = dot(d, axis) + (noise(d * 3.0 + vec3(t * 0.04)) - 0.5) * 0.28;
					float along = atan(d.z, d.x);
					float flow = fbm(vec3(cos(along) * 5.0, sin(along) * 5.0, off * 14.0) + vec3(t * 0.18, 0.0, t * 0.11));
					col += mix(uA, uB, flow) * exp(-off * off * 55.0) * pow(flow, 2.0) * (0.35 + 1.5 * dark) * up;
				}
				// ships of the air, blinking as they cross
				if (uFx[16] > 0.0) {
					for (int i = 0; i < 5; i++) {
						float f = float(i);
						float way = mod(f, 2.0) < 0.5 ? 1.0 : -1.0;
						vec2 q = patchAt(d, bearing(way * t * (0.02 + 0.01 * h1(f)) + f * 1.3, 0.14 + h1(f + 4.0) * 0.35), 0.045);
						if (abs(q.x) > 1.6 || abs(q.y) > 1.0) continue;
						float hull = smoothstep(1.0, 0.9, length(vec2(q.x, q.y * 2.8)));
						float car = step(abs(q.x), 0.35) * step(abs(q.y + 0.46), 0.1);
						col = mix(col, vec3(0.07, 0.06, 0.09) + uHorizon * 0.2, max(hull, car) * up);
						col += uA * exp(-dot(q - vec2(-way, 0.0), q - vec2(-way, 0.0)) * 40.0) * step(0.5, fract(t * 1.3 + f)) * 1.5;
					}
				}
				// stars joined into figures that slowly draw themselves
				if (uFx[17] > 0.0 && dark > 0.05) {
					for (int i = 0; i < 4; i++) {
						float f = float(i);
						vec2 q = patchAt(d, bearing(f * 1.57 + 0.3 + uSpin * 0.2, 0.4 + 0.25 * h1(f)), 0.16);
						if (abs(q.x) > 1.2 || abs(q.y) > 1.2) continue;
						vec2 prev = vec2(h1(f * 9.0) - 0.5, h1(f * 9.0 + 1.0) - 0.5) * 1.8;
						float shown = fract(t * 0.05 + f * 0.25) * 9.0;
						for (int j = 1; j < 6; j++) {
							vec2 next = vec2(h1(f * 9.0 + float(j) * 2.0) - 0.5, h1(f * 9.0 + float(j) * 2.0 + 1.0) - 0.5) * 1.8;
							vec2 ab = next - prev;
							float h = clamp(dot(q - prev, ab) / dot(ab, ab), 0.0, 1.0);
							col += uB * smoothstep(0.014, 0.0, length(q - prev - ab * h)) * 0.45 * dark * step(float(j), shown);
							col += vec3(1.0) * exp(-dot(q - next, q - next) * 900.0) * dark * (0.8 + 0.2 * sin(t * 3.0 + float(j)));
							prev = next;
						}
					}
				}
				return col;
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
				col = living(col, d, 1.0 - uDay, uDay);
				vec4 vc = clouds(d);
				col = col * (1.0 - vc.a * (paint ? 0.85 : 1.0)) + vc.rgb * (paint ? 0.85 : 1.0);
				if (d.y > 0.0 && !paint && uVol < 0.5) {
					vec2 p = d.xz / (d.y + 0.16);
					float n = fbm(vec3(p * 1.5 + vec2(uTime * 0.012, uTime * 0.004) * uWind * 0.6, uTime * 0.03));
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

/** puts a sky's living things, colours and wind into the dome */
export function dressSky(sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>, style: Sky | null) {
	const u = sky.material.uniforms;
	const fx = u.uFx.value as number[];
	for (let i = 0; i < FX.length; i++) fx[i] = style?.fx.includes(FX[i]) ? 1 : 0;
	if (!style) return;
	(u.uA.value as THREE.Color).set(style.palette.a);
	(u.uB.value as THREE.Color).set(style.palette.b);
	u.uWind.value = style.wind;
}
