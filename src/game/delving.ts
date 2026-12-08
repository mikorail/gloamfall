// Rune puzzles, old inscriptions and the hollows inside giants.
import { audio } from '../audio';
import { randomLoot } from '../items';
import { RNG, hash } from '../rng';
import { folkKey, townCulture } from '../folk';
import { recordDeed } from '../worldlife';
import { pastOf } from '../ruins';
import { S, dstate, save } from '../state';
import { T, type DungeonDef, type Theme } from '../types';
import { ui } from '../ui';
import { maxHp } from '../player';
import type { Game } from '../game';

export const delvingMethods = {
	/** opens the puzzle's hoard; `fresh` when it has just been solved */
	rewardPuzzle(this: Game, fresh: boolean): void {
		const puzzle = this.floor?.puzzle;
		if (!puzzle || S.loc.kind !== 'dungeon') return;
		const { id, floor } = S.loc;
		const { x, y } = puzzle.chest;
		const key = `p:${floor}`;
		const level = (S.world.dungeons.find((d) => d.id === id)?.diff ?? 2) + 2;
		this.spawnChest(x + 0.5, this.elevAt(x + 0.5, y + 0.5), y + 0.5, key, level, dstate(id).opened.includes(key), hash(id, floor, 'puzzle'), undefined, false);
		if (fresh) {
			dstate(id).opened.push(`puzzle:${floor}`);
			audio.sfx('grace');
			ui.log('The stones fall silent. Something rises from the floor.', 'gold');
			save();
		}
	},

	placeCaptive(this: Game): void {
		this.captive = null;
		this.laden.clear();
		const at = this.floor?.captive;
		if (!at || S.loc.kind !== 'dungeon' || dstate(S.loc.id).opened.includes(`captive:${S.loc.floor}`)) return;
		const seed = hash(S.loc.id, S.loc.floor, 'captive');
		const sprite = this.view.sprite(folkKey(townCulture(seed), 'villager', seed).name, 0.8);
		const y = this.elevAt(at.x + 0.5, at.y + 0.5);
		sprite.position.set(at.x + 0.5, y + 0.34, at.y + 0.5);
		this.captive = { x: at.x + 0.5, z: at.y + 0.5, sprite };
	},

	/** plates held down, and roofs coming in */
	tickDelve(this: Game, dt: number): void {
		const fd = this.floor;
		if (!fd || S.loc.kind !== 'dungeon' || this.map.kind !== 'dungeon') return;
		const puzzle = fd.puzzle;
		if (puzzle?.kind === 'plates' && !dstate(S.loc.id).opened.includes(`puzzle:${S.loc.floor}`)) {
			const w = this.map.w;
			const on = (idx: number, x: number, z: number) => Math.floor(z) * w + Math.floor(x) === idx;
			if (puzzle.stones.every((i) => this.laden.has(i) || on(i, this.px, this.pz) || this.monsters.some((m) => m.flyH <= 0 && on(i, m.x, m.z)))) this.rewardPuzzle(true);
		}
		if (fd.shape !== 'collapsing') return;
		const fall = (this.rockfall ??= { x: 0, z: 0, wait: 9, armed: false });
		fall.wait -= dt;
		if (fall.wait > 0) return;
		if (!fall.armed) {
			Object.assign(fall, { x: this.px, z: this.pz, wait: 1.4, armed: true });
			audio.sfx('trap');
			ui.log('Grit trickles from above — move!', 'gold');
			return;
		}
		audio.sfx('boom');
		const dmg = 8 + S.player.lvl * 2;
		for (const m of this.monsters.slice()) if (Math.hypot(m.x - fall.x, m.z - fall.z) < 1.3) this.maul(m, dmg * 2);
		if (Math.hypot(this.px - fall.x, this.pz - fall.z) < 1.1) {
			S.player.hp -= dmg;
			ui.hurt();
			ui.log(`Stone comes down on you for ${dmg}.`, 'bad');
			this.refreshHud();
			if (S.player.hp <= 0) this.die();
		} else ui.log('A slab of the roof crashes down behind you.', 'info');
		Object.assign(fall, { wait: 7 + Math.random() * 7, armed: false });
	},

	findDelving(this: Game): { label: string; run: () => void } | null {
		if (this.map.kind !== 'dungeon' && S.loc.kind !== 'dungeon') return this.findGiant();
		if (S.loc.kind !== 'dungeon' || !this.floor) return null;
		const { id, floor } = S.loc;
		const fx = this.px - Math.sin(this.yaw) * 1.1;
		const fz = this.pz - Math.cos(this.yaw) * 1.1;
		const at = Math.floor(fz) * this.map.w + Math.floor(fx);
		const puzzle = this.floor.puzzle;
		const stone = puzzle ? puzzle.stones.indexOf(at) : -1;
		if (puzzle && stone >= 0 && puzzle.kind === 'lights') {
			if (dstate(id).opened.includes(`puzzle:${floor}`)) return { label: 'The crystals burn steady', run: () => {} };
			return {
				label: `[E] Turn the ${['first', 'second', 'third'][stone]} crystal (${this.lit.map((on) => (on ? '●' : '○')).join(' ')})`,
				run: () => {
					this.lit[stone] = !this.lit[stone];
					if (stone < 2) this.lit[stone + 1] = !this.lit[stone + 1];
					audio.sfx('skillup');
					ui.log(`The light moves: ${this.lit.map((on) => (on ? '●' : '○')).join(' ')}`, 'info');
					if (this.lit.every(Boolean)) this.rewardPuzzle(true);
				},
			};
		}
		if (puzzle && stone >= 0 && puzzle.kind === 'runes') {
			const solved = dstate(id).opened.includes(`puzzle:${floor}`);
			const marks = puzzle.marks[stone];
			return {
				label: solved ? 'The rune stone sleeps' : `[E] Touch the stone bearing ${marks} mark${marks > 1 ? 's' : ''}`,
				run: () => {
					if (solved || dstate(id).opened.includes(`puzzle:${floor}`)) return;
					if (marks === this.runes + 1) {
						this.runes++;
						audio.sfx('skillup');
						if (this.runes === 3) this.rewardPuzzle(true);
						else ui.log('The stone wakes and hums. One mark, then two, then three…', 'info');
					} else {
						this.runes = 0;
						const hurt = Math.max(2, Math.round(maxHp(S.player) * 0.12));
						S.player.hp = Math.max(1, S.player.hp - hurt);
						audio.sfx('hurt');
						ui.log(`The stones reject you. (-${hurt} HP) Wake the least marked first.`, 'bad');
						this.refreshHud();
					}
				},
			};
		}
		if (puzzle?.kind === 'plates' && !dstate(id).opened.includes(`puzzle:${floor}`)) {
			const on = puzzle.stones.indexOf(at);
			const load = S.player.inv.filter((i) => i.weight >= 3 && !i.fav && i.kind !== 'relic').sort((a, b) => a.value - b.value)[0];
			if (on >= 0 && !this.laden.has(at)) {
				return {
					label: load ? `[E] Leave your ${load.name} on the plate` : 'The plate wants something heavy on it (3kg), or someone',
					run: () => {
						if (!load) return;
						S.player.inv.splice(S.player.inv.indexOf(load), 1);
						this.laden.add(at);
						audio.sfx('lock');
						ui.log('The plate sinks and stays. Is there another?', 'info');
						this.refreshHud();
					},
				};
			}
		}
		const faced = Math.floor(fz) * this.map.w + Math.floor(fx);
		if (this.floor.shaft === faced) {
			return { label: '[E] Climb down the shaft (two floors)', run: () => { audio.sfx('stairs'); this.loadDungeon(id, floor + 2, 'top'); ui.log('You let yourself down the old rope.', 'info'); } };
		}
		const captive = this.captive;
		if (captive && Math.hypot(captive.x - this.px, captive.z - this.pz) < 2) {
			return {
				label: '[E] Cut the captive loose',
				run: () => {
					const town = this.curSettlement();
					const gold = 30 + S.player.lvl * 12;
					dstate(id).opened.push(`captive:${floor}`);
					this.view.removeSprite(captive.sprite);
					this.captive = null;
					S.player.gold += gold;
					S.society.regionRep[town.region] = (S.society.regionRep[town.region] ?? 0) + 4;
					recordDeed(town.id, 'brought a captive home from the dark', 3);
					audio.sfx('coin');
					ui.log(`“I thought I would die down here.” They press ${gold}g on you and make for the stairs. (+4 standing)`, 'good');
					this.refreshHud();
					save();
				},
			};
		}
		if (this.tileAt(fx, fz) === T.STATUE) {
			const past = pastOf(S.world.dungeons.find((d) => d.id === id)!);
			if (!past.length) return null;
			return { label: '[E] Read the inscription', run: () => ui.log(past[hash(id, at) % past.length], 'info') };
		}
		return null;
	},

	/** a giant tree or crag can be entered where its side meets the ground */
	findGiant(this: Game): { label: string; run: () => void } | null {
		const wild = this.wild;
		if (this.map.kind !== 'wilderness' || !wild || this.wildLayer) return null;
		const giant = wild.giants?.find((g) => Math.hypot(g.x - this.px, g.z - this.pz) < g.r + 1.5);
		if (!giant) return null;
		const kind = String(giant.kind);
		const living = /tree|fung|cap|bloom|root|shroom/.test(kind);
		const icy = /ice|frost|glacier/.test(kind);
		const wx = wild.ox + giant.x;
		const wz = wild.oz + giant.z;
		const name = living ? 'the hollow trunk' : icy ? 'the hollow berg' : 'the hollow crag';
		return {
			label: `[E] Enter ${name}`,
			run: () => {
				const theme: Theme = living ? 'cave' : icy ? 'ice' : 'ruin';
				const rng = new RNG(giant.seed);
				const def: DungeonDef = {
					id: `giant_${Math.round(wx)}_${Math.round(wz)}`,
					name: `${name[0].toUpperCase()}${name.slice(1)}`,
					theme,
					diff: rng.int(1, 4),
					floors: rng.int(1, 2),
					blurb: `The inside of a giant ${kind}.`,
					x: Math.floor(wx / 64),
					y: Math.floor(wz / 64),
					// come out where you went in, just clear of the flank
					wildExit: { x: this.wild!.ox + this.px, z: this.wild!.oz + this.pz },
				};
				this.enterCustomDungeon(def);
			},
		};
	},
};
