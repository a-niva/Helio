---
name: audit-ux-helio
description: Audit méthodique des maquettes (mockups/) et de la spec (spec/, SPEC.md) de Helio pour produire un plan d'amélioration UI/UX unique, concis et directement exécutable par un autre LLM. Utiliser pour un audit de la spec ou des maquettes ; pour juger ou refondre l'app rendue, utiliser refonte-visuelle-helio.
---

# Audit UI/UX Helio — méthode

## But
Produire **un seul fichier** `AUDIT-UX.md` (racine du projet) qui donne au LLM suivant des changements **explicites, priorisés, localisés** pour un saut qualitatif : ergonomie, parcours, hiérarchie visuelle, espacements, composants, animations, accessibilité. Pas de code, pas de prose décorative.

## Contexte produit à garder en tête
- PWA de musculation **à la maison**, usage **personnel**, téléphone posé ou en main, mains souvent occupées/sales, souffle court, distance 1–2 m de l'écran.
- La voix est un canal **léger** (compter, annoncer), le tap reste le filet de sécurité.
- Le coach décide ; l'interface doit rendre ses décisions **lisibles et contestables**.

## Étapes

### 1. Lire les sources (une passe chacune, ne pas relire)
1. `SPEC.md` → vision, principes, périmètre.
2. `spec/01-ecrans.md`, `02-parcours.md` → inventaire écrans et parcours attendus.
3. `spec/08-design-system.md` → jetons, typo, composants, mouvement.
4. `spec/03`, `04`, `05`, `07` → contraintes coach, voix, appareil, engagement qui pèsent sur l'UI.
5. `spec/06-architecture.md` → seulement les contraintes qui limitent l'UI (budgets, hors ligne).
6. `mockups/style.css` puis chaque `mockups/NN-*.html`, puis `prototype.html`, `index.html`, `README.md`.

### 2. Construire la grille écran × parcours
Pour chaque écran : rôle, moment du parcours, posture (main / posé / distance), action principale attendue. Relever les **écarts maquette ↔ spec** (écran prévu sans maquette, élément maquetté absent de la spec, contradiction).

### 3. Évaluer chaque écran avec la même grille (noter seulement les défauts)
| Axe | Questions |
|---|---|
| A. Tâche | L'action principale est-elle évidente en < 1 s ? Une seule action primaire ? |
| B. Contexte gym | Lisible à 1,5 m ? Cibles ≥ 56 px en séance ? Utilisable d'une main / sans regarder ? |
| C. Hiérarchie | Ordre de lecture = ordre d'importance ? Bruit, redondance ? |
| D. Espacements | Grille 4/8 respectée ? Rythme vertical cohérent ? Zones de pouce ? |
| E. Composants | Cohérence entre écrans, états (vide, chargement, erreur, désactivé, actif) présents ? |
| F. Retour & mouvement | Chaque action a un retour (visuel, haptique, son) ? Transitions qui expliquent l'état ? `prefers-reduced-motion` ? |
| G. Voix | État micro toujours visible ? Ce qui a été compris est-il affiché et corrigeable ? |
| H. Coach | Décision + raison en une ligne ? Possibilité de contester ? |
| I. Accessibilité | Contraste AA (AAA pour chiffres de séance), focus, libellés, daltonisme. |
| J. Texte | Microcopie courte, verbes d'action, ton constant, pas de jargon. |

### 4. Évaluer les parcours de bout en bout
Premier lancement, séance type (préparer → séries → repos → bilan), interruption/reprise, remplacement d'exercice, erreur vocale, retour après absence. Compter les taps, repérer impasses, ruptures de contexte, confirmations inutiles.

### 5. Évaluer le système transversal
Jetons (couleurs, typo, rayons, ombres, espacements), échelle typographique, grille, iconographie, système de mouvement (durées, courbes, chorégraphie), sons/haptique, thème clair/sombre.

### 6. Formuler les recommandations
Chaque recommandation = une ligne de tableau ou une puce avec :
- **ID** (`G-01` global, `E04-02` écran 04, `P-03` parcours, `DS-05` design system, `M-02` mouvement)
- **Problème** (constat factuel, cite le fichier)
- **Changement** (quoi exactement, valeurs chiffrées : px, ms, courbe, jeton)
- **Pourquoi** (bénéfice utilisateur, ≤ 1 ligne)
- **Priorité** P0 (bloque l'usage / cœur de séance), P1 (gain fort), P2 (finition)
- **Impact spec** : fichier(s) `spec/` ou lot `PLAN-DEV.md` à modifier

Règles : chiffrer plutôt qu'adjectiver ; une idée par ligne ; pas de doublon (référencer l'ID) ; rester dans le périmètre (usage perso, maison, pas de social).

### 7. Structure imposée de `AUDIT-UX.md` (organisée par lot de `PLAN-DEV.md`)
0. Mode d'emploi pour un agent + tableau des lots concernés (fiche, nombre de P0) + décisions prises.
1. Socle commun, lu par tout lot d'interface : persona de référence, changements structurants, principes ajoutés (avec test vérifiable), jetons (couleurs par rôle et par thème, espacements, typo, mouvement), composants partagés, **lexique d'interface** (règles de ton + textes de référence numérotés `L-xx`).
2. Une fiche autonome par lot : dossiers possédés (repris de `PLAN-DEV.md`), dépendances, tableau des changements (ID, écran, changement, prio), tests d'acceptation. Chaque recommandation a un seul lot propriétaire ; exceptions de possession signalées explicitement.
3. Ordre d'exécution (étapes, parallélisme).

Rédiger chaque texte d'interface en se demandant : « le persona, essoufflé, à 1,5 m, comprend-il en 2 s ? »

### 8. Contrôle final
- Chaque ID est unique et actionnable sans relire les maquettes.
- Toute valeur est chiffrée ou renvoie à un jeton nommé.
- Fichier < ~900 lignes ; aucune phrase d'introduction inutile.
- Aucun secret ni donnée client.
