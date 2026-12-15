# Maquettes Helio

Ouvrir `index.html` dans un navigateur pour voir les 8 écrans côte à côte (polices chargées depuis Google Fonts, connexion requise pour le rendu exact).

**Format :** HTML + une feuille CSS partagée (`style.css`, qui porte tous les jetons de design). Ce format a été choisi parce qu'il donne un rendu net à toute taille, s'ouvre sans outil et reste léger : chaque écran ne contient que sa structure. Cadre : 390 × 844 px (iPhone 14/15).

| Fichier | Écran (voir `SPEC.md` §6) | Ce qu'il montre |
|---|---|---|
| `01-onboarding.html` | E1 · Onboarding (étape 3/4) | Une question par écran, gros choix, « Passer » toujours visible |
| `02-aujourdhui.html` | E2 · Aujourd'hui | Séance du jour, charges suggérées en bleu, note du coach, « Démarrer » dans la zone du pouce |
| `03-seance.html` | E3 · Série active | Chiffres en 96 px, steppers 64 px, bouton « Série faite » de 88 px : un tap par série |
| `04-repos.html` | E4 + E5 · Repos et disques | Saisie RIR en un tap, anneau de repos, barre chargée aux couleurs des disques |
| `05-bilan.html` | E7 · Bilan | Tampon « RECORD », ressenti en 3 choix, ajustements annoncés, rythme intact |
| `06-progres.html` | E8 · Progrès | Courbe du 1RM estimé avec bande d'incertitude, volume par muscle avec cible, records |
| `07-pourquoi.html` | E9 · Pourquoi ? | Explication d'une suggestion, données utilisées, confiance, 4 façons de reprendre la main |
| `08-reglages.html` | E13 · Réglages | Autonomie du coach, progression, séance, affichage (thème, main dominante) |
| `index.html` | Galerie | Palette et tous les écrans |
| `style.css` | Jetons et composants | Couleurs, typo, boutons, pastilles, lignes, feuille modale, tampon |

## Direction artistique : « Fonte & Craie »

- **Palette tirée des disques olympiques** : jaune 15 kg pour l'action principale, bleu 20 kg pour tout ce que propose le coach, rouge 25 kg pour les records, vert 10 kg pour les séries réussies, sur un noir caoutchouc chaud (`#11110F`) et un texte blanc os (`#F2EDE3`).
- **Typographie** : Big Shoulders Display (chiffres et titres condensés, style signalétique industrielle), Archivo (texte), JetBrains Mono (étiquettes et données tabulaires, style ticket de pesée).
- **Formes** : angles vifs (4 px maximum), listes à filets plutôt que cartes empilées, bande hachurée jaune et noire pour signaler le mode séance.
- **Ergonomie** : actions dans le tiers inférieur, cibles de 56 à 88 px en séance, contraste ≥ 7:1 sur les chiffres, aucune saisie clavier nécessaire pendant une série.
- **Volontairement absent** : dégradés, verre dépoli, ombres décoratives, émojis, cartes uniformes, mise en page de tableau de bord SaaS.
