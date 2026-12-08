import { T } from '../types';
import type { Game } from '../game';

export const automapMethods = {
	// ---------- automap ----------
	drawMap(this: Game, c: HTMLCanvasElement, full: boolean): void {
		const g = c.getContext('2d')!;
		const m = this.map;
		g.fillStyle = '#000';
		g.fillRect(0, 0, c.width, c.height);
		const colors: Record<number, string> = {
			[T.FLOOR]: '#8a7e66',
			[T.BRIDGE]: '#b08650',
			[T.WALL]: '#3c3328',
			[T.SECRET_WALL]: '#3c3328',
			[T.DOOR]: '#b07a30',
			[T.LOCKED_DOOR]: '#d8b050',
			[T.PORTCULLIS]: '#788088',
			[T.LEVER]: '#e0c040',
			[T.TELEPORT]: '#a060f0',
			[T.TRAP]: '#b05040',
			[T.WATER]: '#2c68a0',
			[T.LAVA]: '#e04818',
			[T.ICE]: '#9ad0f0',
			[T.UP]: '#6ac26a',
			[T.DOWN]: '#d06a6a',
			[T.GRASS]: '#2e5a2a',
			[T.PATH]: '#a89870',
			[T.PLAZA]: '#c0b088',
			[T.ALLEY]: '#7c7058',
			[T.COLOSSUS]: '#4a3a2c',
			[T.RAIL]: '#c8c8d0',
			[T.BWALL]: '#6a5a4a',
			[T.BWALL2]: '#7c7872',
			[T.BWALL3]: '#7a5240',
			[T.CITY_WALL]: '#55524c',
			[T.BDOOR]: '#e0b040',
			[T.GATE]: '#d04040',
			[T.TREE]: '#18381a',
		};
		let ox = 0;
		let oy = 0;
		let sc: number;
		let x0 = 0;
		let y0 = 0;
		let x1 = m.w;
		let y1 = m.h;
		if (full) {
			sc = Math.floor(Math.min(c.width / m.w, c.height / m.h));
			ox = Math.floor((c.width - sc * m.w) / 2);
			oy = Math.floor((c.height - sc * m.h) / 2);
		} else {
			const half = this.miniHalf;
			sc = c.width / (half * 2 + 1);
			x0 = Math.floor(this.px) - half;
			y0 = Math.floor(this.pz) - half;
			x1 = x0 + half * 2 + 1;
			y1 = y0 + half * 2 + 1;
		}
		for (let y = Math.max(0, y0); y < Math.min(m.h, y1); y++)
			for (let x = Math.max(0, x0); x < Math.min(m.w, x1); x++) {
				if (!m.explored[y * m.w + x]) continue;
				g.fillStyle = colors[m.t[y * m.w + x]] ?? '#444';
				g.fillRect(ox + (x - x0) * sc, oy + (y - y0) * sc, Math.ceil(sc), Math.ceil(sc));
			}
		const cx = ox + (this.px - x0) * sc;
		const cy = oy + (this.pz - y0) * sc;
		g.save();
		g.translate(cx, cy);
		g.rotate(-this.yaw);
		g.fillStyle = '#ffe070';
		g.beginPath();
		g.moveTo(0, -sc * 0.9);
		g.lineTo(sc * 0.6, sc * 0.6);
		g.lineTo(-sc * 0.6, sc * 0.6);
		g.fill();
		g.restore();
		if (full) {
			g.fillStyle = '#e04040';
			for (const mo of this.monsters) {
				if (!m.explored[Math.floor(mo.z) * m.w + Math.floor(mo.x)]) continue;
				g.fillRect(ox + mo.x * sc - 1, oy + mo.z * sc - 1, 3, 3);
			}
		}
	},
};
