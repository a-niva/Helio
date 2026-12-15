export { render, TEMPLATES, type Params } from './templates';
export * from './format';

/** Confidence 1..5 from the number of sessions and the relative uncertainty. */
export function confidenceOf(sessions: number, relSigma: number | null): 1 | 2 | 3 | 4 | 5 {
	let c = sessions === 0 ? 1 : sessions < 3 ? 2 : sessions < 6 ? 3 : 4;
	if (c === 4 && sessions >= 8 && relSigma !== null && relSigma < 0.04) c = 5;
	if (relSigma !== null && relSigma > 0.12 && c > 1) c -= 1;
	return c as 1 | 2 | 3 | 4 | 5;
}
