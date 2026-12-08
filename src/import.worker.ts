// Reads a world file off the main thread so the title screen does not stall.
import { importRealmforgeWorld } from './realmforge';

self.onmessage = (e: MessageEvent<string>) => {
	try {
		self.postMessage({ world: importRealmforgeWorld(e.data) });
	} catch (err) {
		self.postMessage({ error: err instanceof Error ? err.message : String(err) });
	}
};
