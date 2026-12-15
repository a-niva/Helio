<script lang="ts">
	let {
		state,
		text,
		level = 0,
		size = 'lg'
	}: {
		state: 'off' | 'listening' | 'heard' | 'keyword' | 'unavailable';
		/** heard: last recognised words; keyword: 1 s label; unavailable: the reason. */
		text?: string;
		/** Microphone level 0..1 driving the pulse. */
		level?: number;
		size?: 'sm' | 'lg';
	} = $props();

	const title = $derived(
		{
			off: 'Micro coupé',
			listening: "À l'écoute",
			heard: "À l'écoute",
			keyword: "À l'écoute",
			unavailable: 'Voix indisponible'
		}[state]
	);
	const active = $derived(state === 'listening' || state === 'heard' || state === 'keyword');
	const cut = $derived((text ?? '').lastIndexOf(' ') + 1);
	const heardHead = $derived((text ?? '').slice(0, cut));
	const heardTail = $derived((text ?? '').slice(cut));
	const lvl = $derived(Math.min(1, Math.max(0, level)));
</script>

<div
	class="mic {size}"
	data-state={state}
	role="status"
	aria-label={`${title}${text ? ` : ${text}` : ''}`}
>
	<span class="ring" class:active class:off={state === 'off'} style:--lvl={lvl}>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M12 3v11M8 7v4a4 4 0 0 0 8 0V7a4 4 0 0 0-8 0M5 11a7 7 0 0 0 14 0M12 18v3" />
			{#if state === 'unavailable'}<path class="bar" d="M3 3l18 18" />{/if}
		</svg>
	</span>
	<span class="txt">
		<span class="title" class:coach={active}>{size === 'sm' ? 'MICRO' : title}</span>
		{#if size === 'lg'}
			{#if state === 'keyword' && text}
				<span class="kw">{text}</span>
			{:else if state === 'heard' && text}
				<span class="heard">{heardHead}<b>{heardTail}</b></span>
			{:else if state === 'unavailable' && text}
				<span class="heard unavail">{text}</span>
			{/if}
		{/if}
	</span>
</div>

<style>
	.mic {
		display: flex;
		align-items: center;
		gap: 16px;
	}
	.ring {
		flex: none;
		width: 64px;
		height: 64px;
		border-radius: 50%;
		border: 3px solid var(--mute);
		display: grid;
		place-items: center;
		color: var(--mute);
	}
	.ring.off {
		border-width: 1px;
	}
	.ring.active {
		border-color: var(--coach);
		color: var(--coach);
		box-shadow:
			0 0 0 calc(6px + 6px * var(--lvl, 0)) var(--coach-halo-2),
			0 0 0 calc(12px + 12px * var(--lvl, 0)) var(--coach-halo-3);
		transition: box-shadow 80ms linear;
	}
	svg {
		width: 26px;
		height: 26px;
		stroke: currentColor;
		stroke-width: 2.2;
		fill: none;
		stroke-linecap: square;
	}
	.bar {
		stroke: var(--pr);
	}
	.txt {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}
	.title {
		font: 500 11px/1.25 var(--f-mono);
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--dust);
	}
	.title.coach {
		color: var(--coach);
	}
	.heard {
		font: 500 15px var(--f-mono);
		color: var(--mute);
	}
	.heard b {
		font-weight: 500;
		color: var(--bone);
	}
	.heard.unavail {
		color: var(--dust);
	}
	.kw {
		font: 800 24px var(--f-display);
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.sm {
		display: inline-flex;
		gap: 6px;
	}
	.sm .ring {
		width: 12px;
		height: 12px;
		border-width: 2px;
		box-shadow: none;
	}
	.sm .ring.active {
		box-shadow: 0 0 0 3px var(--coach-halo-1);
	}
	.sm svg {
		display: none;
	}
	.sm .title {
		letter-spacing: 0.1em;
	}
</style>
