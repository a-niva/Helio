<!--
  Read-only look at a coming session: from Aujourd’hui on a rest or finished day, and from each day
  of Plan. No yellow: nothing starts from here unless the caller offers it.
-->
<script lang="ts">
	import { exerciseById } from '$lib/catalog';
	import { exerciseIcon } from '$lib/catalog/exercise-icon';
	import { Button, ListRow, Sheet, scrollFade } from '$lib/ui';
	import type { TodayRow } from './today';

	let {
		open = $bindable(false),
		kicker,
		title,
		minutes,
		rows,
		actionLabel,
		onaction
	}: {
		open?: boolean;
		kicker: string;
		title: string;
		minutes: number;
		rows: readonly TodayRow[];
		actionLabel?: string;
		onaction?: () => void;
	} = $props();

	function icon(r: TodayRow) {
		const ex = exerciseById(r.exerciseId);
		return ex ? exerciseIcon(ex) : 'dumbbell';
	}
</script>

<Sheet bind:open detent="full" column label={title}>
	<div class="pv" data-testid="preview-sheet">
		<header>
			<div class="t-label">{kicker}</div>
			<h2 class="pv-name">{title}</h2>
			<p class="t-small pv-sum">
				~{minutes}&nbsp;min · {rows.length}&nbsp;exercice{rows.length > 1 ? 's' : ''}
			</p>
		</header>
		<div class="pv-scroll" use:scrollFade={{ axis: 'y' }}>
			{#each rows as r (r.blockId)}
				<ListRow
					icon={icon(r)}
					title={r.name}
					sub={`${r.scheme} · ${r.muscle.toLowerCase()}`}
					value={r.value}
					wrap
					testid="preview-row"
				/>
			{/each}
			<p class="t-small pv-note">Le coach ajuste encore le jour même.</p>
		</div>
		{#if actionLabel && onaction}
			<Button variant="ghost" testid="preview-action" onclick={onaction}>{actionLabel}</Button>
		{/if}
	</div>
</Sheet>

<style>
	.pv {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		gap: var(--s-3);
	}
	.pv-name {
		margin: 0;
		font: var(--t-h1);
		text-transform: uppercase;
		overflow-wrap: anywhere;
	}
	.pv-sum,
	.pv-note {
		color: var(--dust);
	}
	.pv-scroll {
		flex: 1;
		min-height: 0;
		overflow-y: auto;
	}
	.pv-note {
		padding-block: var(--s-3);
	}
</style>
