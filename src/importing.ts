import { importRealmforgeWorld } from './realmforge';
import type { OverworldData } from './types';

/** imports in a worker, or right here where a worker cannot be had */
export function importWorld(text: string): Promise<OverworldData> {
	const here = () => new Promise<OverworldData>((resolve) => resolve(importRealmforgeWorld(text)));
	if (typeof Worker === 'undefined') return here();
	return new Promise((resolve, reject) => {
		let worker: Worker;
		try {
			worker = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' });
		} catch {
			return here().then(resolve, reject);
		}
		const done = () => worker.terminate();
		worker.onmessage = (e: MessageEvent<{ world?: OverworldData; error?: string }>) => {
			done();
			if (e.data.world) resolve(e.data.world);
			else reject(new Error(e.data.error));
		};
		worker.onerror = () => {
			done();
			here().then(resolve, reject);
		};
		worker.postMessage(text);
	});
}
