<script lang="ts">
	import { goReplace } from '$lib/nav/back';
	import { page } from '$app/state';
	import { Button } from '$lib/ui';
	import { getSessionController } from '$lib/session';
	import HoldScreen from './HoldScreen.svelte';
	import RestScreen from './RestScreen.svelte';
	import SetScreen from './SetScreen.svelte';

	const ctrl = getSessionController();

	const demo = $derived(
		page.url.searchParams.has('plan') ||
			(globalThis as unknown as Record<string, unknown>).__HELIO_E2E__ === true
	);

	$effect(() => {
		if (ctrl.phase === 'summary') void goReplace('/seance/bilan');
		else if (ctrl.phase === 'idle' && ctrl.ready && !demo) void goReplace('/aujourdhui');
	});
</script>

{#if ctrl.phase === 'idle' && demo}
	<div class="idle">
		<h1 class="title">Aucune séance en cours</h1>
		<p class="dust body">Lance la séance de démonstration pour essayer la boucle de série.</p>
		<Button
			size="xl"
			testid="start-demo"
			onclick={() =>
				void ctrl.startDemo({
					compact: ['compact', 'long'].includes(page.url.searchParams.get('plan') ?? ''),
					longName: page.url.searchParams.get('plan') === 'long'
				})}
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
