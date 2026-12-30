/** Vosk model state and download (Cache Storage). No DOM dependency beyond injectable `fetch`/`caches`. */

import { BASE_PATH } from '$lib/base';

export type ModelState =
	| { status: 'absent' }
	| { status: 'downloading'; progress: number }
	| { status: 'ready' }
	| { status: 'error'; message: string };

export const DEFAULT_MODEL_URL = `${BASE_PATH}/models/vosk-model-small-fr.tar.gz`;
export const MODEL_CACHE_NAME = 'helio-models';
/** Shown next to every download button. */
export const MODEL_SIZE_LABEL = '42\u00a0Mo';

export interface ModelManagerOptions {
	url?: string;
	cacheName?: string;
	fetch?: typeof fetch;
	caches?: CacheStorage | undefined;
}

export interface ModelManager {
	readonly url: string;
	getState(): ModelState;
	subscribe(cb: (s: ModelState) => void): () => void;
	/** Looks in the cache and updates the state. */
	refresh(): Promise<ModelState>;
	/** Downloads into the cache (no-op if ready or already running). Resolves with the final state. */
	download(): Promise<ModelState>;
	/** Object URL on the cached archive, to hand to vosk-browser. Null if not cached. */
	getObjectUrl(): Promise<string | null>;
	remove(): Promise<void>;
}

export function createModelManager(opts: ModelManagerOptions = {}): ModelManager {
	const url = opts.url ?? DEFAULT_MODEL_URL;
	const cacheName = opts.cacheName ?? MODEL_CACHE_NAME;
	const doFetch = opts.fetch ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
	const getCaches = () => ('caches' in opts ? opts.caches : globalThis.caches);

	let state: ModelState = { status: 'absent' };
	const subs = new Set<(s: ModelState) => void>();
	let running: Promise<ModelState> | null = null;
	let objectUrl: string | null = null;
	// Chunks kept across failed attempts of this session so that a retry can resume with a Range request.
	let partial: Uint8Array[] = [];
	let partialBytes = 0;

	function set(s: ModelState) {
		state = s;
		for (const cb of [...subs]) cb(s);
	}

	async function open() {
		const c = getCaches();
		return c ? c.open(cacheName) : null;
	}

	async function refresh(): Promise<ModelState> {
		if (state.status === 'downloading') return state;
		try {
			const cache = await open();
			const hit = cache ? await cache.match(url) : undefined;
			set(hit ? { status: 'ready' } : { status: 'absent' });
		} catch {
			set({ status: 'absent' });
		}
		return state;
	}

	async function run(): Promise<ModelState> {
		const cache = await open();
		if (!cache) {
			set({ status: 'error', message: 'Stockage du navigateur indisponible.' });
			return state;
		}
		try {
			set({ status: 'downloading', progress: partialBytes > 0 ? 0.01 : 0 });
			const headers: Record<string, string> = {};
			if (partialBytes > 0) headers.Range = `bytes=${partialBytes}-`;
			let res = await doFetch(url, { headers });
			if (partialBytes > 0 && res.status !== 206) {
				// Server ignored the range: start over.
				partial = [];
				partialBytes = 0;
				if (!res.ok) throw new Error(`HTTP ${res.status}`);
			} else if (!res.ok) {
				throw new Error(`HTTP ${res.status}`);
			}
			if (!res.body) throw new Error('Réponse vide.');
			const len = Number(res.headers.get('content-length') ?? 0);
			const total = len > 0 ? len + partialBytes : 0;
			const reader = res.body.getReader();
			for (;;) {
				const { done, value } = await reader.read();
				if (done) break;
				partial.push(value);
				partialBytes += value.length;
				set({
					status: 'downloading',
					progress: total ? Math.min(0.99, partialBytes / total) : 0
				});
			}
			const blob = new Blob(partial as BlobPart[], { type: 'application/gzip' });
			if (blob.size < 1024) throw new Error('Archive invalide.');
			res = new Response(blob, { headers: { 'content-type': 'application/gzip' } });
			await cache.put(url, res);
			partial = [];
			partialBytes = 0;
			set({ status: 'ready' });
		} catch (e) {
			set({ status: 'error', message: e instanceof Error ? e.message : String(e) });
		}
		return state;
	}

	return {
		url,
		getState: () => state,
		subscribe(cb) {
			subs.add(cb);
			return () => subs.delete(cb);
		},
		refresh,
		download() {
			if (state.status === 'ready') return Promise.resolve(state);
			if (running) return running;
			running = run().finally(() => {
				running = null;
			});
			return running;
		},
		async getObjectUrl() {
			const cache = await open();
			const hit = cache ? await cache.match(url) : undefined;
			if (!hit) return null;
			if (objectUrl) return objectUrl;
			objectUrl = URL.createObjectURL(await hit.blob());
			return objectUrl;
		},
		async remove() {
			const cache = await open();
			await cache?.delete(url);
			if (objectUrl) URL.revokeObjectURL(objectUrl);
			objectUrl = null;
			partial = [];
			partialBytes = 0;
			set({ status: 'absent' });
		}
	};
}
