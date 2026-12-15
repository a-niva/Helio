<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { Button } from '$lib/ui';
	import { getSessionController } from '$lib/session';
	import HoldScreen from './HoldScreen.svelte';
	import RestScreen from './RestScreen.svelte';
	import SetScreen from './SetScreen.svelte';

	const ctrl = getSessionController();

	$effect(() => {
		if (ctrl.phase === 'summary') void goto(resolve('/seance/bilan'), { replaceState: true });
	});
</script>

{#if ctrl.phase === 'idle'}
	<div class="idle">
		<h1 class="title">Aucune séance en cours</h1>
		<p class="dust body">Lance la séance de démonstration pour essayer la boucle de série.</p>
		<Button
			size="xl"
			testid="start-demo"
			onclick={() =>
				void ctrl.startDemo({ compact: page.url.searchParams.get('plan') === 'compact' })}
		>
			Démarrer la séance de démonstration
		</Button>
	</div>
{:else if ctrl.phase === 'set'}
	<SetScreen />
{:else if ctrl.phase === 'hold_ready' || ctrl.phase === 'hold'}
	<HoldScreen />
{:else if ctrl.phase === 'rest'}
	<RestScreen />
{/if}

<style>
	.idle {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: var(--s-5);
		padding: 0 var(--pad) var(--s-6);
	}
	.title {
		font: var(--t-h1);
		text-transform: uppercase;
	}
	.body {
		font: var(--t-body);
	}
	.idle :global(.btn.xl) {
		height: auto;
		min-height: var(--btn-xl);
		padding: var(--s-3) var(--s-4);
		text-align: center;
	}
</style>
