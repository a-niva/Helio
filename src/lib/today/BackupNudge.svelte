<!-- « Sauvegarde » line on Aujourd’hui (refonte/05: the home card is enough). Postponed for 30 days. -->
<script lang="ts">
	import { append } from '$lib/db';
	import { exportData } from '$lib/settings/data';
	import { Button, Icon } from '$lib/ui';

	let { onpostpone }: { onpostpone: () => void } = $props();

	let busy = $state(false);

	async function run() {
		busy = true;
		try {
			await exportData({ append });
		} finally {
			busy = false;
		}
	}
</script>

<section class="nudge" data-testid="backup-nudge">
	<p class="t-small">
		<Icon name="sync" size={20} />
		Tes séances ne vivent que sur ce téléphone. Garde une copie.
	</p>
	<div class="acts">
		<Button variant="ghost" testid="backup-export" disabled={busy} onclick={run}>Exporter</Button>
		<Button variant="text" testid="backup-later" onclick={onpostpone}>Plus tard</Button>
	</div>
</section>

<style>
	.nudge {
		display: grid;
		gap: var(--s-2);
		padding: var(--s-4);
		border: 2px solid var(--line);
		border-radius: var(--r-2);
		margin-top: var(--s-4);
	}
	p {
		display: flex;
		gap: var(--s-2);
		margin: 0;
	}
	.acts {
		display: flex;
		gap: var(--s-2);
	}
</style>
