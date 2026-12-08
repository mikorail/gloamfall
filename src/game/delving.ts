// Rune puzzles, old inscriptions and the hollows inside giants.
import { audio } from '../audio';
import { randomLoot } from '../items';
import { RNG, hash } from '../rng';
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

	findDelving(this: Game): { label: string; run: () => void } | null {
		if (this.map.kind !== 'dungeon' && S.loc.kind !== 'dungeon') return this.findGiant();
		if (S.loc.kind !== 'dungeon' || !this.floor) return null;
		const { id, floor } = S.loc;
		const fx = this.px - Math.sin(this.yaw) * 1.1;
		const fz = this.pz - Math.cos(this.yaw) * 1.1;
		const at = Math.floor(fz) * this.map.w + Math.floor(fx);
		const puzzle = this.floor.puzzle;
		const stone = puzzle ? puzzle.stones.indexOf(at) : -1;
		if (puzzle && stone >= 0) {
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
