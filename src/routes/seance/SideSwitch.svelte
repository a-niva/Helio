<script lang="ts">
	import { formatNumber } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';

	const ctrl = getSessionController();
	const left = $derived(ctrl.leftDone ?? null);
</script>

<button
	type="button"
	class="switch"
	data-testid="side-switch"
	aria-label={STR['L-20'].switch}
	onclick={() => ctrl.skipSideSwitch()}
>
	<span class="ctx coach">{STR['L-20'].switch}</span>
	<span class="count" data-testid="side-count">{ctrl.sideSwitchRemainingS}</span>
	<span class="data dust">
		Gauche : {formatNumber(left?.reps ?? left?.holdS ?? ctrl.draft.reps ?? ctrl.draft.holdS ?? 0)}
	</span>
</button>

<style>
	.switch {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--s-2);
		width: 100%;
		min-height: 280px;
		margin-top: var(--s-4);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
	}
	.switch:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.ctx {
		font: var(--t-ctx);
		text-transform: uppercase;
	}
	.count {
		font: var(--t-huge);
		font-variant-numeric: tabular-nums;
	}
</style>
