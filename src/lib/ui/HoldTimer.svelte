<script lang="ts">
	import { formatDuration } from './format';
	import GhostDigits from './GhostDigits.svelte';
	import { usePosed } from './posture';

	let { elapsed, target, previous }: { elapsed: number; target: number; previous?: string } =
		$props();

	const posed = usePosed();
	const pct = $derived(target > 0 ? Math.min(100, (elapsed / target) * 100) : 0);
	const reached = $derived(elapsed >= target);
</script>

<div class="hold" data-testid="hold-timer">
	<div class="time m-to-ok" class:reached class:posed={posed()}>
		<GhostDigits text={formatDuration(elapsed)} />
	</div>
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
	{#if reached}<div class="done">Cible atteinte</div>{/if}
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
		font: var(--t-huge);
		font-variant-numeric: tabular-nums;
	}
	/* k = 50 cqi, see VoiceCounter.svelte; the container is HoldScreen's .surface */
	.time.posed {
		font-size: min(200px, 50cqi);
		line-height: 0.85;
	}
	.time.reached {
		color: var(--ok);
	}
	.bar {
		width: 100%;
		height: var(--bar-2);
		background: var(--timer-track);
		margin-top: var(--s-5);
		position: relative;
	}
	.fill {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		background: var(--timer);
	}
	.fill.reached {
		background: var(--ok);
	}
	.goal {
		position: absolute;
		left: 100%;
		top: calc(-1 * var(--s-2));
		bottom: calc(-1 * var(--s-2));
		width: var(--b-3);
		margin-left: calc(-1 * var(--b-3));
		background: var(--bone);
	}
	.scale {
		display: flex;
		justify-content: space-between;
		width: 100%;
		margin-top: var(--s-2);
		font: var(--t-data);
		color: var(--dust);
	}
	.done {
		margin-top: var(--s-4);
		font: var(--t-ctx);
		text-transform: uppercase;
		color: var(--ok);
	}
	.prev {
		margin-top: var(--s-4);
		font: var(--t-data);
	}
	.prev span {
		color: var(--dust);
	}
</style>
