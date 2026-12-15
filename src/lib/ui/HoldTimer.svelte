<script lang="ts">
	import { formatDuration } from './format';

	let { elapsed, target, previous }: { elapsed: number; target: number; previous?: string } =
		$props();

	const pct = $derived(target > 0 ? Math.min(100, (elapsed / target) * 100) : 0);
	const reached = $derived(elapsed >= target);
</script>

<div class="hold">
	<div class="time" class:reached>{formatDuration(elapsed)}</div>
	<div
		class="bar"
		role="progressbar"
		aria-label="Progression vers la cible"
		aria-valuemin={0}
		aria-valuemax={target}
		aria-valuenow={Math.min(target, Math.floor(elapsed))}
	>
		<div class="fill" class:reached style:width="{pct}%"></div>
		<div class="goal"></div>
	</div>
	<div class="scale"><span>0 s</span><span>cible {target} s</span></div>
	{#if previous}
		<div class="prev"><span>dernière fois</span> {previous}</div>
	{/if}
</div>

<style>
	.hold {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
	}
	.time {
		font: 800 200px/0.9 var(--f-display);
		font-variant-numeric: tabular-nums;
	}
	.time.reached {
		color: var(--ok);
	}
	.bar {
		width: 100%;
		height: 14px;
		background: var(--slab-2);
		margin-top: 22px;
		position: relative;
	}
	.fill {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		background: var(--plate);
	}
	.fill.reached {
		background: var(--ok);
	}
	.goal {
		position: absolute;
		left: 100%;
		top: -8px;
		bottom: -8px;
		width: 3px;
		margin-left: -3px;
		background: var(--ok);
	}
	.scale {
		display: flex;
		justify-content: space-between;
		width: 100%;
		margin-top: 8px;
		font: 500 12px var(--f-mono);
		color: var(--dust);
	}
	.prev {
		margin-top: 22px;
		font: 500 13px var(--f-mono);
	}
	.prev span {
		color: var(--dust);
	}
</style>
