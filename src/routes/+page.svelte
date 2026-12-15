<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<main>
	<h1>HELIO</h1>
	<nav aria-label="Accès rapide">
		<a href={resolve('/onboarding')}>Commencer</a>
		<a href={resolve('/reglages')}>Réglages</a>
		<a href={resolve('/materiel')}>Mon matériel</a>
		<a href={resolve('/test-voix')}>Test de la voix</a>
	</nav>
</main>

<style>
	main {
		min-height: 100vh;
		background: var(--floor);
		display: grid;
		place-items: center;
		align-content: center;
	}

	h1 {
		font-family: var(--f-display);
		font-weight: 900;
		font-size: var(--fs-title-xl);
		letter-spacing: 0.06em;
		color: var(--bone);
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--s-2);
	}

	nav a {
		min-height: var(--hit-min);
		display: inline-flex;
		align-items: center;
		padding: 0 var(--s-3);
		color: var(--dust);
	}
</style>
