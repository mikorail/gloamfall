import { ViewModel } from './viewmodel';
import { prefs } from './audio';
import { Fx3d } from './fx3d';
import { Atlas } from './atlas';
import { QUALITY, type Quality } from './quality';
import { SEASON_TINT, feelsSeasons } from './seasons';
import type { Season } from './culture';
import * as THREE from 'three';
import type { GenreId } from './limbs';
import { VIEW_LINES, pixelLook } from './pixel';
import { GENRE_PROFILES } from './multigenre';
import { procFacadeTex } from './proc_assets';
import { THEME_TEX, archCivic, archDoors, archRoofs, archWalls, tex } from './tex';
import { cutoutTex, spriteTex } from './sprites';
import { FLORA_READY, ROCKS_READY, floraName, paintedPlant, paintedStone, paintedTree } from './flora';
import { treeAt, type Genome, type PartShape, type Species } from './genesis';
import { PALETTES } from './looks';
import { hash } from './rng';
import { buildScenery, sceneryMaterial, type Vista } from './scenery';
import { dressSky, makeSky, paintSky, skyPath } from './sky';
import { skyAt, skyFor, type Sky } from './skies';
import { WeatherFx } from './weatherfx';
import { GodRays } from './godrays';
import type { WeatherLook } from './weather';
import { waterField, waterGeometry, waterMaterial, type WaterField } from './water';
import { T, isSolid, type Climate, type GameMap } from './types';

/** towns are small and seen across: wider blocks mean far fewer draws there */
const chunkFor = (kind: GameMap['kind']) => (kind === 'town' ? 32 : 16);

/** the doors of ordinary houses */
const DOORS = ['door', 'door_2', 'door_3'];
const WASHES = [0xffffff, 0xfff0d8, 0xd8e8ff, 0xf4d4cc, 0xdcecc8, 0xd8cbb8, 0xffe0b0, 0xc8d8d4, 0xe4d4f0];

export class View {
	renderer: THREE.WebGLRenderer;
	scene = new THREE.Scene();
	camera: THREE.PerspectiveCamera;
	readonly hands = new ViewModel();
	/** set by the game each frame; null when no hands should show */
	handsState: { moving: number; blocking: boolean } | null = null;
	torch = new THREE.PointLight(0xffa860, 7, 18, 2);
	ambient = new THREE.AmbientLight(0xffffff, 0.5);
	sun = new THREE.DirectionalLight(0xfff2d0, 0);
	statics = new THREE.Group();
	private tmpColor = new THREE.Color();
	private lowBall = new THREE.IcosahedronGeometry(0.5, 0);
	private lowCyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 5, 1, true);
	private lowCone = new THREE.ConeGeometry(0.5, 1, 5);
	private lowDome = new THREE.SphereGeometry(0.5, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
	bright = 1;
	isTown = false;
	/** layer of the town being shown; set by the game before build() */
	layer: 'deep' | 'sky' | 'sea' | undefined;
	/** landscape around the next town or wilderness build; set by the game */
	vista: Vista | undefined;
	/** tiles whose fruit has been taken, as "x,y" */
	picked = new Set<string>();
	/** plant and stone species for the next open-air build; set by the game */
	genome: Genome | undefined;
	/** which way the land falls at a world position, so rivers run downhill; set by the game for the wilderness */
	downhill: ((wx: number, wz: number) => [number, number]) | undefined;
	/** current and bank distance of the water in the area last built */
	water: WaterField | null = null;
	private waterMat = waterMaterial();
	private waterMeshes: THREE.Mesh[] = [];
	hour = 12;
	day = 1;
	cloudCover = 0.35;
	private sky = makeSky();
	/** the sky hanging over this place today */
	skyStyle: Sky | null = null;
	/** a sky chosen by number from the debug console */
	skyPick: number | null = null;
	/** the world, and the patch of country the player is in */
	skyWhere = { seed: 1, region: '' };
	/** what the weather is doing now, or null indoors and below ground */
	weather: WeatherLook | null = null;
	readonly wfx = new WeatherFx();
	private rays = new GodRays();
	private rayCol = new THREE.Color();
	private rayK = 0;
	/** clear-day haze distances for this map, and the weather's share of them as it eases in */
	private fogBase: [number, number] = [34, 135];
	private haze = { near: 1, far: 1, mix: 0, veil: 0, col: new THREE.Color(0x9098a0) };
	private lastT = 0;
	private viewSize = new THREE.Vector2();
	private sceneryMat = sceneryMaterial();
	private scenery: THREE.Mesh | null = null;
	private builtVista: Vista | undefined;
	daylight = 1;
	climate: Climate = 'temperate';
	genre: GenreId = 'fantasy';
	worldPhase: 'normal' | 'dusk' | 'bloodMoon' | 'eclipse' = 'normal';
	leanOffset = 0;
	lightBoost = 0;
	private ambBase = 0.5;
	private torchBase = 7;
	private box = new THREE.BoxGeometry(1, 1, 1);
	private plane = new THREE.PlaneGeometry(1, 1);
	private cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 12);
	private hex = new THREE.CylinderGeometry(0.56, 0.56, 1, 6);
	private tri = new THREE.CylinderGeometry(0.62, 0.62, 1, 3);
	private cone = new THREE.ConeGeometry(0.64, 1, 8);
	private pyr = new THREE.ConeGeometry(0.72, 1, 4);
	private dome = new THREE.SphereGeometry(0.56, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
	private sphere = new THREE.IcosahedronGeometry(0.56, 1);
	private oct = new THREE.OctahedronGeometry(0.52, 0);
	private atlas = new Atlas();
	/** per-block copies of the shared shapes, carrying each instance's atlas slot */
	private cellGeos: THREE.BufferGeometry[] = [];
	private frames = 0;
	private meshes: THREE.InstancedMesh[] = [];
	/** painted props standing about the place, rebuilt with the level */
	private props: THREE.Sprite[] = [];
	/** one material per prop painting, shared by every copy */
	private propMats = new Map<string, THREE.SpriteMaterial>();
	private ceiling: THREE.Mesh | null = null;
	// Milestone #25: Pooled 3D dynamic PointLights for nearest lit torches/campfires/Graces
	private dynLights: THREE.PointLight[] = [];
	/** shadows and specks */
	fx3d: Fx3d;
	private lightSpots: { x: number; y: number; z: number; col: number }[] = [];

	constructor(canvas: HTMLCanvasElement) {
		this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
		this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 1100);
		this.fx3d = new Fx3d(this.scene);
		this.camera.rotation.order = 'YXZ';
		this.scene.add(this.sky, this.wfx.group);
		this.scene.add(this.statics, this.torch, this.ambient, this.sun, this.sun.target);
		for (let i = 0; i < 4; i++) {
			const pl = new THREE.PointLight(0xffaa55, 0, 9, 2);
			this.scene.add(pl);
			this.dynLights.push(pl);
		}
		this.sun.position.set(0.4, 1, 0.3);
		this.resize();
		window.addEventListener('resize', () => this.resize());
	}

	setFov(fov: number) {
		this.camera.fov = fov;
		this.camera.updateProjectionMatrix();
	}

	resize() {
		const w = window.innerWidth;
		const h = window.innerHeight;
		const dense = Math.min(window.devicePixelRatio, 1);
		this.renderer.setPixelRatio((pixelLook() ? Math.min(dense, VIEW_LINES / h) : dense) * this.preset.pixels);
		this.renderer.domElement.style.imageRendering = pixelLook() ? 'pixelated' : 'auto';
		this.renderer.setSize(w, h, false);
		this.camera.aspect = w / h;
		this.camera.updateProjectionMatrix();
	}

	private surface(name: string): THREE.CanvasTexture {
		if (name.startsWith('cut:')) return cutoutTex(name);
		return name.startsWith('pf:')
			? procFacadeTex(Number(name.split(':')[2] ?? 0), (name.split(':')[1] as GenreId) || 'fantasy')
			: tex(name);
	}

	project(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
		const v = new THREE.Vector3(x, y, z).project(this.camera);
		return {
			x: ((v.x + 1) / 2) * window.innerWidth,
			y: ((-v.y + 1) / 2) * window.innerHeight,
			visible: v.z > 0 && v.z < 1,
		};
	}

	preset: (typeof QUALITY)[Quality] = QUALITY.high;

	setQuality(q: Quality) {
		this.preset = QUALITY[q];
		this.resize();
	}

	/** how far a person can be made out */
	get reach() {
		return 70 * this.preset.view;
	}

	/** the time of year, which colours growing things */
	season: Season = 'Spring';

	/** doused lights, remembered so that a rebuild after a door or a lever keeps them dark */
	private snuffed: Record<string, boolean> = {};

	build(map: GameMap, climate: Climate = 'temperate', genre: GenreId = this.genre, extinguished: Record<string, boolean> = this.snuffed) {
		this.snuffed = extinguished;
		// where the map sits in the wider country, so each place keeps its looks when the window moves
		const wox = map.origin ? map.origin.x + 65536 : 0;
		const woz = map.origin ? map.origin.z + 65536 : 0;
		this.climate = climate;
		const CHUNK = chunkFor(map.kind);
		this.genre = genre;
		const gp = GENRE_PROFILES[genre] ?? GENRE_PROFILES.fantasy;
		const useGenreTown = genre !== 'fantasy' && genre !== 'mythic' && (map.kind === 'town' || map.kind === 'wilderness');
		const open = map.kind === 'town' || map.kind === 'wilderness' || map.kind === 'mega';
		const vista = open ? this.vista : undefined;
		const pal = vista && !vista.layer ? PALETTES[vista.look] : undefined;
		// rebuilt only when the surroundings change, not when a door opens
		if (vista !== this.builtVista) {
			if (this.scenery) {
				this.scene.remove(this.scenery);
				// painted far-off cards hang under the mesh; their materials are shared and kept
				this.scenery.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
				this.scenery = null;
			}
			if (vista && this.preset.skyline) {
				this.scenery = buildScenery(vista, this.sceneryMat);
				this.scene.add(this.scenery);
			}
			this.builtVista = vista;
		}
		this.sky.visible = false;
		for (const m of this.meshes) {
			this.statics.remove(m);
			m.dispose();
		}
		this.meshes = [];
		for (const p of this.props) this.scene.remove(p);
		this.props = [];
		this.lightSpots = [];
		if (this.ceiling) {
			this.statics.remove(this.ceiling);
			this.ceiling.geometry.dispose();
			const cm = this.ceiling.material as THREE.MeshLambertMaterial;
			cm.map?.dispose();
			cm.dispose();
			this.ceiling = null;
		}
		for (const g of this.cellGeos) g.dispose();
		this.cellGeos = [];
		for (const m of this.waterMeshes) {
			this.statics.remove(m);
			m.geometry.dispose();
		}
		this.waterMeshes = [];
		this.atlas.trim();
		const outdoor = map.kind === 'town' || map.kind === 'wild' || map.kind === 'wilderness' || map.kind === 'sky' || map.kind === 'arena' || map.kind === 'ship' || map.kind === 'mega';
		const th = outdoor ? null : map.roomTex ?? THEME_TEX[map.theme as keyof typeof THEME_TEX];
		const { w, h, t, elev, ceil } = map;
		const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? T.WALL : t[y * w + x]);

		// one block per area, shape and atlas page: which picture each instance wears travels with it
		const buckets = new Map<string, { page: number; geo: THREE.BufferGeometry; mats: THREE.Matrix4[]; cols: THREE.Color[]; cells: number[]; cx: number; cy: number }>();
		const tileTint = (x: number, y: number, spread = 0.1) => {
			const n = ((((x + wox) * 374761393 + (y + woz) * 668265263) ^ 0x5bf03635) >>> 0) / 4294967296;
			const v = 1 - spread * 0.5 + n * spread;
			return new THREE.Color(v, v, v);
		};
		const turning = open && !this.layer && feelsSeasons(climate);
		const geoId = (geo: THREE.BufferGeometry) =>
			geo === this.box
				? 'b'
				: geo === this.plane
					? 'p'
					: geo === this.cyl
						? 'cy'
						: geo === this.hex
							? 'hx'
							: geo === this.tri
								? 'tr'
								: geo === this.cone
									? 'cn'
									: geo === this.pyr
										? 'py'
										: geo === this.dome
											? 'dm'
											: geo === this.sphere
												? 'sp'
												: geo === this.oct
											? 'oc'
											: geo.uuid;
		const add = (name: string, geo: THREE.BufferGeometry, m: THREE.Matrix4, x: number, y: number, tintSpread = 0.08, paint?: number) => {
			const cx = Math.floor(x / CHUNK);
			const cy = Math.floor(y / CHUNK);
			const slot = this.atlas.slot(name, () => this.surface(name));
			const key = `${cx},${cy}:${slot.page}:${geoId(geo)}`;
			let b = buckets.get(key);
			if (!b) buckets.set(key, (b = { page: slot.page, geo, mats: [], cols: [], cells: [], cx, cy }));
			b.mats.push(m);
			b.cells.push(slot.u, slot.v);
			const col = tileTint(x, y, tintSpread);
			if (paint !== undefined) col.multiply(this.tmpColor.setHex(paint));
			if (turning && (name === groundTex || name === treeTex || name === 'flora' || name === 'hedge' || name.startsWith('cut:spr_crown') || name.startsWith('cut:spr_plant'))) col.multiply(this.tmpColor.setHex(SEASON_TINT[this.season]));
			if (cultureRoof && name.startsWith('nbtex:roof')) col.multiply(cultureRoof);
			if (cultureAccent && (name === 'banner' || name === 'stall')) col.multiply(cultureAccent);
			if (pal) {
				if (name === groundTex) col.multiply(lookGround);
				else if (name === treeTex) col.multiply(lookLeaf);
			}
			b.cols.push(col);
		};
		const flatAt = (x: number, y: number, ey: number) =>
			new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5, ey, y + 0.5), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(1, 1, 1));
		const solidAt = (x: number, y: number, baseY: number, sx: number, sy: number, sz: number) =>
			new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5, baseY + sy / 2, y + 0.5), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));

		const addFloor = (name: string, x: number, y: number, ey: number, spread = 0.08) => {
			if (ey > 0.01) {
				add(name, this.box, solidAt(x, y, 0, 1, ey, 1), x, y, spread);
			} else {
				add(name, this.plane, flatAt(x, y, ey), x, y, spread);
			}
		};

		const layer = open ? this.layer : undefined;
		const groundTex =
			layer === 'deep'
				? 'f_cave'
				: layer === 'sea'
					? 'sand_dune'
					: climate === 'frost'
				? 'ice'
				: climate === 'moor'
					? 'grass_moor'
					: climate === 'highland'
						? 'grass_highland'
						: climate === 'ash'
							? 'ash_ground'
							: climate === 'mire'
								? 'mire_mud'
								: climate === 'desert'
									? 'sand_dune'
									: 'grass';
		const treeTex =
			layer === 'deep' || layer === 'sea'
				? 'crystal'
				: climate === 'frost' || climate === 'highland'
				? 'tree_pine'
				: climate === 'mire'
					? 'tree_willow'
					: climate === 'ash' || climate === 'moor' || climate === 'desert'
						? 'tree_dead'
						: map.kind === 'sky'
							? 'crystal'
							: 'tree_oak';
		const culture = map.kind === 'town' ? map.colors : undefined;
		// washed toward white so textures stay readable
		const cultureRoof = culture ? new THREE.Color(culture.main).lerp(new THREE.Color(0xffffff), 0.35) : undefined;
		const cultureAccent = culture ? new THREE.Color(culture.accent).lerp(new THREE.Color(0xffffff), 0.2) : undefined;
		const style = map.style && map.style !== 'plain' ? map.style : undefined;
		// houses are built of what the town's people build with; halls, temples and banks stay in cut stone
		const houseWalls = archWalls(map.arch);
		const townRoofs = archRoofs(map.arch);
		const hallWalls = archCivic(map.arch);
		const townDoors = map.kind === 'town' ? archDoors(map.arch) : DOORS;
		// tech towns light some fronts in their people's colour
		const neon = cultureAccent?.getHex();
		const lookGround = new THREE.Color(pal?.groundTint ?? 0xffffff);
		const lookLeaf = new THREE.Color(pal?.leafTint ?? 0xffffff);
		const roofFor = (wallTile: number) =>
			useGenreTown
				? gp.wallTex
				: wallTile === T.BWALL4 || wallTile === T.BWALL8
					? 'roof_red'
					: wallTile === T.BWALL2 || wallTile === T.BWALL6
						? 'roof_slate'
						: wallTile === T.BWALL5 || wallTile === T.BWALL7 || wallTile === T.BWALL9
							? 'roof_copper'
							: 'roof_thatch';

		const genome = open ? this.genome : undefined;
		// trees and ground cover are paintings, tinted per species, once the flora sheets are installed
		const paintedFlora = FLORA_READY && !!genome;
		// plants come in thousands, so they use the lightest shapes
		const shapes: Record<PartShape, THREE.BufferGeometry> = { box: this.box, cyl: this.lowCyl, cone: this.lowCone, ball: this.lowBall, dome: this.lowDome, gem: this.oct, pyr: this.pyr, hex: this.hex };
		const up = new THREE.Vector3(0, 1, 0);
		const spin = new THREE.Quaternion();
		const tilt = new THREE.Quaternion();
		const euler = new THREE.Euler();
		/** places one grown species on a tile, turned and sized by the tile */
		const grow = (sp: Species, x: number, y: number, ey: number, size: number, turn: number, ox = 0, oz = 0) => {
			const c = Math.cos(turn);
			const sn = Math.sin(turn);
			spin.setFromAxisAngle(up, turn);
			// a picked plant shows bare until the next day
			const parts = sp.bears && !this.picked.has(`${x},${y}`) ? [...sp.parts, ...sp.bears.parts] : sp.parts;
			for (const p of parts) {
				const at = new THREE.Vector3(x + 0.5 + ox + (p.x * c + p.z * sn) * size, ey + p.y * size, y + 0.5 + oz + (p.z * c - p.x * sn) * size);
				const q = spin.clone().multiply(tilt.setFromEuler(euler.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0)));
				// unit shapes are centred, so a part's y is its middle
				add('flora', shapes[p.shape], new THREE.Matrix4().compose(at, q, new THREE.Vector3(p.sx * size, p.sy * size, p.sz * size)), x, y, 0.16, p.color);
			}
		};

		/** two crossed upright pictures, so a painted plant has body from every side */
		const quad = (name: string, x: number, y: number, px: number, py: number, pz: number, w: number, h: number, turn: number, paint?: number) => {
			for (const k of [0, Math.PI / 2]) add(name, this.plane, new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromAxisAngle(up, turn + k), new THREE.Vector3(w, h, 1)), x, y, 0.06, paint);
		};
		/** a painted tree: trunk, crown tinted with the species' leaf, and its fruit until picked */
		const paintTree = (sp: Species, x: number, y: number, ey: number, size: number, turn: number) => {
			const t = paintedTree(sp);
			const H = t.height * size;
			const px = x + 0.5;
			const pz = y + 0.5;
			if (!t.trunk) {
				quad(floraName('plant', t.solo, 'b'), x, y, px, ey + H * 0.4, pz, H * 0.8, H * 0.8, turn, t.leaf);
				return;
			}
			const th = t.crown ? H * 0.72 : H * 0.85;
			quad(floraName('trunk', t.trunk, 'b'), x, y, px, ey + th / 2, pz, th, th, turn);
			if (!t.crown) return;
			const cs = H * 0.62;
			const cy = ey + th * 0.84;
			quad(floraName('crown', t.crown, 'c'), x, y, px, cy, pz, cs, cs, turn, t.leaf);
			if (sp.bears && !this.picked.has(`${x},${y}`)) {
				const col = sp.bears.parts[0]?.color ?? 0xc03030;
				const v = hash(sp.name, x + wox, y + woz);
				for (let i = 0; i < 6; i++) {
					const a = ((v >>> (i * 3)) % 628) / 100;
					const r = cs * (0.12 + ((v >>> (i * 4 + 1)) % 20) / 100);
					const b = 0.05 * size;
					add('flora', shapes.ball, new THREE.Matrix4().compose(new THREE.Vector3(px + Math.cos(a) * r, cy - cs * 0.1 + ((v >>> (i * 5)) % 30) / 100 * cs * 0.4, pz + Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(b, b * 1.2, b)), x, y, 0.1, col);
				}
			}
		};
		const paintStone = (sp: Species, x: number, y: number, ey: number, size: number, turn: number) => {
			const r = paintedStone(sp);
			const h = r.height * size;
			quad(floraName('rock', r.rock, 'b'), x, y, x + 0.5, ey + h / 2, y + 0.5, h, h, turn, r.tint);
		};
		const paintPlant = (sp: Species, x: number, y: number, ey: number, size: number, turn: number, ox: number, oz: number) => {
			const p = paintedPlant(sp);
			const h = p.height * size;
			quad(floraName('plant', p.plant, 'b'), x, y, x + 0.5 + ox, ey + h / 2, y + 0.5 + oz, h, h, turn, p.leaf);
		};

		const trimColors = map.kind === 'town' && map.colors ? [new THREE.Color(map.colors.accent).getHex(), new THREE.Color(map.colors.main).getHex(), 0xe8d8b0, 0x6c4c34] : [0xb03c34, 0x2c6c84, 0xd8a030, 0x4c7c3c, 0x8c4c84, 0xe8d8b0, 0x6c4c34];
		const modern = useGenreTown;
		/** awnings, signs, balconies, planters, pipes and rooftop clutter, chosen tile by tile */
		const decorate = (x: number, y: number, ey: number, ch: number, bSeed: number) => {
			const v = hash(x + wox, y + woz, bSeed);
			const paint = trimColors[(bSeed >>> 3) % trimColors.length];
			const piece = (name: string, geo: THREE.BufferGeometry, px: number, py: number, pz: number, sx: number, sy: number, sz: number, color: number) =>
				add(name, geo, new THREE.Matrix4().compose(new THREE.Vector3(x + 0.5 + px, ey + py, y + 0.5 + pz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)), x, y, 0.1, color);
			const faces = ([[0, 1], [0, -1], [1, 0], [-1, 0]] as const).filter(([dx, dz]) => !isSolid(at(x + dx, y + dz)));
			faces.forEach(([dx, dz], f) => {
				const roll = (v >>> (f * 5)) % 24;
				/** a box on this face: `out` from the wall, `along` it, `deep` out of it, `wide` across it */
				const on = (name: string, out: number, py: number, along: number, deep: number, sy: number, wide: number, color: number, geo: THREE.BufferGeometry = this.box) =>
					piece(name, geo, dx * (0.5 + out) + (dz ? along : 0), py, dz * (0.5 + out) + (dx ? along : 0), dx ? deep : wide, sy, dz ? deep : wide, color);
				if (roll === 0) {
					on('flora', 0.2, 1.12, 0, 0.42, 0.07, 0.92, paint);
					for (const s of [-0.28, 0.1]) on('flora', 0.22, 1.07, s, 0.44, 0.06, 0.16, 0xf0e8d8);
				} else if (roll === 1) {
					on('wood', 0.22, 1.36, 0.2, 0.42, 0.05, 0.05, 0xffffff);
					on('flora', 0.3, 1.14, 0.2, 0.28, 0.3, 0.06, paint);
				} else if (roll === 2 && ch > 1.8) {
					on('wood', 0.17, 1.5, 0, 0.34, 0.09, 0.85, 0xffffff);
					for (const s of [-0.38, -0.13, 0.13, 0.38]) on('wood', 0.32, 1.67, s, 0.04, 0.3, 0.04, 0xffffff);
					on('wood', 0.32, 1.82, 0, 0.05, 0.05, 0.85, 0xffffff);
				} else if (roll === 3) {
					on('wood', 0.07, 0.62, 0, 0.15, 0.12, 0.55, 0xffffff);
					for (const s of [-0.18, 0, 0.18]) on('flora', 0.08, 0.74, s, 0.12, 0.13, 0.12, [0xd83c5c, 0xf0c040, 0x5c9c3c][(v + f + Math.round(s * 10) + 9) % 3], this.lowBall);
				} else if (roll === 4) {
					on('flora', 0.05, ch / 2, 0.4, 0.09, ch, 0.09, modern ? 0x8c5c3c : 0x6c6c74, this.lowCyl);
				} else if (roll === 5) {
					on('wood', 0.12, 1.28, -0.34, 0.24, 0.04, 0.04, 0xffffff);
					on('torch', 0.22, 1.16, -0.34, 0.12, 0.18, 0.12, 0xffffff);
				} else if (roll === 6) {
					on('flora', 0.03, 0.4, -0.3, 0.06, 0.8, 0.22, 0x3c6c34);
					on('flora', 0.04, 0.9, -0.12, 0.08, 0.34, 0.3, 0x5c8c3c, this.lowBall);
				} else if (roll === 7) on('crate', 0.14, 0.14, 0.3, 0.26, 0.28, 0.26, 0xffffff);
			});
			// on the roof
			const top = (v >>> 21) % 22;
			if (top === 0) {
				piece('city_wall', this.box, 0.22, ch + 0.75, 0.18, 0.2, 0.85, 0.2, 0xffffff);
				piece('flora', this.box, 0.22, ch + 1.2, 0.18, 0.27, 0.08, 0.27, 0x302824);
			} else if (top === 1) {
				piece('wood', this.box, 0, ch + 1.1, 0, 0.05, 1.3, 0.05, 0xffffff);
				piece('flora', this.box, 0.24, ch + 1.6, 0, 0.46, 0.27, 0.03, paint);
			} else if (top === 2 && modern) {
				piece('flora', this.lowCyl, -0.1, ch + 0.85, 0.1, 0.55, 0.55, 0.55, 0x7c8c94);
				piece('flora', this.lowCone, -0.1, ch + 1.24, 0.1, 0.62, 0.24, 0.62, 0x6c4c3c);
			} else if (top === 3 && modern) {
				piece('flora', this.box, 0.1, ch + 1.2, -0.2, 0.04, 1.5, 0.04, 0x8c8c94);
				for (const h of [1.5, 1.75]) piece('flora', this.box, 0.1, ch + h, -0.2, 0.4, 0.03, 0.03, 0x8c8c94);
			}
		};

		/** a painted prop (`spr_prop_NN`) standing on a tile, nudged `dx`,`dz` from its middle */
		const prop = (n: number, x: number, y: number, ey: number, size: number, dx = 0, dz = 0) => {
			const name = `art:spr_prop_${String(n).padStart(2, '0')}:0:g`;
			let mat = this.propMats.get(name);
			if (!mat) this.propMats.set(name, (mat = new THREE.SpriteMaterial({ map: spriteTex(name), transparent: true, alphaTest: 0.05 })));
			const sp = new THREE.Sprite(mat);
			sp.scale.set(size, size, 1);
			sp.position.set(x + 0.5 + dx, ey + size / 2, y + 0.5 + dz);
			this.scene.add(sp);
			this.props.push(sp);
		};
		// wood, stone and iron props suit every age short of the far future
		const painted = genre !== 'cyberpunk' && genre !== 'cosmic' && genre !== 'biopunk';

		let maxCeil = 1.2;
		for (let y = 0; y < h; y++)
			for (let x = 0; x < w; x++) {
				const idx = y * w + x;
				const k = t[idx];
				const ey = elev ? elev[idx] : 0;
				const ch = ceil ? ceil[idx] : outdoor ? 1.8 : 2.2;
				if (!outdoor && ch > maxCeil) maxCeil = ch;
				const exposed = !isSolid(at(x - 1, y)) || !isSolid(at(x + 1, y)) || !isSolid(at(x, y - 1)) || !isSolid(at(x, y + 1));
				switch (k) {
					case T.FLOOR:
						addFloor(th ? th.floor : map.kind === 'sky' ? 'cloud' : 'path', x, y, ey);
						break;
					case T.DECK:
						addFloor('deck', x, y, ey);
						break;
					case T.KELP:
						// above the sea floor, kelp grows in the water mesh's sunken bed and breaks the surface
						if (layer === 'sea') addFloor('sand_dune', x, y, ey);
						add('kelp', this.box, layer === 'sea' ? solidAt(x, y, ey, 0.35, 1 + (((x + wox) * 7 + (y + woz) * 13) % 5) * 0.45, 0.35) : solidAt(x, y, ey - 0.5, 0.3, 1.0 + (((x + wox) * 7 + (y + woz) * 13) % 3) * 0.15, 0.3), x, y);
						break;
					case T.CORAL:
						if (layer === 'sea') {
							// reef heads of uneven size on the sea bed
							addFloor('sand_dune', x, y, ey, 0.12);
							const v = (((x + wox) * 73856093) ^ ((y + woz) * 19349663)) >>> 0;
							add(v % 3 ? 'coral' : 'banner', v % 2 ? this.dome : this.oct, solidAt(x, y, ey, 0.7 + (v % 5) * 0.1, 0.5 + (v % 7) * 0.22, 0.7 + (v % 4) * 0.1), x, y, 0.3);
						} else {
							if (exposed) {
								const v = (((x + wox) * 73856093) ^ ((y + woz) * 19349663)) >>> 0;
								add('coral', v % 2 ? this.dome : this.oct, solidAt(x, y, ey, 0.75 + (v % 4) * 0.08, 0.55 + (v % 5) * 0.2, 0.75 + (v % 3) * 0.1), x, y, 0.3);
							}
						}
						break;
					case T.HATCH:
						addFloor('hatch', x, y, ey);
						break;
					case T.LADDER:
						addFloor(th ? th.floor : 'path', x, y, ey);
						add('ladder', this.box, solidAt(x, y, ey, 0.18, 2.2, 0.7), x, y);
						break;
					case T.PORTAL:
						addFloor('portal', x, y, ey);
						break;
					case T.CAMPFIRE:
						addFloor('campfire', x, y, ey);
						this.lightSpots.push({ x: x + 0.5, y: ey + 0.7, z: y + 0.5, col: 0xff8830 });
						break;
					case T.GRACE:
						addFloor('grace', x, y, ey);
						add('grace', this.box, solidAt(x, y, ey, 0.3, 0.9, 0.3), x, y);
						this.lightSpots.push({ x: x + 0.5, y: ey + 0.95, z: y + 0.5, col: 0xffdf70 });
						break;
					case T.TORCH: {
						addFloor(th ? th.floor : useGenreTown ? gp.floorTex : 'path', x, y, ey);
						const out = !!extinguished[`${x},${y}`];
						add(out ? 'torch_out' : 'torch', this.box, solidAt(x, y, ey, 0.22, 1.15, 0.22), x, y);
						if (!out) this.lightSpots.push({ x: x + 0.5, y: ey + 1.15, z: y + 0.5, col: 0xffaa44 });
						break;
					}
					case T.BOOKSHELF:
						addFloor(th ? th.floor : 'wood', x, y, ey);
						add('bookshelf', this.box, solidAt(x, y, ey, 0.95, 1.45, 0.95), x, y);
						break;
					case T.ROPE:
						addFloor(th ? th.floor : 'path', x, y, ey);
						add('rope', this.box, solidAt(x, y, ey, 0.14, 2.3, 0.14), x, y);
						break;
					case T.MOSS:
						addFloor('moss_pad', x, y, ey);
						break;
					case T.ONEWAY_GATE:
					case T.MIST_WALL: {
						const ns = isSolid(at(x, y - 1)) && isSolid(at(x, y + 1));
						const tName = k === T.MIST_WALL ? 'mist_wall' : 'oneway_gate';
						add(tName, this.box, solidAt(x, y, ey, ns ? 1 : 0.22, 1.8, ns ? 0.22 : 1), x, y);
						addFloor(th ? th.floor : 'path', x, y, ey);
						break;
					}
					case T.SKY_VOID:
						break;
					case T.RAIL: {
						addFloor('f_cave', x, y, ey);
						// track runs along whichever axis has more rail
						const alongX = at(x - 1, y) === T.RAIL || at(x + 1, y) === T.RAIL;
						for (const o of [-0.22, 0.22]) {
							const m = solidAt(x, y, ey + 0.05, alongX ? 1 : 0.07, 0.07, alongX ? 0.07 : 1);
							m.elements[alongX ? 14 : 12] += o;
							add('portcullis', this.box, m, x, y);
						}
						for (const o of [-0.25, 0.25]) {
							const m = solidAt(x, y, ey + 0.01, alongX ? 0.18 : 0.82, 0.05, alongX ? 0.82 : 0.18);
							m.elements[alongX ? 12 : 14] += o;
							add('wood', this.box, m, x, y);
						}
						break;
					}
					case T.COLOSSUS:
						// the giant itself is part of the scenery mesh
						addFloor(groundTex, x, y, ey);
						break;
					case T.PLAZA:
						addFloor(useGenreTown && !style ? gp.floorTex : map.paving?.plaza ?? 'cobble_plaza', x, y, ey);
						break;
					case T.ALLEY:
						addFloor(useGenreTown && !style ? gp.floorTex : map.paving?.alley ?? 'f_cave', x, y, ey);
						break;
					case T.BRIDGE:
						add('bridge', this.box, solidAt(x, y, Math.max(0, ey - 0.14), 1, 0.14, 1), x, y);
						break;
					case T.TRAP:
						addFloor('trap', x, y, ey);
						break;
					case T.LEVER:
						addFloor(th ? th.floor : 'path', x, y, ey);
						add('lever', this.box, solidAt(x, y, ey, 0.45, 0.55, 0.45), x, y);
						break;
					case T.PLATE:
						addFloor('plate', x, y, ey);
						break;
					case T.TELEPORT:
						addFloor('teleport', x, y, ey);
						break;
					case T.WATER:
						// drawn as one moving surface after the tiles
						break;
						break;
					case T.LAVA:
						addFloor(((x + wox) * 7 + (y + woz) * 13) % 4 === 0 ? 'lava_crust' : 'lava', x, y, ey, 0.12);
						break;
					case T.ICE:
						addFloor(((x + wox) * 5 + (y + woz) * 11) % 3 === 0 ? 'ice_deep' : 'ice', x, y, ey, 0.1);
						break;
					case T.WATERFALL: {
						// Cascading 3D waterfall curtain + misty splash pool at the base!
						const lowN = Math.min(
							elev ? elev[Math.max(0, y - 1) * w + x] : 0,
							elev ? elev[Math.min(h - 1, y + 1) * w + x] : 0,
							elev ? elev[y * w + Math.max(0, x - 1)] : 0,
							elev ? elev[y * w + Math.min(w - 1, x + 1)] : 0,
						);
						// no taller than the drop itself, or it stands as a pillar on level ground
						const dropH = Math.max(0.12, ey - lowN + 0.04);
						addFloor('water', x, y, Math.max(0, lowN));
						add('waterfall', this.cyl, solidAt(x, y, Math.max(0, lowN), 0.92, dropH, 0.92), x, y, 0.06);
						add('waterfall', this.sphere, solidAt(x, y, Math.max(0, lowN), 1.05, 0.14, 1.05), x, y, 0.05);
						break;
					}
					case T.POISON_WATER:
						addFloor('poison_water', x, y, ey, 0.14);
						break;
					case T.SAND:
						addFloor('sand_dune', x, y, ey, 0.12);
						break;
					case T.UP:
						addFloor('up', x, y, ey);
						break;
					case T.DOWN:
						addFloor('down', x, y, ey);
						break;
					case T.GRASS:
						addFloor(groundTex, x, y, ey);
						break;
					case T.PATH:
						addFloor(useGenreTown && !style ? gp.floorTex : map.paving?.street ?? ((x + y) % 5 === 0 ? 'cobble_plaza' : 'path'), x, y, ey);
						break;
					case T.CARPET:
						addFloor('carpet', x, y, ey);
						break;
					case T.WALL:
					case T.SECRET_WALL:
						if (exposed) add(th ? th.wall : 'rock', this.box, solidAt(x, y, 0, 1, Math.max(ch, 3.6), 1), x, y);
						break;
					case T.DOOR:
					case T.LOCKED_DOOR:
					case T.REINFORCED_DOOR:
					case T.PORTCULLIS: {
						const ns = isSolid(at(x, y - 1)) && isSolid(at(x, y + 1));
						const tName = k === T.PORTCULLIS ? 'portcullis' : k === T.REINFORCED_DOOR ? 'reinforced_door' : k === T.LOCKED_DOOR ? 'locked_door' : townDoors[(hash(x + wox, y + woz, 'door') >>> 0) % townDoors.length];
						add(tName, this.box, solidAt(x, y, ey, ns ? 1 : 0.2, 1.4, ns ? 0.2 : 1), x, y);
						addFloor(th ? th.floor : 'path', x, y, ey);
						break;
					}
					case T.BWALL:
					case T.BWALL2:
					case T.BWALL3:
					case T.BWALL4:
					case T.BWALL5:
					case T.BWALL6:
					case T.BWALL7:
					case T.BWALL8:
					case T.BWALL9: {
						const wallNames: Record<number, string> = {
							[T.BWALL]: 'bwall',
							[T.BWALL2]: 'bwall2',
							[T.BWALL3]: 'bwall3',
							[T.BWALL4]: 'bwall4',
							[T.BWALL5]: 'bwall5',
							[T.BWALL6]: 'bwall6',
							[T.BWALL7]: 'bwall7',
							[T.BWALL8]: 'bwall8',
							[T.BWALL9]: 'bwall9',
						};
						if (exposed) {
							// Clean, solid cohesive architectural walls using combinatorial 4M+ Nano Banana painted texture variants per building!
							const bSeed = ((((x + wox) >> 2) * 73856093) ^ (((y + woz) >> 2) * 19349663) ^ (k * 83492791)) >>> 0;
							const tech = useGenreTown && (genre === 'cyberpunk' || genre === 'cosmic' || genre === 'biopunk');
							const civic = k === T.BWALL2 || k === T.BWALL5 || k === T.BWALL6 || k === T.BWALL7 || k === T.BWALL9;
							const masterKey = tech ? 'cyber' : civic && !useGenreTown ? (hallWalls ?? 'castle') : (houseWalls ?? 'medieval');
							const facName = `nbtex:${masterKey}:${bSeed % 48}`;
							const roofName = `nbtex:${tech ? 'roof' : (townRoofs ?? 'roof')}:${(bSeed >> 3) % 24}`;
							// each house takes its own wash of colour
							const wash = tech && neon !== undefined && (bSeed >>> 11) % 2 ? neon : WASHES[(bSeed >>> 7) % WASHES.length];
							add(facName, this.box, solidAt(x, y, ey, 1, ch, 1), x, y, 0.08, wash);
							if (open) decorate(x, y, ey, ch, bSeed);
							if (layer === 'deep') {
								// flat slabs of cut stone
								add('cave_rock', this.box, solidAt(x, y, ey + ch, 1.06, 0.18, 1.06), x, y, 0.2);
								break;
							}
							if (layer === 'sea') {
								// rounded shell roofs shed the current
								add(bSeed % 2 ? 'coral' : 'city_wall', this.dome, solidAt(x, y, ey + ch, 1.35, 0.75, 1.35), x, y, 0.15);
								break;
							}
							if (style) {
								const pick = ((x + wox) * 7 + (y + woz) * 13) % 6;
								const cap = (geo: THREE.BufferGeometry, up: number, sx: number, sy: number, sz = sx, name = roofName) => add(name, geo, solidAt(x, y, ey + ch + up, sx, sy, sz), x, y, 0.08);
								if (style === 'tiered') {
									cap(this.box, 0, 1.42, 0.1);
									cap(this.box, 0.1, 0.8, 0.22, 0.8, facName);
									cap(this.pyr, 0.32, 1.25, 0.45);
								} else if (style === 'domed') {
									cap(this.box, 0, 1.06, 0.14);
									if (pick < 2) cap(this.dome, 0.14, 1.0, 0.75);
								} else if (style === 'steep') {
									cap(this.pyr, 0, 1.3, 1.25);
								} else if (style === 'thatch') {
									cap(this.cone, -0.1, 1.65, 0.95);
								} else if (style === 'stepped') {
									cap(this.box, 0, 1.08, 0.24);
									cap(this.box, 0.24, 0.72, 0.28);
									if (pick < 3) cap(this.box, 0.52, 0.4, 0.3);
								} else if (style === 'tents') {
									cap(this.cone, -0.3, 1.55, 1.3);
									if (pick === 0) cap(this.box, 0.95, 0.07, 0.5, 0.07, 'wood');
								} else if (style === 'colonnade') {
									cap(this.box, 0, 1.2, 0.2);
									if (pick < 3) cap(this.pyr, 0.2, 1.1, 0.35);
									if (!isSolid(at(x, y + 1)) && (x + wox) % 2 === 0) {
										const m = solidAt(x, y, ey, 0.16, ch, 0.16);
										m.elements[14] += 0.58;
										add('pillar', this.cyl, m, x, y);
									}
								} else {
									cap(this.box, 0, 1.04, 0.16);
									if (pick < 3) cap(this.oct, 0.1, 0.35, 0.6 + pick * 0.5, 0.35, 'crystal');
								}
								break;
							}
							if (layer === 'sky' && ((x + wox) * 31 + (y + woz) * 17) % 11 === 0) add(roofName, this.cone, solidAt(x, y, ey + ch + 0.5, 0.5, 1.6, 0.5), x, y, 0.06);
							// Overhanging eave + stepped pitched roof silhouette
							// one roof shape to a building: stepped pitch, tall hip, or flat with a raised edge
							const shape = (bSeed >>> 13) % 4;
							if (shape === 2) add(roofName, this.pyr, solidAt(x, y, ey + ch, 1.24, 0.8, 1.24), x, y, 0.06);
							else if (shape === 3) {
								add(roofName, this.box, solidAt(x, y, ey + ch, 1.14, 0.12, 1.14), x, y, 0.06);
								add(facName, this.box, solidAt(x, y, ey + ch + 0.12, 0.96, 0.22, 0.96), x, y, 0.08, wash);
							} else {
								add(roofName, this.box, solidAt(x, y, ey + ch, 1.12, 0.22, 1.12), x, y, 0.06);
								add(roofName, this.box, solidAt(x, y, ey + ch + 0.22, 0.86, 0.34, 0.86), x, y, 0.06);
							}
							if (ch >= 3.4 && (bSeed % 3 === 0) && !isSolid(at(x - 1, y)) && !isSolid(at(x, y - 1))) {
								add(roofName, this.dome, solidAt(x, y, ey + ch + 0.54, 1.1, 0.85, 1.1), x, y, 0.06);
							}
						}
						break;
					}
					case T.STALL:
						addFloor(useGenreTown ? gp.floorTex : 'cobble_plaza', x, y, ey);
						if (painted) prop(3, x, y, ey, 1.6);
						else add('stall', this.box, solidAt(x, y, ey, 0.95, 1.35, 0.95), x, y);
						break;
					case T.FOUNTAIN:
						addFloor(useGenreTown ? gp.floorTex : 'cobble_plaza', x, y, ey);
						add('fountain', this.cyl, solidAt(x, y, ey, 1.05, 0.65, 1.05), x, y);
						add('water', this.cyl, solidAt(x, y, ey + 0.65, 0.3, 0.75, 0.3), x, y);
						add('water', this.dome, solidAt(x, y, ey + 1.35, 0.65, 0.35, 0.65), x, y);
						break;
					case T.BANNER:
						addFloor(useGenreTown ? gp.floorTex : 'path', x, y, ey);
						add('banner', this.box, solidAt(x, y, ey, 0.14, 2.25, 0.55), x, y);
						break;
					case T.CRATE:
						addFloor(th ? th.floor : 'path', x, y, ey);
						if (painted) {
							// barrels and crates below ground; woodpiles and hay too in the open
							const v = hash(x + wox, y + woz, 'crate') >>> 0;
							const pick = outdoor ? [1, 2, 14, 8][v % 4] : [1, 2][v % 2];
							prop(pick, x, y, ey, pick === 8 ? 1.2 : 0.95);
						} else add('crate', this.box, solidAt(x, y, ey, 0.75, 0.72, 0.75), x, y);
						break;
					case T.STATUE:
						addFloor(th ? th.floor : 'cobble_plaza', x, y, ey);
						add('statue', this.hex, solidAt(x, y, ey, 0.82, 0.7, 0.82), x, y);
						add('statue', this.cyl, solidAt(x, y, ey + 0.7, 0.52, 0.95, 0.52), x, y);
						add('statue', this.sphere, solidAt(x, y, ey + 1.65, 0.45, 0.45, 0.45), x, y);
						break;
					case T.HEDGE:
						addFloor(groundTex, x, y, ey);
						add('hedge', this.sphere, solidAt(x, y, ey, 0.98, 0.75, 0.98), x, y, 0.18);
						break;
					case T.BOULDER:
						addFloor(groundTex, x, y, ey);
						if (genome) {
							const v = (((x + wox) * 374761393) ^ ((y + woz) * 668265263)) >>> 0;
							(paintedFlora && ROCKS_READY ? paintStone : grow)(genome.stones[(v >>> 4) % genome.stones.length], x, y, ey, 0.85 + (v % 100) / 220, (v % 628) / 100);
							break;
						}
						add('boulder', this.sphere, solidAt(x, y, ey, 1.05, 0.85, 0.95), x, y, 0.2);
						break;
					case T.CRYSTAL:
						addFloor(th ? th.floor : groundTex, x, y, ey);
						add('crystal', this.oct, solidAt(x, y, ey, 0.65, 1.55, 0.65), x, y, 0.18);
						add('crystal', this.hex, solidAt(x, y, ey, 0.35, 0.9, 0.35), x, y, 0.18);
						break;
					case T.PILLAR:
						addFloor(th ? th.floor : 'cobble_plaza', x, y, ey);
						add('pillar', this.cyl, solidAt(x, y, ey, 0.64, Math.max(2.6, ch), 0.64), x, y);
						break;
					case T.RUNESTONE:
						addFloor(groundTex, x, y, ey);
						add('runestone', this.box, solidAt(x, y, ey, 0.85, 2.35, 0.45), x, y);
						break;
					case T.CITY_WALL:
						if (map.kind === 'town' && this.layer === 'sky') {
							// an open railing, so the land far below stays in view
							add('wood', this.box, solidAt(x, y, ey, 0.12, ch + 0.08, 0.12), x, y);
							const alongX = y === 0 || y === h - 1;
							add('wood', this.box, solidAt(x, y, ey + ch - 0.06, alongX ? 1 : 0.07, 0.07, alongX ? 0.07 : 1), x, y);
						} else if (layer === 'deep') {
							if (exposed) add('cave_rock', this.box, solidAt(x, y, 0, 1.04, ey + Math.max(1.2, ch), 1.04), x, y, 0.25);
						} else if (exposed) add('city_wall', this.box, solidAt(x, y, ey, 1, Math.max(2.2, ch), 1), x, y);
						break;
					case T.BDOOR:
						add(`b${townDoors[(hash(x + wox, y + woz, 'door') >>> 0) % townDoors.length]}`, this.box, solidAt(x, y, ey, 1, ch, 1), x, y);
						break;
					case T.GATE:
						add('gate', this.box, solidAt(x, y, ey, 1, Math.max(2.2, ch), 1), x, y);
						break;
					case T.TABLE:
						addFloor(th ? th.floor : 'wood', x, y, ey);
						add('table', this.box, solidAt(x, y, ey, 0.95, 0.5, 0.95), x, y);
						break;
					case T.BED:
						addFloor(th ? th.floor : 'wood', x, y, ey);
						add('bed', this.box, solidAt(x, y, ey, 0.9, 0.38, 0.9), x, y);
						break;
					case T.ALTAR:
						addFloor(th ? th.floor : 'wood', x, y, ey);
						add('altar', this.box, solidAt(x, y, ey, 0.95, 0.85, 0.95), x, y);
						break;
					case T.THRONE:
						addFloor(th ? th.floor : 'wood', x, y, ey);
						add('throne', this.box, solidAt(x, y, ey, 0.95, 1.35, 0.95), x, y);
						break;
					case T.EXIT:
						add('door', this.box, solidAt(x, y, ey, 1, 1.4, 1), x, y);
						break;
					case T.TREE: {
						addFloor(groundTex, x, y, ey);
						if (genome) {
							const v = (((x + wox) * 1597334677) ^ ((y + woz) * 3812015801)) >>> 0;
							(paintedFlora ? paintTree : grow)(treeAt(genome, x + wox, y + woz), x, y, ey, 0.75 + ((v >>> 12) % 100) / 170, (v % 628) / 100);
							break;
						}
						// Multi-poly organic trees: Cylindrical trunks + layered Cones (Pines), Icosahedron Spheres (Oaks), Domes (Willows), Octahedrons (Crystal/Alien)!
						const hVal = (((x + wox) * 1597334677) ^ ((y + woz) * 3812015801)) >>> 0;
						const ts = 0.78 + (hVal / 4294967296) * 0.65;
						if (climate === 'desert') {
							// date palms: a tall thin trunk under a flat spray of fronds
							add('wood', this.cyl, solidAt(x, y, ey, 0.17 * ts, 2.1 * ts, 0.17 * ts), x, y, 0.14);
							add('hedge', this.oct, solidAt(x, y, ey + 1.9 * ts, 1.9 * ts, 0.38 * ts, 0.5 * ts), x, y, 0.2);
							add('hedge', this.oct, solidAt(x, y, ey + 1.88 * ts, 0.5 * ts, 0.34 * ts, 1.9 * ts), x, y, 0.2);
							add('hedge', this.oct, solidAt(x, y, ey + 2.02 * ts, 0.9 * ts, 0.4 * ts, 0.9 * ts), x, y, 0.2);
							break;
						}
						add('wood', this.cyl, solidAt(x, y, ey, 0.28 * ts, 1.15 * ts, 0.28 * ts), x, y, 0.14);
						if (treeTex === 'tree_pine') {
							// 3-tier Skyrim Nordic Pine Cones
							add(treeTex, this.cone, solidAt(x, y, ey + 0.75 * ts, 1.25 * ts, 1.1 * ts, 1.25 * ts), x, y, 0.2);
							add(treeTex, this.cone, solidAt(x, y, ey + 1.45 * ts, 0.95 * ts, 0.95 * ts, 0.95 * ts), x, y, 0.2);
							add(treeTex, this.cone, solidAt(x, y, ey + 2.05 * ts, 0.62 * ts, 0.75 * ts, 0.62 * ts), x, y, 0.2);
						} else if (treeTex === 'tree_willow') {
							add(treeTex, this.dome, solidAt(x, y, ey + 0.95 * ts, 1.45 * ts, 1.25 * ts, 1.45 * ts), x, y, 0.22);
						} else if (treeTex === 'crystal') {
							add('crystal', this.oct, solidAt(x, y, ey + 0.9 * ts, 1.1 * ts, 1.5 * ts, 1.1 * ts), x, y, 0.2);
						} else {
							// Lush multi-poly Icosahedron oak/canopy crown
							add(treeTex, this.sphere, solidAt(x, y, ey + 0.95 * ts, 1.25 * ts, 1.15 * ts, 1.25 * ts), x, y, 0.24);
							add(treeTex, this.sphere, solidAt(x, y, ey + 1.65 * ts, 0.85 * ts, 0.85 * ts, 0.85 * ts), x, y, 0.24);
						}
						break;
					}
				}
			}

		// all water of the area as one moving surface, its current running downhill where the land is known
		const wx0 = map.origin?.x ?? 0;
		const wz0 = map.origin?.z ?? 0;
		// kelp and coral above the sea floor stand in the water, so they share its surface and bed
		const wetTile = (k: number) => k === T.WATER || (layer !== 'sea' && (k === T.KELP || k === T.CORAL));
		this.water = waterField(t, w, h, wetTile, wx0, wz0, open ? this.downhill : undefined);
		const wg = waterGeometry(this.water, elev, (i) => wetTile(t[i]));
		if (wg) {
			const u = this.waterMat.u;
			// wrapped, so the patterns keep their precision far out in the world
			u.uOrigin.value.set(wx0 % 512, wz0 % 512);
			u.uBank.value?.dispose();
			u.uBank.value = wg.bank;
			u.uMapSize.value.set(w, h);
			const [deep, shallow] =
				this.layer === 'sea'
					? [0x0c3a50, 0x1c6878]
					: climate === 'mire'
						? [0x243a28, 0x4c6a3c]
						: climate === 'frost'
							? [0x2c5878, 0x6aa0bc]
							: climate === 'desert'
								? [0x0c5a6c, 0x2ca0a8]
								: climate === 'ash'
									? [0x2c3438, 0x58605c]
									: open
										? [0x123c58, 0x2c7490]
										: [0x0c2434, 0x1c4c60];
			u.uDeep.value.setHex(deep);
			u.uShallow.value.setHex(shallow);
			// what the bed is made of: sand and silt by climate, dark stone below ground
			const [sand, silt] =
				this.layer === 'sea' || climate === 'desert'
					? [0xd0bc8c, 0x8c7c5c]
					: climate === 'mire'
						? [0x6c5c3c, 0x2c3020]
						: climate === 'frost'
							? [0xa8acb0, 0x50606c]
							: climate === 'ash'
								? [0x5c5450, 0x2c2828]
								: open
									? [0x9c8a66, 0x3c4436]
									: [0x5c5850, 0x2c2c2c];
			u.uSand.value.setHex(sand);
			u.uSilt.value.setHex(silt);
			for (const [g, m, order] of [
				[wg.bed, this.waterMat.bed, 0],
				[wg.surface, this.waterMat.surface, 2],
			] as const) {
				const mesh = new THREE.Mesh(g, m);
				mesh.renderOrder = order;
				this.statics.add(mesh);
				this.waterMeshes.push(mesh);
			}
		}

		// small growth scattered over open ground; it never blocks the way
		if (genome) {
			for (let y = 1; y < h - 1; y++)
				for (let x = 1; x < w - 1; x++) {
					const k = t[y * w + x];
					if (k !== T.GRASS && !(map.kind === 'wilderness' && (k === T.SAND || (this.layer === 'deep' && k === T.ALLEY)))) continue;
					const v = hash(x + wox + 7, y + woz + 13, w);
					if ((v % 1000) / 1000 >= genome.density) continue;
					const patch = ((((x + wox) >> 2) * 83492791) ^ (((y + woz) >> 2) * 2971215073)) >>> 0;
					const ey = elev ? elev[y * w + x] : 0;
					const n = 1 + ((v >>> 10) % 2);
					for (let i = 0; i < n; i++) {
						const r = hash(v, i);
						(paintedFlora ? paintPlant : grow)(genome.cover[(patch >>> 5) % genome.cover.length], x, y, ey, 0.8 + (r % 100) / 160, (r % 628) / 100, ((r >>> 8) % 80) / 100 - 0.4, ((r >>> 16) % 80) / 100 - 0.4);
					}
				}
		}

		// street dressing in towns: now and then a prop set against a house wall, out of the way
		if (map.kind === 'town' && painted) {
			const walls = new Set<number>([T.BWALL, T.BWALL2, T.BWALL3, T.BWALL4, T.BWALL5, T.BWALL6, T.BWALL7, T.BWALL8, T.BWALL9]);
			const house = (k: number) => walls.has(k);
			const DRESS = [1, 2, 4, 5, 6, 9, 10, 11, 12, 13, 14, 15, 16, 8, 1, 2];
			for (let y = 1; y < h - 1; y++)
				for (let x = 1; x < w - 1; x++) {
					if (isSolid(t[y * w + x])) continue;
					const v = hash(x + wox, y + woz, 'dress') >>> 0;
					if (v % 100 >= 4) continue;
					const side = ([[0, -1], [0, 1], [-1, 0], [1, 0]] as const).find(([dx, dy]) => house(at(x + dx, y + dy)));
					if (!side) continue;
					const n = DRESS[(v >>> 8) % DRESS.length];
					const ey = elev ? elev[y * w + x] : 0;
					prop(n, x, y, ey, n === 15 || n === 12 ? 1.9 : n === 4 || n === 5 ? 1.3 : 1, side[0] * 0.3, side[1] * 0.3);
					if (n === 12) this.lightSpots.push({ x: x + 0.5 + side[0] * 0.3, y: ey + 1.5, z: y + 0.5 + side[1] * 0.3, col: 0xffcf70 });
				}
			// a well in the open, away from the walls
			for (let y = 2; y < h - 2; y++)
				for (let x = 2; x < w - 2; x++) {
					if (isSolid(t[y * w + x]) || (hash(x + wox, y + woz, 'well') >>> 0) % 900) continue;
					if ([at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some(isSolid)) continue;
					prop(7, x, y, elev ? elev[y * w + x] : 0, 1.5);
				}
		}

		// a floating town: every standing tile has rock beneath it, and the gaps drop to open air
		if (layer === 'sky') {
			for (let y = 0; y < h; y++)
				for (let x = 0; x < w; x++) {
					if (t[y * w + x] === T.SKY_VOID) continue;
					const edge = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].includes(T.SKY_VOID);
					const rim = x === 0 || y === 0 || x === w - 1 || y === h - 1;
					if (!edge && !rim) continue;
					const deepness = 1.2 + ((((x + wox) * 374761393 + (y + woz) * 668265263) >>> 3) % 7) * 0.3;
					add('cave_rock', this.box, solidAt(x, y, -deepness, 1, deepness - 0.02, 1), x, y, 0.25);
					if (edge) add('wood', this.box, solidAt(x, y, elev ? elev[y * w + x] : 0, 0.09, 0.3, 0.09), x, y);
				}
		}

		for (const b of buckets.values()) {
			const geo = b.geo.clone();
			geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(b.cells), 2));
			this.cellGeos.push(geo);
			const im = new THREE.InstancedMesh(geo, this.atlas.material(b.page), b.mats.length);
			b.mats.forEach((m, i) => {
				im.setMatrixAt(i, m);
				im.setColorAt(i, b.cols[i]);
			});
			im.instanceMatrix.needsUpdate = true;
			if (im.instanceColor) im.instanceColor.needsUpdate = true;
			im.boundingSphere = new THREE.Sphere(new THREE.Vector3((b.cx + 0.5) * CHUNK, 2, (b.cy + 0.5) * CHUNK), CHUNK * 1.1);
			im.frustumCulled = true;
			this.statics.add(im);
			this.meshes.push(im);
		}

		if (outdoor) {
			const skyHex = map.kind === 'sky' ? 0xb8dcff : 0x9cc0e0;
			this.scene.background = new THREE.Color(skyHex);
			this.fogBase = [(open ? 34 : 16) * this.preset.view, (open ? 135 : 65) * this.preset.view];
			this.scene.fog = new THREE.Fog(skyHex, this.fogBase[0], this.fogBase[1]);
			this.sky.visible = !(open && (this.layer === 'deep' || this.layer === 'sea'));
			this.isTown = true;
			this.ambBase = map.kind === 'sky' ? 3.0 : 2.6;
			this.torchBase = 0;
			this.ambient.color.set(0xffffff);
			this.sun.intensity = 1.9;
			this.torch.intensity = 0;
		} else {
			const inside = map.kind === 'interior';
			const underw = map.kind === 'underwater';
			this.isTown = false;
			const fogCol = underw
				? 0x063048
				: map.theme === 'fire'
					? 0x1e0804
					: map.theme === 'ice'
						? 0x0a1622
						: map.theme === 'water'
							? 0x041218
							: 0x000000;
			this.scene.background = new THREE.Color(fogCol);
			this.scene.fog = new THREE.FogExp2(fogCol, inside ? 0.075 : underw ? 0.11 : 0.14);
			this.ambBase = inside ? 1.05 : underw ? 0.9 : map.theme === 'ice' ? 0.68 : 0.48;
			this.torchBase = inside ? 5 : underw ? 6 : 8;
			this.ambient.color.set(
				inside ? 0xffd8a8 : underw ? 0x60c8e8 : map.theme === 'fire' ? 0xff9870 : map.theme === 'ice' ? 0xaad8ff : map.theme === 'water' ? 0x80c0d0 : 0x9090b0,
			);
			this.sun.intensity = 0;
			this.torch.intensity = 8;
			const ct = tex(th!.wall).clone();
			ct.needsUpdate = true;
			ct.repeat.set(w, h);
			const cm = new THREE.MeshLambertMaterial({ map: ct, color: 0x777777 });
			this.ceiling = new THREE.Mesh(new THREE.PlaneGeometry(w, h), cm);
			this.ceiling.rotation.x = Math.PI / 2;
			this.ceiling.position.set(w / 2, inside ? maxCeil : Math.max(3.6, maxCeil), h / 2);
			this.statics.add(this.ceiling);
		}
	}

	private updateSky(horizon: THREE.Color, daylight: number, px: number, py: number, pz: number, t: number) {
		const u = this.sky.material.uniforms;
		this.sky.position.set(px, py, pz);
		(u.uHorizon.value as THREE.Color).copy(horizon);
		// deeper blue overhead by day, near black at night
		(u.uZenith.value as THREE.Color).copy(horizon).multiply(this.tmpColor.setRGB(0.28 + 0.1 * (1 - daylight), 0.42, 0.78));
		const style = this.skyStyle;
		const dusk = Math.max(0, 1 - Math.min(Math.abs(this.hour - 6.2), Math.abs(this.hour - 18.8)) / 1.6);
		if (style) {
			const pal = style.palette;
			(u.uZenith.value as THREE.Color).set(pal.night[0]).lerp(this.tmpColor.set(pal.day[0]), daylight).lerp(this.tmpColor.set(pal.dusk[0]), dusk);
			(u.uHorizon.value as THREE.Color).lerp(this.tmpColor.set(pal.dusk[1]), dusk * 0.7);
		}
		dressSky(this.sky, style);
		(u.uCloud.value as THREE.Color).setRGB(0.04, 0.05, 0.09).lerp(this.tmpColor.setRGB(0.92, 0.93, 0.96), daylight);
		if (this.cloudCover > 0.8) (u.uCloud.value as THREE.Color).multiplyScalar(0.55);
		const sun = skyPath(this.hour, 6, 0.35, u.uSun.value as THREE.Vector3);
		this.sun.position.copy(sun).setY(Math.max(0.25, sun.y));
		// the moons drift later each night and wax and wane at their own pace
		skyPath(this.hour, 17.5 + ((this.day * 0.4) % 5), -0.25, u.uMoonA.value as THREE.Vector3);
		skyPath(this.hour, 21 + ((this.day * 0.9) % 7), 0.6, u.uMoonB.value as THREE.Vector3);
		u.uPhaseA.value = ((this.day + this.hour / 24) % 28) / 28;
		u.uPhaseB.value = ((this.day + this.hour / 24) % 11) / 11;
		u.uDay.value = daylight;
		u.uDusk.value = Math.max(0, 1 - Math.min(Math.abs(this.hour - 6.2), Math.abs(this.hour - 18.8)) / 1.6) * (this.cloudCover > 0.8 ? 0.25 : 0.85);
		u.uCover.value += ((this.preset.clouds ? this.cloudCover : 0) - u.uCover.value) * 0.02;
		paintSky(this.sky, {
			plain: (!!style && !style.painted) || !!this.layer && this.layer !== 'sky' || this.worldPhase === 'bloodMoon' || this.worldPhase === 'eclipse',
			ash: this.climate === 'ash',
			frost: this.climate === 'frost',
			strange: this.genre === 'cosmic' || this.vista?.look === 'crystal' || this.vista?.look === 'fungal',
			cover: u.uCover.value,
		});
		// volumetric clouds, lit by the sun or, once it has set, the big moon
		u.uVol.value = !this.preset.clouds || (this.layer && this.layer !== 'sky') ? 0 : this.preset === QUALITY.high ? 2 : 1;
		(u.uPos.value as THREE.Vector3).set(px, py, pz);
		const sunUp = (u.uSun.value as THREE.Vector3).y > -0.04;
		(u.uLight.value as THREE.Vector3).copy(sunUp ? u.uSun.value : u.uMoonA.value);
		const lc = u.uLightCol.value as THREE.Color;
		if (sunUp) lc.setRGB(1.35, 1.25, 1.08).lerp(this.tmpColor.setRGB(1.5, 0.75, 0.38), u.uDusk.value);
		else lc.setRGB(0.2, 0.24, 0.34).multiplyScalar(0.4 + 1.2 * Math.abs(u.uPhaseA.value - 0.5));
		(u.uAmb.value as THREE.Color).copy(u.uZenith.value).lerp(u.uCloud.value, 0.6).multiplyScalar(0.8);
		// god rays wherever the sun is up and the air is clear enough to show them
		this.rayCol.copy(lc).multiplyScalar(0.45);
		this.rayK = sunUp && this.preset.clouds ? Math.max(0, Math.min(1, (u.uSun.value as THREE.Vector3).y * 6 + 0.3)) * (1 - this.haze.veil) : 0;
		u.uTime.value = t;
		u.uSpin.value = (this.hour / 24) * Math.PI * 2;

		const sm = this.sceneryMat.uniforms;
		(sm.uSky.value as THREE.Color).copy(horizon);
		const under = this.layer === 'deep' || this.layer === 'sea';
		const light = under ? 0.75 : 0.16 + 0.84 * daylight;
		(sm.uLight.value as THREE.Color).setRGB(light, light, under ? light : Math.min(1, light * 1.12)).multiplyScalar(this.bright);
		sm.uFar.value = under ? 230 : 560;
		sm.uMax.value = under ? 0.96 : this.cloudCover > 0.85 ? 0.97 : 0.86;
	}

	sprite(name: string, size: number): THREE.Sprite {
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spriteTex(name), transparent: true, alphaTest: 0.05 }));
		s.scale.set(size, size, 1);
		this.scene.add(s);
		return s;
	}

	/** turns a sprite's colours around the wheel, keeping its shading */
	hueShift(s: THREE.Sprite, angle: number) {
		s.material.onBeforeCompile = (shader) => {
			shader.uniforms.uHue = { value: angle };
			shader.fragmentShader = shader.fragmentShader
				.replace('void main() {', 'uniform float uHue;\nvoid main() {')
				.replace('#include <map_fragment>', `#include <map_fragment>
					vec3 axis = vec3(0.57735);
					diffuseColor.rgb = max(diffuseColor.rgb * cos(uHue) + cross(axis, diffuseColor.rgb) * sin(uHue) + axis * dot(axis, diffuseColor.rgb) * (1.0 - cos(uHue)), 0.0);`);
		};
		// one shared program; each sprite keeps its own angle
		s.material.customProgramCacheKey = () => 'hue';
		s.material.needsUpdate = true;
	}

	removeSprite(s: THREE.Sprite) {
		this.scene.remove(s);
		s.material.dispose();
	}

	/** blocks wholly swallowed by the haze are not worth a draw call */
	private cullFar(px: number, pz: number) {
		const far = this.scene.fog instanceof THREE.Fog ? this.scene.fog.far : Infinity;
		for (const m of this.meshes) {
			const ball = m.boundingSphere;
			if (ball) m.visible = Math.hypot(ball.center.x - px, ball.center.z - pz) - ball.radius < far;
		}
	}

	/** the colour of the air: the sky's own, drawn toward the weather's haze, lit by any lightning */
	private weatherAir(sky: THREE.Color, daylight: number, dt: number): THREE.Color {
		const w = this.layer === 'deep' || this.layer === 'sea' ? null : this.weather;
		const h = this.haze;
		const k = Math.min(1, dt * 0.25);
		h.near += ((w?.near ?? 1) - h.near) * k;
		h.far += ((w?.far ?? 1) - h.far) * k;
		h.mix += ((w?.mix ?? 0) - h.mix) * k;
		h.veil += ((w?.veil ?? 0) - h.veil) * k;
		if (w) h.col.lerp(this.tmpColor.set(w.fog), k * 2);
		// haze is lit like everything else: dark at night, but never pitch black
		const lit = this.tmpColor.copy(h.col).multiplyScalar(0.12 + 0.88 * daylight);
		return sky.clone().lerp(lit, h.mix).lerp(this.tmpColor.setRGB(0.85, 0.88, 1), this.wfx.flash * 0.45);
	}

	render(px: number, py: number, pz: number, yaw: number, pitch: number, bob: number, t: number) {
		const dt = Math.min(0.1, Math.max(0, t - this.lastT));
		this.lastT = t;
		const lx = Math.cos(yaw) * this.leanOffset;
		const lz = -Math.sin(yaw) * this.leanOffset;
		this.camera.position.set(px + lx, py + 0.55 + bob, pz + lz);
		const wu = this.waterMat.u;
		wu.uTime.value = t;
		if (this.scene.fog) wu.uSky.value.copy(this.scene.fog.color);
		wu.uSun.value.copy(this.sun.position).normalize();
		wu.uSunK.value = this.isTown ? Math.max(0.15, this.daylight) * (1 - this.haze.veil * 0.7) : 0.15;
		this.camera.rotation.set(pitch, yaw, -this.leanOffset * 0.28);
		this.torch.position.set(px, py + 0.6, pz);
		if (this.isTown) {
			const f = this.daylight;
			const gp = GENRE_PROFILES[this.genre] ?? GENRE_PROFILES.fantasy;
			let daySky =
				this.genre !== 'fantasy'
					? gp.skyHex
					: this.climate === 'ash'
						? 0xc89a78
						: this.climate === 'frost'
							? 0xc8dff0
							: this.climate === 'mire'
								? 0x7c9c8c
								: this.climate === 'desert'
									? 0xd8cca4
									: 0x9cc0e0;
			let nightSky = this.genre !== 'fantasy' ? gp.nightHex : 0x070b1c;
			// one sky to a patch of country, changing at dawn; strange omens and buried places keep their own
			const omen = this.worldPhase === 'bloodMoon' || this.worldPhase === 'eclipse';
			const dawnDay = this.day - (this.hour < 5 ? 1 : 0);
			this.skyStyle = omen || (this.layer && this.layer !== 'sky') ? null : this.skyPick !== null ? skyAt(this.skyPick) : skyFor({ ...this.skyWhere, day: dawnDay, climate: this.climate, genre: this.genre });
			if (this.skyStyle) {
				daySky = this.skyStyle.palette.day[1];
				nightSky = this.skyStyle.palette.night[1];
			}
			if (this.worldPhase === 'bloodMoon') {
				daySky = 0x7c2028;
				nightSky = 0x2a060a;
			} else if (this.worldPhase === 'eclipse') {
				daySky = 0x261028;
				nightSky = 0x0c0410;
			} else if (this.worldPhase === 'dusk') {
				daySky = 0x98685c;
			}
			const lit = this.layer === 'deep' ? 0x16110d : this.layer === 'sea' ? 0x0c4a60 : this.layer === 'sky' ? 0xb8dcff : null;
			if (lit != null) daySky = lit;
			if (this.layer === 'deep' || this.layer === 'sea') nightSky = daySky;
			const sky = new THREE.Color(nightSky).lerp(new THREE.Color(daySky), f);
			const air = this.weatherAir(sky, f, dt);
			this.updateSky(sky, f, px, py, pz, t);
			const u = this.sky.material.uniforms;
			(u.uVeilCol.value as THREE.Color).copy(air);
			u.uVeil.value = Math.min(1, this.haze.veil + this.wfx.flash * 0.25);
			(this.sceneryMat.uniforms.uSky.value as THREE.Color).copy(air);
			this.sceneryMat.uniforms.uFar.value *= Math.max(0.15, this.haze.far);
			this.sceneryMat.uniforms.uMax.value = Math.max(this.sceneryMat.uniforms.uMax.value, this.haze.veil);
			(this.scene.background as THREE.Color).copy(air);
			const fog = this.scene.fog as THREE.Fog;
			fog.color.copy(air);
			fog.near = this.fogBase[0] * this.haze.near;
			fog.far = this.fogBase[1] * this.haze.far;
			this.ambBase = 0.55 + 2.05 * f + this.wfx.flash * 2.2;
			this.sun.intensity = 1.8 * f;
			this.torchBase = 5 * (1 - f);
		}
		this.renderer.getDrawingBufferSize(this.viewSize);
		const wet = this.isTown && this.layer !== 'deep' && this.layer !== 'sea' ? this.weather : null;
		this.wfx.update(wet, this.camera.position, t, dt, this.daylight, this.viewSize.y, this.scene.fog instanceof THREE.Fog ? this.scene.fog.far : 20);
		this.ambient.intensity = (this.ambBase + this.lightBoost * 0.45) * this.bright;
		const tb = this.torchBase + this.lightBoost * 5;
		this.torch.distance = 18 + this.lightBoost * 10;
		this.torch.intensity = tb > 0 ? (tb + Math.sin(t * 9) * 0.5 + Math.sin(t * 23) * 0.3) * this.bright : 0;
		// Update 4 closest dynamic 3D torch/campfire/Grace PointLights
		if (this.lightSpots.length > 0) {
			const nearest = this.lightSpots
				.map((ls) => ({ ls, d2: (ls.x - px) ** 2 + (ls.z - pz) ** 2 }))
				.filter((o) => o.d2 < 225)
				.sort((a, b) => a.d2 - b.d2);
			for (let i = 0; i < this.dynLights.length; i++) {
				const pl = this.dynLights[i];
				const hit = nearest[i];
				if (hit) {
					pl.position.set(hit.ls.x, hit.ls.y, hit.ls.z);
					pl.color.setHex(hit.ls.col);
					pl.intensity = (3.8 + Math.sin(t * 11 + i * 2) * 0.45) * this.bright;
				} else {
					pl.intensity = 0;
				}
			}
		} else {
			for (const pl of this.dynLights) pl.intensity = 0;
		}
		this.cullFar(px, pz);
		// painted art arrives a moment after it is first asked for
		if (this.frames++ % 2 === 0) this.atlas.sync();
		if (this.isTown && this.sky.visible && this.rayK > 0) this.rays.render(this.renderer, this.scene, this.camera, this.sky.material.uniforms.uSun.value, this.rayCol, this.rayK);
		else this.renderer.render(this.scene, this.camera);
		if (this.handsState && prefs.hands3d) this.hands.render(this.renderer, this.camera.aspect, t, this.handsState.moving, this.isTown ? Math.max(0.25, this.daylight) : 0.6, this.handsState.blocking);
	}
}
