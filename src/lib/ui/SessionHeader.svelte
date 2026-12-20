<!--
	SessionHeader — 56 px top of every session screen (vision v4 §5.1, choice 3B).
	Pause (56 px) · SessionProgress (exercises done / total, "Exo n/N") · mic state, shown only
	when `voiceAlert` is true (dark cockpit: the mic is cut or refused while the voice is wanted).
	The elapsed time is not drawn; it is exposed as data-elapsed (whole seconds).
-->
<script lang="ts">
	import Icon from './Icon.svelte';
	import MicIndicator from './MicIndicator.svelte';
	import SessionProgress from './SessionProgress.svelte';

	let {
		elapsed,
		done,
		total,
		current,
		voice = 'off',
		voiceText,
		voiceAlert = false,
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
		/** Show the mic state (abnormal only, see micAlert in $lib/session). */
		voiceAlert?: boolean;
		/** Posed posture: 60 % opacity, same positions. */
		posed?: boolean;
		paused?: boolean;
		onpause?: () => void;
	} = $props();
</script>

<header
	class="shead"
	class:posed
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
	<SessionProgress {done} {total} {current} {open} />
	<span class="shead-mic" data-testid="voice-state" data-state={voice} hidden={!voiceAlert}>
		{#if voiceAlert}<MicIndicator state={voice} text={voiceText} size="sm" />{/if}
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
	/* The mic state stays at full opacity so its label keeps a 4.5:1 contrast (--dust). */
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
	.shead-mic {
		flex: none;
	}
</style>
