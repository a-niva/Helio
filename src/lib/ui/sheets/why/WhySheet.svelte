<script lang="ts">
	import { resolve } from '$app/paths';
	import { achievableLoads, exerciseById, loadValueKg } from '$lib/catalog';
	import { fieldValue } from '$lib/coach-view/format';
	import {
		buildWhy,
		findShown,
		overrideEvent,
		resolveEvents,
		type ResolveOutcome
	} from '$lib/coach-view/why';
	import { appendMany, currentSettings } from '$lib/db';
	import { pulseWith } from '$lib/device/haptics';
	import type { Equipment, HelioEvent, Load, Suggestion } from '$lib/domain';
	import { asRoute } from '$lib/settings/nav';
	import Button from '../../Button.svelte';
	import Icon from '../../Icon.svelte';
	import Sheet from '../../Sheet.svelte';
	import Stepper from '../../Stepper.svelte';
	import TextAction from '../../TextAction.svelte';
	import { scrollFade } from '../../scrollFade';

	let {
		open = $bindable(false),
		suggestion,
		exerciseId = null,
		name,
		equipment,
		events,
		canResolve = true,
		inSession = false,
		fallback = '',
		fallbackValue = '',
		onresolve
	}: {
		open?: boolean;
		/** The coach's suggestion; null for a value that has none (shows the fallback text). */
		suggestion: Suggestion | null;
		exerciseId?: string | null;
		name: string;
		equipment: Equipment;
		/** The journal, to know whether the suggestion was shown and whether the exercise is locked. */
		events: readonly HelioEvent[];
		/** False before the session starts: the sheet explains, it does not resolve. */
		canResolve?: boolean;
		/** During an active session the sheet must not lead out of it: no link to the journal. */
		inSession?: boolean;
		fallback?: string;
		fallbackValue?: string;
		/** The host applies the final value to what is on screen (S04 draft). */
		onresolve?: (outcome: ResolveOutcome, value: unknown) => void;
	} = $props();

	const nameOf = (id: string) => exerciseById(id)?.name ?? 'Exercice retiré';
	const view = $derived(suggestion ? buildWhy(suggestion, equipment, nameOf) : null);
	const reliability = $derived(
		!view ? '' : view.confidence >= 4 ? 'élevée' : view.confidence === 3 ? 'moyenne' : 'faible'
	);
	const exId = $derived(exerciseId ?? suggestion?.exerciseId ?? null);
	const locked = $derived.by(() => {
		let v = false;
		for (const e of events)
			if (e.type === 'CoachOverride' && e.payload.exerciseId === exId) v = e.payload.locked;
		return v;
	});
	const resolution = $derived.by(() => {
		let r: ResolveOutcome | null = null;
		for (const e of events)
			if (e.type === 'SuggestionResolved' && e.payload.suggestionId === suggestion?.id)
				r = e.payload.outcome;
		return r;
	});

	let choosing = $state(false);
	let picked = $state.raw<unknown>(null);
	$effect(() => {
		if (!open) {
			choosing = false;
			picked = null;
		}
	});

	const exercise = $derived(exId ? exerciseById(exId) : undefined);
	const loads = $derived(exercise ? achievableLoads(equipment, exercise) : []);
	const loadKgs = $derived(loads.map((l) => loadValueKg(equipment, l)));
	const loadStep = $derived.by(() => {
		let min = Infinity;
		for (let i = 1; i < loadKgs.length; i++) min = Math.min(min, loadKgs[i] - loadKgs[i - 1]);
		return Number.isFinite(min) && min > 0 ? min : 1;
	});
	const loadIdx = $derived.by(() => {
		const cur = (picked ?? suggestion?.value) as Load | undefined;
		if (!cur || typeof cur !== 'object' || !('kind' in cur)) return 0;
		const kg = loadValueKg(equipment, cur);
		let best = 0;
		loadKgs.forEach((v, i) => {
			if (Math.abs(v - kg) < Math.abs(loadKgs[best] - kg)) best = i;
		});
		return best;
	});

	/** Fields that « Choisir moi-même » can step through. */
	const choosable = $derived(
		!!suggestion &&
			((suggestion.field === 'load' && loads.length > 1) ||
				(['reps', 'hold', 'sets', 'rest'] as const).some((f) => f === suggestion.field))
	);
	const numberUnit = $derived(
		suggestion?.field === 'hold' || suggestion?.field === 'rest' ? 's' : undefined
	);
	const numberLabel = $derived(
		{ reps: 'Répétitions', hold: 'Durée', sets: 'Séries', rest: 'Repos' }[
			suggestion?.field as 'reps'
		] ?? 'Valeur'
	);

	function setLoadKg(kg: number) {
		const next =
			loads[Math.min(loads.length - 1, Math.max(0, loadIdx + (kg > loadKgs[loadIdx] ? 1 : -1)))];
		if (next) picked = next;
	}

	async function resolveWith(outcome: ResolveOutcome, value: unknown) {
		if (!suggestion) return;
		if (outcome === 'refused') pulseWith(currentSettings(events).feedback.haptics, 'refused');
		await appendMany(
			resolveEvents(
				$state.snapshot(suggestion),
				outcome,
				$state.snapshot(value),
				!!findShown(events, suggestion.id)
			)
		);
		onresolve?.(outcome, value);
		open = false;
	}

	function startChoosing() {
		picked = suggestion?.value ?? null;
		choosing = true;
	}

	async function toggleLock() {
		if (!exId) return;
		await appendMany([overrideEvent(exId, !locked)]);
		open = false;
	}
</script>

<Sheet bind:open label="Pourquoi ?" title="Pourquoi ?" column>
	<div class="why" data-testid="why-sheet">
		<div class="why-scroll" use:scrollFade={{ axis: 'y' }}>
			<div class="why-label">{name}</div>
			{#if view && suggestion}
				<div class="why-value" data-testid="why-value">{view.value}</div>
				{#if view.previous && view.previous !== view.value}
					<div class="why-prev">avant : {view.previous}</div>
				{/if}
				<p class="why-reason" data-testid="why-reason">{view.reason}</p>

				{#if view.ladder}
					<div class="why-label why-gap">Progression</div>
					<ol class="why-ladder" data-testid="why-ladder">
						{#each view.ladder as c (c.rung)}
							<li
								class="why-rung"
								class:current={c.current}
								aria-current={c.current ? 'step' : undefined}
								data-testid="why-rung"
								data-current={c.current}
							>
								{c.label}
							</li>
						{/each}
					</ol>
				{/if}

				<div class="why-label why-gap">Données utilisées</div>
				<ul class="why-data" data-testid="why-data">
					{#each view.data as d (d.label + d.value)}
						<li>
							<span class="why-d-label">{d.label}</span>
							<span class="why-d-value">{d.value}{d.note ? ` · ${d.note}` : ''}</span>
						</li>
					{/each}
				</ul>

				<div class="why-label why-gap">Fiabilité</div>
				<div
					class="why-conf"
					role="img"
					aria-label={`Fiabilité : ${reliability}`}
					data-testid="why-confidence"
					data-level={view.confidence}
				>
					{#each [1, 2, 3, 4, 5] as n (n)}
						<i class:on={n <= view.confidence}></i>
					{/each}
					<span class="why-d-value">{reliability}</span>
				</div>
			{:else}
				{#if fallbackValue}<div class="why-value" data-testid="why-value">{fallbackValue}</div>{/if}
				<p class="why-reason" data-testid="why-reason">{fallback}</p>
			{/if}

			<div class="why-rows">
				{#if !inSession}
					<a
						class="why-row"
						href={resolve(asRoute('/journal-coach'))}
						data-testid="why-journal"
						onclick={() => (open = false)}
					>
						<span>Journal du coach</span><Icon name="forward" size={20} />
					</a>
				{/if}
				{#if exId}
					<button type="button" class="why-row" data-testid="why-lock" onclick={toggleLock}>
						<span>{locked ? 'Rétablir les ajustements' : 'Ne plus ajuster cet exercice'}</span>
						<Icon name={locked ? 'check' : 'close'} size={20} />
					</button>
				{/if}
			</div>
		</div>
		{#if view && suggestion && canResolve}
			<div class="why-dock" data-testid="why-dock">
				{#if canResolve}
					{#if choosing}
						<div class="why-choose" data-testid="why-choose">
							{#if suggestion.field === 'load'}
								<Stepper
									label="Charge"
									unit="kg"
									bind:value={() => loadKgs[loadIdx], setLoadKg}
									step={loadStep}
									min={loadKgs[0]}
									max={loadKgs[loadKgs.length - 1]}
									decLabel="Moins de charge"
									incLabel="Plus de charge"
								/>
							{:else}
								<Stepper
									label={numberLabel}
									unit={numberUnit}
									bind:value={() => (picked as number) ?? 0, (v) => (picked = v)}
									min={suggestion.field === 'sets' ? 1 : 0}
									max={suggestion.field === 'reps' ? 99 : 999}
									decLabel={`Moins : ${numberLabel}`}
									incLabel={`Plus : ${numberLabel}`}
								/>
							{/if}
						</div>
						<div class="why-actions">
							<Button
								size="xl"
								testid="why-choose-ok"
								onclick={() => resolveWith('modified', picked)}
							>
								Valider
							</Button>
						</div>
					{:else}
						<div class="why-actions">
							<Button
								size="xl"
								testid="why-accept"
								onclick={() => resolveWith('accepted', suggestion.value)}
							>
								Accepter
							</Button>
							{#if suggestion.previous !== null && suggestion.previous !== undefined && fieldValue(suggestion.field, suggestion.previous, equipment, nameOf)}
								<Button
									variant="ghost"
									testid="why-keep"
									onclick={() => resolveWith('refused', suggestion.previous)}
								>
									Garder {view.previous}
								</Button>
							{/if}
							{#if choosable}
								<TextAction
									label="Choisir moi-même"
									testid="why-choose-open"
									onclick={startChoosing}
								/>
							{/if}
						</div>
					{/if}
					{#if resolution}
						<p class="why-state" data-testid="why-resolution" data-outcome={resolution}>
							{resolution === 'accepted'
								? 'Accepté.'
								: resolution === 'modified'
									? 'Modifié par toi.'
									: 'Ancienne valeur gardée.'}
						</p>
					{/if}
				{/if}
			</div>
		{/if}
	</div>
</Sheet>

<style>
	.why {
		flex: 1;
		min-height: 0;
		display: flex;
		flex-direction: column;
	}
	.why-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		scrollbar-width: none;
	}
	.why-dock {
		flex: none;
		padding-top: var(--s-3);
		border-top: 1px solid var(--line);
		max-height: 60%;
		overflow-y: auto;
	}
	.why-dock .why-choose,
	.why-dock .why-actions {
		margin-top: 0;
	}
	.why-dock .why-actions + .why-state,
	.why-dock .why-choose + .why-actions {
		margin-top: var(--s-3);
	}
	.why-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
	}
	.why-gap {
		margin-top: var(--s-5);
	}
	.why-value {
		margin-top: var(--s-2);
		font: var(--t-h1);
		text-transform: uppercase;
		color: var(--coach);
		font-variant-numeric: tabular-nums;
	}
	.why-prev {
		font: var(--t-small);
		color: var(--dust-on-slab);
		margin-top: var(--s-1);
	}
	.why-reason {
		font: var(--t-body);
		margin-top: var(--s-3);
	}
	.why-ladder {
		display: flex;
		gap: var(--s-1);
		margin-top: var(--s-2);
		padding: 0;
		list-style: none;
	}
	.why-rung {
		flex: 1;
		min-width: 0;
		min-height: 40px;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: var(--s-1);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		font: var(--t-label);
		color: var(--dust-on-slab);
	}
	.why-rung.current {
		background: var(--current);
		border-color: var(--current);
		color: var(--on-current);
	}
	.why-data {
		margin: var(--s-2) 0 0;
		padding: 0;
		list-style: none;
	}
	/* R11: the date is a label above, the values are a plain Archivo line, left-aligned */
	.why-data li {
		display: flex;
		flex-direction: column;
		gap: var(--s-1);
		padding: var(--s-2) 0;
		border-bottom: 1px solid var(--line);
	}
	.why-d-label {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
	}
	.why-d-value {
		font: var(--t-body);
		text-align: left;
	}
	.why-conf {
		display: flex;
		align-items: center;
		gap: var(--s-1);
		margin-top: var(--s-2);
	}
	.why-conf i {
		width: var(--s-6);
		height: var(--s-2);
		border: 2px solid var(--outline);
		border-radius: var(--r-1);
	}
	.why-conf i.on {
		background: var(--bone);
		border-color: var(--bone);
	}
	.why-conf .why-d-value {
		margin-left: var(--s-2);
	}
	.why-choose {
		margin-top: var(--s-5);
	}
	.why-actions {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
		margin-top: var(--s-5);
	}
	.why-actions > :global(.ta-root) {
		align-self: center;
		margin: 0;
	}
	.why-state {
		font: var(--t-small);
		color: var(--dust-on-slab);
		margin-top: var(--s-3);
	}
	.why-rows {
		margin-top: var(--s-5);
		border-top: 1px solid var(--line);
	}
	.why-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		min-height: 48px;
		border-bottom: 1px solid var(--line);
		font: var(--t-body);
		color: var(--bone);
		text-align: left;
		text-decoration: none;
	}
</style>
