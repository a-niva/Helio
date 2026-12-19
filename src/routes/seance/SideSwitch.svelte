<script lang="ts">
	/**
	 * Full-screen countdown between the two sides of a unilateral set (lot V1 item 7): the seconds
	 * in giant digits on their ghost « 8 », « GAUCHE → DROITE » in bone above. A tap skips it.
	 */
	import { GhostDigits, Icon } from '$lib/ui';
	import { formatNumber } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';

	const ctrl = getSessionController();
	const left = $derived(ctrl.leftDone ?? null);
</script>

<button
	type="button"
	class="ssw"
	data-testid="side-switch"
	aria-label={STR['L-20'].switch}
	onclick={() => ctrl.skipSideSwitch()}
>
	<span class="ssw-dir"><Icon name="swap" size={32} />Gauche → droite</span>
	<span class="ssw-count" data-testid="side-count">
		<GhostDigits text={String(ctrl.sideSwitchRemainingS)} />
	</span>
	<span class="ssw-sub">
		{STR['L-20'].switch} · Gauche&nbsp;: {formatNumber(
			left?.reps ?? left?.holdS ?? ctrl.draft.reps ?? ctrl.draft.holdS ?? 0
		)}
	</span>
</button>

<style>
	.ssw {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--s-3);
		width: 100%;
		min-height: 280px;
		container-type: inline-size;
	}
	.ssw:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
	.ssw-dir {
		font: var(--t-ctx);
		text-transform: uppercase;
		color: var(--bone);
		display: inline-flex;
		align-items: center;
		gap: var(--s-3);
	}
	.ssw-count {
		font: var(--t-giant);
		font-size: min(240px, 50cqi);
		font-variant-numeric: tabular-nums;
	}
	.ssw-sub {
		font: var(--t-small);
		color: var(--dust);
	}
</style>
