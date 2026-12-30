<!--
  One-time offer on Aujourd’hui, after a first real session (never at onboarding, spec P9): the
  daily reminder and the end of rest are off by default and hard to find.
-->
<script lang="ts">
	import { enableNotifications } from '$lib/notify/optin';
	import { periodicSyncSupported } from '$lib/notify/show';
	import { Button, Icon } from '$lib/ui';
	import { NOTIFY_STR } from '$lib/ui/strings.fr';

	let { ondone }: { ondone: () => void } = $props();

	let blocked = $state(false);
	const reminders = periodicSyncSupported();

	// No await before the call: the permission prompt needs the tap itself.
	function allow() {
		void enableNotifications().then((r) => {
			if (r === 'denied') blocked = true;
			else ondone();
		});
	}
</script>

<section class="nudge" data-testid="notify-nudge">
	<p class="t-small">
		<Icon name="timer" size={20} />
		<span>
			{reminders
				? 'Un rappel les jours prévus, et la fin du repos si tu changes d’appli\u00a0?'
				: 'La fin du repos, signalée si tu changes d’appli\u00a0?'}
		</span>
	</p>
	{#if blocked}
		<p class="t-small" role="alert">{NOTIFY_STR.blocked}</p>
	{/if}
	<div class="acts">
		{#if !blocked}
			<Button variant="ghost" testid="notify-allow" onclick={allow}>
				{NOTIFY_STR.sheet.allow}
			</Button>
		{/if}
		<Button variant="text" testid="notify-later" onclick={ondone}>Non merci</Button>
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
