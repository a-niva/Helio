import type { Exercise } from '$lib/domain';
import type { IconName } from '$lib/ui/Icon.svelte';

type IconFacts = Pick<Exercise, 'requires' | 'loadKind'>;

/** Pictogram for an exercise row: the main implement, derived from loadKind then requires. */
export function exerciseIcon(ex: IconFacts): IconName {
	if (ex.requires.includes('pullup_bar')) return 'pullup';
	switch (ex.loadKind) {
		case 'dumbbell_pair':
		case 'dumbbell_single':
			return 'dumbbell';
		case 'kettlebell':
			return 'kettlebell';
		case 'barbell':
			return 'barbell';
		case 'band':
			return 'band';
		case 'bodyweight_plus':
			return ex.requires.includes('added_weight') ? 'vest' : 'bodyweight';
		case 'bodyweight':
			return ex.requires.includes('bench') ? 'bench' : 'bodyweight';
	}
}
