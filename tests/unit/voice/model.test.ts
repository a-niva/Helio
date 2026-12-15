import { describe, expect, it } from 'vitest';
import { createModelManager } from '$lib/voice/model';

function memoryCaches() {
	const store = new Map<string, Response>();
	const cache = {
		match: async (u: string) => store.get(u)?.clone(),
		put: async (u: string, r: Response) => void store.set(u, r),
		delete: async (u: string) => store.delete(u)
	};
	return { open: async () => cache } as unknown as CacheStorage;
}

function bodyFetch(data: Uint8Array, failAt?: number) {
	let calls = 0;
	const ranges: (string | undefined)[] = [];
	const fn = (async (_u: string, init?: RequestInit) => {
		const range = (init?.headers as Record<string, string> | undefined)?.Range;
		ranges.push(range);
		const start = range ? Number(/bytes=(\d+)-/.exec(range)![1]) : 0;
		const slice = data.slice(start);
		const attempt = calls++;
		let step = 0;
		const stream = new ReadableStream<Uint8Array>({
			pull(ctrl) {
				const half = Math.floor(slice.length / 2);
				if (step === 0) ctrl.enqueue(slice.slice(0, half));
				else if (failAt !== undefined && attempt === 0) return ctrl.error(new Error('cut'));
				else {
					ctrl.enqueue(slice.slice(half));
					return ctrl.close();
				}
				step++;
			}
		});
		return new Response(stream, {
			status: range ? 206 : 200,
			headers: { 'content-length': String(slice.length) }
		});
	}) as unknown as typeof fetch;
	return { fn, ranges };
}

describe('model manager', () => {
	const data = new Uint8Array(5000).map((_, i) => i % 251);

	it('downloads with progress and caches', async () => {
		const states: string[] = [];
		const m = createModelManager({ caches: memoryCaches(), fetch: bodyFetch(data).fn });
		m.subscribe((s) => states.push(s.status));
		expect((await m.refresh()).status).toBe('absent');
		expect((await m.download()).status).toBe('ready');
		expect(states).toContain('downloading');
		expect((await m.refresh()).status).toBe('ready');
	});

	it('reports an error, then resumes with a Range request', async () => {
		const f = bodyFetch(data, 1);
		const caches = memoryCaches();
		const m = createModelManager({ caches, fetch: f.fn });
		expect((await m.download()).status).toBe('error');
		expect((await m.refresh()).status).toBe('absent');
		expect((await m.download()).status).toBe('ready');
		expect(f.ranges[1]).toBe('bytes=2500-');
		const cached = await (await caches.open('x')).match(m.url);
		expect(new Uint8Array(await cached!.arrayBuffer())).toEqual(data);
	});

	it('errors on HTTP failure and without Cache Storage', async () => {
		const bad = (async () => new Response('no', { status: 404 })) as unknown as typeof fetch;
		expect(
			(await createModelManager({ caches: memoryCaches(), fetch: bad }).download()).status
		).toBe('error');
		expect((await createModelManager({ caches: undefined, fetch: bad }).download()).status).toBe(
			'error'
		);
	});
});
