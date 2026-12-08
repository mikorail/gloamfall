// Airships plying the exported air routes, seen overhead wherever a route passes near.
import * as THREE from 'three';
import { RNG, hash } from './rng';
import type { OverworldData } from './types';
import { WILD_SCALE } from './wilderness';

interface Ship {
	group: THREE.Group;
	ax: number;
	az: number;
	dx: number;
	dz: number;
	len: number;
	/** fraction of the route nearest to the map */
	near: number;
	height: number;
	speed: number;
}

export class Airships {
	ships: Ship[] = [];
	private t = 0;
	private blob = new THREE.IcosahedronGeometry(0.5, 1);
	private box = new THREE.BoxGeometry(1, 1, 1);
	private mats = new Map<string, THREE.Material>();

	constructor(private scene: THREE.Scene) {}

	clear() {
		for (const s of this.ships) this.scene.remove(s.group);
		this.ships = [];
	}

	private part(g: THREE.Group, geo: THREE.BufferGeometry, color: string, x: number, y: number, sx: number, sy: number, sz: number) {
		let m = this.mats.get(color);
		if (!m) this.mats.set(color, (m = new THREE.MeshLambertMaterial({ color, fog: false })));
		const mesh = new THREE.Mesh(geo, m);
		mesh.position.set(x, y, 0);
		mesh.scale.set(sx, sy, sz);
		g.add(mesh);
	}

	/** originX/Z are the world tile coordinates of the map's tile (0,0) */
	show(world: OverworldData, originX: number, originZ: number, mapW: number, mapH: number) {
		this.clear();
		const midX = originX + mapW / 2;
		const midZ = originZ + mapH / 2;
		const places = new Map(world.settlements.map((s) => [s.id, s]));
		const passing = (world.air ?? [])
			.flatMap((route, i) => {
				const a = places.get(route.a);
				const b = places.get(route.b);
				if (!a || !b) return [];
				const ax = a.x * WILD_SCALE;
				const az = a.y * WILD_SCALE;
				const dx = b.x * WILD_SCALE - ax;
				const dz = b.y * WILD_SCALE - az;
				const len = Math.hypot(dx, dz);
				if (len < 1) return [];
				const near = Math.max(0, Math.min(1, ((midX - ax) * dx + (midZ - az) * dz) / (len * len)));
				const off = Math.hypot(ax + dx * near - midX, az + dz * near - midZ);
				return off < 320 ? [{ i, ax, az, dx, dz, len, near, off }] : [];
			})
			.sort((a, b) => a.off - b.off)
			.slice(0, 5);
		passing.forEach((p, n) => {
			const rng = new RNG(hash(world.seed, 'airship', p.i));
			const g = new THREE.Group();
			const hull = rng.pick(['#b8a488', '#8c9cb0', '#a85c48', '#6c8c6c']);
			this.part(g, this.blob, hull, 0, 0, 14, 5, 5);
			this.part(g, this.box, '#5c4434', 0, -3.2, 5, 1.4, 2);
			this.part(g, this.box, '#7c3830', -6.4, 0, 2.4, 4.6, 0.3);
			this.part(g, this.box, '#7c3830', -6.4, 0, 2.4, 0.3, 4.6);
			g.rotation.y = Math.atan2(-p.dz, p.dx);
			this.scene.add(g);
			this.ships.push({ group: g, ax: p.ax - originX, az: p.az - originZ, dx: p.dx, dz: p.dz, len: p.len, near: p.near, height: 34 + n * 7 + rng.range(0, 8), speed: rng.range(5, 9) });
		});
		this.update(0);
	}

	update(dt: number) {
		this.t += dt;
		this.ships.forEach((s, i) => {
			// each starts a little short of its closest approach, so it soon flies past
			const f = (((s.near + (this.t * s.speed - 60 - i * 70) / s.len) % 1) + 1) % 1;
			s.group.position.set(s.ax + s.dx * f, s.height + Math.sin(this.t * 0.4 + i) * 0.8, s.az + s.dz * f);
		});
	}
}
