<script lang="ts">
	import { resolve } from '$app/paths';
	import { Icon } from '$lib/ui';
	import { asRoute } from './nav';

	let { title, backHref, testid }: { title: string; backHref: string; testid?: string } = $props();
</script>

<header class="top">
	<a class="back press-c" href={resolve(asRoute(backHref))} aria-label="Retour" data-testid="back">
		<Icon name="back" />
	</a>
	<h1 class="title t-h2" data-testid={testid}>{title}</h1>
</header>
