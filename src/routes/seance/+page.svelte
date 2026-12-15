<script lang="ts">
	import { goto } from '$app/navigation';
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
		<p class="dust">Lance la séance de démonstration pour essayer la boucle de série.</p>
		<Button size="xl" onclick={() => void ctrl.startDemo()}>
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
		gap: 20px;
		padding: 0 var(--pad) 28px;
	}
	.title {
		font-size: 54px;
	}
	.dust {
		color: var(--dust);
	}
	.idle :global(.btn.xl) {
		height: auto;
		min-height: 88px;
		padding: 12px 16px;
		font-size: 26px;
		text-align: center;
	}
</style>
