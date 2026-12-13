import { parleyScreen } from '../screens/parley';
import { SPEAKERS, foe } from '../persona';
// Fights beyond the exchange of blows: roles in a band, foes at each other's throats, traps,
// bombs and snares, and the turns a boss fight takes.
import { audio } from '../audio';
import { FALL_TIME, LUNGE_TIME } from '../feel';
import { bossPhase, feuds } from '../battle';
import { MONSTERS, POOLS } from '../monsters';
import { S } from '../state';
import { T } from '../types';
import { ui } from '../ui';
import { R_MON, type Monster } from './shared';
import type { Game } from '../game';

export const BOMB_PRICE = 35;
export const SNARE_PRICE = 20;

export const skirmishMethods = {
	/** a step toward (or, negative, away from) a point, stopped by walls */
	shift(this: Game, m: Monster, x: number, z: number, step: number): void {
		const d = Math.hypot(x - m.x, z - m.z);
		if (d < 0.01) return;
		const sx = ((x - m.x) / d) * step;
		const sz = ((z - m.z) / d) * step;
		if (!this.blocked(m.x + sx, m.z, R_MON, m.y)) m.x += sx;
		if (!this.blocked(m.x, m.z + sz, R_MON, m.y)) m.z += sz;
		m.y = this.elevAt(m.x, m.z) + m.flyH;
	},

	/** archers keep their distance and menders keep the others standing; true when that was their turn */
	playRole(this: Game, m: Monster, d: number, dt: number): boolean {
		if (!m.chasing) return false;
		if (m.role === 'archer') {
			if (d > 8 || !this.los(m.x, m.z, this.px, this.pz)) return false;
			if (d < 3.2) this.shift(m, this.px, this.pz, -m.speed * 0.8 * dt);
			if (m.cd <= 0 && d > 1.2) {
				m.cd = 2.4;
				m.lungeT = LUNGE_TIME;
				const y = m.y + m.size * 0.6;
				const v = 8 / Math.hypot(d, this.py + 0.4 - y);
				const sprite = this.view.sprite('frostbolt', 0.18);
				this.projs.push({ x: m.x, y, z: m.z, vx: (this.px - m.x) * v, vy: (this.py + 0.4 - y) * v, vz: (this.pz - m.z) * v, life: 1.6, dmg: 0, element: 'arcane', area: false, drain: false, arrow: true, from: m, sprite });
				audio.sfx('swing');
			}
			return d > 1.2;
		}
		if (m.role === 'healer') {
			m.mend = (m.mend ?? 2) - dt;
			const hurt = this.monsters.filter((o) => o !== m && o.hp < o.maxHp * 0.9 && !o.yielded && Math.hypot(o.x - m.x, o.z - m.z) < 7).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
			if (!hurt) return false;
			if (m.mend <= 0) {
				m.mend = 4;
				const heal = Math.max(2, Math.round(hurt.maxHp * 0.2));
				hurt.hp = Math.min(hurt.maxHp, hurt.hp + heal);
				this.spawnFloat(hurt.x, hurt.y + hurt.size + 0.2, hurt.z, `+${heal}`, 'good');
				ui.log(`${foe(m, true)} mends the ${hurt.name}.`, 'bad');
			}
			if (d < 4) this.shift(m, this.px, this.pz, -m.speed * 0.7 * dt);
			return d > 1.2;
		}
		return false;
	},

	/** damage with no hand of the player's in it: no spoils and no credit */
	maul(this: Game, m: Monster, dmg: number): void {
		m.hp -= dmg;
		m.flash = 0.14;
		m.pulse = 0.18;
		if (m.hp > 0) return;
		const i = this.monsters.indexOf(m);
		if (i >= 0) this.monsters.splice(i, 1);
		this.dying.push({ sprite: m.sprite, life: FALL_TIME, size: m.size });
		if (Math.hypot(m.x - this.px, m.z - this.pz) < 9) ui.log(`${foe(m, true)} falls without your help.`, 'info');
	},

	/** left to themselves, old enemies set on each other; true while at it */
	feudWith(this: Game, m: Monster, dt: number): boolean {
		if (this.map.kind !== 'dungeon' || m.chasing || m.pacified || m.boss) return false;
		const foe = this.monsters.find((o) => o !== m && !o.yielded && !o.boss && feuds(m.type, o.type) && Math.hypot(o.x - m.x, o.z - m.z) < 4.5 && this.los(m.x, m.z, o.x, o.z));
		if (!foe) return false;
		if (Math.hypot(foe.x - m.x, foe.z - m.z) > 0.8) this.shift(m, foe.x, foe.z, m.speed * 0.8 * dt);
		else if (m.cd <= 0) {
			m.cd = 1.3;
			this.maul(foe, m.dmg[0]);
		}
		return true;
	},

	/** a trap does not care whose foot is on it */
	underfoot(this: Game, m: Monster, dt: number): void {
		m.trapped = Math.max(0, (m.trapped ?? 0) - dt);
		// one that has not stirred may be standing there by design of the builders
		if (!m.chasing || m.flyH > 0 || m.trapped > 0 || this.tileAt(m.x, m.z) !== T.TRAP) return;
		m.trapped = 2.5;
		m.staggered = Math.max(m.staggered ?? 0, m.boss ? 0.6 : 1.6);
		const idx = Math.floor(m.z) * this.map.w + Math.floor(m.x);
		// your own snare is spent by what it catches
		if (this.snares.delete(idx)) {
			this.map.t[idx] = T.FLOOR;
			this.rebuild();
		}
		audio.sfx('trap');
		const dmg = Math.round(12 + S.player.lvl * 3);
		this.spawnFloat(m.x, m.y + m.size, m.z, `${dmg}`, 'gold');
		ui.log(`${foe(m, true)} blunders into a trap!`, 'good');
		this.hurtMonster(m, dmg);
	},

	rebuild(this: Game): void {
		this.view.build(this.map, this.wild?.climate ?? this.curSettlement().climate, S.worldSim.genre, S.stealth.extinguished);
	},

	setSnare(this: Game): void {
		const p = S.player;
		if (this.dead) return;
		if (!p.snares) return void ui.log('You carry no snares. The smithy sells them.', 'bad');
		if (this.map.kind !== 'dungeon' && this.map.kind !== 'wilderness') return void ui.log('Not here: someone would walk into it.', 'bad');
		const x = Math.floor(this.px - Math.sin(this.yaw) * 1.3);
		const z = Math.floor(this.pz - Math.cos(this.yaw) * 1.3);
		const idx = z * this.map.w + x;
		const k = this.map.t[idx];
		if (k !== T.FLOOR && k !== T.GRASS && k !== T.PATH) return void ui.log('No room for a snare there.', 'bad');
		p.snares--;
		this.snares.add(idx);
		this.map.t[idx] = T.TRAP;
		this.rebuild();
		audio.sfx('lock');
		ui.log(`You set a snare. Lead them over it, and mind your own step. (${p.snares} left)`, 'info');
		this.refreshHud();
	},

	throwBomb(this: Game): void {
		const p = S.player;
		if (this.dead || this.atkCd > 0) return;
		if (!p.bombs) return void ui.log('You carry no bombs. The smithy sells them.', 'bad');
		p.bombs--;
		this.atkCd = 0.8;
		const fx = -Math.sin(this.yaw) * Math.cos(this.pitch);
		const fz = -Math.cos(this.yaw) * Math.cos(this.pitch);
		const sprite = this.view.sprite('fireball', 0.22);
		this.projs.push({ x: this.px + fx * 0.4, y: this.py + 0.55, z: this.pz + fz * 0.4, vx: fx * 7, vy: Math.sin(this.pitch) * 7 + 2.4, vz: fz * 7, life: 2.5, dmg: 24 + p.lvl * 3, element: 'fire', area: true, drain: false, bomb: true, sprite });
		audio.sfx('swing');
		ui.log(`You lob a bomb. (${p.bombs} left)`, 'info');
		this.refreshHud();
	},

	/** returns true while the boss is winding up and holding its ground */
	bossFight(this: Game, m: Monster, d: number, dt: number): boolean {
		const phase = bossPhase(m.hp / m.maxHp);
		if (phase > (m.turn ?? 0)) {
			m.turn = phase;
			if (phase === 1) this.bossCalls(m);
			else {
				m.speed *= 1.3;
				m.dmg = [Math.round(m.dmg[0] * 1.2), Math.round(m.dmg[1] * 1.2)];
				ui.log(`${foe(m, true)} goes wild with its wounds!`, 'bad');
				audio.sfx('boom');
			}
		}
		const tg = m.telegraph;
		if (tg) {
			tg.timer -= dt;
			if (tg.timer > 0) return true;
			m.telegraph = undefined;
			m.cd = 1.2;
			const off = Math.atan2(this.pz - m.z, this.px - m.x) - (m.aim ?? 0);
			const caught = tg.kind === 'slam_ring' ? d < 2.6 : d < 5 && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 0.55;
			audio.sfx('boom');
			if (caught) this.hitPlayer(m);
			else ui.log(tg.kind === 'slam_ring' ? 'The shockwave stops short of you.' : 'The breath sweeps past you.', 'good');
			return false;
		}
		if (d < 4.5 && Math.random() < dt * (0.2 + phase * 0.12)) {
			const slam = d < 2 || Math.random() < 0.4;
			m.aim = Math.atan2(this.pz - m.z, this.px - m.x);
			m.telegraph = { kind: slam ? 'slam_ring' : 'breath_cone', label: slam ? 'SHOCKWAVE SLAM' : 'BREATH', timer: slam ? 1.3 : 1.45 };
			ui.log(slam ? `${foe(m, true)} heaves up for a SLAM — get clear!` : `${foe(m, true)} draws a breath — step aside!`, 'gold');
			return true;
		}
		return false;
	},

	/** the first turn: help arrives and the ground turns against you */
	bossCalls(this: Game, m: Monster): void {
		const theme = this.map.kind === 'dungeon' ? this.map.theme ?? 'crypt' : 'crypt';
		const pool = POOLS[theme as keyof typeof POOLS] ?? POOLS.crypt;
		const level = Math.max(0, S.player.lvl - 1);
		const open: [number, number][] = [];
		for (let dz = -3; dz <= 3; dz++) {
			for (let dx = -3; dx <= 3; dx++) {
				const x = Math.floor(m.x) + dx;
				const z = Math.floor(m.z) + dz;
				if (this.map.t[z * this.map.w + x] === T.FLOOR && Math.hypot(dx, dz) >= 2 && Math.hypot(x + 0.5 - this.px, z + 0.5 - this.pz) > 1.5) open.push([x, z]);
			}
		}
		const take = () => open.splice(Math.floor(Math.random() * open.length), 1)[0];
		const weak = pool.filter((id) => MONSTERS[id].minL <= level);
		for (let n = 0; n < 2 && open.length; n++) {
			const [x, z] = take();
			this.spawnMonster({ i: 0, kind: 'monster', x, y: z, type: weak[Math.floor(Math.random() * weak.length)] ?? pool[0], level }, `${m.key}:add${n}`, theme as never);
			this.monsters[this.monsters.length - 1].chasing = true;
		}
		if (this.map.kind === 'dungeon') {
			for (let n = 0; n < 5 && open.length; n++) {
				const [x, z] = take();
				this.map.t[z * this.map.w + x] = theme === 'fire' ? T.LAVA : T.TRAP;
			}
			this.rebuild();
		}
		ui.log(`${foe(m, true)} calls for help, and the floor ${theme === 'fire' ? 'splits with fire' : 'bristles with spikes'}!`, 'bad');
		audio.sfx('trap');
	},

	/** anyone who can think may be spoken to, in the middle of a fight or before it */
	findParley(this: Game): { label: string; run: () => void } | null {
		let best: (typeof this.monsters)[number] | null = null;
		let bd = 3.6;
		const fx = -Math.sin(this.yaw);
		const fz = -Math.cos(this.yaw);
		for (const o of this.monsters) {
			if (o.yielded || !SPEAKERS.has(o.type) || (o.sleeping ?? 0) > 0) continue;
			const d = Math.hypot(o.x - this.px, o.z - this.pz);
			if (d >= bd || (d > 1.2 && ((o.x - this.px) * fx + (o.z - this.pz) * fz) / d < 0.6)) continue;
			best = o;
			bd = d;
		}
		if (!best) return null;
		const m = best;
		return {
			label: `[E] Parley with ${m.name}`,
			run: () => {
				this.keys.clear();
				this.mouseDown = false;
				parleyScreen(m, MONSTERS[m.type]?.name ?? 'Foe', {
					leave: (o) => this.spare(o, false, true),
					calm: (o) => {
						o.chasing = false;
						o.pacified = true;
					},
					enrage: (o) => {
						o.chasing = true;
						o.pacified = false;
					},
				});
			},
		};
	},

	findYielded(this: Game): { label: string; run: () => void } | null {
		const m = this.monsters.find((o) => o.yielded && Math.hypot(o.x - this.px, o.z - this.pz) < 2.2);
		if (!m) return null;
		// facing them takes the ransom; looking down lets them go
		const mercy = this.pitch < -0.25;
		return { label: mercy ? `[E] Let ${foe(m)} go` : `[E] Take ${foe(m)}’s ransom (look down to let go)`, run: () => this.spare(m, !mercy) };
	},
};
