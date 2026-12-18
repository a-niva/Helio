<script lang="ts">
	import { onDestroy } from 'svelte';
	import { pulseWith } from '$lib/device/haptics';
	import { nearestIndex, niceAxis, placeTip, type RhythmPoint } from '$lib/ui/chart';

	let {
		points,
		baseline,
		usual = null,
		unit = 's',
		label,
		variant = 'hand',
		haptics = false,
		testid = 'rhythm-chart'
	}: {
		points: RhythmPoint[];
		/** Starting pace: the horizontal « rythme constant » line. */
		baseline: number;
		/** Usual profile, already scaled to the starting pace of this set. */
		usual?: { rep: number; y: number }[] | null;
		unit?: string;
		/** Accessible name: what the chart shows. */
		label: string;
		/** `hand`: scrub and bubble, Y ticks. `posed`: read from 1.5 m, bigger marks, no interaction. */
		variant?: 'hand' | 'posed';
		/** Vibrations setting: a `tap` marks each new rep while scrubbing. */
		haptics?: boolean;
		testid?: string;
	} = $props();

	const PULSE_GAP_MS = 80;
	const HIDE_MS = 2000;
	const NBSP = ' ';
	const posed = $derived(variant === 'posed');

	// Geometry per variant (px of the viewBox, which is 1:1 with the screen)
	const G = $derived(
		posed
			? {
					h: 180,
					l: 10,
					r: 10,
					top: 14,
					base: 150,
					dot: 6,
					ring: 3,
					line: 4,
					ref: 2,
					usual: 3,
					fs: 16
				}
			: {
					h: 92,
					l: 34,
					r: 10,
					top: 10,
					base: 72,
					dot: 4,
					ring: 2,
					line: 2,
					ref: 1,
					usual: 1.5,
					fs: 13
				}
	);

	let width = $state(0);
	let tipW = $state(0);
	let tipH = $state(0);
	let active = $state(-1);
	const W = $derived(width || 328);

	const n = $derived(points.length ? points[points.length - 1].rep : 0);
	const hi = $derived(
		Math.max(baseline, ...points.map((p) => p.y), ...(usual ?? []).map((p) => p.y))
	);
	const axis = $derived(niceAxis(0, hi));
	const px = (rep: number) => G.l + ((rep - 1) / Math.max(1, n - 1)) * (W - G.l - G.r);
	const py = (v: number) => G.top + (1 - v / axis.max) * (G.base - G.top);
	const xs = $derived(points.map((p) => px(p.rep)));
	const ys = $derived(points.map((p) => py(p.y)));

	const fmt = (v: number) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');
	const tickText = (t: number) => String(Math.round(t * 100) / 100).replace('.', ',');

	/** Polylines of consecutive points; a segment touching a filled rep is dashed. */
	const segments = $derived.by(() => {
		const out: { d: string; dashed: boolean }[] = [];
		for (let i = 1; i < points.length; i++) {
			const dashed = !!(points[i].filled || points[i - 1].filled);
			const pt = `${xs[i - 1]},${ys[i - 1]} ${xs[i]},${ys[i]}`;
			const last = out[out.length - 1];
			if (last && last.dashed === dashed) last.d += ` ${xs[i]},${ys[i]}`;
			else out.push({ d: pt, dashed });
		}
		return out;
	});
	const usualLine = $derived(
		usual && usual.length > 1 ? usual.map((p) => `${px(p.rep)},${py(p.y)}`).join(' ') : ''
	);

	const xTicks = $derived.by(() => {
		if (n < 2) return [];
		const mid = Math.round((1 + n) / 2);
		const reps = posed || mid === 1 || mid === n ? [1, n] : [1, mid, n];
		return reps.map((r, i) => ({
			x: px(r),
			text: String(r),
			anchor: i === 0 ? 'start' : i === reps.length - 1 ? 'end' : 'middle'
		}));
	});

	/** Direct label: right-aligned, on the side of its line that no mark covers. */
	function place(text: string, lineY: number, obstacles: { x: number; y: number }[]) {
		const w = text.length * G.fs * 0.55;
		const x1 = W - G.r;
		const x0 = x1 - w;
		const candidates = [lineY - 7, lineY + G.fs + 5, lineY - 7 - G.fs - 4, lineY + 2 * G.fs + 9];
		const free = (y: number) =>
			!obstacles.some((o) => o.x > x0 - 6 && o.x < x1 + 6 && o.y > y - G.fs - 5 && o.y < y + 6);
		return { x: x1, y: candidates.find(free) ?? candidates[0] };
	}
	const obstacles = $derived.by(() => {
		const out: { x: number; y: number }[] = [];
		for (let i = 0; i < points.length; i++) {
			out.push({ x: xs[i], y: ys[i] });
			if (i)
				for (let k = 1; k < 8; k++)
					out.push({
						x: xs[i - 1] + ((xs[i] - xs[i - 1]) * k) / 8,
						y: ys[i - 1] + ((ys[i] - ys[i - 1]) * k) / 8
					});
		}
		return out;
	});
	const usualObs = $derived((usual ?? []).map((p) => ({ x: px(p.rep), y: py(p.y) })));
	const refLabel = $derived(place('rythme constant', py(baseline), [...obstacles, ...usualObs]));
	const usualLabel = $derived.by(() => {
		if (!usual || usual.length < 2) return null;
		const u = usual[usual.length - 1];
		const around = [
			...obstacles,
			...[0, 1, 2, 3, 4, 5].map((k) => ({ x: W - G.r - k * 22, y: refLabel.y - G.fs / 2 })),
			{ x: W - G.r, y: py(baseline) }
		];
		const lineObs = usual.map((p) => ({ x: px(p.rep), y: py(p.y) }));
		return place('d’habitude', py(u.y), [...around, ...lineObs.filter((o) => o.x > W / 2)]);
	});

	const sel = $derived(active >= 0 && active < points.length ? points[active] : null);
	const usualAt = (rep: number) => usual?.find((p) => p.rep === rep)?.y ?? null;
	const tip = $derived(
		sel && !posed
			? placeTip({ x: xs[active], y: ys[active], tipW, tipH, width: W, height: G.h, top: 0 })
			: null
	);
	const summary = $derived(
		points.map((p) => `rep ${p.rep}${NBSP}: ${fmt(p.y)}${NBSP}${unit}`).join(', ')
	);

	let timer: ReturnType<typeof setTimeout> | undefined;
	function armHide() {
		clearTimeout(timer);
		timer = setTimeout(() => (active = -1), HIDE_MS);
	}
	onDestroy(() => clearTimeout(timer));

	let lastPulse = -Infinity;
	function select(i: number) {
		clearTimeout(timer);
		if (i === active) return;
		active = i;
		const t = performance.now();
		if (!haptics || t - lastPulse < PULSE_GAP_MS) return;
		lastPulse = t;
		pulseWith(true, 'tap');
	}
	let plot = $state<HTMLDivElement>();
	let down = false;
	function indexAt(clientX: number): number {
		const r = plot!.getBoundingClientRect();
		return nearestIndex(xs, (clientX - r.left) * (r.width ? W / r.width : 1));
	}
	function onpointerdown(e: PointerEvent) {
		if (posed || !points.length || (e.pointerType === 'mouse' && e.button !== 0)) return;
		down = true;
		select(indexAt(e.clientX));
	}
	function onpointermove(e: PointerEvent) {
		if (down) select(indexAt(e.clientX));
	}
	function onpointerup() {
		if (!down) return;
		down = false;
		armHide();
	}
</script>

<div
	class="rc"
	class:rc-posed={posed}
	bind:this={plot}
	bind:clientWidth={width}
	style:height={`${G.h}px`}
	role="img"
	aria-label={label}
	data-testid={testid}
	data-variant={variant}
	{onpointerdown}
	{onpointermove}
	{onpointerup}
	onpointercancel={onpointerup}
>
	<svg class="rc-svg" viewBox="0 0 {W} {G.h}" aria-hidden="true">
		{#if !posed}
			{#each axis.ticks as t, i (t)}
				<line class="rc-grid" x1={G.l} x2={W - G.r} y1={py(t)} y2={py(t)} />
				<text class="rc-tick" x={G.l - 6} y={py(t) + 4} text-anchor="end">
					{tickText(t)}{i === axis.ticks.length - 1 ? `${NBSP}${unit}` : ''}
				</text>
			{/each}
		{/if}
		<line
			class="rc-ref"
			x1={G.l}
			x2={W - G.r}
			y1={py(baseline)}
			y2={py(baseline)}
			stroke-width={G.ref}
			data-testid="rhythm-ref"
		/>
		{#if usualLine}
			<polyline
				class="rc-usual"
				points={usualLine}
				stroke-width={G.usual}
				stroke-dasharray={posed ? '8 8' : '4 4'}
				data-testid="rhythm-usual"
			/>
		{/if}
		<g class="rc-series">
			{#each segments as s, i (i)}
				<polyline
					class="rc-line"
					class:rc-dashed={s.dashed}
					points={s.d}
					stroke-width={G.line}
					stroke-dasharray={s.dashed ? (posed ? '2 9' : '1 6') : undefined}
				/>
			{/each}
			{#each points as p, i (p.rep)}
				<circle
					class="rc-dot"
					class:rc-hollow={p.filled}
					cx={xs[i]}
					cy={ys[i]}
					r={G.dot}
					stroke-width={G.ring}
				/>
			{/each}
		</g>
		<text class="rc-name" x={refLabel.x} y={refLabel.y} text-anchor="end" font-size={G.fs}>
			rythme constant
		</text>
		{#if usualLabel}
			<text
				class="rc-name"
				x={usualLabel.x}
				y={usualLabel.y}
				text-anchor="end"
				font-size={G.fs}
				data-testid="rhythm-usual-label"
			>
				d’habitude
			</text>
		{/if}
		{#each xTicks as t (t.text)}
			<text class="rc-tick" x={t.x} y={G.h - 4} text-anchor={t.anchor} font-size={posed ? 16 : 13}>
				{t.text}
			</text>
		{/each}
		<line class="rc-axis" x1={G.l} x2={W - G.r} y1={G.base} y2={G.base} />
		{#if sel}
			<line class="rc-cursor" x1={xs[active]} x2={xs[active]} y1={G.top - 4} y2={G.base} />
			<circle class="rc-active" cx={xs[active]} cy={ys[active]} r="6" />
		{/if}
	</svg>
	{#if sel && tip}
		<div
			class="rc-tip"
			style:left={`${tip.left}px`}
			style:top={`${tip.top}px`}
			bind:offsetWidth={tipW}
			bind:offsetHeight={tipH}
			data-testid="rhythm-tip"
		>
			<span class="rc-tip-value">+{fmt(sel.y)}<small>{NBSP}{unit}</small></span>
			<span class="rc-tip-line">rep {sel.rep}</span>
			{#if usualAt(sel.rep) !== null}
				<span class="rc-tip-line">d’habitude +{fmt(usualAt(sel.rep)!)}{NBSP}{unit}</span>
			{/if}
		</div>
	{/if}
	<p class="rc-sr">{summary}</p>
</div>

<style>
	.rc {
		position: relative;
		width: 100%;
		touch-action: pan-y;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}
	.rc-svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.rc-grid,
	.rc-axis {
		stroke: var(--line);
		stroke-opacity: 0.5;
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	.rc-posed .rc-axis {
		stroke-opacity: 1;
	}
	/* Reference, not data: visible on pure black yet quieter than the dashed usual profile */
	.rc-ref {
		stroke: var(--dust);
		stroke-opacity: 0.55;
	}
	.rc-usual {
		fill: none;
		stroke: var(--dust);
		stroke-linecap: round;
		animation: rc-fade var(--d-2) var(--e-out) calc(var(--d-4) * 2) backwards;
	}
	.rc-series {
		animation: rc-draw var(--d-4) var(--e-out) var(--d-4) backwards;
	}
	.rc-line {
		fill: none;
		stroke: var(--bone);
		stroke-linejoin: round;
		stroke-linecap: round;
	}
	.rc-dot,
	.rc-active {
		fill: var(--bone);
		stroke: var(--floor);
	}
	.rc-hollow {
		fill: var(--floor);
		stroke: var(--bone);
	}
	.rc-active {
		stroke-width: 2;
	}
	.rc-name,
	.rc-tick {
		fill: var(--dust);
	}
	.rc-name {
		font-family: var(--f-txt);
		font-weight: 500;
		animation: rc-fade var(--d-2) var(--e-out) calc(var(--d-4) * 2) backwards;
	}
	.rc-tick {
		font-family: var(--f-mono);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}
	.rc-cursor {
		stroke: var(--bone);
		stroke-width: 1;
		shape-rendering: crispEdges;
	}
	@keyframes rc-draw {
		from {
			clip-path: inset(-8px 100% -8px -8px);
		}
		to {
			clip-path: inset(-8px -8px -8px -8px);
		}
	}
	@keyframes rc-fade {
		from {
			opacity: 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.rc-series,
		.rc-usual,
		.rc-name {
			animation: none;
		}
	}
	.rc-tip {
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
		white-space: nowrap;
	}
	.rc-tip-value {
		font: var(--t-h2);
		font-variant-numeric: tabular-nums;
		color: var(--bone);
	}
	.rc-tip-value small {
		font: var(--t-small);
		color: var(--dust-on-slab);
	}
	.rc-tip-line {
		font: var(--t-small);
		color: var(--dust-on-slab);
	}
	.rc-sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
</style>
