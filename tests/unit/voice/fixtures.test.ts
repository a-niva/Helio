import { describe, expect, it } from 'vitest';
import { runFixture, type Fixture } from './run-fixture';

const modules = import.meta.glob<Fixture[]>('./fixtures/*.json', {
	eager: true,
	import: 'default'
});
const all = Object.entries(modules).map(([file, cases]) => ({
	file: file.split('/').pop()!,
	cases
}));
const flat = all.flatMap(({ file, cases }) => cases.map((c) => [`${file}: ${c.name}`, c] as const));

describe('voice fixtures', () => {
	it('has at least 60 cases', () => {
		expect(flat.length).toBeGreaterThanOrEqual(60);
	});

	it.each(flat)('%s', (_name, f) => {
		const r = runFixture(f);
		expect(r.intents).toEqual(f.intents);
		expect(r.count).toBe(f.count);
		if (f.phaseEnd) expect(r.phase).toBe(f.phaseEnd);
	});

	it.each(flat)('idempotent when provisional results are replayed: %s', (_name, f) => {
		const r = runFixture(f, true);
		expect(r.intents).toEqual(f.intents);
		expect(r.count).toBe(f.count);
		if (f.phaseEnd) expect(r.phase).toBe(f.phaseEnd);
	});
});
