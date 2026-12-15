# Helio — Audit UI/UX : changements par lot

> Version 3 (15/12/2026). Sources auditées : `SPEC.md`, `spec/01…08`, `mockups/*.html`, `mockups/prototype.html`. Méthode : `.claude/skills/audit-ux-helio/SKILL.md`.
> **Tout est produit dans `helio-ux-v3/`** : docs v3 complètes et patchs, 26 maquettes, prototype de séance testé, jetons, lexique, scénarios d'acceptation, modèle du coach (`ml/`). Procédure d'intégration : `helio-ux-v3/README.md`. Inventaire : §4.
> Ce document **complète** `PLAN-DEV.md` : mêmes lots, mêmes dossiers possédés. En cas de conflit avec la spec, **ce document prévaut** jusqu'à ce que le lot D1 ait reporté les changements dans `spec/`.

## 0. Mode d'emploi pour un agent

1. Lis **§1 Socle commun** (obligatoire pour tout lot d'interface). Il contient le persona, les jetons, les composants partagés et le **lexique d'interface** (§1.9) : utilise ces textes mot pour mot.
2. Lis **uniquement la fiche de ton lot** (§2). Chaque fiche est autonome : dossiers possédés, dépendances, changements, tests.
3. Cite les IDs (`DS-07b`, `M-03`, `N-01`…) dans tes commits et ton rapport.
4. **Si ton lot est déjà livré** : applique la fiche comme un delta sur le code existant, dans les mêmes dossiers.
5. Priorités : **P0** obligatoire pour fusionner · **P1** attendu dans le lot · **P2** si le budget le permet, sinon listé dans le rapport.

| Lot | Fiche | P0 | Nature |
|---|---|---|---|
| D1 Spec & maquettes | §2.1 | 7 | **nouveau** : produit, reste l'intégration |
| L3b Révision du design system | §2.2 | 11 | **nouveau**, révise L3 |
| L6 Boucle de séance au tap | §2.3 | 10 | delta |
| L7 Voix : moteurs et contrôleur | §2.4 | 1 | delta |
| L8 Appareil | §2.5 | 1 | delta |
| L9 Séance mains libres | §2.6 | 13 | delta |
| L10 Aujourd'hui, Préparer, Plan | §2.7 | 2 | delta |
| L11 Onboarding, Matériel, Réglages, Test voix | §2.8 | 2 | delta |
| L12 Progrès, Historique, Fiche, Bibliothèque | §2.9 | 0 | delta |
| L13 Pourquoi ?, Journal, Remplacer | §2.10 | 2 | delta |
| L14 Engagement et reprise | §2.11 | 0 | delta |
| L15 PWA | §2.12 | 1 | delta |

Sans changement : L0, L1, L2, L4, L5, L16, L17. Deux extensions de types sont prévues dans les fiches (L6 : `side`, barreau d'échelle), en fichier `src/lib/domain/ext-l6.ts`, comme le permet le brief de `PLAN-DEV.md`.

### Décisions prises

| Sujet | Décision | Raison |
|---|---|---|
| Validation au toucher en posture posée | **Appui maintenu 300 ms** (validé par l'utilisateur) | Un tap accidentel en posant le téléphone ou en l'effleurant avec une serviette validait une série |
| « Glisser vers le bas = annuler » sur S05 | **Supprimé** | Téléphone au sol à 1,5 m : il faut se baisser et viser ; geste invisible ; doublon de « annule » et du bandeau Annuler, agrandi en posture posée (`E05-09`) |
| Thème clair | **Inclus en v1**, réglage Sombre · Clair · Système | Coût faible une fois tout en jetons ; utile en pièce très lumineuse (§1.3) |

---

## 1. Socle commun

### 1.1 Persona de référence

**Sam, 38 ans**, s'entraîne seul à la maison, 3 soirs par semaine vers 18 h 30, 35 minutes, entre le retour du travail et le dîner.

| Fait | Conséquence pour l'interface |
|---|---|
| Matériel : haltères réglables jusqu'à 24 kg (pas de 2 kg), barre de traction, banc inclinable, 3 élastiques, tapis | La charge plafonne vite : la progression passe par les reps, le tempo, les variantes |
| Téléphone Android posé au sol près du tapis, à 1,5 m ; repris entre deux exercices | Tout ce qui se lit pendant l'effort doit se lire à 1,5 m ; tout ce qui se touche est en bas de l'écran |
| Mains moites, souffle court, parfois une serviette sur l'épaule | Pas de geste fin, pas de saisie clavier en séance, pas de texte long |
| Compte déjà ses reps à voix haute ; musique en fond une fois sur deux | La voix est naturelle mais imparfaite ; le doigt doit toujours suffire |
| A abandonné deux applis : trop de questions après chaque série, ton culpabilisant après une absence | Zéro question obligatoire, zéro reproche, des raisons plutôt que des scores |
| Veut savoir en 2 secondes ce qu'on attend de lui, et pourquoi le coach change quelque chose | Une action primaire par écran ; chaque valeur du coach a son « Pourquoi ? » à un tap |

Chaque recommandation de ce document se justifie par une situation de Sam. En cas de doute sur un texte ou un geste : « Sam, essoufflé, à 1,5 m, comprend-il en 2 s ? »

### 1.2 Les 5 changements structurants

1. **Séance continue** : en-tête unique, rail de séance persistant, transitions à élément partagé entre Série → Repos → Série (`DS-07`, `DS-07b`, `M-03`). Sam voit toujours où il en est.
2. **Posture posée = tableau d'affichage** commun à Série, Repos, Isométrique ; le repos posé est créé (`N-01`). Sam n'a plus à ramasser le téléphone pour lire le temps de repos.
3. **Couleurs sémantiques** : le jaune = action principale uniquement (`DS-01…04`).
4. **Appui maintenu 300 ms** pour valider en posture posée (`DS-07d`).
5. **Jetons partout**, thème clair compris : aucune taille, marge, couleur ou durée en dur (`DS-05`, `DS-06`, `M-01`).

### 1.3 Principes ajoutés (P13–P18, s'ajoutent à P1–P12 de `SPEC.md`)

| # | Principe | Test vérifiable |
|---|---|---|
| P13 | **Continuité spatiale** : en séance, un élément qui change d'état se transforme sur place | Chaque changement de phase passe par `withTransition()` (§1.7) |
| P14 | **Une action primaire par écran** (jaune) | Au plus 1 élément `--action` visible |
| P15 | **Posé = 3 zones fixes** : haut contexte (40 px), centre un seul nombre (240 px), bas état de la voix + 1 ligne | S05, S06 et S07-posé utilisent `PosedLayout` |
| P16 | **Jamais la couleur seule** (muscles, récupération, séries, records) | Toute marque de couleur a un libellé ou une forme |
| P17 | **Tailles minimales** : rien d'informatif sous 13 px ; rien de lu à 1,5 m sous 32 px | Contrôle automatisé sur `dev/ui` |
| P18 | **Le bleu mène au « Pourquoi ? »** par le glyphe `◆` (cible 44 px) ; le chiffre lui-même reste éditable | Test : tap sur `◆` → S14 |

### 1.4 Couleurs : rôles et thèmes

Constat : le jaune portait 9 rôles ; le rouge signifiait aussi « muscle au repos » ; `--mute` donnait du texte à ~3,5:1 ; en clair, `--coach` (#1D5FD0) ne faisait que 5,2:1.

**Mécanique des thèmes (DS-00, P0) :** tous les jetons sont définis sur `:root` (sombre) et redéfinis sous `[data-theme="light"]`. Réglage **Sombre** (défaut) · **Clair** · **Système** (suit `prefers-color-scheme`). Changement immédiat, sans rechargement, transition de couleurs `--d-3`. La posture posée suit le thème.

| ID | Jeton | Sombre | Clair | Usage | Prio |
|---|---|---|---|---|---|
| — | `--floor` / `--slab` / `--slab-2` / `--line` | `#11110F` / `#1B1A17` / `#25231F` / `#34312B` | `#F4F1EA` / `#E8E3D8` / `#DCD6C9` / `#B9B2A4` | Fonds, surfaces, filets (inchangés) | — |
| — | `--bone` / `--dust` | `#F2EDE3` / `#A39D92` | `#11110F` / `#4A463F` | Texte principal / secondaire (inchangés) | — |
| DS-00b | `--posed` | `#000000` | `#FFFFFF` | Fond de la posture posée (19:1 avec `--bone`) | P0 |
| DS-01 | `--action` (+ `--on-action`) | `#FFC21A` (+ `#11110F`) | `#E0A800` (+ `#11110F`) | CTA principal et bande hachurée, **exclusivement** | P0 |
| DS-02 | `--current` (+ `--on-current`) | `--bone` (+ `--floor`) | `--bone` (+ `--floor`) | Série, jour ou barreau en cours | P0 |
| DS-02b | `--timer` | `--bone` sur `--slab-2` ; 10 dernières s `--ok` | idem | Anneau de repos, barre isométrique | P0 |
| DS-02c | `--coach` | `#7FB2FF` (8,7:1) | **`#17469E`** (7,7:1, remplace `#1D5FD0`) | Proposé par Helio | P0 |
| DS-03 | `--caution` | `#E8A33D` (8,8:1) | `#6E4700` (7,3:1) | Avertissement non grave, avec icône triangle | P1 |
| DS-04 | `--recov-0/1/2` | `--bone` 100 % · `--bone` 45 % · hachures 45° `--dust` | idem (dérivés) | Récupération : prêt · récupère · fatigué | P0 |
| DS-04b | `--selected` | contour 2 px `--bone` + coche 16 px | idem | Case ou pastille choisie (hors CTA) | P1 |
| DS-04c | `--mute` | `#6E695F` | `#8A847A` | Filets et icônes inactives **seulement**, jamais du texte | P0 |
| DS-04d | `--dust-on-slab` | `#B5AFA4` (8:1) | `#4A463F` (7,3:1) | Texte secondaire sur `--slab` (feuilles) | P1 |
| DS-04e | `--pr` / `--pr-text` | `#FF4B2B` / `#FF7A5E` (7,4:1) | `#C92A10` / `#961C06` (7,6:1) | Record, prudence ; `--pr-text` pour le texte < 24 px | P1 |
| DS-04f | `--ok` | `#5BC27A` | `#1F7A3E` | Objectif atteint ; en clair, marques et grands chiffres seulement (4,7:1) | P2 |
| DS-04g | — | — | — | SVG : `currentColor` ou `var(--…)`, aucune couleur en dur | P0 |
| DS-04h | `--m-1…8` | 8 teintes désaturées | idem | Muscles (pectoraux, cuisses, dos, abdominaux, épaules, bras, fessiers, mollets), ordre fixe, toujours avec le nom (P16) | P1 |

Ratios vérifiés par `helio-ux-v3/design-system/check-contrast.mjs` (14 paires × 2 thèmes, tout conforme) ; L3b en fait un test Vitest.

### 1.5 Espacements et mise en page

| ID | Règle | Prio |
|---|---|---|
| DS-05 | Échelle `--s-1…8` = 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px ; aucune autre valeur | P0 |
| DS-05b | Gouttière `--pad` : 16 px sous 400 px de large, 20 px au-delà | P2 |
| DS-05c | Entre sections `--s-6` ; étiquette → contenu `--s-2` ; ligne de liste ≥ 56 px | P0 |
| DS-05d | En séance : actions et steppers dans les 280 px du bas ; dans les 120 px du haut, seul Pause est actionnable | P0 |
| DS-05e | Safe areas `env(safe-area-inset-*)` ; bande hachurée sous la barre d'état système | P1 |
| DS-05f | Rayons : `--r-1` 2 px (pastilles) · `--r-2` 4 px (boutons, champs) · feuille 12 px en haut | P2 |

### 1.6 Typographie

| ID | Jeton | Police | Taille / interligne | Usage |
|---|---|---|---|---|
| DS-06 | `--t-giant` | Big Shoulders 800 | 240 / .85 | Compteur posé, chrono isométrique, repos posé |
| | `--t-huge` | Big Shoulders 800 | 120 / .9 | Compteur et repos en main |
| | `--t-value` | Big Shoulders 800 | 88 / .9 | Charge et reps (S04) |
| | `--t-h1` | Big Shoulders 900, capitales | 48 / .92 | Titre d'écran, nom d'exercice |
| | `--t-ctx` | Big Shoulders 800, capitales | 40 / 1 | Contexte en posture posée |
| | `--t-h2` | Big Shoulders 800, capitales | 28 / 1 | Titre de section, valeur de liste |
| | `--t-body` | Archivo 500 | 17 / 1.45 | Texte, note du coach |
| | `--t-small` | Archivo 500 | 15 / 1.4 | Sous-texte |
| | `--t-label` | JetBrains Mono 600, capitales, +.1em | 13 | Étiquettes (au lieu de 11) |
| | `--t-data` | JetBrains Mono 500, tabulaire | 15 | Tableaux, historique |

- **DS-06b (P0)** : compteur posé à 240 px (réglage « Énorme » = 240, « Grande » = 180), au lieu des 160 / 180 / 250 / 260 px épars ; un nombre à 3 chiffres se réduit pour tenir dans la largeur utile.
- **DS-06c (P1)** : `font-variant-numeric: tabular-nums` sur tout nombre qui change (le compteur ne doit pas trembler).
- **DS-06d (P0)** : unités toujours affichées, séparées par une espace insécable : `24 kg`, `× 15`, `45 s`, `1:30`.
- Noms longs (règle de `spec/08` conservée) : 2 lignes, puis réduction jusqu'à 80 %, puis troncature avec nom complet à l'appui long.

### 1.7 Mouvement

| ID | Jeton | Valeur |
|---|---|---|
| M-01 | `--d-1…5` | 80 · 120 · 200 · 320 · 600 ms |
| M-01b | `--e-out` / `--e-inout` / `--e-spring` | `cubic-bezier(.2,.8,.2,1)` / `cubic-bezier(.65,0,.35,1)` / `linear(0,.55 15%,1.04 38%,.99 58%,1)` |
| M-02 | `prefers-reduced-motion` | Toute transformation → fondu `--d-2` ; aucune pulsation ; décomptes mis à jour sans animation |

Mécanisme : `withTransition(fn)` (fourni par L3b) enveloppe `document.startViewTransition` (Chrome Android ≥ 111), avec repli en fondu. Éléments partagés : `view-transition-name` = `counter`, `exercise-title`, `set-<n>`, `timer`. Ne jamais reconstruire tout le DOM à chaque événement (le prototype le fait, ce qui relance les animations et casse le focus).

### 1.8 Composants partagés (livrés par L3b)

`SessionHeader` (DS-07), `SessionRail` (DS-07b), `RangeGauge` (DS-07c), `HoldToConfirm` (DS-07d), `CoachValue` (DS-07e), `Stepper` (DS-07f), `Sheet` (DS-07g), `Banner` (DS-07h), `ExerciseRow` (DS-07i), `Skeleton` (DS-07j), icônes (DS-07k), `PosedLayout`, `RestRing`, `Toast`, `RecordStamp`, `Chip`. Spécifications : §2.2.

### 1.9 Lexique d'interface

**Règles de ton (L-00) :**
- Tutoiement, phrases courtes : **≤ 8 mots en séance**, ≤ 20 ailleurs.
- Boutons : un verbe à l'infinitif ou à l'impératif, 1 à 3 mots (« Démarrer », « Série faite », « Reprendre »).
- Chiffres en chiffres, unités après une espace insécable ; espace insécable aussi dans « … » et devant ? : ; !. Pas de point d'exclamation, pas de « Super », pas d'émoji.
- Jamais : « tu as manqué », « tu n'as pas », « dommage », « oups », « erreur » (dire ce qui se passe et ce qu'on peut faire).
- Le coach parle à la 1re personne seulement dans les notes (« Je le remets jeudi ») ; l'interface, elle, est impersonnelle et directe.
- Jargon interdit : « PDC », « RIR », « 1RM » hors S12 ; dire « poids du corps », « réserve », « force estimée ».

**Textes de référence** (à utiliser tels quels ; `{…}` = variable ; version données : `helio-ux-v3/design-system/lexique.fr.json`) :

| ID | Où | Texte |
|---|---|---|
| L-01 | S24 pré-permission, titre | Compte à voix haute ? |
| L-02 | S24, corps | Pose le téléphone, compte tes reps, dis « stop ». Helio note tout seul. |
| L-03 | S24, boutons | Activer le micro · Plus tard, au doigt |
| L-04 | Micro refusé | Micro refusé. Tout reste possible au doigt. Réactiver : Réglages › Voix. |
| L-05 | S05, consigne au 1er usage | Compte à voix haute. Dis « stop » à la fin. |
| L-06 | S05, pied (posé) | Maintiens l'écran pour valider |
| L-07 | Mot-clé compris (1 s) | STOP · {12} |
| L-08 | Bandeau Annuler | Série {3} · {12} reps — Annuler |
| L-09 | S07, fenêtre de correction 10 s | Pas {12} ? Dis « non » et le bon nombre. |
| L-10 | S07-posé, pied | Dis « go » ou maintiens pour enchaîner |
| L-11 | S07, réserve (facultative) | Il t'en restait combien ? |
| L-12 | Hors ligne | Voix coupée : pas de réseau. Maintiens l'écran pour valider. |
| L-13 | Retour réseau (2 s) | Voix revenue. |
| L-14 | S23 transition | Ensuite : {Rowing un bras} · Prends : {1 haltère, banc} |
| L-15 | S08 chargement | {20} → {24} kg : ajoute {2} kg de chaque côté · Rien à changer |
| L-16 | S26 pause, titre et boutons | En pause · Reprendre · Voir la séance · Finir maintenant · Abandonner |
| L-17 | Abandon (bandeau 5 s) | Séance abandonnée — Annuler |
| L-18 | Retour après > 30 min | Tu étais en pleine séance. On reprend ? · Reprendre · Finir là |
| L-19 | `+` désactivé à la charge max | {24} kg, c'est ton max. Nouveau matériel ? › Mon matériel |
| L-20 | Unilatéral | CÔTÉ GAUCHE · CÔTÉ DROIT · Change de côté |
| L-21 | Consigne de barreau | Descente en 3 s · Pause 1 s en bas |
| L-22 | S11 bilan, ressenti | Comment c'était ? · Facile · Correct · Dur · Finir sans noter |
| L-23 | S02 récupération | {Dos} : encore en récupération, prêt {jeudi}. |
| L-24 | S02 jour de repos | Jour de récupération. Prochaine séance {jeudi}. · M'entraîner quand même |
| L-25 | S02 séance interrompue | Reprendre — {Pompes}, série {3}/{4} |
| L-26 | S25 ton plan | Ton plan est prêt · {3} séances par semaine, {35} min, avec ton matériel. · C'est parti |
| L-27 | S20 verdicts | Fluide. · Bien. 1 mot appris : « {cette} » = {7}. · Difficile ici. Rapproche le téléphone ou baisse la musique. |
| L-28 | S03 retiré | Retiré pour tenir en {30} min · Remettre |
| L-29 | S09 douleur | Où as-tu mal ? · {Épaule} : exercices allégés pendant 2 semaines. |
| L-30 | Stockage plein | Espace presque plein. Exporte tes données pour ne rien perdre. › Exporter |

---

## 2. Fiches par lot

### 2.1 D1 — Spec et maquettes (nouveau)

- **Objectif :** reporter cet audit dans la spec et les maquettes avant que les lots de code s'y réfèrent.
- **Possède :** `SPEC.md`, `spec/`, `mockups/`, `PLAN-DEV.md`, `AUDIT-UX.md`.
- **Dépend de :** rien. **Bloque :** L3b.
- **État :** **tout est produit** dans `helio-ux-v3/` ; le lot se réduit à l'intégration (`helio-ux-v3/README.md`, script `integrate.sh`).

| ID | Changement | Produit dans `helio-ux-v3/` | Prio |
|---|---|---|---|
| D1-01 | `spec/08` : couleurs par rôle et thèmes, typographie, espacements, composants, mouvement, son, haptique, textes d'interface | `docs/spec/08-design-system.md` (réécrit) | P0 |
| D1-02 | `SPEC.md` : persona, P3, P12, P13–P18, carte des fichiers, écarts 21–24, Changements v3.0 | `docs/SPEC.md` | P0 |
| D1-03 | `spec/01` : inventaire porté à S26 + S07P + unilatéral ; tous les écrans mis à jour ; glisser-annuler supprimé | `docs/spec/01-ecrans.md` (réécrit) | P0 |
| D1-04 | `spec/02` : IDs corrigés (J1 S07, J2 S11, J7 S21), J1 avec S25/S24, repos posé, J9 Pause, J10 Unilatéral | `docs/spec/02-parcours.md` | P0 |
| D1-05 | `spec/05` : verrou de 1,5 s, repli « Mode posé », vibrations, volume | `docs/spec/05-appareil.md` | P1 |
| D1-06 | `spec/07` : Thème Sombre · Clair · Système, Volume, Taille 180/240, accessibilité renforcée, question n° 1 close ; `spec/06` : fichiers `ui/` et routes | `docs/spec/07-engagement-reglages.md`, `docs/spec/06-architecture.md` | P1 |
| D1-07 | `mockups/style.css` sur jetons, `tokens.css`, `theme.js`, `states.js` ; fausse barre d'état supprimée | `mockups/` | P0 |
| D1-08 | Maquettes P0 : 04, 05, 06, 07 refaites ; 14 à 17 créées | `mockups/` | P0 |
| D1-09 | `13-reprise.html` titré S21 | `mockups/13-reprise.html` | P2 |
| D1-10 | Prototype de séance v3 | `mockups/prototype.html` ; test `acceptance/prototype.test.mjs` (17/17) | P1 |
| D1-11 | `PLAN-DEV.md` : lots D1 et L3b, vague 2b, renvoi à l'audit dans 10 lots, tableau « Statut des lots », risque « deux machines » | `docs/PLAN-DEV.md` | P0 |
| D1-12 | Maquettes P1 : 01, 02, 03, 08–13 refaites ; 18–26 créées ; galerie à bascule de thème | `mockups/` | P1 |

**Acceptation :** `integrate.sh --check` sans divergence non résolue ; `mockups/index.html` affiche les 26 écrans dans les deux thèmes ; `node helio-ux-v3/acceptance/prototype.test.mjs` passe.

---

### 2.2 L3b — Révision du design system (nouveau, révise L3)

- **Possède :** `src/lib/ui/` (dont `tokens.css`), `src/routes/dev/ui/`.
- **Dépend de :** D1, L3. **Bloque :** les parties visuelles de L6, L9–L14.
- **Livrables prêts :** `helio-ux-v3/design-system/tokens.css` (→ `src/lib/ui/tokens.css`), `check-contrast.mjs` (→ test Vitest), `lexique.fr.json` (→ `src/lib/ui/strings.fr.ts`). Scénarios Playwright : `helio-ux-v3/acceptance/scenarios.md` § L3b.
- **Livrables :** jetons et thèmes (§1.4–1.7) ; `motion.ts` (`withTransition`) ; `theme.ts` (application de `data-theme`, écoute de `prefers-color-scheme` en mode Système) ; composants ci-dessous ; mise à jour des composants de L3 ; page `dev/ui` montrant chaque état.

| ID | Composant | Spécification | Prio |
|---|---|---|---|
| L3b-01 | Jetons | §1.4, §1.5, §1.6, §1.7 appliqués aux composants de L3 (Liste de séries, Pastilles, Anneau de repos, Indicateur micro) | P0 |
| DS-00 | Thèmes | `:root` sombre + `[data-theme="light"]` ; `theme.ts` expose `setTheme('dark' \| 'light' \| 'system')` | P0 |
| DS-07 | `SessionHeader` | 56 px : [Pause 48 px] [chrono de séance `--t-data`] [`SessionRail` compact] [pastille voix 20 px + état en texte] ; variante posée : opacité 60 %, mêmes positions | P0 |
| DS-07b | `SessionRail` | 1 segment par série de toute la séance, groupés par exercice (6 px entre groupes) ; fait = plein `--bone` ; en cours = `--current` en contour + pulsation 1,6 s ; à venir = `--line` ; passé = barré ; remplace « 1/5 » et `SÉRIE 2/4` | P0 |
| DS-07c | `RangeGauge` | Barre 8 px (posé : 12 px) de 0 à `haut + 3` ; crans au bas et au haut de la fourchette ; remplissage = compteur ; au-delà du haut : `--ok` | P0 |
| DS-07d | `HoldToConfirm` | Appui ≥ 300 ms ; anneau de progression (rayon 56 px) au point de contact ; relâché avant = rien ; à 300 ms : événement `confirm` + haptique 20 ms ; prop `disabledUntil` (horodatage) ; zones exclues (props) pour les `±` ; **accessibilité** : Entrée, Espace et l'activation du lecteur d'écran confirment immédiatement | P0 |
| DS-07e | `CoachValue` | Valeur `--coach` + glyphe `◆` 14 px, cible 44 × 44, événement `why` ; une valeur modifiée par l'utilisateur passe en `--bone` et perd son glyphe | P1 |
| DS-07f | `Stepper` | 64 px ; haptique à chaque pas (via `DeviceCaps`) ; désactivé expliqué : tap → infobulle 2 s (texte en prop, ex. L-19) + lien | P1 |
| DS-07g | `Sheet` | Poignée 44 × 4 + bouton Fermer 44 px ; titre `--t-h2` ; crans 50 % / 90 % ; entrée M-09 | P1 |
| DS-07h | `Banner` | 48 px, haut de la zone de contenu, icône + phrase + action facultative ; jamais modal | P0 |
| DS-07i | `ExerciseRow` | Nom `--t-body` 600 · schéma `--t-data` · valeur `--t-h2` **avec unité** · pastille muscle 8 px + nom du muscle en sous-texte | P0 |
| DS-07j | `Skeleton` | Traits pointillés `--line` pour graphiques et listes vides | P2 |
| DS-07k | Icônes | Jeu SVG 24 px, trait 2 px, extrémités carrées ; remplace `❚❚`, `···`, `✓`, `◆`, `▢` | P2 |
| L3b-02 | `PosedLayout` | Grille P15 : emplacements `context` (40 px), `main` (nombre 240 px), `footer` (voix + 1 ligne) ; fond `--posed` ; bande hachurée | P0 |
| L3b-03 | `RestRing` | Trait 18 px (posé : 8 px en bord d'écran) ; `--timer` ; 10 dernières s → `--ok` + pulsation 1 → 1,04 par seconde (M-06) | P0 |
| L3b-04 | `Toast` | Entrée M-10 ; barre linéaire 5 s ; au-dessus du dock ; variante `posed` : pleine largeur, 88 px, texte `--t-h2` | P1 |
| L3b-05 | `RecordStamp` | Animation M-08 | P1 |
| L3b-06 | `Chip` | États neutre / proposé (contour `--coach`) / choisi (`--selected`) ; remplissage M-13 | P0 |

Animations à fournir (actions ou classes Svelte) :

| ID | Animation | Durée / courbe |
|---|---|---|
| M-04 | Impulsion du compteur 1,06 → 1 ; gris → `--bone` au premier nombre | `--d-2` `--e-out` |
| M-04b | Défilement des nombres comblés, 40 ms chacun | 40 ms × n |
| M-04c | Passage au-delà du haut de la fourchette : fondu vers `--ok` | `--d-3` |
| M-08 | Tampon record : échelle 1,6 → 1, rotation −14° → −5°, tremblement 2 px × 2 | `--d-5` `--e-spring` |
| M-09 | Feuille : `translateY(100%) → 0`, voile 0 → 74 % | `--d-3` `--e-spring` |
| M-10 | Bandeau : +16 px et fondu | `--d-2` |
| M-11 | Liste FLIP ; ligne retirée barrée puis hauteur → 0 ; valeur modifiée : flash `--coach` 15 % | `--d-3` |
| M-12 | Navigation : glissement 24 px + fondu ; onglets : fondu | `--d-3` / `--d-2` |
| M-13 | Pastille : remplissage depuis le point de contact | `--d-2` |
| M-14 | Roulement de chiffres | `--d-3` |

**Acceptation :** `dev/ui` montre chaque composant dans chaque état, en sombre, en clair, en posture posée et en mouvement réduit ; captures Playwright comparées aux maquettes de D1 (±4 px) ; aucun texte sous 13 px ; contraste ≥ 7:1 sur chiffres et textes principaux dans les deux thèmes (test automatisé) ; aucune couleur en dur hors `tokens.css` (grep en CI) ; « Développé couché incliné aux haltères prise neutre » sans débordement ; `HoldToConfirm` : 200 ms ne confirme pas, 300 ms confirme, Entrée confirme.

---

### 2.3 L6 — Boucle de séance au tap (delta)

- **Possède :** `src/routes/seance/`, `src/lib/session/`.
- **Dépend de :** L3b.
- **Types :** si `Suggestion` n'expose pas le barreau d'échelle (tempo, pause) ni le côté d'une série unilatérale, les ajouter dans `src/lib/domain/ext-l6.ts` et le signaler (L5 devra les remplir).

| ID | Écran | Changement | Prio |
|---|---|---|---|
| E04-01 | S04 | Tableau des séries remplacé par `SessionRail` + ligne « Dernière fois · jeudi 24 kg × 11 » ; aucun défilement à 390 × 844 | P0 |
| E04-02 | S04 | `SessionHeader` | P0 |
| E04-04 | S04 | Consigne de barreau sous le titre (L-21) ; guide visuel facultatif : barre qui se vide en 3 s pendant la descente, sans son | P0 |
| E04-06 | S04 | « Réserve cible 2 » en `CoachValue` (et non plus en jaune) | P1 |
| E04-05 | S04 | Bouton Chargement masqué si rien ne change ; sinon badge « +2 kg » | P2 |
| E04-07 | S04 | « Mode posé » dans le menu `⋯` | P2 |
| E06-01 | S07 | Ordre : minuteur → série suivante → réserve (L-11, facultative) → chargement | P0 |
| E06-02 | S07 | Réserve proposée = pastille contour `--coach` ; pleine seulement après tap | P0 |
| E06-03 | S07 | Ligne « Série 4 · 12 reps » avec `±` 48 px pendant 10 s ; ensuite, correction depuis S10 ou l'historique | P1 |
| E06-04 | S07 | Passer = bouton secondaire plein `--bone` ; `−15 s` et `+30 s` en contour, 56 px | P1 |
| E06-05 | S07/S08 | Carte « Ensuite » repliée sur 1 ligne ; dépliée d'office si la charge change | P1 |
| E06-06 | S08 | Dessin d'haltère en jetons ; disque à ajouter = `--coach` plein + « +2 kg » ; disque à retirer = barré `--pr` ; texte L-15 | P1 |
| E06-08 | S07 | Repos dépassé : `+1:12` en `--dust`, anneau plein `--line`, aucune alerte | P2 |
| E07-02 | S06 | Barre `--timer` ; cible = cran 4 px `--bone` + libellé ; au-delà `--ok` | P1 |
| E09-01 | S11 | Toucher un ressenti **termine** la séance (1 tap) ; bandeau « Annuler » 5 s ; « Finir sans noter » en lien (L-22) | P0 |
| E09-02 | S11 | 3 indicateurs : durée · séries · records ; volume en kg seulement si plus de la moitié des exercices sont chargés ; « reps PDC » supprimé | P1 |
| E09-03 | S11 | `RecordStamp` ; plusieurs records empilés à 120 ms d'écart | P1 |
| N-02 | S23 | **Transition d'exercice**, dans le repos qui suit la dernière série : nom du suivant `--t-h1`, matériel à prendre (icône + libellé), S08 déplié, repos allongé de 30 s (modifiable) ; texte L-14 | P0 |
| N-05 | S26 | **Feuille Pause** (L-16) : Reprendre (primaire) · Voir la séance (S10) · Finir maintenant (→ S11) · Abandonner (L-17) ; chrono gelé ; retour au premier plan après plus de 30 min → L-18 | P0 |
| N-06 | S10 | Feuille Plan de séance : groupes Faits · En cours · À venir · Passés ; poignées de 48 px ; « + série bonus » | P1 |
| P-08 | Unilatéral | Deux demi-séries : `CÔTÉ GAUCHE` puis `CÔTÉ DROIT` (`--t-ctx`, L-20) ; « Série faite » (ou `validate` venu de la voix) sur le 1er côté fait changer de côté, sans repos (pause de 5 s réglable) ; une seule série journalisée avec 2 valeurs | P1 |
| M-03 | Transition | Série validée : le compteur se réduit vers son segment du rail (élément partagé), puis l'anneau de repos se dessine de 0 à 100 % | P0 |
| M-06b | Transition | Fin de repos : voile `--bone` 8 % pendant 160 ms + double vibration + son, puis retour à la série | P0 |
| M-07 | Transition | Annuler : M-03 inversé | P1 |

**Acceptation (en plus de `PLAN-DEV.md`) :** Playwright : séance de 3 × 3 au tap avec une série unilatérale, une pause puis reprise, un abandon annulé ; bilan bouclé en 1 tap ; S04 sans défilement à 390 × 844 avec le nom d'exercice le plus long ; `withTransition` appelé à chaque changement de phase ; textes conformes au lexique.

---

### 2.4 L7 — Voix : moteurs et contrôleur (delta)

- **Possède :** `src/lib/voice/engines/`, `src/lib/voice/controller.ts`, `src/lib/voice/tts.ts`, `src/lib/voice/log.ts`.

| ID | Changement | Prio |
|---|---|---|
| L7-01 | État exposé : `available: boolean` + `reason: 'offline' \| 'denied' \| 'unsupported' \| null` ; à l'événement `online`, relance automatique et silencieuse de l'écoute | P0 |
| L7-02 | Mesures pour S20 : taux de reconnaissance, délai médian, relances, mots appris (alimente le verdict L-27) | P1 |

**Acceptation :** avec `FakeEngine`, une erreur `network` passe `available` à `false` (`offline`) ; un événement `online` relance l'écoute sans son.

---

### 2.5 L8 — Appareil (delta)

- **Possède :** `src/lib/device/`.

| ID | Changement | Prio |
|---|---|---|
| L8-01 | Exposer `lastPostureChangeAt` : L9 bloque toute validation pendant 1,5 s après une bascule | P0 |
| M-15 | Haptique : pas de stepper 8 ms (au plus 1 toutes les 80 ms) ; cran de curseur 8 ms ; fin d'appui maintenu 20 ms ; action refusée 2 × 30 ms | P1 |
| M-15e | Volume relatif des sons : Faible 0,4 · Moyen 0,7 · Fort 1,0, lu dans les réglages | P1 |

**Acceptation :** tests unitaires des motifs de vibration, du gain et de la limitation de fréquence.

---

### 2.6 L9 — Séance mains libres (delta)

- **Possède :** `src/routes/seance/posee/`, `src/lib/session/voice-bridge.ts`.
- **Dépend de :** L3b, L6, L7, L8.

| ID | Écran | Changement | Prio |
|---|---|---|---|
| E05-01 | S05 | Validation au toucher par `HoldToConfirm` (300 ms) sur tout l'écran sauf les `±` ; `disabledUntil` = bascule de posture + 1,5 s (L8-01) ; pied L-06 | P0 |
| E05-02 | S05 | `PosedLayout` : en haut, exercice + `2/4` en `--t-ctx` ; réserve cible retirée en posture posée | P0 |
| E05-03 | S05 | `RangeGauge` sous le compteur | P0 |
| E05-04 | S05 | Consigne L-05 au premier usage seulement, `--t-body` `--dust`, effacée au premier nombre | P0 |
| E05-05 | S05 | **Supprimer** « glisser vers le bas = annuler » (voir Décisions) | P0 |
| E05-06 | S05/S22 | Transcription : 3 derniers nombres en `--t-small` ; mot-clé compris : L-07 en `--t-h2` pendant 1 s | P1 |
| E05-07 | S05 | États : voix coupée (`Banner` L-12), veille (voile après 20 s sans événement), valeur prévue en gris | P0 |
| E05-08 | S05 | `±` de correction : 56 px, en bas, `--dust` ; exclus de la zone d'appui maintenu | P1 |
| E05-09 | S05/S07 | Bandeau Annuler en variante posée (88 px, pleine largeur, L-08) pendant 5 s après chaque validation | P0 |
| E05-10 | S05 | `SessionRail` à 60 % dans l'emplacement `context` | P2 |
| N-01 | S07-posé | `PosedLayout` : en haut, exercice suivant + `série 3/4` ; au centre, temps restant `--t-giant` ; en bas, voix + L-10 ; `RestRing` en bord d'écran ; appui maintenu = passer le repos | P0 |
| E07-01 | S06 | États : attente du « go », décompte 3-2-1 en `--t-giant`, cible atteinte, dépassement | P0 |
| E07-03 | S06 | Arrêt au toucher par `HoldToConfirm` | P1 |
| N-03 | S24 | **Pré-permission micro**, avant la 1re série : L-01, L-02, démonstration animée de 3 s du compteur, boutons L-03 ; refus → L-04 une seule fois, jamais redemandé en séance | P0 |
| P-06 | Hors ligne | Sur `available = false` (L7-01) : `Banner` L-12, micro barré dans l'en-tête ; au retour : L-13 pendant 2 s | P0 |
| M-05 | Transition | Bascule de posture : compteur partagé 120 → 240 px ; les éléments en main sortent de 16 px vers le bas | P0 |
| M-04 / M-04b / M-04c | Compteur | Animations de L3b branchées sur les intentions `count(n)` | P0 |

**Acceptation (en plus de `PLAN-DEV.md`) :** avec `FakeEngine` et le faux capteur : poser le téléphone puis toucher l'écran dans les 1,5 s ne valide rien ; un appui de 200 ms ne valide rien, un appui de 300 ms valide ; « stop » → repos posé, « go » → série suivante ; coupure réseau en pleine série → bandeau L-12 et validation au toucher maintenu ; compteur à jour en moins de 16 ms ; aucun son pendant une série.

---

### 2.7 L10 — Aujourd'hui, Préparer, Plan (delta)

- **Possède :** `src/routes/(tabs)/aujourdhui/`, `src/routes/preparer/`, `src/routes/(tabs)/plan/`.

| ID | Écran | Changement | Prio |
|---|---|---|---|
| E02-01 | S02 | Liste en `ExerciseRow`, unité sur chaque valeur (`× 15`, `24 kg`, `45 s`) | P0 |
| E02-02 | S02 | Carte de récupération en `--recov-0/1/2` + phrase L-23 ; tap → détail par muscle | P0 |
| E02-03 | S02 | Forme du jour en rangée compacte de 48 px juste au-dessus du dock ; un choix recompose la liste avec animation (M-11) | P1 |
| E02-04 | S02 | Semaine du lundi au dimanche (7 cases de 32 × 40, `--t-label`) ; jour courant en `--current` | P1 |
| E02-05 | S02 | Tous les exercices listés, ou « +2 exercices » tappable | P2 |
| E02-06 | S02 | États : jour de repos (L-24), séance interrompue (L-25), emplacement de la carte récap du lundi (contenu fourni par L14) | P1 |
| E02-07 | S02 | Dock inversé si la main dominante est la gauche | P2 |
| E03-01 | S03 | Pastilles 20 · 30 · 45 · 60 min + curseur à crans de 5 min (haptique M-15), piste de 12 px | P1 |
| E03-02 | S03 | `ExerciseRow` (muscle nommé) | P1 |
| E03-03 | S03 | Exercice retiré : L-28 avec bouton « Remettre » 44 px ; durée recalculée | P1 |
| E03-04 | S03 | Dock = Démarrer seul ; « Régénérer » et « Séance libre » en liens sous la liste | P1 |
| E03-05 | S03 | Avertissements des vérifications en `--caution` | P1 |
| P18 | S02/S03 | Valeurs du coach en `CoachValue` (S14 fourni par L13) | P1 |

**Acceptation :** aucune valeur sans unité (test sur le DOM) ; « Fatigué » recompose la liste avec animation, sans rechargement ; démarrage en 1 tap depuis S02.

---

### 2.8 L11 — Onboarding, Mon matériel, Réglages, Test de la voix (delta)

- **Possède :** `src/routes/onboarding/`, `src/routes/reglages/`, `src/routes/materiel/`, `src/routes/test-voix/`, `src/lib/settings/`.

| ID | Écran | Changement | Prio |
|---|---|---|---|
| E01-01 | S01 | 4 étapes ; étapes 1, 2 et 4 en grandes cartes de 96 px, un tap passe à l'étape suivante (M-12) | P1 |
| E01-02 | S01/S18 | Haltères : segment Réglables · Fixes ; réglables = minimum, maximum, pas ; fixes = paires en pastilles | P0 |
| E01-03 | S01 | Cases choisies en `--selected` ; jaune réservé à « Continuer » | P1 |
| E01-04 | S01/S18 | « 64 exercices faisables » en `--t-small` avec roulement M-14 | P2 |
| E01-05 | S01 | « Passer » en haut à droite, 44 px | P1 |
| E01-06 | S01/S18 | Élastiques : pastilles de couleur + libellé (Légère · Moyenne · Forte) | P2 |
| N-04 | S25 | **Ton plan**, après l'onboarding : semaine type, 1re séance, matériel pris en compte, « Modifier » ; textes L-26 | P1 |
| N-07 | S18/S19 | Réglages en groupes repliés, interrupteurs de 56 px ; ajouter Thème (Sombre · Clair · Système, via `setTheme`), Volume des sons, Taille du compteur 180 / 240 | P0 |
| E12-01 | S20 | États : consigne (téléphone posé illustré), en cours (grille qui se remplit en direct), mots-clés | P1 |
| E12-02 | S20 | « Relances du micro » dans des détails repliés ; visibles : taux reconnu et délai médian | P2 |
| E12-03 | S20 | Verdict en tête (L-27), à partir de L7-02 | P1 |

**Acceptation :** onboarding au tap en moins de 60 s, sans saisie au clavier ; « Ton plan » ne contient aucun exercice infaisable ; changer le thème s'applique immédiatement et survit au rechargement ; S20 affiche un verdict.

---

### 2.9 L12 — Progrès, Historique, Fiche exercice, Bibliothèque (delta)

- **Possède :** `src/routes/(tabs)/progres/`, `src/routes/historique/`, `src/routes/exercice/`, `src/routes/bibliotheque/`.

| ID | Changement | Prio |
|---|---|---|
| E10-01 | Sélecteur d'exercice : pastilles de 44 px, défilement horizontal | P1 |
| E10-02 | Question entière tappable (56 px) + chevron SVG ; repliée, elle montre sa phrase-réponse + une mini-courbe de 64 × 24 | P1 |
| E10-03 | « Voir en tableau » : bouton texte de 44 px | P2 |
| E10-04 | Graphiques en jetons (`currentColor`, `var(--…)`), lisibles dans les deux thèmes ; records marqués par une forme en plus de la couleur | P1 |
| N-07 | S13, S16, S17 en `ExerciseRow` ; états vides en `Skeleton` | P1 |

**Acceptation :** aucune cible sous 44 px ; graphiques lisibles en mouvement réduit, en clair et en niveaux de gris.

---

### 2.10 L13 — Pourquoi ?, Journal du coach, Remplacer (delta)

- **Possède :** `src/routes/seance/remplacer/`, `src/lib/ui/sheets/why/`, `src/routes/journal-coach/`.

| ID | Écran | Changement | Prio |
|---|---|---|---|
| E08-02 | S09 | Motif Douleur → L-29 + silhouette avant/arrière, 9 zones de 48 px, choix multiple | P0 |
| E08-01 | S09 | Alternatives affichées d'abord, motif en rangée facultative au-dessus ; choisir une alternative = 1 tap, la série démarre | P1 |
| E08-03 | S09 | Format unique en `--t-data` : `élastique rouge × 12`, `2 × 14 kg`, `× 6` | P1 |
| E08-04 | S09 | `Sheet` avec bouton Fermer | P1 |
| E11-01 | S14 | Échelle de progression : `--t-label`, cases de 40 px, barreau courant en `--current` | P1 |
| E11-02 | S14 | « Ne plus ajuster cet exercice » et « Journal du coach » : lignes de 48 px en bas | P1 |
| E11-03 | S14 | « Choisir » → « Choisir moi-même », ouvre des steppers dans la feuille | P2 |
| P18 | S14 | Ouverture par l'événement `why` de `CoachValue` | P0 |

**Acceptation :** remplacement en 2 taps sans motif, 4 avec douleur et zone ; le `◆` d'une valeur bleue ouvre S14 en 1 tap depuis S02, S03 et S04.

---

### 2.11 L14 — Engagement et reprise (delta)

- **Possède :** `src/lib/engagement/`, `src/routes/reprise/`.

| ID | Changement | Prio |
|---|---|---|
| E13-02 | S21 : valeurs en `ExerciseRow`, avec unités | P1 |
| L14-01 | Carte récap du lundi (séances, records, ajustements du coach) au format attendu par S02 (`E02-06`) | P1 |
| L14-02 | Grille de régularité : une semaine de pause = case vide `--line`, jamais de couleur d'alerte | P1 |
| L14-03 | Le test des mots interdits utilise `rules.forbidden` de `lexique.fr.json` (liste « Jamais » de L-00) | P1 |

---

### 2.12 L15 — PWA (delta)

- **Possède :** section PWA de `vite.config.ts`, `static/manifest.webmanifest`. **Exception autorisée :** `src/app.html` (fichier de L0), pour les balises ci-dessous uniquement.

| ID | Changement | Prio |
|---|---|---|
| L15-01 | `viewport-fit=cover` ; deux balises `theme-color` avec `media="(prefers-color-scheme: …)"` (`#11110F` / `#F4F1EA`), mises à jour par `theme.ts` quand le thème est forcé | P0 |
| L15-02 | Manifest : `display: standalone`, `background_color` `#11110F` | P1 |

---

## 3. Ordre d'exécution

| Étape | Lots | En parallèle |
|---|---|---|
| 1 | D1 (P0 : D1-01 à 04, D1-07, D1-08, D1-11) | 1 agent |
| 2 | L3b ; deltas L7 et L8 | 3 |
| 3 | Delta L6 | 1 |
| 4 | Deltas L9, L10, L11 | 3 |
| 5 | Deltas L12, L13, L14 ; D1 P1 (D1-12) | 4 |
| 6 | Delta L15, puis L17 (recette : vérifier sur le téléphone l'appui maintenu, le repos posé et le thème clair en pièce lumineuse) | 1 + utilisateur |

---

## 4. Inventaire de `helio-ux-v3/`

Produit sur une machine sans le code, en fichiers **nouveaux** uniquement : rien n'entre en conflit avec `src/`. Procédure : `helio-ux-v3/README.md`.

| Élément | Contenu | Lot qui l'intègre |
|---|---|---|
| `docs/` | Versions v3 complètes de `SPEC.md`, `PLAN-DEV.md`, `spec/01, 02, 03, 05, 06, 07, 08` (04 inchangé) | D1 |
| `patches/` | Mêmes changements en diff unifié (base = commit `4dd13f8`), vérifiés : appliqués à la base, ils reproduisent `docs/` à l'identique | D1 (si la base a divergé) |
| `BASE.sha256` | Empreintes des fichiers de base, pour détecter une divergence | D1 |
| `mockups/` | Dossier `mockups/` complet de remplacement : 26 écrans et états, galerie, prototype v3 | D1 |
| `design-system/` | `tokens.css` (2 thèmes, contrastes vérifiés), `check-contrast.mjs`, `lexique.fr.json` | L3b, L14 |
| `acceptance/` | `prototype.test.mjs` (17 scénarios, Chrome headless, sans dépendance) ; `scenarios.md` (scénarios Playwright par lot + conventions `data-testid`) | D1, puis chaque lot |
| `ml/` | Modèle du coach : `MODELE.md` (choix, équations, banc d'essai), implémentation de référence, 17 tests, simulateur | → `ml/` à la racine ; L5 le porte en TypeScript |
| `skill/` | Skill `audit-ux-helio` (méthode d'audit) | → `.claude/skills/` |
| `integrate.sh` | Vérifie la base et copie, ou signale les fichiers à fusionner | D1 |
