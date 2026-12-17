<script lang="ts">
	import { onMount } from 'svelte';
	import { append } from '$lib/db';
	import { exportReminderDue, shareOrDownload } from '$lib/backup';
	import { readPersistedVoiceLog } from '$lib/voice';
	import { fmt, NOTIFY_STR } from '$lib/ui/strings.fr';
	import { DEFAULT_HOUR, hourLabel, reminderSub, usualHour } from '$lib/notify/policy';
	import { remindersPaused, sessionStarts } from '$lib/notify/plan';
	import { sessionNotifyOn } from '$lib/notify/settings';
	import { permission, periodicSyncSupported, requestPermission } from '$lib/notify/show';
	import { readShown } from '$lib/notify/store';
	import type { ShownReminder } from '$lib/domain/ext-l8';
	import { Banner, Button, Icon, Sheet, Toast, getTheme, setTheme, subscribeTheme } from '$lib/ui';
	import type { ThemeMode } from '$lib/ui';
	import {
		SETTING_GROUPS,
		applyImport,
		changeSetting,
		eraseAll,
		exportData,
		prepareImport,
		settingAt,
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
	import SwitchRow from '$lib/settings/SwitchRow.svelte';
	import TopBar from '$lib/settings/TopBar.svelte';
	import '$lib/settings/l11.css';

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
	let undoErase = $state<(() => Promise<void>) | null>(null);
	let fileInput: HTMLInputElement | undefined = $state();

	// « Prévenir en arrière-plan » lives in an L8 extension key: overlaid so that the rows read it.
	const settings = $derived({
		...store.settings,
		session: { ...store.settings.session, notify: sessionNotifyOn(store.events) }
	});
	let shown = $state.raw<ShownReminder[]>([]);
	let syncOk = $state(true);
	/** The setting waiting for the explanation sheet and the system permission. */
	let askFor = $state<SettingKey | null>(null);
	let askOpen = $state(false);
	let blocked = $state(false);
	const starts = $derived(sessionStarts(store.events));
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

	onMount(() => {
		const off = store.attach();
		syncOk = periodicSyncSupported();
		void readShown().then(
			(s) => (shown = s),
			() => {}
		);
		const offTheme = subscribeTheme((m) => (theme = m));
		theme = getTheme();
		return () => {
			off();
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
		undoErase = await eraseAll();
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
		{#each SETTING_GROUPS as group (group.id)}
			<details class="group" data-testid={`group-${group.id}`}>
				<summary data-testid={`group-${group.id}-summary`}>
					<span class="group-label">{group.label}</span>
					<span class="chev"><Icon name="down" size={20} /></span>
				</summary>
				<div class="rows">
					{#each group.rows as row (row.kind === 'theme' || row.kind === 'link' || row.kind === 'data' ? row.id : row.key)}
						{#if row.kind === 'theme'}
							<div class="field">
								<div class="t-small">{row.label}</div>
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
								<div class="t-small">{row.label}</div>
								<Segmented
									label={row.label}
									testid={`set-${row.key}`}
									value={settingAt(settings, row.key) as string | number}
									options={row.options}
									onchange={(v) => pick(row.key, v)}
								/>
							</div>
						{:else if row.kind === 'stepper' && visible(row)}
							<div class="row">
								<div class="grow">{row.label}</div>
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
						{:else if row.kind === 'link'}
							<a class="row link" href={resolve(asRoute(row.href))} data-testid={`link-${row.id}`}>
								<span class="grow">
									{row.label}
									{#if row.id === 'voice-test'}
										<span class="sub" data-testid="learned-count">
											{learned === 0
												? 'Aucun mot appris'
												: learned === 1
													? '1 mot appris'
													: `${learned} mots appris`}
										</span>
									{/if}
								</span>
								<span class="turn"><Icon name="forward" size={20} /></span>
							</a>
						{:else if row.kind === 'data'}
							{#if reminder}
								<div class="field">
									<Banner
										testid="export-reminder"
										actionLabel="Exporter"
										onaction={() => void doExport()}
									>
										Pas de sauvegarde récente. Exporte tes données pour ne rien perdre.
									</Banner>
								</div>
							{/if}
							<button type="button" class="row act" data-testid="export" onclick={doExport}>
								<span class="grow">
									Exporter mes données
									<span class="sub" data-testid="last-export">
										{settings.data.lastExportAt === null
											? 'Jamais exporté'
											: `Dernier export : ${date(settings.data.lastExportAt)}`}
									</span>
								</span>
								<span class="turn"><Icon name="forward" size={20} /></span>
							</button>
							{#if settings.voice.log}
								<button
									type="button"
									class="row act"
									data-testid="export-voice-log"
									onclick={exportVoiceLog}
								>
									<span class="grow">
										Exporter le journal vocal
										<span class="sub">Pour régler la voix</span>
									</span>
									<span class="turn"><Icon name="forward" size={20} /></span>
								</button>
							{/if}
							<button
								type="button"
								class="row act"
								data-testid="import"
								onclick={() => fileInput?.click()}
							>
								<span class="grow">Importer une sauvegarde</span>
								<span class="turn"><Icon name="forward" size={20} /></span>
							</button>
							<input
								bind:this={fileInput}
								type="file"
								accept="application/json,.json"
								hidden
								data-testid="import-file"
								onchange={onFile}
							/>
							<button
								type="button"
								class="row act"
								data-testid="erase"
								onclick={() => (eraseOpen = true)}
							>
								<span class="grow danger">
									Tout effacer
									<span class="sub">Annulable pendant 10 s</span>
								</span>
							</button>
							{#if importError}
								<div class="field">
									<Banner variant="warning" testid="import-error">{importError}</Banner>
								</div>
							{/if}
							{#if message}<p class="t-small msg" role="status" data-testid="data-message">
									{message}
								</p>{/if}
						{/if}
					{/each}
				</div>
			</details>
		{/each}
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

<style>
	details {
		border-bottom: 1px solid var(--line);
	}
	summary {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-height: 56px;
		cursor: pointer;
		list-style: none;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	.chev {
		display: inline-flex;
		color: var(--dust);
		transition: transform var(--d-2) var(--e-out);
	}
	details[open] .chev {
		transform: rotate(180deg);
	}
	.rows {
		padding-bottom: var(--s-3);
	}
	.field {
		padding: var(--s-2) 0 var(--s-3);
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
	.side {
		flex: none;
		width: 190px;
	}
	.link,
	.act {
		width: 100%;
		text-align: left;
		text-decoration: none;
	}
	.grow {
		display: flex;
		flex-direction: column;
	}
	.turn {
		display: inline-flex;
		color: var(--dust);
	}
	.danger {
		color: var(--pr-text);
	}
	.msg {
		padding: var(--s-2) 0;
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
		.chev {
			transition: none;
		}
	}
</style>
