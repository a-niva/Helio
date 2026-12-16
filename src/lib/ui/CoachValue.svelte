<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		modified = false,
		whyLabel = 'Pourquoi ?',
		onwhy,
		children
	}: {
		/** True once the user changed the value: back to --bone, glyph gone. */
		modified?: boolean;
		whyLabel?: string;
		onwhy?: () => void;
		children: Snippet;
	} = $props();
</script>

<span class="cv" class:modified data-testid="coach-value" data-source={modified ? 'user' : 'coach'}>
	<span class="v">{@render children()}</span>
	{#if !modified}
		<button
			type="button"
			class="why press-c"
			aria-label={whyLabel}
			data-testid="coach-why"
			onclick={() => onwhy?.()}
		>
			<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
				<path d="M12 2l10 10-10 10L2 12z" />
			</svg>
		</button>
	{/if}
</span>

<style>
	.cv {
		display: inline-flex;
		align-items: center;
		gap: var(--s-1);
		color: var(--coach);
	}
	.cv.modified {
		color: var(--bone);
	}
	.why {
		/* 44 px by default; a session screen sets --why-hit to --hit-session (56 px) */
		--hit: var(--why-hit, var(--hit-min));
		--over: calc((var(--hit) - var(--s-5) + var(--s-1)) / -2);
		width: var(--hit);
		height: var(--hit);
		display: grid;
		place-items: center;
		/* The target overlaps its surroundings instead of pushing the layout */
		margin: var(--over) var(--over) var(--over) calc(var(--over) + var(--s-1));
		color: var(--coach);
	}
	.why svg {
		fill: currentColor;
	}
	.why:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: -3px;
	}
</style>
