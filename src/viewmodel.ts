// The player's own hands and what they hold, modelled and drawn over the finished frame.
import * as THREE from 'three';
import { prefs } from './audio';
import { weaponOf } from './player';
import { S } from './state';

export type Stroke = 'slash' | 'stab' | 'chop' | 'thrust';
const TIERS = [0x9a8a7a, 0xb8bcc4, 0xdfe6f0, 0xf0f4ff, 0x9fd0ff, 0x5a4a7a, 0xc83030];

export class ViewModel {
	private scene = new THREE.Scene();
	private cam = new THREE.PerspectiveCamera(58, 1, 0.02, 10);
	private right = new THREE.Group();
	private left = new THREE.Group();
	private key = '';
	private stroke: Stroke = 'slash';
	private since = 9;
	private last = 0;
	private sun = new THREE.DirectionalLight(0xffffff, 1.6);
	private amb = new THREE.AmbientLight(0xffffff, 1.1);

	constructor() {
		this.sun.position.set(0.4, 1, 0.8);
		this.scene.add(this.right, this.left, this.sun, this.amb);
	}

	swing(stroke: Stroke) {
		this.stroke = stroke;
		this.since = 0;
	}

	private mat(color: number, glow = 0) {
		return new THREE.MeshLambertMaterial({ color, emissive: glow, flatShading: true });
	}

	private box(group: THREE.Group, w: number, h: number, d: number, color: number, x: number, y: number, z = 0, glow = 0) {
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.mat(color, glow));
		m.position.set(x, y, z);
		group.add(m);
		return m;
	}

	private hand(group: THREE.Group, side: number) {
		const skin = 0xc89878;
		// forearm in its sleeve, palm, and fingers curled round the grip
		this.box(group, 0.09, 0.34, 0.09, 0x4a3a30, side * 0.02, -0.24, 0.05).rotation.x = 0.5;
		this.box(group, 0.08, 0.09, 0.07, skin, 0, -0.04, 0);
		for (let i = 0; i < 4; i++) this.box(group, 0.085, 0.018, 0.03, skin, 0, -0.012 - i * 0.022, -0.045);
		this.box(group, 0.03, 0.06, 0.035, skin, -side * 0.048, -0.02, -0.02);
	}

	/** builds the arms again when what is carried changes */
	private dress() {
		const p = S.player;
		const w = weaponOf(p);
		const off = p.eq.offhand;
		const key = `${p.beastForm}:${w.uid}:${w.tier}:${w.wtype}:${off?.uid ?? 0}:${w.enchant?.element ?? ''}`;
		if (key === this.key) return;
		this.key = key;
		for (const g of [this.right, this.left]) {
			g.traverse((o) => {
				if (o instanceof THREE.Mesh) {
					o.geometry.dispose();
					(o.material as THREE.Material).dispose();
				}
			});
			g.clear();
		}
		this.hand(this.right, 1);
		const steel = TIERS[Math.min(6, w.tier)];
		const glow = w.enchant ? (w.enchant.element === 'fire' ? 0x802800 : w.enchant.element === 'frost' ? 0x105878 : 0x402060) : 0;
		const wood = 0x6a4a2a;
		const g = this.right;
		if (p.beastForm) {
			for (let i = -1; i <= 1; i++) this.box(g, 0.02, 0.16, 0.02, 0xe0d8c8, i * 0.035, 0.08, -0.04).rotation.x = -0.5;
		} else if (w.uid) {
			const kind = w.wtype ?? 'sword';
			if (kind === 'staff') {
				this.box(g, 0.035, 0.95, 0.035, wood, 0, 0.2);
				this.box(g, 0.09, 0.09, 0.09, 0x7bd0ff, 0, 0.72, 0, glow || 0x205070).rotation.set(0.6, 0.6, 0);
			} else if (kind === 'axe' || kind === 'mace') {
				this.box(g, 0.032, 0.55, 0.032, wood, 0, 0.2);
				if (kind === 'axe') {
					this.box(g, 0.19, 0.17, 0.03, steel, 0.09, 0.43, 0, glow);
					this.box(g, 0.05, 0.22, 0.02, steel, 0.19, 0.43, 0, glow);
				} else {
					this.box(g, 0.13, 0.13, 0.13, steel, 0, 0.49, 0, glow);
					for (const [x, z] of [[0.09, 0], [-0.09, 0], [0, 0.09], [0, -0.09]]) this.box(g, 0.035, 0.035, 0.035, steel, x, 0.49, z, glow);
				}
			} else if (kind === 'bow') {
				for (let i = -5; i <= 5; i++) this.box(g, 0.025, 0.085, 0.025, wood, 0.09 - (i * i) * 0.006, i * 0.08 + 0.05);
				this.box(g, 0.005, 0.8, 0.005, 0xe8e0d0, -0.06, 0.05);
			} else {
				const len = kind === 'dagger' ? 0.26 : 0.62;
				this.box(g, 0.05, len, 0.014, steel, 0, 0.09 + len / 2, 0, glow);
				this.box(g, 0.036, 0.036, 0.014, steel, 0, 0.09 + len, 0, glow).rotation.z = Math.PI / 4;
				this.box(g, 0.19, 0.03, 0.04, 0xa88a3a, 0, 0.055);
				this.box(g, 0.035, 0.14, 0.035, 0x4a3220, 0, -0.03);
			}
		}
		if (off) {
			this.hand(this.left, -1);
			this.box(this.left, 0.22, 0.28, 0.03, TIERS[Math.min(6, off.tier)], 0, 0.02, -0.09);
			this.box(this.left, 0.09, 0.09, 0.05, 0xa88a3a, 0, 0.02, -0.12);
		} else if (!w.uid && !p.beastForm) this.hand(this.left, -1);
	}

	render(renderer: THREE.WebGLRenderer, aspect: number, t: number, moving: number, light: number, blocking: boolean) {
		this.dress();
		const dt = Math.min(0.05, Math.max(0, t - this.last));
		this.last = t;
		this.since += dt;
		if (this.cam.aspect !== aspect) {
			this.cam.aspect = aspect;
			this.cam.updateProjectionMatrix();
		}
		const still = prefs.reducedMotion;
		const bob = still ? 0 : Math.sin(t * (moving ? 9 : 1.8)) * (moving ? 0.018 : 0.006);
		const reach = Math.min(0.34 * aspect, 0.46);
		this.right.position.set(reach, -0.32 + bob, -0.9);
		this.right.rotation.set(-0.25, -0.35, 0.3);
		this.left.position.set(-reach * 1.15, -0.44 - bob + (blocking ? 0.24 : 0), -0.95 + (blocking ? 0.12 : 0));
		this.left.rotation.set(0, blocking ? 0.1 : 0.55, 0);
		const k = Math.min(1, this.since / 0.3);
		if (k < 1) {
			const arc = Math.sin(k * Math.PI);
			if (this.stroke === 'slash') {
				this.right.position.x -= arc * reach * 1.2;
				this.right.rotation.z += arc * 1.7;
				this.right.rotation.x -= arc * 0.7;
			} else if (this.stroke === 'chop') {
				this.right.position.y += Math.sin(k * Math.PI * 2) * 0.16;
				this.right.rotation.x += k < 0.35 ? arc * 0.8 : -arc * 1.5;
				this.right.position.x -= arc * 0.18;
			} else {
				this.right.position.z -= arc * 0.38;
				this.right.position.x -= arc * reach * 0.6;
				this.right.rotation.x -= arc * (this.stroke === 'stab' ? 1.1 : 0.8);
			}
		}
		// as dim as the place it is in, never black
		const lit = 0.35 + 0.65 * light;
		this.sun.intensity = 1.6 * lit;
		this.amb.intensity = 1.1 * lit;
		const clear = renderer.autoClear;
		renderer.autoClear = false;
		renderer.clearDepth();
		renderer.render(this.scene, this.cam);
		renderer.autoClear = clear;
	}
}
