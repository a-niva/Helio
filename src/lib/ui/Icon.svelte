<script lang="ts" module>
	import { MDI_ICONS, type MdiIconName } from './icons-mdi';
	export const ICONS = {
		pause: 'M8 5v14M16 5v14',
		play: 'M7 4l13 8-13 8z',
		check: 'M4 12.5l5 5L20 6.5',
		more: 'M4 11h2v2H4zM11 11h2v2h-2zM18 11h2v2h-2z',
		close: 'M5 5l14 14M19 5L5 19',
		plus: 'M12 5v14M5 12h14',
		minus: 'M5 12h14',
		drag: 'M5 8h14M5 12h14M5 16h14',
		back: 'M15 4l-8 8 8 8',
		forward: 'M9 4l8 8-8 8',
		down: 'M4 9l8 8 8-8',
		info: 'M12 11v6M12 7.5v.01M3 3h18v18H3z',
		alert: 'M12 3l10 18H2zM12 10v5M12 17.5v.01',
		mic: 'M12 3v11M8 7v4a4 4 0 0 0 8 0V7a4 4 0 0 0-8 0M5 11a7 7 0 0 0 14 0M12 18v3',
		'mic-off': 'M12 3v11M8 7v4a4 4 0 0 0 8 0V7a4 4 0 0 0-8 0M5 11a7 7 0 0 0 14 0M12 18v3M3 3l18 18',
		diamond: 'M12 3l9 9-9 9-9-9z',
		square: 'M4 4h16v16H4z',
		record: 'M12 3l2.6 6 6.4.6-4.9 4.2 1.5 6.2L12 16.7 6.4 20l1.5-6.2L3 9.6 9.4 9z'
	} as const;
	/** Line glyphs (stroke) plus filled pictograms from MDI. */
	export type IconName = keyof typeof ICONS | MdiIconName;
	const isMdi = (n: IconName): n is MdiIconName => n in MDI_ICONS;
</script>

<script lang="ts">
	let {
		name,
		size = 24,
		label,
		filled = false
	}: { name: IconName; size?: number; label?: string; filled?: boolean } = $props();
</script>

<svg
	class="icon"
	class:filled
	class:mdi={isMdi(name)}
	viewBox="0 0 24 24"
	width={size}
	height={size}
	role={label ? 'img' : undefined}
	aria-label={label}
	aria-hidden={label ? undefined : 'true'}
	data-icon={name}
>
	<path d={isMdi(name) ? MDI_ICONS[name] : ICONS[name]} />
</svg>

<style>
	.icon {
		flex: none;
		stroke: currentColor;
		stroke-width: 2;
		fill: none;
		stroke-linecap: square;
		stroke-linejoin: miter;
	}
	.icon.mdi {
		stroke: none;
		fill: currentColor;
	}
	.icon.filled {
		fill: currentColor;
	}
</style>
