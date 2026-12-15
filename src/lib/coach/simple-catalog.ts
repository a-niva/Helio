import type { Equipment, EquipmentItem, EquipmentKind, Exercise, Load } from '../domain';
import type { CatalogPort } from './ports';

const r2 = (x: number) => Math.round(x * 100) / 100;

function uniqSorted(xs: number[]): number[] {
	return [...new Set(xs.map(r2))].sort((a, b) => a - b);
}

function dumbbellWeights(eq: Equipment, pair: boolean): number[] {
	const out: number[] = [];
	for (const it of eq.items) {
		if (it.kind === 'dumbbell_adjustable') {
			if (pair && it.count < 2) continue;
			const n = Math.round((it.maxKg - it.minKg) / it.stepKg);
			for (let i = 0; i <= n; i++) out.push(it.minKg + i * it.stepKg);
		} else if (it.kind === 'dumbbell_fixed') {
			if (pair && !it.pairs) continue;
			out.push(...it.weightsKg);
		}
	}
	return uniqSorted(out);
}

function barbellTotals(it: Extract<EquipmentItem, { kind: 'barbell' }>): number[] {
	let sums = new Set<number>([0]);
	for (const p of it.plates) {
		const pairs = Math.floor(p.count / 2);
		const next = new Set<number>(sums);
		for (const s of sums) for (let k = 1; k <= pairs; k++) next.add(r2(s + 2 * k * p.kg));
		sums = next;
	}
	return uniqSorted([...sums].map((s) => s + it.barKg));
}

/** Minimal catalog adapter built from the exercises and equipment of the context. */
export function createSimplePort(catalog: readonly Exercise[], equipment: Equipment): CatalogPort {
	const byIdMap = new Map(catalog.map((e) => [e.id, e]));
	const kinds = new Set<EquipmentKind>(equipment.items.map((i) => i.kind));
	kinds.add('mat');
	const bandRank = new Map<string, number>();
	for (const it of equipment.items)
		if (it.kind === 'bands') for (const l of it.levels) bandRank.set(l.id, l.approxKg);
	const cache = new Map<string, readonly Load[]>();

	const compute = (ex: Exercise): Load[] => {
		switch (ex.loadKind) {
			case 'dumbbell_pair':
				return dumbbellWeights(equipment, true).map((kg) => ({ kind: 'implement', kg, count: 2 }));
			case 'dumbbell_single':
				return dumbbellWeights(equipment, false).map((kg) => ({ kind: 'implement', kg, count: 1 }));
			case 'kettlebell': {
				const w: number[] = [];
				for (const it of equipment.items) if (it.kind === 'kettlebell') w.push(...it.weightsKg);
				return uniqSorted(w).map((kg) => ({ kind: 'implement', kg, count: 1 }));
			}
			case 'barbell': {
				const w: number[] = [];
				for (const it of equipment.items) if (it.kind === 'barbell') w.push(...barbellTotals(it));
				return uniqSorted(w).map((totalKg) => ({ kind: 'barbell', totalKg }));
			}
			case 'band': {
				const lv = equipment.items.flatMap((i) => (i.kind === 'bands' ? i.levels : []));
				return [...lv]
					.sort((a, b) => a.approxKg - b.approxKg || a.id.localeCompare(b.id))
					.map((l) => ({ kind: 'band', levelId: l.id }));
			}
			case 'bodyweight_plus': {
				const w: number[] = [];
				for (const it of equipment.items) if (it.kind === 'added_weight') w.push(...it.weightsKg);
				return [{ kind: 'none' }, ...uniqSorted(w).map((kg): Load => ({ kind: 'added', kg }))];
			}
			default:
				return [{ kind: 'none' }];
		}
	};

	const port: CatalogPort = {
		all: () => catalog,
		byId: (id) => byIdMap.get(id),
		achievableLoads(ex) {
			let v = cache.get(ex.id);
			if (!v) {
				v = compute(ex);
				cache.set(ex.id, v);
			}
			return v;
		},
		loadKg(load) {
			switch (load.kind) {
				case 'none':
					return 0;
				case 'implement':
				case 'added':
					return load.kg;
				case 'barbell':
					return load.totalKg;
				case 'band':
					return bandRank.get(load.levelId) ?? 0;
			}
		},
		isAtMax(ex, load) {
			const l = port.achievableLoads(ex);
			return l.length === 0 || port.loadKg(load) >= port.loadKg(l[l.length - 1]);
		},
		nextHarder: (ex) => (ex.harder ? byIdMap.get(ex.harder) : undefined),
		nextEasier: (ex) => (ex.easier ? byIdMap.get(ex.easier) : undefined),
		feasible(ex) {
			return ex.requires.every((k) => kinds.has(k)) && port.achievableLoads(ex).length > 0;
		}
	};
	return port;
}
