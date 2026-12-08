// Soft shadows under everyone on their feet, and the loose specks of a place: sparks, embers,
// smoke and falling leaves. Two draw calls in all.
import * as THREE from 'three';

const SHADOWS = 700;
const SPECKS = 600;

export type SpeckKind = 'spark' | 'ember' | 'smoke' | 'leaf';

interface Speck {
	life: number;
	max: number;
	vx: number;
	vy: number;
	vz: number;
	fall: number;
}

function blob(): THREE.CanvasTexture {
	const c = document.createElement('canvas');
	c.width = c.height = 32;
	const g = c.getContext('2d')!;
	const fade = g.createRadialGradient(16, 16, 2, 16, 16, 16);
	fade.addColorStop(0, 'rgba(0,0,0,0.72)');
	fade.addColorStop(0.65, 'rgba(0,0,0,0.45)');
	fade.addColorStop(1, 'rgba(0,0,0,0)');
	g.fillStyle = fade;
	g.fillRect(0, 0, 32, 32);
	return new THREE.CanvasTexture(c);
}

export class Fx3d {
	private shadows: THREE.InstancedMesh;
	private used = 0;
	private dummy = new THREE.Object3D();
	private points: THREE.Points;
	private pos = new Float32Array(SPECKS * 3);
	private col = new Float32Array(SPECKS * 4);
	private specks: Speck[] = Array.from({ length: SPECKS }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, fall: 0 }));
	private next = 0;
	private tint = new THREE.Color();

	constructor(scene: THREE.Scene) {
		const flat = new THREE.PlaneGeometry(1, 1);
		flat.rotateX(-Math.PI / 2);
		this.shadows = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), SHADOWS);
		this.shadows.frustumCulled = false;
		this.shadows.count = 0;
		scene.add(this.shadows);
		const geo = new THREE.BufferGeometry();
		geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
		geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
		this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, depthWrite: false }));
		this.points.frustumCulled = false;
		scene.add(this.points);
	}

	/** call before this frame's shadows are laid */
	begin(): void {
		this.used = 0;
	}

	shadow(x: number, ground: number, z: number, width: number): void {
		if (this.used >= SHADOWS) return;
		this.dummy.position.set(x, ground + 0.012, z);
		this.dummy.scale.set(width, 1, width * 0.8);
		this.dummy.updateMatrix();
		this.shadows.setMatrixAt(this.used++, this.dummy.matrix);
	}

	emit(kind: SpeckKind, x: number, y: number, z: number, colour: number, count = 1): void {
		for (let n = 0; n < count; n++) {
			const i = this.next;
			this.next = (this.next + 1) % SPECKS;
			const s = this.specks[i];
			const r = () => Math.random() - 0.5;
			if (kind === 'spark') Object.assign(s, { max: 0.35 + Math.random() * 0.25, vx: r() * 2.6, vy: Math.random() * 1.8, vz: r() * 2.6, fall: 6 });
			else if (kind === 'ember') Object.assign(s, { max: 0.8 + Math.random() * 0.9, vx: r() * 0.2, vy: 0.35 + Math.random() * 0.3, vz: r() * 0.2, fall: 0 });
			else if (kind === 'smoke') Object.assign(s, { max: 2.5 + Math.random() * 2, vx: 0.12 + r() * 0.12, vy: 0.3 + Math.random() * 0.2, vz: r() * 0.12, fall: 0 });
			else Object.assign(s, { max: 3 + Math.random() * 2, vx: 0.25 + r() * 0.5, vy: -0.28 - Math.random() * 0.2, vz: r() * 0.5, fall: 0 });
			s.life = s.max;
			this.pos.set([x + r() * 0.15, y + r() * 0.15, z + r() * 0.15], i * 3);
			this.tint.setHex(colour);
			this.col.set([this.tint.r, this.tint.g, this.tint.b, 1], i * 4);
		}
	}

	update(dt: number): void {
		this.shadows.count = this.used;
		this.shadows.instanceMatrix.needsUpdate = true;
		for (let i = 0; i < SPECKS; i++) {
			const s = this.specks[i];
			if (s.life <= 0) {
				this.col[i * 4 + 3] = 0;
				continue;
			}
			s.life -= dt;
			s.vy -= s.fall * dt;
			this.pos[i * 3] += s.vx * dt;
			this.pos[i * 3 + 1] += s.vy * dt;
			this.pos[i * 3 + 2] += s.vz * dt;
			this.col[i * 4 + 3] = Math.max(0, Math.min(1, (s.life / s.max) * 1.8));
		}
		this.points.geometry.attributes.position.needsUpdate = true;
		this.points.geometry.attributes.color.needsUpdate = true;
	}

	clear(): void {
		for (const s of this.specks) s.life = 0;
		this.used = 0;
		this.update(0);
	}
}
