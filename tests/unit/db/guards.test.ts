import { describe, expect, it } from 'vitest';
import { isHelioEvent, parseEvents } from '$lib/db';
import { makeLog, sampleNewEvents } from './fixtures';

describe('serialization', () => {
	const events = makeLog(sampleNewEvents());

	it('covers every event type', () => {
		expect(new Set(events.map((e) => e.type)).size).toBe(18);
	});

	it.each(events.map((e) => [e.type, e] as const))('round-trips %s', (_t, e) => {
		expect(isHelioEvent(e)).toBe(true);
		const back = parseEvents(JSON.stringify([e]));
		expect(back).toEqual([e]);
	});

	it('round-trips the whole journal', () => {
		expect(parseEvents(JSON.stringify(events))).toEqual(events);
	});
});

describe('parseEvents rejections', () => {
	const ok = makeLog(sampleNewEvents())[0];

	it('refuses invalid JSON', () => {
		expect(parseEvents('{nope')).toBeInstanceOf(Error);
	});
	it('refuses non-arrays', () => {
		expect(parseEvents('{}')).toBeInstanceOf(Error);
	});
	it('refuses unknown types', () => {
		const r = parseEvents(JSON.stringify([{ ...ok, type: 'Mystery' }]));
		expect(r).toBeInstanceOf(Error);
		expect((r as Error).message).toContain('Mystery');
	});
	it('refuses future schema versions', () => {
		const r = parseEvents(JSON.stringify([{ ...ok, v: 2 }]));
		expect(r).toBeInstanceOf(Error);
		expect((r as Error).message).toContain('2');
	});
	it('refuses malformed envelopes and duplicate ids', () => {
		expect(parseEvents(JSON.stringify([{ ...ok, at: 'x' }]))).toBeInstanceOf(Error);
		expect(parseEvents(JSON.stringify([{ ...ok, payload: null }]))).toBeInstanceOf(Error);
		expect(parseEvents(JSON.stringify([ok, ok]))).toBeInstanceOf(Error);
	});
});
