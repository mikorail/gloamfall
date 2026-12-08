// Frame-rate and renderer counters, shown over the game on request.
import type * as THREE from 'three';

export class Perf {
	private el: HTMLElement | null = null;
	private frames = 0;
	private since = 0;
	private worst = 0;

	toggle() {
		if (this.el) {
			this.el.remove();
			this.el = null;
			return;
		}
		this.el = document.createElement('pre');
		this.el.id = 'perf';
		this.el.textContent = 'measuring…';
		document.body.append(this.el);
		this.frames = this.worst = 0;
		this.since = performance.now();
	}

	/** call once per rendered frame with the real time it took, in milliseconds */
	tick(ms: number, renderer: THREE.WebGLRenderer) {
		if (!this.el) return;
		this.frames++;
		this.worst = Math.max(this.worst, ms);
		const span = performance.now() - this.since;
		if (span < 500) return;
		const { render, memory, programs } = renderer.info;
		this.el.textContent = [
			`${Math.round((this.frames * 1000) / span)} fps · ${(span / this.frames).toFixed(1)} ms · worst ${this.worst.toFixed(0)} ms`,
			`${render.calls} draws · ${Math.round(render.triangles / 1000)}k tris`,
			`${memory.textures} textures · ${memory.geometries} geometries · ${programs?.length ?? 0} shaders`,
		].join('\n');
		this.frames = this.worst = 0;
		this.since = performance.now();
	}
}
