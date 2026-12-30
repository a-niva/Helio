<!--
	SessionState — where the session stands, as an icon and a word in the header (no background).
-->
<script lang="ts" module>
	import type { IconName } from './Icon.svelte';

	const STATES = {
		set: { icon: 'dumbbell', word: 'Série' },
		rest: { icon: 'timer', word: 'Repos' },
		pick: { icon: 'list', word: 'Choix' },
		hold: { icon: 'target', word: 'Maintien' },
		summary: { icon: 'done', word: 'Bilan' }
	} as const satisfies Record<string, { icon: IconName; word: string }>;

	export type SessionStateName = keyof typeof STATES;
</script>

<script lang="ts">
	import Icon from './Icon.svelte';

	let { state }: { state: SessionStateName } = $props();
</script>

<span class="sstate" data-testid="session-state" data-state={state}>
	<Icon name={STATES[state].icon} size={18} />{STATES[state].word}
</span>

<style>
	.sstate {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--bone);
	}
</style>
