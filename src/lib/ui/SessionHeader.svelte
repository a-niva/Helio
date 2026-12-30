<!--
	SessionHeader — 56 px top of every session screen (vision v4 §5.1, choice 3B).
	Pause (56 px) · SessionState (when `state` is given) · SessionProgress (exercises done / total,
	"Exo n/N") · compact mic indicator, shown when `voiceAlert` (the mic is cut or refused while the
	voice is wanted) or `voiceShown` is true.
	The elapsed time is not drawn; it is exposed as data-elapsed (whole seconds).
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import MicIndicator from './MicIndicator.svelte';
	import SessionProgress from './SessionProgress.svelte';
	import SessionState, { type SessionStateName } from './SessionState.svelte';

	let {
		elapsed,
		done,
		total,
		current,
		voice = 'off',
		voiceText,
		voiceAlert = false,
		voiceShown = false,
		state,
		open = false,
		posed = false,
		paused = false,
		onpause
	}: {
		/** Seconds since the session started (stops while paused). */
		elapsed: number;
		/** Exercises finished, total and 1-based current (exerciseProgress in $lib/session). */
		done: number;
		total: number;
		current?: number;
		/** Free session: open-ended progress (see SessionProgress). */
		open?: boolean;
		voice?: 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';
		voiceText?: string;
		/** Show the mic state (abnormal, see micAlert in $lib/session). */
		voiceAlert?: boolean;
		/** Show the mic state even when nothing is wrong. */
		voiceShown?: boolean;
		state?: SessionStateName;
		/** Posed posture: 60 % opacity, same positions. */
		posed?: boolean;
		paused?: boolean;
		onpause?: () => void;
	} = $props();

	const mic = $derived(voiceAlert || voiceShown);
</script>

<header
	class="shead"
	class:posed
	class:stated={!!state}
	data-testid="session-header"
	data-elapsed={Math.max(0, Math.floor(elapsed))}
>
	<button
		type="button"
		class="shead-pause press-c"
		aria-label={paused ? 'Reprendre' : 'Pause'}
		data-testid="pause"
		onclick={() => onpause?.()}
	>
		<Icon name={paused ? 'play' : 'pause'} />
	</button>
	{#if state}<SessionState {state} />{/if}
	{#if open && total === 0}
		<!-- free session, nothing picked yet: no progress to show -->
		<span class="shead-gap"></span>
	{:else}
		<SessionProgress {done} {total} {current} {open} />
	{/if}
	<span class="shead-mic" data-testid="voice-state" data-state={voice} hidden={!mic}>
		{#if mic}<MicIndicator state={voice} text={voiceText} size="xs" />{/if}
	</span>
</header>

<style>
	.shead {
		height: var(--hit-session);
		flex: none;
		display: flex;
		align-items: center;
		gap: var(--s-4);
		padding: 0 var(--pad);
	}
	/* The state word, « Exo 10/12 » and the mic only fit 360 px with tighter gaps. */
	.shead.stated,
	.shead.stated :global(.sprog) {
		gap: var(--s-2);
	}
	/* The mic state stays at full opacity so it keeps its contrast. */
	.shead.posed > :not(.shead-mic) {
		opacity: 0.6;
	}
	.shead-pause {
		width: var(--hit-session);
		height: var(--hit-session);
		flex: none;
		display: grid;
		place-items: center;
		background: var(--slab-2);
		border-radius: var(--r-1);
	}
	.shead-pause:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.shead-gap {
		flex: 1;
	}
	.shead-mic {
		flex: none;
	}
</style>
