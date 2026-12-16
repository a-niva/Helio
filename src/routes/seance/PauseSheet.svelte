<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button, HoldToConfirm, Sheet } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';

	const ctrl = getSessionController();

	const where = $derived(
		ctrl.current
			? `${ctrl.current.name} · série ${ctrl.current.setIndex + 1}/${ctrl.current.setCount} · ${formatDuration(ctrl.elapsedMs / 1000)}`
			: ''
	);

	function plan() {
		ctrl.planOpen = true;
	}

	function finish() {
		ctrl.resume();
		ctrl.requestSummary();
		void goto(resolve('/seance/bilan'));
	}
</script>

<Sheet
	bind:open={() => ctrl.pauseOpen, (v) => !v && ctrl.resume()}
	label={STR['L-16'].title}
	title={STR['L-16'].title}
>
	<div data-testid="pause-sheet">
		<p class="where dust">{where}</p>
		<div class="stack">
			<Button size="xl" testid="pause-resume" onclick={() => ctrl.resume()}>
				{STR['L-16'].resume}
			</Button>
			<Button variant="ghost" testid="pause-plan" onclick={plan}>{STR['L-16'].plan}</Button>
			<Button variant="ghost" testid="pause-finish" onclick={finish}>{STR['L-16'].finish}</Button>
			<HoldToConfirm
				duration={800}
				label="Maintenir pour abandonner"
				testid="pause-abandon"
				onconfirm={() => void ctrl.abandon()}
			>
				<div class="pause-abandon">Maintenir pour abandonner</div>
			</HoldToConfirm>
		</div>
	</div>
</Sheet>

<style>
	.where {
		font: var(--t-small);
		margin-bottom: var(--s-5);
	}
	.pause-abandon {
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: var(--hit-min);
		border-radius: var(--r-2);
		font: 600 15px var(--f-txt);
		color: var(--pr-text);
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--s-2);
	}
</style>
