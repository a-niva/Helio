<!--
	RepColumn — vertical column beside a giant count (vision v4 §5.2, choice 8C).
	A --rep-col (44 px) rail in --slab-2, filled from the bottom in --bone in proportion to
	value / max; two --b-3 (3 px) marks overflow the rail by --rep-col-over (10 px) on each side at
	the heights of min and max, labelled with their value on the right. Above max the fill turns
	--ok. `planned` (the « prévu » state) shows the planned level at 40 % opacity.
	The fill moves with transform: scaleY() from the bottom (no layout, no jank); none under
	reduced motion. The column stretches to its parent's height (flex/grid item), 160 px at least.
	Props:
	- value: number      count shown (or the planned value when `planned`)
	- min: number        bottom of the target range
	- max: number        top of the target range, also the full height of the column
	- planned?: boolean  « prévu »: nothing counted yet
	- label?: string     accessible name of the meter
-->
<script lang="ts">
	let {
		value,
		min,
		max,
		planned = false,
		label = 'Répétitions vers la cible'
	}: { value: number; min: number; max: number; planned?: boolean; label?: string } = $props();

	const fill = $derived(max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);
	const over = $derived(!planned && max > 0 && value > max);
	const marks = $derived(
		max <= 0
			? []
			: (min === max ? [max] : [min, max])
					.filter((v) => v >= 0)
					.map((v) => ({ v, pct: Math.min(100, (v / max) * 100) }))
	);
</script>

<div
	class="rcol"
	class:rcol-over={over}
	class:rcol-planned={planned}
	role="meter"
	aria-label={label}
	aria-valuemin={0}
	aria-valuemax={max}
	aria-valuenow={Math.min(max, Math.max(0, value))}
	aria-valuetext={`${value} reps${planned ? ' prévues' : ''}, cible ${min} à ${max}`}
	data-testid="rep-column"
	data-over={over}
	data-fill={Math.round(fill * 1000) / 1000}
>
	<div class="rcol-rail">
		<div class="rcol-fill" style:transform={`scaleY(${fill})`}></div>
		{#each marks as m (m.v)}<span class="rcol-mark" style:bottom={`${m.pct}%`}></span>{/each}
	</div>
	<div class="rcol-labels" aria-hidden="true">
		{#each marks as m (m.v)}<span class="rcol-lab" style:bottom={`${m.pct}%`}>{m.v}</span>{/each}
	</div>
</div>

<style>
	.rcol {
		flex: none;
		align-self: stretch;
		display: flex;
		gap: calc(var(--rep-col-over) + var(--s-1));
		min-height: 160px;
		padding-left: var(--rep-col-over);
	}
	.rcol-rail {
		position: relative;
		width: var(--rep-col);
		background: var(--slab-2);
	}
	.rcol-fill {
		position: absolute;
		inset: 0;
		background: var(--bone);
		transform-origin: bottom;
		transition:
			transform var(--d-2) var(--e-out),
			background-color var(--d-3);
	}
	.rcol-over .rcol-fill {
		background: var(--ok);
	}
	.rcol-planned .rcol-fill {
		opacity: 0.4;
	}
	/* A bone line framed by two floor bands: it stays readable across the bone fill too. */
	.rcol-mark {
		position: absolute;
		left: calc(-1 * var(--rep-col-over));
		right: calc(-1 * var(--rep-col-over));
		height: calc(var(--b-3) + 2 * var(--b-2));
		border-block: var(--b-2) solid var(--floor);
		background: var(--bone);
		background-clip: padding-box;
		transform: translateY(50%);
	}
	.rcol-labels {
		position: relative;
		min-width: 2ch;
		font: var(--t-label);
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	.rcol-lab {
		position: absolute;
		left: 0;
		transform: translateY(50%);
		line-height: 1;
	}
	@media (prefers-reduced-motion: reduce) {
		.rcol-fill {
			transition: none;
		}
	}
</style>
