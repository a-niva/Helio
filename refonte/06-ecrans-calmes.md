# Lot C : écrans calmes en v4, avec Préparer fusionné

> 18/12/2026. Il s'appuie sur trois sources :
> - `refonte/01-vision.md` (§2 arbitrages, §3 jetons, §4 typographie, §5.6 Aujourd'hui, §5.9 écrans calmes) ;
> - le constat `refonte/00-constat.md` §5, pour les défauts de chaque écran ;
> - les règles communes de `refonte/03-plan-correctifs.md` §0.
>
> Il comprend trois sous-lots en parallèle (agents Sonnet), dont les fichiers sont disjoints.

## Grammaire commune (obligatoire pour les trois sous-lots)

- **Composants canoniques** (déjà dans `src/lib/ui/calm/`, exportés par `$lib/ui`) :
  - **`Zone`** : une section à filet avec une étiquette mono. Props `label?`, `aside?` (snippet), `testid?`, `children`.
  - **`ListRow`** : une ligne de liste.
    - Props `title`, `sub?`, `value?`, `href?` (chemin déjà passé par `resolve`), `onclick?`, `chevron?`, `trailing?` (snippet), `wrap?`, `testid?`, `label?`.
    - 56 px de haut au moins, avec un filet dessous.
  - **Les utiliser au lieu de recréer** des lignes ou des sections. S'il manque une capacité, ajoute une prop rétrocompatible et documente-la dans l'en-tête du composant. Ne duplique pas.
- **Écran calme type :**
  - `TopBar` existant : flèche de retour et titre en capitales condensées ;
  - puis des `Zone` empilées ;
  - un dock en bas seulement s'il y a une action principale.
  - Pas de carte, pas de fond pour les sections : seulement des filets.
- **Typographie :**
  - titres en capitales condensées ;
  - lignes en Archivo, le titre de ligne en 600 ;
  - étiquettes en mono capitales (`--t-label`, 13 px : un test interdit les textes sous 13 px) ;
  - chiffres en Big Shoulders ;
  - **jamais de phrase en mono.**
- **Couleur :** au plus **une** action jaune par écran ; contours de 2 px `--line` pour les boutons secondaires ; aucun lien souligné en capitales.
- **Cibles :** au moins 44 px, et 56 px dans les écrans de séance.
- **Textes :** le lexique de R4 (`src/lib/ui/strings.fr.ts`, `format.ts`), l'apostrophe `’`, et les textes donnés ici mot pour mot.
- **Tests :** mettre à jour les e2e touchés sans affaiblir ce qu'ils vérifient. Commit après chaque item.
- **Vérification visuelle :** banc `--quick --only <écrans>`, et 3 images au plus.

---

## §C1. Préparer fusionné dans une feuille « La séance » — `rv/c1-seance-feuille`, worktree `rv-c1`, ports e2e 4285 et bench 4295

**Fichiers possédés :**
- `src/lib/today/**` ;
- `src/routes/(tabs)/aujourdhui/**` ;
- `src/routes/preparer/**` ;
- les e2e `aujourdhui.spec.ts`, `preparer.spec.ts`, et les tests de `l13.spec.ts` qui passent par `/preparer`.

1. **Nouvelle feuille `SessionSheet`** (`src/lib/today/SessionSheet.svelte`), qui utilise le composant `Sheet` existant à sa hauteur haute. Elle s'ouvre depuis la zone du coach d'Aujourd'hui.
   - **Déclencheur :** la ligne « Voir et ajuster la séance › » ouvre la feuille au lieu d'aller sur `/preparer`.
   - **En-tête :** étiquette « LA SÉANCE », puis le nom de séance en titre de section (28 px, capitales).
   - **Durée, une seule commande :** les puces « 20 · 30 · 45 · 60 min », la valeur courante cochée. Le curseur et le grand « 45 min » disparaissent.
   - **Ligne de synthèse :** sous les puces, « ~44 min · 9 exercices » en Archivo 15 `--dust`, mise à jour en direct.
   - **Liste :** un `ListRow` par exercice.
     - `title` = le nom, `sub` = « 3 × 8–12 », `value` = la valeur du coach en os.
     - Une `CoachBadge` s'ajoute en `trailing` si le coach a changé la valeur (même règle qu'en séance : `coachDelta`, `src/routes/seance/seance-view.ts`). Un tap sur la valeur ou la pastille ouvre Pourquoi ? (la `WhySheet` existante).
   - **Mode « Modifier l'ordre »** : une ligne d'action texte au-dessus de la liste. Une fois actif, chaque ligne montre des boutons ↑, ↓ (44 px, contour) et × (Retirer). Le premier ↑ et le dernier ↓ sont masqués (`visibility: hidden`), et « Terminé » quitte le mode. Hors de ce mode : ni poignée, ni boutons.
   - **Exercices retirés :** ils passent dans une `Zone` « RETIRÉS » en bas, chaque ligne avec un bouton « Remettre ».
   - **« Proposer une autre séance »** : une action texte en bas de la feuille, qui reprend la régénération existante.
   - **Dock de la feuille :** « Démarrer » en jaune, la seule action jaune visible. Il démarre la séance avec les ajustements.
2. **La logique de Préparer** (durée, ordre, retraits, régénération, événements écrits) est **réutilisée telle quelle**, sans réécriture. Déplace-la dans `src/lib/today/` si elle vit dans la route, avec ses tests.
3. **La route `/preparer`** redirige (`replaceState`) vers `/aujourdhui?seance=1`, qui ouvre la feuille. On garde ainsi les liens existants et l'historique.
4. **Tests :**
   - e2e : la ligne ouvre la feuille ; changer la durée met à jour la synthèse et la liste ; Modifier l'ordre, ↑, Retirer puis Remettre ; Démarrer applique l'ordre ; `/preparer` ouvre la feuille ;
   - les e2e Préparer existants sont migrés sans affaiblir leurs assertions.

**Acceptation :** banc `--only S02,S03` (S03 sera la feuille ouverte), et regarder la feuille en sombre et en clair.

---

## §C2. Réglages, Matériel, Test de la voix, Journal du coach — `rv/c2-reglages`, worktree `rv-c2`, ports e2e 4286 et bench 4296

**Fichiers possédés :**
- `src/routes/reglages/**`, `src/routes/materiel/**`, `src/routes/test-voix/**`, `src/routes/journal-coach/**` ;
- dans `src/lib/settings/` : `EquipmentEditor.svelte`, `SwitchRow.svelte`, `Segmented.svelte`, `MiniStepper.svelte`, `l11.css` (ce fichier est partagé : ne fais que des changements compatibles avec les écrans des autres sous-lots) ;
- les e2e `reglages.spec.ts`, `materiel.spec.ts`, `test-voix.spec.ts`, `l13.spec.ts` (le journal seulement), `l8-notifs.spec.ts` si les sélecteurs changent.

1. **Réglages (S19).**
   - **Groupes :** les 7 groupes deviennent des **lignes d'accordéon** au style `ListRow`. Le titre est en Archivo 600, casse normale (« Affichage », « Voix »…). Le `sub` **résume les valeurs actuelles** (par exemple « Sombre · chiffres grands », « Voix active · moteur hors ligne »), et un chevron vers le bas tourne à l'ouverture.
   - **Contenu ouvert :** il s'affiche dessous dans une `Zone` sans étiquette, avec `SwitchRow` et `Segmented` restylés à la même grammaire.
   - **Zone « PLUS » :** des `ListRow` vers « Mon matériel », « Test de la voix » et « Journal du coach ».
   - **Zone « DONNÉES » :** « Exporter mes données », « Exporter le journal vocal » (si actif) et « Importer » en `ListRow`. « Tout effacer » est séparé en bas, en texte `--pr-text`, avec sa confirmation existante.
   - **Fin de l'aspect « panneau développeur » :** plus de groupes en mono capitales.
2. **Mon matériel (S18).**
   - **Zones :** une `Zone` par famille de matériel.
   - **Haltères :** l'interrupteur, puis, **seulement s'il est actif**, la sous-zone Réglables / Fixes, les trois `MiniStepper` (minimum, maximum, pas) et les puces des charges possibles.
   - **Inclinable :** une sous-option placée **sous** Banc, en retrait de `--s-4`, affichée **seulement si Banc est actif**. Plus d'interrupteur grisé ambigu.
   - **Élastiques :** les niveaux en puces qui tiennent sans troncature (« Moyenne » était coupé).
   - **En-tête :** la ligne « 101 exercices faisables » (le chiffre en Big Shoulders 28 px).
   - **Onboarding :** il partage `EquipmentEditor`. Garde son API stable (le sous-lot C3 l'utilise sans le modifier).
3. **Test de la voix (S20).**
   - **Consigne :** elle n'est plus criée sur 4 lignes. Titre de section en 28 px, capitales, 2 lignes au plus : « POSE LE TÉLÉPHONE À TA PLACE HABITUELLE ». Dessous, en Archivo 17 : « Compte de 1 à 20 à ton rythme, puis dis « stop ». 30 secondes suffisent. »
   - **Illustration :** le pictogramme du téléphone posé passe à 96 px.
   - **Résultats et « Mots appris » :** en `Zone` et `ListRow`.
   - **Action :** « Commencer le test » reste la seule action jaune.
4. **Journal du coach (S14).**
   - **Groupement :** les entrées sont groupées par jour, avec une étiquette mono par jour (« MAR. 16 DÉC. », au format court de R4).
   - **Ligne :** `title` = l'exercice. `sub` = la décision et son état, par exemple « Charge 22 kg · acceptée », « Reps × 14 · modifiée par toi », « Charge 20 kg · ancienne valeur gardée ».
   - **Bouton en `trailing`**, en contour, avec une **valeur concrète** :
     - « Remettre {valeur d'avant} » quand la proposition a été appliquée ;
     - « Appliquer {valeur proposée} » quand l'ancienne valeur a été gardée.
   - Les libellés génériques « Accepter » et « Garder avant » disparaissent. La logique existante d'annuler et de rétablir est réutilisée.

**Acceptation :** banc `--only S14,S18,S19,S20`, et regarder S19 et S18 en sombre.

---

## §C3. Onboarding, Ton plan, Reprise, Plan, Bibliothèque, feuille de séance S10 — `rv/c3-parcours`, worktree `rv-c3`, ports e2e 4287 et bench 4297

**Fichiers possédés :**
- `src/routes/onboarding/**` (sans toucher à `EquipmentEditor`, qui appartient à C2 : utilise-le tel quel) ;
- `src/routes/reprise/**`, `src/routes/(tabs)/plan/**`, `src/routes/bibliotheque/**` ;
- `src/routes/seance/PlanSheet.svelte` ;
- les e2e `onboarding.spec.ts`, `plan.spec.ts`, `l14.spec.ts`, `l12.spec.ts` (la bibliothèque seulement), et les tests de `seance.spec.ts` qui touchent la feuille de plan.

1. **Onboarding (S01), étapes 1, 2 et 4.**
   - **Cartes de choix :** elles sont **centrées verticalement** dans l'espace disponible, pour supprimer la moitié basse vide. Chaque carte fait 88 px de haut au moins, avec un contour de 2 px, le titre en section (28 px, capitales) et le sous-titre en Archivo 15 `--dust`.
   - **Au toucher :** la carte passe en état choisi (fond `--bone`, texte `--floor`) **pendant 150 ms**, puis on passe à l'étape suivante. En mouvement réduit, le passage est immédiat.
   - **En-tête :** progression en 4 segments, retour de R1 sur les étapes 2 à 4, et « Passer » en action texte de 44 px.
2. **Ton plan (S25).**
   - **Titre :** « TON PLAN EST PRÊT », avec la phrase existante.
   - **Semaine type :** une `Zone` « TA SEMAINE TYPE ». Un `ListRow` par jour, avec `title` = « Lun. · Corps entier A » et `sub` = les exercices (2 lignes au plus).
   - **Pris en compte :** une `Zone` « PRIS EN COMPTE », où chaque ligne commence par une coche `--ok`.
   - **Dock :** « Démarrer » en jaune, et « Modifier » en action texte.
3. **Reprise (S21).**
   - L'écran n'a jamais été capturé. Capture-le d'abord avec le jeu `retour`.
   - Puis aligne-le sur la grammaire : titre d'écran, texte, « Démarrer » en jaune, « Plus tard » en contour.
4. **Plan (S15).**
   - **Zones :** « CYCLE EN COURS » (la barre existante), « SEMAINE TYPE » (des `ListRow` : jour, séance, « 9 exercices · ~44 min ») et « OBJECTIF DE LA SEMAINE » (une ligne avec son stepper).
   - **Bibliothèque :** « Bibliothèque d'exercices » devient un `ListRow` avec chevron. Plus de bouton contour avec un texte souligné.
5. **Bibliothèque (S16).**
   - **Lignes :** `title` = le nom, `sub` = « Abdos · poids du corps · unilatéral » en Archivo, plus en mono.
   - **Repère de muscle :** une pastille de couleur avant le `sub` est permise, à condition que le nom du muscle soit écrit.
   - **État vide :** les pointillés disparaissent. À la place, la phrase existante et une action « Effacer les filtres ».
6. **Feuille « La séance » en cours de séance (S10, `PlanSheet`).**
   - **Lignes :** un `ListRow` par exercice. **Toucher la ligne = « Y aller »**, et un bouton contour « Passer » (56 px, en `trailing`) reste à droite. Les 18 liens soulignés en capitales disparaissent.
   - **En cours et terminés :** l'exercice en cours porte l'étiquette « EN COURS » et n'est pas cliquable. Les exercices terminés ont un `sub` « Fait · 3 séries », et le bouton devient « Reprendre » pour un exercice passé.
   - **Série bonus :** « + Série bonus » est une action texte sous la liste.

**Acceptation :** banc `--only S01,S25,S21,S15,S16,S10`, et regarder S01 (étape 1), S15 et S10 en sombre.
