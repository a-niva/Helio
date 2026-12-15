# helio-ux-v3 — Audit UI/UX, modèle du coach et livrables, prêts à intégrer

> Produit le 15/12/2026 sur une machine **sans le code** de Helio, à partir des documents du dépôt (commit `4dd13f8`, « Initial commit »). Rien ici ne touche `src/` : tout est intégrable sans conflit avec les lots déjà développés.
> À déposer **à la racine du dépôt** sur la machine principale, puis suivre « Intégration » ci-dessous.

## En bref

L'audit vise un saut de qualité UI/UX : séance continue (rail, transitions), posture posée lisible à 1,5 m y compris pendant le repos, couleurs par rôle, thème clair, jetons partout, textes cohérents. Il est découpé **par lot de `PLAN-DEV.md`** :

- `AUDIT-UX.md` : §1 socle commun (persona, principes, jetons, composants, lexique), §2 une fiche autonome par lot, §3 ordre, §4 inventaire.
- Deux lots nouveaux : **D1** (spec et maquettes, *entièrement produit ici*, reste l'intégration) et **L3b** (révision du design system, avant les lots d'interface).
- Pour les lots déjà livrés (L0 à L4, peut-être L5 à L8) : les fiches s'appliquent **en delta**.

**Modèle du coach (`ml/`)** : compte tenu de la stack (PWA statique, aucun serveur Python, un seul utilisateur), le modèle optimal est un **modèle bayésien d'état sur l'appareil, sans réseau de neurones** : un filtre de Kalman par exercice qui traite les séries censurées, trois personnalisations conjuguées (biais de réserve, fatigue intra-séance, fatigue musculaire) et des décisions par probabilité (`p*` = réglage Progression). Sur banc d'essai : 2,3 fois plus de séries dans la cible et 4 fois moins d'échecs qu'une double progression. Détail et preuves : `ml/MODELE.md`.

**Décisions prises :** appui maintenu de 300 ms pour valider en posture posée (validé) ; geste « glisser vers le bas pour annuler » supprimé ; thème clair inclus (Sombre · Clair · Système).

## Contenu

```
helio-ux-v3/
├── README.md               ← ce fichier
├── AUDIT-UX.md             ← le plan par lot (→ racine du dépôt)
├── integrate.sh            ← intégration vérifiée (--check / --apply), sans git
├── BASE.sha256             ← empreintes des fichiers de base (détection de divergence)
├── docs/                   ← versions v3 complètes : SPEC.md, PLAN-DEV.md, spec/01, 02, 03, 05, 06, 07, 08
├── patches/                ← les mêmes changements en diff unifié (si la base a bougé)
├── mockups/                ← dossier mockups/ complet de remplacement : 26 écrans et états, galerie, prototype v3
├── design-system/          ← tokens.css (2 thèmes), check-contrast.mjs, lexique.fr.json (pour L3b, L14)
├── ml/                     ← modèle du coach : MODELE.md, référence JS, 17 tests, banc d'essai (→ ml/ à la racine ; L5)
├── acceptance/             ← prototype.test.mjs (17 scénarios) ; scenarios.md (Playwright par lot, data-testid)
└── skill/audit-ux-helio/   ← skill de la méthode d'audit (→ .claude/skills/)
```

`spec/04-assistant-vocal.md` ne change pas.

## Intégration (lot D1)

1. Copier `helio-ux-v3/` à la racine du dépôt.
2. Vérifier, sans rien modifier :
   ```
   bash helio-ux-v3/integrate.sh --check
   ```
   Pour chaque document : `copie` (base intacte), `patch` (base modifiée, le patch passe) ou `FUSION` (à fusionner à la main avec `patches/…` en s'aidant de `docs/…`). Idem pour `mockups/`.
3. Appliquer :
   ```
   bash helio-ux-v3/integrate.sh --apply
   ```
   Copie les documents, remplace `mockups/`, copie `ml/` et `AUDIT-UX.md` à la racine et le skill dans `.claude/skills/`. N'écrit rien dans `src/` et ne lance aucune commande git.
4. Résoudre les `FUSION` signalées, s'il y en a.
5. Vérifier :
   ```
   node helio-ux-v3/acceptance/prototype.test.mjs mockups/prototype.html     # 17 scénarios, Chrome requis
   node helio-ux-v3/design-system/check-contrast.mjs                        # 28 paires conformes
   node --test ml/reference/coach-model.test.mjs                            # 17 tests du modèle
   node ml/sim/simulate.mjs 1000                                            # banc d'essai (≈ 3 s)
   ```
   Puis ouvrir `mockups/index.html` (bascule de thème en haut) et `mockups/prototype.html` sur le téléphone (HTTPS ou `localhost`) pour essayer l'appui maintenu et la voix.
6. Mettre à jour le tableau « Statut des lots » de `PLAN-DEV.md` (L0–L8 sont marqués « à confirmer »).
7. Commiter selon vos habitudes.

## Ensuite, lot par lot

| Lot | À lire | Fichiers fournis |
|---|---|---|
| L5 (coach ; delta si livré) | `ml/MODELE.md`, `spec/03-coach.md` v3 | `ml/reference/coach-model.mjs` → `src/lib/coach/` (TypeScript) ; tests et banc d'essai → `tests/unit/coach/` ; critères `ml/MODELE.md` §9 |
| L3b (nouveau) | `AUDIT-UX.md` §1, §2.2 | `design-system/tokens.css` → `src/lib/ui/tokens.css` ; `lexique.fr.json` → `src/lib/ui/strings.fr.ts` ; `check-contrast.mjs` → test Vitest |
| L6, L7, L8 (deltas si livrés) | §1, §2.3 / §2.4 / §2.5 | `acceptance/scenarios.md` § L6, L7, L8 |
| L9 à L15 | §1, §2.6 à §2.12 | `acceptance/scenarios.md` § du lot ; maquettes de référence citées dans `spec/01-ecrans.md` |
| L14 | §2.11 | `rules.forbidden` de `lexique.fr.json` pour le test des mots interdits |

Brief type à donner à un agent : « Lis `AUDIT-UX.md` §1 puis §2.x ; applique ta fiche (en delta si ton lot est déjà livré) ; transcris les scénarios de `helio-ux-v3/acceptance/scenarios.md` pour ton lot. »

`helio-ux-v3/` peut être supprimé une fois D1 intégré **et** L3b terminé (L3b y prend `design-system/`).

## Vérifications faites ici

| Vérification | Résultat |
|---|---|
| Contrastes WCAG des jetons, 14 paires × 2 thèmes (`check-contrast.mjs`) | 28/28 conformes |
| Prototype de séance, test automatisé dans Chrome headless (comptage, comblement, homophone, « stop », « non onze », « annule », « go », verrou 1,5 s, appui court et long, repos posé, bandeau 88 px, hors ligne, fin de repos) | 17/17 |
| Patchs appliqués à la base → identiques à `docs/` | 8/8 fichiers |
| `integrate.sh` sur copies de la base : base intacte, base modifiée sans conflit, conflit | Les 3 cas se comportent comme prévu |
| Captures des 26 maquettes à 390 × 844, thèmes sombre et clair | Défauts trouvés corrigés (états, guillemets, consigne sur 3 lignes, cartes d'onboarding) |
| `lexique.fr.json` | JSON valide, espaces insécables appliquées |
| Modèle du coach : 17 tests unitaires (`node:test`) | 17/17 |
| Banc d'essai, 1 000 utilisateurs synthétiques sur 26 semaines (plafond du matériel, plateau, pause), avec ablation | Dans la cible 39,8 % contre 17,3 % ; échecs 1,4 % contre 5,6 % |
| Coût de calcul | 1,7 µs par série ; rejeu d'un an (36 000 séries) en 11,5 ms |

## Limites

- **Pas de code** : les composants Svelte, `theme.ts`, `motion.ts` et `strings.fr.ts` restent à écrire par L3b. Les scénarios de `scenarios.md` deviennent exécutables quand le code existe.
- **Prototype non essayé sur le téléphone** : la voix réelle et la posture automatique (capteur) demandent Chrome Android ; seul le comportement simulé a été testé.
- Les maquettes chargent les polices depuis Google Fonts (aperçu seulement, comme en v2.1) ; le produit les auto-héberge.
- Les teintes de muscles (`--m-1…8`) sont une proposition ; à ajuster si L2 ou L3 en ont déjà fixé.
- Le modèle du coach est validé **en simulation** seulement ; ses a priori et le seuil `p*` sont à recaler sur données réelles pendant la recette (L17, `ml/MODELE.md` §10). Le gain de force simulé reste un peu inférieur à celui d'une double progression, qui va plus souvent à l'échec (voir §7 du document).
