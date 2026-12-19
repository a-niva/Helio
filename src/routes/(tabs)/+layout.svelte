<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { asRoute } from '$lib/settings/nav';
	import { routePath } from '$lib/nav/route-path';
	import { VT_NAMES } from '$lib/ui/motion';
	import '$lib/today/l10.css';

	let { children } = $props();

	const TABS = [
		{
			href: '/aujourdhui',
			label: 'Aujourd’hui',
			icon: 'M2 12h3M19 12h3M5 7v10M19 7v10M8 5v14M16 5v14M8 12h8'
		},
		{ href: '/progres', label: 'Progrès', icon: 'M3 20h18M4 16l5-5 4 3 7-8' },
		{ href: '/plan', label: 'Plan', icon: 'M4 4h16v16H4zM4 9h16M9 9v11' }
	] as const;
</script>

<div class="tabs-shell l10">
	<div class="content">{@render children()}</div>
	<nav
		class="tabs"
		aria-label="Onglets"
		data-testid="tabs"
		style:view-transition-name={VT_NAMES.tabs}
	>
		{#each TABS as t (t.href)}
			{@const on = routePath(page.url.pathname).startsWith(t.href)}
			<a
				href={resolve(asRoute(t.href))}
				class="press-c"
				class:on
				aria-current={on ? 'page' : undefined}
				data-testid={`tab-${t.href.slice(1)}`}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d={t.icon} /></svg>
				{t.label}
			</a>
		{/each}
	</nav>
</div>

<style>
	.tabs-shell {
		height: 100dvh;
		display: flex;
		flex-direction: column;
		background: var(--floor);
	}
	.content {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
		overflow-y: auto;
	}
	.tabs {
		position: sticky;
		bottom: 0;
		flex: none;
		display: flex;
		border-top: 1px solid var(--line);
		background: var(--floor);
		padding-bottom: env(safe-area-inset-bottom);
	}
	.tabs a {
		flex: 1;
		min-height: 62px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--s-1);
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		text-decoration: none;
	}
	.tabs a.on {
		color: var(--bone);
		box-shadow: inset 0 3px 0 var(--bone);
	}
	.tabs svg {
		width: 24px;
		height: 24px;
		stroke: currentColor;
		stroke-width: 2;
		fill: none;
		stroke-linecap: square;
	}
</style>
