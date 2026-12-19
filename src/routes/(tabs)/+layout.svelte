<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { asRoute } from '$lib/settings/nav';
	import { routePath } from '$lib/nav/route-path';
	import { VT_NAMES } from '$lib/ui/motion';
	import { Icon } from '$lib/ui';
	import '$lib/today/l10.css';

	let { children } = $props();

	const TABS = [
		{ href: '/aujourdhui', label: 'Aujourd’hui', icon: 'today' },
		{ href: '/progres', label: 'Progrès', icon: 'progress' },
		{ href: '/plan', label: 'Plan', icon: 'plan' }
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
				<Icon name={t.icon} size={26} />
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
		min-height: 66px;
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
</style>
