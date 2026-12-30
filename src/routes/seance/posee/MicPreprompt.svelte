<script lang="ts">
	import { Button } from '$lib/ui';
	import { STR } from '$lib/ui/strings.fr';
	import { getHandsFree } from './live.svelte';

	const hf = getHandsFree();
	let asking = $state(false);

	async function accept() {
		if (asking) return;
		asking = true;
		try {
			await hf.activate();
		} finally {
			asking = false;
		}
	}
</script>

<div class="pre" data-testid="mic-preprompt">
	<div class="body">
		{#if hf.denialNote}
			<h1 class="title">{STR['L-01']}</h1>
			<p class="text" data-testid="mic-denied">{STR['L-04']}</p>
		{:else}
			<div class="label">Avant ta première série</div>
			<h1 class="title">{STR['L-01']}</h1>
			<p class="text">{STR['L-02']}</p>
			<div class="demo" aria-hidden="true">
				<span class="label">«&nbsp;un, deux, trois…&nbsp;»</span>
				<span class="n">3</span>
				<span class="label coach">STOP · 3</span>
			</div>
			<p class="small" data-testid="mic-privacy">
				Micro actif seulement en séance.
				{#if hf.localVoice}
					Tout reste sur ton téléphone, rien n’est enregistré.
				{:else}
					La voix passe par le navigateur : il faut du réseau, et le son peut partir vers un
					serveur.
				{/if}
			</p>
		{/if}
	</div>
	<div class="dock">
		{#if hf.denialNote}
			<Button size="xl" testid="mic-continue" onclick={() => hf.closeDenialNote()}>
				Continuer
			</Button>
		{:else}
			<Button size="xl" testid="mic-accept" onclick={() => void accept()}>
				{STR['L-03'].accept}
			</Button>
			<Button variant="text" testid="mic-later" onclick={() => hf.later()}>
				{STR['L-03'].later}
			</Button>
		{/if}
	</div>
</div>

<style>
	.pre {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.body {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		padding: var(--s-6) var(--pad) 0;
	}
	.label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
	}
	/* the words to say stay inside the circle */
	.demo .label {
		letter-spacing: normal;
	}
	.label.coach {
		color: var(--coach);
	}
	.title {
		font: var(--t-h1);
		text-transform: uppercase;
		margin-top: var(--s-3);
	}
	.text {
		font: var(--t-body);
		margin-top: var(--s-4);
	}
	.small {
		font: var(--t-small);
		color: var(--dust);
		margin-top: var(--s-5);
	}
	.demo {
		width: 220px;
		height: 220px;
		margin: var(--s-6) auto 0;
		border: 2px solid var(--line);
		border-radius: 50%;
		display: grid;
		place-content: center;
		text-align: center;
	}
	.n {
		font: var(--t-huge);
		animation: count 3s steps(1) infinite;
	}
	@keyframes count {
		0% {
			opacity: 0.35;
		}
		33% {
			opacity: 1;
		}
		100% {
			opacity: 1;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.n {
			animation: none;
		}
	}
</style>
