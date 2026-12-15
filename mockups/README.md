# Maquettes Helio v3

`index.html` : galerie, bascule sombre / clair. `prototype.html` : boucle série → repos en main et posée, avec **comptage vocal réel** (Web Speech, Chrome Android ; HTTPS ou `localhost`), appui maintenu, transitions à élément partagé, sons synthétisés. Test automatisé : `node ../acceptance/prototype.test.mjs` (17 scénarios).

**Format :** HTML + `style.css` (composants) + `tokens.css` (copie exacte de `src/lib/ui/tokens.css`). Cadre 390 × 844 ; zones centrales défilantes. `?theme=light` force le thème clair ; `?state=…` choisit l'état d'un écran à états (`states.js`). Polices via Google Fonts pour l'aperçu ; auto-hébergées dans le produit. Commentaire en tête de chaque fichier : identifiants de `AUDIT-UX.md` illustrés.

| Fichier | Écran | États |
|---|---|---|
| `01-onboarding.html` | S01 | étapes 1 à 4 |
| `02-aujourdhui.html` | S02 | nominal, lundi, interrompue, repos |
| `03-preparer.html` | S03 | — |
| `04-serie-main.html` | S04 | — |
| `05-serie-posee.html` | S05 + S22 | appui maintenu fonctionnel |
| `06-repos.html` | S07 + S08 | — |
| `07-isometrique.html` | S06 | attente, décompte, en cours, cible atteinte (toucher) |
| `08-remplacer.html` | S09 | alternatives, douleur |
| `09-bilan.html` | S11 | — |
| `10-progres.html` | S12 | — |
| `11-pourquoi.html` | S14 | — |
| `12-test-voix.html` | S20 | consigne, en cours, résultat |
| `13-reprise.html` | S21 | — |
| `14-repos-pose.html` | S07P | — |
| `15-transition.html` | S23 | — |
| `16-permission-micro.html` | S24 | — |
| `17-pause.html` | S26 | — |
| `18-ton-plan.html` | S25 | — |
| `19-plan-seance.html` | S10 | — |
| `20-fiche-exercice.html` | S13 | — |
| `21-plan.html` | S15 | — |
| `22-bibliotheque.html` | S16 | — |
| `23-historique.html` | S17 | liste, vide |
| `24-materiel.html` | S18 | — |
| `25-reglages.html` | S19 | — |
| `26-unilateral.html` | Série unilatérale | gauche, changement, droite |
| `prototype.html` | S04 ⇄ S05 → S07 ⇄ S07P | `?etat=pose`, `repos`, `repos-pose` |
