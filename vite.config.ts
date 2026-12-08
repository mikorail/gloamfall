import { defineConfig } from 'vite';

export default defineConfig({
	server: { port: 5196, strictPort: true },
	// the engine library changes rarely: keeping it apart lets the browser hold on to it
	build: { rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
	worker: { format: 'es' },
});
