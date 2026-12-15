<script lang="ts">
	import type { Muscle } from '$lib/domain';
	import { MUSCLE_LABEL } from '$lib/coach/zones';

	let { levels }: { levels: Record<Muscle, 0 | 1 | 2> } = $props();

	type Part = { m: Muscle | null; x: number; y: number; w: number; h: number };
	// Front (left figure) and back (right figure), drawn as blocks (spec/08 « carte de récupération »).
	const FRONT: Part[] = [
		{ m: null, x: 20, y: 0, w: 12, h: 12 },
		{ m: 'shoulders', x: 8, y: 16, w: 8, h: 8 },
		{ m: 'shoulders', x: 36, y: 16, w: 8, h: 8 },
		{ m: 'chest', x: 17, y: 16, w: 18, h: 12 },
		{ m: 'biceps', x: 6, y: 26, w: 7, h: 16 },
		{ m: 'biceps', x: 39, y: 26, w: 7, h: 16 },
		{ m: 'core', x: 19, y: 31, w: 14, h: 17 },
		{ m: 'quads', x: 14, y: 52, w: 11, h: 26 },
		{ m: 'quads', x: 27, y: 52, w: 11, h: 26 },
		{ m: null, x: 15, y: 82, w: 9, h: 20 },
		{ m: null, x: 28, y: 82, w: 9, h: 20 }
	];
	const BACK: Part[] = [
		{ m: null, x: 20, y: 0, w: 12, h: 12 },
		{ m: 'shoulders', x: 8, y: 16, w: 8, h: 8 },
		{ m: 'shoulders', x: 36, y: 16, w: 8, h: 8 },
		{ m: 'back', x: 15, y: 16, w: 22, h: 24 },
		{ m: 'triceps', x: 6, y: 26, w: 7, h: 16 },
		{ m: 'triceps', x: 39, y: 26, w: 7, h: 16 },
		{ m: 'glutes_hams', x: 15, y: 42, w: 22, h: 18 },
		{ m: 'glutes_hams', x: 14, y: 62, w: 11, h: 18 },
		{ m: 'glutes_hams', x: 27, y: 62, w: 11, h: 18 },
		{ m: null, x: 15, y: 82, w: 9, h: 20 },
		{ m: null, x: 28, y: 82, w: 9, h: 20 }
	];

	const lvl = (m: Muscle | null) => (m === null ? 0 : levels[m]);
	const tired = $derived(
		(Object.keys(levels) as Muscle[]).filter((m) => levels[m] > 0).map((m) => MUSCLE_LABEL[m])
	);
	const label = $derived(
		tired.length ? `Récupération : ${tired.join(', ')} en cours` : 'Récupération : tout est prêt'
	);
</script>

<svg
	width="96"
	height="88"
	viewBox="0 0 112 104"
	role="img"
	aria-label={label}
	data-testid="recovery-figure"
>
	<defs>
		<pattern
			id="recov-hatch"
			width="5"
			height="5"
			patternUnits="userSpaceOnUse"
			patternTransform="rotate(45)"
		>
			<rect width="2" height="5" fill="var(--dust)" />
		</pattern>
	</defs>
	{#each [FRONT, BACK] as side, s (s)}
		<g transform={`translate(${s * 58 + 2},0)`}>
			{#each side as p, i (i)}
				<rect class={`r${lvl(p.m)}`} x={p.x} y={p.y} width={p.w} height={p.h} />
			{/each}
		</g>
	{/each}
</svg>

<style>
	svg {
		flex: none;
	}
	.r0 {
		fill: var(--recov-0);
	}
	.r1 {
		fill: var(--bone);
		fill-opacity: 0.45;
	}
	.r2 {
		fill: url(#recov-hatch);
	}
</style>
