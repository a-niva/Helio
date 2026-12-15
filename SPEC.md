# HELIO — Spécification produit

> Application d'entraînement de musculation, web d'abord, mains libres si on le souhaite.
> Version 2.0 — 15 décembre 2026 — refonte complète, remplace la v0.1.
> Sources analysées : `jim_features.md` (inventaire de l'app Jim) et `gemini_analysis___jim_vs_helio.md` (analyse comparative Gemini).

Ce document porte les **décisions** (sections 1, 2 et 4) et la **carte** de la spécification (section 3). Le détail vit dans `spec/` : chaque sujet est traité dans un seul fichier, les autres y renvoient.

---

## Section 1 — Synthèse de l'analyse

### 1.1 Lecture critique de Jim

Jim est riche, mais d'une richesse d'**inventaire** : beaucoup de capacités, peu d'arbitrages. Une bonne partie de son moteur est marquée `[API seule]`, c'est-à-dire construite et jamais montrée à l'utilisateur.

| Domaine | Ce que Jim fait bien | Ce qui ne marche pas | Décision pour Helio |
|---|---|---|---|
| Saisie | 3 modes (charge, poids du corps, isométrique), bascule total / par côté, appui long sur les steppers | Après **chaque** série : fatigue (1–5) **et** effort (1–5) à saisir, soit 2 taps de plus et une échelle redondante | 4 modes de saisie repris ; **un seul** signal d'effort, facultatif, captable à la voix ou déduit |
| Stratégie de charge | Distinction **poids variable** et **poids fixe** ; moins de changements de disques | Préférence enfouie dans le profil | Stratégie reprise, réglable par exercice, expliquée par le coach |
| Mains libres | Voix (Web Speech) et accéléromètre (téléphone posé ou repris) | Comptage vocal « 1, 2, 3… » pendant l'effort, incompatible avec le gainage et la respiration bloquée ; nombreux contournements Android fragiles | **Posture du téléphone** reprise comme concept central ; voix réorientée vers des **commandes brèves entre les séries** |
| Intelligence | Recommandations par série avec confiance et explication, récupération par muscle, coefficients personnels, garde-fous | Logique côté serveur (hors ligne impossible) ; score de séance 0–100 opaque ; endpoints jamais branchés (risque de blessure, surentraînement, trajectoire) | Moteur **sur l'appareil** ; pas de score ; chaque capacité du moteur a une sortie visible ou n'existe pas |
| Équipement | Inventaire détaillé, poids réalisables, faisabilité des exercices | Configuration lourde dès l'onboarding | Repris en **divulgation progressive** et par **lieu** (salle, maison) |
| Remplacement | Motif (douleur, équipement, préférence), alternatives notées, remplacement tracé | Vérification d'éligibilité par l'API, donc indisponible hors ligne | Repris en local ; le motif « douleur » alimente des signaux de prudence |
| Statistiques | 4 onglets, calendrier d'assiduité, records, équilibre musculaire | Sankey, sunburst, Gantt : graphiques d'ingénieur, illisibles sur 6 pouces ; onglet « Analytics ML » tourné vers le développeur | Progrès organisé par **questions** que se pose le pratiquant |
| Profils | Plusieurs profils par appareil, sans compte | Peu utile sur un téléphone personnel, complique les données et les capteurs | **Rejeté** (voir 1.2) |
| Fiabilité | File hors ligne, restauration après crash, protection contre les conflits d'écriture | Rustines successives (« nettoyage par vue », redémarrages vocaux) | Fiabilité par conception : journal local append-only |
| Plateforme | PWA installable, raccourcis, actions par URL | Monolithe `app.js` (~15 000 lignes) + FastAPI sur Render | Architecture modulaire ; **aucun serveur Python** (hébergement statique ou serverless) |

### 1.2 Analyse Gemini : tri

**Points retenus**

| Point Gemini | Pourquoi il est juste | Traitement |
|---|---|---|
| Maquettes statiques : annulation, glisser, compte à rebours non démontrés | Une maquette fixe ne prouve pas qu'une interaction est fluide | Ajout d'un **prototype interactif** de la boucle de séance (`mockups/prototype.html`) |
| `overflow: hidden` sur `.scroll` | Masque le contenu au lieu de le laisser défiler | Zones défilantes réelles ; règle de troncature des textes longs (`spec/08-design-system.md`) |
| Polices chargées depuis Google Fonts | Contredit le principe « hors ligne d'abord » | Polices **auto-hébergées et précachées** ; métriques de repli ajustées |
| Couverture d'écrans incomplète | 8 maquettes pour 14 écrans | Inventaire de 23 écrans et états ; maquettes des 13 écrans qui portent les décisions clés |
| Risque de fausse confiance due au rendu visuel | Un rendu soigné fait paraître fait ce qui ne l'est pas | Chaque module porte des **critères d'acceptation** mesurables |
| Risque de casse avec des données réelles (noms longs, livres) | Cas fréquent en pratique | Jeu de chaînes de test obligatoire et règles d'ajustement |
| Contraintes iOS non exercées | Notifications, vibration, persistance | Matrice de capacités par plateforme (`spec/05-capteurs.md`) |

**Points écartés**

| Point Gemini | Pourquoi il est écarté |
|---|---|
| « Les maquettes n'implémentent pas Dexie, Workbox, le Web Worker » | Une maquette n'a pas à implémenter une architecture ; c'est le rôle de la spécification technique |
| « Écart de chemin : `SPEC.md` pointe vers `mockups/README.md` » | Faux : le README était bien dans `mockups/`. L'erreur vient de la manière dont les fichiers ont été fournis à Gemini |
| « Le balisage HTML n'est pas joint » | Limite des pièces fournies à Gemini, pas défaut du livrable |
| Recommandation finale : garder voix et capteurs hors du produit | En contradiction avec l'ambition du produit. Bien conçue, la voix **retire** des gestes au lieu d'en ajouter : le vrai risque est la voix *obligatoire*, pas la voix elle-même |
| Les analyses riches de Jim présentées comme un avantage | La quantité de graphiques n'est pas un bénéfice ; un graphique ne vaut que s'il répond à une question du pratiquant |
| La saisie fatigue + effort après chaque série présentée comme un simple supplément de précision | C'est une friction × 20 séries par séance pour un signal largement redondant |

**Points reformulés**

| Formulation Gemini | Reformulation Helio |
|---|---|
| « Vitesse et simplicité contre profondeur fonctionnelle » | Faux dilemme : la profondeur passe derrière des couches (divulgation progressive) et la surface reste simple |
| « Moteur côté client ou ML côté serveur » | Le moteur est sur l'appareil ; le serveur ne sert qu'à synchroniser et à envoyer des notifications, en fonctions TypeScript sans état |
| « Cible : pratiquant pressé qui veut une saisie rapide » | Cible confirmée, élargie aux pratiquants à **plusieurs lieux** (salle et maison), et à ceux qui veulent garder les mains sur la barre |

### 1.3 Opportunités

1. **La posture du téléphone comme interface.** Un téléphone posé est lu à 2 mètres et commandé à la voix ; un téléphone en main est commandé au pouce. Helio détecte la posture et change d'interface.
2. **La forme du jour sans questionnaire.** Le sommeil et la fréquence cardiaque au repos (Health Connect) préremplissent l'état de forme ; l'utilisateur ne fait que confirmer.
3. **Le repos piloté par le cœur.** Une ceinture cardio Bluetooth permet d'annoncer « prêt » quand la fréquence redescend, au lieu d'un minuteur arbitraire.
4. **Le lieu choisit le matériel.** Arriver à la salle ou s'entraîner au garage sélectionne automatiquement l'inventaire et les exercices faisables.
5. **L'écran verrouillé et la montre.** Sur Android, une notification persistante affiche le repos et ses actions ; la fin de repos et les records sont émis en notifications ponctuelles, relayées automatiquement sur une montre Wear OS sans développement spécifique.
6. **Le moteur de Jim, enfin visible.** Récupération par muscle, signaux de prudence, détection de surcharge et allègement : tout ce que Jim laissait en `[API seule]` devient visible et contrôlable.

---

## Section 2 — Principes directeurs

### 2.1 Vision

**« Pose le téléphone, soulève. Helio tient le carnet. »**
Pendant une séance, l'utilisateur ne doit jamais avoir à chercher son téléphone. Helio prépare chaque série, l'annonce, l'enregistre (un tap, un mot ou rien du tout), gère le repos et apprend de chaque écart. Tout reste lisible, explicable et modifiable.

### 2.2 Positionnement

| | Carnets numériques | Coachs IA « boîte noire » | **Helio** |
|---|---|---|---|
| Saisie | Formulaire par série | Variable | Un tap, un mot, ou automatique |
| Suggestions | Aucune ou copie de la dernière séance | Opaques | Explicables, contestables, apprenantes |
| Contexte | Ignoré | Rarement | Lieu, matériel, forme du jour, fréquence cardiaque |
| Hors ligne | Partiel | Rarement | Complet, voix comprise quand l'appareil le permet |
| Ton | Neutre | Souvent culpabilisant | Sans reproche, par construction |

**Cible :** pratiquants de 6 mois à 5 ans d'expérience, 2 à 5 séances par semaine, en salle commerciale ou à domicile, souvent les deux. Android est la plateforme de référence (ensemble complet des capteurs) ; iOS et ordinateur reçoivent le socle web, sans perte fonctionnelle sur l'essentiel.

### 2.3 Principes UX/UI

Chaque principe s'accompagne de son critère d'acceptation.

| # | Principe | Justification | Critère d'acceptation |
|---|---|---|---|
| P1 | **Trois voies, une seule action.** Toute action de séance s'exécute au tap, à la voix ou automatiquement (capteur ou coach), et aucune voie n'est obligatoire | L'utilisateur choisit le canal adapté à l'instant ; le produit reste complet sans voix ni capteur | 100 % des actions de séance ont un équivalent tactile ; l'app reste complète avec voix et capteurs désactivés |
| P2 | **Deux postures, deux interfaces.** En main : commandes au pouce. Posé : lecture à 2 m, commandes vocales | Le même écran ne peut pas servir à 30 cm et à 2 m | Bascule de posture en moins de 600 ms, sans perte d'état |
| P3 | **Une série = un geste.** Valeurs préremplies ; valider est l'action par défaut | On est essoufflé, pressé, les mains pleines de craie | Temps médian de validation inférieur à 2 s au tap et à 1,5 s à la voix |
| P4 | **Annuler plutôt que confirmer.** Exécution immédiate, annulation pendant 5 s (tap ou « annule ») | Les confirmations ralentissent tous les cas pour en protéger très peu | Aucune boîte de confirmation dans la boucle de séance |
| P5 | **Le capteur propose, l'humain dispose.** Aucun capteur ne déclenche seul une action irréversible | Un capteur se trompe ; l'erreur doit coûter un tap, pas une séance | Toute action déclenchée par un capteur est annoncée et annulable |
| P6 | **Le coach montre son raisonnement.** Toute valeur suggérée porte sa source, son « Pourquoi ? » et un moyen d'en sortir | On fait confiance à ce qu'on comprend et contrôle | Chaque valeur du coach mène à son explication en un tap |
| P7 | **Silence par défaut, la parole quand elle aide.** Un son court avant chaque phrase, des phrases de moins de 3 s, et la musique baissée plutôt que coupée | Une salle est bruyante et la musique de l'utilisateur prime | Aucune annonce vocale de plus de 3 s ; chaque annonce est désactivable par catégorie |
| P8 | **Hors ligne n'est pas un mode.** Tout fonctionne sans réseau ; les fonctions dégradées sont signalées sur place | Les salles sont souvent en sous-sol | Parcours complet de séance validé en mode avion |
| P9 | **Permission au moment de la valeur.** Chaque capteur se demande quand il rend service, avec un aperçu du bénéfice | Une demande de permission sans contexte est refusée et ne se redemande pas | Aucune demande de permission pendant l'onboarding |
| P10 | **Sans culpabilité.** Pas de compteur d'absences, pas de reproche, une reprise en douceur | La honte est le premier facteur d'abandon | Aucun texte de l'app n'évoque un manque ou un échec de l'utilisateur |
| P11 | **Profondeur en couches.** La surface montre la décision, le détail est à un tap | Jim montrait tout ; Helio hiérarchise | Aucun écran de séance ne dépasse 3 niveaux d'information |
| P12 | **Lisible partout.** Chiffres d'au moins 56 px en séance, contraste d'au moins 7:1, résistance aux textes longs et aux livres | Lumière variable, lecture à bout de bras | Jeu de chaînes de test validé sur tous les écrans |

---

## Section 3 — Spécification refondue

### 3.1 Carte des fichiers

| Fichier | Contenu | Il fait autorité sur |
|---|---|---|
| [`spec/01-ecrans.md`](spec/01-ecrans.md) | 23 écrans et surcouches : objectif, contenu, interactions par voie, états, micro-interactions, critères | Ce que voit et touche l'utilisateur |
| [`spec/02-parcours.md`](spec/02-parcours.md) | 8 parcours de bout en bout, moments de vérité | L'enchaînement des écrans dans le temps |
| [`spec/03-coach.md`](spec/03-coach.md) | Moteur adaptatif : données, estimateurs, décisions, garde-fous, explicabilité | Toute valeur proposée par Helio |
| [`spec/04-assistant-vocal.md`](spec/04-assistant-vocal.md) | Modes d'écoute, grammaire, retours audio, erreurs, vie privée | Tout ce qui passe par le micro ou le haut-parleur |
| [`spec/05-capteurs.md`](spec/05-capteurs.md) | Capteurs Android et web retenus ou rejetés, permissions, repli, batterie | Toute donnée venant d'un capteur |
| [`spec/06-architecture.md`](spec/06-architecture.md) | Stack, PWA + coque Android, données, synchronisation, hébergement sans Python | Les choix techniques |
| [`spec/07-engagement-reglages.md`](spec/07-engagement-reglages.md) | Réglages, confidentialité, accessibilité, indicateurs, périmètre | Ce que l'utilisateur peut configurer et mesurer |
| [`spec/08-design-system.md`](spec/08-design-system.md) | Direction artistique, jetons, postures, composants, langage sonore et haptique | L'apparence et la sensation |
| [`mockups/`](mockups/README.md) | 13 écrans statiques et 1 prototype interactif de la boucle de séance | La référence visuelle |

### 3.2 Carte fonctionnelle

Les fonctionnalités se répartissent en quatre couches. Chaque couche fonctionne sans les suivantes.

| Couche | Contenu | Plateformes |
|---|---|---|
| **Socle** | Séance au tap, coach adaptatif, 4 modes de saisie, disques, remplacement, progrès, plan, lieux et matériel, hors ligne complet | Web (toutes plateformes) |
| **Mains libres** | Posture du téléphone, commandes vocales, annonces audio, écoute en continu pendant la séance | Web (Android Chrome complet, iOS partiel) |
| **Capteurs connectés** | Ceinture cardio Bluetooth, géolocalisation à l'ouverture, étiquettes NFC | Web Android (Chrome) |
| **Coque Android** | Health Connect (sommeil, FC au repos, VFC, pas), géorepérage, minuteur sur l'écran verrouillé avec actions, relais vers la montre, bouton d'écouteur | App Android (même code, empaquetée) |

---

## Section 4 — Tableau des écarts

| # | Sujet | Spec v0.1 | Spec v2.0 | Pourquoi | Gain pour l'utilisateur |
|---|---|---|---|---|---|
| 1 | Mains libres | Hors périmètre | Couche à part entière, facultative (posture, voix, audio) | Le principe « ne pas toucher le téléphone » allait jusqu'au bout seulement avec la voix | Séance complète sans reprendre le téléphone |
| 2 | Postures | Une seule interface de séance | Interface **en main** et interface **posée** (lecture à 2 m) | Le téléphone passe la moitié de la séance posé sur un banc | Information lisible là où se trouve vraiment le téléphone |
| 3 | Effort ressenti | Pastilles RIR 0–4+ | Un signal unique « réserve », au tap ou à la voix, sinon déduit | Même signal, plus de canaux, moins de taps | Coach précis sans saisie forcée |
| 4 | Forme du jour | Absente (ressenti en fin de séance seulement) | Préremplie par le sommeil et la FC au repos, confirmée en un tap | Adapter la séance *avant* qu'elle commence | Moins de séances ratées les jours de fatigue |
| 5 | Repos | Durée apprise | Durée apprise + retour de la FC si ceinture cardio + écran verrouillé et montre | Le cœur dit mieux qu'un minuteur quand on est prêt | Repos plus justes, aucun besoin de déverrouiller |
| 6 | Matériel | Un seul inventaire | **Lieux** multiples, sélection par géolocalisation ou NFC | Beaucoup alternent entre salle et maison | Exercices toujours faisables là où l'on est |
| 7 | Modes de saisie | Charge et reps seulement | Charge, poids du corps (avec lest), isométrique, unilatéral ; total ou par côté | Repris de Jim, qui couvrait les vrais cas | Aucun exercice « hors système » |
| 8 | Stratégie de charge | Double progression unique | Charge **fixe** ou **variable** par exercice, avec moins de changements de disques | Repris de Jim | Moins de manipulations de disques |
| 9 | Préparation | Séance du jour figée | Écran **Préparer** : budget de temps, régénération, ordre, vérifications du coach | Jim générait des séances ; Helio les rend ajustables sans score opaque | Séance adaptée au temps réel disponible |
| 10 | Récupération musculaire | Charge aiguë/chronique interne | Carte de récupération par muscle visible | Repris de Jim (`muscle-readiness`) | On voit pourquoi le coach propose une séance |
| 11 | Prudence | Absente | Signal « douleur » au remplacement, signaux de prudence, allègement | Rend visibles le risque de blessure et le surentraînement que Jim laissait en `[API seule]` | Progression plus sûre, sans discours médical |
| 12 | Progrès | Courbe 1RM, volume, records | 4 questions : Je progresse ? Je suis équilibré ? Je suis régulier ? Le coach a-t-il raison ? | Un graphique doit répondre à une question | Lecture rapide, transparence sur la qualité du coach |
| 13 | Notifications | Web Push uniquement | Web Push (web) + notifications locales et persistantes (coque Android) | Une PWA ne peut pas programmer de notification locale | Fin de repos fiable même téléphone verrouillé |
| 14 | Plateforme | PWA pure | PWA + coque Android (Capacitor), un seul code | Health Connect et géorepérage n'existent pas sur le web | Les capteurs utiles sont accessibles sans réécriture |
| 15 | Hébergement | Supabase + Cloudflare Pages | Build statique + fonctions TypeScript portables (Vercel ou Hetzner), **sans Python** | Contrainte d'hébergement ; aucun calcul serveur nécessaire | Coût et maintenance minimaux, aucune dépendance à un serveur |
| 16 | Polices | Google Fonts | Auto-hébergées et précachées | Hors ligne d'abord | Rendu identique en sous-sol |
| 17 | Navigation | 3 onglets + avatar | 3 onglets + avatar, mode séance plein écran **à deux postures** | Structure validée, enrichie des postures | Repères stables |
| 18 | Maquettes | 8 écrans statiques, défilement bloqué | 13 écrans + prototype interactif, zones défilantes | Retour Gemini fondé | Interactions démontrées, pas seulement dessinées |
| 19 | Profils multiples | Non traités | **Rejetés** | Téléphone personnel ; complique les capteurs et la vie privée | Simplicité ; un éventuel mode binôme serait un projet séparé |
| 20 | Score de séance | Absent | **Toujours absent**, remplacé par des vérifications explicites | Un score 0–100 récompense le générateur, pas l'utilisateur | Des raisons au lieu d'un chiffre |
