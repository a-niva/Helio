import { getContext, setContext } from 'svelte';

const KEY = Symbol('helio-posture');

/** Called by Posture: children read it lazily so they react to changes. */
export function providePosture(isPosed: () => boolean): void {
	setContext(KEY, isPosed);
}

export function usePosed(): () => boolean {
	return getContext<(() => boolean) | undefined>(KEY) ?? (() => false);
}
