// God rays: the frame is drawn once off-screen, then bright open sky is smeared toward the sun, so light pours
// through gaps in the clouds and between trunks, eaves and towers. Sky pixels are the ones nothing was drawn over.
import * as THREE from 'three';

const SAMPLES = 36;

export class GodRays {
	private rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(1, 1) });
	private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
	private scene = new THREE.Scene();
	private mat: THREE.ShaderMaterial;
	private size = new THREE.Vector2();
	private sunAt = new THREE.Vector3();
	private ahead = new THREE.Vector3();

	constructor() {
		this.rt.texture.minFilter = this.rt.texture.magFilter = THREE.NearestFilter;
		this.mat = new THREE.ShaderMaterial({
			depthTest: false,
			depthWrite: false,
			uniforms: {
				tColor: { value: this.rt.texture },
				tDepth: { value: this.rt.depthTexture },
				uSun: { value: new THREE.Vector2(0.5, 0.5) },
				uSunCol: { value: new THREE.Color() },
				uStrength: { value: 0 },
				uAspect: { value: 1 },
			},
			vertexShader: `
				varying vec2 vUv;
				void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
			fragmentShader: `
				uniform sampler2D tColor, tDepth;
				uniform vec2 uSun;
				uniform vec3 uSunCol;
				uniform float uStrength, uAspect;
				varying vec2 vUv;
				void main() {
					vec3 base = texture2D(tColor, vUv).rgb;
					vec2 dir = (uSun - vUv) / float(${SAMPLES});
					vec2 uv = vUv;
					float fall = 1.0, acc = 0.0;
					for (int i = 0; i < ${SAMPLES}; i++) {
						uv += dir;
						if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
						float open = step(0.99999, texture2D(tDepth, uv).x);
						vec3 c = texture2D(tColor, uv).rgb;
						acc += open * smoothstep(0.45, 1.3, max(c.r, max(c.g, c.b))) * fall;
						fall *= 0.965;
					}
					acc /= float(${SAMPLES}) * 0.5;
					vec2 off = (vUv - uSun) * vec2(uAspect, 1.0);
					float near = 1.0 - smoothstep(0.0, 1.1, length(off));
					gl_FragColor = vec4(base + uSunCol * acc * near * uStrength, 1.0);
					#include <colorspace_fragment>
				}`,
		});
		this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat));
	}

	/** draws the frame with rays if the sun is in front of the camera, else plainly; strength 0 draws plainly */
	render(r: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, sun: THREE.Vector3, col: THREE.Color, strength: number) {
		camera.getWorldDirection(this.ahead);
		const facing = this.ahead.dot(sun);
		if (strength <= 0.01 || facing <= 0.05) {
			r.render(scene, camera);
			return;
		}
		r.getDrawingBufferSize(this.size);
		if (this.rt.width !== this.size.x || this.rt.height !== this.size.y) this.rt.setSize(this.size.x, this.size.y);
		this.sunAt.copy(sun).multiplyScalar(500).add(camera.position).project(camera);
		const u = this.mat.uniforms;
		(u.uSun.value as THREE.Vector2).set(this.sunAt.x * 0.5 + 0.5, this.sunAt.y * 0.5 + 0.5);
		(u.uSunCol.value as THREE.Color).copy(col);
		u.uStrength.value = strength * Math.min(1, facing * 2.5);
		u.uAspect.value = this.size.x / Math.max(1, this.size.y);
		r.setRenderTarget(this.rt);
		r.render(scene, camera);
		r.setRenderTarget(null);
		r.render(this.scene, this.cam);
	}
}
