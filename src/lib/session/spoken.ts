import type { PlannedSet } from '$lib/domain';

/** Decimal comma, no grouping: what a French voice reads naturally. */
function spokenNumber(n: number): string {
	return String(Math.round(n * 100) / 100).replace('.', ',');
}

function loadKg(load: PlannedSet['load']): number | null {
	switch (load.kind) {
		case 'implement':
		case 'added':
			return load.kg > 0 ? load.kg : null;
		case 'barbell':
			return load.totalKg > 0 ? load.totalKg : null;
		default:
			return null;
	}
}

/** The next-set announcement read aloud at the end of rest. Units are spelled out in full. */
export function spokenNextSet(setIndex: number, planned: PlannedSet): string {
	const head = `Série ${setIndex + 1}\u00a0: `;
	if (planned.mode === 'isometric') {
		const s = planned.holdS ?? 0;
		return `${head}${spokenNumber(s)} ${s === 1 ? 'seconde' : 'secondes'}`;
	}
	const reps = `${planned.plannedReps ?? planned.repsMax ?? ''} répétitions`;
	const kg = loadKg(planned.load);
	return kg === null ? `${head}${reps}` : `${head}${spokenNumber(kg)} kilos, ${reps}`;
}
