<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { Button, VoiceCounter } from '$lib/ui';
	import { createSpeaker } from '$lib/device';
	import type { VoiceEngine, VoiceIntent, VoicePhase } from '$lib/domain/voice';
	import {
		FakeEngine,
		VoskEngine,
		WebSpeechEngine,
		createModelManager,
		createVoiceController,
		exposeFakeVoice,
		selectEngine,
		type ModelState,
		type VoiceController
	} from '$lib/voice';

	type Choice = 'auto' | 'vosk' | 'webspeech' | 'fake';

	const models = createModelManager();
	const speaker = createSpeaker();
	const fake = new FakeEngine();

	let choice = $state<Choice>('auto');
	let model = $state<ModelState>({ status: 'absent' });
	let ctl = $state.raw<VoiceController | null>(null);
	let message = $state('');
	let intents = $state<{ line: string; at: number }[]>([]);
	let listenAt = $state(0);
	let validates = $state(0);
	let starting = $state(false);

	const phases: { id: VoicePhase; label: string }[] = [
		{ id: 'set', label: 'Série' },
		{ id: 'rest', label: 'Repos' },
		{ id: 'hold_ready', label: 'Isométrique' },
		{ id: 'idle', label: 'Neutre' }
	];

	const statusLabel: Record<string, string> = {
		off: 'Arrêté',
		listening: 'À l’écoute',
		heard: 'Entendu',
		keyword: 'Mot-clé pris',
		unavailable: 'Voix indisponible'
	};

	const median = $derived.by(() => {
		const l = ctl ? [...ctl.latencies].sort((a, b) => a - b) : [];
		return l.length ? l[Math.floor(l.length / 2)] : null;
	});

	onMount(() => {
		const off = models.subscribe((s) => (model = s));
		void models.refresh();
		exposeFakeVoice(fake);
		return off;
	});
	onDestroy(() => ctl?.destroy());

	function describe(i: VoiceIntent) {
		switch (i.type) {
			case 'count':
				return `count ${i.n}${i.filled.length ? ` (+${i.filled.join(',')})` : ''}`;
			case 'announce_total':
			case 'correct':
				return `${i.type} ${i.n}`;
			default:
				return i.type;
		}
	}

	async function buildEngine(): Promise<VoiceEngine | null> {
		if (choice === 'fake') return fake;
		if (choice === 'vosk') return new VoskEngine({ models });
		if (choice === 'webspeech') return new WebSpeechEngine();
		return selectEngine('vosk', { models });
	}

	async function start() {
		if (ctl || starting) return;
		starting = true;
		message = '';
		try {
			const engine = await buildEngine();
			if (!engine) {
				message = 'Aucun moteur disponible : télécharge le modèle ou utilise Chrome.';
				return;
			}
			if (!(await engine.isReady())) {
				message =
					engine.id === 'vosk'
						? 'Le modèle n’est pas encore téléchargé.'
						: 'Ce moteur n’est pas disponible ici.';
				return;
			}
			intents = [];
			validates = 0;
			const c = createVoiceController({
				engine,
				speaker,
				onIntent: (i, info) => {
					if (i.type === 'validate') validates++;
					intents = [
						...intents.slice(-29),
						{ line: `${describe(i)} · ${info.latencyMs ?? '?'} ms`, at: Date.now() }
					];
				}
			});
			ctl = c;
			await c.start();
			listenAt = Date.now();
		} finally {
			starting = false;
		}
	}

	function stop() {
		ctl?.destroy();
		ctl = null;
	}

	const pct = $derived(model.status === 'downloading' ? Math.round(model.progress * 100) : 0);
	const active = $derived(ctl !== null);
	const mb = 42;
</script>

<main data-testid="voix-page">
	<h1>Test de la voix</h1>

	<section>
		<label>
			Moteur
			<select bind:value={choice} disabled={active} data-testid="engine-select">
				<option value="auto">Automatique</option>
				<option value="vosk">Vosk (hors ligne)</option>
				<option value="webspeech">Web Speech (repli)</option>
				<option value="fake">Simulé (tests)</option>
			</select>
		</label>

		<div class="model" data-testid="model-state" data-status={model.status}>
			{#if model.status === 'ready'}
				Modèle prêt (cache du navigateur).
			{:else if model.status === 'downloading'}
				Téléchargement… {pct} %
				<progress max="100" value={pct}></progress>
			{:else if model.status === 'error'}
				Échec : {model.message}. Tu peux réessayer, le téléchargement reprend.
			{:else}
				Modèle absent (environ {mb} Mo, une seule fois).
			{/if}
		</div>
		{#if model.status !== 'ready' && model.status !== 'downloading'}
			<Button variant="ghost" onclick={() => models.download()}>Télécharger le modèle</Button>
		{/if}
	</section>

	<section>
		{#if active}
			<Button variant="ghost" onclick={stop}>Arrêter</Button>
		{:else}
			<Button onclick={start} disabled={starting}>Démarrer</Button>
		{/if}
		{#if message}<p class="warn" role="alert">{message}</p>{/if}
	</section>

	<section class="live" data-testid="live">
		<VoiceCounter value={ctl?.count ?? 0} state={ctl?.phase === 'set' ? 'counting' : 'ghost'} />
		<p class="status" data-testid="status" data-status={ctl?.status ?? 'off'}>
			{statusLabel[ctl?.status ?? 'off']}
			{#if ctl}· {ctl.engineId}{/if}
			{#if ctl?.paused}· en pause{/if}
		</p>
		<p class="phase">Phase : <b data-testid="phase">{ctl?.phase ?? 'idle'}</b></p>
		<div class="meter"><i style:width="{Math.round((ctl?.level ?? 0) * 100)}%"></i></div>
		<p class="heard" data-testid="heard">« {ctl?.lastHeard ?? ''} »</p>
		<p class="mono">
			validations : <span data-testid="validates">{validates}</span> · relances :
			<span data-testid="restarts">{ctl?.restarts ?? 0}</span> · latence médiane :
			<span data-testid="latency">{median ?? '—'}</span> ms
		</p>
	</section>

	<section class="phases">
		{#each phases as p (p.id)}
			<Button
				variant={ctl?.phase === p.id ? 'primary' : 'ghost'}
				disabled={!active}
				onclick={() => ctl?.setPhase(p.id)}
			>
				{p.label}
			</Button>
		{/each}
	</section>

	<section>
		<h2>Intentions</h2>
		<ol class="mono" data-testid="intents" data-listen-at={listenAt}>
			{#each intents as it, i (i)}<li data-at={it.at}>{it.line}</li>{/each}
		</ol>
		<h2>Journal vocal</h2>
		<ol class="mono log" data-testid="voice-log">
			{#each [...(ctl?.logEntries ?? [])]
				.reverse()
				.slice(0, 60) as e (e.at + e.text + e.effect + e.final)}
				<li>
					{e.final ? 'F' : 'p'}
					{e.phase} « {e.text} » {e.effect}
					{#if e.latencyMs !== null}({e.latencyMs} ms){/if}
				</li>
			{/each}
		</ol>
	</section>
</main>

<style>
	main {
		display: flex;
		flex-direction: column;
		gap: 16px;
		padding: var(--pad);
		color: var(--bone);
		font-family: var(--f-body);
	}
	h1 {
		font: 800 var(--fs-title-s) var(--f-display);
		text-transform: uppercase;
		margin: 0;
	}
	h2 {
		font: 700 var(--fs-body-l) var(--f-display);
		text-transform: uppercase;
		margin: 8px 0 0;
		color: var(--dust);
	}
	section {
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	select:disabled {
		border-color: var(--line);
	}
	select {
		display: block;
		width: 100%;
		margin-top: 6px;
		padding: 12px;
		background: var(--slab);
		color: var(--bone);
		border: 1px solid var(--outline);
		border-radius: var(--r);
		font: var(--fs-body-l) var(--f-body);
	}
	progress {
		width: 100%;
		accent-color: var(--plate);
	}
	.warn {
		color: var(--pr);
		margin: 0;
	}
	.live {
		align-items: center;
		background: var(--slab);
		border-radius: var(--r);
		padding: 12px;
	}
	.status,
	.phase,
	.heard,
	.mono {
		margin: 0;
		font-family: var(--f-mono);
		font-size: var(--fs-mono-l);
		color: var(--dust);
	}
	.heard {
		color: var(--bone);
		min-height: 1.4em;
	}
	.meter {
		width: 100%;
		height: 6px;
		background: var(--slab-2);
		border-radius: 3px;
		overflow: hidden;
	}
	.meter i {
		display: block;
		height: 100%;
		background: var(--ok);
	}
	.phases {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
	}
	ol {
		margin: 0;
		padding-left: 20px;
		font-size: var(--fs-mono-m);
		color: var(--dust);
	}
	.log {
		max-height: 260px;
		overflow: auto;
	}
</style>
