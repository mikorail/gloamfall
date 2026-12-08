// Each frame: shadows under whoever is about, and the specks the place gives off.
import { prefs } from '../audio';
import { fall, FALL_TIME } from '../feel';
import { hash } from '../rng';
import { S } from '../state';
import { T } from '../types';
import type { Game } from '../game';

export const presenceMethods = {
	tickPresence(this: Game, dt: number): void {
		const fx = this.view.fx3d;
		fx.begin();
		const lay = (x: number, z: number, width: number) => {
			if (Math.abs(x - this.px) > 28 || Math.abs(z - this.pz) > 28) return;
			const k = this.tileAt(x, z);
			if (k !== T.WATER && k !== T.SKY_VOID) fx.shadow(x, this.elevAt(x, z), z, width);
		};
		for (const m of this.monsters) lay(m.x, m.z, m.size * m.girth.wide * (m.flyH > 0 ? 0.4 : 0.7));
		for (const n of this.npcs) lay(n.x, n.z, n.size * 0.55);
		for (const c of this.compActors) lay(c.x, c.z, 0.45);
		if (this.captive) lay(this.captive.x, this.captive.z, 0.45);
		if (this.map.kind === 'town') for (const { person } of this.crowd.around(this.px, this.pz, 18, S.clock / 60, this.curWeather.shelter)) lay(person.x, person.z, person.scale * 0.5);

		for (const d of this.dying.slice()) {
			d.life -= dt;
			d.at ??= { y: d.sprite.position.y, side: Math.random() < 0.5 ? -1 : 1 };
			const p = fall(d.life, d.at.side);
			d.sprite.material.rotation = p.rot;
			d.sprite.scale.set(d.size * p.sx, d.size * p.sy, 1);
			d.sprite.position.y = d.at.y + p.dy * d.size;
			d.sprite.material.opacity = p.fade;
			if (d.life <= 0) {
				this.view.removeSprite(d.sprite);
				this.dying.splice(this.dying.indexOf(d), 1);
			}
		}

		if (!prefs.reducedMotion) this.specksAbout(dt);
		fx.update(dt);
	},

	/** embers off fires, smoke off roofs, leaves off trees */
	specksAbout(this: Game, dt: number): void {
		const fx = this.view.fx3d;
		this.speckT -= dt;
		if (this.speckT > 0) return;
		this.speckT = 0.12;
		const { w, h, t } = this.map;
		const open = this.map.kind === 'town' || this.map.kind === 'wilderness';
		const autumn = Math.floor(((S.day - 1) % 360) / 90) === 2;
		// a few tiles at random each time costs less than keeping lists
		for (let n = 0; n < 60; n++) {
			const x = Math.floor(this.px + (Math.random() - 0.5) * 22);
			const z = Math.floor(this.pz + (Math.random() - 0.5) * 22);
			if (x < 0 || z < 0 || x >= w || z >= h) continue;
			const k = t[z * w + x];
			const y = this.elevAt(x + 0.5, z + 0.5);
			if (k === T.CAMPFIRE) fx.emit('ember', x + 0.5, y + 0.4, z + 0.5, 0xff9a30, 3);
			else if (k === T.TORCH && !S.stealth.extinguished[`${x},${z}`]) fx.emit('ember', x + 0.5, y + 1.2, z + 0.5, 0xffb050);
			else if (k === T.LAVA && Math.random() < 0.15) fx.emit('ember', x + 0.5, y + 0.1, z + 0.5, 0xff5a20);
			else if (open && k === T.TREE && Math.random() < (autumn ? 0.12 : 0.02)) fx.emit('leaf', x + Math.random(), y + 1.2 + Math.random(), z + Math.random(), autumn ? 0xc8742a : 0x6f8f3a);
			// about one roof tile in forty has a chimney under way
			else if (this.map.kind === 'town' && k === T.BWALL && hash(x, z, 'chimney') % 40 === 0) fx.emit('smoke', x + 0.5, y + 2.7, z + 0.5, 0x9a948c);
		}
	},
};
