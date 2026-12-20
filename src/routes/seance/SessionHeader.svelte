<script lang="ts">
	import { SessionHeader as Header } from '$lib/ui';
	import { exerciseProgress, getSessionController, micAlert } from '$lib/session';
	import { getHandsFree } from './posee/live.svelte';

	let { posed = false }: { posed?: boolean } = $props();

	const ctrl = getSessionController();
	const hf = getHandsFree();

	const progress = $derived(exerciseProgress(ctrl.session));
	const indicator = $derived(hf.indicator === 'heard' ? 'listening' : hf.indicator);
	const alert = $derived(
		micAlert({ voiceEnabled: ctrl.settings.voice.enabled, mic: hf.mic, indicator })
	);
</script>

<Header
	elapsed={ctrl.elapsedMs / 1000}
	done={progress.done}
	total={progress.total}
	current={progress.current}
	open={progress.open}
	{posed}
	voice={indicator}
	voiceAlert={alert}
	paused={ctrl.paused}
	onpause={() => (ctrl.paused ? ctrl.resume() : ctrl.pause())}
/>
