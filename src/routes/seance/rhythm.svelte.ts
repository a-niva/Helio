import type { SetResultExt } from '$lib/domain/ext-l6';
import { getSessionController } from '$lib/session';
import { rhythmView, showCadence, type RhythmView } from '$lib/session/cadence';
import { getHandsFree } from './posee/live.svelte';

/** The « Rythme de la série » block of the rest screen, or null when a condition is missing. */
export function useRhythm(posed: boolean): { readonly view: RhythmView | null } {
	const ctrl = getSessionController();
	const hf = getHandsFree();
	const view = $derived.by(() => {
		const last = ctrl.lastSet;
		const cadence = ctrl.lastCadence;
		if (!last || !cadence) return null;
		const ok = showCadence({
			voiceOn: hf.voiceOn,
			channel: last.channel,
			isometric: last.result.mode === 'isometric',
			unilateral: !!(last.result as SetResultExt).sides,
			posed,
			restTotalS: ctrl.restTotalS,
			cadence
		});
		return ok ? rhythmView(cadence, ctrl.cadenceHistory(last.exerciseId, last.eventId)) : null;
	});
	return {
		get view() {
			return view;
		}
	};
}
