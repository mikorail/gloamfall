import { STILL, gait } from '../feel';
import { prefs } from '../audio';
import { boost } from '../skilltree';
import { petDamage, petGains } from '../pets';
import { tameMonster } from '../lifesim';
import { companionBanter } from '../people';
import { maxHp } from '../player';
import { S, save } from '../state';
import { ui } from '../ui';
import { Monster, R_MON } from './shared';
import type { Game } from '../game';

export const companionsMethods = {
	syncCompanions(this: Game): void {
		for (const ca of this.compActors) this.view.removeSprite(ca.sprite);
		this.compActors = [];
		// Spawn companions + tamed pets in 3D
		for (let i = 0; i < S.companions.length; i++) {
			const c = S.companions[i];
			const spr = this.view.sprite(c.spriteName, 0.85);
			const cx = this.px + (i + 1) * 0.6;
			const cz = this.pz + 0.5;
			const cy = this.elevAt(cx, cz);
			spr.position.set(cx, cy + 0.42, cz);
			this.compActors.push({ id: c.id, sprite: spr, x: cx, y: cy, z: cz, cd: 0.5 });
		}
		for (let i = 0; i < S.lifeSim.pets.length; i++) {
			const pt = S.lifeSim.pets[i];
			const spr = this.view.sprite(pt.spriteName, pt.scale);
			const cx = this.px - (i + 1) * 0.7;
			const cz = this.pz + 0.6;
			const cy = this.elevAt(cx, cz);
			spr.position.set(cx, cy + pt.scale / 2, cz);
			this.compActors.push({ id: pt.id, sprite: spr, x: cx, y: cy, z: cz, cd: 0.5 });
		}
	},

	updateCompanions(this: Game, dt: number): void {
		for (const ca of this.compActors) {
			const c = S.companions.find((x) => x.id === ca.id);
			const pet = !c ? S.lifeSim.pets.find((x) => x.id === ca.id) : null;
			if (!c && !pet) continue;
			ca.cd -= dt;
			// someone under escort cannot defend themselves
			if (c?.id.startsWith('escort:')) {
				const near = this.monsters.find((m) => !m.pacified && Math.hypot(m.x - ca.x, m.z - ca.z) < 1.3);
				if (near && ca.cd <= 0) {
					ca.cd = 1.6;
					const hurt = near.dmg[0] + Math.floor(Math.random() * (near.dmg[1] - near.dmg[0] + 1));
					c.hp = Math.max(0, c.hp - hurt);
					this.spawnFloat(ca.x, ca.y + 0.8, ca.z, String(hurt), 'bad');
					if (!c.hp) {
						this.view.removeSprite(ca.sprite);
						this.compActors.splice(this.compActors.indexOf(ca), 1);
						// gone for good: no rest or meal brings a client back, and the job fails on arrival
						S.companions.splice(S.companions.indexOf(c), 1);
						ui.log(`${c.name} has fallen.`, 'bad');
						continue;
					}
				}
			}
			// Companion active power: heal player when low HP
			if (c && !c.id.startsWith('escort:') && S.player.hp < maxHp(S.player) * 0.4 && ca.cd <= 0) {
				ca.cd = 6;
				const heal = 10 + c.lvl * 3;
				S.player.hp = Math.min(maxHp(S.player), S.player.hp + heal);
				ui.log(`${c.name} casts Healing Light (+${heal} HP)!`, 'good');
			}
			// Combat: attack nearest monster if not passive
			let target: Monster | null = null;
			let bd = 7;
			const order = c ? c.order : pet!.order ?? 'follow';
			// the one being ridden is under you, not beside you
			if (pet && pet.id === S.mount && this.map.kind === 'wilderness') {
				ca.sprite.visible = false;
				ca.x = this.px;
				ca.z = this.pz;
				continue;
			}
			ca.sprite.visible = true;
			if (order !== 'passive' && !c?.id.startsWith('escort:')) {
				for (const m of this.monsters) {
					if (m.pacified) continue;
					const d = Math.hypot(m.x - ca.x, m.z - ca.z);
					if (d < bd) { bd = d; target = m; }
				}
			}
			const dmgRange = c ? c.dmg : pet!.dmg;
			if (target) {
				if (bd > 1.0) {
					const sx = ((target.x - ca.x) / bd) * 2.5 * dt;
					const sz = ((target.z - ca.z) / bd) * 2.5 * dt;
					if (!this.blocked(ca.x + sx, ca.z, R_MON, ca.y)) ca.x += sx;
					if (!this.blocked(ca.x, ca.z + sz, R_MON, ca.y)) ca.z += sz;
				} else if (ca.cd <= 0) {
					ca.cd = 1.05;
					const dmg = Math.round((pet ? petDamage(pet) : dmgRange[0] + Math.floor(Math.random() * (dmgRange[1] - dmgRange[0] + 1))) * boost.companion());
					this.spawnFloat(target.x, target.y + target.size, target.z, String(dmg), 'good');
					this.hurtMonster(target, dmg);
					if (pet && target.hp <= 0) {
						const grew = petGains(pet, 15);
						if (grew) ui.log(grew, 'gold');
					}
					if (c && target.hp <= 0) {
						c.kills++;
						c.xp += 15;
						if (c.xp >= c.lvl * 40) {
							c.xp = 0;
							c.lvl++;
							c.maxHp += 10;
							c.hp = c.maxHp;
							c.dmg = [c.dmg[0] + 2, c.dmg[1] + 3];
							ui.log(`${c.name} reached level ${c.lvl}!`, 'gold');
						}
						if (Math.random() < 0.35) ui.log(companionBanter(c, 'kill'), 'info');
					}
				}
			} else if (order === 'follow') {
				const dx = this.px - ca.x;
				const dz = this.pz - ca.z;
				const d = Math.hypot(dx, dz);
				if (d > 1.8) {
					const sp = Math.min(4.2, 2.2 + d * 0.4) * dt;
					const sx = (dx / d) * sp;
					const sz = (dz / d) * sp;
					if (!this.blocked(ca.x + sx, ca.z, R_MON, ca.y)) ca.x += sx;
					if (!this.blocked(ca.x, ca.z + sz, R_MON, ca.y)) ca.z += sz;
					if (d > 14) { ca.x = this.px; ca.z = this.pz; }
				}
			}
			ca.y = this.elevAt(ca.x, ca.z);
			const moved = !!ca.last && Math.hypot(ca.x - ca.last.x, ca.z - ca.last.z) > dt * 0.2;
			(ca.last ??= { x: 0, z: 0 }).x = ca.x;
			ca.last.z = ca.z;
			ca.phase = (ca.phase ?? 0) + dt * 6;
			const pose = prefs.reducedMotion ? STILL : gait(ca.phase, moved);
			ca.sprite.material.rotation = pose.rot;
			ca.sprite.position.set(ca.x, ca.y + (pet ? pet.scale / 2 : 0.42) + pose.dy * 0.8, ca.z);
			ca.sprite.material.color.setScalar(this.shade(Math.hypot(this.px - ca.x, this.pz - ca.z)));
		}
	},

	tryTame(this: Game): void {
		if (S.lifeSim.pets.length >= 2) return ui.log('You already have 2 tamed pets.', 'info');
		let best: Monster | null = null;
		let bd = 4.5;
		for (const m of this.monsters) {
			if (m.boss) continue;
			const d = Math.hypot(m.x - this.px, m.z - this.pz);
			if (d < bd) { bd = d; best = m; }
		}
		if (!best) return ui.log('No tameable creature nearby.', 'info');
		const sk = S.player.skills?.centaurian ?? 10;
		const chance = Math.min(0.85, 0.35 + sk * 0.008 + (best.hp < best.maxHp * 0.6 ? 0.25 : 0));
		if (Math.random() < chance) {
			const pet = tameMonster(best.name, best.type, best.size, Math.max(1, S.player.lvl));
			S.lifeSim.pets.push({ ...pet, fedDay: S.day });
			this.view.removeSprite(best.sprite);
			this.monsters.splice(this.monsters.indexOf(best), 1);
			this.markGone(best.key);
			this.grantSkill('centaurian', 3);
			this.syncCompanions();
			save();
			ui.log(`Tamed ${best.name}! It now fights at your side.`, 'gold');
		} else {
			best.chasing = true;
			ui.log(`The ${best.name} snarls and resists taming!`, 'bad');
		}
	},
};
