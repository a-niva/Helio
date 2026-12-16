<script lang="ts">
	import { formatClock } from './format';
	import Icon from './Icon.svelte';
	import MicIndicator from './MicIndicator.svelte';
	import SessionRail, { type RailStatus } from './SessionRail.svelte';

	let {
		elapsed,
		groups,
		voice = 'off',
		voiceText,
		posed = false,
		paused = false,
		onpause
	}: {
		/** Seconds since the session started (stops while paused). */
		elapsed: number;
		groups: RailStatus[][];
		voice?: 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';
		voiceText?: string;
		/** Posed posture: 60 % opacity, same positions. */
		posed?: boolean;
		paused?: boolean;
		onpause?: () => void;
	} = $props();
</script>

<header class="shead" class:posed data-testid="session-header">
	<button
		type="button"
		class="pause press-c"
		aria-label={paused ? 'Reprendre' : 'Pause'}
		data-testid="pause"
		onclick={() => onpause?.()}
	>
		<Icon name={paused ? 'play' : 'pause'} />
	</button>
	<span class="clock" data-testid="session-clock">{formatClock(elapsed)}</span>
	<SessionRail {groups} />
	<span data-testid="voice-state" data-state={voice}>
		<MicIndicator state={voice} text={voiceText} size="sm" />
	</span>
</header>

<style>
	.shead {
		height: 56px;
		flex: none;
		display: flex;
		align-items: center;
		gap: var(--s-3);
		padding: 0 var(--pad);
	}
	/* The mic state stays at full opacity so its label keeps a 4.5:1 contrast (--dust). */
	.shead.posed > :not([data-testid='voice-state']) {
		opacity: 0.6;
	}
	.pause {
		width: var(--hit-session);
		height: var(--hit-session);
		flex: none;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-2);
	}
	.pause:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.clock {
		font: var(--t-data);
		font-variant-numeric: tabular-nums;
	}
</style>
