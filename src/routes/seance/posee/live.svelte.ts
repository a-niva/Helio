import { tick, untrack } from 'svelte';
import {
	browserPostureSource,
	createPostureDetector,
	createSoundPlayer,
	createSpeaker,
	fakePostureSource,
	type PostureTimed
} from '$lib/device';
import type { Posture, PostureSource } from '$lib/domain';
import { getSessionController } from '$lib/session';
import { detached } from '$lib/session/detached.svelte';
import { formatPlanned } from '$lib/session/format';
import { BackgroundNotifier, type BackgroundSnapshot } from '$lib/notify/background';
import { sessionNotifyOn } from '$lib/notify/settings';
import { setupHold } from '$lib/session/posture-hold';
import { loadKg, spokenNextSet } from '$lib/session/spoken';
import {
	audioPrefs,
	dueCue,
	nextExerciseKey,
	spokenConfirm,
	type CueState
} from '$lib/session/cues';
import {
	createVoiceBridge,
	lockUntil,
	type BridgeState,
	type VoiceBridge
} from '$lib/session/voice-bridge';
import { buildTestEngine, e2eVoice } from '$lib/settings';
import { withTransition } from '$lib/ui/motion';
import {
	createModelManager,
	createVoiceController,
	createVoiceLog,
	VOICE_LOG_KEY,
	readMic,
	requestMic,
	selectEngine,
	writeMic,
	type MicPermission,
	type VoiceController
} from '$lib/voice';

export type MicState = MicPermission;
export type Indicator = 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';

const HINT_KEY = 'helio.hint.posed';
const RECOVERED_MS = 2000;
/** No change of posture within this long after a tap (spec 05). */
const TAP_LOCK_MS = 2000;
/** Time to put the phone down after « Commencer » before a move means « picked up ». */
const PUT_DOWN_MS = 4000;

type Source = PostureSource &
	PostureTimed & { start?(): void; stop?(): void; anyTilt?(on: boolean): void };

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}
function write(key: string, value: string) {
	try {
		localStorage.setItem(key, value);
	} catch {
		// private mode: the choice lives for this page only
	}
}

interface FakePostureHook {
	set(p: Posture): void;
}

/**
 * Hands-free layer of the session (L9): posture, voice, and the bridge between them and the
 * session controller. One instance, shared by the /seance routes.
 */
export class HandsFree {
	/** True once the capabilities are known (no flash of the wrong screen). */
	ready = $state(false);
	/** The voice stays on the phone (offline model), rather than going through the browser. */
	localVoice = $state(false);
	/** Open sheets asking the voice to stop listening. */
	#mutes = $state(0);
	mic = $state<MicState>('unknown');
	/** The refusal text (L-04) is waiting for its single showing. */
	denialNote = $state(false);
	/** Posture decided by the sensor. */
	sensor = $state<Posture>('hand');
	/** « Grand écran » chosen by hand while the automatic switch is off. */
	forced = $state<Posture | null>(null);
	/** Set taken back in hand (key of the set), and rest looked at in hand. */
	#handSet = $state('');
	#handRest = $state(false);
	/** Date.now() of the last posture change (lock of the long press). */
	postureChangedAt = $state(0);
	voice = $state.raw<VoiceController | null>(null);
	bridgeState = $state.raw<BridgeState>({
		count: null,
		numbers: [],
		countSeq: 0,
		filled: [],
		keyword: null,
		rejected: null
	});
	/** L-13 is showing (2 s after the voice came back). */
	recovered = $state(false);
	hintSeen = $state(false);

	posture = $derived<Posture>(this.#postureNow());

	#ctrl = getSessionController();
	#capable = false;
	#active = false;
	#posture: Source | null = null;
	#unsubPosture: (() => void) | null = null;
	#starting = false;
	#lastReason: string | null = null;
	#recoveredTimer: ReturnType<typeof setTimeout> | undefined;
	#announced = 0;
	/** Keys of the cues already said in this session (each is said at most once). */
	// Bookkeeping only, never rendered: a plain Set on purpose.
	// eslint-disable-next-line svelte/prefer-svelte-reactivity
	#fired = new Set<string>();
	#firedSession = '';
	#models = createModelManager();
	#speaker = createSpeaker();
	#notifier = new BackgroundNotifier({
		snapshot: () => this.#backgroundSnapshot(),
		enabled: () => sessionNotifyOn(this.#ctrl.events)
	});
	#sounds = createSoundPlayer();
	#bridge: VoiceBridge;

	constructor() {
		const ctrl = this.#ctrl;
		this.#bridge = createVoiceBridge({
			session: ctrl,
			voice: {
				setPhase: (p, o) => this.voice?.setPhase(p, o),
				setRestStart: (open) => this.voice?.setRestStart(open)
			},
			sounds: this.#sounds,
			muted: () => this.#mutes > 0,
			onVoiceSet: (reps, uncertain) => this.#confirmTotal(reps, uncertain)
		});
		this.#bridge.subscribe((s) => (this.bridgeState = s));
	}

	get bridge(): VoiceBridge {
		return this.#bridge;
	}

	/** Whether the screen is the posed one, for the current session state. */
	get posed(): boolean {
		return this.posture === 'posed';
	}

	/** S24 is due: voice usable, never answered, a set is about to start. */
	get promptDue(): boolean {
		if (this.denialNote) return true;
		const ctrl = this.#ctrl;
		return (
			this.ready &&
			this.#capable &&
			this.mic === 'unknown' &&
			ctrl.settings.voice.enabled &&
			(ctrl.phase === 'set' || ctrl.phase === 'hold_ready')
		);
	}

	get voiceOn(): boolean {
		return this.voice !== null;
	}

	/** The mic is really listening: only then may a screen say « Dis … ». */
	get listening(): boolean {
		const i = this.indicator;
		return i === 'listening' || i === 'heard' || i === 'keyword';
	}

	/**
	 * Ignores what is said until the returned function is called (a sheet is open). Safe in an
	 * effect: `$effect(() => { if (open) return getHandsFree().mute(); })`.
	 */
	mute(): () => void {
		untrack(() => this.#mutes++);
		let released = false;
		return () => {
			if (released) return;
			released = true;
			untrack(() => this.#mutes--);
		};
	}

	/** Visual state of the voice indicator (S22). */
	get indicator(): Indicator {
		const v = this.voice;
		if (!v) return 'off';
		if (this.bridgeState.keyword) return 'keyword';
		if (!v.available) return 'unavailable';
		if (v.status === 'off' || v.restarting) return 'off';
		if (this.#ctrl.phase === 'set' && this.bridgeState.numbers.length > 0) return 'heard';
		return 'listening';
	}

	get indicatorText(): string | undefined {
		if (this.bridgeState.keyword) return this.bridgeState.keyword;
		if (this.indicator === 'heard') return this.bridgeState.numbers.join(' · ');
		return undefined;
	}

	/** Size of the posed counter: "Énorme" 240, "Grande" 180. */
	get counterSize(): 240 | 180 {
		return this.#ctrl.settings.display.counterSize === 'large' ? 180 : 240;
	}

	/** Voice is off for a reason the user can fix at the door of the session. */
	get offline(): boolean {
		return this.voice !== null && this.voice.reason === 'offline';
	}

	/** The first set of a picked exercise waits for « Commencer » (or a first number). */
	get preparing(): boolean {
		return this.#settingUp();
	}

	/**
	 * A set in progress shows the big counter by itself; the sensor only says when the phone is back
	 * in hand. The other phases follow the sensor.
	 */
	#postureNow(): Posture {
		const ctrl = this.#ctrl;
		if (this.#settingUp()) return 'hand';
		if (ctrl.phase === 'rest' && this.#handRest) return 'hand';
		if (this.forced) return this.forced;
		if (ctrl.phase !== 'set' || !ctrl.settings.session.autoPosture) return this.sensor;
		return this.#handSet === this.#setKey() ? 'hand' : 'posed';
	}

	#setKey(): string {
		const cur = this.#ctrl.current;
		return cur ? `${cur.block.blockId}:${cur.setIndex}` : '';
	}

	#settingUp(): boolean {
		const ctrl = this.#ctrl;
		return setupHold({
			phase: ctrl.phase,
			blockId: ctrl.current?.block.blockId ?? null,
			exerciseId: ctrl.current?.block.exerciseId ?? null,
			doneExerciseIds: ctrl.setsDone.map((s) => s.exerciseId),
			count: this.bridgeState.count,
			always: ctrl.settings.session.autoPosture,
			sideStarted: ctrl.leftDone !== null,
			confirmed: ctrl.confirmedBlock === ctrl.current?.block.blockId
		});
	}

	// ----- lifecycle -----

	async init(): Promise<void> {
		// read again at each mount: Réglages may have changed or erased it meanwhile
		this.mic = readMic();
		this.hintSeen = read(HINT_KEY) === '1';
		const settings = this.#ctrl.settings;
		try {
			const engine = e2eVoice()
				? null
				: await selectEngine(settings.voice.engine, { models: this.#models });
			this.#capable = e2eVoice() || engine !== null;
			this.localVoice = engine?.id === 'vosk';
		} catch {
			this.#capable = false;
		}
		this.ready = true;
	}

	/**
	 * Reactive wiring, called once while the layout initialises: keeps the voice phase aligned
	 * with the session, starts and stops the sensors, and announces the next set.
	 */
	connect(): void {
		const ctrl = this.#ctrl;

		$effect(() => {
			const active =
				this.ready &&
				ctrl.ready &&
				(ctrl.phase === 'set' ||
					ctrl.phase === 'rest' ||
					ctrl.phase === 'hold_ready' ||
					ctrl.phase === 'hold');
			const mic = this.mic;
			const voiceWanted = ctrl.settings.voice.enabled;
			untrack(() => void this.#setActive(active, mic === 'granted' && voiceWanted));
		});

		// Big counter on screen: any still phone counts as put down, and moving it takes it back.
		$effect(() => {
			const inSet = ctrl.phase === 'set' && this.posture === 'posed';
			const resting = ctrl.phase === 'rest';
			untrack(() => {
				this.#posture?.anyTilt?.(inSet);
				if (inSet) this.postureChangedAt = Date.now();
				if (!resting && !inSet) this.#handRest = false;
			});
			if (resting) return () => untrack(() => (this.#handRest = false));
		});

		$effect(() => {
			const snap = this.#bridge.snapshot();
			untrack(() => this.#bridge.apply(snap));
		});

		$effect(() => {
			const reason = this.voice?.reason ?? null;
			untrack(() => this.#noteReason(reason));
		});

		$effect(() => {
			const s = ctrl.settings;
			const on = s.feedback.sounds && !audioPrefs(ctrl.events).silent;
			const volume = s.feedback.volume;
			untrack(() => {
				this.#sounds.enabled = on;
				this.#sounds.volume = volume;
			});
		});

		// L8: N1 / N2 while the page is hidden; everything is cancelled when it comes back.
		const onVisibility = () => this.#notifier.sync();
		document.addEventListener('visibilitychange', onVisibility);
		$effect(() => {
			void [ctrl.phase, ctrl.current?.setIndex, ctrl.restTotalS, ctrl.paused, ctrl.events];
			untrack(() => this.#notifier.sync());
		});
		$effect(() => () => document.removeEventListener('visibilitychange', onVisibility));

		$effect(() => {
			const signal = ctrl.restEndSignal;
			untrack(() => this.#announceNext(signal));
		});

		// Spoken cues: the state below changes at most 4 times a second; dueCue is a few comparisons.
		$effect(() => {
			const state = this.#cueState();
			untrack(() => this.#cue(state));
		});
	}

	#backgroundSnapshot(): BackgroundSnapshot | null {
		const ctrl = this.#ctrl;
		const s = ctrl.session;
		if (!s || ctrl.phase === 'idle' || ctrl.phase === 'summary') return null;
		const cur = ctrl.current;
		const resting = ctrl.phase === 'rest' && !ctrl.paused && ctrl.restRemainingS > 0;
		return {
			sessionId: s.sessionId,
			sessionName: s.plan.name,
			restEndAt: resting ? Date.now() + ctrl.restRemainingS * 1000 : null,
			next: cur
				? {
						set: cur.open ? cur.number : cur.setIndex + 1,
						total: cur.open ? cur.number : cur.setCount,
						exercise: cur.name,
						value: formatPlanned(ctrl.upcoming ?? cur.planned, ctrl.equipment)
					}
				: null
		};
	}

	destroy(): void {
		this.#notifier.destroy();
		this.#stopPosture();
		this.#stopVoice();
		clearTimeout(this.#recoveredTimer);
		this.#bridge.destroy();
	}

	// ----- permission (S24) -----

	/** "Activer le micro": the system prompt, once. Resolves with the answer. */
	async activate(): Promise<MicState> {
		const answer = e2eVoice() ? 'granted' : await requestMic();
		this.#setMic(answer);
		if (answer === 'denied') this.denialNote = true;
		return answer;
	}

	/** "Plus tard, au doigt": no request, never asked again during a session. */
	later(): void {
		this.#setMic('later');
	}

	closeDenialNote(): void {
		this.denialNote = false;
	}

	#setMic(m: MicState) {
		this.mic = m;
		writeMic(m);
	}

	// ----- posture -----

	/** « Grand écran » of the ⋯ menu: the big counter without waiting for the sensor. */
	forcePosed(): void {
		void this.#changePosture(() => {
			this.#handSet = '';
			if (!this.#ctrl.settings.session.autoPosture) this.forced = 'posed';
		});
	}

	/** « Régler »: back to the hand screen, for this set or this rest. */
	takeInHand(): void {
		void this.#changePosture(() => {
			this.forced = null;
			if (this.#ctrl.phase === 'rest') this.#handRest = true;
			else this.#handSet = this.#setKey();
		});
	}

	/** « Série faite » tapped on the big counter: the finger is there, so the rest opens in hand. */
	async finishByTap(): Promise<void> {
		this.#handRest = true;
		await this.#ctrl.validate();
	}

	/** Called on every touch of the session screens: no posture change right after a tap. */
	noteTap(): void {
		this.#speaker.cancel();
		this.#posture?.lock(TAP_LOCK_MS);
	}

	/** Timestamp before which a long press must not validate. */
	get lockedUntil(): number {
		return lockUntil(this.postureChangedAt);
	}

	/** The hint L-05 ends with the first number. */
	markHintSeen(): void {
		if (this.hintSeen) return;
		this.hintSeen = true;
		write(HINT_KEY, '1');
	}

	async #changePosture(update: () => void) {
		await withTransition(async () => {
			update();
			this.postureChangedAt = Date.now();
			await tick();
		});
	}

	#startPosture() {
		if (this.#posture) return;
		let source: Source | null = null;
		if (e2eVoice()) {
			const fake = fakePostureSource(() => Date.now());
			const hook: FakePostureHook = { set: (p) => fake.set(p) };
			(globalThis as unknown as Record<string, unknown>).__helioFakePosture = hook;
			source = fake;
		} else if (this.#ctrl.settings.session.autoPosture) {
			source = browserPostureSource(createPostureDetector());
		}
		if (!source) return;
		this.#posture = source;
		this.#unsubPosture = source.subscribe((p) => {
			void this.#changePosture(() => {
				this.sensor = p;
				this.#handRest = false;
				if (p === 'posed') this.#handSet = '';
				else if (this.#ctrl.phase === 'set' && Date.now() >= this.postureChangedAt + PUT_DOWN_MS)
					this.#handSet = this.#setKey();
				if (p === 'hand') this.forced = null;
			});
		});
		source.start?.();
	}

	#stopPosture() {
		this.#unsubPosture?.();
		this.#unsubPosture = null;
		this.#posture?.stop?.();
		this.#posture = null;
		this.sensor = 'hand';
		this.forced = null;
	}

	// ----- voice -----

	async #setActive(active: boolean, voiceAllowed: boolean) {
		if (!active) {
			if (this.#active) {
				this.#active = false;
				this.#stopPosture();
				this.#stopVoice();
			}
			return;
		}
		this.#active = true;
		this.#startPosture();
		if (voiceAllowed && !this.voice) await this.#startVoice();
		else if (!voiceAllowed && this.voice) this.#stopVoice();
	}

	async #startVoice() {
		if (this.#starting || this.voice || !this.#capable) return;
		this.#starting = true;
		try {
			const settings = this.#ctrl.settings;
			const engine = await buildTestEngine(settings.voice.engine, this.#models);
			if (!engine || !this.#active) return;
			const controller = createVoiceController({
				engine,
				speaker: this.#speaker,
				personal: settings.voice.personalMappings,
				log: createVoiceLog({ enabled: settings.voice.log, persistKey: VOICE_LOG_KEY }),
				onIntent: (intent) => this.#bridge.handleIntent(intent),
				onRejected: (n) => this.#bridge.rejectNumber(n)
			});
			this.voice = controller;
			await controller.start();
			this.#bridge.sync(true);
		} finally {
			this.#starting = false;
		}
	}

	#stopVoice() {
		this.voice?.destroy();
		this.voice = null;
		this.#lastReason = null;
	}

	#noteReason(reason: string | null) {
		const before = this.#lastReason;
		this.#lastReason = reason;
		if (before === 'offline' && reason === null) {
			this.recovered = true;
			clearTimeout(this.#recoveredTimer);
			this.#recoveredTimer = setTimeout(() => (this.recovered = false), RECOVERED_MS);
		} else if (reason === 'offline') {
			this.recovered = false;
		}
	}

	/** At each natural end of rest: "Série 3 : quatorze" (setting Voix). */
	#announceNext(signal: number) {
		if (signal === this.#announced) return;
		this.#announced = signal;
		const ctrl = this.#ctrl;
		const cur = ctrl.current;
		if (signal === 0 || !cur || !ctrl.settings.voice.enabled) return;
		if (ctrl.settings.voice.nextSetAnnouncement !== 'voice' || audioPrefs(ctrl.events).silent)
			return;
		const prev = ctrl.lastSet;
		// The name was already said during the rest (cue « Ensuite »): not again.
		const told = !!prev && this.#fired.has(nextExerciseKey(prev.eventId));
		void this.#speaker.say(
			spokenNextSet(cur.open ? cur.number - 1 : cur.setIndex, ctrl.upcoming ?? cur.planned, {
				setCount: cur.open ? undefined : cur.setCount,
				name: cur.name,
				nameChanged: !told && (!prev || prev.blockId !== cur.block.blockId)
			})
		);
	}

	/** What the cues depend on; coarse values only, so that the effect rarely reruns. */
	#cueState(): CueState | null {
		const ctrl = this.#ctrl;
		const session = ctrl.session;
		const cur = ctrl.current;
		if (!session || !cur) return null;
		const phase = ctrl.phase;
		const prev = ctrl.lastSet;
		const resting = phase === 'rest' && !!prev;
		const setKey = `${cur.block.blockId}:${cur.setIndex}`;
		return {
			paused: ctrl.paused,
			rest: resting
				? { key: prev.eventId, totalS: ctrl.restTotalS, remainingS: ctrl.restRemainingS }
				: null,
			next:
				resting && prev.blockId !== cur.block.blockId
					? { name: cur.name, kg: loadKg(ctrl.draft.load) }
					: null,
			hold:
				phase === 'hold'
					? {
							key: `${setKey}:${ctrl.side}`,
							elapsedS: Math.floor(ctrl.holdElapsedS * 2) / 2,
							targetS: ctrl.draft.holdS
						}
					: null,
			sideSwitch: ctrl.sideSwitching ? setKey : null
		};
	}

	#cue(state: CueState | null) {
		const ctrl = this.#ctrl;
		const sessionId = ctrl.session?.sessionId ?? '';
		if (sessionId !== this.#firedSession) {
			this.#firedSession = sessionId;
			this.#fired.clear();
		}
		if (!state) return;
		const prefs = audioPrefs(ctrl.events);
		if (prefs.silent) return;
		const cue = dueCue(state, prefs.cue, this.#fired);
		if (!cue) return;
		// Said once or never: a cue that would cover another announcement is dropped, not delayed.
		this.#fired.add(cue.key);
		if (this.#speaker.busy) return;
		void this.#speaker.say(cue.text, { keepMic: cue.keepMic });
	}

	/** « 8, c'est noté », only when the voice count was not clean (cue confirmTotal). */
	#confirmTotal(reps: number, uncertain: boolean) {
		const ctrl = this.#ctrl;
		if (!uncertain || this.#speaker.busy) return;
		// Unilateral: the first side is not the logged total; the change of side speaks instead.
		if (ctrl.unilateral && ctrl.side === 'left') return;
		const prefs = audioPrefs(ctrl.events);
		if (prefs.silent || !prefs.cue.confirmTotal) return;
		void this.#speaker.say(spokenConfirm(reps));
	}
}

let instance: HandsFree | undefined;

export function getHandsFree(): HandsFree {
	instance ??= detached(() => new HandsFree());
	return instance;
}

/** Drops the instance (tests, and a fresh start after leaving the session). */
export function resetHandsFree(): void {
	instance?.destroy();
	instance = undefined;
}
