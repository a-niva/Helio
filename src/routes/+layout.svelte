<script lang="ts">
	import '$lib/ui/fonts.css';
	import '$lib/ui/tokens.css';
	import '$lib/ui/hierarchy.css';
	import '$lib/ui/press.css';
	import { initTheme } from '$lib/ui/theme';
	import '$lib/ui/nav-transition.css';
	import { onNavigate } from '$app/navigation';
	import { isReplaceNavigation, trackNavDepth } from '$lib/nav/back';
	import { startExclusiveTransition } from '$lib/ui/motion';
	import { classifyNav, routeTransitionAllowed } from '$lib/ui/nav-transition';
	import { routePath } from '$lib/nav/route-path';
	import PwaUpdate from '$lib/pwa/PwaUpdate.svelte';
	import { onMount } from 'svelte';

	let { children } = $props();

	initTheme();
	trackNavDepth();

	// Reminder plan for the service worker (L8): loaded after the first paint, outside the initial bundle.
	onMount(() => {
		let stop: (() => void) | undefined;
		const start = setTimeout(() => {
			// Best effort: offline before the service worker is installed, the chunk may not load
			void import('$lib/notify/sync').then((m) => (stop = m.startReminderSync())).catch(() => {});
		}, 2000);
		return () => {
			clearTimeout(start);
			stop?.();
		};
	});

	// Route changes run in a view transition; `dataset.nav` carries the kind for the CSS and tests.
	onNavigate((navigation) => {
		if (!navigation.to) return;
		let forced = false;
		try {
			forced = localStorage.getItem('helio.vt') === '1';
		} catch {
			/* storage unavailable */
		}
		if (!routeTransitionAllowed({ webdriver: navigator.webdriver === true, forced })) return;
		const kind = classifyNav({
			from: navigation.from ? routePath(navigation.from.url.pathname) : null,
			to: routePath(navigation.to.url.pathname),
			type: navigation.type,
			replace: isReplaceNavigation()
		});
		if (!kind) return;
		const root = document.documentElement;
		return new Promise<void>((resolve) => {
			const t = startExclusiveTransition(async () => {
				resolve();
				await navigation.complete;
			});
			if (!t) return resolve();
			root.dataset.nav = kind;
			const clear = () => {
				delete root.dataset.nav;
			};
			t.finished.then(clear, clear);
		});
	});
</script>

{@render children()}
<PwaUpdate />
