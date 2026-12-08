import { stepTaken } from '../tutorial';
// A small boat: bought once, launched wherever there is water, steered with its own weight.
import * as THREE from 'three';
import { audio } from '../audio';
import { S } from '../state';
import { T } from '../types';
import { ui } from '../ui';
import { currentAt } from '../water';
import type { Game } from '../game';

export const BOAT_COST = 160;
const TOP = 7.5;

const isWater = (k: number) => k === T.WATER;

export const boatingMethods = {
	toggleBoat(this: Game): void {
		if (this.aboard) return this.leaveBoat('You tie up and step out.');
		if (!S.hasBoat) return ui.log('You own no boat. A shipwright or the bank will sell one.', 'info');
		if (this.map.kind !== 'wilderness' || this.wildLayer) return ui.log('There is no open water to launch on here.', 'info');
		const fx = this.px - Math.sin(this.yaw) * 1.2;
		const fz = this.pz - Math.cos(this.yaw) * 1.2;
		const onWater = isWater(this.tileAt(this.px, this.pz));
		if (!onWater && !isWater(this.tileAt(fx, fz))) return ui.log('Face the water to launch your boat.', 'info');
		if (!onWater) {
			this.px = Math.floor(fx) + 0.5;
			this.pz = Math.floor(fz) + 0.5;
			this.py = this.elevAt(this.px, this.pz);
		}
		S.mount = undefined;
		this.aboard = true;
		stepTaken('boat');
		this.boatSpeed = 0;
		this.showHull();
		audio.sfx('splash');
		ui.log('You push off. W and S row, A and D turn. Press , to land.', 'good');
	},

	showHull(this: Game): void {
		if (this.hull) return;
		const wood = new THREE.MeshLambertMaterial({ color: 0x6a4828 });
		const hull = new THREE.Group();
		const plank = (w: number, h: number, d: number, x: number, y: number, z: number, turn = 0) => {
			const m = new THREE.Mesh(this.boatBox, wood);
			m.scale.set(w, h, d);
			m.position.set(x, y, z);
			m.rotation.y = turn;
			hull.add(m);
		};
		plank(0.9, 0.08, 1.7, 0, 0.02, -0.2);
		for (const side of [-1, 1]) {
			plank(0.09, 0.24, 1.7, side * 0.47, 0.14, -0.2);
			plank(0.09, 0.24, 0.7, side * 0.24, 0.14, -1.3, side * 0.72);
		}
		plank(0.9, 0.24, 0.09, 0, 0.14, 0.66);
		this.hull = hull;
		this.view.scene.add(hull);
	},

	leaveBoat(this: Game, line?: string): void {
		this.aboard = false;
		this.boatSpeed = 0;
		if (this.hull) {
			this.view.scene.remove(this.hull);
			(this.hull.children[0] as THREE.Mesh | undefined)?.material && ((this.hull.children[0] as THREE.Mesh).material as THREE.Material).dispose();
			this.hull = null;
		}
		if (line) ui.log(line, 'info');
	},

	/** moves the boat for one frame; steps ashore by itself when run hard onto the bank */
	sail(this: Game, dt: number, forward: number, turn: number): void {
		this.yaw += turn * 1.7 * dt;
		const want = forward > 0 ? TOP * Math.min(1, forward) : forward * 2.5;
		this.boatSpeed += (want - this.boatSpeed) * Math.min(1, dt * 1.2);
		const dx = -Math.sin(this.yaw) * this.boatSpeed * dt;
		const dz = -Math.cos(this.yaw) * this.boatSpeed * dt;
		const afloat = (x: number, z: number) => isWater(this.tileAt(x, z));
		if (afloat(this.px + dx, this.pz + dz)) {
			this.px += dx;
			this.pz += dz;
		} else if (Math.abs(this.boatSpeed) > 1.5 && !this.blocked(this.px + Math.sign(dx) * 0.9, this.pz + Math.sign(dz) * 0.9, 0.25, this.py + 0.5)) {
			this.px += Math.sign(dx) * 0.9;
			this.pz += Math.sign(dz) * 0.9;
			this.py = this.elevAt(this.px, this.pz);
			return this.leaveBoat('You run the boat up the bank and step ashore.');
		} else this.boatSpeed = 0;
		// the river carries the boat along
		const [cx, cz] = currentAt(this.view.water, this.px, this.pz);
		if (afloat(this.px + cx * dt, this.pz + cz * dt)) {
			this.px += cx * dt;
			this.pz += cz * dt;
		}
		this.py = this.elevAt(this.px, this.pz);
		this.hull?.position.set(this.px, this.py + 0.06, this.pz);
		if (this.hull) this.hull.rotation.y = this.yaw;
	},
};
