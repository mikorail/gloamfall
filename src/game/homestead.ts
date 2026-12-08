// Outposts standing in the wilderness.
import * as THREE from 'three';
import { audio } from '../audio';
import { PLOT_COST, buyPlot, mine, outpostNear } from '../outposts';
import { outpostScreen } from '../screens/works';
import { S, save } from '../state';
import { isSolid } from '../types';
import { ui } from '../ui';
import type { Game } from '../game';

/** radius of the stake ring round an outpost flag */
const PALISADE_R = 3.4;

export const homesteadMethods = {
	/** raises whatever has been built on any plot inside the current stretch of country */
	showOutposts(this: Game): void {
		this.hideOutposts();
		const wild = this.wild;
		if (!wild || this.wildLayer || this.map.kind !== 'wilderness') return;
		for (const o of mine()) {
			const x = o.x - wild.ox;
			const z = o.z - wild.oz;
			if (x < -2 || z < -2 || x > this.map.w + 2 || z > this.map.h + 2) continue;
			const group = new THREE.Group();
			const add = (colour: string, w: number, h: number, d: number, px: number, py: number, pz: number, turn = 0) => {
				let mat = this.postMats.get(colour);
				if (!mat) this.postMats.set(colour, (mat = new THREE.MeshLambertMaterial({ color: colour })));
				const m = new THREE.Mesh(this.boatBox, mat);
				m.scale.set(w, h, d);
				m.position.set(px, py, pz);
				m.rotation.z = turn;
				group.add(m);
			};
			// the marker post and flag stand on every deed
			add('#6a4828', 0.12, 1.5, 0.12, 0, 0.75, 0);
			add('#c0392b', 0.5, 0.3, 0.04, 0.28, 1.35, 0);
			if (o.built.includes('tent')) for (const s of [-1, 1]) add('#a89870', 0.08, 1.2, 1.2, -1.6 + s * 0.33, 0.5, 0, s * 0.6);
			if (o.built.includes('fire')) {
				add('#4a4038', 0.7, 0.14, 0.7, 1.4, 0.07, 0.6);
				add('#ff8a30', 0.24, 0.34, 0.24, 1.4, 0.3, 0.6);
			}
			if (o.built.includes('bench')) {
				add('#8a6038', 1.1, 0.12, 0.55, 1.2, 0.6, -1.3);
				for (const s of [-0.45, 0.45]) add('#5a3c20', 0.1, 0.6, 0.45, 1.2 + s, 0.3, -1.3);
			}
			if (o.built.includes('garden')) for (let i = 0; i < 12; i++) add(i % 3 ? '#4a9a3a' : '#d0b040', 0.18, 0.32, 0.18, -1.9 + (i % 4) * 0.4, 0.16, 1.1 + Math.floor(i / 4) * 0.4);
			if (o.built.includes('palisade')) {
				for (let i = 0; i < 40; i++) {
					const a = (i / 40) * Math.PI * 2;
					// a gap is left to walk in by
					if (i > 8 && i < 12) continue;
					add('#5a4028', 0.16, 0.95, 0.16, Math.cos(a) * PALISADE_R, 0.45, Math.sin(a) * PALISADE_R);
				}
			}
			group.position.set(x, this.elevAt(x, z), z);
			this.view.scene.add(group);
			this.posts.push(group);
		}
	},

	/** whether a step from (fromX,fromZ) to (x,z) would pass through a palisade's ring of stakes */
	palisadeBlocks(this: Game, x: number, z: number, fromX: number, fromZ: number): boolean {
		const wild = this.wild;
		if (!wild || this.wildLayer || this.map.kind !== 'wilderness') return false;
		for (const o of mine()) {
			if (!o.built.includes('palisade')) continue;
			const ox = o.x - wild.ox;
			const oz = o.z - wild.oz;
			const before = Math.hypot(fromX - ox, fromZ - oz);
			const after = Math.hypot(x - ox, z - oz);
			// only moves that close on the ring or cross it
			if (Math.abs(after - PALISADE_R) > 0.45 || Math.abs(after - PALISADE_R) > Math.abs(before - PALISADE_R)) continue;
			let a = Math.atan2(z - oz, x - ox);
			if (a < 0) a += Math.PI * 2;
			const gap = a > (8.6 / 40) * Math.PI * 2 && a < (11.4 / 40) * Math.PI * 2;
			if (!gap) return true;
		}
		return false;
	},

	hideOutposts(this: Game): void {
		for (const g of this.posts) this.view.scene.remove(g);
		this.posts = [];
	},

	findOutpost(this: Game): { label: string; run: () => void } | null {
		const wild = this.wild;
		if (this.map.kind !== 'wilderness' || !wild || this.wildLayer) return null;
		const o = outpostNear(wild.ox + this.px, wild.oz + this.pz, 2.6);
		if (!o) return null;
		return { label: '[E] Your outpost', run: () => { this.keys.clear(); outpostScreen(o, () => this.showOutposts()); } };
	},

	/** the ; key: open the nearby outpost, or buy the ground underfoot */
	claimLand(this: Game): void {
		const wild = this.wild;
		if (this.map.kind !== 'wilderness' || !wild || this.wildLayer) return ui.log('Land is sold only in open country.', 'info');
		const x = wild.ox + this.px;
		const z = wild.oz + this.pz;
		const near = outpostNear(x, z);
		if (near) return ui.log(`Your outpost lies ${Math.round(Math.hypot(near.x - x, near.z - z))} paces from here.`, 'info');
		if (wild.nearSettlement && wild.nearSettlement.dist < 34) return ui.log('This ground belongs to the town.', 'info');
		if (isSolid(this.tileAt(this.px, this.pz))) return;
		if (this.pendingDeed !== `${Math.round(x / 8)},${Math.round(z / 8)}`) {
			this.pendingDeed = `${Math.round(x / 8)},${Math.round(z / 8)}`;
			return ui.log(`This plot can be yours for ${PLOT_COST}g. Press ; again to buy it.`, 'gold');
		}
		this.pendingDeed = '';
		const got = buyPlot(x, z);
		if (typeof got === 'string') return ui.log(got, 'bad');
		audio.sfx('coin');
		save();
		this.showOutposts();
		this.refreshHud();
		ui.log(`The deed is yours. Stand by the flag and press E to build. (${S.outposts?.length} held)`, 'good');
	},
};
