// Painted cards: one cut-out painting on an upright plane that turns to the camera. Used for animals, road traffic,
// roadside things and nests. A card is hidden until its painting has loaded and been measured, then sized so the
// painted outline fills the box it stands for.
import * as THREE from 'three';
import { cutoutTex } from './sprites';

export interface Card {
	mesh: THREE.Mesh;
	/** side of the square card, 0 until measured */
	side: number;
	art: string;
	/** the room the painting should fill, across and up */
	long: number;
	tall: number;
	/** hangs at its middle rather than standing on its lower edge */
	mid: boolean;
}

const geo = new THREE.PlaneGeometry(1, 1);
const mats = new Map<string, THREE.MeshLambertMaterial>();
const outlines = new Map<string, { w: number; h: number }>();
const q = new THREE.Quaternion();
const v = new THREE.Vector3();

/** a tint brought to one of 6×6×6 steps, so tinted materials stay few */
export function stepTint(color: number): number {
	const c = new THREE.Color(color);
	const top = Math.max(c.r, c.g, c.b, 0.05);
	// keep the hue, lift it to full light, then wash it halfway to white so the painting's own shading shows
	const q = (x: number) => Math.round((0.5 + 0.5 * (x / top)) * 5) / 5;
	return new THREE.Color(q(c.r), q(c.g), q(c.b)).getHex();
}

/** one material per painting and tint step (paintings are fixed and tints stepped, so this stays bounded) */
export function cardMat(art: string, glow = false, tint = 0xffffff): THREE.MeshLambertMaterial {
	const key = `${art}:${glow}:${tint}`;
	let m = mats.get(key);
	if (!m) {
		const map = cutoutTex(art);
		mats.set(key, (m = new THREE.MeshLambertMaterial({ map, color: tint, alphaTest: 0.5, side: THREE.DoubleSide, emissive: glow ? 0x606060 : 0, emissiveMap: glow ? map : null })));
	}
	return m;
}

/** how much of its square a loaded painting fills across and up */
export function outline(art: string, tex: THREE.Texture): { w: number; h: number } | null {
	const got = outlines.get(art);
	if (got) return got;
	const c = tex.image as HTMLCanvasElement;
	const d = c.getContext('2d')?.getImageData(0, 0, c.width, c.height).data;
	if (!d) return null;
	let x0 = c.width;
	let x1 = -1;
	let y0 = c.height;
	let y1 = -1;
	for (let y = 0; y < c.height; y++)
		for (let x = 0; x < c.width; x++)
			if (d[(y * c.width + x) * 4 + 3] > 127) {
				x0 = Math.min(x0, x);
				x1 = Math.max(x1, x);
				y0 = Math.min(y0, y);
				y1 = Math.max(y1, y);
			}
	if (x1 < 0) return null;
	const o = { w: (x1 - x0 + 1) / c.width, h: (y1 - y0 + 1) / c.height };
	outlines.set(art, o);
	return o;
}

/** a card for `cut:<file>:<b|c>` filling `long` × `tall`, added to `parent` at (x, z) */
export function makeCard(parent: THREE.Object3D, art: string, long: number, tall: number, x = 0, z = 0, glow = false): Card {
	const mesh = new THREE.Mesh(geo, cardMat(art, glow));
	mesh.position.set(x, 0, z);
	mesh.visible = false;
	parent.add(mesh);
	return { mesh, side: 0, art, long, tall, mid: art.endsWith(':c') };
}

/** measures the card once its painting is in; false while still waiting */
export function fitCard(k: Card): boolean {
	if (k.side) return true;
	const o = outline(k.art, (k.mesh.material as THREE.MeshLambertMaterial).map!);
	if (!o) return false;
	k.side = Math.min(k.long / o.w, k.tall / o.h);
	k.mesh.scale.setScalar(k.side);
	k.mesh.position.y = k.mid ? k.tall * 0.5 : k.side * 0.5;
	k.mesh.visible = true;
	return true;
}

/**
 * Turns a card to the camera about the vertical (so it keeps its feet on the ground), undoing its parent's own
 * turn `parentYaw`, and mirrors it so the painting (drawn facing right) faces world direction (dx, dz).
 */
export function faceCard(k: Card, cam: THREE.Camera | null, parentYaw: number, dx: number, dz: number) {
	if (!fitCard(k) || !cam) return;
	cam.getWorldQuaternion(q);
	v.set(0, 0, -1).applyQuaternion(q);
	const yaw = Math.atan2(-v.x, -v.z);
	k.mesh.rotation.set(0, yaw - parentYaw, 0);
	const right = dx * Math.cos(yaw) - dz * Math.sin(yaw) >= 0;
	k.mesh.scale.x = right ? k.side : -k.side;
}
