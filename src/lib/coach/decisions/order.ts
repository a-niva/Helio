import type { Exercise, Load, Muscle } from '../../domain';
import type { CatalogPort } from '../ports';

export interface Item {
	ex: Exercise;
	sets: number;
	load: Load;
	repsHint: number;
	order: number; // selection rank, for tie-breaks
	/** Primary muscles of the exercise the slot was chosen for. */
	primary: readonly Muscle[];
}

export type Group = 'push' | 'pull' | 'lower' | 'core';

export function groupOf(ex: Exercise): Group {
	switch (ex.pattern) {
		case 'push_horizontal':
		case 'push_vertical':
			return 'push';
		case 'pull_horizontal':
		case 'pull_vertical':
			return 'pull';
		case 'squat':
		case 'lunge':
		case 'hinge':
			return 'lower';
		case 'core_anti_extension':
		case 'core_rotation':
		case 'core_flexion':
			return 'core';
		default: {
			const m = ex.primary[0];
			if (m === 'chest' || m === 'shoulders' || m === 'triceps') return 'push';
			if (m === 'back' || m === 'biceps') return 'pull';
			if (m === 'quads' || m === 'glutes_hams') return 'lower';
			return 'core';
		}
	}
}

export const isCompound = (ex: Exercise) =>
	!['isolation', 'core_anti_extension', 'core_rotation', 'core_flexion'].includes(ex.pattern);
export const isHeavy = (ex: Exercise) =>
	isCompound(ex) &&
	['barbell', 'dumbbell_pair', 'dumbbell_single', 'kettlebell'].includes(ex.loadKind);
const isDumbbell = (ex: Exercise) =>
	ex.loadKind === 'dumbbell_pair' || ex.loadKind === 'dumbbell_single';

export function opposing(a: Exercise, b: Exercise): boolean {
	const x = groupOf(a);
	const y = groupOf(b);
	if (x === y || x === 'core' || y === 'core') return false;
	return true;
}

function cost(items: readonly Item[], port: CatalogPort): number {
	let c = 0;
	for (let i = 0; i < items.length; i++) {
		for (let j = i + 1; j < items.length; j++) {
			if (!isCompound(items[i].ex) && isCompound(items[j].ex)) c += 10;
			else if (!isHeavy(items[i].ex) && isHeavy(items[j].ex) && isCompound(items[i].ex)) c += 2;
		}
		const a = items[i];
		const b = items[i + 1];
		if (!b) continue;
		if (isHeavy(a.ex) && isHeavy(b.ex) && a.ex.primary.some((m) => b.ex.primary.includes(m)))
			c += 6;
		if (isDumbbell(a.ex) && isDumbbell(b.ex) && port.loadKg(a.load) !== port.loadKg(b.load)) c += 1;
	}
	return c;
}

/** Compounds first, no two heavy lifts on one muscle in a row, shared dumbbell settings together. */
export function orderItems(items: readonly Item[], port: CatalogPort): Item[] {
	let cur = [...items].sort(
		(a, b) =>
			Number(isCompound(b.ex)) - Number(isCompound(a.ex)) ||
			Number(isHeavy(b.ex)) - Number(isHeavy(a.ex)) ||
			b.ex.primary.length - a.ex.primary.length ||
			a.order - b.order ||
			a.ex.id.localeCompare(b.ex.id)
	);
	let best = cost(cur, port);
	for (let pass = 0; pass < 20; pass++) {
		let improved = false;
		for (let i = 0; i < cur.length; i++) {
			for (let j = i + 1; j < cur.length; j++) {
				const cand = [...cur];
				[cand[i], cand[j]] = [cand[j], cand[i]];
				const c = cost(cand, port);
				if (c < best) {
					best = c;
					cur = cand;
					improved = true;
				}
			}
		}
		if (!improved) break;
	}
	return cur;
}
