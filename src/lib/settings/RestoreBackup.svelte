<!--
  « J'ai déjà une sauvegarde » on the first onboarding step: a new phone must not answer five
  questions before getting its history back. Only offered while there is no profile.
-->
<script lang="ts">
	import { TextAction } from '$lib/ui';
	import { applyImport, prepareImport } from './data';

	let { onrestored }: { onrestored: () => void } = $props();

	let input = $state<HTMLInputElement>();
	let problem = $state('');
	let busy = $state(false);

	async function onFile() {
		const file = input?.files?.[0];
		if (!file || busy) return;
		busy = true;
		problem = '';
		try {
			const r = await prepareImport(file);
			if (!r.ok) problem = r.reason;
			else {
				await applyImport(r.events);
				onrestored();
			}
		} catch {
			problem = 'La restauration n’a pas abouti. Choisis de nouveau le fichier.';
		} finally {
			busy = false;
			if (input) input.value = '';
		}
	}
</script>

<TextAction
	label="J’ai déjà une sauvegarde"
	testid="onboarding-restore"
	onclick={() => input?.click()}
/>
<input
	bind:this={input}
	type="file"
	accept="application/json,.json"
	hidden
	data-testid="onboarding-restore-file"
	onchange={onFile}
/>
{#if problem}
	<p class="t-small" role="alert" data-testid="onboarding-restore-problem">{problem}</p>
{/if}
