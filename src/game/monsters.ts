import { foe } from '../persona';
import { prefs } from '../audio';
import { STILL, LUNGE_TIME, gait, lunge } from '../feel';
import { approachAngle, callsHelp, flees } from '../tactics';
import { tryPacify } from '../combat';
import { ecoDiet } from '../living_world';
import { MONSTERS } from '../monsters';
import { S } from '../state';
import { isSolid } from '../types';
import { ui } from '../ui';
import { Monster, R_MON } from './shared';
import type { Game } from '../game';

export const monstersMethods = {
	shade(this: Game, d: number): number {
		if (this.map.kind === 'town' || this.map.kind === 'wild' || this.map.kind === 'wilderness') return 1;
		return Math.max(0.15, Math.min(1, (1.25 - d * 0.14 + this.view.lightBoost * 0.35) * this.view.bright));
	},

	updateTarget(this: Game): void {
		const fx = -Math.sin(this.yaw);
		const fz = -Math.cos(this.yaw);
		let best: Monster | null = null;
		let bd = 99;
		for (const m of this.monsters) {
			const dx = m.x - this.px;
			const dz = m.z - this.pz;
			const d = Math.hypot(dx, dz);
			if (d > 8 || d < 0.01 || d >= bd) continue;
			if (Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d))) > 0.22) continue;
			if (!this.los(this.px, this.pz, m.x, m.z)) continue;
			best = m;
			bd = d;
		}
		if (best) {
			const status = (best.staggered ?? 0) > 0 ? ' [STAGGERED — RIPOSTE!]' : (best.sleeping ?? 0) > 0 ? ' [ASLEEP]' : best.pacified ? ' [Calm]' : best.awareness && best.awareness !== 'unaware' ? ` [${best.awareness.toUpperCase()}]` : '';
			ui.target(`${best.name}${status}`, best.hp / best.maxHp);
		} else ui.target(null);
	},

	updateMonsters(this: Game, dt: number): void {
		const invis = this.buffPower('invis') > 0 || S.stealth.possessionTimer > 0;
		const gemMult = 0.25 + (S.stealth.lightGem / 100) * 0.85;
		const noiseBoost = S.stealth.noiseLevel > 45 ? 1.25 : 1;
		const sneakMult = (invis ? 0.12 : this.sneak ? 0.45 : 1) * gemMult * noiseBoost;
		for (const m of this.monsters.slice()) {
			m.cd -= dt;
			m.flash -= dt;
			m.phase += dt * 6;
			if ((m.staggered ?? 0) > 0) {
				m.staggered = Math.max(0, (m.staggered ?? 0) - dt);
				m.sprite.material.color.setRGB(1, 0.85, 0.3);
				continue;
			}
			if ((m.sleeping ?? 0) > 0) {
				m.sleeping = Math.max(0, (m.sleeping ?? 0) - dt);
				m.sprite.material.color.setRGB(0.5, 0.6, 0.9);
				continue;
			}
			if (m.yielded) {
				const kneel = this.shade(Math.hypot(this.px - m.x, this.pz - m.z));
				m.sprite.scale.set(m.size * m.girth.wide, m.size * m.girth.tall * 0.7, 1);
				m.sprite.position.set(m.x, m.y + m.size * 0.35, m.z);
				m.sprite.material.color.setScalar(kneel);
				continue;
			}
			if (m.chill! > 0) m.chill! -= dt;
			const pace = m.speed * (m.chill! > 0 ? 0.55 : 1);
			if (m.burn! > 0) {
				m.burn! -= dt;
				if (Math.random() < dt * 1.5) this.hurtMonster(m, 3);
				if (m.hp <= 0) continue;
			}
			this.underfoot(m, dt);
			if (m.hp <= 0) continue;
			if (m.bleed > 0) {
				m.bleed -= dt;
				if (Math.random() < dt * 1.2) this.hurtMonster(m, 1);
				if (m.hp <= 0) continue;
			}
			const dx = this.px - m.x;
			const dz = this.pz - m.z;
			const d = Math.hypot(dx, dz);
			const md = MONSTERS[m.type] ?? MONSTERS.goblin;
			if (!m.chasing && !m.pacified) {
				// Living Ecology Food Chain: Predators hunt nearby Prey in real-time 3D!
				const diet = ecoDiet(m.type);
				if (diet === 'predator' && this.map.kind === 'wilderness') {
					const prey = this.monsters.find((o) => o !== m && o.hp > 0 && ecoDiet(o.type) === 'prey' && Math.hypot(o.x - m.x, o.z - m.z) < 8);
					if (prey) {
						const pd = Math.hypot(prey.x - m.x, prey.z - m.z);
						if (pd > 0.9) {
							const sx = ((prey.x - m.x) / pd) * m.speed * dt;
							const sz = ((prey.z - m.z) / pd) * m.speed * dt;
							if (!this.blocked(m.x + sx, m.z, R_MON, m.y)) m.x += sx;
							if (!this.blocked(m.x, m.z + sz, R_MON, m.y)) m.z += sz;
						} else if (m.cd <= 0) {
							m.cd = 1.2;
							this.hurtMonster(prey, Math.max(2, m.dmg[0]));
							if (prey.hp <= 0) {
								S.livingWorld.huntsWitnessed++;
								ui.log(`Living Ecosystem: ${m.name} hunted down ${prey.name} in the wild!`, 'info');
							}
						}
					}
				} else if (diet === 'prey' && this.map.kind === 'wilderness') {
					const threat = this.monsters.find((o) => o !== m && o.hp > 0 && ecoDiet(o.type) === 'predator' && Math.hypot(o.x - m.x, o.z - m.z) < 6);
					if (threat) {
						const td = Math.max(0.1, Math.hypot(m.x - threat.x, m.z - threat.z));
						const sx = ((m.x - threat.x) / td) * m.speed * 0.9 * dt;
						const sz = ((m.z - threat.z) / td) * m.speed * 0.9 * dt;
						if (!this.blocked(m.x + sx, m.z, R_MON, m.y)) m.x += sx;
						if (!this.blocked(m.x, m.z + sz, R_MON, m.y)) m.z += sz;
					}
				}
				if (d < md.aggro * sneakMult * 1.35 && d >= md.aggro * sneakMult && this.los(m.x, m.z, this.px, this.pz)) {
					m.awareness = 'suspicious';
				}
				if (d < md.aggro * sneakMult && (d < 2.2 || this.los(m.x, m.z, this.px, this.pz))) {
					if (!m.boss && tryPacify(S.player, m.type)) {
						m.pacified = true;
						ui.log(`Your language skill calms ${foe(m)}!`, 'info');
					} else {
						m.chasing = true;
						m.awareness = 'alerted';
					}
				}
			} else if (d > 20 || invis) m.chasing = false;
			const feuding = this.feudWith(m, dt);
			if (m.hp <= 0) continue;
			const winding = m.boss && m.chasing && this.bossFight(m, d, dt);
			const busy = winding || feuding || this.playRole(m, d, dt);
			if (m.chasing && !m.called && callsHelp(m.type)) {
				m.called = true;
				const friends = this.monsters.filter((o) => o !== m && !o.chasing && !o.pacified && callsHelp(o.type) && Math.hypot(o.x - m.x, o.z - m.z) < 10);
				for (const o of friends) o.chasing = o.called = true;
				if (friends.length) ui.log(`${m.name} shouts for help!`, 'bad');
			}
			const running = m.chasing && flees(m.type, m.key, m.hp, m.maxHp, m.boss);
			if (running && d < 12) {
				const sx = (-dx / d) * m.speed * 1.1 * dt;
				const sz = (-dz / d) * m.speed * 1.1 * dt;
				if (!this.blocked(m.x + sx, m.z, R_MON, m.y)) m.x += sx;
				if (!this.blocked(m.x, m.z + sz, R_MON, m.y)) m.z += sz;
				m.y = this.elevAt(m.x, m.z);
			}
			if (!busy && !running && m.chasing && d > 0.85) {
				// those further back than another attacker come round the side
				const rank = this.monsters.filter((o) => o !== m && o.chasing && Math.hypot(this.px - o.x, this.pz - o.z) < d).length;
				const angle = approachAngle(Math.atan2(dz, dx), d, rank);
				const open = !this.blocked(m.x + Math.cos(angle) * 0.4, m.z + Math.sin(angle) * 0.4, R_MON, m.y);
				const way = open ? angle : Math.atan2(dz, dx);
				const sx = Math.cos(way) * pace * dt;
				const sz = Math.sin(way) * pace * dt;
				if (!this.blocked(m.x + sx, m.z, R_MON, m.y)) m.x += sx;
				if (!this.blocked(m.x, m.z + sz, R_MON, m.y)) m.z += sz;
				const swoop = m.flyH > 0 ? Math.max(0.2, m.flyH * Math.min(1, d / 4)) : 0;
				m.y = this.elevAt(m.x, m.z) + swoop;
			} else if (!busy && !running && m.chasing && m.cd <= 0 && Math.abs(m.y - this.py) < 1.8) {
				m.cd = m.boss ? 1.4 : 1.1;
				m.lungeT = LUNGE_TIME;
				this.hitPlayer(m);
			}
			for (const o of this.monsters) {
				if (o === m) continue;
				const ox = m.x - o.x;
				const oz = m.z - o.z;
				const od = Math.hypot(ox, oz);
				if (od > 0 && od < 0.45) {
					const push = (0.45 - od) * 0.5;
					const nx = m.x + (ox / od) * push;
					const nz = m.z + (oz / od) * push;
					if (!this.blocked(nx, nz, R_MON, m.y)) {
						m.x = nx;
						m.z = nz;
					}
				}
			}
			m.pulse -= dt;
			const sq = m.pulse > 0 ? 1 + m.pulse * 1.2 : 1;
			// a lamed creature stands low and limps; a broken arm leaves it lopsided
			const low = m.maimed?.includes('leg') ? 0.8 : 1;
			const moved = !!m.last && Math.hypot(m.x - m.last.x, m.z - m.last.z) > dt * 0.2;
			(m.last ??= { x: 0, z: 0 }).x = m.x;
			m.last.z = m.z;
			const pose = m.flyH > 0 || prefs.reducedMotion ? STILL : gait(m.phase, moved);
			m.lungeT = Math.max(0, (m.lungeT ?? 0) - dt);
			const reach = lunge(m.lungeT) * 0.28;
			const away = d || 1;
			m.sprite.material.rotation = pose.rot + (m.maimed?.includes('arm') ? 0.16 : 0) + (low < 1 && m.chasing ? Math.sin(m.phase) * 0.1 : 0);
			m.sprite.scale.set(m.size * m.girth.wide * (2 - sq) * pose.sx, m.size * m.girth.tall * sq * low * pose.sy, 1);
			m.sprite.position.set(m.x + ((this.px - m.x) / away) * reach, m.y + (m.size * sq * low) / 2 + pose.dy * m.size, m.z + ((this.pz - m.z) / away) * reach);
			if (m.flash > 0) m.sprite.material.color.setRGB(1, 0.35, 0.35);
			else m.sprite.material.color.setScalar(this.shade(d));
		}
	},

	updateProjectiles(this: Game, dt: number): void {
		for (const pr of this.projs.slice()) {
			pr.life -= dt;
			if (pr.bomb) pr.vy -= 9 * dt;
			pr.x += pr.vx * dt;
			pr.y += pr.vy * dt;
			pr.z += pr.vz * dt;
			pr.sprite.position.set(pr.x, pr.y, pr.z);
			let boom = pr.life <= 0 || isSolid(this.tileAt(pr.x, pr.z)) || pr.y < this.elevAt(pr.x, pr.z);
			// a foe's shot looks only for the player
			if (pr.from) {
				const struck = Math.hypot(this.px - pr.x, this.pz - pr.z) < 0.4 && Math.abs(this.py + 0.4 - pr.y) < 0.7;
				if (struck) this.hitPlayer(pr.from);
				if (struck || boom) {
					this.view.removeSprite(pr.sprite);
					this.projs.splice(this.projs.indexOf(pr), 1);
				}
				continue;
			}
			if (!boom) for (const m of this.monsters) if (Math.hypot(m.x - pr.x, m.z - pr.z) < 0.5 && Math.abs(m.y + m.size * 0.5 - pr.y) < 0.9) boom = true;
			if (boom) {
				this.explode(pr.x - pr.vx * dt * 0.5, pr.y, pr.z - pr.vz * dt * 0.5, pr);
				if (pr.bomb && Math.hypot(this.px - pr.x, this.pz - pr.z) < 1.6) {
					const hurt = Math.round(pr.dmg * 0.4);
					S.player.hp -= hurt;
					ui.hurt();
					ui.log(`Your own blast catches you for ${hurt}.`, 'bad');
					if (S.player.hp <= 0) this.die();
				}
				this.view.removeSprite(pr.sprite);
				this.projs.splice(this.projs.indexOf(pr), 1);
			}
		}
	},
};
