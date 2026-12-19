<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { liveEvents } from '$lib/db';
	import type { HelioEvent } from '$lib/domain/events';
	import { requestPersistentStorage } from '$lib/device/storage';
	import Banner from '$lib/ui/Banner.svelte';
	import { canOfferUpdate, shouldRequestPersist, UPDATE_TEXT } from './logic';
	import { routePath } from '$lib/nav/route-path';
	import { registerServiceWorker, type PwaHandle } from './register';

	const ASKED_KEY = 'helio.persist.asked';

	let events = $state<readonly HelioEvent[]>([]);
	let waiting = $state(false);
	let handle: PwaHandle | null = null;

	const visible = $derived(waiting && canOfferUpdate(routePath(page.url.pathname), events));

	function asked(): boolean {
		try {
			return localStorage.getItem(ASKED_KEY) === '1';
		} catch {
			return false;
		}
	}

	onMount(() => {
		const sub = liveEvents().subscribe({
			next(v) {
				events = v;
				if (shouldRequestPersist(v, asked())) {
					try {
						localStorage.setItem(ASKED_KEY, '1');
					} catch {
						/* storage unavailable */
					}
					void requestPersistentStorage();
				}
			},
			error() {}
		});
		void registerServiceWorker(() => (waiting = true))
			.then((h) => (handle = h))
			.catch(() => {});
		return () => sub.unsubscribe();
	});
</script>

{#if visible}
	<div class="pwa-update">
		<Banner
			actionLabel={UPDATE_TEXT.action}
			onaction={() => handle?.applyUpdate()}
			testid="pwa-update"
		>
			{UPDATE_TEXT.text}
		</Banner>
	</div>
{/if}

<style>
	.pwa-update {
		position: fixed;
		inset: auto var(--s-4) calc(var(--s-4) + env(safe-area-inset-bottom)) var(--s-4);
		z-index: 50;
	}
</style>
