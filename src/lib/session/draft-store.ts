/* Values entered for the set to do, kept across a reload (Android may kill or refresh the page). */
import type { SetDraft } from './controller.svelte';

export interface StoredDraft {
	/** Position the values belong to; anything else is stale. */
	key: string;
	draft: SetDraft;
	/** Block already started with « Commencer ». */
	confirmed: string;
}

export interface DraftStore {
	read(key: string): StoredDraft | null;
	write(value: StoredDraft): void;
	clear(): void;
}

type DraftStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const KEY = 'helio.session.draft';
const count = (v: unknown) => v === null || (typeof v === 'number' && Number.isFinite(v));

export function createDraftStore(storage: () => DraftStorage = () => localStorage): DraftStore {
	return {
		read(key) {
			try {
				const v = JSON.parse(storage().getItem(KEY) ?? 'null') as StoredDraft | null;
				if (v?.key !== key || typeof v.draft?.load?.kind !== 'string') return null;
				if (!count(v.draft.reps) || !count(v.draft.holdS) || !count(v.draft.rir)) return null;
				return { key, draft: v.draft, confirmed: String(v.confirmed ?? '') };
			} catch {
				return null;
			}
		},
		write(value) {
			try {
				storage().setItem(KEY, JSON.stringify(value));
			} catch {
				// storage unavailable: the values only live in memory
			}
		},
		clear() {
			try {
				storage().removeItem(KEY);
			} catch {
				// nothing stored
			}
		}
	};
}
