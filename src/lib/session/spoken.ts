import type { PlannedSet } from '$lib/domain';

/** Decimal comma, no grouping: what a French voice reads naturally. */
export function spokenNumber(n: number): string {
	return String(Math.round(n * 100) / 100).replace('.', ',');
}

export function loadKg(load: PlannedSet['load']): number | null {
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

export interface SpokenContext {
	/** Sets in the exercise; enables « sur N » and « Dernière série ». */
	setCount?: number;
	/** Exercise name, said first only when it differs from the previous set's. */
	name?: string;
	nameChanged?: boolean;
}

/** The next-set announcement read aloud at the end of rest. Units are spelled out in full. */
export function spokenNextSet(
	setIndex: number,
	planned: PlannedSet,
	ctx: SpokenContext = {}
): string {
	const total = ctx.setCount;
	const last = total !== undefined && total > 1 && setIndex === total - 1;
	const name = ctx.nameChanged && ctx.name ? `${ctx.name}. ` : '';
	const n = setIndex + 1;
	const num = total !== undefined && total > 1 ? `Série ${n} sur ${total}` : `Série ${n}`;
	const head = last ? `${name}Dernière série. ` : `${name}${num}\u00a0: `;
	let body: string;
	if (planned.mode === 'isometric') {
		const s = planned.holdS ?? 0;
		body = `${spokenNumber(s)} ${s === 1 ? 'seconde' : 'secondes'}`;
	} else {
		const reps = `${planned.plannedReps ?? planned.repsMax ?? ''} répétitions`;
		const kg = loadKg(planned.load);
		body = kg === null ? reps : `${spokenNumber(kg)} kilos, ${reps}`;
	}
	return head + body;
}
