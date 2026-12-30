<script lang="ts" module>
	export interface BalanceBar {
		key: string;
		label: string;
		value: number;
		target: number;
		below: boolean;
	}
</script>

<script lang="ts">
	import { formatNumber } from '$lib/ui/format';

	const NBSP = '\u00a0';

	let { rows, label }: { rows: BalanceBar[]; label: string } = $props();

	const LIMIT = 4;
	const max = $derived(Math.max(1, ...rows.map((r) => Math.max(r.value, r.target * 1.5))));
	// R11: four lines at most (« +n » included), the muscles under their target first
	const shownCount = $derived(rows.length > LIMIT ? LIMIT - 1 : rows.length);
	const shown = $derived(
		[...rows].sort((a, b) => Number(b.below) - Number(a.below)).slice(0, shownCount)
	);
	const more = $derived(rows.length - shown.length);
	const pct = (v: number) => `${Math.min(100, (100 * v) / max)}%`;
</script>

<ul class="mb" aria-label={label} data-testid="mini-balance">
	{#each shown as r (r.key)}
		<li
			class="mb-row"
			class:below={r.below}
			aria-label={`${r.label}${NBSP}: ${formatNumber(r.value)} séries par semaine, cible ${r.target}${r.below ? ', sous la cible' : ''}`}
		>
			<span class="mb-name" aria-hidden="true">
				{#if r.below}<svg class="mb-warn" viewBox="0 0 10 10" data-testid="balance-below">
						<path d="M5 1L9.5 9H.5Z" />
					</svg>{/if}{r.label}
			</span>
			<span class="mb-track" aria-hidden="true">
				<span class="mb-bar" style:width={pct(r.value)}></span>
				<span class="mb-target" style:left={pct(r.target)}></span>
			</span>
		</li>
	{/each}
	{#if more > 0}<li class="mb-more" data-testid="balance-more">+{more}&nbsp;autres muscles</li>{/if}
</ul>

<style>
	.mb {
		list-style: none;
		display: grid;
		grid-auto-rows: 14px;
		height: 56px;
		row-gap: 0;
	}
	.mb-more {
		font: 500 13px/14px var(--f-txt);
		color: var(--dust);
	}
	.mb-row {
		display: grid;
		grid-template-columns: 96px 1fr;
		align-items: center;
		gap: var(--s-2);
		min-width: 0;
	}
	.mb-name {
		display: flex;
		align-items: center;
		gap: 3px;
		font: 500 13px/14px var(--f-txt);
		color: var(--dust);
		white-space: nowrap;
		overflow: hidden;
	}
	.below .mb-name {
		color: var(--bone);
	}
	.mb-warn {
		flex: none;
		width: 10px;
		height: 10px;
		fill: var(--caution);
	}
	.mb-track {
		position: relative;
		height: 8px;
		background: var(--slab-2);
	}
	.mb-bar {
		position: absolute;
		inset: 0 auto 0 0;
		min-width: 2px;
		background: var(--bone);
		border-radius: 0 var(--r-2) var(--r-2) 0;
	}
	.mb-target {
		position: absolute;
		top: -3px;
		bottom: -3px;
		width: 2px;
		margin-left: -1px;
		background: var(--dust);
		box-shadow: 0 0 0 1px var(--floor);
	}
</style>
