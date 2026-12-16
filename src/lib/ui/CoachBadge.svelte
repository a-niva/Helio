<!--
	CoachBadge — inline coach pill (vision v4 §5.4, choice 5C): shown only when the coach changed
	a value ("↑2 kg", "+1 rep", "↓"). Mono 600 12 px, --floor on --coach, 2 × 6 px, radius --r-1.
	The visual stays small; with `onclick` it is a button whose touch target is 44 px (56 px in a
	session screen, through --why-hit) thanks to an invisible pseudo-element.
	Props:
	- text: string        what changed, e.g. "↑2 kg", "+1 rep", "↓"
	- onclick?: () => void opens "Pourquoi ?"; without it the pill is a plain, non-interactive span
	- label?: string      accessible hint, default "Pourquoi ce changement ?"; the accessible name
	                      is "{text}, {label}" so it always contains the visible text
	- testid?: string     data-testid, default "coach-badge"
-->
<script lang="ts">
	let {
		text,
		onclick,
		label = 'Pourquoi ce changement ?',
		testid = 'coach-badge'
	}: { text: string; onclick?: () => void; label?: string; testid?: string } = $props();
</script>

{#if onclick}
	<button
		type="button"
		class="cbadge cbadge-hit"
		aria-label={`${text}, ${label}`}
		data-testid={testid}
		onclick={() => onclick?.()}
	>
		{text}
	</button>
{:else}
	<span class="cbadge" data-testid={testid}>{text}</span>
{/if}

<style>
	.cbadge {
		position: relative;
		display: inline-block;
		vertical-align: middle;
		padding: var(--pill-y) var(--pill-x);
		border-radius: var(--r-1);
		background: var(--coach);
		color: var(--floor);
		font: var(--t-tag);
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}
	/* 44 px by default; a session screen sets --why-hit to --hit-session (56 px) */
	.cbadge-hit::after {
		content: '';
		position: absolute;
		left: 50%;
		top: 50%;
		width: max(100%, var(--why-hit, var(--hit-min)));
		height: var(--why-hit, var(--hit-min));
		transform: translate(-50%, -50%);
	}
	.cbadge-hit:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
