// Surface textures packed onto a few large pages, so that blocks of many materials can share one draw.
import * as THREE from 'three';

const PAGE = 2048;
/** the picture inside a slot, and the repeated margin round it that stops neighbours bleeding in when shrunk */
const TILE = 256;
const PAD = 8;
const CELL = TILE + PAD * 2;
const ACROSS = Math.floor(PAGE / CELL);
const PER_PAGE = ACROSS * ACROSS;
/** beyond this many pages the atlas is emptied before the next area is built */
const MAX_PAGES = 4;

interface Page {
	canvas: HTMLCanvasElement;
	texture: THREE.CanvasTexture;
	material: THREE.MeshLambertMaterial;
	/** pixel-art and painted sources are filtered differently, so they never share a page */
	crisp: boolean;
	/** cut-out pictures (`cut:` names: trees, plants) are drawn with their clear parts left out */
	cut: boolean;
	used: number;
}

export interface Slot {
	page: number;
	/** lower left corner of the picture, in the page's texture coordinates */
	u: number;
	v: number;
	source: THREE.CanvasTexture;
	/** the source's version when last copied */
	drawn: number;
}

function pageMaterial(map: THREE.Texture, cut: boolean): THREE.MeshLambertMaterial {
	const material = new THREE.MeshLambertMaterial(cut ? { map, alphaTest: 0.5, side: THREE.DoubleSide } : { map });
	const scale = (TILE / PAGE).toFixed(8);
	material.onBeforeCompile = (shader) => {
		shader.vertexShader = shader.vertexShader
			.replace('void main() {', 'attribute vec2 aCell;\nvarying vec2 vCell;\nvoid main() {')
			.replace('#include <uv_vertex>', '#include <uv_vertex>\nvCell = aCell;');
		// wrap inside the slot, and choose the mip level from the unwrapped coordinates so the wrap leaves no seam
		shader.fragmentShader = shader.fragmentShader
			.replace('void main() {', 'varying vec2 vCell;\nvoid main() {')
			.replace(
				'#include <map_fragment>',
				`diffuseColor *= textureGrad(map, vCell + fract(vMapUv) * ${scale}, dFdx(vMapUv) * ${scale}, dFdy(vMapUv) * ${scale});`,
			);
	};
	material.customProgramCacheKey = () => (cut ? 'atlas-cut' : 'atlas');
	return material;
}

export class Atlas {
	private pages: Page[] = [];
	private slots = new Map<string, Slot>();

	material(page: number) {
		return this.pages[page].material;
	}

	/** call only while nothing built from the atlas is on screen */
	trim() {
		if (this.pages.length <= MAX_PAGES) return;
		for (const p of this.pages) {
			p.texture.dispose();
			p.material.dispose();
		}
		this.pages = [];
		this.slots.clear();
	}

	slot(name: string, source: () => THREE.CanvasTexture): Slot {
		let s = this.slots.get(name);
		if (s) return s;
		const tex = source();
		const crisp = tex.magFilter === THREE.NearestFilter;
		const cut = name.startsWith('cut:');
		let index = this.pages.findIndex((p) => p.crisp === crisp && p.cut === cut && p.used < PER_PAGE);
		if (index < 0) index = this.addPage(crisp, cut);
		const page = this.pages[index];
		const n = page.used++;
		const x = (n % ACROSS) * CELL + PAD;
		const y = Math.floor(n / ACROSS) * CELL + PAD;
		s = { page: index, u: x / PAGE, v: 1 - (y + TILE) / PAGE, source: tex, drawn: -1 };
		this.slots.set(name, s);
		this.draw(s);
		return s;
	}

	private addPage(crisp: boolean, cut: boolean): number {
		const canvas = document.createElement('canvas');
		canvas.width = canvas.height = PAGE;
		const texture = new THREE.CanvasTexture(canvas);
		texture.magFilter = crisp ? THREE.NearestFilter : THREE.LinearFilter;
		texture.minFilter = THREE.LinearMipmapLinearFilter;
		texture.colorSpace = THREE.SRGBColorSpace;
		this.pages.push({ canvas, texture, material: pageMaterial(texture, cut), crisp, cut, used: 0 });
		return this.pages.length - 1;
	}

	private draw(s: Slot) {
		const page = this.pages[s.page];
		const g = page.canvas.getContext('2d')!;
		const x = Math.round(s.u * PAGE);
		const y = Math.round((1 - s.v) * PAGE) - TILE;
		g.save();
		g.beginPath();
		g.rect(x - PAD, y - PAD, CELL, CELL);
		g.clip();
		g.clearRect(x - PAD, y - PAD, CELL, CELL);
		g.imageSmoothingEnabled = !page.crisp;
		// the picture and its eight neighbours, so the margin continues the pattern
		// a cut-out is not a pattern: its margin stays clear so no other edge shows round it
		const r = page.cut ? 0 : 1;
		for (let dy = -r; dy <= r; dy++) {
			for (let dx = -r; dx <= r; dx++) g.drawImage(s.source.image as HTMLCanvasElement, x + dx * TILE, y + dy * TILE, TILE, TILE);
		}
		g.restore();
		s.drawn = s.source.version;
		page.texture.needsUpdate = true;
	}

	/** copies again any source repainted since, as happens when file art finishes loading */
	sync() {
		for (const s of this.slots.values()) if (s.source.version !== s.drawn) this.draw(s);
	}
}
