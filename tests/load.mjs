// Loads the TypeScript sources through Vite (already a dependency), with just enough browser for them to run.
import { after } from 'node:test';
import { createServer } from 'vite';

const store = new Map();
globalThis.localStorage = {
	getItem: (k) => store.get(k) ?? null,
	setItem: (k, v) => void store.set(k, String(v)),
	removeItem: (k) => void store.delete(k),
	key: (i) => [...store.keys()][i] ?? null,
	get length() {
		return store.size;
	},
};

const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
after(() => server.close());

export const load = (name) => server.ssrLoadModule(`/src/${name}.ts`);
