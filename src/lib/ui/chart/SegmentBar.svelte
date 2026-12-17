<script lang="ts" module>
	export interface Part {
		key: string;
		label: string;
		value: number;
		tone: 'bone' | 'coach' | 'dust';
	}
</script>

<script lang="ts">
	import { roundedPercents, segmentShares } from '$lib/ui/chart';

	const NBSP = '\u00a0';

	let {
		parts,
		size = 'thin',
		testid = 'segment-bar'
	}: { parts: Part[]; size?: 'thin' | 'tall'; testid?: string } = $props();

	let width = $state(0);
	const shares = $derived(segmentShares(parts.map((p) => p.value)));
	const pcts = $derived(roundedPercents(parts.map((p) => p.value)));
	const total = $derived(parts.reduce((s, p) => s + p.value, 0));
	const name = $derived(
		total === 0
			? 'Aucune suggestion'
			: parts.map((p, i) => `${p.label} ${p.value} (${pcts[i]}${NBSP}%)`).join(', ')
	);
	// a share is printed inside its block only when it fits with room on both sides
	const fits = (i: number) => width * shares[i].share >= 48;
</script>

<div class="sb {size}">
	<div
		class="sb-bar"
		class:empty={total === 0}
		role="img"
		aria-label={name}
		bind:clientWidth={width}
		data-testid={testid}
	>
		{#each parts as p, i (p.key)}
			{#if p.value > 0}
				<span class="sb-part {p.tone}" style:flex-grow={p.value} data-part={p.key}>
					{#if size === 'tall' && fits(i)}<span class="sb-in">{pcts[i]}&nbsp;%</span>{/if}
				</span>
			{/if}
		{/each}
	</div>
	<ul class="sb-legend">
		{#each parts as p, i (p.key)}
			<li>
				<i class="sb-key {p.tone}" aria-hidden="true"></i>{p.label}
				<b>{p.value}</b>{#if size === 'tall' && total > 0}<span class="sb-pct">
						{pcts[i]}&nbsp;%
					</span>{/if}
			</li>
		{/each}
	</ul>
</div>

<style>
	.sb {
		display: grid;
		gap: var(--s-3);
	}
	.sb-bar {
		display: flex;
		gap: 2px;
		height: 8px;
		border-radius: var(--r-2);
		overflow: hidden;
	}
	.sb-bar.empty {
		background: var(--slab-2);
	}
	.tall .sb-bar {
		height: 28px;
		overflow: visible;
		border-radius: 0;
	}
	.sb-part {
		flex: 1 1 0;
		min-width: 2px;
		display: flex;
		align-items: center;
	}
	.tall .sb-part {
		border-radius: var(--r-2);
	}
	.bone {
		background: var(--bone);
	}
	.coach {
		background: var(--coach);
	}
	.dust {
		background: var(--dust);
	}
	.sb-in {
		padding-left: var(--s-2);
		font: var(--t-label);
		font-variant-numeric: tabular-nums;
		color: var(--floor);
		white-space: nowrap;
	}
	.sb-legend {
		list-style: none;
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-1) var(--s-4);
		font: var(--t-small);
		color: var(--dust);
	}
	.sb-legend li {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
	}
	.sb-legend b {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
	}
	.sb-pct {
		font: var(--t-data);
		color: var(--dust);
	}
	.sb-key {
		width: 10px;
		height: 10px;
		border-radius: 50%;
	}
</style>
