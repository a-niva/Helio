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
| **N2** | Titre de section | display **28**, majuscules, `--bone` | `--t-h2` |
| **N3** | Titre de ligne / d'élément | texte **18 / 650** `--bone` | nouveau `--t-item` |
| **N4** | Texte, sous-titre, méta | 15–17 / 500, `--dust` pour le secondaire | `--t-body`, `--t-small` |

- Le **label mono** (`--t-label`) n'est **jamais** un titre de section. Il reste pour : kicker
  au-dessus d'un titre dans une carte (« PROCHAINE SÉANCE »), méta (« FACULTATIF »), légendes de
  graphique, unités. Un label ne vit jamais seul au-dessus d'une liste.
- Écart minimal entre deux niveaux consécutifs : **×1,5 en taille** ou **changement de famille +
  graisse**. Si deux niveaux se ressemblent, l'un des deux est faux.
- Une valeur en bout de ligne ne dépasse pas N3 (`--t-item` en chiffres `--f-num` 24) ; seules
  les **valeurs héros** (une par écran, ex. compteur de séances de la semaine) peuvent monter.

### R2 — Délimiter les sections par l'espace et le titre, pas par le trait

- **Entre sections : `--s-7` (48 px)** au-dessus du titre N2. **Titre → contenu : `--s-3`**.
  **Entre lignes : 0** (la ligne porte son padding).
- **Le trait fin (`1px --line`) est réservé aux séparations *entre lignes d'une même liste*.**
  Une section ne commence plus par un trait : c'est son titre N2 + l'espace qui la délimitent.
- Proximité (Gestalt) : l'espace **au-dessus** d'un titre ≥ **3×** l'espace **en dessous**.
  Un titre doit « appartenir » à ce qui le suit.
- Une liste ne se termine pas par un trait (déjà le cas) et ne commence pas par un trait.
- Section sans titre (ex. liens de pied « Historique / Bibliothèque ») : groupe de lignes, séparé
  du précédent par `--s-7`, sans en-tête.

### R3 — Le détail appartient à son parent

- Contenu déplié / sous-réglages (P4) : **panneau `--slab-2`, rayon `--r-2`, padding `--s-4`**,
  collé sous sa ligne (pas de trait entre la ligne et son panneau). Le panneau **est** la
  délimitation ; pas de traits internes sauf entre lignes de liste.
- Un `<details>` ouvert (Réglages) suit la même règle.

### R4 — Icônes : seulement là où elles aident à scanner

- Icône de **ligne** : 24 px `--dust`, seulement si les lignes d'une même liste sont de nature
  différente (Réglages). Liste homogène (jours de la semaine) : **pas d'icône** répétée.
- Icône de **section** : supprimée (le titre N2 suffit) sauf écran à une seule section.

### R5 — Densité et largeur

- Marges latérales `--pad` partout ; rien ne touche le bord sauf les bandeaux héros assumés.
- Hauteur de ligne ≥ 56 px (cible tactile), sous-titre 2 lignes max.

### R6 — Notifications (toast)

- **Jamais au-dessus d'un CTA ni d'un champ.** Position = juste **au-dessus du dock / de la barre
  d'onglets de l'écran** (`--toast-at` publié par chaque layout ; défaut = barre d'onglets +
  `--s-3`). Sur un écran sans dock ni onglets : en bas, `--s-4` au-dessus de la zone sûre.
- **Largeur au contenu** : `width: max-content; max-width: min(100% - 2*--pad, 400px)`, centré.
  Pas de pleine largeur.
- Durée inchangée ; le contenu de la page **n'est pas** masqué : si le toast porte une action
  (Annuler), il est hors de la zone de la dernière action tapée.

## 3. Méthode de correction (à appliquer dans cet ordre)

**Principe : corriger les primitives d'abord, les écrans ensuite.** 80 % des cas passent par
`Zone`, `ListRow`, `Toast` et `.l11 .t-label`.

1. **Tokens** (`tokens.css`) : ajouter `--t-item: 650 18px/1.3 var(--f-txt)` ; `--gap-section:
   var(--s-7)` ; `--gap-title: var(--s-3)`. Aucune nouvelle couleur.
2. **Primitives** (`src/lib/ui/calm/`, `Toast.svelte`) :
   - `Zone` : titre en `--t-h2` `--bone` ; plus de `border-top` ; `margin-top: --gap-section`
     (sauf premier enfant) ; `margin-bottom` du titre `--gap-title` ; icône de section retirée
     (prop conservée pour compat, ignorée ou rendue seulement si `iconForced`). Nouveau prop
     `kicker?` pour les rares cas où un label mono doit rester au-dessus.
   - `ListRow` : `.lr-title` → `--t-item` ; `.lr-value` → `--f-num` 24 max.
   - Nouveau `DetailPanel` (R3) : `--slab-2`, `--r-2`, `--s-4`.
   - `Toast` : R6 (largeur au contenu, `--toast-at` par défaut au-dessus de la barre d'onglets).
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
