/* N1 (rest finished) and N2 (session left in the background), scheduled by the page itself:
   no server and no Notification Triggers. Everything is cancelled when the page is visible again. */
import { close, permission, show } from './show';
import { pausedText, restText, type NotifText, type RestView } from './policy';

export const PAUSED_AFTER_MS = 15 * 60_000;
const URL = '/seance';

export interface BackgroundSnapshot {
	sessionId: string;
	sessionName: string;
	/** Absolute end of the rest in progress, or null outside a rest. */
	restEndAt: number | null;
	/** What the next set is, for N1. */
	next: RestView | null;
}

export interface BackgroundDeps {
	snapshot(): BackgroundSnapshot | null;
	enabled(): boolean;
	now?(): number;
	isHidden?(): boolean;
	display?(tag: 'rest' | 'paused', text: NotifText, url: string): Promise<unknown>;
	dismiss?(): Promise<void>;
	granted?(): boolean;
}

export class BackgroundNotifier {
	#d: BackgroundDeps;
	#restTimer: ReturnType<typeof setTimeout> | undefined;
	#pausedTimer: ReturnType<typeof setTimeout> | undefined;
	#restKey = '';
	#shown = false;
	/** Session ids for which N2 was already shown or armed: once per session. */
	#pausedDone = new Set<string>();

	constructor(deps: BackgroundDeps) {
		this.#d = deps;
	}

	get #hidden(): boolean {
		return this.#d.isHidden ? this.#d.isHidden() : document.visibilityState === 'hidden';
	}

	/** Call on visibility changes and whenever the session snapshot changes. */
	sync(): void {
		const snap = this.#d.snapshot();
		const granted = this.#d.granted ? this.#d.granted() : permission() === 'granted';
		if (!snap || !this.#d.enabled() || !granted || !this.#hidden) {
			this.#cancel();
			if (!this.#hidden && this.#shown) {
				this.#shown = false;
				void (this.#d.dismiss ?? (() => close('rest', 'paused')))();
			}
			return;
		}
		this.#armRest(snap);
		this.#armPaused(snap);
	}

	destroy(): void {
		this.#cancel();
	}

	#cancel() {
		clearTimeout(this.#restTimer);
		clearTimeout(this.#pausedTimer);
		this.#restTimer = this.#pausedTimer = undefined;
		this.#restKey = '';
	}

	#display(tag: 'rest' | 'paused', text: NotifText) {
		this.#shown = true;
		void (this.#d.display ?? show)(tag, text, URL);
	}

	#armRest(snap: BackgroundSnapshot) {
		const now = (this.#d.now ?? Date.now)();
		if (snap.restEndAt === null || !snap.next || snap.restEndAt <= now) {
			clearTimeout(this.#restTimer);
			this.#restTimer = undefined;
			this.#restKey = '';
			return;
		}
		const key = `${snap.sessionId}:${snap.restEndAt}`;
		if (key === this.#restKey) return;
		clearTimeout(this.#restTimer);
		this.#restKey = key;
		const text = restText(snap.next);
		this.#restTimer = setTimeout(() => this.#display('rest', text), snap.restEndAt - now);
	}

	#armPaused(snap: BackgroundSnapshot) {
		if (this.#pausedTimer || this.#pausedDone.has(snap.sessionId)) return;
		const text = pausedText(snap.sessionName);
		this.#pausedTimer = setTimeout(() => {
			this.#pausedDone.add(snap.sessionId);
			this.#display('paused', text);
		}, PAUSED_AFTER_MS);
	}
}
