import { achievableLoads, feasibleExercises, loadValueKg } from '../catalog';
import type { Equipment, Exercise, Load } from '../domain';
import type { CatalogPort } from './ports';

/**
 * Port backed by the real catalog (L2): achievable loads, feasibility ("any dumbbells" for
 * `dumbbell_adjustable`) and load values come from `src/lib/catalog`. The exercises are those of the
 * coach context; variants are followed through their `easier` / `harder` ids.
 */
export function createCatalogPort(catalog: readonly Exercise[], equipment: Equipment): CatalogPort {
	const byIdMap = new Map(catalog.map((e) => [e.id, e]));
	const bandKg = new Map<string, number>();
	for (const it of equipment.items)
		if (it.kind === 'bands') for (const l of it.levels) bandKg.set(l.id, l.approxKg);
	const loadsCache = new Map<string, readonly Load[]>();
	const feasibleCache = new Map<string, boolean>();

	const loadKg = (load: Load): number =>
		load.kind === 'band' ? (bandKg.get(load.levelId) ?? 0) : loadValueKg(equipment, load);

	const port: CatalogPort = {
		all: () => catalog,
		byId: (id) => byIdMap.get(id),
		achievableLoads(ex) {
			let v = loadsCache.get(ex.id);
			if (!v) {
				v = achievableLoads(equipment, ex);
				loadsCache.set(ex.id, v);
			}
			return v;
		},
		loadKg,
		isAtMax(ex, load) {
			const l = port.achievableLoads(ex);
			return l.length === 0 || loadKg(load) >= loadKg(l[l.length - 1]);
		},
		nextHarder: (ex) => (ex.harder ? byIdMap.get(ex.harder) : undefined),
		nextEasier: (ex) => (ex.easier ? byIdMap.get(ex.easier) : undefined),
		feasible(ex) {
			let v = feasibleCache.get(ex.id);
			if (v === undefined) {
				v = feasibleExercises(equipment, [ex]).length > 0;
				feasibleCache.set(ex.id, v);
			}
			return v;
		}
	};
	return port;
}
