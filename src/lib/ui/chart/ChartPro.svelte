<script lang="ts">
	import { pulseWith } from '$lib/device/haptics';
	import { formatNumber } from '$lib/ui/format';
	import {
		bestPointIndex,
		diamondPath,
		linearTrend,
		markerIndices,
		monthTicks,
		nearestIndex,
		niceAxis,
		pauseText,
		placeTip,
		splitOnPause,
		stepIndex,
		weekBands,
		type ChartProPoint
	} from '$lib/ui/chart';

	let {
		points,
		unit,
		label,
		haptics = false,
		diamonds = 'best',
		onopen,
		fadeKey = '',
		deloadWeeks = [],
		testid = 'chart-pro'
	}: {
		/** Chronological points of one series. */
		points: ChartProPoint[];
		/** Unit of y ("kg", "reps", "s"). */
		unit: string;
		/** Accessible name: what the curve shows. */
		label: string;
		/** Vibrations setting: a `tap` marks each new point while scrubbing. */
		haptics?: boolean;
		/** Red diamonds on the best point only, or on every record. */
		diamonds?: 'best' | 'records';
		/** Tap on the selected point, or Enter: opens what the point stands for. */
		onopen?: (p: ChartProPoint) => void;
		/** Changing it cross-fades the plot (period chips). */
		fadeKey?: string;
		/** Monday of each accepted deload week: drawn as a quiet full-height band behind the curve. */
		deloadWeeks?: readonly number[];
		testid?: string;
	} = $props();

	const H = 220;
	const TOP = 24;
	const BOTTOM = 28;
	const INSET = 8;
	const PULSE_GAP_MS = 80;
	const CHAR_W = 8;
	/** Past ten weeks the X axis switches from dates to one tick per month. */
	const LONG_MS = 70 * 86_400_000;
	const NBSP = ' ';

	let width = $state(0);
	let tipW = $state(0);
	let tipH = $state(0);
	let active = $state(-1);
	let table = $state(false);

	const W = $derived(width || 340);
	const n = $derived(points.length);
	const fmt = (y: number) => formatNumber(y);
	const last = $derived(points[n - 1]);
	const lastText = $derived(last ? fmt(last.y) : '');
	const R = $derived(INSET + 6 + lastText.length * CHAR_W);
	const base = H - BOTTOM;

	const axis = $derived.by(() => {
		if (n === 0) return niceAxis(0, 1);
		let lo = Infinity;
		let hi = -Infinity;
		for (const p of points) {
			lo = Math.min(lo, p.y, p.low ?? p.y);
			hi = Math.max(hi, p.y, p.high ?? p.y);
		}
		return niceAxis(lo, hi);
	});
	const t0 = $derived(points[0]?.at ?? 0);
	const t1 = $derived(last?.at ?? 1);
	const px = (at: number) =>
		t1 === t0 ? (INSET + W - R) / 2 : INSET + ((at - t0) / (t1 - t0)) * (W - R - INSET);
	const py = (y: number) => base - ((y - axis.min) / (axis.max - axis.min || 1)) * (base - TOP);

	const xs = $derived(points.map((p) => px(p.at)));
	const ys = $derived(points.map((p) => py(p.y)));
	const best = $derived(bestPointIndex(points.map((p) => p.y)));
	// A pause of more than two weeks cuts the line: one polyline per run, no joining segment.
	const split = $derived(splitOnPause(points.map((p) => p.at)));
	const runs = $derived(
		split.segments
			.filter(([a, b]) => b > a)
			.map(([a, b]) => {
				const pts = xs.slice(a, b + 1).map((x, k) => `${x},${ys[a + k]}`);
				return {
					a,
					b,
					line: pts.join(' '),
					area: `${xs[a]},${base} ${pts.join(' ')} ${xs[b]},${base}`
				};
			})
	);
	const hasBand = $derived(
		n > 1 && points.some((p) => p.low !== undefined && p.high !== undefined && p.high > p.low)
	);
	const bands = $derived(
		hasBand
			? runs.map((r) => {
					const idx = Array.from({ length: r.b - r.a + 1 }, (_, k) => r.a + k);
					return [
						...idx.map((i) => `${xs[i]},${py(points[i].high ?? points[i].y)}`),
						...idx.map((i) => `${xs[i]},${py(points[i].low ?? points[i].y)}`).reverse()
					].join(' ');
				})
			: []
	);
	const deloadBands = $derived(
		n > 1
			? weekBands(deloadWeeks, t0, t1)
					.map((b) => ({ x: px(b.from), w: px(b.to) - px(b.from) }))
					.filter((b) => b.w >= 1)
			: []
	);
	const MIN_BAND_LABEL = 40;
	const trend = $derived(linearTrend(points));
	// a run of one point has no line: it keeps its dot even on a dense series
	const lone = $derived(split.segments.filter(([a, b]) => a === b).map(([a]) => a));
	const dots = $derived(markerIndices(n, [n - 1, best, ...lone]));
	const red = $derived(
		diamonds === 'records'
			? points.flatMap((p, i) => (p.record ? [i] : []))
			: best >= 0 && n > 1
				? [best]
				: []
	);
	const redSet = $derived(new Set(red));
	const xLabels = $derived.by(() => {
		if (n === 0) return [];
		if (n === 1) return [{ x: xs[0], text: points[0].date, anchor: 'middle' }];
		if (t1 - t0 > LONG_MS)
			return monthTicks(t0, t1, px, { minX: 0, maxX: W - R + 4 }).map((m) => ({
				x: m.x,
				text: m.text,
				anchor: 'middle'
			}));
		const out = [
			{ x: xs[0], text: points[0].date, anchor: 'start' },
			{ x: xs[n - 1], text: last.date, anchor: 'end' }
		];
		const mid = nearestIndex(
			points.map((p) => p.at),
			(t0 + t1) / 2
		);
		const mx = xs[mid];
		if (mid > 0 && mid < n - 1 && mx - xs[0] > 72 && xs[n - 1] - mx > 72)
			out.splice(1, 0, { x: mx, text: points[mid].date, anchor: 'middle' });
		return out;
	});

	const sel = $derived(active >= 0 && active < n ? points[active] : null);
	const pause = $derived(
		sel && split.pauses.has(active) ? pauseText(split.pauses.get(active)!) : ''
	);
	const tip = $derived(
		sel ? placeTip({ x: xs[active], y: ys[active], tipW, tipH, width: W, height: H, top: 0 }) : null
	);
	const valueText = (p: ChartProPoint) => `${fmt(p.y)}${NBSP}${unit}`;
	const readout = $derived(
		sel
			? [
					`${sel.date}${NBSP}: ${valueText(sel)}`,
					pause || null,
					sel.detail,
					sel.coach,
					sel.record ? 'record' : null
				]
					.filter(Boolean)
					.join(', ')
			: ''
	);

	// Out-of-range selection after a period change: start over.
	$effect(() => {
		if (active >= n) active = -1;
	});

	let lastPulse = -Infinity;
	function select(i: number, felt: boolean) {
		if (i === active) return;
		active = i;
		if (!felt || !haptics) return;
		const t = performance.now();
		if (t - lastPulse < PULSE_GAP_MS) return;
		lastPulse = t;
		pulseWith(true, 'tap');
	}

	let plot = $state<HTMLDivElement>();
	let down: { x: number; idx: number; moved: boolean } | null = null;

	function indexAt(clientX: number): number {
		const r = plot!.getBoundingClientRect();
		const scale = r.width ? W / r.width : 1;
		return nearestIndex(xs, (clientX - r.left) * scale);
	}
	function onpointerdown(e: PointerEvent) {
		if (n === 0 || (e.pointerType === 'mouse' && e.button !== 0)) return;
		down = { x: e.clientX, idx: active, moved: false };
		select(indexAt(e.clientX), true);
	}
	function onpointermove(e: PointerEvent) {
		if (n === 0) return;
		if (down) {
			if (Math.abs(e.clientX - down.x) > 6) down.moved = true;
			select(indexAt(e.clientX), true);
		} else if (e.pointerType === 'mouse') select(indexAt(e.clientX), false);
	}
	function onpointerup() {
		const d = down;
		down = null;
		if (d && !d.moved && d.idx === active && sel && onopen) onopen(sel);
	}
	function onpointerleave(e: PointerEvent) {
		if (e.pointerType === 'mouse' && !down && document.activeElement !== plot) active = -1;
	}
	function onkeydown(e: KeyboardEvent) {
		const next = stepIndex(active, n, e.key);
		if (next !== null) {
			e.preventDefault();
			select(next, false);
		} else if (e.key === 'Escape' && active >= 0) {
			e.preventDefault();
			active = -1;
		} else if (e.key === 'Enter' && sel && onopen) {
			e.preventDefault();
			onopen(sel);
		}
	}
</script>

<div class="cp" data-testid={`${testid}-root`}>
	{#if n === 0}
		<p class="cp-empty" data-testid={`${testid}-empty`}>Aucune séance sur cette période.</p>
	{:else if n === 1}
		<div class="cp-single" data-testid={`${testid}-single`}>
			<span class="cp-single-value">{fmt(points[0].y)}<small>{NBSP}{unit}</small></span>
			<span class="cp-date">{points[0].date}</span>
			<p class="cp-empty">Encore une séance pour voir une courbe.</p>
		</div>
	{:else if table}
		<table class="cp-table" data-testid={`${testid}-table`}>
			<caption class="cp-sr">{label}</caption>
			<thead>
				<tr>
					<th scope="col">Date</th>
					<th scope="col" class="num">{unit}</th>
					{#if hasBand}<th scope="col" class="num">Habituel</th>{/if}
					<th scope="col">Séance</th>
				</tr>
			</thead>
			<tbody>
				{#each points as p (p.id)}
					<tr>
						<td>
							{p.date}{#if p.record}<span class="cp-rec">{NBSP}◆</span>{/if}
						</td>
						<td class="num">{fmt(p.y)}</td>
						{#if hasBand}
							<td class="num">{fmt(p.low ?? p.y)}–{fmt(p.high ?? p.y)}</td>
						{/if}
						<td class="cp-detail">{p.detail ?? ''}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	{:else}
		<div
			class="cp-plot"
			bind:this={plot}
			bind:clientWidth={width}
			role="slider"
			tabindex="0"
			aria-label={`${label}. Glisse ou utilise les flèches pour lire chaque séance.`}
			aria-valuemin={1}
			aria-valuemax={n}
			aria-valuenow={active >= 0 ? active + 1 : n}
			aria-valuetext={readout || `${n}${NBSP}séances`}
			data-testid={`${testid}-plot`}
			{onpointerdown}
			{onpointermove}
			{onpointerup}
			onpointercancel={() => (down = null)}
			{onpointerleave}
			{onkeydown}
		>
			{#key fadeKey}
				<svg class="cp-svg" viewBox="0 0 {W} {H}" aria-hidden="true" data-testid={testid}>
					{#each axis.ticks as t, i (t)}
						<line class="cp-grid" x1="0" x2={W} y1={py(t)} y2={py(t)} />
						<text class="cp-tick" x="0" y={py(t) - 6}>
							{fmt(t)}{i === axis.ticks.length - 1 ? `${NBSP}${unit}` : ''}
						</text>
					{/each}
					{#each deloadBands as b (b.x)}
						<rect
							class="cp-deload"
							x={b.x}
							y={TOP - 8}
							width={b.w}
							height={base - TOP + 8}
							data-testid="chart-deload"
						/>
						{#if b.w >= MIN_BAND_LABEL}
							<text class="cp-deload-lab" x={b.x + b.w / 2} y={TOP - 12} text-anchor="middle">
								ALLÈGEMENT
							</text>
						{/if}
					{/each}
					{#if hasBand}
						{#each bands as b, k (k)}
							<polygon
								class="cp-band"
								points={b}
								data-testid={k === 0 ? 'chart-band' : undefined}
							/>
						{/each}
					{/if}
					{#each runs as r (r.a)}
						<polygon class="cp-area" points={r.area} />
					{/each}
					{#if trend}
						<line
							class="cp-trend"
							x1={px(trend.x0)}
							y1={py(trend.y0)}
							x2={px(trend.x1)}
							y2={py(trend.y1)}
							data-testid="chart-trend"
						/>
					{/if}
					{#each runs as r (r.a)}
						<polyline class="cp-line" points={r.line} />
					{/each}
					{#each dots as i (i)}
						{#if !redSet.has(i)}
							<circle class="cp-dot" cx={xs[i]} cy={ys[i]} r="4" />
						{/if}
					{/each}
					{#each red as i (i)}
						<path class="cp-best" d={diamondPath(xs[i], ys[i], 6)} data-testid="chart-record" />
					{/each}
					<text class="cp-last" x={xs[n - 1] + INSET + 2} y={ys[n - 1] + 5}>{lastText}</text>
					{#each xLabels as l (`${l.x}-${l.text}`)}
						<text class="cp-tick" x={l.x} y={H - 6} text-anchor={l.anchor}>{l.text}</text>
					{/each}
					{#if sel}
						<line class="cp-cursor" x1={xs[active]} x2={xs[active]} y1={TOP - 8} y2={base} />
						<circle
							class="cp-active"
							class:red={redSet.has(active)}
							cx={xs[active]}
							cy={ys[active]}
							r="6"
							data-testid="chart-active"
						/>
					{/if}
				</svg>
			{/key}
			{#if sel && tip}
				<div
					class="cp-tip"
					style:left={`${tip.left}px`}
					style:top={`${tip.top}px`}
					bind:offsetWidth={tipW}
					bind:offsetHeight={tipH}
					data-testid={`${testid}-tip`}
				>
					<span class="cp-tip-value">{fmt(sel.y)}<small>{NBSP}{unit}</small></span>
					<span class="cp-date">
						{sel.date}{#if sel.record}<span class="cp-rec"> {NBSP}◆{NBSP}record</span>{/if}
					</span>
					{#if pause}<span class="cp-tip-pause">{pause}</span>{/if}
					{#if sel.detail}<span class="cp-tip-detail">{sel.detail}</span>{/if}
					{#if sel.coach}
						<span class="cp-tip-coach" data-testid={`${testid}-tip-coach`}>
							<i class="cp-tip-pastille" aria-hidden="true"></i>{sel.coach}
						</span>
					{/if}
				</div>
			{/if}
		</div>
		<p class="cp-keys">
			{#if red.length}
				<span class="cp-key">
					<svg viewBox="0 0 12 12" aria-hidden="true">
						<path class="cp-best" d={diamondPath(6, 6, 5)} />
					</svg>{diamonds === 'records' ? 'record' : 'meilleure'}
				</span>
			{/if}
			{#if deloadBands.length}
				<span class="cp-key">
					<svg viewBox="0 0 16 12" aria-hidden="true">
						<rect class="cp-deload" x="0" y="0" width="16" height="12" />
					</svg>allègement
				</span>
			{/if}
			{#if hasBand}
				<span class="cp-key">
					<svg viewBox="0 0 16 12" aria-hidden="true">
						<rect class="cp-band" x="0" y="2" width="16" height="8" />
					</svg>variation habituelle
				</span>
			{/if}
			{#if trend}
				<span class="cp-key">
					<svg viewBox="0 0 16 12" aria-hidden="true">
						<line class="cp-trend" x1="0" y1="6" x2="16" y2="6" />
					</svg>tendance 4&nbsp;sem.
				</span>
			{/if}
		</p>
	{/if}
	<p class="cp-sr" aria-live="polite" data-testid={`${testid}-live`}>{readout}</p>
	{#if n > 1}
		<button
			type="button"
			class="cp-toggle"
			aria-pressed={table}
			data-testid={`${testid}-toggle`}
			onclick={() => (table = !table)}
		>
			{table ? 'Voir le graphique' : 'Voir en tableau'}
		</button>
	{/if}
</div>

<style>
	.cp {
		display: grid;
		gap: var(--s-2);
		min-width: 0;
	}
	.cp-plot {
		position: relative;
		height: 220px;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
		cursor: crosshair;
		border-radius: var(--r-1);
	}
	.cp-plot:focus-visible {
		outline: 2px solid var(--coach);
		outline-offset: 4px;
	}
	.cp-svg {
		display: block;
		width: 100%;
		height: 220px;
		overflow: visible;
		animation: cp-in var(--d-3) var(--e-out);
	}
	@keyframes cp-in {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.cp-svg {
			animation: none;
		}
	}
	.cp-grid {
		stroke: var(--line);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.cp-tick,
	.cp-last {
		font: var(--t-label);
		font-variant-numeric: tabular-nums;
		fill: var(--dust);
	}
	.cp-last {
		fill: var(--bone);
	}
	.cp-band {
		fill: color-mix(in srgb, var(--coach) 14%, transparent);
	}
	.cp-deload {
		fill: var(--slab-2);
	}
	.cp-deload-lab {
		font: var(--t-label);
		font-size: 12px;
		letter-spacing: var(--t-label-tracking);
		fill: var(--dust);
	}
	.cp-area {
		fill: color-mix(in srgb, var(--bone) 10%, transparent);
	}
	.cp-line {
		fill: none;
		stroke: var(--bone);
		stroke-width: 2;
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.cp-trend {
		stroke: var(--dust);
		stroke-width: 1.5;
		stroke-dasharray: 4 4;
		stroke-linecap: round;
	}
	.cp-dot,
	.cp-active {
		fill: var(--bone);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.cp-active.red {
		fill: var(--pr);
	}
	.cp-best {
		fill: var(--pr);
		stroke: var(--floor);
		stroke-width: 2;
	}
	.cp-cursor {
		stroke: var(--bone);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.cp-tip {
		position: absolute;
		z-index: 1;
		display: grid;
		gap: 2px;
		max-width: 200px;
		padding: var(--s-2) var(--s-3);
		background: var(--slab);
		border: 1px solid var(--line);
		border-radius: var(--r-1);
		pointer-events: none;
	}
	.cp-tip-value,
	.cp-single-value {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
	}
	.cp-single-value {
		font: var(--t-ctx);
	}
	.cp-tip-value small,
	.cp-single-value small {
		font: var(--t-small);
		color: var(--dust);
	}
	.cp-date {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust-on-slab);
	}
	.cp-rec {
		color: var(--pr-text);
	}
	.cp-tip-pause {
		font: var(--t-small);
		color: var(--dust-on-slab);
	}
	.cp-tip-coach {
		display: flex;
		align-items: center;
		gap: var(--s-2);
		font: var(--t-small);
		color: var(--bone);
	}
	.cp-tip-pastille {
		flex: none;
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--coach);
	}
	.cp-tip-detail {
		font: var(--t-small);
		color: var(--bone);
	}
	.cp-keys {
		display: flex;
		flex-wrap: wrap;
		gap: var(--s-1) var(--s-4);
		font: var(--t-small);
		color: var(--dust);
	}
	.cp-key {
		display: inline-flex;
		align-items: center;
		gap: var(--s-2);
	}
	.cp-key svg {
		width: 16px;
		height: 12px;
	}
	.cp-single {
		display: grid;
		gap: var(--s-1);
		padding: var(--s-4) 0;
	}
	.cp-empty {
		font: var(--t-small);
		color: var(--dust);
	}
	.cp-toggle {
		justify-self: start;
		min-height: var(--hit-min);
		font: var(--t-small);
		font-weight: 600;
		color: var(--bone);
		text-decoration: underline;
		text-underline-offset: 4px;
	}
	.cp-toggle:focus-visible {
		outline: 2px solid var(--coach);
		outline-offset: 2px;
	}
	.cp-table {
		width: 100%;
		border-collapse: collapse;
	}
	.cp-table th {
		font: var(--t-label);
		letter-spacing: var(--t-label-tracking);
		text-transform: uppercase;
		color: var(--dust);
		text-align: left;
		padding: var(--s-1) var(--s-2) var(--s-1) 0;
	}
	.cp-table td {
		font: var(--t-small);
		padding: var(--s-2) var(--s-2) var(--s-2) 0;
		border-top: 1px solid var(--line);
		vertical-align: top;
	}
	.cp-table .num {
		text-align: right;
		font-family: var(--f-mono);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.cp-detail {
		color: var(--dust);
	}
	.cp-sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
