import { describe, expect, it } from 'vitest';
import { canOfferUpdate, shouldRequestPersist } from '../../../src/lib/pwa/logic';
import type { HelioEvent } from '../../../src/lib/domain/events';

const started = {
	type: 'SessionStarted',
	payload: { sessionId: 's1', plan: { blocks: [] } }
} as unknown as HelioEvent;
const ended = {
	type: 'SessionEnded',
	payload: { sessionId: 's1', plan: { blocks: [] } }
} as unknown as HelioEvent;

describe('canOfferUpdate', () => {
	it('allows when no session runs', () => {
		expect(canOfferUpdate('/aujourdhui', [])).toBe(true);
		expect(canOfferUpdate('/aujourdhui', [started, ended])).toBe(true);
	});
	it('refuses during a running session', () => {
		expect(canOfferUpdate('/aujourdhui', [started])).toBe(false);
	});
	it('refuses on the session routes', () => {
		expect(canOfferUpdate('/seance', [])).toBe(false);
		expect(canOfferUpdate('/seance/remplacer', [])).toBe(false);
	});
});

describe('shouldRequestPersist', () => {
	it('waits for a finished session, once', () => {
		expect(shouldRequestPersist([started], false)).toBe(false);
		expect(shouldRequestPersist([started, ended], false)).toBe(true);
		expect(shouldRequestPersist([started, ended], true)).toBe(false);
	});
});
