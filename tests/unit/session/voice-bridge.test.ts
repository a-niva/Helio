import { describe, expect, it, vi } from 'vitest';
import { createVoiceSession } from '$lib/voice';
import {
	KEYWORD_FLASH_MS,
	POSE_LOCK_MS,
	createVoiceBridge,
	lockUntil,
	voicePhaseFor,
	type BridgeSession,
	type PhaseSnapshot
} from '$lib/session/voice-bridge';
import type { SetChannel, VoicePhase } from '$lib/domain';

type Fake = {
	-readonly [K in keyof BridgeSession]: BridgeSession[K];
} & { calls: string[]; cadences: unknown[] };

function fakeSession(): Fake {
	const calls: string[] = [];
	const cadences: unknown[] = [];
	const s: Fake = {
		calls,
		cadences,
		phase: 'set',
		paused: false,
		resumePrompt: false,
		sideSwitching: false,
		holdCountingDown: false,
		canCorrect: false,
		draft: { reps: 12 },
		current: { block: { blockId: 'b1' }, setIndex: 1 },
		lastSet: null,
		setDraft(patch) {
			s.draft = { ...s.draft, ...patch };
		},
		async validate(values, channel: SetChannel, filled, cadence) {
			if (cadence) cadences.push(cadence);
			calls.push(`validate ${values.reps} ${channel} [${filled}]`);
			return true;
		},
		async correct(patch, channel) {
			calls.push(`correct ${patch.reps} ${channel}`);
			return true;
		},
		async undo(channel) {
			calls.push(`undo ${channel}`);
			return true;
		},
		async skipRest() {
			calls.push('skipRest');
			return true;
		},
		startHold() {
			calls.push('startHold');
		},
		async stopHold(channel) {
			calls.push(`stopHold ${channel}`);
			return true;
		},
		cancelHold() {
			calls.push('cancelHold');
		},
		pulse() {}
	};
	return s;
}

/** Real voice session (L4) on a manual clock, fed like the controller does. */
function rig(extra: Partial<Parameters<typeof createVoiceBridge>[0]> = {}) {
	const session = fakeSession();
	let t = 0;
	const vs = createVoiceSession({ initialPhase: 'idle' });
	const phases: string[] = [];
	const timers: { at: number; fn: () => void }[] = [];
	const sounds: string[] = [];
	const bridge = createVoiceBridge({
		session,
		voice: {
			setPhase(p: VoicePhase, o) {
				phases.push(o?.keepCount ? `${p}+keep` : p);
				vs.setPhase(p, t, o);
			},
			setRestStart: (open) => vs.setRestStart(open)
		},
		sounds: { play: (id) => void sounds.push(id) },
		now: () => t,
		schedule: (fn, ms) => {
			const entry = { at: t + ms, fn };
			timers.push(entry);
			return () => void timers.splice(timers.indexOf(entry), 1);
		},
		...extra
	});
	const say = (text: string, final = false) => {
		for (const intent of vs.feed(text, final, t).intents) bridge.handleIntent(intent);
	};
	const advance = (ms: number) => {
		t += ms;
		vs.tick(t);
		for (const e of [...timers]) {
			if (e.at > t) continue;
			timers.splice(timers.indexOf(e), 1);
			e.fn();
		}
	};
	return { session, bridge, vs, say, advance, phases, sounds };
}

/** The session goes to rest after a set was logged. */
function toRest(r: ReturnType<typeof rig>, reps: number) {
	r.session.phase = 'rest';
	r.session.canCorrect = true;
	r.session.current = { block: { blockId: 'b1' }, setIndex: 2 };
	r.session.lastSet = {
		eventId: 'e1',
		blockId: 'b1',
		setIndex: 1,
		result: { mode: 'load_reps', reps }
	};
	r.bridge.sync();
}

const snap = (p: Partial<PhaseSnapshot>): PhaseSnapshot => ({
	phase: 'set',
	blocked: false,
	sideSwitching: false,
	countingDown: false,
	canCorrect: false,
	setKey: 'b:0',
	restKey: '',
	lastKey: '',
	lastReps: null,
	...p
});

describe('voicePhaseFor', () => {
	it('maps each session state to a voice phase', () => {
		expect(voicePhaseFor(snap({}))).toBe('set');
		expect(voicePhaseFor(snap({ sideSwitching: true }))).toBe('idle');
		expect(voicePhaseFor(snap({ phase: 'rest', canCorrect: true }))).toBe('correction');
		expect(voicePhaseFor(snap({ phase: 'rest' }))).toBe('rest');
		expect(voicePhaseFor(snap({ phase: 'hold_ready' }))).toBe('hold_ready');
		expect(voicePhaseFor(snap({ phase: 'hold_ready', countingDown: true }))).toBe('hold');
		expect(voicePhaseFor(snap({ phase: 'hold' }))).toBe('hold');
		expect(voicePhaseFor(snap({ phase: 'summary' }))).toBe('idle');
		expect(voicePhaseFor(snap({ phase: 'idle' }))).toBe('idle');
		expect(voicePhaseFor(snap({ paused: true } as never))).toBe('set');
		expect(voicePhaseFor(snap({ blocked: true }))).toBe('idle');
	});

	it('locks validation for 1.5 s after a posture change', () => {
		expect(POSE_LOCK_MS).toBe(1500);
		expect(lockUntil(10_000)).toBe(11_500);
	});
});

describe('counting', () => {
	it('drives the draft and the transcript (last three numbers)', () => {
		const r = rig();
		r.bridge.sync();
		expect(r.phases).toEqual(['set']);
		expect(r.bridge.state.count).toBeNull();
		r.say('un');
		r.say('un deux');
		r.say('un deux trois');
		r.say('un deux trois quatre');
		expect(r.session.draft.reps).toBe(4);
		expect(r.bridge.state.count).toBe(4);
		expect(r.bridge.state.numbers).toEqual([2, 3, 4]);
	});

	it('fills a missed number and reports it', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre cinq six huit');
		expect(r.bridge.state.count).toBe(8);
		expect(r.bridge.state.filled).toEqual([7]);
		expect(r.session.draft.reps).toBe(8);
	});

	it('ignores an out-of-range number and a weak homophone', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre cinq six sept huit');
		const before = r.bridge.state.countSeq;
		r.say('un deux trois quatre cinq six sept huit cette');
		expect(r.bridge.state.count).toBe(8);
		expect(r.bridge.state.countSeq).toBe(before);
	});

	it('plays one sound on the first rep heard, and again only after "annule"', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre', true);
		expect(r.sounds).toEqual(['first_rep']);
		r.say('annule', true);
		r.say('un', true);
		expect(r.sounds.filter((s) => s === 'first_rep')).toHaveLength(2);
	});

	it('resets the count on "annule" during the set', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois', true);
		r.say('annule', true);
		expect(r.bridge.state.count).toBeNull();
		expect(r.bridge.state.keyword).toBe('ANNULE');
		expect(r.session.calls).toEqual([]);
	});

	it('ignores counts while paused between two sides and when the session is not in a set', () => {
		const r = rig();
		r.bridge.sync();
		r.session.sideSwitching = true;
		r.bridge.handleIntent({ type: 'count', n: 3, filled: [] });
		expect(r.bridge.state.count).toBeNull();
		r.session.sideSwitching = false;
		r.session.phase = 'rest';
		r.bridge.handleIntent({ type: 'count', n: 3, filled: [] });
		expect(r.bridge.state.count).toBeNull();
	});

	it('adjusts with ± between 0 and 99', () => {
		const r = rig();
		r.bridge.sync();
		r.bridge.adjust(1);
		expect(r.session.draft.reps).toBe(13);
		expect(r.bridge.state.count).toBe(13);
		r.session.draft.reps = 99;
		r.bridge.adjust(1);
		expect(r.session.draft.reps).toBe(99);
		r.session.draft.reps = 0;
		r.bridge.adjust(-1);
		expect(r.session.draft.reps).toBe(0);
	});
});

describe('cadence of a counted set', () => {
	it('hands the offsets of each rep to the validation, a filled rep sharing its step', () => {
		const r = rig();
		r.bridge.sync();
		for (const w of ['un', 'deux', 'trois', 'quatre']) {
			r.say(w);
			r.advance(2000);
		}
		r.say('six');
		r.advance(100);
		r.say('six stop');
		expect(r.session.calls).toEqual(['validate 6 voice_counted [5]']);
		expect(r.session.cadences).toEqual([
			{ repOffsetsMs: [0, 2000, 4000, 6000, 8000, 8000], filled: [5] }
		]);
	});
	it('gives none for a total announced at once', () => {
		const r = rig();
		r.bridge.sync();
		r.say('douze');
		r.say('douze stop');
		expect(r.session.cadences).toEqual([]);
	});
});

describe('stop and the correction window', () => {
	it('"stop" validates with the voice channel, the filled numbers, and shows L-07 for 1 s', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre cinq six huit');
		r.say('un deux trois quatre cinq six huit stop');
		expect(r.session.calls).toEqual(['validate 8 voice_counted [7]']);
		expect(r.bridge.state.keyword).toBe('STOP · 8');
		r.advance(KEYWORD_FLASH_MS - 1);
		expect(r.bridge.state.keyword).toBe('STOP · 8');
		r.advance(2);
		expect(r.bridge.state.keyword).toBeNull();
	});

	it('"stop" at 0 validates nothing (spec 04 q.26 bis)', () => {
		const r = rig();
		r.bridge.sync();
		r.say('stop');
		expect(r.session.calls).toEqual([]);
	});

	it('"non onze" within 10 s corrects the total; the rest is untouched', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre cinq six sept huit neuf dix douze');
		r.say('un deux trois quatre cinq six sept huit neuf dix douze stop', true);
		toRest(r, 12);
		expect(r.phases.at(-1)).toBe('correction');
		r.advance(3000);
		r.say('non onze', true);
		expect(r.session.calls.at(-1)).toBe('correct 11 voice_counted');
		expect(r.session.calls.some((c) => c.startsWith('skipRest'))).toBe(false);
	});

	it('"non N" still corrects the last set after 10 s, for the whole rest', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois', true);
		r.say('un deux trois stop', true);
		toRest(r, 3);
		r.advance(10_500);
		r.session.canCorrect = false;
		r.bridge.sync();
		expect(r.phases.at(-1)).toBe('rest');
		r.say('non onze', true);
		expect(r.session.calls.filter((c) => c.startsWith('correct'))).toEqual([
			'correct 11 voice_counted'
		]);
		expect(r.session.calls.some((c) => c.startsWith('skipRest'))).toBe(false);
	});

	it('a number without "non" is not a correction', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois stop', true);
		toRest(r, 3);
		r.say('onze', true);
		expect(r.session.calls.filter((c) => c.startsWith('correct'))).toEqual([]);
	});

	it('does not "correct" to the value already logged', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois stop', true);
		toRest(r, 12);
		r.say('non douze', true);
		expect(r.session.calls.filter((c) => c.startsWith('correct'))).toEqual([]);
	});

	it('"annule" in the window undoes the set and keeps the count', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois quatre', true);
		r.say('un deux trois quatre stop', true);
		toRest(r, 4);
		r.advance(1000); // past the keyword cooldown
		r.say('annule', true);
		expect(r.session.calls.at(-1)).toBe('undo voice_counted');
		expect(r.sounds).toContain('cancel');
		// the session is back on the same set
		r.session.phase = 'set';
		r.session.canCorrect = false;
		r.session.current = { block: { blockId: 'b1' }, setIndex: 1 };
		r.session.draft = { reps: 4 };
		r.bridge.sync();
		expect(r.bridge.state.count).toBe(4);
		expect(r.vs.getPhase()).toBe('set');
		r.say('un deux trois quatre cinq', true);
		expect(r.bridge.state.count).toBe(5);
	});

	it('an undo by touch restores the count too', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois', true);
		r.say('un deux trois stop', true);
		toRest(r, 3);
		r.session.phase = 'set';
		r.session.canCorrect = false;
		r.session.current = { block: { blockId: 'b1' }, setIndex: 1 };
		r.session.draft = { reps: 3 };
		r.bridge.sync();
		expect(r.phases.at(-1)).toBe('set+keep');
		expect(r.bridge.state.count).toBe(3);
	});
});

describe('rest', () => {
	function restPast(remaining: number) {
		const r = rig();
		r.session.phase = 'rest';
		r.session.canCorrect = false;
		r.session.restRemainingS = remaining;
		r.session.lastSet = {
			eventId: 'e1',
			blockId: 'b1',
			setIndex: 1,
			result: { mode: 'load_reps', reps: 8 }
		};
		r.session.skipRest = async () => {
			r.session.calls.push('skipRest');
			r.session.phase = 'set';
			r.session.draft = { reps: null };
			r.session.current = { block: { blockId: 'b1' }, setIndex: 2 };
			return true;
		};
		r.bridge.sync();
		return r;
	}

	it('"un" past zero starts the set and counts rep 1', async () => {
		const r = restPast(-20);
		r.say('un', true);
		await vi.waitFor(() => expect(r.bridge.state.count).toBe(1));
		expect(r.session.calls).toEqual(['skipRest']);
		expect(r.session.draft.reps).toBe(1);
		expect(r.phases.at(-1)).toBe('set');
		r.say('deux', false);
		expect(r.bridge.state.count).toBe(2);
	});

	it('"un" with 1:00 left or another number is ignored', () => {
		const r = restPast(60);
		r.say('un', true);
		r.say('trois', true);
		expect(r.session.calls).toEqual([]);
		const q = restPast(5);
		q.say('trois', true);
		expect(q.session.calls).toEqual([]);
	});

	it('"stop" and "go" skip the rest, once the window has closed', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois stop', true);
		toRest(r, 3);
		r.advance(10_500);
		r.session.canCorrect = false;
		r.bridge.sync();
		r.say('go', true);
		expect(r.session.calls.at(-1)).toBe('skipRest');
		expect(r.bridge.state.keyword).toBe('GO');
	});

	it('a new set starts from zero', () => {
		const r = rig();
		r.bridge.sync();
		r.say('un deux trois stop', true);
		toRest(r, 3);
		r.advance(10_500);
		r.session.phase = 'set';
		r.session.canCorrect = false;
		r.session.current = { block: { blockId: 'b1' }, setIndex: 2 };
		r.session.draft = { reps: 12 };
		r.bridge.sync();
		expect(r.bridge.state.count).toBeNull();
		expect(r.bridge.state.numbers).toEqual([]);
		r.say('un', false);
		expect(r.bridge.state.count).toBe(1);
	});
});

describe('isometric', () => {
	function restBeforeHold() {
		const r = rig();
		r.session.phase = 'rest';
		r.session.lastSet = {
			eventId: 'e1',
			blockId: 'b1',
			setIndex: 1,
			result: { mode: 'isometric', reps: 0 }
		};
		r.session.skipRest = async () => {
			r.session.calls.push('skipRest');
			r.session.phase = 'hold_ready';
			return true;
		};
		r.bridge.sync();
		return r;
	}

	it('a single "go" during the rest ends it and starts the hold', async () => {
		const r = restBeforeHold();
		r.say('go', true);
		await vi.waitFor(() => expect(r.session.calls).toEqual(['skipRest', 'startHold']));
	});

	it('"stop" during the rest only ends it', async () => {
		const r = restBeforeHold();
		r.say('stop', true);
		await vi.waitFor(() => expect(r.session.calls).toEqual(['skipRest']));
		await Promise.resolve();
		expect(r.session.calls).toEqual(['skipRest']);
	});

	it('"go" does not chain the hold while the sides switch', async () => {
		const r = restBeforeHold();
		r.session.sideSwitching = true;
		r.say('go', true);
		await Promise.resolve();
		await Promise.resolve();
		expect(r.session.calls).not.toContain('startHold');
	});

	it('"go" before a normal set does not start a hold', async () => {
		const r = rig();
		r.session.phase = 'rest';
		r.bridge.sync();
		r.say('go', true);
		await Promise.resolve();
		await Promise.resolve();
		expect(r.session.calls).toEqual(['skipRest']);
	});

	it('"go" starts, "stop" stops, and "stop" during the countdown cancels it', () => {
		const r = rig();
		r.session.phase = 'hold_ready';
		r.bridge.sync();
		expect(r.phases.at(-1)).toBe('hold_ready');
		r.say('go', true);
		expect(r.session.calls).toEqual(['startHold']);
		r.session.holdCountingDown = true;
		r.bridge.sync();
		r.advance(1000); // past the keyword cooldown
		r.say('stop', true);
		expect(r.session.calls.at(-1)).toBe('cancelHold');

		r.session.holdCountingDown = false;
		r.bridge.sync();
		expect(r.vs.getPhase()).toBe('hold_ready');
		r.session.phase = 'hold';
		r.bridge.sync();
		r.advance(1000);
		r.say('stop', true);
		expect(r.session.calls.at(-1)).toBe('stopHold voice_counted');
	});

	it('"annule" cancels a running hold', () => {
		const r = rig();
		r.session.phase = 'hold';
		r.bridge.sync();
		r.say('annule', true);
		expect(r.session.calls.at(-1)).toBe('cancelHold');
	});
});

describe('blocked states', () => {
	it('puts the voice on idle while paused, and back after', () => {
		const r = rig();
		r.bridge.sync();
		r.session.paused = true;
		r.bridge.sync();
		expect(r.phases.at(-1)).toBe('idle');
		r.session.paused = false;
		r.bridge.sync();
		expect(r.phases.at(-1)).toBe('set');
	});

	it('does not touch the voice again when nothing changed', () => {
		const r = rig();
		r.bridge.sync();
		r.bridge.sync();
		r.bridge.sync();
		expect(r.phases).toEqual(['set']);
		r.bridge.sync(true);
		expect(r.phases).toEqual(['set', 'set']);
	});

	it('notifies subscribers synchronously', () => {
		const r = rig();
		r.bridge.sync();
		const seen = vi.fn();
		r.bridge.subscribe(seen);
		r.bridge.handleIntent({ type: 'count', n: 1, filled: [] });
		expect(seen).toHaveBeenCalledTimes(1);
		expect(seen.mock.calls[0][0].count).toBe(1);
	});
});

describe('not understood sound', () => {
	it('plays at most once every 3 s', () => {
		const r = rig();
		r.bridge.notUnderstood();
		r.advance(1000);
		r.bridge.notUnderstood();
		r.advance(1900);
		r.bridge.notUnderstood();
		expect(r.sounds.filter((s) => s === 'not_understood')).toHaveLength(1);
		r.advance(200);
		r.bridge.notUnderstood();
		expect(r.sounds.filter((s) => s === 'not_understood')).toHaveLength(2);
	});
});

describe('rejected number', () => {
	it('shows « n ? » for 1 s and rings once', () => {
		const r = rig();
		r.bridge.rejectNumber(14);
		expect(r.bridge.state.rejected?.n).toBe(14);
		expect(r.sounds.filter((s) => s === 'not_understood')).toHaveLength(1);
		r.advance(999);
		expect(r.bridge.state.rejected?.n).toBe(14);
		r.advance(2);
		expect(r.bridge.state.rejected).toBeNull();
	});

	it('does not move the counter and is throttled to one sound per 3 s', () => {
		const r = rig();
		r.bridge.rejectNumber(14);
		r.advance(500);
		r.bridge.rejectNumber(15);
		expect(r.bridge.state.count).toBeNull();
		expect(r.bridge.state.rejected?.n).toBe(15);
		expect(r.sounds.filter((s) => s === 'not_understood')).toHaveLength(1);
	});
});

describe('voice set report (cue « 8, c’est noté »)', () => {
	const run = (feed: (r: ReturnType<typeof rig>) => void) => {
		const got: [number, boolean][] = [];
		const r = rig({ onVoiceSet: (reps, uncertain) => void got.push([reps, uncertain]) });
		r.session.phase = 'set';
		feed(r);
		r.bridge.handleIntent({ type: 'validate' });
		return got;
	};

	it('a clean count is certain', () => {
		expect(
			run((r) => {
				for (const n of [1, 2, 3]) r.bridge.handleIntent({ type: 'count', n, filled: [] });
			})
		).toEqual([[3, false]]);
	});

	it('filled-in reps, an announced total or a refused number are not', () => {
		expect(run((r) => r.bridge.handleIntent({ type: 'count', n: 3, filled: [1, 2] }))).toEqual([
			[3, true]
		]);
		expect(run((r) => r.bridge.handleIntent({ type: 'announce_total', n: 8 }))).toEqual([
			[8, true]
		]);
		expect(
			run((r) => {
				r.bridge.handleIntent({ type: 'count', n: 1, filled: [] });
				r.bridge.rejectNumber(14);
			})
		).toEqual([[1, true]]);
	});
});

describe('muted while a sheet is open', () => {
	it('ignores what is said, then counts on from where it was', () => {
		let muted = false;
		const r = rig({ muted: () => muted });
		r.bridge.sync();
		r.say('un deux trois', true);
		muted = true;
		r.bridge.sync();
		r.say('quatre cinq', true);
		expect(r.bridge.state.count).toBe(3);
		muted = false;
		r.bridge.sync();
		r.say('quatre', true);
		expect(r.bridge.state.count).toBe(4);
		expect(r.session.draft.reps).toBe(4);
	});

	it('does not end the rest on a word said over a sheet', () => {
		let muted = true;
		const r = rig({ muted: () => muted });
		r.session.phase = 'rest';
		r.bridge.sync();
		r.bridge.handleIntent({ type: 'skip_rest' });
		expect(r.session.calls).toEqual([]);
		muted = false;
		r.bridge.handleIntent({ type: 'skip_rest' });
		expect(r.session.calls).toEqual(['skipRest']);
	});
});
