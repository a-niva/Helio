<!--
	SessionProgress — exercise progress bar of the session header (vision v4 §5.1).
	A 6 px rail (--slab-2) filled in --bone by done / total (animated in --d-3), then the label
	"Exo {current}/{total}" in mono. Exposed as a progressbar (value = exercises finished).
	Props:
	- done: number      exercises finished (see exerciseProgress in $lib/session)
	- total: number     exercises in the session (0 hides the label, empty rail)
	- current?: number  1-based exercise shown in the label; defaults to min(done + 1, total)
	- label?: string    accessible name of the bar; default "Avancement de la séance"
-->
<script lang="ts">
	let {
		done,
		total,
		current,
		label = 'Avancement de la séance'
	}: { done: number; total: number; current?: number; label?: string } = $props();

	const safeTotal = $derived(Math.max(0, Math.floor(total)));
	const safeDone = $derived(Math.min(safeTotal, Math.max(0, Math.floor(done))));
	const fraction = $derived(safeTotal > 0 ? safeDone / safeTotal : 0);
	const shown = $derived(
		Math.min(safeTotal, Math.max(safeTotal > 0 ? 1 : 0, current ?? safeDone + 1))
	);
</script>

<div class="sprog" data-testid="session-progress" data-done={safeDone} data-total={safeTotal}>
	<div
		class="sprog-rail"
		role="progressbar"
		aria-label={label}
		aria-valuemin={0}
		aria-valuemax={safeTotal}
		aria-valuenow={safeDone}
		aria-valuetext={`${safeDone} exercice${safeDone > 1 ? 's' : ''} terminé${safeDone > 1 ? 's' : ''} sur ${safeTotal}`}
	>
		<span class="sprog-fill" style:transform={`scaleX(${fraction})`}></span>
	</div>
	{#if safeTotal > 0}
		<span class="sprog-label" data-testid="session-progress-label">
			Exo&nbsp;{shown}/{safeTotal}
		</span>
	{/if}
</div>

<style>
	.sprog {
		flex: 1;
		min-width: 0;
		display: flex;
		align-items: center;
		gap: var(--s-3);
	}
	.sprog-rail {
		flex: 1;
		min-width: var(--s-6);
		height: var(--bar);
		background: var(--slab-2);
		overflow: hidden;
	}
	.sprog-fill {
		display: block;
		height: 100%;
		background: var(--bone);
		transform-origin: left center;
		transition: transform var(--d-3) var(--e-out);
	}
	.sprog-label {
		flex: none;
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	@media (prefers-reduced-motion: reduce) {
		.sprog-fill {
			transition: none;
		}
	}
</style>
