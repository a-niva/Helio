<script lang="ts">
	import { FAMILIES } from '$lib/catalog';
	import type { FamilyId, FamilyPrefs } from '$lib/domain/ext-prefs';
	import { Icon } from '$lib/ui';
	import type { IconName } from '$lib/ui';
	import { cycleLike } from './onboarding';

	interface Props {
		likes: FamilyPrefs;
		onchange: (likes: FamilyPrefs) => void;
		/** Families to show; all when omitted. */
		visible?: readonly FamilyId[];
	}
	let { likes, onchange, visible }: Props = $props();

	const shown = $derived(visible ? FAMILIES.filter((f) => visible.includes(f.id)) : FAMILIES);
	const stateOf = (id: FamilyId) =>
		likes[id] === 1 ? 'like' : likes[id] === -1 ? 'avoid' : 'none';
	const WORD = { like: 'j’aime', avoid: 'j’évite', none: 'neutre' } as const;
</script>

<div class="fp" data-testid="family-picker">
	{#each shown as f (f.id)}
		{@const s = stateOf(f.id)}
		<button
			type="button"
			class="fam"
			data-testid={`family-${f.id}`}
			data-state={s}
			aria-label={`${f.title} : ${WORD[s]}`}
			onclick={() => onchange(cycleLike(likes, f.id))}
		>
			<span class="head">
				<span class="ico"><Icon name={f.icon as IconName} size={26} /></span>
				<span class="mark" aria-hidden="true">
					{#if s === 'like'}<Icon name="like" size={20} />{:else if s === 'avoid'}<Icon
							name="dislike"
							size={20}
						/>{/if}
				</span>
			</span>
			<span class="title">{f.title}</span>
			<span class="ex">{f.examples}</span>
		</button>
	{/each}
</div>

<style>
	.fp {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--s-3);
	}
	.fam {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--s-2);
		min-width: 0;
		min-height: 132px;
		padding: var(--s-3);
		text-align: left;
		border: 2px solid var(--outline);
		border-radius: var(--r-2);
	}
	.fam:focus-visible {
		outline: 3px solid var(--coach);
		outline-offset: 2px;
	}
	.head {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.ico {
		display: grid;
		color: var(--dust);
	}
	.mark {
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		border: 2px dashed var(--outline);
		border-radius: 50%;
	}
	.title {
		font: var(--t-body);
		font-weight: 600;
		overflow-wrap: anywhere;
	}
	.ex {
		font: var(--t-small);
		color: var(--dust);
		overflow-wrap: anywhere;
	}
	.fam[data-state='like'] {
		border-color: var(--ok);
	}
	.fam[data-state='like'] .mark {
		border: 2px solid var(--ok);
		background: var(--ok);
		color: var(--floor);
	}
	.fam[data-state='avoid'] {
		border-color: var(--pr-text);
	}
	.fam[data-state='avoid'] .mark {
		border: 2px solid var(--pr-text);
		color: var(--pr-text);
	}
	.fam[data-state='avoid'] .title {
		text-decoration: line-through;
		text-decoration-thickness: 1px;
	}
</style>
