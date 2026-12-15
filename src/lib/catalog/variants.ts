import { exerciseById } from './exercises';

export function nextHarder(id: string): string | null {
	return exerciseById(id)?.harder ?? null;
}

export function nextEasier(id: string): string | null {
	return exerciseById(id)?.easier ?? null;
}

/** Whole chain containing `id`, easiest first. Empty if the id is unknown. */
export function variantChain(id: string): string[] {
	if (!exerciseById(id)) return [];
	let start = id;
	for (let prev = nextEasier(start); prev !== null; prev = nextEasier(start)) start = prev;
	const chain: string[] = [];
	for (let cur: string | null = start; cur !== null; cur = nextHarder(cur)) chain.push(cur);
	return chain;
}
