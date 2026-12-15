<script lang="ts">
	let {
		value,
		low,
		high,
		posed = false,
		label = 'Répétitions dans la fourchette'
	}: {
		value: number;
		low: number;
		high: number;
		posed?: boolean;
		label?: string;
	} = $props();

	/** The scale runs from 0 to high + 3. */
	const max = $derived(high + 3);
	const pct = (n: number) => `${Math.min(100, Math.max(0, (n / max) * 100))}%`;
	const over = $derived(value > high);
</script>

<div class="gauge" class:posed data-testid="range-gauge" data-over={over}>
	<div
		class="bar"
		role="meter"
		aria-label={label}
		aria-valuemin={0}
		aria-valuemax={max}
		aria-valuenow={Math.min(max, value)}
		aria-valuetext={`${value} reps, fourchette ${low} à ${high}`}
	>
		<div class="fill m-to-ok" class:over style:width={pct(value)}></div>
		<span class="notch" style:left={pct(low)}></span>
		<span class="notch" style:left={pct(high)}></span>
	</div>
	<div class="labels" aria-hidden="true">
		<span style:left={pct(low)}>{low}</span><span style:left={pct(high)}>{high}</span>
	</div>
</div>

<style>
	.gauge {
		width: 100%;
		max-width: 300px;
		margin: var(--s-4) auto 0;
	}
	.bar {
		position: relative;
		height: 8px;
		background: var(--timer-track);
	}
	.posed .bar {
		height: 12px;
	}
	.fill {
		position: absolute;
		inset: 0 auto 0 0;
		background: var(--bone);
		transition: width var(--d-2) var(--e-out);
	}
	.fill.over {
		background: var(--ok);
	}
	.notch {
		position: absolute;
		top: calc(-1 * var(--s-2));
		bottom: calc(-1 * var(--s-2));
		width: 3px;
		margin-left: -2px;
		background: var(--bone);
	}
	.labels {
		position: relative;
		height: 1.4em;
		margin-top: var(--s-3);
		font: var(--t-data);
		color: var(--dust);
	}
	.labels span {
		position: absolute;
		transform: translateX(-50%);
	}
	@media (prefers-reduced-motion: reduce) {
		.fill {
			transition: none;
		}
	}
</style>
