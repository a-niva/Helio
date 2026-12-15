<script lang="ts">
	import type { Equipment, Exercise, Load } from '$lib/domain';
	import { loadingAdvice } from '$lib/session';

	let {
		equipment,
		exercise,
		from,
		to
	}: { equipment: Equipment; exercise: Exercise | undefined; from: Load | null; to: Load } =
		$props();

	const advice = $derived(loadingAdvice(equipment, exercise, from, to));
	const plates = $derived(advice.dumbbell?.perSide.reduce((n, p) => n + p.n, 0) ?? 0);
	const adding = $derived(advice.dumbbell ? advice.dumbbell.to > advice.dumbbell.from : true);
</script>

<div class="loading" data-testid="loading-panel">
	<div class="mono line">
		<span class:plate={!advice.same} class:dust={advice.same}>{advice.headline}</span>
		{#if advice.detail}<span class="dust">· {advice.detail}</span>{/if}
	</div>
	{#if advice.dumbbell}
		<svg
			viewBox="0 0 350 90"
			width="100%"
			height="90"
			role="img"
			aria-label={`Haltère : ${advice.headline}, ${advice.detail}`}
		>
			<rect x="40" y="39" width="270" height="12" class="bar" />
			<rect x="96" y="6" width="22" height="78" rx="3" class="disc" />
			<rect x="120" y="14" width="14" height="62" rx="2" class="disc" />
			<rect x="232" y="6" width="22" height="78" rx="3" class="disc" />
			<rect x="216" y="14" width="14" height="62" rx="2" class="disc" />
			{#each [...Array(Math.min(plates, 2)).keys()] as i (i)}
				<rect
					x={136 + i * 12}
					y="22"
					width="10"
					height="46"
					rx="2"
					class="ghost"
					class:remove={!adding}
				/>
				<rect
					x={204 - i * 12}
					y="22"
					width="10"
					height="46"
					rx="2"
					class="ghost"
					class:remove={!adding}
				/>
			{/each}
			<text x="175" y="30" text-anchor="middle" class="cap">poignée</text>
		</svg>
	{/if}
</div>

<style>
	.line {
		font-size: 12px;
	}
	.bar {
		fill: var(--mute);
	}
	.disc {
		fill: var(--bone);
	}
	.ghost {
		fill: none;
		stroke: var(--plate);
		stroke-width: 2;
		stroke-dasharray: 4 3;
	}
	.ghost.remove {
		stroke: var(--coach);
	}
	.cap {
		font: 500 11px var(--f-mono);
		fill: var(--dust);
	}
	svg {
		display: block;
		margin-top: 8px;
	}
</style>
