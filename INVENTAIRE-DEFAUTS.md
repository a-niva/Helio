# Inventaire des défauts des écrans (30/12/2026)

Crible : `CRIBLE-ECRANS.md`. Source : les 23 captures de `scripts/shots.mjs` (360×780, thème sombre, données fictives « régulier »). Les numéros `#01` à `#23` sont ceux des captures, la lettre renvoie à la question du crible.

Gravité : **1** bloque ou trompe, **2** gêne, **3** finition. Lecture d'images seulement : rien n'a été vérifié dans le code ni sur téléphone. « À vérifier » signale une hypothèse.

## Défauts transversaux

| Id | G | Q | Défaut | Piste |
|---|---|---|---|---|
| T1 | 1 | B | Les écrans de séance (#15, #16, #19, #20, #22, #23) sont tous noirs avec le même en-tête. Préparation, effort, repos, choix et bilan ne se distinguent qu'en lisant. | Un marqueur par état : couleur de fond ou bandeau, grande icône, forme |
| T2 | 2 | B | Les sous-écrans (#05 à #11) partagent le même en-tête « retour + titre », sans icône ni repère. | Icône de l'écran dans le titre |
| T3 | 2 | J | Des valeurs nulles sont affichées telles quelles : « 0 séance cette semaine » et sept cases vides (#02), « 0:00 » (#17), « EXO 1 » et sa barre avant tout choix (#19). | Masquer, ou remplacer par l'action à faire |
| T4 | 2 | C | La notation « 2 × 14 kg × 12 » (#16) enchaîne deux « × » de sens différents. | « 2 × 14 kg · 12 reps » |
| T5 | 2 | B, D | Les chiffres fantômes derrière les grands nombres (#16, #23) se lisent comme un bug ; « 1 » ressemble à « 81 ». | Les supprimer ou les éclaircir fortement |
| T6 | 2 | C | Du jargon ou des signes sans légende : « 3 en réserve », losange bleu (#15, #20), « ↓4 kg » (#13), valeurs bleues (#19), points de couleur des muscles (#12). | Légende au toucher visible, ou mots courants |

## Écran par écran

### Accueil et premier lancement

| Écran | G | Q | Défaut |
|---|---|---|---|
| #01 onboarding | 3 | B | Grand vide entre le titre et les choix ; aucune image ne dit ce qu'est l'application. |
| #01 onboarding | 3 | E | « J'ai déjà une sauvegarde » ressemble à une légende, pas à un bouton. |
| #02 aujourd'hui | 1 | C | « Ta semaine dernière » est un paragraphe dense, avec « Charge montée » répété deux fois. |
| #02 aujourd'hui | 1 | A | « Ta forme aujourd'hui » est coupé par la barre d'onglets. |
| #02 aujourd'hui | 2 | A | « Démarrer » n'a pas l'air d'un bouton : c'est un texte dans la carte jaune. |
| #02 aujourd'hui | 2 | C | « Plus de reps : … » et l'étiquette « +1 rep » disent la même chose. |
| #02 aujourd'hui | 2 | A | Six blocs concurrents sur un écran : en-tête, semaine, bilan, séance, conseil, allègement. |

### Écrans calmes

| Écran | G | Q | Défaut |
|---|---|---|---|
| #03 plan | 3 | D | « LUN » souligné et « S1 » ne s'expliquent pas. |
| #04 progrès | 2 | C | « +30 s » en grand ne dit rien sans la phrase du dessous ; « +5 » sous les muscles est obscur et minuscule. |
| #04 progrès | 3 | J | « Régulier ? 6/6 » est coupé par la barre d'onglets. |
| #05 historique | 1 | C | « 2/3 semaines au rythme » contredit « 6 semaines au rythme » de #02 (à vérifier : deux mesures différentes sous les mêmes mots). |
| #05 historique | 2 | B | La légende montre « séance » en blanc alors que tous les jours faits sont rouges (record) ; « prévue » n'apparaît nulle part. |
| #06 bibliothèque | 2 | C | Nom coupé (« Abduction de hanche élasti… ») et filtres coupés au bord sans indice de défilement. |
| #07 matériel | 2 | C | Paragraphe d'explication permanent sur les haltères réglables. |
| #07 matériel | 2 | C | Les douze « charges possibles » répètent minimum, maximum et pas. |
| #08 réglages | 2 | C | « Coach · progression standard » répète le titre ; « moteur hors ligne » est technique. |
| #08 réglages | 3 | D | L'icône de la section « Plus » (liste à cocher) ne signifie rien. |
| #09 journal du coach | 1 | C | « Appliquer », « Remettre », « Remettre 50 s », « Appliquer × 14 » : on ne sait pas ce qui va changer ni ce qui est en vigueur. |
| #09 journal du coach | 2 | A, D | Rien ne dit à quoi sert l'écran ; même icône de calendrier à chaque date. |
| #10 ajouter | 1 | J | Écran presque entièrement vide : ni consigne, ni exercices récents, ni modèle de séance. Aucune version dédiée à l'état vide. |
| #10 ajouter | 3 | C | La date écrite répète la puce « Aujourd'hui ». |
| #12 exercice | 2 | C | « Progression : charge » ne veut rien dire pour l'utilisateur. |
| #12 exercice | 2 | C | Légende du graphique coupée (« tendance 4 s… »). |

### Préparer

| Écran | G | Q | Défaut |
|---|---|---|---|
| #13 préparation | 1 | C | La charge, l'étiquette et la poignée écrasent le nom, qui passe sur quatre lignes. |
| #13 préparation | 1 | A | Durées, forme et avertissement prennent la place : moins de deux exercices visibles. |
| #13 préparation | 2 | I | « Allègement proposé : à confirmer dans le journal du coach » n'offre aucun accès direct. |
| #14 ligne dépliée | 2 | A | Le nom de l'exercice sort de l'écran quand la ligne est ouverte. |
| #14, #18 | 3 | D | Une flèche « descendre » seule au milieu, sans libellé ; doublon avec la poignée. |
| #14 ligne dépliée | 3 | C | « 2 × 8–12 » sous le nom répète les réglages juste en dessous. |

### En séance

| Écran | G | Q | Défaut |
|---|---|---|---|
| #15 série | 2 | C | Espace manquant : « 8–12 reps· 3 en réserve ». |
| #15 série | 2 | A | Charge proposée 14 kg, « Samedi : 2 × 18 kg » : la baisse n'est expliquée par rien de lisible. |
| #15 série | 2 | C | « Régler » ne dit pas quoi. |
| #15 série | 3 | B | Charge et reps ont la même taille et se touchent presque ; les − / + se confondent. |
| #16, #22 repos | 2 | C | « Repos habituel 1:45 » répète le minuteur. |
| #16, #22 repos | 2 | D, H | Le « 3 » encadré en bleu a l'air déjà choisi : on ne sait pas s'il est enregistré. |
| #16 repos | 3 | C | « Il t'en restait combien ? » sans unité (reps). |
| #17 pause | 2 | C | La ligne « nom · série 2/2 · 0:00 » passe à la ligne sur « 0:00 ». |
| #19 choix libre | 1 | C | Titre coupé en « COMMENCES- / TU ? ». |
| #19 choix libre | 2 | E | La liste proposée est repoussée sous les récents ; clavier ouvert, il resterait peu de résultats (à vérifier sur téléphone). |
| #20 série libre | 2 | D | « Monter la barre » est un texte gris pâle, peu visible. |
| #20 série libre | 3 | C | « Autre exercice » passe sur deux lignes. |
| #21 monter la barre | 2 | D | Les disques indisponibles sont presque invisibles, sans dire pourquoi ; les quantités restantes sont minuscules. |
| #21 monter la barre | 2 | D | La flèche « retirer le dernier disque » se lit comme « retour ». |
| #22 repos libre | 2 | A | Trois boutons de même poids en bas, aucun ne ressort. |
| #23 bilan | 1 | C | « Séance complète » après une seule série. |
| #23 bilan | 2 | J | « Comment c'était ? » demandé pour une série d'une minute. |
| #23 bilan | 2 | C | « Terminer » a ici un autre sens qu'en séance, où il mène à ce bilan. |

## Non vérifié (à faire sur téléphone ou dans le code)

Les captures ne montrent ni le son ni le mouvement : ce sont des questions ouvertes, pas des défauts constatés.

- **F, micro :** aucune capture de séance ne montre son état (le script le désactive). Vérifier qu'il s'allume, et que l'état est visible.
- **G, annonce :** début de série, fin de repos, changement d'exercice. Se déclenchent-ils seuls ? Sont-ils bloqués écran éteint ?
- **H, confirmation :** voix, son ou vibration après « Série faite », un disque posé, la fin de séance.
- **E, clavier :** ouverture automatique sur #19 et dans la bibliothèque.
- **D, animations et états pressés.**

## Non couvert

Mode posé, maintien isométrique, transition entre exercices, reprise, remplacement en séance, feuille « pourquoi », thème clair, premier jour sans données, police agrandie.

## Par où commencer

1. T1 : donner une identité visuelle à chaque état de séance.
2. #13 et #02 : rendre lisibles la préparation et l'accueil.
3. #09 et #05 : lever les ambiguïtés de sens.
4. #10 et T3 : traiter les états vides et les zéros.
