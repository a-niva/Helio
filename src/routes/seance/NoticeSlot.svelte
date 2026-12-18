<!--
	R3: the band the undo banner lives in. It sits in the flow between the body and the dock (or under
	the posed footer), so the body shrinks while a notice is up and the banner never covers a button.
	In hand it also tells the layout where the banner goes (--toast-at on .seance, measured from the
	top of the dock, which is the bottom edge of this band).
-->
<script lang="ts">
	import { getSessionController } from '$lib/session';

	let { posed = false }: { posed?: boolean } = $props();

	const ctrl = getSessionController();
	let el = $state<HTMLElement>();

	$effect(() => {
		if (posed || !el) return;
		const node = el;
		const root = node.closest<HTMLElement>('.seance');
		if (!root) return;
		const place = () => {
			const gap = root.getBoundingClientRect().bottom - node.getBoundingClientRect().bottom;
			root.style.setProperty('--toast-at', `${Math.max(0, Math.round(gap))}px`);
		};
		place();
		const ro = new ResizeObserver(place);
		ro.observe(root);
		if (node.nextElementSibling) ro.observe(node.nextElementSibling);
		return () => {
			ro.disconnect();
			root.style.removeProperty('--toast-at');
		};
	});
</script>

<div
	bind:this={el}
	class="ns"
	class:posed
	class:on={!!ctrl.notice}
	aria-hidden="true"
	data-testid="notice-slot"
></div>

<style>
	.ns {
		flex: none;
		height: 0;
		transition: height var(--d-3) var(--e-out);
	}
	.ns.on {
		height: var(--hit-session);
	}
	.ns.posed.on {
		height: var(--btn-xl);
	}
	@media (prefers-reduced-motion: reduce) {
		.ns {
			transition: none;
		}
	}
</style>
