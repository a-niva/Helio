<script lang="ts">
	import CoachBadge from './CoachBadge.svelte';
	import CoachValue from './CoachValue.svelte';

	let {
		name,
		scheme,
		value,
		muscle,
		muscleIndex,
		onclick,
		coach = false,
		onwhy,
		badge,
		testid = 'exercise-row'
	}: {
		name: string;
		/** e.g. "4 séries · 8–12" */
		scheme: string;
		/** Includes its unit, e.g. "24 kg". */
		value: string;
		/** Muscle name, always shown next to the dot (P16). */
		muscle: string;
		/** 1..8, index into --m-1…8. */
		muscleIndex: number;
		onclick?: () => void;
		/** Value proposed by Helio: --coach with the ◆ that opens « Pourquoi ? » (P18). */
		coach?: boolean;
		onwhy?: () => void;
		/** R7: what the coach changed ("↓", "+1 rep"), as a pill after a --bone value. */
		badge?: string;
		testid?: string;
	} = $props();
</script>

{#snippet content()}
	<span class="grow">
		<span class="name">{name}</span>
		<span class="scheme">{scheme}</span>
		<span class="muscle">
			<i class="dot" style:background={`var(--m-${muscleIndex})`} aria-hidden="true"></i>{muscle}
		</span>
	</span>
	<span class="val" class:coach>
		{#if coach}<CoachValue {onwhy}>{value}</CoachValue>{:else}{value}{/if}
	</span>
	{#if badge}<CoachBadge text={badge} onclick={onwhy} />{/if}
{/snippet}

{#if onclick}
	<button type="button" class="row" data-testid={testid} {onclick}>{@render content()}</button>
{:else}
	<div class="row" data-testid={testid}>{@render content()}</div>
{/if}

<style>
	.row {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		width: 100%;
		min-height: var(--hit-session);
		padding: var(--s-2) 0;
		border-bottom: 1px solid var(--line);
		text-align: left;
	}
	.grow {
		flex: 1;
		min-width: 0;
		display: grid;
		gap: var(--s-1);
	}
	.name {
		font: var(--t-body);
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.scheme {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
		color: var(--dust);
	}
	.muscle {
		font: var(--t-small);
		color: var(--dust);
	}
	.dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		margin-right: var(--s-1);
		vertical-align: 1px;
	}
	.val {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		padding-right: 2px;
	}
	.row:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
</style>
