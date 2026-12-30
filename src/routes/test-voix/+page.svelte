<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { append } from '$lib/db';
	import { createSpeaker } from '$lib/device';
	import type { PersonalMapping, VoiceIntent } from '$lib/domain';
	import { Banner, Button, Icon, ListRow, STR, TextAction, Zone, fmt } from '$lib/ui';
	import {
		TEST_TARGET,
		buildTestEngine,
		changeSetting,
		e2eVoice,
		gridCells,
		mergeMappings,
		removeMapping,
		roundedMs,
		verdictOf,
		type Verdict
	} from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import {
		createModelManager,
		createVoiceController,
		getSpeechRecognitionCtor,
		MODEL_SIZE_LABEL,
		writeMic,
		type ModelState,
		type VoiceController,
		type VoiceStats
	} from '$lib/voice';
	import '$lib/settings/l11.css';

	type Phase = 'consigne' | 'running' | 'result' | 'keywords';
	type Keyword = 'stop' | 'go' | 'undo';
	const KEYWORD_STEPS: { id: Keyword; say: string; intent: VoiceIntent['type'] }[] = [
		{ id: 'stop', say: 'Dis « stop »', intent: 'validate' },
		{ id: 'go', say: 'Dis « go »', intent: 'skip_rest' },
		{ id: 'undo', say: 'Dis « annule »', intent: 'undo' }
	];
	const ENGINE_LABEL: Record<string, string> = {
		vosk: 'Vosk, hors ligne',
		webspeech: 'Web Speech, en ligne',
		fake: 'moteur simulé'
	};

	const store = createEventsStore();
	const models = createModelManager();
	const speaker = createSpeaker();

	let phase = $state<Phase>('consigne');
	let ctl = $state.raw<VoiceController | null>(null);
	let reached = $state<number[]>([]);
	let filled = $state<number[]>([]);
	let result = $state.raw<{ stats: VoiceStats; verdict: Verdict; engine: string } | null>(null);
	let keywordStep = $state(0);
	let problem = $state('');
	let model = $state<ModelState>({ status: 'absent' });
	let starting = $state(false);

	const saved = $derived(store.settings.voice.personalMappings);
	const live = $derived(ctl ? ctl.stats : null);
	const learnedNow = $derived<PersonalMapping[]>(result?.stats.learned ?? live?.learned ?? []);
	const cells = $derived(gridCells(reached, filled, learnedNow));
	const verdictText = $derived.by(() => {
		if (!result) return '';
		const l = result.stats.learned[0];
		if (result.verdict === 'learned' && l)
			return fmt(STR['L-27'].learned, { word: l.word, n: l.n });
		return STR['L-27'][result.verdict === 'hard' ? 'hard' : 'good'];
	});
	const verdictParts = $derived.by(() => {
		const i = verdictText.search(/\.\s/);
		return i < 0
			? { head: verdictText, rest: '' }
			: { head: verdictText.slice(0, i + 1), rest: verdictText.slice(i + 2) };
	});
	const showModel = $derived(
		!e2eVoice() && store.settings.voice.engine === 'vosk' && model.status !== 'ready'
	);

	onMount(() => {
		const off = store.attach();
		const offModel = models.subscribe((s) => (model = s));
		void models.refresh();
		return () => {
			off();
			offModel();
		};
	});
	onDestroy(() => ctl?.destroy());

	const ENGINE_PROBLEM: Record<string, string> = {
		not_allowed: 'Le micro est refusé. Autorise-le dans les réglages du navigateur, puis réessaie.',
		model_load_failed:
			'Le modèle de voix n’a pas pu démarrer. Recharge la page ; si ça persiste, retélécharge le modèle.',
		model_missing: 'Le modèle de voix hors ligne n’est pas sur ce téléphone. Télécharge-le.',
		audio_capture: 'Aucun micro utilisable. Vérifie qu’une autre app ne l’occupe pas.'
	};
	const engineProblem = (code: string | null) =>
		ENGINE_PROBLEM[code ?? ''] ?? 'La voix ne peut pas écouter ici. Tout reste possible au doigt.';

	// The engine gave up (crashed model, denied micro…): say so instead of a silent screen.
	$effect(() => {
		if (phase === 'running' && ctl?.status === 'unavailable' && ctl.error !== 'network') {
			problem = engineProblem(ctl.error);
			ctl.destroy();
			ctl = null;
			phase = 'consigne';
		}
	});

	function reset() {
		ctl?.destroy();
		ctl = null;
		reached = [];
		filled = [];
		result = null;
		keywordStep = 0;
		problem = '';
		phase = 'consigne';
	}

	async function begin() {
		if (starting) return;
		starting = true;
		problem = '';
		try {
			const engine = await buildTestEngine(store.settings.voice.engine, models);
			if (!engine) {
				problem =
					'La voix ne peut pas écouter ici. Télécharge le modèle hors ligne ou ouvre Helio dans un navigateur compatible. Tout reste possible au doigt.';
				return;
			}
			reached = [];
			filled = [];
			result = null;
			keywordStep = 0;
			ctl?.destroy();
			const c = createVoiceController({
				engine,
				speaker,
				personal: saved,
				onIntent: onIntent
			});
			ctl = c;
			await c.start();
			if (c.status === 'unavailable') {
				problem = engineProblem(c.error);
				c.destroy();
				ctl = null;
				return;
			}
			c.resetStats();
			c.setPhase('set');
			phase = 'running';
		} catch (e) {
			problem = engineProblem(null);
			console.error(e);
		} finally {
			starting = false;
		}
	}

	function onIntent(i: VoiceIntent) {
		if (phase === 'running') {
			if (i.type === 'count') {
				reached = [...reached, i.n];
				if (i.filled.length) filled = [...filled, ...i.filled];
				if (i.n >= TEST_TARGET) queueMicrotask(finish);
			} else if (i.type === 'validate') queueMicrotask(finish);
		} else if (phase === 'keywords') {
			const step = KEYWORD_STEPS[keywordStep];
			if (!step || i.type !== step.intent) return;
			keywordStep += 1;
			if (keywordStep === 1) ctl?.setPhase('rest');
			else if (keywordStep === 2) ctl?.setPhase('correction');
			else ctl?.setPhase('idle');
		}
	}

	async function finish() {
		const c = ctl;
		if (!c || phase !== 'running') return;
		const stats = { ...c.stats, learned: [...c.stats.learned] };
		result = { stats, verdict: verdictOf(stats), engine: c.engineId };
		c.setPhase('idle');
		phase = 'result';
		// a test that worked is an agreement: the session will listen too
		writeMic('granted');
		if (stats.learned.length > 0)
			await changeSetting(
				{ append },
				store.settings,
				'voice.personalMappings',
				mergeMappings(store.settings.voice.personalMappings, stats.learned)
			);
	}

	function stopRun() {
		reset();
	}

	function startKeywords() {
		keywordStep = 0;
		phase = 'keywords';
		ctl?.setPhase('set', { keepCount: true });
	}

	function removeWord(word: string) {
		void changeSetting(
			{ append },
			store.settings,
			'voice.personalMappings',
			removeMapping(store.settings.voice.personalMappings, word)
		);
	}
</script>

<svelte:head><title>Helio — test de la voix</title></svelte:head>

<div class="l11" data-testid="test-voix" data-phase={phase}>
	<TopBar title="Test de la voix" backHref="/reglages" />

	<main class="scroll">
		{#if problem}
			<Banner variant="warning" testid="voice-problem">{problem}</Banner>
		{/if}
		{#if ctl && !ctl.available && phase === 'running'}
			<Banner variant="warning" testid="voice-lost">
				La voix est coupée{ctl.reason === 'offline' ? ' : pas de réseau' : ''}. Elle revient toute
				seule.
			</Banner>
		{/if}

		{#if phase === 'consigne'}
			<div data-testid="state-consigne">
				<svg class="ill" viewBox="0 0 120 120" aria-hidden="true">
					<rect
						x="20"
						y="80"
						width="80"
						height="14"
						rx="3"
						fill="none"
						stroke="currentColor"
						stroke-width="3"
					/>
					<path d="M8 100h104" stroke="currentColor" stroke-width="2" />
					<path
						d="M60 20v30M48 34c0 7 5 12 12 12s12-5 12-12M60 46v8"
						stroke="var(--bone)"
						stroke-width="3"
						fill="none"
					/>
				</svg>
				<h1 class="t-h2 lead">Pose le téléphone à ta place habituelle</h1>
				<p class="body">
					Compte de 1 à 20 à ton rythme, puis dis «&nbsp;stop&nbsp;». 30 secondes suffisent.
				</p>
				{#if showModel}
					<div class="model" data-testid="model-state" data-status={model.status}>
						{#if model.status === 'downloading'}
							<p>Téléchargement du modèle… {Math.round(model.progress * 100)}&nbsp;%</p>
						{:else}
							<p class="dust" data-testid="model-missing">
								Le modèle de voix hors ligne n’est pas encore sur ce téléphone.
								{#if getSpeechRecognitionCtor()}
									Le test portera sur la voix du navigateur : il faut du réseau, et le son peut
									partir vers un serveur.
								{/if}
							</p>
							{#if model.status === 'error'}<p class="dust">{model.message}</p>{/if}
							<Button
								variant="ghost"
								testid="download-model"
								onclick={() => void models.download()}
							>
								Télécharger le modèle ({MODEL_SIZE_LABEL})
							</Button>
							<p class="dust">De préférence en Wi-Fi.</p>
						{/if}
					</div>
				{/if}
			</div>
		{:else if phase === 'running'}
			<div class="running" data-testid="state-running">
				<div class="t-label">Compte jusqu’à {TEST_TARGET}</div>
				<div class="giant" data-testid="counter" aria-live="polite">{ctl?.count ?? 0}</div>
				{@render grid()}
			</div>
		{:else}
			<div class="result" data-testid="state-result">
				<!-- The keyword step stands alone: the word to say must never sit below the fold. -->
				{#if result && phase === 'result'}
					<h1 class="verdict" data-testid="verdict" data-verdict={result.verdict} tabindex="-1">
						<span class="t-h1">{verdictParts.head}</span>
						<span class="rest">{verdictParts.rest}</span>
					</h1>
					{@render grid()}
					<p class="t-small dust">Encadré : comblé par le compteur.</p>
					<Zone label="Résultats" icon="target">
						<ListRow
							title="Reconnus"
							value={`${result.stats.recognized}\u00A0/\u00A0${TEST_TARGET}`}
							testid="recognized"
						/>
						<ListRow
							title="Délai voix → écran"
							value={`${roundedMs(result.stats.medianLatencyMs)}\u00A0ms`}
							testid="median"
						/>
					</Zone>
					<details class="det">
						<summary data-testid="details">Détails techniques</summary>
						<p class="dust" data-testid="details-body">
							{result.stats.restarts}
							{result.stats.restarts > 1 ? 'relances' : 'relance'} du micro · {ENGINE_LABEL[
								result.engine
							] ?? result.engine}
						</p>
					</details>
				{/if}

				{#if phase === 'result'}
					<Zone label="Mots appris" icon="mic" testid="learned-list">
						{#each saved as m (m.word)}
							<ListRow
								title={`«\u00A0${m.word}\u00A0» → ${m.n}`}
								sub={`accepté seulement quand ${m.n} est attendu`}
								testid="learned-row"
							>
								{#snippet trailing()}
									<TextAction
										label="Retirer"
										align="end"
										testid="learned-remove"
										onclick={() => removeWord(m.word)}
									/>
								{/snippet}
							</ListRow>
						{:else}
							<p class="empty">Aucun mot appris pour le moment.</p>
						{/each}
					</Zone>
				{/if}

				{#if phase === 'keywords'}
					<Zone label="Mots-clés" icon="sound">
						<p class="kw-now t-h1" aria-live="polite" data-testid="kw-now">
							{KEYWORD_STEPS[keywordStep]?.say ?? 'C’est bon'}
						</p>
						<ul class="kw" data-testid="keywords">
							{#each KEYWORD_STEPS as s, i (s.id)}
								<li
									data-testid={`kw-${s.id}`}
									data-done={i < keywordStep}
									aria-current={i === keywordStep ? 'step' : undefined}
								>
									<span class="mark">
										{#if i < keywordStep}<Icon name="check" size={20} />{/if}
									</span>
									<span>{s.say}</span>
								</li>
							{/each}
						</ul>
						{#if keywordStep >= KEYWORD_STEPS.length}
							<p class="verdict-kw" data-testid="keywords-done">
								Les trois mots-clés sont bien reconnus.
							</p>
						{/if}
					</Zone>
				{/if}
			</div>
		{/if}
	</main>

	<div class="dock">
		{#if phase === 'consigne'}
			<Button variant="primary" size="xl" testid="begin" disabled={starting} onclick={begin}>
				Commencer le test
			</Button>
		{:else if phase === 'running'}
			<Button variant="ghost" testid="stop-run" onclick={stopRun}>Arrêter</Button>
		{:else}
			<div class="pair">
				<button type="button" class="again" data-testid="again" onclick={reset}>Refaire</button>
				{#if phase === 'result'}
					<Button variant="primary" testid="test-keywords" onclick={startKeywords}>
						Tester les mots-clés
					</Button>
				{:else}
					<Button variant="primary" testid="done" onclick={reset}>Terminer</Button>
				{/if}
			</div>
		{/if}
	</div>
</div>

{#snippet grid()}
	<div
		class="grid20"
		data-testid="grid"
		role="img"
		aria-label={`Nombres entendus, de 1 à ${TEST_TARGET}`}
	>
		{#each cells as state, i (i)}
			<span class={state} data-state={state} data-n={i + 1}>{i + 1}</span>
		{/each}
	</div>
{/snippet}

<style>
	/* R1: the body is flexible and centres the intro group, no dead band above the dock */
	main.scroll {
		display: flex;
		flex-direction: column;
	}
	[data-testid='state-consigne'] {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		padding-bottom: var(--s-5);
	}
	.ill {
		width: 120px;
		height: 120px;
		margin: 0 auto;
		display: block;
		color: var(--dust);
	}
	.lead {
		margin-top: var(--s-5);
	}
	.body {
		margin-top: var(--s-3);
		font: var(--t-body);
	}
	.model {
		margin-top: var(--s-5);
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
	}
	.dust {
		color: var(--dust);
	}
	.running {
		text-align: center;
		padding-top: var(--s-6);
	}
	.giant {
		font: var(--t-giant);
		font-variant-numeric: tabular-nums;
		margin-top: var(--s-3);
	}
	.grid20 {
		display: grid;
		grid-template-columns: repeat(10, 1fr);
		gap: var(--s-1);
		margin-top: var(--s-5);
	}
	.grid20 span {
		height: 36px;
		display: grid;
		place-items: center;
		font: 800 17px var(--f-num);
		background: var(--slab-2);
		color: var(--dust);
	}
	.grid20 span.ok {
		background: var(--bone);
		color: var(--floor);
	}
	.grid20 span.fill {
		border: 2px solid var(--bone);
		color: var(--bone);
		background: none;
	}
	.result {
		padding-top: var(--s-4);
	}
	.verdict {
		font: var(--t-body);
	}
	.verdict .rest {
		display: block;
		margin-top: var(--s-2);
	}
	.result .grid20 {
		margin-top: var(--s-4);
	}
	.result .t-small {
		margin-top: var(--s-2);
	}
	.det {
		margin-top: var(--s-2);
		font: var(--t-small);
	}
	.det summary {
		min-height: var(--hit-min);
		display: flex;
		align-items: center;
		color: var(--dust);
		cursor: pointer;
	}
	.empty {
		padding: var(--s-3) 0;
		font: var(--t-small);
		color: var(--dust);
	}
	.kw {
		list-style: none;
	}
	.kw li {
		display: flex;
		align-items: center;
		gap: var(--lead-gap);
		min-height: 56px;
		color: var(--dust);
	}
	.kw li + li {
		background: var(--rule-inset);
	}
	.kw li[aria-current='step'] {
		color: var(--bone);
	}
	.kw li[data-done='true'] {
		color: var(--ok);
	}
	.mark {
		width: var(--lead);
		height: 20px;
		display: inline-flex;
	}
	.kw-now {
		margin-bottom: var(--s-4);
	}
	.verdict-kw {
		margin-top: var(--s-3);
	}
	.pair {
		display: flex;
		gap: var(--s-2);
	}
	.again {
		width: 128px;
		height: var(--btn);
		flex: none;
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
		font: 800 20px var(--f-num);
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
</style>
