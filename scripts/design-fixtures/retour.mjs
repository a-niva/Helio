import { regulier } from './regulier.mjs';

/** Return: like regulier, but the last session was 21 days ago. */
export function retour(now = Date.now()) {
	return regulier(now, { lastOffset: 21, prefix: 'ret' });
}
