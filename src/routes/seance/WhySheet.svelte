<script lang="ts">
	import { Sheet } from '$lib/ui';
	import { getSessionController } from '$lib/session';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	const ctrl = getSessionController();
	const source = $derived(ctrl.current?.planned.source);
	const text = $derived(
		source === 'coach'
			? "Helio propose cette valeur d'après tes dernières séances."
			: source === 'last_time'
				? "C'est ce que tu as fait la dernière fois."
				: 'Valeur choisie par toi.'
	);
</script>

<Sheet bind:open label="Pourquoi ?" title="Pourquoi ?">
	<p class="why" data-testid="why-sheet">{text}</p>
</Sheet>

<style>
	.why {
		font: var(--t-body);
	}
</style>
