# Grille d'audit visuel Helio

## 1. Protocole par écran (ordre fixe, aucun test sauté)
| # | Test | Matière | Ce qu'on écrit |
|---|---|---|---|
| T1 | **Coup d'œil de 5 s** : regarder la capture nette 5 s, puis la cacher | Nette | Les 3 éléments retenus, dans l'ordre, comparés à l'ordre voulu |
| T2 | **Flou** : quelles masses dominent ? L'action principale ou le chiffre clé émerge-t-il ? | Floutée | Masse dominante, masses parasites |
| T3 | **Niveaux de gris** : la hiérarchie tient-elle sans la couleur ? La couleur porte-t-elle trop de sens ? | Gris | Niveaux confondus |
| T4 | **Grille** : alignements, marges, rythme vertical, cohérence intra-groupe < inter-groupe | Grille | Éléments décalés, écarts irréguliers (en px) |
| T5 | **Retrait** : que peut-on enlever sans perte ? Quelle redondance ? | Nette | Éléments à retirer ou fusionner |
| T6 | **Famille** : cet écran ressemble-t-il à ses voisins ? Même en-tête, titres, lignes, boutons, états vides ? | Planches contact | Ruptures avec les autres écrans |
| T7 | **Situation** : Sam, essoufflé, à 1,5 m, mains moites, comprend-il et agit-il en 2 s ? Pouce, distance, posture | Variante à distance, 360 px, paysage | Échec ou réussite, et pourquoi |
| T7b | **Inclusion** : la page reste-t-elle lisible avec la police à 200 % ? Les marques de couleur restent-elles distinctes en deutéranopie ? Le mouvement réduit est-il prévu ? | Variantes police et deutéranopie | Ce qui casse |
| T7c | **Contenu** : chaque information est-elle utile maintenant ? Que manque-t-il ? L'écran tient-il avec J1 et avec Vétéran ? | Planche des jeux de données | Informations à retirer, déplacer ou ajouter ; rendu vide ou surchargé |
| T8 | **Textes** : relire chaque texte visible et le réécrire. On garde l'original seulement si la réécriture n'est pas meilleure | Planche textes | Tableau avant / après |
| T9 | **Retours** : chaque élément interactif a-t-il un état pressé ? Une confirmation ? Une vibration ou un son ? Un état d'erreur rattrapable ? | Nette + code | Éléments sans retour |
| T10 | **Mouvement et fluidité** : chaque transition dit-elle d'où vient et où va l'élément ? Durée, courbe, chorégraphie, version réduite. Fluide avec le processeur bridé ×4 ? | Bandes, mesures de fluidité | Transitions muettes, gratuites ou saccadées ; images perdues |
| T10b | **Parcours** : comment arrive-t-on ici, et comment en repart-on ? Le retour Android fait-il ce qu'on attend ? Un tap peut-il être économisé ? | Films de parcours | Taps en trop, impasses, surprises |
| T11 | **Référence** : citer la meilleure app de cette catégorie d'écran (pour la mécanique, sans copier son identité) et nommer l'écart | — | Écart en 1 ligne |
| T12 | **Moment** : quelle émotion cet écran doit-il laisser ? Y parvient-il, la première fois et la centième ? | — | Émotion visée et réelle |
| T13 | **Rupture** : et si cet écran n'existait pas, ou fonctionnait tout autrement ? | — | 1 hypothèse de rupture, même rejetée |

## 2. Mesures automatiques (`mesures.json`) et seuils
| Mesure | Seuil |
|---|---|
| Styles de texte distincts (famille, taille, graisse, interligne) par écran, hors chiffre géant | ≤ 5 |
| Marges, paddings et écarts hors de l'échelle `--s-*` | 0 |
| Couleurs calculées absentes des jetons | 0 |
| Contraste du texte | ≥ 4,5 (≥ 3 à partir de 24 px), chiffres de séance ≥ 7 |
| Cibles tactiles | ≥ 44 px, ≥ 56 px en séance |
| Éléments `--action` visibles | ≤ 1 (P14) |
| Texte sous 13 px | 0 (P17) |
| Texte tronqué involontairement (`scrollWidth > clientWidth`) | 0 |
| Débordement horizontal de la page | 0 |
| Boîtes bordées imbriquées (carte dans carte) | profondeur ≤ 2 |
| Décalage de mise en page pendant une transition | 0 |
| Délai entre le toucher et le premier retour visuel | ≤ 100 ms |
| Images par seconde pendant une transition, processeur bridé ×4 | ≥ 50 |
| Tâches longues (> 50 ms) pendant une transition | 0 |
| INP des taps principaux, processeur bridé ×4 | ≤ 200 ms |
| Démarrage à froid jusqu'au premier écran utile, processeur bridé ×4 | ≤ 1,5 s |
| Police à 200 % : texte coupé ou qui se chevauche | 0 |
| Élément interactif sans état pressé visible | 0 |

## 3. États à capturer par écran
Pour chaque écran, dans les **4 jeux de données** (J1, Régulier, Vétéran, Retour) quand ils changent le rendu.

Selon l'écran :
- **États de contenu :** nominal, vide (première fois), chargement, erreur, hors ligne, texte long (nom d'exercice de 40 caractères), valeur extrême (charge 3 chiffres, 0 séance, 100 séances).
- **Interaction :** pressé (souris enfoncée pendant la capture), désactivé, avec la feuille ouverte, clavier ouvert s'il y a une saisie.
- **Contexte :** mode installé ou navigateur, encoches et zones sûres (360×780 avec des marges sûres simulées), paysage pour S05, S06 et S07P.
- **Selon l'écran :**
  - en séance : posture main ou posée, voix active ou coupée, et pour la voix les états d'écoute (S22) ;
  - les variantes métier : unilatéral, isométrique, record, reprise, décharge.

## 4. Axes de notation (0–5)
Ancres communes :
- **1** : défaut visible au premier coup d'œil ;
- **3** : conforme et propre, mais rien de remarquable ;
- **5** : au niveau des meilleures apps du marché, on le montrerait en exemple.

| Axe | 5 ressemble à… | 2 ressemble à… |
|---|---|---|
| A. Intention | Une seule tâche, l'action principale saute aux yeux, rien ne la concurrence ; chaque information est utile maintenant | Deux actions se disputent l'œil ; il faut lire pour savoir quoi faire |
| B. Hiérarchie | Ordre de lecture = ordre d'importance ; ratio ≥ 1,5 entre niveaux ; 3 niveaux nets | Tout est au même niveau, ou trop de niveaux |
| C. Rythme | Écarts sur l'échelle ; groupes évidents par proximité ; respiration régulière | Écarts arbitraires, blocs tassés ou flottants |
| D. Typographie | Échelle tenue, graisses intentionnelles, chiffres tabulaires, casse cohérente | Tailles proches mais différentes, graisses au hasard |
| E. Couleur et matière | Proportions maîtrisées, couleur = sens, profondeur lisible, deux thèmes aussi soignés | Couleurs décoratives, surfaces plates ou confuses, thème clair négligé |
| F. Cohésion | Mêmes composants, mêmes positions, mêmes mots que partout ailleurs | Composant réinventé localement |
| G. Mouvement et fluidité | Chaque transition explique l'état ; continuité spatiale ; moments signature ; aucune saccade sur un Android moyen | Coupes sèches, animations gratuites, ou images perdues |
| H. Retour | Toucher → réponse < 100 ms ; succès ressenti (visuel, vibration, son) ; erreurs rattrapables | Tap sans réponse visible ; incertitude sur ce qui s'est passé |
| I. Texte | Court, concret, verbe d'action, ton Helio constant, rien de tronqué ; les phrases parlées sonnent naturellement | Jargon, phrases longues, mots du code, ton variable |
| J. Caractère | Reconnaissable comme Helio sans le logo ; donne envie de revenir | Générique, on dirait un gabarit |

**Règle :** une note ≤ 3 doit citer sa preuve, c'est-à-dire la capture et l'élément en cause. Une note de 5 doit citer ce qui la justifie.
