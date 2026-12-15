import type { Equipment, Exercise, Load } from '$lib/domain';
import { formatNumber } from '$lib/ui/format';
import { bandLabel } from './format';

const PLATES = [5, 2, 1, 0.5];

/** Greedy plate list for one side: 3 kg -> [{ n: 1, kg: 2 }, { n: 1, kg: 1 }]. */
export function plateBreakdown(perSideKg: number): { n: number; kg: number }[] {
	let rest = Math.round(perSideKg * 1000);
	const out: { n: number; kg: number }[] = [];
	for (const kg of PLATES) {
		const g = Math.round(kg * 1000);
		const n = Math.floor(rest / g);
		if (n > 0) {
			out.push({ n, kg });
			rest -= n * g;
		}
	}
	return out;
}

export interface LoadingAdvice {
	/** True when the implement stays as it is. */
	same: boolean;
	headline: string;
	detail: string;
	/** Adjustable dumbbell: total kg before/after and plates per side to move. */
	dumbbell: { from: number; to: number; perSide: { n: number; kg: number }[] } | null;
}

const kg = (n: number) => `${formatNumber(n)} kg`;

function isAdjustable(equipment: Equipment): boolean {
	return equipment.items.some((i) => i.kind === 'dumbbell_adjustable');
}

/** What to change on the equipment to go from `from` (null = nothing in hand) to `to`. */
export function loadingAdvice(
	equipment: Equipment,
	exercise: Exercise | undefined,
	from: Load | null,
	to: Load
): LoadingAdvice {
	const none = (headline: string, detail = ''): LoadingAdvice => ({
		same: true,
		headline,
		detail,
		dumbbell: null
	});
	switch (to.kind) {
		case 'none':
			return none('Rien à changer', 'Poids du corps.');
		case 'band':
			return from?.kind === 'band' && from.levelId === to.levelId
				? none('Rien à changer')
				: {
						same: false,
						headline: `Prends l'${bandLabel(equipment, to.levelId)}`,
						detail: '',
						dumbbell: null
					};
		case 'barbell':
		case 'added': {
			const target = to.kind === 'barbell' ? to.totalKg : to.kg;
			const prev =
				from && from.kind === to.kind ? (from.kind === 'barbell' ? from.totalKg : from.kg) : null;
			if (prev === target) return none('Rien à changer');
			return {
				same: false,
				headline: prev === null ? `Prépare ${kg(target)}` : `${formatNumber(prev)} → ${kg(target)}`,
				detail: '',
				dumbbell: null
			};
		}
		case 'implement': {
			const prev = from?.kind === 'implement' ? from.kg : null;
			if (prev === to.kg) return none('Rien à changer');
			const adjustable =
				isAdjustable(equipment) &&
				(exercise?.loadKind === 'dumbbell_pair' || exercise?.loadKind === 'dumbbell_single');
			if (prev === null)
				return {
					same: false,
					headline: `Prends ${kg(to.kg)}`,
					detail: to.count === 2 ? 'un haltère dans chaque main' : '',
					dumbbell: null
				};
			if (!adjustable)
				return {
					same: false,
					headline: `${formatNumber(prev)} → ${kg(to.kg)}`,
					detail: `Prends l'haltère de ${kg(to.kg)}.`,
					dumbbell: null
				};
			const perSideKg = Math.abs(to.kg - prev) / 2;
			const perSide = plateBreakdown(perSideKg);
			const sign = to.kg > prev ? '+' : '−';
			const parts = perSide.map((p) => `${p.n} × ${formatNumber(p.kg)} kg`).join(' + ');
			return {
				same: false,
				headline: `${formatNumber(prev)} → ${kg(to.kg)}`,
				detail: `${sign} ${parts} de chaque côté`,
				dumbbell: { from: prev, to: to.kg, perSide }
			};
		}
	}
}
