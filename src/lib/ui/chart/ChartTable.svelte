<script lang="ts" module>
	export interface TableHeader {
		label: string;
		/** Right-aligned, tabular figures. */
		num?: boolean;
	}
	export interface TableRow {
		key: string;
		cells: string[];
		/** Adds the record diamond (and its text for screen readers) to the first cell. */
		record?: boolean;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		caption,
		headers,
		rows,
		testid = 'chart',
		children
	}: {
		/** Accessible name of the table. */
		caption: string;
		headers: TableHeader[];
		rows: TableRow[];
		/** `${testid}-table` and `${testid}-toggle`. */
		testid?: string;
		/** The chart itself, shown unless the table is. */
		children: Snippet;
	} = $props();

	let table = $state(false);
</script>

<div class="ct">
	{#if table}
		<table class="ct-table" data-testid={`${testid}-table`}>
			<caption class="ct-sr">{caption}</caption>
			<thead>
				<tr>
					{#each headers as h (h.label)}
						<th scope="col" class:num={h.num}>{h.label}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as r (r.key)}
					<tr>
						{#each r.cells as c, i (i)}
							<td
								class:num={headers[i]?.num}
								class:dim={i === r.cells.length - 1 && !headers[i]?.num}
							>
								{c}{#if i === 0 && r.record}<span class="ct-rec">
										&nbsp;◆<span class="ct-sr"> record</span>
									</span>{/if}
							</td>
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		{@render children()}
	{/if}
	<button
		type="button"
		class="ct-toggle"
		aria-pressed={table}
		data-testid={`${testid}-toggle`}
		onclick={() => (table = !table)}
	>
		{table ? 'Voir le graphique' : 'Voir en tableau'}
	</button>
</div>

<style>
	.ct {
		display: grid;
		gap: var(--s-2);
		min-width: 0;
	}
	.ct-toggle {
		justify-self: start;
		min-height: var(--hit-min);
		font: var(--t-small);
		font-weight: 600;
		color: var(--bone);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.ct-toggle:focus-visible {
		outline: 2px solid var(--coach);
		outline-offset: 2px;
	}
	.ct-table {
		width: 100%;
		border-collapse: collapse;
	}
	.ct-table th {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		text-align: left;
		padding: var(--s-1) var(--s-2) var(--s-1) 0;
	}
	.ct-table td {
		font: var(--t-small);
		padding: var(--s-2) var(--s-2) var(--s-2) 0;
		border-top: 1px solid var(--line);
		vertical-align: top;
	}
	.ct-table .num {
		text-align: right;
		font-family: var(--f-mono);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.ct-table td.dim {
		color: var(--dust);
	}
	.ct-rec {
		color: var(--pr-text);
	}
	.ct-sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
