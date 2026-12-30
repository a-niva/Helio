<script lang="ts">
	import { onMount } from 'svelte';
	import { append } from '$lib/db';
	import { familyPrefs } from '$lib/catalog';
	import { FAMILY_PREFS_KEY, type FamilyPrefs } from '$lib/domain/ext-prefs';
	import { exportReminderDue, shareOrDownload } from '$lib/backup';
	import {
		browserMicState,
		chooseEngine,
		clearMic,
		createModelManager,
		getSpeechRecognitionCtor,
		micStatus,
		MODEL_SIZE_LABEL,
		readMic,
		readPersistedVoiceLog,
		requestMic,
		writeMic,
		type MicPermission,
		type ModelState
	} from '$lib/voice';
	import { fmt, NOTIFY_STR } from '$lib/ui/strings.fr';
	import { DEFAULT_HOUR, hourLabel, reminderSub, usualHour } from '$lib/notify/policy';
	import { habitStarts, remindersPaused } from '$lib/notify/plan';
	import { sessionNotifyOn } from '$lib/notify/settings';
	import { audioPrefs } from '$lib/session/cues';
	import { permission, periodicSyncSupported, requestPermission } from '$lib/notify/show';
	import { readShown } from '$lib/notify/store';
	import type { ShownReminder } from '$lib/domain/ext-l8';
	import {
		Banner,
		Button,
		Card,
		Icon,
		ListRow,
		Sheet,
		Toast,
		Zone,
		getTheme,
		setTheme,
		subscribeTheme
	} from '$lib/ui';
	import type { IconName, ThemeMode } from '$lib/ui';
	import {
		SETTING_GROUPS,
		groupSummary,
		applyImport,
		changeSetting,
		eraseAll,
		exportData,
		prepareImport,
		settingAt,
		trainingOf,
		trainingSummary,
		type PreparedImport,
		type RowDef,
		type SettingKey
	} from '$lib/settings';
	import { createEventsStore } from '$lib/settings/store.svelte';
	import { previewVolume } from '$lib/settings/feedback';
	import { resolve } from '$app/paths';
	import { asRoute } from '$lib/settings/nav';
	import MiniStepper from '$lib/settings/MiniStepper.svelte';
	import Segmented from '$lib/settings/Segmented.svelte';
	import FamilyPicker from '$lib/settings/FamilyPicker.svelte';
	import SwitchRow from '$lib/settings/SwitchRow.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

	const ACCORDION_GROUPS = SETTING_GROUPS.filter((g) => g.id !== 'donnees').map((g) => ({
		...g,
		rows: g.rows.filter((r) => r.kind !== 'link')
	}));
	const GROUP_ICON: Record<string, IconName> = {
		affichage: 'tune',
		voix: 'mic',
		annonces: 'voice',
		sons: 'sound',
		seance: 'timer',
		coach: 'coach',
		engagement: 'bell'
	};
	const UNDO_ERASE_MS = 10_000;
	const THEMES = [
		{ value: 'dark', label: 'Sombre' },
		{ value: 'light', label: 'Clair' },
		{ value: 'system', label: 'Système' }
	];

	const store = createEventsStore();
	let theme = $state<ThemeMode>(getTheme());
	let message = $state('');
	let importError = $state('');
	let pending = $state.raw<Extract<PreparedImport, { ok: true }> | null>(null);
	let importOpen = $state(false);
	let eraseOpen = $state(false);
	let likesOpen = $state(false);
	// Local copy: quick taps chain on the last choice, not on a store that has not caught up yet.
	let likesLocal = $state<FamilyPrefs | null>(null);
	const likes = $derived(likesLocal ?? familyPrefs(store.events));
	const likesCount = $derived(Object.keys(likes).length);
	const training = $derived(store.profile ? trainingOf(store.profile, store.events) : null);
	function saveLikes(next: FamilyPrefs) {
		likesLocal = next;
		void append({ type: 'SettingChanged', payload: { key: FAMILY_PREFS_KEY, value: next } });
	}
	let undoErase = $state<(() => Promise<void>) | null>(null);
	let fileInput: HTMLInputElement | undefined = $state();

	// Extension keys (« Prévenir en arrière-plan », silent mode, spoken cues) are overlaid so
	// that the rows read them like any setting.
	const audio = $derived(audioPrefs(store.events));
	const settings = $derived({
		...store.settings,
		session: { ...store.settings.session, notify: sessionNotifyOn(store.events) },
		voice: { ...store.settings.voice, cue: audio.cue },
		feedback: { ...store.settings.feedback, silent: audio.silent }
	});
	let shown = $state.raw<ShownReminder[]>([]);
	let syncOk = $state(true);
	/** The setting waiting for the explanation sheet and the system permission. */
	let askFor = $state<SettingKey | null>(null);
	let askOpen = $state(false);
	let blocked = $state(false);
	const starts = $derived(habitStarts(store.events));
	const usual = $derived(usualHour(starts));
	const hour = $derived(usual ?? DEFAULT_HOUR);
	const NOTIFY_KEYS: SettingKey[] = ['engagement.reminders', 'session.notify'];
	const subOf = (key: SettingKey, sub?: string): string | undefined =>
		key === 'engagement.reminders'
			? reminderSub({
					hour,
					learned: usual !== null,
					paused: remindersPaused(store.events, shown),
					supported: syncOk
				})
			: key === 'session.notify'
				? NOTIFY_STR.settings.sessionSub
				: sub;
	const reminder = $derived(store.ready && exportReminderDue(settings, Date.now(), store.events));
	const learned = $derived(settings.voice.personalMappings.length);

	// The real state of the voice: the stored answer, the browser's, and the engine that can listen.
	const models = createModelManager();
	let model = $state.raw<ModelState | null>(null);
	let stored = $state<MicPermission>('unknown');
	let browserMic = $state<Parameters<typeof micStatus>[1]>(null);
	const mic = $derived(micStatus(stored, browserMic));
	const voiceState = $derived(
		model === null
			? undefined
			: {
					mic,
					engine: chooseEngine(settings.voice.engine, {
						voskReady:
							model.status === 'ready' &&
							typeof WebAssembly !== 'undefined' &&
							typeof AudioContext !== 'undefined',
						webSpeech: getSpeechRecognitionCtor() !== null
					})
				}
	);
	const modelMissing = $derived(
		settings.voice.engine === 'vosk' && model !== null && model.status !== 'ready'
	);

	async function activateMic() {
		const answer = await requestMic();
		writeMic(answer);
		stored = answer;
		browserMic = await browserMicState();
	}

	onMount(() => {
		const off = store.attach();
		stored = readMic();
		void browserMicState().then((s) => (browserMic = s));
		const offModel = models.subscribe((s) => (model = s));
		void models.refresh().then((s) => (model = s));
		syncOk = periodicSyncSupported();
		void readShown().then(
			(s) => (shown = s),
			() => {}
		);
		const offTheme = subscribeTheme((m) => (theme = m));
		theme = getTheme();
		return () => {
			off();
			offModel();
			offTheme();
		};
	});

	function change(key: SettingKey, value: unknown) {
		void changeSetting({ append }, settings, key, value);
	}

	/** Switching a notification setting on goes through the explanation sheet first. */
	function toggle(key: SettingKey, value: boolean) {
		if (!value || !NOTIFY_KEYS.includes(key) || permission() === 'granted')
			return change(key, value);
		askFor = key;
		askOpen = true;
	}

	async function allow() {
		const key = askFor;
		askOpen = false;
		askFor = null;
		if (!key) return;
		if ((await requestPermission()) === 'granted') change(key, true);
		else blocked = true;
	}

	function later() {
		askOpen = false;
		askFor = null;
	}

	function pick(key: SettingKey, value: string | number) {
		change(key, value);
		if (key === 'feedback.volume') previewVolume(value as 'low' | 'medium' | 'high');
	}

	const visible = (row: RowDef) =>
		row.kind !== 'stepper' || !row.when || settingAt(settings, row.when.key) === row.when.equals;

	const date = (ts: number) =>
		new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });

	async function doExport() {
		message = '';
		const outcome = await exportData({ append });
		message =
			outcome === 'cancelled'
				? ''
				: outcome === 'shared'
					? 'Sauvegarde partagée.'
					: 'Sauvegarde téléchargée.';
	}

	/** Voice log for the phone acceptance (L17): the persisted entries, as a JSON file. */
	async function exportVoiceLog() {
		const entries = readPersistedVoiceLog();
		const day = new Date().toISOString().slice(0, 10);
		const blob = new Blob([JSON.stringify({ exportedAt: Date.now(), entries }, null, 1)], {
			type: 'application/json'
		});
		const outcome = await shareOrDownload({ blob, filename: `helio-journal-vocal-${day}.json` });
		message =
			outcome === 'cancelled' ? '' : `Journal vocal exporté (${entries.length} événements).`;
	}

	async function onFile(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		input.value = '';
		if (!file) return;
		importError = '';
		message = '';
		const r = await prepareImport(file);
		if (!r.ok) {
			importError = r.reason;
			return;
		}
		pending = r;
		importOpen = true;
	}

	async function confirmImport() {
		if (!pending) return;
		const events = pending.events;
		importOpen = false;
		pending = null;
		try {
			await applyImport(events);
			message = 'Données restaurées.';
		} catch {
			importError = 'La restauration a échoué. Tes données actuelles sont conservées.';
		}
	}

	async function confirmErase() {
		eraseOpen = false;
		message = '';
		// the mic question goes back to « never answered » too, and comes back with the undo
		const answer = readMic();
		const restore = await eraseAll();
		clearMic();
		stored = 'unknown';
		undoErase = async () => {
			await restore();
			writeMic(answer);
			stored = answer;
		};
	}

	async function undo() {
		const restore = undoErase;
		undoErase = null;
		await restore?.();
		message = 'Données remises.';
	}
</script>

<svelte:head><title>Helio — réglages</title></svelte:head>

<div class="l11" data-testid="reglages">
	<TopBar title="Réglages" backHref="/aujourdhui" />
	<main class="scroll">
		<Zone testid="groups">
			{#each ACCORDION_GROUPS as group (group.id)}
				<details class="rg" data-testid={`group-${group.id}`}>
					<summary class="rg-sum" data-testid={`group-${group.id}-summary`}>
						<span class="rg-ico"><Icon name={GROUP_ICON[group.id] ?? 'tune'} size={24} /></span>
						<span class="rg-text">
							<span class="rg-title">{group.label}</span>
							<span class="rg-sub" data-testid={`group-${group.id}-sub`}>
								{groupSummary(group.id, settings, theme, audio, voiceState)}
							</span>
						</span>
						<span class="rg-chev"><Icon name="down" size={20} /></span>
					</summary>
					<div class="rg-body">
						{#if group.id === 'voix' && settings.voice.enabled}
							{@render voiceStatus()}
						{/if}
						<Card>
							{#each group.rows as row (row.kind === 'theme' || row.kind === 'data' ? row.id : row.key)}
								{#if row.kind === 'theme'}
									<div class="field">
										<div class="fl">{row.label}</div>
										<Segmented
											label={row.label}
											testid="theme"
											value={theme}
											options={THEMES}
											onchange={(v) => setTheme(v as ThemeMode)}
										/>
									</div>
								{:else if row.kind === 'toggle'}
									<SwitchRow
										label={row.label}
										sub={subOf(row.key, row.sub)}
										checked={settingAt(settings, row.key) as boolean}
										disabled={row.key === 'engagement.reminders' && !syncOk}
										testid={`set-${row.key}`}
										onchange={(v) => toggle(row.key, v)}
									/>
								{:else if row.kind === 'choice'}
									<div class="field">
										<div class="fl">{row.label}</div>
										<Segmented
											label={row.label}
											testid={`set-${row.key}`}
											value={settingAt(settings, row.key) as string | number}
											options={row.options}
											onchange={(v) => pick(row.key, v)}
										/>
									</div>
								{:else if row.kind === 'stepper' && visible(row)}
									<div class="step">
										<div class="grow">
											<div class="fl">{row.label}</div>
											{#if row.sub}<div class="step-sub">{row.sub}</div>{/if}
											{#if row.link}
												<a
													class="step-link"
													href={resolve(asRoute(row.link.href))}
													data-testid={`link-${row.key}`}
												>
													{row.link.label}
												</a>
											{/if}
										</div>
										<div class="side" data-testid={`set-${row.key}`}>
											<MiniStepper
												label={row.label}
												value={settingAt(settings, row.key) as number}
												min={row.min}
												max={row.max}
												step={row.step}
												unit={row.unit}
												haptics={settings.feedback.haptics}
												onchange={(v) => change(row.key, v)}
											/>
										</div>
									</div>
								{/if}
							{/each}
						</Card>
					</div>
				</details>
			{/each}
		</Zone>

		<Zone label="Plus" icon="list">
			<ListRow
				icon="week"
				title="Mon entraînement"
				sub={training ? trainingSummary(training.days, training.minutes) : 'Jours, durée, objectif'}
				href={resolve(asRoute('/entrainement'))}
				testid="link-training"
			/>
			<ListRow
				icon="equipment"
				title="Mon matériel"
				href={resolve(asRoute('/materiel'))}
				testid="link-equipment"
			/>
			<ListRow
				icon="like"
				title="Exercices préférés"
				sub={likesCount === 0 ? 'Aucune préférence' : `${likesCount} choisies`}
				onclick={() => (likesOpen = true)}
				testid="link-likes"
			/>
			<ListRow
				icon="mic"
				title="Test de la voix"
				sub={learned === 0
					? 'Aucun mot appris'
					: learned === 1
						? '1 mot appris'
						: `${learned} mots appris`}
				href={resolve(asRoute('/test-voix'))}
				testid="link-voice-test"
			/>
			<ListRow
				icon="coach"
				title="Journal du coach"
				href={resolve(asRoute('/journal-coach'))}
				testid="link-coach-journal"
			/>
		</Zone>

		<Zone label="Données" icon="sync">
			{#if reminder}
				<div class="field">
					<Banner testid="export-reminder" actionLabel="Exporter" onaction={() => void doExport()}>
						Pas de sauvegarde récente. Exporte tes données pour ne rien perdre.
					</Banner>
				</div>
			{/if}
			<ListRow
				icon="sync"
				title="Exporter mes données"
				sub={settings.data.lastExportAt !== null
					? `Dernier export : ${date(settings.data.lastExportAt)}`
					: reminder
						? undefined
						: 'Jamais exporté'}
				onclick={doExport}
				chevron={false}
				testid="export"
			/>
			{#if settings.voice.log}
				<ListRow
					icon="list"
					title="Exporter le journal vocal"
					sub="Pour régler la voix"
					onclick={exportVoiceLog}
					chevron={false}
					testid="export-voice-log"
				/>
			{/if}
			<ListRow
				icon="add"
				title="Importer une sauvegarde"
				onclick={() => fileInput?.click()}
				chevron={false}
				testid="import"
			/>
			<input
				bind:this={fileInput}
				type="file"
				accept="application/json,.json"
				hidden
				data-testid="import-file"
				onchange={onFile}
			/>
			{#if importError}
				<div class="field">
					<Banner variant="warning" testid="import-error">{importError}</Banner>
				</div>
			{/if}
			{#if message}<p class="msg" role="status" data-testid="data-message">{message}</p>{/if}
		</Zone>

		<Zone>
			<ListRow
				icon="delete"
				title="Tout effacer"
				sub="Annulable pendant 10 s"
				onclick={() => (eraseOpen = true)}
				chevron={false}
				testid="erase"
			/>
		</Zone>
	</main>

	<Sheet
		bind:open={askOpen}
		label={NOTIFY_STR.sheet.title}
		title={NOTIFY_STR.sheet.title}
		onclose={() => (askFor = null)}
	>
		<div class="sheet-body" data-testid="notify-sheet">
			<p>
				{askFor === 'engagement.reminders'
					? fmt(NOTIFY_STR.sheet.reminders, { hour: hourLabel(hour) })
					: NOTIFY_STR.sheet.session}
			</p>
			<Button variant="primary" testid="notify-allow" onclick={() => void allow()}>
				{NOTIFY_STR.sheet.allow}
			</Button>
			<Button variant="text" testid="notify-later" onclick={later}>
				{NOTIFY_STR.sheet.later}
			</Button>
		</div>
	</Sheet>

	<Sheet bind:open={likesOpen} label="Exercices préférés" title="Qu’aimes-tu faire ?">
		<div class="sheet-body" data-testid="likes-sheet">
			<p class="dust">Touche pour aimer, retouche pour éviter.</p>
			<FamilyPicker {likes} onchange={saveLikes} />
		</div>
	</Sheet>

	<Sheet bind:open={importOpen} label="Restaurer une sauvegarde" title="Restaurer ?">
		{#if pending}
			<div class="sheet-body" data-testid="import-preview">
				<p>
					{pending.preview.eventCount} événements, {pending.preview.sessions}
					{pending.preview.sessions > 1 ? 'séances' : 'séance'}
					{#if pending.preview.firstAt !== null && pending.preview.lastAt !== null}
						, du {date(pending.preview.firstAt)} au {date(pending.preview.lastAt)}
					{/if}.
				</p>
				<p class="dust">Cela remplace tout ce qui est enregistré sur cet appareil.</p>
				<Button variant="primary" testid="import-confirm" onclick={confirmImport}>Restaurer</Button>
				<Button variant="text" onclick={() => (importOpen = false)}>Garder mes données</Button>
			</div>
		{/if}
	</Sheet>

	<Sheet bind:open={eraseOpen} label="Tout effacer" title="Tout effacer ?">
		<div class="sheet-body" data-testid="erase-sheet">
			<p>Toutes tes séances et tes réglages seront supprimés de cet appareil.</p>
			<p class="dust">Tu pourras annuler pendant 10 secondes.</p>
			<Button variant="solid" testid="erase-confirm" onclick={confirmErase}>Tout effacer</Button>
			<Button variant="text" onclick={() => (eraseOpen = false)}>Garder mes données</Button>
		</div>
	</Sheet>

	{#if blocked}
		{#key blocked}
			<Toast
				message={NOTIFY_STR.blocked}
				actionLabel="OK"
				duration={8000}
				onundo={() => (blocked = false)}
				onexpire={() => (blocked = false)}
			/>
		{/key}
	{/if}

	{#if undoErase}
		{#key undoErase}
			<Toast
				message="Données effacées"
				duration={UNDO_ERASE_MS}
				onundo={() => void undo()}
				onexpire={() => (undoErase = null)}
			/>
		{/key}
	{/if}
</div>

{#snippet voiceStatus()}
	{#if voiceState}
		<div class="field" data-testid="voice-status">
			{#if voiceState.engine === null}
				<p class="step-sub" data-testid="voice-none">
					{modelMissing
						? 'La voix ne peut pas écouter sans le modèle hors ligne.'
						: 'La voix ne marche pas dans ce navigateur.'} Tout reste possible au doigt.
				</p>
			{/if}
			<div class="fl" data-testid="mic-status">
				{mic === 'on' ? 'Micro autorisé' : mic === 'off' ? 'Micro non activé' : 'Micro refusé'}
			</div>
			{#if mic === 'blocked'}
				<p class="step-sub">Autorise-le dans les réglages du navigateur.</p>
			{/if}
			{#if mic !== 'on'}
				<Button variant="ghost" testid="mic-activate" onclick={() => void activateMic()}>
					Activer le micro
				</Button>
			{/if}
			{#if modelMissing && model}
				{#if model.status === 'downloading'}
					<p class="step-sub">
						Téléchargement du modèle… {Math.round(model.progress * 100)}&nbsp;%
					</p>
				{:else}
					<p class="step-sub">
						{voiceState.engine === null
							? 'Le modèle hors ligne n’est pas sur ce téléphone.'
							: 'Sans le modèle hors ligne, la voix passe par le navigateur : il faut du réseau, et le son peut partir vers un serveur.'}
					</p>
					{#if model.status === 'error'}<p class="step-sub">{model.message}</p>{/if}
					<Button variant="ghost" testid="download-model" onclick={() => void models.download()}>
						Télécharger ({MODEL_SIZE_LABEL})
					</Button>
					<p class="step-sub">De préférence en Wi-Fi.</p>
				{/if}
			{/if}
		</div>
	{/if}
{/snippet}

<style>
	/* R2: one inset rule between two groups, owned by the second */
	.rg + .rg > .rg-sum {
		background: var(--rule-inset);
	}
	.rg-sum {
		display: flex;
		align-items: center;
		gap: var(--lead-gap);
		min-height: 56px;
		padding: var(--s-2) 0;
		cursor: pointer;
		list-style: none;
	}
	.rg-sum::-webkit-details-marker {
		display: none;
	}
	.rg-ico {
		flex: none;
		width: var(--lead);
		display: grid;
		justify-items: start;
		color: var(--dust);
	}
	.rg-text {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.rg-title {
		font: var(--t-item);
	}
	.rg-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.rg-chev {
		display: inline-flex;
		color: var(--dust);
		transition: transform var(--d-2) var(--e-out);
	}
	.rg[open] .rg-chev {
		transform: rotate(180deg);
	}
	/* the open detail is a card right under its header: no rule between them */
	.rg-body {
		padding-bottom: var(--s-3);
	}
	/* same property as l11's .row + .row: never two rules */
	.rg-body :global(.card > * + *) {
		border-top: 1px solid var(--line);
	}
	.step {
		display: flex;
		align-items: center;
		gap: var(--s-3);
		min-height: 56px;
	}
	.fl {
		font: var(--t-small);
		font-weight: 600;
	}
	.field {
		padding: var(--s-2) 0 var(--s-3);
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.step-sub {
		font: var(--t-small);
		color: var(--dust);
	}
	.step-link {
		display: inline-flex;
		align-items: center;
		min-height: var(--hit-min);
		font: var(--t-small);
		font-weight: 600;
		text-decoration: underline;
	}
	.side {
		flex: none;
		width: auto;
	}
	.msg {
		padding: var(--s-2) 0;
		font: var(--t-small);
		color: var(--dust);
	}
	.sheet-body {
		display: flex;
		flex-direction: column;
		gap: var(--s-3);
		padding-bottom: var(--s-4);
	}
	.dust {
		color: var(--dust);
	}
	@media (prefers-reduced-motion: reduce) {
		.rg-chev {
			transition: none;
		}
	}
</style>
