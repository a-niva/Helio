import type { CoachContext, Exercise, Load } from '../domain';

/**
 * What the coach needs from the exercise catalog. `createCatalogPort` plugs in the real catalog (L2);
 * `createSimplePort` is a minimal self-contained implementation kept for tests.
 */
export interface CatalogPort {
	all(): readonly Exercise[];
	byId(id: string): Exercise | undefined;
	/** Every load the user can really set for this exercise, ascending. Never empty when feasible. */
	achievableLoads(ex: Exercise): readonly Load[];
	/** True when `load` is the heaviest achievable load of the exercise. */
	isAtMax(ex: Exercise, load: Load): boolean;
	nextHarder(ex: Exercise): Exercise | undefined;
	nextEasier(ex: Exercise): Exercise | undefined;
	/** Doable with the declared equipment. */
	feasible(ex: Exercise): boolean;
	/** Scalar used to order and estimate: kg of ONE implement / total bar / added kg / band rank. */
	loadKg(load: Load): number;
}

export type PortFactory = (ctx: CoachContext) => CatalogPort;
