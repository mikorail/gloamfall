import * as THREE from 'three';
import { prefs } from './audio';
import type { GenreId } from './limbs';
import { GENRE_CROWD_SPRITES } from './nms_gen';
import { folkKey, townCulture } from './folk';
import { procHumanoidTex } from './proc_assets';
import { S } from './state';
import { RNG, hash } from './rng';
import { spriteTex } from './sprites';
import { T, isSolid, type GameMap, type Settlement } from './types';
import { type NpcRole, townName } from './npc';

const ARCHETYPES = [
	'villager', 'villager2', 'merchant', 'banker', 'mage_npc', 'priest', 'guard',
	'tailor', 'tanner', 'bookseller', 'physician', 'farmer', 'miner', 'bard',
	'noble_m', 'noble_f', 'knight', 'ranger', 'monk', 'alchemist', 'elven_mage', 'dwarf_smith',
	'cyborg_npc', 'netrunner', 'corp_exec', 'street_samurai', 'cyber_guard',
	'steam_engineer', 'airship_captain', 'clockwork_guard',
	'wasteland_scav', 'raider_npc', 'vault_dweller',
	'solar_gardener', 'eco_architect',
	'gene_splicer', 'chitin_guard',
	'blood_hunter', 'void_scholar', 'cultist',
] as const;

export interface CrowdPerson {
	x: number;
	z: number;
	vx: number;
	vz: number;
	wait: number;
	scale: number;
	arch: number;
	nightOwl: boolean;
	seed: number;
	name: string;
}

/**
 * GPU-Instanced Crowd Engine: renders 100 to 1,000+ live walking citizens
 * in only 7 draw calls using camera-facing billboarded InstancedMeshes.
 */
export class CrowdSystem {
	group = new THREE.Group();
	people: CrowdPerson[] = [];
	/** share of the full crowd to put in the streets */
	density = 1;
	/** which drawing is the watch's: they walk at night and in foul weather */
	private guardArch = 6;
	private meshes: THREE.InstancedMesh[] = [];
	private geo = new THREE.PlaneGeometry(1, 1);
	private mats: THREE.MeshBasicMaterial[] = [];
	private dummyMat = new THREE.Matrix4();
	private dummyPos = new THREE.Vector3();
	private dummyQuat = new THREE.Quaternion();
	private dummyScale = new THREE.Vector3();
	private dummyEuler = new THREE.Euler();
	private col = new THREE.Color();

	constructor(scene: THREE.Scene) {
		scene.add(this.group);
		for (const name of ARCHETYPES) {
			this.mats.push(
				new THREE.MeshBasicMaterial({
					map: spriteTex(name),
					transparent: true,
					alphaTest: 0.1,
					side: THREE.DoubleSide,
				}),
			);
		}
	}

	clear() {
		for (const m of this.meshes) {
			this.group.remove(m);
			m.dispose();
		}
		this.meshes = [];
		this.people = [];
	}

	spawn(map: GameMap, settlement: Settlement, day: number, genre: GenreId = 'fantasy', taken: Set<string> = new Set()) {
		this.clear();
		const { w, h, t } = map;
		const spots: [number, number][] = [];
		for (let y = 2; y < h - 2; y++)
			for (let x = 2; x < w - 2; x++) {
				if (t[y * w + x] === T.PATH || t[y * w + x] === T.PLAZA || t[y * w + x] === T.ALLEY) spots.push([x, y]);
			}
		if (!spots.length) return;

		// Scale crowd realistically from settlement tier & population (up to 1,000+ in capitals!)
		const target = Math.round((settlement.kind === 'city'
				? Math.min(1000, Math.max(420, Math.floor(settlement.pop / 16)))
				: settlement.kind === 'town'
					? Math.min(320, Math.max(140, Math.floor(settlement.pop / 14)))
					: settlement.kind === 'keep'
						? Math.min(140, Math.max(70, Math.floor(settlement.pop / 12)))
						: Math.min(55, Math.max(20, Math.floor(settlement.pop / 14)))) * this.density);

		const rng = new RNG(hash('crowd', settlement.id, day, genre));
		// Combine handcrafted genre sprites + 16 hi-res 64x64 combinatorial procedural humanoid textures per town!
		const PROC_SLOTS = 32;
		const totalArchs = ARCHETYPES.length + PROC_SLOTS;
		while (this.mats.length > ARCHETYPES.length) {
			this.mats.pop()?.dispose();
		}
		// every figure is painted folk, except in worlds of the tech genres that were not imported
		const painted = !!S.world.importedFrom || ['fantasy', 'mythic', 'twilight'].includes(genre);
		this.guardArch = painted ? ARCHETYPES.length : 6;
		// the first painted slot is the watch
		const folk = Array.from({ length: PROC_SLOTS }, (_, p) => {
			const seed = hash(settlement.seed, 'crowd', p);
			return folkKey(townCulture(seed), p === 0 ? 'guard' : 'villager', seed);
		});
		for (let p = 0; p < PROC_SLOTS; p++) {
			this.mats.push(
				new THREE.MeshBasicMaterial({
					map: painted ? spriteTex(folk[p].name) : procHumanoidTex(hash(settlement.seed, genre, p), genre),
					transparent: true,
					alphaTest: 0.1,
					side: THREE.DoubleSide,
				}),
			);
		}
		const counts = new Array(totalArchs).fill(0);
		const genreNames = GENRE_CROWD_SPRITES[genre] ?? GENRE_CROWD_SPRITES.fantasy;
		const genreIndices = genreNames.map((n) => ARCHETYPES.indexOf(n as (typeof ARCHETYPES)[number])).filter((i) => i >= 0);

		for (let i = 0; i < target; i++) {
			const [sx, sz] = rng.pick(spots);
			let arch = 0;
			if (painted) {
				arch = rng.chance(settlement.kind === 'keep' ? 0.45 : 0.06) ? this.guardArch : ARCHETYPES.length + rng.int(1, PROC_SLOTS - 1);
			} else if (genreIndices.length > 0) {
				arch = rng.pick(genreIndices);
			}
			counts[arch]++;
			const ang = rng.next() * Math.PI * 2;
			const sp = 0.65 + rng.next() * 0.55;
			this.people.push({
				name: townName(`${settlement.id}:crowd:${i}`, taken),
				x: sx + 0.15 + rng.next() * 0.7,
				z: sz + 0.15 + rng.next() * 0.7,
				vx: Math.cos(ang) * sp,
				vz: Math.sin(ang) * sp,
				wait: rng.next() * 3,
				scale: (0.74 + rng.next() * 0.24) * (painted ? folk[arch - ARCHETYPES.length].tall : 1),
				arch,
				nightOwl: arch === this.guardArch || (settlement.kind === 'city' && i % 5 === 0) || (settlement.kind === 'town' && i % 7 === 0),
				seed: hash(settlement.id, i),
			});
		}

		// Create 1 InstancedMesh per archetype
		for (let a = 0; a < totalArchs; a++) {
			const cap = Math.max(1, counts[a]);
			const im = new THREE.InstancedMesh(this.geo, this.mats[a], cap);
			im.frustumCulled = false;
			im.count = 0;
			this.group.add(im);
			this.meshes.push(im);
		}
	}

	update(dt: number, map: GameMap, px: number, pz: number, camYaw: number, hour: number, shelter: boolean, daylight: number, bright: number) {
		if (!this.people.length) return;
		const isLateNight = hour < 5 || hour >= 23;
		const { w, h, t } = map;
		const solidAt = (x: number, z: number) => {
			const tx = Math.floor(x);
			const ty = Math.floor(z);
			if (tx < 1 || ty < 1 || tx >= w - 1 || ty >= h - 1) return true;
			return isSolid(t[ty * w + tx]);
		};

		const idxByArch = new Array(this.meshes.length).fill(0);
		this.dummyEuler.set(0, camYaw, 0);
		this.dummyQuat.setFromEuler(this.dummyEuler);
		const shade = Math.max(0.35, Math.min(1, (0.45 + daylight * 0.55) * bright));
		this.col.setScalar(shade);

		for (let i = 0; i < this.people.length; i++) {
			const p = this.people[i];
			const hidden = (isLateNight && !p.nightOwl) || (shelter && p.arch !== this.guardArch);
			if (hidden) continue;

			// Lightweight movement update
			if (p.wait > 0) {
				p.wait -= dt;
			} else {
				const nx = p.x + p.vx * dt;
				const nz = p.z + p.vz * dt;
				if (solidAt(nx, nz)) {
					const ang = Math.atan2(p.vz, p.vx) + Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
					const sp = Math.hypot(p.vx, p.vz) || 0.8;
					p.vx = Math.cos(ang) * sp;
					p.vz = Math.sin(ang) * sp;
					p.wait = 0.2 + Math.random() * 1.2;
				} else {
					p.x = nx;
					p.z = nz;
					if (Math.random() < dt * 0.15) p.wait = 0.6 + Math.random() * 2.5;
				}
			}

			// Distance cull beyond 54m for crisp FPS
			if (Math.abs(p.x - px) > 54 || Math.abs(p.z - pz) > 54) continue;
			// nor anyone close enough to fill the whole view
			if (Math.hypot(p.x - px, p.z - pz) < 1.15) continue;

			const im = this.meshes[p.arch];
			const slot = idxByArch[p.arch]++;
			const ground = map.elev?.[Math.floor(p.z) * w + Math.floor(p.x)] ?? 0;
			const bob = p.wait > 0 || prefs.reducedMotion ? 0 : Math.abs(Math.sin(performance.now() * 0.009 + p.seed)) * 0.035;
			this.dummyPos.set(p.x, ground + p.scale * 0.5 + bob, p.z);
			this.dummyScale.set(p.scale, p.scale, 1);
			this.dummyMat.compose(this.dummyPos, this.dummyQuat, this.dummyScale);
			im.setMatrixAt(slot, this.dummyMat);
		}

		for (let a = 0; a < this.meshes.length; a++) {
			const im = this.meshes[a];
			im.count = idxByArch[a];
			im.instanceMatrix.needsUpdate = true;
			this.mats[a].color.copy(this.col);
		}
	}

	/** the people out and about within `range`, for overheard talk */
	around(px: number, pz: number, range: number, hour: number, shelter: boolean): { person: CrowdPerson; guard: boolean }[] {
		const isLateNight = hour < 5 || hour >= 23;
		return this.people
			.filter((p) => !((isLateNight && !p.nightOwl) || (shelter && p.arch !== this.guardArch)) && Math.abs(p.x - px) < range && Math.abs(p.z - pz) < range)
			.map((person) => ({ person, guard: person.arch === this.guardArch }));
	}

	/** Find nearest crowd citizen in front of the player so anyone in the crowd is talkable */
	findNearest(px: number, pz: number, yaw: number, hour: number, shelter: boolean): { name: string; role: NpcRole; id: string; x: number; z: number; face?: CanvasImageSource } | null {
		const fx = -Math.sin(yaw);
		const fz = -Math.cos(yaw);
		const isLateNight = hour < 5 || hour >= 23;
		let best: CrowdPerson | null = null;
		let bd = 2.4;
		for (const p of this.people) {
			if ((isLateNight && !p.nightOwl) || (shelter && p.arch !== this.guardArch)) continue;
			const dx = p.x - px;
			const dz = p.z - pz;
			const d = Math.hypot(dx, dz);
			if (d >= bd || d < 0.01) continue;
			if (d > 1.1 && Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / d))) > 0.85) continue;
			bd = d;
			best = p;
		}
		if (!best) return null;
		const role: NpcRole = best.arch === this.guardArch ? 'guard' : best.arch === 2 || best.seed % 9 === 0 ? 'patron' : 'villager';
		return { name: role === 'guard' ? `Watchman ${best.name}` : best.name, role, id: `crowd:${best.name}`, x: best.x, z: best.z, face: this.mats[best.arch].map?.image as CanvasImageSource | undefined };
	}
}
