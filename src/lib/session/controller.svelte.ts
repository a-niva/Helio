import { tick } from 'svelte';
import { audioPrefs, REST_COUNTDOWN_MIN_REST_S } from './cues';
import { EXAMPLE_EQUIPMENT, EXERCISES, exerciseById } from '$lib/catalog';
import {
	createJournal,
	currentEquipment,
	currentSession,
	currentSettings,
	db,
	effectiveSets,
	groupWorkouts,
	BREAK_MS,
	lastPerformance,
	type EffectiveSet,
	type Journal,
	type LastPerformance,
	type SessionState
} from '$lib/db';
import type {
	Equipment,
	Exercise,
	ExerciseBlock,
	HelioEvent,
	Load,
	NewEvent,
	PlannedSet,
	Readiness,
	SessionFeeling,
	SessionPlan,
	SetChannel,
	SetResult,
	Settings,
	SoundId,
	Suggestion,
	SwapReason,
	WakeLockControl
} from '$lib/domain';
import type { ExtendedHapticPattern } from '$lib/device/haptics';
import type { SetResultExt, SideValues } from '$lib/domain/ext-l6';
import {
	isSetCadence,
	type NewSetCadence,
	type SetCadence,
	type SetCadencePayload
} from '$lib/domain/ext-l9';
import { withTransition } from '$lib/ui/motion';
import { STR } from '$lib/ui/strings.fr';
import { applyAdjustments, carryLoad, type AdjustFn } from './adjust';
import { baseId, isHandPicked, isOpenBlock } from './blocks';
import { createClockStore, type ClockStore } from './clock-store';
import { withSides } from './correct';
import { createDraftStore, type DraftStore } from './draft-store';
import { buildDemoPlan, type DemoOptions } from './demo-plan';
import { exerciseName } from './format';

export const UNDO_WINDOW_MS = 5000;
export const CORRECT_WINDOW_MS = 10000;
const NOTICE_MS = 5000;
/** Pause between the two sides of an unilateral set (P-08). */
export const SIDE_SWITCH_MS = 5000;
/** Back in the foreground after this long: ask before resuming (L-18). */
export const AWAY_PROMPT_MS = 30 * 60 * 1000;
/** Name of a free session (Séance libre). */
export const FREE_SESSION_NAME = 'Séance libre';

/** An exercise chosen in the picker (S27), with the coach's starting values (`PickRow` fits). */
export interface PickedExercise {
	exerciseId: string;
	sets: PlannedSet[];
	restS: number;
	suggestion: Suggestion | null;
}
/** Screen lock missing this long during a session on screen: show the warning. */
export const SCREEN_WARN_MS = 4000;
/** Delay between two lock requests while it stays missing. */
export const WAKE_RETRY_EVERY_MS = 5000;
/** Extra rest after the last set of an exercise (N-02). */
export const TRANSITION_REST_BONUS_S = 30;
/** The loop never waits longer than this for a view transition (effort: stay responsive). */
export const TRANSITION_GUARD_MS = 400;
const DEFAULT_TICK_MS = 250;

/** `idle` = no running session. */
export type SessionPhase = 'idle' | 'set' | 'rest' | 'hold_ready' | 'hold' | 'pick' | 'summary';

/** Values entered for a set; anything missing falls back to the on-screen draft. */
export interface SetValues {
	reps?: number | null;
	holdS?: number | null;
	load?: Load;
	rir?: number | null;
}

export interface SetDraft {
	load: Load;
	reps: number | null;
	holdS: number | null;
	rir: number | null;
}

export interface CurrentSet {
	block: ExerciseBlock;
	exercise: Exercise | undefined;
	name: string;
	planned: PlannedSet;
	blockIndex: number;
	setIndex: number;
	setCount: number;
	/** No planned number of sets; `number` counts the sets of this exercise. */
	open: boolean;
	number: number;
}

export interface Notice {
	id: number;
	kind: 'set' | 'skip';
	message: string;
	expiresAt: number;
	blockId?: string;
}

export interface SessionDevice {
	sounds?: { play(id: SoundId): void; enabled: boolean };
	haptics?: { pulse(p: ExtendedHapticPattern): void; enabled: boolean };
	wakeLock?: WakeLockControl;
}

export interface ControllerOptions {
	journal?: Journal;
	now?: () => number;
	device?: SessionDevice;
	tickMs?: number;
	/** In-session coach corrections (L10); without it the planned values stay as they are. */
	adjust?: AdjustFn;
	/** Keeps pauses across a page reload. Tests inject their own storage. */
	clockStore?: ClockStore;
	/** Keeps the values entered for the next set across a page reload. */
	draftStore?: DraftStore;
	/** Wraps each phase change (default: view transition). Tests inject a spy. */
	transition?: (update: () => void | Promise<void>) => Promise<void>;
}

/** Event types that change the screen: their state update runs inside a transition. */
const PHASE_EVENTS = new Set<string>([
	'SetLogged',
	'SetUndone',
	'RestEnded',
	'ExerciseSkipped',
	'BlockAdded'
]);

type HoldMode = 'ready' | 'countdown' | 'running';

function draftOf(set: PlannedSet): SetDraft {
	return {
		load: set.load,
		reps: set.mode === 'isometric' ? null : (set.plannedReps ?? set.repsMax ?? 0),
		holdS: set.mode === 'isometric' ? (set.holdS ?? 0) : null,
		rir: null
	};
}

/**
 * Reactive session loop. The journal is the single source of truth: every action appends an
 * event, then the state is recomputed with the `$lib/db` views. Public verbs mirror the
 * `VoiceIntent`s of `$lib/domain/voice.ts`.
 */
export class SessionController {
	/** True once the journal has been read. */
	ready = $state(false);
	events = $state.raw<HelioEvent[]>([]);
	/** Ticking clock (ms), refreshed every `tickMs` and after each action. */
	nowMs = $state(0);
	/** Values shown on the set screen; reset when the position changes. */
	draft = $state<SetDraft>({ load: { kind: 'none' }, reps: 0, holdS: null, rir: null });
	notice = $state<Notice | null>(null);
	/** UI flag: the correction sheet (opened from the toast or the last set) is showing. */
	correctionOpen = $state(false);
	/** UI flags of the pause sheet (S26) and the session plan sheet (S10). */
	pauseOpen = $state(false);
	planOpen = $state(false);
	paused = $state(false);
	/** L-18: back after a long absence, waiting for "Reprendre" or "Finir là". */
	resumePrompt = $state(false);
	/** Bilan: the session is ended after the undo window. */
	justFinished = $state(false);
	/** Block whose load and reps were confirmed with « Commencer ». */
	confirmedBlock = $state('');
	/** A sheet setting up the next set is open: an automatic start waits for it to close. */
	settingUp = $state(false);
	/** Bumped at each natural end of rest (M-06b veil). */
	restEndSignal = $state(0);
	/** Unilateral: side being done, and end of the 5 s change-of-side pause (0 = none). */
	side = $state<'left' | 'right'>('left');
	sideSwitchEnd = $state(0);
	/** False when the screen lock has been missing for a while during a session on screen. */
	screenAwake = $state(true);

	#journal: Journal;
	#now: () => number;
	#device: SessionDevice;
	#tickMs: number;
	#timer: ReturnType<typeof setInterval> | undefined;
	#transition: NonNullable<ControllerOptions['transition']>;
	#adjust: AdjustFn | undefined;
	#clockStore: ClockStore;
	#draftStore: DraftStore;
	/** Session the in-memory clock adjustments belong to. */
	#clockOwner: string | null = null;
	#adjustedAt = 0;
	#queue: Promise<unknown> = Promise.resolve();
	#pausedAt = $state(0);
	#pausedTotalMs = $state(0);
	#restShift = $state<{ setId: string; ms: number }>({ setId: '', ms: 0 });
	#left = $state.raw<SideValues | null>(null);
	#tickedRest = '';
	#hiddenAt = 0;
	#repPending = false;
	#repTimer: ReturnType<typeof setTimeout> | undefined;
	#noticeId = 0;
	/** The journal as stored: `events` is its view grouped by 3 h slot. */
	#raw: HelioEvent[] = [];
	#draftKey = '';
	/** The planned values the draft started from, to follow them until the user changes something. */
	#draftBase = '';
	#settling = false;
	#lockWanted = false;
	#lockMissSince = 0;
	#lockRetryAt = 0;
	#forceSummary = $state(false);
	#zeroed = '';
	#holdMode = $state<HoldMode>('ready');
	#holdCountdownEnd = $state(0);
	#holdStartedAt = $state(0);
	#holdPinged = false;
	#lastCountdown = 0;

	session = $derived<SessionState | null>(currentSession(this.events));
	settings = $derived<Settings>(currentSettings(this.events));
	equipment = $derived<Equipment>(currentEquipment(this.events) ?? EXAMPLE_EQUIPMENT);

	/** Block, exercise and planned values of the set to do next (also during rest). */
	current = $derived.by<CurrentSet | null>(() => {
		const s = this.session;
		if (!s?.position) return null;
		const { blockIndex, setIndex } = s.position;
		const block = s.blocks[blockIndex].block;
		const last = this.lastSet;
		const raw = block.sets[setIndex];
		const adjusted =
			this.#adjust && last && last.blockId === block.blockId
				? applyAdjustments(
						raw,
						this.#adjust(this.events, s.sessionId, last.eventId),
						block.blockId,
						setIndex
					)
				: raw;
		// a block moved or resumed keeps its base id: the load chosen before still holds
		const prev = s.sets.findLast(
			(x) => x.exerciseId === block.exerciseId && baseId(x.blockId) === baseId(block.blockId)
		);
		const planned = prev
			? carryLoad(
					raw,
					adjusted,
					s.blocks.find((b) => b.block.blockId === prev.blockId)?.block.sets[prev.setIndex],
					prev.result
				)
			: adjusted;
		return {
			block,
			exercise: exerciseById(block.exerciseId),
			name: exerciseName(block.exerciseId),
			planned,
			blockIndex,
			setIndex,
			setCount: block.sets.length,
			open: isOpenBlock(block.blockId),
			number: s.sets.filter((x) => x.exerciseId === block.exerciseId).length + 1
		};
	});

	/** The next set with the values on screen: what every announcement and preview must show. */
	upcoming = $derived.by<PlannedSet | null>(() => {
		const planned = this.current?.planned;
		if (!planned) return null;
		const { load, reps, holdS } = this.draft;
		return planned.mode === 'isometric'
			? { ...planned, load, holdS }
			: { ...planned, load, plannedReps: reps };
	});

	/** Sets done so far, in journal order. */
	setsDone = $derived<EffectiveSet[]>(this.session?.sets ?? []);
	lastSet = $derived<EffectiveSet | null>(this.setsDone.at(-1) ?? null);
	/** SetCadence of the last set, when it has one (L9). */
	lastCadence = $derived<SetCadencePayload | null>(this.#cadenceOf(this.lastSet?.eventId) ?? null);

	#endedRests = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local, rebuilt on each derivation
		const ids = new Set<string>();
		const id = this.session?.sessionId;
		for (const e of this.events)
			if (e.type === 'RestEnded' && e.payload.sessionId === id) ids.add(e.payload.afterSetEventId);
		return ids;
	});

	#rest = $derived.by(() => {
		const s = this.session;
		const last = this.lastSet;
		if (!s || !last || this.#forceSummary || this.#endedRests.has(last.eventId)) return null;
		// A free session keeps the rest after its last exercise: the next one is picked meanwhile.
		if (!s.position && !s.free) return null;
		const block = s.blocks.find((b) => b.block.blockId === last.blockId)?.block;
		const fixed = this.settings.session.rest === 'fixed';
		const baseS = fixed ? this.settings.session.fixedRestS : (block?.restS ?? 90);
		const shift = this.#restShift.setId === last.eventId ? this.#restShift.ms : 0;
		const transition = !s.position || baseId(last.blockId) !== baseId(s.position.blockId);
		const bonus = transition ? TRANSITION_REST_BONUS_S : 0;
		return {
			afterSetEventId: last.eventId,
			startedAt: last.at + shift,
			plannedS: Math.max(0, baseS + bonus),
			note: fixed ? 'fixe' : 'habituel',
			transition
		};
	});

	phase = $derived.by<SessionPhase>(() => {
		const s = this.session;
		if (!s) return 'idle';
		if (this.#forceSummary) return 'summary';
		// Free session with nothing left: rest after the last exercise, then pick the next (S28).
		if (!s.position) return !s.free ? 'summary' : this.#rest ? 'rest' : 'pick';
		if (this.#rest) return 'rest';
		if (this.current?.planned.mode === 'isometric')
			return this.#holdMode === 'running' ? 'hold' : 'hold_ready';
		return 'set';
	});

	restTotalS = $derived(this.#rest?.plannedS ?? 0);
	restNote = $derived(this.#rest?.note ?? '');
	/** The rest after the last set of an exercise: shows the next exercise (S23). */
	inTransition = $derived(this.#rest?.transition ?? false);
	/** Clock frozen while paused. */
	clockMs = $derived(this.paused ? this.#pausedAt : this.nowMs);
	/** Session time without pauses (ms). */
	elapsedMs = $derived(
		this.session ? Math.max(0, this.clockMs - this.session.startedAt - this.#pausedTotalMs) : 0
	);
	/** Seconds left (negative once over). */
	restRemainingS = $derived(
		this.#rest
			? Math.ceil((this.#rest.startedAt + this.#rest.plannedS * 1000 - this.clockMs) / 1000)
			: 0
	);

	undoRemainingMs = $derived(
		this.lastSet ? Math.max(0, UNDO_WINDOW_MS - (this.nowMs - this.lastSet.at)) : 0
	);
	correctRemainingMs = $derived(
		this.lastSet ? Math.max(0, CORRECT_WINDOW_MS - (this.nowMs - this.lastSet.at)) : 0
	);
	canUndo = $derived(this.undoRemainingMs > 0);
	canCorrect = $derived(this.correctRemainingMs > 0);
	/** The correction sheet stays available for the whole rest, like {@link correct}. */
	canFix = $derived(
		this.canCorrect || (!!this.lastSet && this.#rest?.afterSetEventId === this.lastSet.eventId)
	);

	/** The exercise being done sets each side separately. */
	unilateral = $derived(!!this.current?.exercise?.unilateral);
	sideSwitching = $derived(this.sideSwitchEnd > 0);
	sideSwitchRemainingS = $derived(
		this.sideSwitchEnd > 0 ? Math.max(1, Math.ceil((this.sideSwitchEnd - this.nowMs) / 1000)) : 0
	);
	/** Left side value, once done (shown while doing the right side). */
	leftDone = $derived<SideValues | null>(
		this.side === 'right' || this.sideSwitchEnd > 0 ? this.#left : null
	);

	/** Isometric: seconds left of the 3-2-1 before the chrono starts (0 = not counting down). */
	holdCountdownS = $derived(
		this.#holdMode === 'countdown'
			? Math.max(1, Math.ceil((this.#holdCountdownEnd - this.nowMs) / 1000))
			: 0
	);
	holdCountingDown = $derived(this.#holdMode === 'countdown');
	holdElapsedS = $derived(
		this.#holdMode === 'running' ? Math.max(0, (this.clockMs - this.#holdStartedAt) / 1000) : 0
	);

	/** Same exercise, previous session. */
	previous = $derived<LastPerformance | null>(
		this.current ? lastPerformance(this.events, this.current.block.exerciseId) : null
	);

	constructor(opts: ControllerOptions = {}) {
		this.#journal = opts.journal ?? createJournal(db);
		this.#now = opts.now ?? Date.now;
		this.#device = opts.device ?? {};
		this.#tickMs = opts.tickMs ?? DEFAULT_TICK_MS;
		this.#transition = opts.transition ?? withTransition;
		this.#adjust = opts.adjust;
		this.#clockStore = opts.clockStore ?? createClockStore();
		this.#draftStore = opts.draftStore ?? createDraftStore();
		this.nowMs = this.#now();
	}

	// ----- lifecycle -----

	/** Read the journal (resume point) and start ticking. */
	async attach(): Promise<void> {
		this.#raw = await this.#journal.rawEvents();
		this.nowMs = this.#now();
		this.events = groupWorkouts(this.#raw, this.nowMs);
		this.#restoreClock();
		this.#afterChange();
		this.#restoreDraft();
		const lastEventAt = this.events.at(-1)?.at;
		// A pause already taken off the clock is not an absence to take off again.
		const lastAt = lastEventAt === undefined ? undefined : Math.max(lastEventAt, this.#adjustedAt);
		if (
			this.session &&
			!this.paused &&
			lastAt !== undefined &&
			this.nowMs - lastAt > AWAY_PROMPT_MS
		) {
			this.#hiddenAt = lastAt;
			this.resumePrompt = true;
		}
		this.#tickZero(true);
		await this.#settleRest(true);
		this.ready = true;
		clearInterval(this.#timer);
		this.#timer = setInterval(() => this.tick(), this.#tickMs);
	}

	detach(): void {
		// the journal moves on while the screens are away: read it again before trusting it
		this.ready = false;
		clearInterval(this.#timer);
		this.#timer = undefined;
		this.#lockWanted = false;
		void this.#device.wakeLock?.release();
	}

	/** Refresh the clock; ends a rest that ran out, advances isometric countdown and notices. */
	tick(): void {
		this.nowMs = this.#now();
		this.#tickWakeLock();
		if (this.#hiddenAt && !this.resumePrompt && this.session && !this.paused)
			if (this.nowMs - this.#hiddenAt > AWAY_PROMPT_MS) this.resumePrompt = true;
		if (this.notice && this.nowMs >= this.notice.expiresAt) this.notice = null;
		if (this.sideSwitchEnd > 0 && this.nowMs >= this.sideSwitchEnd) this.#endSideSwitch();
		if (!this.paused && !this.resumePrompt) {
			this.#tickHold();
			this.#tickRest();
			this.#tickZero(false);
		}
		void this.#settleRest(false);
	}

	/** Keeps the screen on during a session: asks again for a lost lock, warns if it stays lost. */
	#tickWakeLock(): void {
		const lock = this.#device.wakeLock;
		const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
		if (!lock || !this.#lockWanted || hidden || lock.held) {
			this.#lockMissSince = 0;
			this.screenAwake = true;
			return;
		}
		if (!this.#lockMissSince) this.#lockMissSince = this.nowMs;
		if (this.nowMs >= this.#lockRetryAt) {
			this.#lockRetryAt = this.nowMs + WAKE_RETRY_EVERY_MS;
			void lock.acquire();
		}
		this.screenAwake = this.nowMs - this.#lockMissSince < SCREEN_WARN_MS;
	}

	// ----- pause and absence (N-05) -----

	/** Freeze the session clock and the rest, and open the pause sheet. */
	pause(): void {
		if (!this.session || this.paused) return;
		this.#pausedAt = this.#now();
		this.nowMs = this.#pausedAt;
		this.paused = true;
		this.pauseOpen = true;
		if (this.holdCountingDown) this.cancelHold();
		this.#saveClock();
	}

	resume(): void {
		if (!this.paused) return;
		const t = this.#now();
		this.#skipClock(t - this.#pausedAt);
		this.paused = false;
		this.pauseOpen = false;
		this.nowMs = t;
		this.#adjustedAt = t;
		this.#saveClock();
	}

	/** The page went to the background. */
	noteHidden(): void {
		if (!this.#hiddenAt) this.#hiddenAt = this.#now();
	}

	/** Back in the foreground: after more than 30 min, ask before resuming (L-18). */
	noteVisible(): void {
		const t = this.#now();
		this.nowMs = t;
		// a slot left in the background may be over
		this.events = groupWorkouts(this.#raw, t);
		this.#afterChange();
		if (this.#hiddenAt && this.session && !this.paused && t - this.#hiddenAt > AWAY_PROMPT_MS)
			this.resumePrompt = true;
		else if (!this.resumePrompt) this.#hiddenAt = 0;
	}

	/** "Reprendre": the time spent away does not count; the screen is as it was. */
	resumeFromAway(): void {
		if (!this.resumePrompt) return;
		const t = this.#now();
		this.#skipClock(t - this.#hiddenAt);
		this.#hiddenAt = 0;
		this.resumePrompt = false;
		this.nowMs = t;
		this.#adjustedAt = t;
		this.#saveClock();
	}

	/** "Finir là". */
	finishFromAway(): void {
		this.#hiddenAt = 0;
		this.resumePrompt = false;
		this.requestSummary();
	}

	/** Make `ms` of wall time not count for the session clock, the rest and the chrono. */
	#skipClock(ms: number): void {
		if (ms <= 0) return;
		this.#pausedTotalMs += ms;
		const rest = this.#rest;
		if (rest) {
			const base = this.#restShift.setId === rest.afterSetEventId ? this.#restShift.ms : 0;
			this.#restShift = { setId: rest.afterSetEventId, ms: base + ms };
		}
		if (this.#holdMode === 'running') this.#holdStartedAt += ms;
	}

	#saveClock(): void {
		const s = this.session;
		if (!s) return;
		this.#clockOwner = s.sessionId;
		this.#clockStore.write(s.sessionId, {
			pausedTotalMs: this.#pausedTotalMs,
			restShift: { ...this.#restShift },
			pausedAt: this.paused ? this.#pausedAt : null,
			adjustedAt: this.#adjustedAt
		});
	}

	#restoreClock(): void {
		const id = this.session?.sessionId;
		const saved = id ? this.#clockStore.read(id) : null;
		if (!id || !saved) return;
		this.#clockOwner = id;
		this.#pausedTotalMs = saved.pausedTotalMs;
		this.#restShift = saved.restShift;
		this.#adjustedAt = saved.adjustedAt;
		this.paused = saved.pausedAt !== null;
		this.pauseOpen = this.paused;
		this.#pausedAt = saved.pausedAt ?? 0;
	}

	#saveDraft(): void {
		if (!this.session || !this.#draftKey) return;
		this.#draftStore.write({
			key: this.#draftKey,
			draft: $state.snapshot(this.draft) as SetDraft,
			confirmed: this.confirmedBlock
		});
	}

	#restoreDraft(): void {
		const saved = this.#draftKey ? this.#draftStore.read(this.#draftKey) : null;
		if (!saved) return;
		this.draft = saved.draft;
		this.confirmedBlock = saved.confirmed;
	}

	/** Adjustments never outlive their session. */
	#dropStaleClock(): void {
		const id = this.session?.sessionId ?? null;
		if (id === null) this.#clockStore.clear();
		if (this.#clockOwner === null || this.#clockOwner === id) return;
		this.#clockOwner = null;
		this.#pausedTotalMs = 0;
		this.#restShift = { setId: '', ms: 0 };
		this.#adjustedAt = 0;
		this.paused = false;
		this.pauseOpen = false;
	}

	#tickRest(): void {
		const rest = this.#rest;
		if (!rest || rest.afterSetEventId === this.#tickedRest) return;
		if (this.restRemainingS > 10 || this.restRemainingS < 1) return;
		this.#tickedRest = rest.afterSetEventId;
		// The soft tick belongs to the full verbosity: the spoken announcements. The spoken
		// « Dix secondes » (cue restCountdown) replaces it on rests long enough to carry it.
		if (this.settings.voice.nextSetAnnouncement !== 'voice') return;
		if (audioPrefs(this.events).cue.restCountdown && this.restTotalS >= REST_COUNTDOWN_MIN_REST_S)
			return;
		this.#device.sounds?.play('rest_tick');
	}

	// ----- session -----

	async startSession(plan: SessionPlan, readiness: Readiness | null = null): Promise<boolean> {
		return this.#run(async () => {
			if (this.session) return false;
			await this.#append({
				type: 'SessionStarted',
				payload: { sessionId: plan.sessionId, plan, readiness }
			});
			this.justFinished = false;
			return true;
		});
	}

	/**
	 * Free session (SEANCE-LIBRE.md §7.1): an empty plan; exercises come from the picker. With
	 * `first`, the session opens straight on that exercise (S13 « Faire maintenant »).
	 */
	async startFree(first: PickedExercise | null = null): Promise<boolean> {
		const ok = await this.startSession({
			// time + random part: two free sessions started in the same millisecond never collide
			sessionId: `F${this.#now().toString(36)}${Math.random().toString(36).slice(2, 7)}`,
			name: FREE_SESSION_NAME,
			blocks: [],
			estimatedMin: 0,
			checks: []
		});
		if (ok && first) await this.addExercise(first);
		return ok;
	}

	/** Free session left before any set (« Annuler la séance »): no bilan, no trace in the history. */
	async discardEmpty(): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			if (!s || !s.free || s.sets.length > 0) return false;
			await this.#append({ type: 'SessionAbandoned', payload: { sessionId: s.sessionId } });
			this.notice = null;
			return true;
		});
	}

	startDemo(opts: DemoOptions = {}): Promise<boolean> {
		return this.startSession(buildDemoPlan(EXERCISES, this.equipment, this.#now(), opts));
	}

	pulse(p: ExtendedHapticPattern): void {
		this.#device.haptics?.pulse(p);
	}

	/** Equipment changed from a session screen (bare bar weight). */
	async saveEquipment(equipment: Equipment): Promise<void> {
		await this.#run(() =>
			this.#append({ type: 'EquipmentChanged', payload: { equipment } }, false)
		);
	}

	// ----- set loop (verbs mirror VoiceIntent) -----

	/** Update the on-screen values (steppers, rir). */
	setDraft(patch: Partial<SetDraft>): void {
		this.draft = { ...this.draft, ...patch };
		this.#saveDraft();
		if ('reps' in patch) this.#markRepCount();
	}

	/** « Commencer »: load and reps are set, the set begins. */
	confirmSet(): void {
		this.confirmedBlock = this.session?.position?.blockId ?? '';
		this.#saveDraft();
	}

	/**
	 * Log the current set. Without `values`, the on-screen draft (the planned values unless the user
	 * changed them) is used. In an isometric set, validating while the chrono runs stops it.
	 */
	async validate(
		values: SetValues = {},
		channel: SetChannel = 'tap',
		voiceFilled: number[] = [],
		cadence: Omit<SetCadencePayload, 'setEventId'> | null = null
	): Promise<boolean> {
		return this.#run(async () => {
			if (this.phase === 'hold') values = { holdS: this.#holdResult(), ...values };
			return this.#logSet(values, channel, voiceFilled, cadence);
		});
	}

	/** Patch the last set within 10 s of its validation, or for as long as its rest is open. */
	async correct(patch: Partial<SetResult>, channel: SetChannel = 'tap'): Promise<boolean> {
		const t = this.#now();
		return this.#run(async () => {
			const last = this.lastSet;
			if (!last) return false;
			const restOpen = this.phase === 'rest' && this.#rest?.afterSetEventId === last.eventId;
			if (!restOpen && t - last.at > CORRECT_WINDOW_MS) return false;
			await this.#append({
				type: 'SetCorrected',
				payload: { setEventId: last.eventId, patch: withSides(last.result, patch), channel }
			});
			return true;
		});
	}

	/** Undo the last set within 5 s and go back to it, with the values that were entered. */
	async undo(channel: SetChannel = 'tap'): Promise<boolean> {
		const t = this.#now();
		return this.#run(async () => {
			const last = this.lastSet;
			if (!last || t - last.at > UNDO_WINDOW_MS) return false;
			await this.#append({ type: 'SetUndone', payload: { setEventId: last.eventId, channel } });
			if (this.notice?.kind === 'set') this.notice = null;
			this.draft = {
				load: last.result.load,
				reps: last.result.reps,
				holdS: last.result.holdS,
				rir: last.result.rir
			};
			this.#cancelFeedback();
			return true;
		});
	}

	/** Reserve of the set just done, declared during its rest (E06-02). Null clears it. */
	async setLastRir(rir: number | null): Promise<boolean> {
		return this.#run(async () => {
			const last = this.lastSet;
			if (!last || this.phase !== 'rest') return false;
			await this.#append({
				type: 'SetCorrected',
				payload: { setEventId: last.eventId, patch: { rir }, channel: 'tap' }
			});
			return true;
		});
	}

	// ----- rest -----

	/**
	 * Start the next set now: the rest ends at the user's action and `actualS` is the real time,
	 * overtime included. Never counted as a skipped rest.
	 */
	async startFromRest(): Promise<boolean> {
		return this.#run(() => this.#endRest(true, true));
	}

	/** Voice-bridge name of {@link startFromRest}. */
	async skipRest(): Promise<boolean> {
		return this.startFromRest();
	}

	/** One signal when the planned time is reached; the rest then keeps running (+0:42). */
	#tickZero(silent: boolean): void {
		const rest = this.#rest;
		if (!rest || this.settings.session.autoAdvance || rest.afterSetEventId === this.#zeroed) return;
		if (this.restRemainingS > 0) return;
		this.#zeroed = rest.afterSetEventId;
		if (silent || this.restRemainingS < -2) return;
		this.restEndSignal += 1;
		this.#device.sounds?.play('rest_end');
		this.#device.haptics?.pulse('rest_end');
	}

	// ----- unilateral (P-08) -----

	/** Skip the 5 s pause between the two sides. */
	skipSideSwitch(): void {
		if (this.sideSwitching) this.#endSideSwitch();
	}

	#endSideSwitch(): void {
		this.sideSwitchEnd = 0;
		this.side = 'right';
		const planned = this.current?.planned;
		if (planned) this.draft = { ...draftOf(planned), load: this.draft.load };
	}

	// ----- isometric -----

	/** Tap/"go": 3-2-1 (per settings) then the chrono. */
	startHold(): void {
		if (this.phase !== 'hold_ready' || this.#holdMode !== 'ready' || this.sideSwitching) return;
		const t = this.#now();
		this.nowMs = t;
		const countdownS = this.settings.session.holdCountdownS;
		if (countdownS > 0) {
			this.#holdCountdownEnd = t + countdownS * 1000;
			this.#lastCountdown = countdownS;
			this.#holdMode = 'countdown';
			this.#device.sounds?.play('hold_tick');
		} else {
			this.#beginHold(t);
		}
	}

	/** Stop the chrono and log the set with the measured duration (0.5 s resolution). */
	async stopHold(channel: SetChannel = 'tap'): Promise<boolean> {
		return this.#run(async () => {
			if (this.phase !== 'hold') return false;
			return this.#logSet({ holdS: this.#holdResult() }, channel, []);
		});
	}

	/** Back to "ready", nothing logged. */
	cancelHold(): void {
		this.#holdMode = 'ready';
		this.#holdPinged = false;
	}

	// ----- blocks -----

	/** Skip an exercise (default: the current one). Undoable for 5 s through `undoNotice`. */
	async skipExercise(reason: SwapReason | null = null, blockId?: string): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const id = blockId ?? s?.position?.blockId;
			const bs = s?.blocks.find((b) => b.block.blockId === id);
			if (!s || !bs || bs.skipped || bs.sets.length >= bs.block.sets.length) return false;
			// a rest in progress keeps running, whatever comes next
			await this.#append({
				type: 'ExerciseSkipped',
				payload: { sessionId: s.sessionId, blockId: bs.block.blockId, reason }
			});
			this.#setNotice('skip', `${exerciseName(bs.block.exerciseId)} passé`, bs.block.blockId);
			return true;
		});
	}

	/**
	 * Replace an exercise by an alternative (S09). The journal has no payload for the new values, so
	 * the new block is added with its own sets, labelled as a swap, and the old one is left aside.
	 */
	async swapExercise(
		toId: string,
		sets: PlannedSet[],
		reason: SwapReason | null,
		suggestion: Suggestion | null = null,
		blockId?: string
	): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const id = blockId ?? s?.position?.blockId;
			const bs = s?.blocks.find((b) => b.block.blockId === id);
			if (!s || !bs || bs.skipped || bs.sets.length >= bs.block.sets.length || sets.length === 0)
				return false;
			if (bs.block.exerciseId === toId) return false;
			const fromId = bs.block.exerciseId;
			const base = bs.block.blockId.split('+')[0];
			const added = s.blocks.filter((b) => b.block.blockId.startsWith(`${base}+`)).length;
			const newId = `${base}+${added + 1}`;
			if (suggestion) await this.#append({ type: 'SuggestionShown', payload: { suggestion } });
			await this.#append(
				{
					type: 'BlockAdded',
					payload: {
						sessionId: s.sessionId,
						block: {
							...bs.block,
							blockId: newId,
							exerciseId: fromId,
							sets: sets.map((x, index) => ({ ...x, index })),
							restS: exerciseById(toId)?.defaultRestS ?? bs.block.restS,
							rung: suggestion?.rung ?? bs.block.rung
						},
						afterBlockId: bs.block.blockId
					}
				},
				false
			);
			await this.#append({
				type: 'ExerciseSwapped',
				payload: { sessionId: s.sessionId, blockId: newId, fromId, toId, reason }
			});
			await this.#append({
				type: 'ExerciseSkipped',
				payload: { sessionId: s.sessionId, blockId: bs.block.blockId, reason }
			});
			return true;
		});
	}

	/** « Reporter en fin »: the remaining sets of an exercise move after the last block. */
	async postponeExercise(blockId?: string): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const id = blockId ?? s?.position?.blockId;
			const bs = s?.blocks.find((b) => b.block.blockId === id);
			const last = s?.blocks.at(-1);
			if (!s || !bs || !last || bs.skipped || bs.sets.length >= bs.block.sets.length) return false;
			if (last.block.blockId === bs.block.blockId) return false;
			const sets = bs.block.sets.slice(bs.sets.length).map((x, index) => ({ ...x, index }));
			const base = bs.block.blockId.split('+')[0];
			const added = s.blocks.filter((b) => b.block.blockId.startsWith(`${base}+`)).length;
			await this.#append(
				{
					type: 'ExerciseSkipped',
					payload: { sessionId: s.sessionId, blockId: bs.block.blockId, reason: null }
				},
				false
			);
			await this.#append({
				type: 'BlockAdded',
				payload: {
					sessionId: s.sessionId,
					block: { ...bs.block, blockId: `${base}+${added + 1}`, sets },
					afterBlockId: last.block.blockId
				}
			});
			return true;
		});
	}

	/** Bring a skipped exercise back, with its remaining sets, right after its old place. */
	async resumeExercise(blockId: string): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const bs = s?.blocks.find((b) => b.block.blockId === blockId);
			if (!s || !bs || !bs.skipped) return false;
			const sets = bs.block.sets.slice(bs.sets.length).map((p, index) => ({ ...p, index }));
			if (sets.length === 0) return false;
			const added = s.blocks.filter((b) => b.block.blockId.startsWith(`${blockId}+`)).length;
			await this.#append({
				type: 'BlockAdded',
				payload: {
					sessionId: s.sessionId,
					block: { ...bs.block, blockId: `${blockId}+${added + 1}`, sets },
					afterBlockId: blockId
				}
			});
			return true;
		});
	}

	// ----- end -----

	#cadenceOf(setEventId: string | undefined): SetCadencePayload | undefined {
		if (!setEventId) return undefined;
		const list = this.events as readonly (HelioEvent | SetCadence)[];
		for (let i = list.length - 1; i >= 0; i--) {
			const e = list[i];
			if (isSetCadence(e) && e.payload.setEventId === setEventId) return e.payload;
		}
		return undefined;
	}

	/** Cadences of the previous voice-counted sets of an exercise, oldest first, undone sets left out. */
	cadenceHistory(exerciseId: string, beforeEventId: string): SetCadencePayload[] {
		const ids = effectiveSets(this.events)
			.filter((x) => x.exerciseId === exerciseId)
			.map((x) => x.eventId);
		const out: SetCadencePayload[] = [];
		for (const e of this.events as readonly (HelioEvent | SetCadence)[]) {
			if (!isSetCadence(e) || e.payload.setEventId === beforeEventId) continue;
			if (ids.includes(e.payload.setEventId)) out.push(e.payload);
		}
		return out;
	}

	/** Show the summary before every set is done. */
	requestSummary(): void {
		const s = this.session;
		if (!s) return;
		if (s.sets.length > 0) {
			this.#forceSummary = true;
			return;
		}
		// nothing done: nothing to sum up, and no trace
		void this.#run(async () => {
			await this.#append({ type: 'SessionAbandoned', payload: { sessionId: s.sessionId } });
			this.notice = null;
		});
	}

	leaveSummary(): void {
		this.#forceSummary = false;
	}

	async finish(feeling: SessionFeeling | null = null): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			if (!s) return false;
			await this.#append({
				type: 'SessionEnded',
				payload: { sessionId: s.sessionId, feeling }
			});
			this.justFinished = true;
			this.notice = null;
			return true;
		});
	}

	/** Leaves at once: the long press is the confirmation, and the sets done stay in the history. */
	async abandon(): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			if (!s) return false;
			if (this.paused) this.resume();
			this.pauseOpen = false;
			await this.#append({ type: 'SessionAbandoned', payload: { sessionId: s.sessionId } });
			this.notice = null;
			return true;
		});
	}

	// ----- plan edits (N-06) -----

	/**
	 * Add a picked exercise (S27): right after the current exercise, or at the end when everything
	 * is done (free session). A rest in progress keeps running (spec F6).
	 */
	async addExercise(pick: PickedExercise): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			if (!s || pick.sets.length === 0 || !exerciseById(pick.exerciseId)) return false;
			const taken = (n: number) =>
				s.blocks.some((b) => [`x${n}`, `x${n}o`].includes(baseId(b.block.blockId)));
			let n = 1;
			while (taken(n)) n++;
			const open = s.free || !s.position || isOpenBlock(s.position.blockId);
			const after = s.position?.blockId ?? s.blocks.at(-1)?.block.blockId ?? null;
			const before: NewEvent[] = [];
			// an open exercise is left when another one is picked
			if (open && s.position && isOpenBlock(s.position.blockId))
				before.push({
					type: 'ExerciseSkipped',
					payload: { sessionId: s.sessionId, blockId: s.position.blockId, reason: null }
				});
			// Rows computed before the session existed (?libre=<id>) carry no real session id.
			const suggestion = pick.suggestion ? { ...pick.suggestion, sessionId: s.sessionId } : null;
			if (suggestion) before.push({ type: 'SuggestionShown', payload: { suggestion } });
			await this.#appendAll([
				...before,
				{
					type: 'BlockAdded',
					payload: {
						sessionId: s.sessionId,
						block: {
							blockId: open ? `x${n}o` : `x${n}`,
							exerciseId: pick.exerciseId,
							sets: (open ? pick.sets.slice(0, 1) : pick.sets).map((x, index) => ({ ...x, index })),
							restS: pick.restS,
							supersetWith: null,
							rung: suggestion?.rung ?? 'reps'
						},
						afterBlockId: after
					}
				}
			]);
			return true;
		});
	}

	/** One more set after the current exercise (or the one just done). */
	async addBonusSet(blockId?: string): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const id = blockId ?? this.lastSet?.blockId ?? s?.position?.blockId;
			const bs = s?.blocks.find((b) => b.block.blockId === id);
			const tpl = bs?.block.sets.at(-1);
			if (!s || !bs || !tpl) return false;
			const base = id!.split('+')[0];
			const added = s.blocks.filter((b) => b.block.blockId.startsWith(`${base}+`)).length;
			await this.#append({
				type: 'BlockAdded',
				payload: {
					sessionId: s.sessionId,
					block: {
						...bs.block,
						blockId: `${base}+${added + 1}`,
						sets: [{ ...tpl, index: 0, source: 'user', suggestionId: null }]
					},
					afterBlockId: bs.block.blockId
				}
			});
			return true;
		});
	}

	/**
	 * "Y aller": do this exercise next. The exercises that were ahead of it are moved after it
	 * (skipped and re-added), because the journal has no reorder event.
	 */
	async goToBlock(blockId: string): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			const pos = s?.position;
			if (!s || !pos || pos.blockId === blockId) return false;
			const target = s.blocks.findIndex((b) => b.block.blockId === blockId);
			if (target < 0 || target < pos.blockIndex) return false;
			let after = blockId;
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local
			const used = new Set<string>();
			for (const bs of s.blocks.slice(pos.blockIndex, target)) {
				if (bs.skipped || bs.sets.length >= bs.block.sets.length) continue;
				const sets = bs.block.sets.slice(bs.sets.length).map((x, index) => ({ ...x, index }));
				const base = bs.block.blockId.split('+')[0];
				let n = s.blocks.filter((b) => b.block.blockId.startsWith(`${base}+`)).length + 1;
				while (used.has(`${base}+${n}`)) n++;
				const copyId = `${base}+${n}`;
				used.add(copyId);
				await this.#append({
					type: 'ExerciseSkipped',
					payload: { sessionId: s.sessionId, blockId: bs.block.blockId, reason: null }
				});
				await this.#append({
					type: 'BlockAdded',
					payload: {
						sessionId: s.sessionId,
						block: { ...bs.block, blockId: copyId, sets },
						afterBlockId: after
					}
				});
				after = copyId;
			}
			return true;
		});
	}

	/** Blocks still to do, each with the sets it has left (what the editor shows). */
	get pending(): ExerciseBlock[] {
		return (this.session?.blocks ?? [])
			.filter((b) => !b.skipped && b.sets.length < b.block.sets.length)
			.map((b) => ({
				...b.block,
				sets: b.block.sets.slice(b.sets.length).map((x, index) => ({ ...x, index }))
			}));
	}

	/**
	 * The editor's list replaces what is left: order, sets, removals, additions. The journal has no
	 * edit event, so from the first difference on, blocks are set aside and added again. A block
	 * with an empty or unknown id is a new exercise.
	 */
	async rewritePending(next: readonly ExerciseBlock[]): Promise<boolean> {
		return this.#run(async () => {
			const s = this.session;
			if (!s) return false;
			const before = this.pending;
			const same = (a: ExerciseBlock | undefined, b: ExerciseBlock | undefined) =>
				!!a &&
				!!b &&
				a.blockId === b.blockId &&
				a.exerciseId === b.exerciseId &&
				JSON.stringify(a.sets) === JSON.stringify(b.sets);
			let from = 0;
			while (from < before.length && same(before[from], next[from])) from++;
			if (from === before.length && from === next.length) return true;
			const events: NewEvent[] = before.slice(from).map((block) => ({
				type: 'ExerciseSkipped',
				payload: { sessionId: s.sessionId, blockId: block.blockId, reason: null }
			}));
			// eslint-disable-next-line svelte/prefer-svelte-reactivity -- local
			const used = new Set(s.blocks.map((b) => b.block.blockId));
			for (const block of next.slice(from)) {
				const old = s.blocks.find(
					(b) => b.block.blockId === block.blockId && b.block.exerciseId === block.exerciseId
				);
				let blockId: string;
				let sets = block.sets;
				if (old) {
					const base = baseId(block.blockId);
					let k = 1;
					while (used.has(`${base}+${k}`)) k++;
					blockId = `${base}+${k}`;
				} else {
					let k = 1;
					while ([...used].some((id) => [`x${k}`, `x${k}o`].includes(baseId(id)))) k++;
					// an exercise replacing an open one stays open: no planned total
					const open = isOpenBlock(block.blockId);
					blockId = open ? `x${k}o` : `x${k}`;
					if (open) sets = sets.slice(0, 1);
				}
				used.add(blockId);
				events.push({
					type: 'BlockAdded',
					payload: {
						sessionId: s.sessionId,
						block: { ...block, blockId, sets },
						afterBlockId: null
					}
				});
			}
			await this.#appendAll(events);
			return true;
		});
	}

	// ----- toast -----

	/** The toast "Annuler" button: undoes whatever the current notice announces. */
	async undoNotice(): Promise<boolean> {
		const n = this.notice;
		if (!n) return false;
		if (n.kind === 'set') return this.undo();
		if (n.kind === 'skip' && n.blockId) {
			this.notice = null;
			return this.resumeExercise(n.blockId);
		}
		return false;
	}

	dismissNotice(id?: number): void {
		if (!this.notice) return;
		if (id === undefined || id === this.notice.id) this.notice = null;
	}

	// ----- internals -----

	#run<T>(fn: () => Promise<T>): Promise<T> {
		const next = this.#queue.then(fn, fn);
		this.#queue = next.catch(() => undefined);
		return next;
	}

	/** `animate = false`: the event is one of several written together, only the last one transitions. */
	async #append(
		e: Parameters<Journal['append']>[0],
		animate = true,
		extra: Parameters<Journal['appendMany']>[0] = []
	): Promise<void> {
		// Payloads may hold $state proxies (the draft), which IndexedDB cannot clone.
		const snap = $state.snapshot(e) as typeof e;
		const evs = extra.length
			? await this.#journal.appendMany([snap, ...($state.snapshot(extra) as typeof extra)])
			: [await this.#journal.append(snap)];
		const apply = () => {
			this.#raw = [...this.#raw, ...evs];
			this.nowMs = this.#now();
			this.events = groupWorkouts(this.#raw, this.nowMs);
			this.#afterChange();
		};
		if (!animate || this.#repPending || !PHASE_EVENTS.has(e.type)) return apply();
		// P13: the phase change runs inside a view transition; never block the loop on it.
		let applied = false;
		const run = async () => {
			if (applied) return;
			applied = true;
			apply();
			await tick();
		};
		let guard: ReturnType<typeof setTimeout> | undefined;
		await Promise.race([
			this.#transition(run),
			new Promise<void>((r) => (guard = setTimeout(r, TRANSITION_GUARD_MS)))
		]);
		clearTimeout(guard);
		await run();
	}

	/** Several events written at once: the screen never sees a list half rewritten. */
	async #appendAll(events: NewEvent[]): Promise<void> {
		const [first, ...rest] = events;
		if (first) await this.#append(first, false, rest);
	}

	/** A rep was just counted (voice or ±): the next phase change must not animate under it. */
	#markRepCount(): void {
		this.#repPending = true;
		clearTimeout(this.#repTimer);
		this.#repTimer = setTimeout(() => (this.#repPending = false), TRANSITION_GUARD_MS);
	}

	/** True while a counted rep is fresh: phase changes skip the view transition. */
	get repCountPending(): boolean {
		return this.#repPending;
	}

	#cancelFeedback(): void {
		this.#device.sounds?.play('cancel');
		this.#device.haptics?.pulse('cancel');
	}

	#setNotice(kind: Notice['kind'], message: string, blockId?: string): void {
		this.notice = {
			id: ++this.#noticeId,
			kind,
			message,
			expiresAt: this.#now() + NOTICE_MS,
			blockId
		};
	}

	/** Reset the draft when the position moves, keep device flags and wake lock in line. */
	#afterChange(): void {
		this.#dropStaleClock();
		const s = this.session;
		const pos = s?.position;
		const key = s ? `${s.sessionId}|${pos?.blockId}|${pos?.setIndex}|${this.lastSet?.eventId}` : '';
		if (key !== this.#draftKey) {
			this.#draftKey = key;
			if (this.current) {
				this.draft = draftOf(this.current.planned);
				this.#draftBase = JSON.stringify(this.draft);
			}
			this.#holdMode = 'ready';
			this.#holdPinged = false;
			this.side = 'left';
			this.#left = null;
			this.sideSwitchEnd = 0;
			if (!s) {
				this.#forceSummary = false;
				this.#draftStore.clear();
			}
		} else if (this.phase === 'rest' && this.current) {
			// The coach may correct the next set once the reserve is given: follow it, unless the user
			// already chose other values.
			const next = JSON.stringify(draftOf(this.current.planned));
			if (next !== this.#draftBase && JSON.stringify(this.draft) === this.#draftBase)
				this.draft = draftOf(this.current.planned);
			this.#draftBase = next;
		}
		if (this.#device.sounds)
			this.#device.sounds.enabled =
				this.settings.feedback.sounds && !audioPrefs(this.events).silent;
		if (this.#device.haptics) this.#device.haptics.enabled = this.settings.feedback.haptics;
		const wantLock = s !== null;
		if (wantLock !== this.#lockWanted) {
			this.#lockWanted = wantLock;
			void (wantLock ? this.#device.wakeLock?.acquire() : this.#device.wakeLock?.release());
		}
	}

	async #logSet(
		values: SetValues,
		channel: SetChannel,
		voiceFilled: number[],
		cadence: Omit<SetCadencePayload, 'setEventId'> | null = null
	): Promise<boolean> {
		const s = this.session;
		const cur = this.current;
		if (
			!s ||
			!cur ||
			(this.phase !== 'set' && this.phase !== 'hold_ready' && this.phase !== 'hold')
		)
			return false;
		if (this.sideSwitching) return false;
		const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== undefined));
		const m = { ...this.draft, ...clean } as SetDraft;
		const iso = cur.planned.mode === 'isometric';
		const mine: SideValues = { reps: iso ? null : m.reps, holdS: iso ? m.holdS : null };
		if (this.unilateral && this.side === 'left') {
			this.#left = mine;
			this.#holdMode = 'ready';
			this.nowMs = this.#now();
			this.sideSwitchEnd = this.nowMs + SIDE_SWITCH_MS;
			this.#device.sounds?.play('set_done');
			this.#device.haptics?.pulse('validate');
			return true;
		}
		const left = this.unilateral ? (this.#left ?? mine) : null;
		const weaker = (a: number | null, b: number | null) =>
			a === null || b === null ? (a ?? b) : Math.min(a, b);
		const result: SetResultExt = {
			mode: cur.planned.mode,
			load: m.load,
			reps: left ? weaker(left.reps, mine.reps) : mine.reps,
			holdS: left ? weaker(left.holdS, mine.holdS) : mine.holdS,
			rir: m.rir,
			tempo: cur.planned.tempo,
			side: 'both',
			...(left ? { sides: { left, right: mine } } : {})
		};
		// SetCadence (L9): voice-counted, rep by rep, whole reps only, written with the set it belongs to.
		const id = crypto.randomUUID();
		const reps = result.reps ?? 0;
		const keep =
			cadence !== null &&
			channel === 'voice_counted' &&
			!iso &&
			!left &&
			cadence.repOffsetsMs.length === reps;
		await this.#append(
			{
				id,
				type: 'SetLogged',
				payload: {
					sessionId: s.sessionId,
					blockId: cur.block.blockId,
					exerciseId: cur.block.exerciseId,
					setIndex: cur.setIndex,
					result,
					channel,
					voiceFilled
				}
			},
			true,
			[
				...(keep
					? [{ type: 'SetCadence', payload: { ...cadence, setEventId: id } } as NewSetCadence]
					: []),
				...this.#nextOpenSet(s, cur, result)
			]
		);
		this.#device.sounds?.play('set_done');
		this.#device.haptics?.pulse('validate');
		this.#setNotice('set', STR.REST.saved);
		return true;
	}

	/** An open exercise always has a next set, with the values just done. */
	#nextOpenSet(s: SessionState, cur: CurrentSet, result: SetResult): NewEvent[] {
		const { blockId, sets } = cur.block;
		const more = s.blocks.some(
			(b) => b.block.blockId !== blockId && !b.skipped && b.sets.length < b.block.sets.length
		);
		if (!cur.open || more || cur.setIndex + 1 < sets.length) return [];
		const base = baseId(blockId);
		const added = s.blocks.filter((b) => b.block.blockId.startsWith(`${base}+`)).length;
		return [
			{
				type: 'BlockAdded',
				payload: {
					sessionId: s.sessionId,
					block: {
						...cur.block,
						blockId: `${base}+${added + 1}`,
						sets: [
							{
								...cur.planned,
								index: 0,
								load: result.load,
								plannedReps: result.reps ?? cur.planned.plannedReps,
								holdS: result.holdS ?? cur.planned.holdS,
								source: 'user',
								suggestionId: null
							}
						]
					},
					afterBlockId: blockId
				}
			}
		];
	}

	async #endRest(byUser: boolean, silent: boolean): Promise<boolean> {
		const rest = this.#rest;
		const s = this.session;
		if (!rest || !s) return false;
		const actualS = Math.max(0, Math.round((this.#now() - rest.startedAt) / 1000));
		// Started by the user: the values were on screen during the rest. An exercise picked by hand
		// that starts by itself still waits for « Commencer ».
		if (s.position && (byUser || !isHandPicked(s.position.blockId))) this.confirmSet();
		await this.#append({
			type: 'RestEnded',
			payload: {
				sessionId: s.sessionId,
				afterSetEventId: rest.afterSetEventId,
				plannedS: rest.plannedS,
				actualS,
				skipped: false
			}
		});
		if (!silent) {
			this.restEndSignal += 1;
			this.#device.sounds?.play('rest_end');
			this.#device.haptics?.pulse('rest_end');
		}
		return true;
	}

	/** Natural end of a rest (also after a reload, silently). Over-rest stays when autoAdvance is off. */
	async #settleRest(silent: boolean): Promise<void> {
		if (this.#settling || this.phase !== 'rest') return;
		if (this.paused || this.resumePrompt) return;
		if (!this.#restOver()) return;
		this.#settling = true;
		try {
			await this.#run(async () => {
				if (this.phase === 'rest' && this.#restOver()) await this.#endRest(false, silent);
			});
		} finally {
			this.#settling = false;
		}
	}

	/** The planned time ran out (auto-advance), or the pause is too long to be a rest. */
	#restOver(): boolean {
		const rest = this.#rest;
		if (!rest) return false;
		if (this.settings.session.autoAdvance) return this.restRemainingS <= 0 && !this.settingUp;
		return this.clockMs - rest.startedAt > BREAK_MS;
	}

	#beginHold(at: number): void {
		this.#holdStartedAt = at;
		this.#holdMode = 'running';
		this.#holdPinged = false;
	}

	#tickHold(): void {
		if (this.#holdMode === 'countdown') {
			if (this.nowMs >= this.#holdCountdownEnd) this.#beginHold(this.#holdCountdownEnd);
			else if (this.holdCountdownS !== this.#lastCountdown) {
				this.#lastCountdown = this.holdCountdownS;
				this.#device.sounds?.play('hold_tick');
			}
		} else if (this.#holdMode === 'running' && !this.#holdPinged) {
			const target = this.draft.holdS;
			if (target && this.holdElapsedS >= target) {
				this.#holdPinged = true;
				this.#device.sounds?.play('hold_end');
			}
		}
	}

	#holdResult(): number {
		const elapsed = Math.max(0, this.#now() - this.#holdStartedAt) / 1000;
		return Math.round(elapsed * 2) / 2;
	}
}

export function createSessionController(opts: ControllerOptions = {}): SessionController {
	return new SessionController(opts);
}
