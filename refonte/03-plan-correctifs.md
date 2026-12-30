# Helio — Plan des correctifs issus du constat

> Source : `refonte/00-constat.md` (16/12/2026). Pilote : Opus. Ce fichier est **la mémoire du chantier** : statut à jour, specs détaillées, reprise.

## Avancement (mettre à jour après chaque fusion)

| Vague | Lot | Branche | Statut | Fusion dans dev |
|---|---|---|---|---|
| 1 | R1 Navigation et robustesse | `rv/r1-nav` | fusionné | 16a3c1d |
| 1 | R2 Affichage 360 px et bugs visuels | `rv/r2-affichage` | fusionné (+ correctif pilote : compteur posé « prévu ») | 16a3c1d |
| 1 | R3 Retours et mouvement | `rv/r3-retours` | fusionné | b4b9ad4 |
| 1b | R4 Lexique et formats | `rv/r4-lexique` | fusionné | voir git log |
| 2 | V0 Socle · V1 Séance · V2 Bilan · V3 Aujourd’hui · V4 Données | — | fusionnés (+ finitions pilote) ; 1317 unitaires, 151 e2e verts | voir git log |
| 3 | L7 Transitions | — | fusionné (e2e 2 passages verts) | voir git log |
| 3 | L5 Voix | — | fusionné (+ placement du nombre rejeté) | voir git log |
| 3 | L6 Data-viz | — | fusionné (+ corrections de revue) ; 1397 unitaires, 163 e2e verts — spec `refonte/04-lots-voix-dataviz-transitions.md` | — |
| 4 | L8 Notifications | — | fusionné ; 1439 unitaires, 170 e2e verts, JS initial 144,8 Ko | voir git log |
| 5 | C1 Feuille « La séance » (Préparer fusionné) · C2 Réglages/Matériel/Test voix/Journal · C3 Onboarding/Ton plan/Reprise/Plan/Bibliothèque/S10 | — | fusionnés (+ finitions pilote : Échap sur feuilles empilées, filet de zone, banc) | voir git log |
| 6 | L9 Graphique de rythme · L10 Repos v2 | — | fusionnés | voir git log |
| 7 | E1 Système · E2 Séance · E3 Données et calmes | — | fusionnés ; 1533 unitaires, 189 e2e verts — spec `refonte/09-correctif-espacements.md` §5 | — |

## Priorités et raisons

1. **Vague 1 : ce qui est faux, et ne demande aucun choix de goût.** On y trouve :
   - les coupures à 360 px, les impasses de navigation, les taps muets ;
   - les vibrations et sons jamais déclenchés, les textes bogués.

   Trois lots indépendants, découpés par fichiers.
2. **Vague 1b : le lexique.** Il touche des textes partout, et donc presque tous les fichiers. On le fait après la fusion de la vague 1, pour éviter les conflits.
3. **Vague 2 : la recomposition des écrans les plus faibles** : bilan (1,9), Aujourd'hui (2,4), repos (2,5), Préparer (2,5). Elle se fait dans l'identité actuelle. Le pilote écrit d'abord une spec précise, avec une maquette.
4. **Vague 3 : l'identité.** Elle attend les choix de l'utilisateur.

## Reprise si la session s'interrompt

- Chaque lot travaille dans `.claude/worktrees/rv-<n>` sur sa branche et **commite à chaque étape** (`wip:` accepté). Rien n'est perdu si l'agent s'arrête.
- **Pour reprendre :**
  1. `git -C ~/Downloads/Helio-repo worktree list` puis `git log dev..rv/<lot> --oneline` pour chaque branche.
  2. Relire le tableau d'avancement ci-dessus.
  3. Pour un lot inachevé : relancer un agent avec la même spec, en lui demandant de partir de la branche existante.
  4. Pour un lot achevé mais pas fusionné : revue, puis fusion `--no-ff` dans `dev`.
- **Ne jamais pousser.** L'utilisateur pousse lui-même avec ses identifiants personnels.

---

## §0. Règles communes à tous les lots

- **Lire d'abord :** `CLAUDE.md`, ce paragraphe §0, puis la fiche de ton lot. Ensuite, et seulement pour comprendre les constats, les sections de `refonte/00-constat.md` citées dans ta fiche.
- **Environnement :**
  - Ton worktree est déjà créé, et `node_modules` y est un lien vers celui du dépôt principal.
  - Lance les e2e avec `PW_PORT=<ton port> npm run test:e2e`.
  - Pour le banc visuel :
    1. `npm run build` ;
    2. `npx vite preview --port <ton port bench> --strictPort &` ;
    3. `BENCH_URL=http://localhost:<port bench> node scripts/design-capture.mjs --quick --only <écrans>`.
- **Périmètre :** ne modifie que les fichiers listés dans ta fiche. Si un autre fichier est indispensable, fais le changement minimal et signale-le dans le rapport.
- **Jetons :** aucune couleur, taille, durée ou courbe en dur. Utilise les variables de `src/lib/ui/tokens.css`. Un nouveau jeton se déclare dans `tokens.css`, **pour les deux thèmes**.
- **Textes :** utilise mot pour mot les textes donnés ici. Espace insécable : ` ` en TS, `&nbsp;` dans le balisage. Apostrophe typographique `’` dans tout nouveau texte.
- **Tests :**
  - Mets à jour les tests existants qu'un changement voulu fait échouer, sans affaiblir ce qu'ils vérifient.
  - Ajoute un test unitaire pour toute logique nouvelle, et un test e2e pour tout comportement de navigation nouveau.
  - Le lot est fini quand `npm run check && npm run lint && npm test` passent, puis `PW_PORT=… npm run test:e2e` en entier.
- **Vérification visuelle :**
  1. Relance le banc sur tes écrans.
  2. Regarde **au plus 4 captures**, celles qui prouvent tes changements.
  3. Ne lis pas les autres images.
- **Git :** commits dans ta branche seulement, en anglais, à l'impératif, préfixés (`fix:`, `feat:`, `test:`). Commite après chaque item de la fiche. Ne change pas de branche, ne fusionne pas, ne pousse pas.
- **Qualité :**
  - Pas de raccourci qui contourne un test.
  - Pas de `!important`.
  - Pas de nouvelle dépendance.
  - Les classes CSS des composants sont préfixées : des règles globales `.title`, `.label` et `.data` existent dans `src/routes/seance/+layout.svelte`.
- **Rapport final** (30 lignes au plus) :
  - les items faits, avec leur commit ;
  - les items non faits, et pourquoi ;
  - les fichiers touchés hors périmètre ;
  - les tests ajoutés ;
  - le chemin des captures regardées ;
  - les doutes.

---

## §R1. Navigation et robustesse (Sonnet) — branche `rv/r1-nav`, worktree `rv-r1`, ports e2e 4181 et bench 4191

Constats concernés : `00-constat.md` §4 et §7.8, `refonte/inventaires/navigation.md` §4.

**Fichiers possédés :**
- `src/lib/nav/` (nouveau) ;
- `src/lib/settings/TopBar.svelte` ;
- `src/routes/+layout.svelte` (ajout d'une ligne d'import ou d'appel seulement) ;
- `src/routes/seance/+page.svelte` ;
- `src/routes/seance/bilan/+page.svelte` ;
- `src/routes/seance/PauseSheet.svelte` ;
- `src/routes/seance/remplacer/+page.svelte` (navigation seulement) ;
- `src/routes/seance/LoadStepper.svelte` (le lien seulement) ;
- `src/lib/ui/sheets/why/WhySheet.svelte` (le lien Journal seulement) ;
- `src/routes/reglages/+page.svelte` (la flèche seulement) ;
- `src/routes/reprise/+page.svelte` ;
- `src/routes/onboarding/+page.svelte` ;
- `src/routes/(tabs)/aujourdhui/+page.svelte` (l'action « Finir cette séance » seulement) ;
- `src/routes/dev/+layout.ts` (nouveau) ;
- `static/manifest.webmanifest` ;
- les tests e2e associés.

**Items** (dans cet ordre) :

1. **Retour = d'où l'on vient.**
   - Crée `src/lib/nav/back.ts`. Il tient un compteur de profondeur de navigation interne dans `sessionStorage` (`helio.navDepth`) :
     - +1 sur `afterNavigate` de type `link`, `goto` ou `popstate` en avant ;
     - −1 sur un retour ;
     - remis à 0 au démarrage de l'app (première navigation de type `enter`).
   - Il exporte `goBack(fallback: string)` :
     - si la profondeur est supérieure à 0, `history.back()` ;
     - sinon `goto(fallback, { replaceState: true })`.
   - Branche le suivi dans `src/routes/+layout.svelte`, en une ligne.
   - `TopBar` appelle `goBack(parent)` au lieu d'un lien poussé. Garde un vrai `<a href={parent}>` pour l'accessibilité et le clic du milieu, avec `preventDefault` au clic simple.
   - La flèche de Réglages se replie sur `/aujourdhui`, plus sur `/`.
   - Test e2e : Aujourd'hui › menu › Historique › flèche ramène à Aujourd'hui. Progrès › Bibliothèque › flèche ramène à Progrès. Une ouverture directe de `/historique` suivie de la flèche mène à `/progres`.
2. **Plus d'écran de démo pour l'utilisateur.**
   - Sur `/seance` sans séance active : `goto('/aujourdhui', { replaceState: true })`.
   - L'écran de démo « Aucune séance en cours » ne s'affiche que si l'URL contient `plan=`, ou si `window.__HELIO_E2E__` est vrai. Les e2e et le banc l'utilisent.
3. **Abandonner.**
   - Après `Abandonner` (PauseSheet), aller sur `/aujourdhui` en `replaceState`.
   - Garde la possibilité d'annuler. Lis `abandon()` dans `src/lib/session/controller.svelte.ts` (vers les lignes 743 à 770). Si l'annulation de 5 s repose sur l'écran de séance, affiche un toast sur Aujourd'hui avec « Séance abandonnée » et « Annuler ». Si ce n'est pas faisable sans toucher au contrôleur, demande plutôt une confirmation avec `HoldToConfirm` (libellé « Maintenir pour abandonner »). Signale ton choix.
4. **Bilan sans piège.**
   - Toute arrivée sur `/seance/bilan` se fait en `replaceState`, pour que le retour navigateur ne boucle pas.
   - Depuis le bilan, le retour navigateur mène à `/aujourdhui`. Le bouton de fin du bilan fait `goto('/aujourdhui', { replaceState: true })`.
   - Sur le bilan, masque la statistique « record » quand elle vaut 0. Il ne reste alors que la durée et les séries.
5. **Remplacer.** Fermer ou valider fait `goBack('/seance')`. La feuille ne doit plus se rouvrir au retour navigateur.
6. **Ne pas quitter une séance sans le vouloir.** Pendant une séance active, deux liens sont retirés de l'affichage :
   - le lien « Journal du coach » de `WhySheet` ;
   - le lien « Mon matériel » de `LoadStepper`, remplacé par le texte non cliquable « Modifiable dans Réglages › Mon matériel. ».
7. **Les trois façons de finir** passent toutes par le bilan : « Finir cette séance » sur Aujourd'hui mène au bilan, comme S26 et L-18. Ne change pas les libellés : le lot R4 s'en charge.
8. **Onboarding.**
   - Ajoute un bouton retour (même composant visuel que la flèche de `TopBar`, 56 px) aux étapes 2 à 4. Il ramène à l'étape précédente en gardant les réponses.
   - Si un profil existe et que l'URL n'a pas `etape=`, rediriger vers `/aujourdhui`.
   - À l'étape 4, la bande des 7 jours tient en une ligne à 360 px. Chaque jour est une case de la même largeur dans une grille de 7 colonnes, avec un écart `--s-1`. Le jour choisi est plein (`--current` / `--on-current`), sans la coche. Le libellé est la lettre seule, et un `aria-label` donne le jour en entier.
9. **Reprise (S21)** : marque la reprise comme vue au clic sur un des deux boutons, pas à l'affichage.
10. **Routes `/dev`.**
    - Crée `src/routes/dev/+layout.ts`. Il lève `error(404)` sauf si `dev` (de `$app/environment`) est vrai, ou si `localStorage['helio.dev'] === '1'`.
    - Mets à jour les e2e qui ouvrent `/dev/*` (`ui.spec.ts`, `voice-vosk.spec.ts`…) avec un script d'initialisation qui pose `helio.dev`.
11. **Manifest** : le raccourci « Démarrer la séance » s'appelle désormais « Aujourd'hui ». Son URL reste `/aujourdhui`.

**Acceptation :**
- Tous les items ont un test e2e ou unitaire.
- Le banc a tourné sur S11 et S01.
- `goBack` est testé en unitaire, en simulant le compteur.

---

## §R2. Affichage à 360 px et bugs visuels (Sonnet) — branche `rv/r2-affichage`, worktree `rv-r2`, ports e2e 4182 et bench 4192

Constats concernés : `00-constat.md` §1.5, §3.6, §5 (S02, S03, S05, S06, S07P, S12), §7.

**Fichiers possédés :**
- `src/lib/ui/PosedLayout.svelte`, `src/lib/ui/VoiceCounter.svelte`, `src/lib/ui/LineChart.svelte`, `src/lib/ui/SessionHeader.svelte` ;
- `src/routes/seance/posee/SetPosed.svelte`, `RestPosed.svelte`, `VoiceFooter.svelte` ;
- `src/routes/seance/HoldScreen.svelte`, `RestScreen.svelte` ;
- `src/routes/seance/+layout.svelte` (le toast seulement) ;
- `src/routes/(tabs)/aujourdhui/+page.svelte` (la bande de semaine et le bandeau d'allègement seulement) ;
- `src/lib/today/l10.css` ;
- `src/routes/(tabs)/progres/` et `src/lib/progress/` (le graphique seulement) ;
- `src/routes/preparer/+page.svelte` (les commandes de ligne et le bouton « Séance libre » seulement) ;
- `src/routes/seance/remplacer/+page.svelte` (le contraste seulement) ;
- `src/routes/journal-coach/+page.svelte` (le nom de repli seulement) ;
- `src/lib/ui/sheets/why/WhySheet.svelte` (le nom de repli seulement) ;
- `src/lib/today/today.ts` (le nom de repli seulement) ;
- les tests associés.

**Items :**

1. **Chiffres géants qui tiennent toujours.**
   - Concerne le compteur posé (S05), le minuteur de repos posé (S07P), l'isométrique (S06) et `VoiceCounter`.
   - Le conteneur du chiffre devient `container-type: inline-size`. La taille de police vaut `min(<jeton actuel>, <k>cqi)`, avec k choisi pour que **5 glyphes** (« 10:00 ») tiennent dans la largeur disponible, marges comprises, dans la fonte `--f-num` à graisse 800.
   - Mesure k une fois, avec une page de test, et note-le en commentaire.
   - Vérifie « 2:00 », « 10:00 », « 120 », « 0:45 » et « 8 » à 360 et 412 px. Aucun débordement : utilise `noOverflow` de `tests/e2e/seance-helpers.ts` dans un test e2e sur S05 et S07P à 360 px.
2. **Plus de texte coupé net en posture posée** (S05, S07P, S06) :
   - Titre d'exercice : une ligne, `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`, sur un parent qui a `min-width: 0`.
   - Lignes d'aide (« Compte à voix haute… », « Pas 10 ? Dis « non »… ») : retour à la ligne permis, 2 lignes au plus, style `--t-small` au minimum.
   - Barre basse (`VoiceFooter`) : retour à la ligne permis.
   - Ligne « − cible 8–12 + » : doit tenir à 360 px (flex, `min-width: 0`, cibles de 56 px conservées).
3. **Compteur posé sans ambiguïté (S05).**
   - Avant la première rep comptée, le grand chiffre affiche **0**, en `--bone` (ou l'équivalent du thème : `--current`).
   - Il ne montre jamais la cible en gris à la place du compte. La cible reste lisible sur la jauge (8 et 12) et sur la ligne « cible 8–12 ».
   - Lis `SetPosed.svelte` pour comprendre l'état actuel. Adapte les e2e qui attendaient l'ancien affichage.
4. **Toast d'annulation** : il ne s'affiche jamais sur `/seance/bilan`. Masque-le quand `page.url.pathname` finit par `/bilan`.
5. **Bande de semaine d'Aujourd'hui (S02).**
   - Elle passe sur sa propre ligne, pleine largeur, sous « 1/3 séances · N semaines au rythme ».
   - Grille de 7 colonnes égales, écart `--s-1`, hauteur 40 px : les 7 jours visibles à 360 px. Les états existants (fait, aujourd'hui, prévu) sont conservés.
6. **Bandeau d'allègement cohérent avec la récupération.**
   - Le texte actuel « Semaine d'allègement proposée : −40 % de volume, réserve +2. » contredit en apparence « Tous tes muscles sont récupérés ». Le bandeau dit donc pourquoi il propose d'alléger.
   - Lis d'où vient la proposition (`deloadEvent` et ce qui le déclenche dans `src/lib/today/today.ts`, ou la cause exposée par le coach) :
     - **fin de cycle** : « Après {n} semaines, on allège : moins de séries, effort plus doux. » ;
     - **fatigue** : « Fatigue en hausse : on allège cette semaine, moins de séries, effort plus doux. » ;
     - **cause inconnue** : « Semaine plus légère proposée : moins de séries, effort plus doux. »
   - Le bouton « Accepter » devient « Alléger ». « Pas cette semaine » ne change pas.
7. **Graphique de Progrès (S12)**, dans `LineChart` et ce qui l'alimente :
   - Points ordinaires en `--dust`, rayon 4 px.
   - Le losange record (`--pr`) marque **seulement le meilleur point** de la série affichée.
   - La légende ne cite que ce qui est dessiné. Si la bande de variation habituelle n'est pas dessinée, retire « bande bleue : variation habituelle (s) » de la légende. Si elle doit l'être, dessine-la en `color-mix(in srgb, var(--coach) 14%, transparent)`.
   - Graduations de l'axe Y : 3 valeurs « rondes », avec un pas de 1, 2 ou 5 × 10ⁿ (par exemple 40 · 50 · 60). Pas de décimale si l'écart est d'au moins 3.
   - Tests unitaires pour le calcul des graduations et du point record.
8. **Textes bogués :**
   - `HoldScreen` : n'affiche jamais `undefined`. Sans consigne, on n'affiche que « cible {n} s ».
   - Repli du nom d'exercice introuvable (journal du coach, `WhySheet`, `today.ts`) : « Exercice retiré » au lieu de l'identifiant.
9. **Cibles tactiles en séance de 56 px au moins** : bouton Pause de l'en-tête, `◆` Pourquoi ? (zone tactile de 56 px, le glyphe garde sa taille), ± de correction du repos (S07). Fermer une feuille en séance n'est pas ici : c'est `Sheet`, qui appartient à R3.
10. **Contraste et fonctions fantômes :**
    - Préparer : les commandes « Monter » et « Descendre » désactivées ne s'affichent plus. Utilise `visibility: hidden` pour garder l'alignement.
    - Préparer : retire le bouton « Séance libre · bientôt ».
    - Remplacer : le nom de l'exercice courant passe en `--dust`. La mesure donnait 2,92 ; il faut au moins 4,5.

**Acceptation :**
- Banc relancé sur S02, S05, S07P et S12.
- 0 troncature involontaire et 0 débordement à 360 px dans `mesures.json` pour ces écrans.
- Tests à jour.

---

## §R3. Retours et mouvement (Sonnet) — branche `rv/r3-retours`, worktree `rv-r3`, ports e2e 4183 et bench 4193

Constats concernés : `00-constat.md` §1.7, §1.8, §3.4, et `refonte/inventaires/retours.md` (tout le fichier, c'est ta liste).

**Fichiers possédés :**
- `src/lib/ui/press.css` (nouveau), `src/lib/ui/tokens.css` (nouveaux jetons seulement), `src/lib/ui/motion.css`, `src/lib/ui/motion.ts` ;
- `src/routes/+layout.svelte` (une ligne d'import) ;
- `src/lib/ui/` : `Button.svelte`, `Sheet.svelte`, `Toast.svelte`, l'éventuel `UndoToast`, `Banner.svelte`, `HoldToConfirm.svelte`, `MicIndicator.svelte`, `CoachValue.svelte`, `RecordStamp.svelte`, `Stepper.svelte`, `Chip.svelte`, `RirPills.svelte` ;
- `src/lib/device/haptics.ts` et `sounds.ts` (lecture, et ajouts éventuels) ;
- `src/routes/seance/SetScreen.svelte` (le mouvement réduit seulement) ;
- `src/routes/seance/+layout.svelte` (le voile en mouvement réduit seulement) ;
- `src/routes/preparer/+page.svelte` (la vibration brute seulement) ;
- `src/lib/session/voice-bridge.ts` ;
- `src/routes/seance/posee/live.svelte.ts` (la phrase parlée seulement) ;
- les tests associés.

**Items :**

1. **États pressés partout.**
   - Nouveaux jetons :
     - `--press: rgb(242 237 227 / 0.10)` (sombre) et `rgb(17 17 15 / 0.08)` (clair) ;
     - `--press-scale: 0.96`.
   - Dans `press.css`, importé une fois dans le layout racine :
     - `-webkit-tap-highlight-color: transparent` sur les éléments interactifs ;
     - sur `:where(button, a[href], [role='button'], summary, label:has(> input))` actif, ni désactivé ni `aria-disabled` : une **surcouche** `background-image: linear-gradient(var(--press), var(--press))`. C'est le seul effet global, sans échelle, car les lignes pleine largeur ne doivent pas rétrécir.
   - Sur les **commandes compactes** seulement, ajoute `transform: scale(var(--press-scale))` avec `transition: transform var(--d-1) var(--e-out)`. Ce sont les boutons de `Stepper`, `Chip`, `RirPills`, les boutons icône (Pause, `◆`, flèche retour, croix de feuille, `⋯`) et les icônes des onglets.
   - `Button` garde son effet actuel, harmonisé : décalage de 1 px et surcouche.
   - En `prefers-reduced-motion: reduce`, pas d'échelle, la surcouche seulement.
   - Vérifie à la main, avec une capture pressée, que la surcouche se voit en sombre comme en clair.
2. **Sorties animées.**
   - `Sheet` : la feuille descend (`translateY(100%)`) en `--d-3` avec `--e-inout`, et le voile s'estompe en `--d-3`.
   - `Toast`, le toast d'annulation et `Banner` : `opacity` vers 0 et `translateY(var(--s-2))` en `--d-2`.
   - Utilise les transitions `out:` de Svelte, avec les durées lues par `durationToken()` de `motion.ts` (elle existe, sans être utilisée).
   - En mouvement réduit : fondu en `--d-2`.
   - Les e2e qui attendent la disparition immédiate doivent attendre la fin de la transition (utilise `expect(...).toBeHidden()`, qui patiente).
3. **Vibrations conformes au réglage.**
   - Remplace les appels bruts `navigator.vibrate` de `HoldToConfirm` (20 ms) et de `preparer` (8 ms) par le module `src/lib/device/haptics.ts` : `pulse('hold_end')` et `pulse('slider')`. Ce module respecte le réglage Vibrations.
   - En posture posée, une validation par appui maintenu ne doit produire **qu'une** vibration, pas `hold_end` suivie de `validate`.
4. **Retours définis mais jamais déclenchés.** Lis `retours.md` §3 pour savoir où les brancher.
   - `record` (vibration et son) : une seule fois quand `RecordStamp` apparaît.
   - `refused` (vibration) : sur « Garder avant », « Garder … », « Pas cette semaine », et au refus d'une suggestion.
   - `not_understood` (son) : quand la voix entend quelque chose qui n'est ni un nombre ni une commande (`voice-bridge.ts`), au plus une fois toutes les 3 s.
   - `m-flash-coach` : sur `CoachValue`, quand l'utilisateur change une valeur proposée par le coach, un seul flash.
   - Ne branche pas `tap` partout : pas de bourdonnement à chaque toucher.
5. **Mouvement réduit complet.** Neutralise `hand-out` (`SetScreen`), `veil` (layout de séance), la barre qui se vide du toast et l'animation de `MicIndicator`. Remplace-les par un fondu `--d-2`, ou rien.
6. **Contraste de l'état du micro** (`MicIndicator`, libellé « COUPÉ », « ÉCOUTE ») : au moins 4,5 dans les deux thèmes (`--dust`). La mesure donnait 3,26.
7. **Phrase parlée** (`live.svelte.ts`, vers la ligne 405). Elle se lit à voix haute, donc les unités s'écrivent en toutes lettres :
   - charge et reps : « Série {n} : {kg} kilos, {reps} répétitions » ;
   - poids du corps : « Série {n} : {reps} répétitions » ;
   - durée : « Série {n} : {s} seconde » ou « secondes » (singulier pour 1).
   - Les décimales s'écrivent avec une virgule : « 12,5 kilos ».
   - Test unitaire de la fonction qui fabrique la phrase. Extrais-la en fonction pure si besoin.

**Acceptation :**
- Capture pressée de S02 (Démarrer), S04 (un stepper) et des onglets, dans les deux thèmes, que tu regardes.
- Test unitaire de la phrase parlée.
- E2e verts.
- Liste, dans le rapport, des actions de `retours.md` §2 qui restent sans retour, s'il y en a.

---

## §R4. Lexique et formats (Sonnet, vague 1b, après fusion de R1 à R3) — branche `rv/r4-lexique`, worktree `rv-r4`, ports e2e 4184 et bench 4194

Constats concernés : `00-constat.md` §3.5, et `refonte/inventaires/textes.md` §18 (ta liste de contrôle, avec fichier:ligne).

**Fichiers possédés :** tous les textes visibles. Cela couvre :
- `src/lib/ui/strings.fr.ts` et `src/lib/ui/format.ts` ;
- les modèles d'explication du coach : `src/lib/coach/explain/`, `src/lib/coach-view/` ;
- les noms de séance : `src/lib/coach/decisions/plan.ts`, `demo-plan.ts` ;
- les textes écrits en dur dans `src/routes/**` et `src/lib/**`.

Ne change **aucune logique**, aucune mise en page, aucun style. Les e2e et unitaires qui vérifient des textes sont mis à jour.

**Items :**

1. **Noms de séance**, partout, sans changer les identifiants :
   - « Full body A/B » devient « Corps entier A/B » ;
   - « Upper » ou « Lower », s'ils existent, deviennent « Haut du corps » et « Bas du corps » ;
   - « Push » ou « Pull » deviennent « Poussée » et « Tirage ».
2. **Un verbe, une action :**

| Action | Libellé unique | Remplace |
|---|---|---|
| Lancer une séance | « Démarrer » | « On y va » (S21), « C'est parti » (S25) |
| Lancer le test de voix | « Commencer le test » | « Commencer » (S20) |
| Mettre fin à une séance | « Terminer la séance » | « Finir maintenant » (S26), « Finir cette séance » (S02), « Finir là » (L-18) |
| Quitter le bilan | « Terminer » (bouton principal) | « Finir sans noter » (supprimé : le ressenti est facultatif, « Terminer » enregistre ou non le ressenti choisi) |
| Reprendre une séance en cours | « Reprendre la séance » | « Reprendre — {exo}, série n/m » devient deux lignes : « Reprendre la séance » / « {exo} · série n/m » |
| Quitter l'écran Reprise sans séance | « Plus tard » | « Reprendre là où j'en étais » |
| Bouton `⋯` | `aria-label` « Plus d'actions » | « Menu » |

3. **Fin du jargon** (textes exacts) :

| Avant | Après |
|---|---|
| « réserve 3 » (méta de série) | « 3 en réserve » |
| « rés. 2 » (données du Pourquoi ?) | « 2 en réserve » |
| « sur 2:00 · appris » | « repos habituel 2:00 » |
| « Pour garder 71 % de chances de tenir 8 reps, la charge passe à 16 kg. » (et toute phrase en « % de chances ») | « À 16 kg, tu devrais tenir 8 reps 7 fois sur 10. » (arrondir à l'entier sur 10 le plus proche) |
| « Force estimée 22,8 kg · +11,5 % par sem. · P = 71 % » | « Force estimée : 22,8 kg, en hausse d'environ 11 % par semaine » (sans P) |
| « Confiance 5/5 » | « Fiabilité : élevée » (4–5), « moyenne » (3), « faible » (1–2) |
| « Barreau actuel : Charge » | « Progression par : charge » (valeurs en minuscules) |
| « Chargement » (bouton, titre) | « Régler » (bouton), « Régler la charge » (titre) |
| « Rien à changer » | supprimé (rien ne s'affiche) |
| « Pour régler la voix (recette sur téléphone) » | « Pour régler la voix » |

4. **Textes de séance de 8 mots au plus** :
   - L-02 : « Pose le téléphone, compte, dis « stop ». » ;
   - L-04 : « Micro refusé : tout reste possible au doigt. » ;
   - L-12 : « Voix coupée : maintiens l'écran pour valider. » ;
   - pré-permission, petit texte : « Micro actif seulement en séance. Rien n'est enregistré. »

   Tout autre texte de séance signalé dans `textes.md` §18.3 est réécrit sous 8 mots. Liste-les dans le rapport.
5. **Formats**, dans `src/lib/ui/format.ts` (fonctions pures testées), utilisés partout :
   - **Charges et nombres :** `fmtKg` (« 16 kg », virgule décimale) ; `fmtSets` (« 2 × 16 kg ») ; `fmtPercent` (« 40 % ») ; signe moins U+2212 pour les négatifs ; plages avec un tiret demi-cadratin (« 8–12 »).
   - **Dates :** `fmtDateShort` (« mar. 16 déc. ») ; `fmtDateLong` (« mardi 16 décembre ») ; `fmtMonth` (« décembre 2026 ») ; `fmtDateTime` (« mar. 16 déc. · 14:05 »).
   - **Typographie :** apostrophe `’` dans tous les textes visibles, STR compris ; guillemets « » avec espaces insécables.
6. **Doublons :**
   - « pour le moment » partout (« pour l'instant » disparaît) ;
   - les entrées STR jamais utilisées (L-14.next, L-30, L-08.action, L-17.action) sont supprimées ;
   - les flashs vocaux « GO » et « STOP » restent, ce sont les mots que l'on dit.
7. **Unité `lb`** : retire l'option du réglage Unité tant qu'elle n'est appliquée nulle part. Garde le type intact (domaine figé).

**Acceptation :**
- `grep` ne trouve plus aucune des anciennes formulations des tableaux ci-dessus.
- Tests verts.
- Banc relancé sur S02, S04, S07, S11 et S14 : regarde 2 captures au plus.

## Suites possibles (non lancées)
- Écrans calmes (Plan, Bibliothèque, Réglages, Matériel, Onboarding, Ton plan, Test voix, Reprise) : seulement les jetons v4, pas de recomposition (vision §5.9).
- Fusion de Préparer dans une feuille « La séance » depuis Aujourd'hui (vision §5.6).
- S04 : vide résiduel entre « Dernière fois » et le dock.
- Recette L17 sur téléphone (`RECETTE-L17.md`, retiré : voir l’historique git), à refaire avec la v4.

## Points à surveiller
- e2e `seance.spec.ts` « plan de séance : passer, reprendre, série bonus, y aller » a échoué une fois en suite complète, puis passé seul. Probablement le temps de l'animation de sortie de la feuille (R3).

## §V0. Socle v4 (Opus) — branche `rv/v0-socle`, worktree `rv-v0`, ports e2e 4186 et bench 4196

**Référence :** `refonte/01-vision.md`, en entier, et en particulier ses §2, §3, §5.1, §5.2 et §6. Les lots d'écran V1 à V4 construiront sur ce socle : ses composants doivent être **génériques, documentés en tête de fichier, et présents dans `/dev/ui`**.

**Fichiers possédés :**
- `src/lib/ui/tokens.css`, `motion.css`, `motion.ts`, `theme.ts` (la couleur de la barre système) ;
- `src/lib/ui/index.ts` (ajouts seulement) ;
- les nouveaux composants `src/lib/ui/SessionProgress.svelte`, `GhostDigits.svelte`, `CoachBadge.svelte` ;
- `src/lib/ui/SessionHeader.svelte`, `src/routes/seance/SessionHeader.svelte`, `src/lib/ui/SessionRail.svelte`, `src/lib/ui/HazardBar.svelte` (suppression si plus utilisé) ;
- `src/lib/ui/PosedLayout.svelte`, `src/lib/ui/VoiceCounter.svelte`, `src/lib/ui/RestRing.svelte`, `src/lib/ui/HoldTimer.svelte` ;
- `src/routes/seance/+layout.svelte` (la bande de chantier seulement) ;
- `src/routes/dev/ui/+page.svelte` ;
- les tests associés.

Ne touche à aucun texte visible, sauf pour les nouveaux composants : le lot R4 tourne en parallèle sur les textes.

**Items :**

1. **Jetons v4** (`01-vision.md` §3), dans les deux thèmes.
   - Garde les alias existants, ajoute `--ghost`. Le sombre reste le thème par défaut.
   - La couleur de la barre système en sombre devient `#000000` (`theme.ts` et sa constante).
   - Vérifie avec `src/lib/ui/contrast.ts`, ou un test, que `--dust` atteint au moins 4,5 sur `--floor` dans les deux thèmes.
2. **Bande de chantier supprimée** partout, en séance et posée. Supprime `HazardBar` si plus rien ne l'utilise. Adapte les e2e qui la cherchent.
3. **`SessionProgress`**, qui remplace le rail de traits de l'en-tête de séance (`01-vision.md` §5.1) :
   - barre de 6 px, rail `--slab-2`, remplissage `--bone` égal à exercices terminés / total, animée en `--d-3` ;
   - à droite, l'étiquette mono « Exo {n}/{N} » ;
   - Pause conserve 56 px.
   - L'état du micro ne s'affiche que s'il est **anormal** : voix activée et micro coupé, refusé ou en erreur. Sinon il est masqué.
   - Lis `src/lib/session/controller.svelte.ts` pour la source des exercices terminés. Calcule-les dans une fonction pure testée si ce n'est pas déjà exposé.
4. **`GhostDigits`.** Il prend `text` (par exemple « 1:24 », « 8 », « 120 ») et rend le texte par-dessus son fantôme : même nombre de caractères, chaque chiffre remplacé par « 8 », les deux-points gardés, en `--ghost`, `aria-hidden`, avec exactement la même police et la même taille, superposé (grille avec les deux couches dans la même cellule).
   - L'utiliser dans `VoiceCounter` (taille géante seulement), dans le minuteur posé (`RestRing` et le minuteur de `RestPosed` s'il est séparé) et dans `HoldTimer`.
   - L'ajustement en `cqi` du lot R2 doit rester intact : les e2e R2-1 passent toujours.
5. **`CoachBadge`** (`01-vision.md` §5.4, choix 5C) : pastille en ligne.
   - **Props :** `text` (« ↑2 kg », « +1 rep », « ↓ »), `onclick`, `label` pour l'accessibilité (« Pourquoi ce changement ? »).
   - **Style :** JetBrains Mono 600, 12 px, fond `--coach`, texte `--floor`, padding 2 px 6 px, rayon `--r-1`.
   - **Cible :** zone tactile de 44 px (56 px dans `.seance`) par un pseudo-élément, le visuel reste petit.
   - Il n'est pas encore branché dans les écrans (lots V1 à V4). Montre-le dans `/dev/ui`.
6. **Mouvement festif** (`01-vision.md` §6), dans `motion.css` et `motion.ts` :
   - `m-count-pop` : échelle 1,4 → 0,92 → 1,06 → 1, 320 ms, `--e-spring`.
   - `m-ripple` : anneau os de 6 px, échelle 0,6 → 1,25, opacité 0,9 → 0, 360 ms. Une variante `--pr` sert au record.
   - `m-stamp` mis à jour : échelle 1,8 et −8° vers échelle 1 et −4°, 280 ms.
   - Branche `m-count-pop` et `m-ripple` sur `VoiceCounter` en taille géante, à chaque changement de valeur comptée, jamais en état « prévu ».
   - Mouvement réduit : fondu `--d-2` seulement.
   - Expose dans `motion.ts` une fonction `celebrate(node, kind: 'set' | 'record')` réutilisable par V1 et V2.
7. **Catalogue `/dev/ui`** : une section « Socle v4 » montre `SessionProgress` (0 %, 40 %, 100 %, micro normal et anormal), `GhostDigits` (« 8 », « 1:24 », « 10:00 »), `CoachBadge`, et un bouton qui rejoue `celebrate`.

**Acceptation :**
- check, lint, unitaires (dont les contrastes v4 et le calcul d'avancement), e2e complets ;
- banc `--quick --only S04,S05,S07P,S02` ;
- regarde S05 et S07P en sombre, et S04 en clair (3 images au plus).

---

## Lots d'écran V1 à V4 (après fusion de V0 et R4, en parallèle)

**Règles communes aux lots V :**
- `refonte/01-vision.md` est la référence, et prévaut sur `spec/` et `AUDIT-UX.md`.
- Construire sur les composants de V0 (`SessionProgress`, `GhostDigits`, `CoachBadge`, `celebrate()`) : ne pas les dupliquer.
- Garder les textes de R4 et les comportements de R1 à R3.
- Pour chaque écran touché : capture avant et après dans les deux thèmes, 4 images regardées au plus.

### §V1. Écrans de séance (Opus) — `rv/v1-seance`, ports 4187 et 4197

**Fichiers possédés :**
- tout `src/routes/seance/` sauf `bilan/` ;
- `src/routes/seance/posee/` ;
- `src/lib/ui/` : `RestRing.svelte`, `RangeGauge.svelte`, `RirPills.svelte`, le toast d'annulation, et le nouveau `RepColumn.svelte` / `HourglassFill.svelte`.

1. **S04 en main** (`01-vision.md` §5.4) :
   - nom d'exercice en 40 px, capitales, 2 lignes au plus avec points de suspension ;
   - ligne d'infos en Archivo 15 `--dust` ;
   - valeurs en os ;
   - `CoachBadge` seulement si le coach a changé la valeur par rapport à la dernière fois. La donnée « avant » existe : `WhySheet` affiche « avant : 2 × 18 kg ». Calcule l'écart dans une fonction pure testée, et un tap sur la pastille ouvre Pourquoi ? ;
   - « Dernière fois » devient la ligne « {Jour} : 18 kg × 11 », juste sous les commandes ±, ce qui supprime le vide central.
2. **S05 posé** (`01-vision.md` §5.2) : nouveau `RepColumn`, une colonne verticale de 44 px placée à droite du chiffre, qui remplace `RangeGauge` en posture posée.
   - remplissage `compte / max` en `--bone` ;
   - traits de 3 px aux hauteurs min et max, qui débordent de 10 px, avec leur valeur en étiquette ;
   - au-delà du max : remplissage `--ok` ;
   - l'état « prévu » montre la colonne au niveau prévu, à 40 % d'opacité.

   Le chiffre (`VoiceCounter` et `GhostDigits`) est à gauche ; « cible 8–12 » et les ± sont dessous. Les e2e R2-1 restent verts (rien ne déborde à 360 et 412 px).
3. **S06 isométrique** : barre de progression de 12 px (rail `--slab-2`, remplissage os, trait de cible), consigne en Archivo 17.
4. **S07 repos en main** : l'entre-deux décrit dans `01-vision.md` §5.3.
   - **Fond :** nouveau `HourglassFill`, un fond absolu qui monte du bas, de hauteur temps écoulé / total, en `--slab-2`. Il avance en continu (transition linéaire de 1 s à chaque tic). En mouvement réduit, il avance par paliers de 10 %.
   - **Minuteur :** 150 px, `GhostDigits`, dans le tiers supérieur. L'anneau disparaît en S07.
   - **Contenus :** l'ordre et les contenus exacts sont ceux du §5.3. Le bandeau Annuler est en `--slab-2`, et toutes les actions du dock sont en contour.
   - **10 dernières secondes :** le chiffre pulse (`m-count-pop` adouci, échelle 1,06) une fois par seconde.
5. **S07P posé** : même fond, minuteur géant seul, une ligne « Ensuite », bandeau bas en `--slab-2`.
6. **S23 transition et S08 charge** : même grille que S07.
   - En S23, la zone « Ensuite » s'agrandit : nom du nouvel exercice en titre de section de 28 px, et schéma des disques existant.
   - La feuille de charge (bouton « Régler » de S04) garde son contenu, avec le schéma en grand et le texte en Archivo.
7. **Changement de côté** : décompte plein écran (`GhostDigits` géant), « GAUCHE → DROITE » en os, plus de bleu.
8. **Mouvement :**
   - à la validation d'une série, `celebrate(node, 'set')` sur la ligne « Série enregistrée » du bandeau ;
   - si la série est un record, `celebrate(node, 'record')`.

**Acceptation :**
- e2e complets ;
- banc `--only S04,S05,S06,S07,S07P,S23` ;
- regarder S07 en sombre et en clair, S05 et S23 en sombre.

### §V2. Bilan (Sonnet) — `rv/v2-bilan`, ports 4188 et 4198

**Fichiers possédés :** `src/routes/seance/bilan/`, `src/lib/ui/RecordStamp.svelte`. La spec est `01-vision.md` §5.5 et §6.

**Avec record :**
- « BIEN JOUÉ » en titre d'écran, os ;
- le nombre de records en chiffres géants `--pr` (`GhostDigits`), qui compte de 0 à N en 600 ms, puis `celebrate(node, 'record')` et le tampon ;
- une ligne par record : nom en Archivo 600, valeur en chiffres de 28 px ;
- « {durée} min · {séries} séries » en étiquette ;
- puces de ressenti en contour ;
- « Terminer » en jaune, dans le dock.

**Sans record :** « SÉANCE COMPLÈTE », chiffre géant = séries en os, sans tampon ni rebond.

**Commun aux deux :**
- **Ressenti :** les puces (Facile, Correct, Dur) **sélectionnent** seulement, sans rien terminer, et on peut désélectionner. C'est « Terminer » qui enregistre le ressenti choisi, ou aucun, puis termine. Lis la logique actuelle, où une puce termine aussitôt, et adapte le contrôleur au minimum.
- Le toast « Séance terminée » annulable (R2) passe en `--slab-2`.
- Mouvement réduit : apparition directe, sans compteur animé.
- Tests : un unitaire pour la fonction qui choisit la variante, et des e2e pour les deux variantes.

### §V3. Aujourd'hui (Sonnet) — `rv/v3-jour`, ports 4189 et 4199

**Fichiers possédés :** `src/routes/(tabs)/aujourdhui/`, `src/lib/today/` (vue et style). La spec est `01-vision.md` §5.6.

1. **Mise en page, de haut en bas :**
   1. étiquette « Mer. 16 déc. · 1/3 cette semaine » ;
   2. bande des 7 jours (R2) ;
   3. espace flexible ;
   4. **la carte-bouton** ;
   5. zone du coach ;
   6. espace flexible ;
   7. onglets.
2. **Carte-bouton :** un seul élément `<button>`, fond `--action`, toute la carte démarre la séance.
   - Contenu : étiquette « PROCHAINE SÉANCE », nom de séance en titre d'écran de 48 px, « 44 min · 9 exercices », et la ligne « DÉMARRER ▶ » en bas, en chiffres de 28 px.
   - État pressé : surcouche R3 et léger enfoncement.
   - `data-testid="start"` conservé.
3. **Zone du coach**, une ligne sous la carte, fond `--slab`, filets :
   - **Changement principal du jour :** par exemple « Plus lourd au squat : +2 kg », donné par une fonction pure testée dans `today.ts` qui choisit le changement le plus marquant de la séance proposée.
   - **Proposition d'allègement :** « Semaine plus légère proposée · Voir », qui ouvre les actions Alléger et Pas cette semaine existantes.
   - **Forme du jour :** puces compactes « En forme · Normal · Fatigué » (44 px).
   - **Accès au détail :** « Voir et ajuster la séance › » mène à `/preparer`.
   - **Fatigue :** les silhouettes de récupération disparaissent. En cas de fatigue, une ligne « Jambes encore fatiguées » apparaît à la place.
4. **Variantes :**
   - **Séance en cours :** carte « SÉANCE EN COURS » / « Reprendre la séance ▶ », et sous la carte « Terminer la séance ».
   - **Jour de repos :** carte en contour 2 px, sans jaune : « Repos aujourd'hui », « Prochaine : ven. · Corps entier B ».
   - **Premier jour sans historique :** carte normale.
5. Mettre à jour les e2e d'Aujourd'hui, et ajouter un test par variante.

### §V4. Données : Progrès, fiche exercice, historique (Opus) — `rv/v4-donnees`, ports 4290 et 4200 (4190 est refusé par fetch de Node)

**Priorité de l'utilisateur :** des data-visualisations propres, léchées, sobres mais claires, et riches quand on creuse. **Charge la skill `dataviz`** et applique-la. Les valeurs ci-dessous l'instancient avec les jetons v4.

**Fichiers possédés :**
- `src/routes/(tabs)/progres/` (y compris une nouvelle vue détaillée `progres/detail`, choisie par `?q=`) ;
- `src/lib/progress/` ;
- `src/routes/exercice/`, `src/routes/historique/` ;
- les nouveaux `src/lib/ui/chart/` (`ChartPro`, mini-graphiques) ;
- `src/lib/ui/LineChart.svelte` et `chart.ts` (R2).

1. **`ChartPro`**, le graphique de série temporelle interactif réutilisable :
   - **Format :** SVG de largeur réactive (`ResizeObserver`), 220 px de haut, une seule série et un seul axe.
   - **Marques :**
     - trait de 2 px `--bone`, aux joints et bouts arrondis ;
     - aire `--bone` à 10 % ;
     - points de 4 px de rayon avec un anneau de 2 px `--floor`, seulement si la période compte au plus 24 points ; sinon, seulement le dernier et le meilleur ;
     - meilleur point en losange `--pr` de 10 px ;
     - bande de variation habituelle en `color-mix(--coach 14 %)` si les données existent ;
     - tendance sur 4 semaines en trait pointillé de 1,5 px `--dust`. C'est une marque, pas une grille.
   - **Axes :**
     - Y : 3 ou 4 graduations rondes (`niceAxis`) en mono 12 `--dust` tabulaire, grille horizontale de 1 px pleine en `--line` ;
     - X : 3 dates (début, milieu, fin) au format court de R4 ;
     - aucun cadre.
   - **Étiquette directe :** seulement la dernière valeur, au bout de la courbe.
   - **Interaction au doigt et à la souris :**
     - un appui ou un glissement n'importe où sur la zone fait apparaître un curseur vertical de 1 px, qui s'aimante au point le plus proche ;
     - le point grossit à 6 px de rayon ;
     - une bulle (`--slab`, filet de 1 px, rayon 2 px) affiche d'abord la valeur (chiffres de 28 px), puis la date (mono 12 `--dust`), puis le détail (séries « 22 kg × 13 · 12 · 11 », réserve) ;
     - la bulle reste dans les bords du graphique ;
     - une vibration `tap` marque chaque nouveau point (au plus une toutes les 80 ms, selon le réglage) ;
     - un tap sur un point mène à la séance du jour dans l'Historique.
   - **Clavier :** focus visible ; ← et → passent d'un point à l'autre ; Début et Fin vont aux extrémités ; Entrée ouvre la séance ; Échap ferme. Une lecture `aria-live="polite"` accompagne le tout.
   - **Données clairsemées :** avec moins de 2 points, afficher « Encore une séance pour voir une courbe. » et le point unique en chiffre.
   - **Changement de période :** fondu enchaîné en `--d-3`, sans animation en mouvement réduit.
   - **Vue en tableau :** une bascule « Voir en tableau », équivalente au graphique.
   - **Tests :** des unitaires pour les calculs (aimantation au point le plus proche, choix des points affichés, tendance, échelle) dans des fonctions pures.
2. **Progrès** (`01-vision.md` §5.7, choix 12B) :
   - **En tête :** une ligne de puces de période, « 4 sem. · 3 mois · Tout ». Elles s'appliquent à **toutes** les cartes.
   - **4 cartes-réponses** posées en zones à filets, chacune un lien vers sa vue détaillée. Chaque carte donne :
     - une étiquette-question ;
     - un chiffre-réponse en Big Shoulders 40 px (chiffres proportionnels) ;
     - une phrase en Archivo 15 `--dust` ;
     - un mini-graphique à l'échelle, de 56 px de haut.
   - **Les 4 mini-graphiques :**
     - **Progression :** courbe avec le dernier point et le meilleur marqués, et le minimum et le maximum en étiquette.
     - **Équilibre :** barres horizontales par muscle, de 8 px d'épaisseur, en os, avec la cible en trait de 2 px. Un muscle sous la cible porte un repère `--caution` et son libellé, jamais la couleur seule.
     - **Régularité :** 8 colonnes de semaines (24 px d'épaisseur au plus, écart de 2 px, sommet arrondi de 4 px), une ligne d'objectif de 2 px avec son étiquette, la semaine en cours en contour.
     - **Justesse du coach :** barre segmentée fine de 8 px, gardé (os), modifié (`--coach`) et refusé (`--dust`), avec une légende (pastille et valeur) puisqu'il y a 3 parts.
3. **Vues détaillées** (`/progres/detail?q=`) :
   - **progression :** puces d'exercice défilantes, `ChartPro`, puis la liste des séances de la période, chacune ouvrant l'Historique ;
   - **équilibre :** barres horizontales pleine largeur avec la plage cible en bande ; un tap sur une barre montre les exercices qui comptent ;
   - **régularité :** colonnes par semaine, et un lien vers le calendrier ;
   - **coach :** la barre segmentée en grand, les dernières suggestions, et un lien vers le journal.
4. **Fiche exercice (S13)** :
   - `ChartPro` de la meilleure série (charge × reps estimée, ou la métrique que `src/lib/progress` fournit déjà), avec les records en losange et les puces de période ;
   - la liste des séances reste dessous ;
   - « Barreau actuel » devient la formulation de R4.
5. **Historique (S17)** en calendrier (`01-vision.md` §5.8) :
   - **Grille :** 7 colonnes, semaine commençant le lundi, cases carrées avec un écart de 4 px. Séance en `--bone`, record en `--pr`, aujourd'hui en contour de 2 px, jour prévu en contour pointillé (jours du plan).
   - **Navigation :** mois en titre de section, flèches de 56 px et balayage horizontal.
   - **Détail d'un jour :** un tap montre sous la grille la séance du jour, avec le contenu de détail actuel (séries, Corriger, Supprimer) dans une zone.
   - **Résumé du mois :** « {n} séances · {r} records · {s}/{t} semaines au rythme ».
   - **Accessibilité :** chaque jour est un bouton, avec un `aria-label` du type « mardi 12 décembre, Corps entier A, record ».

**Acceptation :**
- e2e complets, et de nouveaux e2e pour le curseur (glisser, la bulle montre la valeur), le clavier, la période, le calendrier et le tap sur un jour ;
- banc `--only S12,S13,S17` ;
- regarder S12 et la vue détaillée progression en sombre, S17 en clair.

### API du socle V0 (fusionné, à utiliser tel quel dans V1 et V2)

- **`SessionProgress { done, total, current?, label? }`**, alimenté par `exerciseProgress(session)` de `$lib/session`.
  - `SessionHeader` reçoit `{ elapsed, done, total, current?, voice?, voiceText?, voiceAlert?, posed?, paused?, onpause? }`. L'horloge n'est plus affichée.
- **`GhostDigits { text, cells?, live?, children?, class? }`**, ainsi que `ghostText()`.
  - Une cellule par caractère : chaque chiffre est posé sur son « 8 ».
  - La taille vient de la police du parent.
  - Le plafond `cqi` du minuteur posé est calculé dans `RestRing`.
- **`CoachBadge { text, onclick?, label?, testid? }`** : sans `onclick`, c'est un simple `span`. La cible est `--why-hit` (56 px en séance).
- **`celebrate(node, 'set' | 'record')`** :
  - il renvoie `{ finished, update, destroy }` et s'utilise aussi en `use:celebrate={'set'}` ;
  - classes : `.m-count-pop`, `.m-ripple`, `.m-ripple-pr`, `.m-stamp` ;
  - il est seulement visuel : les vibrations et les sons restent ceux de R3.
- **Nouveaux jetons :** `--ghost`, `--b-1`, `--b-2`, `--bar`, `--pill-y`, `--pill-x`, `--t-tag`, `--d-stamp`, `--d-ripple`, `--ripple-w`. `--hazard` a été supprimé.
- **Reste à faire en V1 :** le bandeau d'annulation posé en clair, et la barre os du bord du minuteur posé, dans l'ancien style.
- **À faire en V2 :** aligner `RecordStamp` sur −4° (aujourd'hui −5°).
