# Helio — conventions pour les agents

PWA personnelle de musculation à la maison (un seul utilisateur). Spec : `SPEC.md` puis `spec/`. Lots : `PLAN-DEV.md`. Maquettes : `mockups/` (référence visuelle, ne pas modifier).

## Stack

SvelteKit + Svelte 5 (runes : `$state`, `$derived`, `$effect`, `$props`), TypeScript strict, `adapter-static` en SPA, Dexie, Vitest, Playwright (Edge installé, `channel: 'msedge'`). Aucun backend, aucun Python.

## Commandes

- `npm run check` — svelte-check (types)
- `npm run lint` — ESLint + Prettier
- `npm test` — Vitest
- `npm run test:e2e` — Playwright (build + preview)
- Un lot est terminé quand `npm run check && npm run lint && npm test` passent, et `npm run test:e2e` si le lot touche une route.

## Règles

- **Périmètre :** ne modifier que les dossiers possédés par ton lot (`PLAN-DEV.md`). Fichiers d'assemblage partagés (`src/routes/+layout.svelte`, `src/lib/ui/index.ts`) : ajout de lignes seulement.
- **Contrats :** `src/lib/domain/` est figé après L1. Type manquant : `src/lib/domain/ext-<lot>.ts` + mention dans le rapport.
- **Dépendances :** toutes sont installées par L0. N'en ajoute pas ; si c'est indispensable, justifie-le dans le rapport sans modifier `package.json`.
- **Couleurs :** uniquement via les variables de `src/lib/ui/tokens.css` (jamais de couleur en dur) — un thème pourra être ajouté plus tard sous `[data-theme]`.
- **Logique pure** (voix, coach, vues, catalogue) : TypeScript sans DOM, testée par Vitest. Interface : composants minces.
- **Langue :** interface et messages en français, ton direct, jamais culpabilisant. Code et identifiants en anglais. Commentaires rares, en anglais.
- **Tests d'abord** pour la logique.
- **Git :** commits dans ta branche de lot uniquement ; pas de changement de branche, pas de fusion, pas de push. Messages de commit en anglais, impératif, préfixe `feat:`/`test:`/`chore:`/`fix:`.
- **Rapport final** (réponse au pilote) : fait, tests ajoutés, écarts à la spec et pourquoi, questions ouvertes. Court.
