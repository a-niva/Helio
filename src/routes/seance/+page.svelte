<script lang="ts">
	import { goReplace } from '$lib/nav/back';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { EXERCISES } from '$lib/catalog';
	import { pickRow } from '$lib/coach-view';
	import { Button } from '$lib/ui';
	import { getSessionController } from '$lib/session';
	import PickScreen from './PickScreen.svelte';
	import HoldScreen from './HoldScreen.svelte';
	import RestScreen from './RestScreen.svelte';
	import SetScreen from './SetScreen.svelte';

	const ctrl = getSessionController();

	const demo = $derived(
		page.url.searchParams.has('plan') ||
			(globalThis as unknown as Record<string, unknown>).__HELIO_E2E__ === true
	);

	// ?libre starts a free session (?libre=<exerciseId>: straight on that exercise), once.
	const libre = $derived(page.url.searchParams.get('libre'));
	const wantsFree = $derived(page.url.searchParams.has('libre'));
	let freeHandled = false;
	/** True only while a free session asked by ?libre is being started (the URL may keep ?libre). */
	let freeStarting = $state(page.url.searchParams.has('libre'));

	function cleanUrl() {
		replaceState(resolve('/seance'), page.state);
	}

	$effect(() => {
		if (!ctrl.ready || !wantsFree || freeHandled) return;
		freeHandled = true;
		const idle = ctrl.session?.free && ctrl.session.sets.length === 0;
		if (ctrl.session && !idle) {
			freeStarting = false;
			cleanUrl();
			return;
		}
		const first = libre
			? pickRow(
					{
						ctx: {
							now: Date.now(),
							events: ctrl.events,
							catalog: EXERCISES,
							equipment: ctrl.equipment,
							settings: ctrl.settings
						},
						equipment: ctrl.equipment,
						sessionId: null
					},
					libre
				)
			: null;
		// already on the chooser of an empty session: nothing to start over
		if (idle && !first && ctrl.session?.blocks.length === 0) {
			freeStarting = false;
			cleanUrl();
			return;
		}
		// a pick left without any set is dropped: start over on the chooser
		void (idle ? ctrl.discardEmpty() : Promise.resolve())
			.then(() => ctrl.startFree(first))
			.finally(() => {
				freeStarting = false;
				cleanUrl();
			});
	});

	$effect(() => {
		if (ctrl.phase === 'summary') void goReplace('/seance/bilan');
		else if (ctrl.phase === 'idle' && ctrl.ready && !demo && !freeStarting)
			void goReplace('/aujourdhui');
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
{:else if ctrl.phase === 'pick'}
	<PickScreen />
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
