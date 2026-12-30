# 08 — Design system

> Fait autorité sur : l'apparence et la sensation (couleurs, thèmes, typographie, espacements, composants, mouvement, son, haptique, textes d'interface).
> Implémentation de référence : `src/lib/ui/tokens.css` (jetons) et [`mockups/style.css`](../mockups/style.css) (maquettes). Version 3.0 : intègre l'audit UI/UX (`AUDIT-UX.md`).

## Direction artistique : « Fonte & Craie »

L'univers emprunte au matériel de musculation : disques olympiques calibrés, signalétique industrielle peinte au pochoir, tickets de pesée, craie sur tapis de caoutchouc. Elle est conservée pour un usage à la maison : le code couleur des disques est lisible d'un coup d'œil, son contraste sert la lecture à distance de la posture posée, et ses formes simples restent lisibles en mouvement.

**Volontairement absents :** dégradés décoratifs, verre dépoli, ombres portées décoratives, émojis, illustrations 3D, cartes empilées uniformes, mise en page de tableau de bord SaaS.

## Principes visuels

| # | Principe | Test vérifiable |
|---|---|---|
| P13 | **Continuité spatiale** : en séance, un élément qui change d'état se transforme sur place | Chaque changement de phase passe par `withTransition()` |
| P14 | **Une action primaire par écran** (jaune) | Au plus 1 élément `--action` visible |
| P15 | **Posé = 3 zones fixes** : haut contexte (40 px), centre un seul nombre (240 px), bas état de la voix + 1 ligne | S05, S06 et S07-posé utilisent `PosedLayout` |
| P16 | **Jamais la couleur seule** (muscles, récupération, séries, records) | Toute marque de couleur a un libellé ou une forme |
| P17 | **Tailles minimales** : rien d'informatif sous 13 px ; rien de lu à 1,5 m sous 32 px | Contrôle automatisé sur `dev/ui` |
| P18 | **Le bleu mène au « Pourquoi ? »** par le glyphe `◆` (cible 44 px) ; le chiffre reste éditable | Test : tap sur `◆` → S14 |

## Couleurs et thèmes

Tous les jetons sont définis sur `:root` (thème sombre) et redéfinis sous `[data-theme="light"]`. Réglage **Sombre** (défaut) · **Clair** · **Système** (suit `prefers-color-scheme`). Le changement est immédiat, sans rechargement, avec une transition de couleurs de 200 ms. La posture posée suit le thème. Les ratios sont vérifiés par un test automatisé (L3b).

| Jeton | Sombre | Clair | Rôle |
|---|---|---|---|
| `--floor` | `#11110F` | `#F4F1EA` | Fond |
| `--slab` / `--slab-2` | `#1B1A17` / `#25231F` | `#E8E3D8` / `#DCD6C9` | Surfaces, champs, feuilles |
| `--line` | `#38352F` | `#CFCABE` | Filets et bord de carte (décor) |
| `--outline` | `#6B665C` | `#837D72` | Contour de tout ce qui se touche ou se remplit (≥ 3:1) |
| `--bone` | `#F2EDE3` | `#11110F` | Texte principal (≥ 14:1) |
| `--dust` | `#A39D92` | `#4A463F` | Texte secondaire (≥ 7:1) |
| `--dust-on-slab` | `#B5AFA4` | `#4A463F` | Texte secondaire sur `--slab` (≥ 7:1) |
| `--mute` | `#6E695F` | `#8A847A` | Filets et icônes inactives **uniquement, jamais du texte** |
| `--posed` | `#000000` | `#FFFFFF` | Fond de la posture posée |
| `--action` / `--on-action` | `#FFC21A` / `#11110F` | `#E0A800` / `#11110F` | Action principale et bande hachurée, **exclusivement** (disque 15 kg) |
| `--current` / `--on-current` | `--bone` / `--floor` | idem | Série, jour ou barreau en cours |
| `--timer` / `--timer-track` | `--bone` / `--slab-2` | idem | Anneau de repos, barre isométrique ; 10 dernières secondes : `--ok` |
| `--coach` | `#7FB2FF` | `#17469E` | Proposé par Helio : valeur, voix, explication (disque 20 kg) |
| `--caution` | `#E8A33D` | `#6E4700` | Avertissement non grave, toujours avec icône triangle |
| `--pr` / `--pr-text` | `#FF4B2B` / `#FF7A5E` | `#C92A10` / `#961C06` | Record, prudence (disque 25 kg) ; `--pr-text` pour le texte < 24 px |
| `--ok` | `#5BC27A` | `#1F7A3E` | Objectif atteint (disque 10 kg) ; en clair, marques et grands chiffres seulement |
| `--selected` | contour 2 px `--bone` + coche | idem | Case ou pastille choisie (hors action principale) |
| `--recov-0/1/2` | `--bone` 100 % · `--bone` 45 % · hachures 45° `--dust` | idem | Récupération musculaire : prêt · récupère · fatigué |
| `--m-1…8` | 8 teintes désaturées (pectoraux, cuisses, dos, abdominaux, épaules, bras, fessiers, mollets) | idem | Muscles, ordre fixe, toujours avec le nom du muscle |

**Règles :** le bleu signifie toujours « proposé par Helio » ; le rouge est réservé aux records et à la prudence ; le jaune n'est jamais utilisé pour une sélection, un état en cours ou un avertissement ; aucune couleur en dur hors `tokens.css` (SVG compris : `currentColor` ou `var(--…)`).

## Typographie

| Jeton | Police | Taille / interligne | Usage |
|---|---|---|---|
| `--t-giant` | Big Shoulders Display 800 | 240 / .85 | Compteur posé, chrono isométrique, repos posé |
| `--t-huge` | Big Shoulders Display 800 | 120 / .9 | Compteur et repos en main |
| `--t-value` | Big Shoulders Display 800 | 88 / .9 | Charge et reps (S04) |
| `--t-h1` | Big Shoulders Display 900, capitales | 48 / .92 | Titre d'écran, nom d'exercice |
| `--t-ctx` | Big Shoulders Display 800, capitales | 40 / 1 | Contexte en posture posée |
| `--t-h2` | Big Shoulders Display 800, capitales | 28 / 1 | Titre de section, valeur de liste |
| `--t-body` | Archivo 500 | 17 / 1.45 | Texte, note du coach |
| `--t-small` | Archivo 500 | 15 / 1.4 | Sous-texte |
| `--t-label` | JetBrains Mono 600, capitales, +0,1 em | 13 / 1.25 | Étiquettes |
| `--t-data` | JetBrains Mono 500, chiffres tabulaires | 15 / 1.4 | Tableaux, historique |

- Compteur posé : 240 px (« Énorme », défaut) ou 180 px (« Grande ») ; un nombre de 3 chiffres ou un temps de 4 caractères se réduit pour tenir dans la largeur utile.
- `font-variant-numeric: tabular-nums` sur tout nombre qui change.
- Unités toujours affichées, après une espace insécable : `24 kg`, `× 15`, `45 s`, `1:30`.
- **Auto-hébergement :** sous-ensembles WOFF2 précachés ; `font-display: swap` ; polices de repli réglées (`size-adjust`, `ascent-override`) pour éviter tout décalage.

## Espacements et mise en page

| Règle | Valeur |
|---|---|
| Échelle `--s-1…8` | 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 px ; aucune autre valeur |
| Gouttière `--pad` | 16 px sous 400 px de large, 20 px au-delà |
| Rythme vertical | Entre sections 32 px ; étiquette → contenu 8 px ; ligne de liste ≥ 56 px |
| Zone pouce (séance) | Actions et steppers dans les 280 px du bas ; dans les 120 px du haut, seul Pause est actionnable |
| Safe areas | `env(safe-area-inset-*)` ; bande hachurée sous la barre d'état système |
| Rayons | `--r-1` 2 px (pastilles) · `--r-2` 4 px (boutons, champs) · feuille 12 px en haut |
| Cibles | 44 px minimum partout ; 56 px en séance ; steppers 64 px ; boutons 72 ou 88 px |

## Postures

| | En main (S04, S07) | Posée (S05, S06, S07-posé) |
|---|---|---|
| Distance de lecture | 30–40 cm | 1,5–2,5 m |
| Chiffres | `--t-value` / `--t-huge` | `--t-giant` |
| Cibles | Steppers 64 px, bouton principal 88 px, tiers inférieur | Écran entier = une cible par **appui maintenu 300 ms** ; `±` de 56 px exclus de la zone |
| Information | Rail, rappel de la dernière fois, actions secondaires | `PosedLayout` : exercice + série, un seul nombre, état de la voix |
| Fond | `--floor` | `--posed` |
| Commande principale | Pouce | Voix |

## Composants

| Composant | Spécification |
|---|---|
| Bouton principal | 72 ou 88 px, pleine largeur, `--action`, libellé Big Shoulders capitales, liseré inférieur sombre de 4 px |
| Bouton secondaire | 56 px, contour 2 px `--outline` ; variante pleine `--bone` pour « Passer » |
| Bouton texte | 44 px, Archivo 600 15 px, `--dust` |
| `SessionHeader` | 56 px : Pause 48 px · chrono de séance · `SessionRail` compact · pastille voix + état en texte ; posée : opacité 60 % |
| `SessionRail` | 1 segment par série de la séance, groupés par exercice ; fait = plein `--bone`, en cours = contour `--current` pulsé (1,6 s), à venir = `--line`, passé = barré |
| `RangeGauge` | Barre 8 px (posée : 12 px) de 0 à `haut + 3`, crans au bas et au haut de la fourchette, au-delà : `--ok` |
| `HoldToConfirm` | Appui ≥ 300 ms, anneau de progression au point de contact, haptique 20 ms ; bloqué 1,5 s après une bascule de posture ; Entrée, Espace et lecteur d'écran confirment immédiatement |
| `CoachValue` | Valeur `--coach` + glyphe `◆` (cible 44 px) → S14 ; valeur modifiée par l'utilisateur → `--bone`, sans glyphe |
| Stepper | 64 px, `--slab-2` ; appui long : répétition (300 ms puis 80 ms) ; haptique par pas ; désactivé expliqué par une infobulle de 2 s |
| `Chip` (pastille) | 56 px (48 px hors séance) ; neutre · proposé (contour `--coach`) · choisi (`--selected`) |
| `ExerciseRow` | Nom · pastille muscle + nom du muscle · schéma · valeur `--t-h2` avec unité ; ≥ 56 px ; jamais de carte |
| Note du coach | Filet gauche 3 px `--coach`, `--t-small` |
| `Sheet` (feuille basse) | Poignée 44 × 4 + bouton Fermer 44 px ; crans 50 % / 90 % ; rayon 12 px en haut |
| `Toast` (bandeau d'annulation) | 5 s, barre de temps `--action`, « Annuler » ; posée : pleine largeur, 88 px, `--t-h2` |
| `Banner` | 48 px, haut de la zone de contenu, filet `--caution`, icône + phrase + action ; jamais modal |
| `RestRing` | En main : anneau 18 px, centre `--t-huge` 88 px ; posée : trait 8 px en bord d'écran ; `--timer`, 10 dernières secondes `--ok` |
| `PosedLayout` | Grille P15 sur `--posed`, bande hachurée |
| Anneau vocal | 64 px posé, 20 px dans l'en-tête ; états de S22 ; pulsation pilotée par le niveau du micro |
| Compteur vocal | Gris tant que rien n'est compté, `--bone` dès le premier nombre, `--ok` au-delà de la cible ; impulsion de 120 ms ; défilement des nombres comblés |
| `RecordStamp` | Cadre double `--pr`, rotation −5°, Big Shoulders capitales ; entrée animée |
| Bande hachurée | Diagonales `--action` / `--floor` de 9 px, 6 px de haut : mode séance |
| Carte de récupération | Silhouette au trait, muscles en `--recov-0/1/2` + une phrase (« Dos : encore en récupération, prêt jeudi. ») |
| `EmptyState` | Écran vide : pictogramme, une phrase, une action utile |

## Textes longs et unités

- Noms d'exercice : 2 lignes maximum, puis réduction jusqu'à 80 %, puis troncature avec nom complet à l'appui long.
- Charges : jusqu'à 6 caractères (`2 × 24`) sans réduction ; au-delà, réduction automatique.
- **Jeu de chaînes de test obligatoire** : « Développé couché incliné aux haltères prise neutre », `2 × 22,5 kg`, `1:30`, compteur à 3 chiffres (100 reps).

## Mouvement

| Jeton | Valeur |
|---|---|
| `--d-1…5` | 80 · 120 · 200 · 320 · 600 ms |
| `--e-out` | `cubic-bezier(.2,.8,.2,1)` |
| `--e-inout` | `cubic-bezier(.65,0,.35,1)` |
| `--e-spring` | `linear(0,.55 15%,1.04 38%,.99 58%,1)` |

| Déclencheur | Effet | Durée / courbe |
|---|---|---|
| Nombre compté | Impulsion 1,06 → 1 ; gris → `--bone` au premier nombre | 120 ms `--e-out` |
| Nombres comblés | Défilement des chiffres intermédiaires | 40 ms chacun |
| Au-delà de la cible | Fondu vers `--ok` | 200 ms |
| Série validée | Le compteur se réduit vers son segment du rail (élément partagé), puis l'anneau de repos se dessine | 320 ms `--e-out` |
| Annuler | Inverse de « série validée » | 320 ms |
| Bascule de posture | Compteur partagé 120 → 240 px ; éléments en main sortent de 16 px vers le bas | 320 ms `--e-inout` |
| Repos : 10 dernières secondes | Anneau → `--ok`, chiffres 1 → 1,04 chaque seconde | 200 ms |
| Fin de repos | Voile `--bone` 8 % + double vibration + son | 160 ms |
| Record | Tampon : échelle 1,6 → 1, rotation −14° → −5° | 600 ms `--e-spring` |
| Feuille basse | `translateY(100%) → 0`, voile 0 → 74 % | 200 ms `--e-spring` |
| Bandeau | +16 px et fondu | 120 ms |
| Recomposition de liste | FLIP ; ligne retirée barrée puis repliée ; valeur changée : flash `--coach` 15 % | 200 ms |
| Navigation | Glissement 24 px + fondu ; onglets : fondu | 200 / 120 ms |

Mécanisme : `withTransition(fn)` (dans `src/lib/ui/motion.ts`) enveloppe `document.startViewTransition` (Chrome Android ≥ 111), avec repli en fondu. Éléments partagés : `counter`, `exercise-title`, `set-<n>`, `timer`. Le DOM n'est jamais reconstruit en entier à chaque événement.

Avec `prefers-reduced-motion` : toute transformation devient un fondu de 120 ms ; aucune pulsation ; les décomptes changent sans animation.

## Langage sonore et haptique

| Événement | Son | Vibration (Android) |
|---|---|---|
| Série validée | « Clac » sec (disque posé), 80 ms | 20 ms |
| Commande vocale comprise | « Tac » grave, 60 ms | 15 ms |
| Commande non comprise | Deux notes descendantes | — |
| Nombre compté | Aucun son | — |
| Relance du micro | Aucun son | — |
| Repos : 10 s restantes | Tic discret (verbosité complète) | — |
| Fin de repos | Deux coups métalliques | 2 × 60 ms |
| Décompte isométrique (3-2-1) | Trois tics, le dernier plus aigu | — |
| Record | Disque qui tombe + résonance, 600 ms | 40-80-120 ms croissant |
| Annulation | Glissement inversé | 10 ms |
| Pas de stepper (y compris répétition) | — | 8 ms, au plus 1 toutes les 80 ms |
| Cran de curseur | — | 8 ms |
| Fin d'appui maintenu | « Clac » (= série validée) | 20 ms |
| Action refusée | — | 2 × 30 ms |

Sons courts, percussifs et métalliques, tous désactivables ; volume relatif Faible (0,4) · **Moyen (0,7)** · Fort (1,0). Chaque annonce vocale est précédée d'un son.

## Iconographie

Trait de 2 px, extrémités carrées, grille de 24 px, jeu restreint d'environ 30 icônes en SVG (aucun glyphe texte : `❚❚`, `···`, `✓`, `◆` sont des SVG) ; aucune icône sans libellé dans la boucle de séance.

## Textes d'interface

**Persona de référence** : voir [`SPEC.md` § Persona](../SPEC.md#persona-de-référence). Question de contrôle : « Sam, essoufflé, à 1,5 m, comprend-il en 2 secondes ? »

**Règles de ton :**
- Tutoiement ; **8 mots au plus en séance**, 20 ailleurs.
- Boutons : un verbe, 1 à 3 mots (« Démarrer », « Série faite », « Reprendre »).
- Chiffres en chiffres ; espace insécable entre nombre et unité, à l'intérieur des guillemets « », et devant ? : ; !
- Pas de point d'exclamation, pas de « Super », pas d'émoji.
- Jamais : « tu as manqué », « tu n'as pas », « dommage », « oups », « erreur », « raté », « échec » : dire ce qui se passe et ce qu'on peut faire.
- Le coach parle à la 1re personne seulement dans ses notes ; l'interface reste directe.
- Jargon interdit : « PDC », « RIR », « 1RM » (hors S12) ; dire « poids du corps », « réserve », « force estimée ».

**Textes de référence** : les 37 textes `L-01` à `L-37` vivent dans `src/lib/ui/strings.fr.ts` (source : `AUDIT-UX.md` §1.9). Tout texte de séance passe par ce fichier ; la liste des mots interdits est vérifiée par test (L14).
