// Save blob storage. IndexedDB first (large imported worlds exceed the ~5MB localStorage quota), localStorage as fallback.
const KEY = 'gloamfall.save.v1';
/** which store holds the newest save: 'idb' or 'ls'. Absent for saves made before IndexedDB (localStorage). */
const WHERE = 'gloamfall.save.where';
const STORE = 'saves';

let db: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
	db ??= new Promise<IDBDatabase>((resolve, reject) => {
		const req = indexedDB.open('gloamfall', 1);
		req.onupgradeneeded = () => req.result.createObjectStore(STORE);
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	}).catch((e) => {
		db = null;
		throw e;
	});
	return db;
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	return open().then(
		(d) =>
			new Promise<T>((resolve, reject) => {
				const t = d.transaction(STORE, mode);
				const req = run(t.objectStore(STORE));
				t.oncomplete = () => resolve(req.result);
				t.onerror = t.onabort = () => reject(t.error);
			}),
	);
}

const marker = (key: string) => (key === KEY ? WHERE : `${WHERE}:${key}`);

function mark(key: string, where: 'idb' | 'ls') {
	try {
		localStorage.setItem(marker(key), where);
	} catch {
		/* hasBlob() falls back to the legacy key */
	}
}

/** resolves false when neither store accepted the data */
export async function writeBlob(data: string, key = KEY): Promise<boolean> {
	try {
		await tx('readwrite', (s) => s.put(data, key));
		mark(key, 'idb');
		return true;
	} catch {
		try {
			localStorage.setItem(key, data);
			mark(key, 'ls');
			return true;
		} catch {
			return false;
		}
	}
}

export async function readBlob(key = KEY): Promise<string | null> {
	if (localStorage.getItem(marker(key)) === 'ls') return localStorage.getItem(key);
	try {
		const v = await tx<unknown>('readonly', (s) => s.get(key));
		if (typeof v === 'string') return v;
	} catch {
		/* fall through to localStorage */
	}
	return localStorage.getItem(key);
}

/** cheap existence check that doesn't read the data */
export async function blobExists(key: string): Promise<boolean> {
	try {
		if (localStorage.getItem(marker(key)) === 'ls') return localStorage.getItem(key) !== null;
		return (await tx('readonly', (s) => s.count(key))) > 0;
	} catch {
		return false;
	}
}

/** deletes stored blobs under `prefix` that are not in `keep` */
export async function pruneBlobs(prefix: string, keep: Set<string>) {
	try {
		for (const k of Object.keys(localStorage)) {
			if (k.startsWith(prefix) && !keep.has(k)) {
				localStorage.removeItem(k);
				localStorage.removeItem(marker(k));
			}
		}
		for (const k of await tx('readonly', (s) => s.getAllKeys())) {
			if (typeof k !== 'string' || !k.startsWith(prefix) || keep.has(k)) continue;
			await tx('readwrite', (s) => s.delete(k));
			localStorage.removeItem(marker(k));
		}
	} catch {
		/* leftovers only cost space */
	}
}

export function hasBlob(): boolean {
	try {
		return !!(localStorage.getItem(WHERE) || localStorage.getItem(KEY));
	} catch {
		return false;
	}
}
