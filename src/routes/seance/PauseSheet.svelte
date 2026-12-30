<script lang="ts">
	import { setLabel } from '$lib/session/format';
	import { goReplace } from '$lib/nav/back';
	import { Button, HoldToConfirm, Icon, Sheet, TextAction } from '$lib/ui';
	import { formatDuration } from '$lib/ui/format';
	import { STR } from '$lib/ui/strings.fr';
	import { getSessionController } from '$lib/session';

	const ctrl = getSessionController();

	const where = $derived(
		ctrl.current
			? `${ctrl.current.name} · série ${setLabel(ctrl.current)} · durée\u00a0${formatDuration(ctrl.elapsedMs / 1000)}`
			: ''
	);

	function plan() {
		ctrl.planOpen = true;
	}

	function finish() {
		ctrl.resume();
		ctrl.requestSummary();
		void goReplace('/seance/bilan');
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
				<Icon name="play" size={24} />{STR['L-16'].resume}
			</Button>
			<Button variant="ghost" testid="pause-finish" onclick={finish}>{STR['L-16'].finish}</Button>
			<TextAction label={STR['L-16'].plan} testid="pause-plan" onclick={plan} />
			<HoldToConfirm
				duration={800}
				label="Maintenir pour abandonner"
				testid="pause-abandon"
				onconfirm={() => void ctrl.abandon()}
			>
				<div class="pause-abandon"><Icon name="delete" size={20} />Maintenir pour abandonner</div>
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
		gap: var(--s-2);
		min-height: var(--hit-min);
		border-radius: var(--r-2);
		font: 600 15px var(--f-txt);
		color: var(--pr-text);
	}
	.stack {
		display: flex;
		flex-direction: column;
		gap: var(--s-4);
	}
</style>
