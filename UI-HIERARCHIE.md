# Hiérarchie, tailles, espacements — règles et méthode de correction

> Audit du 20/12/2026 (captures téléphone + captures 360 px thème clair : Aujourd'hui, Plan, Progrès,
> Réglages, Mon matériel, Ton plan). Complète `spec/08-design-system.md` ; en cas de conflit, ce
> document gagne pour les **écrans calmes** (hors séance). Les écrans de séance gardent leurs règles
> (chiffres géants, lecture à 2 m).

## 1. Constat

Sur l'écran **Plan** (et partout où `Zone` / `.t-label` sert d'en-tête) :

| # | Problème | Où on le voit | Cause dans le code |
|---|---|---|---|
| P1 | **Le titre de section est l'élément le plus faible de l'écran** : mono 13 px, gris, espacé. L'œil le saute. | « CYCLE EN COURS », « SEMAINE TYPE », « OBJECTIF DE LA SEMAINE », « PLUS », « DONNÉES », « TA SEMAINE TYPE » | `Zone .cz-label` = `--t-label` + `--dust` ; ~80 `.t-label` posés à la main |
| P2 | **Les titres de ligne ont la taille du texte** (17 px / 600 vs corps 17 px / 500). | lignes « Lun. · Corps entier A », « Séances par semaine », lignes Réglages | `ListRow .lr-title` = `--t-body` |
| P3 | **Sections et lignes séparées par le même trait** (1 px `--line`) → on ne voit pas où une section commence. | Plan, Ton plan, Réglages, Matériel | `Zone .cz { border-top: 1px }` + `ListRow { border-bottom: 1px }` |
| P4 | **Le contenu déplié n'appartient visiblement à rien** : réglages d'Haltères au même niveau que la ligne Haltères. | Mon matériel | pas de conteneur ni de retrait pour le détail |
| P5 | **Valeurs hors d'échelle** : un « 1 » en display 40 px à droite d'une ligne écrase son libellé ; à l'inverse un titre de zone (« SEMAINE 1 SUR 4… ») en H2 sous un label minuscule. | Plan « Séances par semaine 1 » | valeurs ad hoc (`--t-ctx`, 22 px…) |
| P6 | **Le rythme vertical est plat** : espace avant une section ≈ espace entre deux lignes. | Plan, Ton plan | `--gap-out` faible, `padding-top: --s-4` partout |
| P7 | **Icônes de section et icônes de ligne identiques** (même taille, même gris) → bruit, pas de repère. | Plan (calendrier devant chaque jour) | icônes 18–22 px partout |
| P8 | **Notifications (toast) pleine largeur, fixées à 128 px du bas**, quel que soit l'écran → recouvrent CTA et contenu. | « Données effacées » sur Réglages | `Toast { left/right: --s-3; bottom: --toast-bottom }` |

## 2. Règles (écrans calmes)

### R1 — Quatre niveaux, pas plus, toujours dans cet ordre

| Niveau | Rôle | Style | Token |
|---|---|---|---|
| **N1** | Titre d'écran (1 par écran) | display 48, majuscules | `--t-h1` |
| **N2** | Titre de section | **icône 24 `--bone` + display 24**, majuscules, `--bone` | `--t-section` |
| **N3** | Titre de ligne / d'élément | texte **18 / 650** `--bone` | `--t-item` |
| **N4** | Texte, sous-titre, méta | 15–17 / 500, `--dust` pour le secondaire | `--t-body`, `--t-small` |

- Le **label mono** (`--t-label`) n'est **jamais** un titre de section. Il reste pour : kicker
  dans une carte (« CYCLE EN COURS », « PROCHAINE SÉANCE »), méta (« FACULTATIF »), libellés de
  champ (« Minimum »), légendes. Un label ne vit jamais seul au-dessus d'une liste.
- N2 à 24 et non 28 : il doit dominer N3 sans crier (« OBJECTIF DE LA SEMAINE » en 28 écrasait
  l'écran). Sa force vient de la combinaison icône + display + couleur, pas de la taille seule.
- **Valeur héros** : une par écran au plus, dans une carte (R3), en `--t-ctx` 40 (ex. « SEMAINE 1
  SUR 4 »). Une valeur en bout de ligne reste ≤ 24 (`--f-num`).
- Une section **à une seule valeur** n'est pas une section : la valeur va en `aside` du titre de
  la section voisine (« objectif 3 / sem. » à droite de « SEMAINE TYPE »).

### R2 — Grille : colonne de tête, titres en saillie, traits en retrait

- Toute ligne a une **colonne de tête de 36 px** (`--lead`) : icône si les lignes sont de nature
  différente (matériel, réglages), **donnée courte** si la liste est homogène (« LUN », « MER »…
  plutôt qu'une icône répétée). Le texte commence à `--inset` (36 + 12 px).
- Le **titre de section** commence à la marge avec son icône dans la colonne de tête : il **sort**
  de la colonne de texte où vivent les lignes. C'est l'alignement différencié, pas la taille seule,
  qui le fait ressortir.
- **Traits** : uniquement entre deux lignes d'une même liste, **en retrait** (de `--inset` au bord
  droit). Jamais avant le premier ni après le dernier élément, jamais entre deux sections, jamais
  doublés (un seul propriétaire du trait : l'élément suivant).
- **Rythme** : entre sections `--gap-section` (32 px) ; titre → première ligne `--s-1` (la ligne
  porte son padding) ; ligne ≥ 56 px, 64 px pour une ligne à interrupteur.

### R3 — Cartes : réservées aux parties vraiment distinctes

- Une **carte** (`--slab`, bord `1px --line`, `--r-2`, padding `--s-4`) n'est utilisée que pour :
  1. **l'état principal d'un écran** (cycle en cours sur Plan) — kicker mono + valeur héros ;
  2. **un élément activé qui porte des réglages** (Haltères activés) : la carte englobe **la ligne
     et ses réglages** ensemble, déborde de `--s-2` pour garder icône et libellé dans les colonnes
     de la liste, et supprime les traits qui la touchent.
- Pas de carte pour une simple liste, pas de carte dans une carte. Dans une carte, les éléments
  en lecture seule perdent leur bordure (pastilles de charges : fond `--slab-2`, sans bord) ; seuls
  les contrôles (sélecteur segmenté, steppers) gardent la leur.

### R4 — Icônes : un repère, pas une décoration

- Icône de **section** : gardée, 24 px `--bone`, dans la colonne de tête (repère de scan, rappel
  des onglets).
- Icône de **ligne** : 24 px `--dust`, si les lignes diffèrent ; sinon une donnée courte (R2).
- Icône de **kicker** : 18 px `--dust`, dans les cartes.

### R5 — Densité et largeur

- Marges latérales `--pad` partout. Un écran remplit toujours sa colonne (`.l11 { width: 100% }` :
  sans elle, Plan se rétrécissait à la largeur de son contenu et se centrait — marges de 40 px).
- Sous-titre de ligne 2 lignes max ; donnée de tête alignée sur la première ligne du titre.

### R6 — Notifications (toast)

- **Jamais au-dessus d'un CTA ni d'un champ.** Position = juste **au-dessus du dock / de la barre
  d'onglets de l'écran** (`--toast-at` publié par chaque layout ; défaut = barre d'onglets +
  `--s-3`). Sur un écran sans dock ni onglets : en bas, `--s-4` au-dessus de la zone sûre.
- **Largeur au contenu** : `width: max-content; max-width: min(100% - 2*--pad, 400px)`, centré.
  Pas de pleine largeur.
- **Ne retarde jamais l'écran suivant** : l'action est faite tout de suite. Seul le bouton du toast
  prend le toucher, le reste laisse passer.
- Durée inchangée ; le contenu de la page **n'est pas** masqué : si le toast porte une action
  (Annuler), il est hors de la zone de la dernière action tapée.

## 3. Méthode de correction (à appliquer dans cet ordre)

**Principe : corriger les primitives d'abord, les écrans ensuite.** Le pilote vit dans
`src/lib/ui/hierarchy.css` (classe `hier` sur Plan et Mon matériel) ; la généralisation le replie
dans les composants.

1. **Tokens** (`tokens.css`, faits) : `--t-item`, `--t-section`, `--gap-section`, `--gap-title`.
2. **Primitives** :
   - `Zone` : règles `.hier .cz*` de `hierarchy.css` (titre N2 + icône, pas de `border-top`,
     `aside` avec valeur) ; prop `kicker?` pour les cas mono restants.
   - `ListRow` : colonne `--lead`, prop `lead` (fait), titre `--t-item`, trait en retrait porté
     par la ligne suivante.
   - `SwitchRow` : plus de `border-bottom` (le trait appartient à la liste).
   - Nouveau `Card` (R3) : variantes `hero` (kicker + valeur) et `expanded` (ligne + réglages).
   - `Toast` : R6 (fait).
3. **Écrans, un par un** (grep `t-label`, `cz-label`, `border-top: 1px`, `font: 800 .*px` dans
   `src/routes`) — chaque occurrence est classée :
   - en-tête de section → `Zone label=` (N2) ;
   - kicker / méta → reste `t-label` ;
   - trait de section → supprimé (R2) ;
   - détail déplié → `DetailPanel` (R3) ;
   - icône répétée d'une liste homogène → supprimée (R4).
   Ordre : Plan, Réglages, Mon matériel, Ton plan / onboarding, Aujourd'hui (feuilles),
   Progrès / Historique / Exercice, Bilan.
4. **Garde-fous automatiques** (Vitest, lecture des sources) :
   - aucune `.t-label` / `--t-label` directement suivie d'une liste sans titre N2 dans le même
     bloc (heuristique : `t-label` interdit dans les `<h2>` des routes calmes) ;
   - `Zone` n'a pas de `border-top` ;
   - `Toast` n'a pas `left` **et** `right` fixés.
   e2e : sur chaque écran calme à 360 px, le premier titre de section a une `font-size` ≥ 1,5 ×
   celle d'un titre de ligne, et l'espace au-dessus d'un titre de section ≥ 3 × celui en dessous.
5. **Contrôle visuel** : `tests/e2e` capture 360 px clair + sombre des 8 écrans calmes avant / après
   (spec d'audit jetable), revue côte à côte.

## 4. Hors périmètre

Écrans de séance (en main, posé, repos) : leur hiérarchie repose sur les chiffres géants ; seuls
P8 (toast) et les bugs listés dans le rapport les concernent.
