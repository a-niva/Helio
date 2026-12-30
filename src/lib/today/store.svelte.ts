import {
	appendMany,
	append,
	currentEquipment,
	currentProfile,
	currentSettings,
	liveEvents
} from '$lib/db';
import type { Equipment, HelioEvent, NewEvent, Profile, Readiness, Settings } from '$lib/domain';
import {
	addedKey,
	editView,
	proposalDate,
	type EditedView,
	type EditorSet,
	type Entry,
	type SessionEdits
} from '$lib/exercise-editor';
import { needsOnboarding } from '$lib/settings/change';
import { buildToday, deloadEvent, startEvents } from './today';

const NO_EQUIPMENT: Equipment = { items: [] };
const CLOCK_MS = 60_000;

/**
 * State shared by Aujourd'hui (S02) and Préparer (S03): the live journal, the choices made before
 * starting (form of the day, time available, order and removed blocks) and the coach's view.
 */
export class TodayStore {
	events = $state.raw<HelioEvent[]>([]);
	ready = $state(false);
	now = $state(Date.now());
	readiness = $state<Readiness | null>(null);
	/** Minutes chosen on Préparer; null = the profile's duration. */
	availableMin = $state<number | null>(null);
	edits = $state<SessionEdits>({});
	trainAnyway = $state(false);
	starting = $state(false);

	// Plain getters over the journal, cached per events array. Not `$derived`: this singleton outlives
	// the component that first read it, and an unowned `$derived` went inert (stale) once that
	// component was destroyed — after « Tout effacer » Aujourd'hui kept seeing no profile and
	// bounced with the onboarding forever (derived_inert).
	#facts: {
		events: HelioEvent[];
		settings: Settings;
		profile: Profile | null;
		equipment: Equipment;
		onboarding: boolean;
	} | null = null;
	#journalFacts() {
		const events = this.events;
		if (this.#facts?.events !== events)
			this.#facts = {
				events,
				settings: currentSettings(events),
				profile: currentProfile(events),
				equipment: currentEquipment(events) ?? NO_EQUIPMENT,
				onboarding: needsOnboarding(events)
			};
		return this.#facts;
	}
	get settings(): Settings {
		return this.#journalFacts().settings;
	}
	get profile(): Profile | null {
		return this.#journalFacts().profile;
	}
	get equipment(): Equipment {
		return this.#journalFacts().equipment;
	}
	get onboarding(): boolean {
		return this.ready && this.#journalFacts().onboarding;
	}

	// A plain getter with a one-entry cache: an unowned singleton `$derived` went stale after
	// leaving and re-entering a screen (Préparer, then back), so « Fatigué » did nothing.
	#cache: { key: unknown[]; view: EditedView | null } | null = null;
	get view(): EditedView | null {
		const profile = this.profile;
		if (!this.ready || !profile) return null;
		const edits = $state.snapshot(this.edits);
		const key = [
			this.now,
			this.events,
			this.equipment,
			this.settings,
			profile,
			this.readiness,
			this.availableMin,
			JSON.stringify(edits),
			this.trainAnyway
		];
		if (this.#cache && this.#cache.key.every((k, i) => Object.is(k, key[i])))
			return this.#cache.view;
		const coach = buildToday({
			now: this.now,
			events: this.events,
			equipment: this.equipment,
			settings: this.settings,
			profile,
			readiness: this.readiness,
			availableMin: this.availableMin ?? undefined,
			edits: { avoid: edits.avoid },
			trainAnyway: this.trainAnyway
		});
		// Asking for another duration or another session is asking the coach again: the list saved
		// on Plan steps aside.
		const asked =
			!!edits.avoid?.length ||
			(this.availableMin !== null && this.availableMin !== profile.sessionMinutes);
		const view = editView(coach, edits, {
			events: this.events,
			equipment: this.equipment,
			now: this.now,
			date: asked ? null : proposalDate(coach.state, this.events, this.now)
		});
		this.#cache = { key, view };
		return view;
	}

	#subs = 0;
	#cleanup: (() => void) | null = null;
	#autoDeloadFor: number | null = null;

	/** Subscribes to the journal (ref-counted); returns the cleanup for `onMount`. */
	attach(): () => void {
		if (this.#subs++ === 0) {
			const sub = liveEvents().subscribe({
				next: (events) => {
					this.events = events;
					this.ready = true;
					void this.#recordAutoDeload();
				},
				error: () => (this.ready = true)
			});
			const timer = setInterval(() => (this.now = Date.now()), CLOCK_MS);
			this.#cleanup = () => {
				sub.unsubscribe();
				clearInterval(timer);
			};
		}
		return () => {
			if (--this.#subs === 0) {
				this.#cleanup?.();
				this.#cleanup = null;
			}
		};
	}

	setReadiness(r: Readiness | null): void {
		this.readiness = this.readiness === r ? null : r;
	}

	// The keys below are those of `view.entries`.
	remove(key: string): void {
		const removed = this.edits.removed ?? [];
		if (!removed.includes(key)) this.edits = { ...this.edits, removed: [...removed, key] };
	}

	restore(key: string): void {
		this.edits = {
			...this.edits,
			removed: (this.edits.removed ?? []).filter((k) => k !== key)
		};
	}

	reorder(order: string[]): void {
		this.edits = { ...this.edits, order };
	}

	setSets(key: string, exerciseId: string, sets: EditorSet[]): void {
		this.edits = { ...this.edits, sets: { ...this.edits.sets, [key]: { exerciseId, sets } } };
	}

	/** The picked exercise takes the place (and the key) of the old one. */
	replace(key: string, entry: Entry): void {
		const sets = { ...this.edits.sets };
		delete sets[key];
		this.edits = {
			...this.edits,
			sets,
			replaced: { ...this.edits.replaced, [key]: { ...entry, key } }
		};
	}

	/** Returns the key of the new entry. */
	add(entry: Omit<Entry, 'key'>): string {
		const added = this.edits.added ?? [];
		const key = addedKey([...(this.view?.entries ?? []), ...added]);
		this.edits = { ...this.edits, added: [...added, { ...entry, key }] };
		return key;
	}

	/** « Proposer une autre séance »: a new plan steering away from every exercise proposed so far. */
	regenerate(): void {
		const proposed = this.view?.plan.blocks.map((b) => b.exerciseId) ?? [];
		const avoid = [...(this.edits.avoid ?? []), ...proposed].slice(-40);
		this.edits = { avoid };
	}

	resetEdits(): void {
		this.edits = {};
	}

	async decideDeload(decision: 'accepted' | 'refused'): Promise<void> {
		const p = this.view?.deloadProposal;
		if (p) await append(deloadEvent(p.weekStart, decision));
	}

	/** Setting « Allègements : Automatiques » — the app records the decision itself, once. */
	async #recordAutoDeload(): Promise<void> {
		const a = this.view?.deloadAuto;
		if (!a || this.#autoDeloadFor === a.weekStart) return;
		this.#autoDeloadFor = a.weekStart;
		await append(deloadEvent(a.weekStart, 'accepted'));
	}

	/**
	 * Records what the user saw and starts the session. The /seance layout reads the journal when it
	 * attaches, so the session controller picks the running session up from there.
	 */
	async start(): Promise<boolean> {
		const v = this.view;
		if (!v || this.starting || v.plan.blocks.length === 0) return false;
		this.starting = true;
		try {
			const events: NewEvent[] = [
				...startEvents(v),
				{
					type: 'SessionStarted',
					payload: {
						sessionId: v.plan.sessionId,
						plan: $state.snapshot(v.plan),
						readiness: this.readiness
					}
				}
			];
			await appendMany(events);
			this.edits = {};
			this.availableMin = null;
			this.trainAnyway = false;
			return true;
		} finally {
			this.starting = false;
		}
	}
}

let instance: TodayStore | undefined;

/** The one store of the Aujourd'hui / Préparer / Plan screens (browser only). */
export function getTodayStore(): TodayStore {
	instance ??= new TodayStore();
	return instance;
}
