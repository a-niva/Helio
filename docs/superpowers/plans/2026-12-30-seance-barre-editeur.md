# Plan — créneau de 3 h, montage de la barre, éditeur d'exercices

Conception : `../specs/2026-12-30-seance-barre-editeur-design.md`. Lecture obligatoire : `CLAUDE.md`.

## Règles communes (travail en parallèle dans le même worktree)

- Ne toucher que les fichiers de son lot. Besoin d'un autre fichier : le signaler dans le rapport.
- Tests d'abord pour la logique pure (Vitest).
- Ne lancer ni `build`, ni `test:e2e`, ni `preview` (le pilote les lance à la fin).
- Ne pas committer : le pilote relit et committe.

## Lot 1 — créneau de 3 h, faire un exercice, repos (pilote)

`src/lib/db/`, `src/lib/session/`, `src/lib/coach/journal.ts`, `src/lib/today/today.ts`,
`src/routes/seance/`, `src/routes/(tabs)/aujourdhui/`, `src/lib/progress/history.ts`.

## Lot 2 — montage de la barre et matériel

`src/lib/loading-bar/` (nouveau : calcul pur + composant), `src/lib/settings/equipment-draft.ts`,
`src/lib/settings/EquipmentEditor.svelte`, `src/routes/materiel/`, `src/routes/onboarding/`,
`src/lib/ui/tokens.css` (jetons `--plate-*`, ajouts seulement).

## Lot 3 — éditeur d'exercices

`src/lib/exercise-editor/` (nouveau), `src/lib/today/SessionSheet.svelte`, `PlanPreviewSheet.svelte`,
`store.svelte.ts`, `week-plan.ts`, `src/routes/(tabs)/plan/`, `src/routes/ajouter/`.

## Intégration (pilote)

Brancher la barre sur les écrans de série et l'éditeur, éditeur sur la feuille en séance
(`PlanSheet.svelte`), puis `check`, `lint`, `test`, `test:e2e`, relecture.
