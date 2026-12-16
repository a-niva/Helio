<script lang="ts">
	import { resolve } from '$app/paths';
	import { Icon } from '$lib/ui';
	import { asRoute } from './nav';
	import { goBack } from '$lib/nav/back';

	let { title, backHref, testid }: { title: string; backHref: string; testid?: string } = $props();

	function onclick(e: MouseEvent) {
		if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		goBack(backHref);
	}
</script>

<header class="top">
	<a
		class="back press-c"
		href={resolve(asRoute(backHref))}
		aria-label="Retour"
		data-testid="back"
		{onclick}
	>
		<Icon name="back" />
	</a>
	<h1 class="title t-h2" data-testid={testid}>{title}</h1>
</header>
