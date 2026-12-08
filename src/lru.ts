import type * as THREE from 'three';

/**
 * A texture cache that frees the least recently requested texture once full. Evicting one still on screen
 * is safe: three uploads a disposed texture again the next time it is drawn.
 */
export class TexCache {
	private map = new Map<string, THREE.CanvasTexture>();
	constructor(private max: number) {}

	get(key: string): THREE.CanvasTexture | undefined {
		const t = this.map.get(key);
		if (t) {
			this.map.delete(key);
			this.map.set(key, t);
		}
		return t;
	}

	set(key: string, t: THREE.CanvasTexture) {
		if (this.map.size >= this.max) {
			const [oldKey, old] = this.map.entries().next().value!;
			old.dispose();
			this.map.delete(oldKey);
		}
		this.map.set(key, t);
	}
}
