<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Equipment, Exercise, Load } from '$lib/domain';
	import { loadingAdvice } from '$lib/session';
	import { formatNumber } from '$lib/ui/format';
	import { STR, fmt } from '$lib/ui/strings.fr';

	let {
		equipment,
		exercise,
		from,
		to,
		large = false,
		compact = false,
		children
	}: {
		equipment: Equipment;
		exercise: Exercise | undefined;
		from: Load | null;
		to: Load;
		/** The « Régler » sheet: bigger diagram and body text (S08). */
		large?: boolean;
		/** S23: the diagram at 72 px so the rest grid fits a 360 × 780 screen. */
		compact?: boolean;
		/** Appended to the caption line (S23 drops « Prends : … » there when the title row is full). */
		children?: Snippet;
	} = $props();

	const advice = $derived(loadingAdvice(equipment, exercise, from, to));
	const d = $derived(advice.dumbbell);
	const adding = $derived(d ? d.to > d.from : true);
	const plates = $derived(Math.min(2, d?.perSide.reduce((n, p) => n + p.n, 0) ?? 0));
	const delta = $derived(d ? formatNumber(Math.abs(d.to - d.from) / 2) : '');
	const text = $derived.by(() => {
		if (d)
			return fmt(adding ? STR['L-15'].change : STR['L-15'].remove, {
				from: formatNumber(d.from),
				to: formatNumber(d.to),
				delta
			});
		if (advice.same) return advice.detail;
		return advice.detail ? `${advice.headline} · ${advice.detail}` : advice.headline;
	});
</script>

<div class="loading" data-testid="loading-panel">
	{#if d}
		<svg
			viewBox="0 0 358 84"
			width="100%"
			height={large ? 132 : compact ? 72 : 84}
			role="img"
			aria-label={`Haltère : ${text}`}
		>
			<rect x="30" y="36" width="298" height="12" class="bar" />
			<rect x="92" y="4" width="22" height="76" rx="3" class="disc" />
			<rect x="116" y="12" width="14" height="60" rx="2" class="disc" />
			<rect x="244" y="4" width="22" height="76" rx="3" class="disc" />
			<rect x="228" y="12" width="14" height="60" rx="2" class="disc" />
			{#each [...Array(plates).keys()] as i (i)}
				<rect
					x={132 + i * 14}
					y="20"
					width="12"
					height="44"
					rx="2"
					class={adding ? 'add' : 'drop'}
				/>
				<rect
					x={214 - i * 14}
					y="20"
					width="12"
					height="44"
					rx="2"
					class={adding ? 'add' : 'drop'}
				/>
				{#if !adding}
					<path d={`M${132 + i * 14} 64L${144 + i * 14} 20`} class="strike" />
					<path d={`M${214 - i * 14} 64L${226 - i * 14} 20`} class="strike" />
				{/if}
			{/each}
			<text x="138" y="14" class="cap" class:add-cap={adding}>
				{adding ? '+' : '−'}{delta}&nbsp;kg
			</text>
		</svg>
	{/if}
	<p class="lp-line" class:lp-large={large} class:lp-same={advice.same}>
		{text}{@render children?.()}
	</p>
</div>

<style>
	/* A sentence: Archivo, never mono (vision v4 §4) */
	.lp-line {
		margin-top: var(--s-2);
		font: var(--t-small);
		color: var(--bone);
	}
	.lp-line.lp-large {
		margin-top: var(--s-4);
		font: var(--t-body);
	}
	.lp-line.lp-same {
		color: var(--dust);
	}
	.bar {
		fill: var(--dust);
	}
	.disc {
		fill: var(--bone);
	}
	.add {
		fill: var(--coach);
	}
	.drop {
		fill: none;
		stroke: var(--pr);
		stroke-width: 2;
	}
	.strike {
		stroke: var(--pr);
		stroke-width: 2;
	}
	.cap {
		font: var(--t-label);
		fill: var(--pr-text);
	}
	.cap.add-cap {
		fill: var(--coach);
	}
	svg {
		display: block;
	}
</style>
