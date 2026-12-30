# HELIO — Spécification produit

> Application personnelle de musculation à la maison : un carnet qui compte tes reps à la voix et un coach qui sait progresser sans poids supplémentaire.
> Version 3.0 — 15 décembre 2026. Intègre l'audit UI/UX (`AUDIT-UX.md`) ; remplace la v2.1 (voir [Changements v3.0](#changements-v30)).
> Sources analysées : `jim_features.md` (inventaire de l'app Jim), `gemini_analysis___jim_vs_helio.md` (analyse Gemini, retirée : voir l’historique git), assistant vocal de MealPrep (`MealPrepApp/assets/js/voice.js`).
> Plan de développement : [`PLAN-DEV.md`](PLAN-DEV.md).

Ce document porte les **décisions** (sections 1, 2 et 4) et la **carte** de la spécification (section 3). Le détail vit dans `spec/` : chaque sujet est traité dans un seul fichier, les autres y renvoient.

## Contexte d'usage

| Fait | Conséquence |
|---|---|
| Un seul utilisateur, aucune ambition commerciale | Pas de comptes, de monétisation, d'analytique, de conformité de store ; la spec vise la qualité d'usage, pas la rétention |
| Entraînement **exclusivement à la maison** | Un seul inventaire de matériel ; charge plafonnée par le matériel ; pas de notion de lieu |
| Internet généralement disponible (4G/5G, wifi) | La reconnaissance vocale en ligne du navigateur est acceptable ; tout le reste fonctionne aussi hors ligne |
| Hébergement statique, **sans Python** | PWA statique, aucun backend ; sauvegarde par export de fichier |
| Téléphone Android, posé près de soi pendant la séance | Chrome Android est la plateforme de référence ; aucune coque native |

### Persona de référence

**Sam, 38 ans**, s'entraîne seul à la maison, 3 soirs par semaine vers 18 h 30, 35 minutes, entre le retour du travail et le dîner.

| Fait | Conséquence pour l'interface |
|---|---|
| Haltères réglables jusqu'à 24 kg (pas de 2 kg), barre de traction, banc inclinable, 3 élastiques, tapis | La charge plafonne vite : la progression passe par les reps, le tempo, les variantes |
| Téléphone Android posé au sol près du tapis, à 1,5 m ; repris entre deux exercices | Ce qui se lit pendant l'effort se lit à 1,5 m ; ce qui se touche est en bas de l'écran |
| Mains moites, souffle court, parfois une serviette sur l'épaule | Pas de geste fin, pas de clavier en séance, pas de texte long |
| Compte déjà ses reps à voix haute ; musique en fond une fois sur deux | La voix est naturelle mais imparfaite ; le doigt doit toujours suffire |
| A abandonné deux applis : trop de questions après chaque série, ton culpabilisant après une absence | Zéro question obligatoire, zéro reproche, des raisons plutôt que des scores |
| Veut savoir en 2 secondes ce qu'on attend de lui, et pourquoi le coach change quelque chose | Une action primaire par écran ; chaque valeur du coach a son « Pourquoi ? » à un tap |

Question de contrôle pour tout écran ou texte : « Sam, essoufflé, à 1,5 m, comprend-il en 2 secondes ? »

---

## Section 1 — Synthèse de l'analyse

### 1.1 Lecture critique de Jim

Jim est riche, mais d'une richesse d'**inventaire** : beaucoup de capacités, peu d'arbitrages. Une bonne partie de son moteur est marquée `[API seule]`, c'est-à-dire construite et jamais montrée à l'utilisateur.

| Domaine | Ce que Jim fait bien | Ce qui ne marche pas | Décision pour Helio |
|---|---|---|---|
| Saisie | 3 modes (charge, poids du corps, isométrique), bascule total / par côté, appui long sur les steppers | Après **chaque** série : fatigue (1–5) **et** effort (1–5) à saisir, soit 2 taps de plus et une échelle redondante | 4 modes de saisie repris ; **un seul** signal d'effort (réserve), facultatif, déduit sinon |
| Stratégie de charge | Distinction **poids variable** et **poids fixe** ; moins de manipulations | Préférence enfouie dans le profil | Stratégie reprise, réglable par exercice, expliquée par le coach |
| Mains libres | Voix (Web Speech) et accéléromètre (téléphone posé ou repris) | Comptage vocal fragile : contournements Android successifs, doublons, latence | Comptage vocal **repris et refait** : vocabulaire fermé, compteur qui ne fait qu'avancer, boucle d'écoute de MealPrep. **Posture du téléphone** reprise |
| Intelligence | Recommandations par série avec confiance et explication, récupération par muscle, coefficients personnels, garde-fous | Logique côté serveur (hors ligne impossible) ; score de séance 0–100 opaque ; endpoints jamais branchés | Moteur **sur l'appareil** ; pas de score ; chaque capacité du moteur a une sortie visible ou n'existe pas |
| Équipement | Inventaire détaillé, poids réalisables, faisabilité des exercices | Configuration lourde dès l'onboarding | Un seul inventaire « Mon matériel », coché en une étape ; charges et exercices toujours réalisables |
| Remplacement | Motif (douleur, équipement, préférence), alternatives notées, remplacement tracé | Vérification d'éligibilité par l'API, donc indisponible hors ligne | Repris en local ; le motif « douleur » alimente des signaux de prudence |
| Statistiques | 4 onglets, calendrier d'assiduité, records, équilibre musculaire | Sankey, sunburst, Gantt : graphiques d'ingénieur, illisibles sur 6 pouces | Progrès organisé par **questions** que se pose le pratiquant |
| Profils | Plusieurs profils par appareil, sans compte | Inutile pour un usage personnel | **Rejeté** |
| Fiabilité | File hors ligne, restauration après crash, protection contre les conflits d'écriture | Rustines successives (« nettoyage par vue », redémarrages vocaux) | Fiabilité par conception : journal local append-only |
| Plateforme | PWA installable, raccourcis, actions par URL | Monolithe `app.js` (~15 000 lignes) + FastAPI sur Render | Architecture modulaire testable par agents ; **aucun serveur Python** |

### 1.2 Analyse Gemini : tri

**Points retenus**

| Point Gemini | Pourquoi il est juste | Traitement |
|---|---|---|
| Maquettes statiques : annulation, glisser, compte à rebours non démontrés | Une maquette fixe ne prouve pas qu'une interaction est fluide | **Prototype interactif** avec comptage vocal réel (`mockups/prototype.html`) |
| `overflow: hidden` sur `.scroll` | Masque le contenu au lieu de le laisser défiler | Zones défilantes réelles ; règle de troncature des textes longs |
| Polices chargées depuis Google Fonts | Contredit le principe « hors ligne d'abord » | Polices **auto-hébergées et précachées** |
| Couverture d'écrans incomplète | 8 maquettes pour 14 écrans | Inventaire de 22 écrans ; maquettes des 13 écrans qui portent les décisions clés |
| Risque de fausse confiance due au rendu visuel | Un rendu soigné fait paraître fait ce qui ne l'est pas | Chaque module porte des **critères d'acceptation** mesurables |
| Risque de casse avec des données réelles (noms longs, livres) | Cas fréquent en pratique | Jeu de chaînes de test obligatoire |

**Points écartés**

| Point Gemini | Pourquoi il est écarté |
|---|---|
| « Les maquettes n'implémentent pas Dexie, Workbox, le Web Worker » | Une maquette n'a pas à implémenter une architecture ; c'est le rôle du [plan de développement](PLAN-DEV.md) |
| « Écart de chemin : `SPEC.md` pointe vers `mockups/README.md` » | Faux : le README était bien dans `mockups/` |
| « Le balisage HTML n'est pas joint » | Limite des pièces fournies à Gemini, pas défaut du livrable |
| Recommandation finale : garder la voix hors du produit | La voix bien conçue **retire** des gestes ; le vrai risque est la voix *obligatoire* ou *bavarde* |
| Les analyses riches de Jim présentées comme un avantage | Un graphique ne vaut que s'il répond à une question du pratiquant |
| La saisie fatigue + effort après chaque série présentée comme un supplément de précision | C'est une friction × 20 séries par séance pour un signal redondant |
| Contraintes iOS à exercer | Sans objet : usage personnel sur Android |

**Points reformulés**

| Formulation Gemini | Reformulation Helio |
|---|---|
| « Vitesse et simplicité contre profondeur fonctionnelle » | Faux dilemme : la profondeur passe derrière des couches et la surface reste simple |
| « Moteur côté client ou ML côté serveur » | Le moteur est sur l'appareil ; il n'y a pas de serveur applicatif |
| « Cible : pratiquant pressé qui veut une saisie rapide » | Cible : **un** pratiquant, à la maison, qui veut compter à voix haute au lieu de toucher l'écran |

### 1.3 Opportunités

1. **Compter à voix haute, c'est déjà saisir.** On compte ses reps de toute façon ; Helio les écoute. Vocabulaire fermé (nombres 0–100, « stop », « go », « non », « annule »), compteur qui ne recule jamais, aucun mot de réveil.
2. **La posture du téléphone comme interface.** Posé : lu à 2 m et piloté à la voix. En main : piloté au pouce.
3. **Progresser quand les haltères sont au maximum.** À la maison, la charge plafonne vite. Le coach passe aux reps, au tempo, aux pauses, puis à une variante plus difficile, et l'explique.
4. **Le moteur de Jim, enfin visible.** Récupération par muscle, signaux de prudence, allègement : tout ce que Jim laissait en `[API seule]` devient visible et contrôlable.

---

## Section 2 — Principes directeurs

### 2.1 Vision

**« Pose le téléphone, compte à voix haute. Helio tient le carnet. »**
Pendant une séance, l'utilisateur n'a jamais à chercher son téléphone. Helio prépare chaque série, compte avec lui, enregistre, gère le repos et apprend de chaque écart. Tout reste lisible, explicable et modifiable.

### 2.2 Ce qui distingue Helio

| | Carnets numériques | Coachs IA « boîte noire » | **Helio** |
|---|---|---|---|
| Saisie | Formulaire par série | Variable | Compter à voix haute, ou un tap |
| Suggestions | Copie de la dernière séance | Opaques | Explicables, contestables, apprenantes |
| Charge plafonnée | Ignorée | Rarement gérée | Échelle reps → tempo → pause → variante |
| Ton | Neutre | Souvent culpabilisant | Sans reproche, par construction |

### 2.3 Principes UX/UI

| # | Principe | Justification | Critère d'acceptation |
|---|---|---|---|
| P1 | **Deux voies, une seule action.** Toute action de séance s'exécute au tap ou à la voix ; aucune voie n'est obligatoire | Le produit reste complet sans micro | 100 % des actions vocales ont un équivalent tactile |
| P2 | **Deux postures, deux interfaces.** En main : pouce. Posé : lecture à 2 m, voix | Le même écran ne sert pas à 30 cm et à 2 m | Bascule de posture en moins de 600 ms, sans perte d'état |
| P3 | **Une série = un geste ou un mot.** Valeurs préremplies ; « stop », un tap (en main) ou un appui maintenu de 300 ms (posé) valide | On est essoufflé | Validation en moins de 2 s au tap, moins de 1 s après « stop » |
| P4 | **La voix suit, elle ne fait pas attendre.** Compteur sur les résultats provisoires, aucune confirmation, aucun bip par rep | La fluidité est la condition pour que la voix serve | Retard du compteur d'au plus 1 rep ; aucune relance audible |
| P5 | **Annuler plutôt que confirmer.** Exécution immédiate, annulation 5 s (tap ou « annule »), correction 10 s (« non onze ») | Les confirmations ralentissent tous les cas pour en protéger peu | Aucune boîte de confirmation dans la boucle de séance |
| P6 | **Le coach montre son raisonnement.** Toute valeur suggérée porte sa source et son « Pourquoi ? » | On suit ce qu'on comprend | Chaque valeur du coach mène à son explication en un tap |
| P7 | **Silence par défaut.** Un son pour « stop » et la fin du repos ; une phrase de moins de 3 s pour annoncer la série | Compter à voix haute et entendre parler en même temps ne marche pas | Aucune annonce pendant une série ; chaque son est désactivable |
| P8 | **Toujours possible au doigt.** Sans réseau, la voix en ligne s'arrête et le tactile prend le relais sans perte | Internet est presque toujours là, pas toujours | Parcours de séance complet validé en mode avion |
| P9 | **Permission au moment de la valeur.** Le micro se demande juste avant la première série | Une demande sans contexte est refusée | Aucune demande de permission pendant l'onboarding |
| P10 | **Sans culpabilité.** Pas de compteur d'absences, une reprise en douceur | La honte fait abandonner | Aucun texte n'évoque un manque de l'utilisateur |
| P11 | **Profondeur en couches.** La surface montre la décision, le détail est à un tap | Jim montrait tout ; Helio hiérarchise | Aucun écran de séance ne dépasse 3 niveaux d'information |
| P12 | **Lisible à 2 m.** Compteur de 240 px en posture posée (180 px en réglage « Grande »), contraste d'au moins 7:1 dans les deux thèmes | Le téléphone est au sol ou sur le banc | Jeu de chaînes de test validé sur tous les écrans |
| P13 | **Continuité spatiale.** En séance, un élément qui change d'état se transforme sur place | Sam garde ses repères sans relire l'écran | Chaque changement de phase passe par `withTransition()` |
| P14 | **Une action primaire par écran**, seule en jaune | Décider en 2 secondes | Au plus 1 élément `--action` visible |
| P15 | **Posé = 3 zones fixes** : contexte, un seul nombre, état de la voix | Le regard sait où chercher, à 1,5 m | S05, S06 et S07P partagent `PosedLayout` |
| P16 | **Jamais la couleur seule** | Lisibilité, daltonisme, thème clair | Toute marque de couleur a un libellé ou une forme |
| P17 | **Tailles minimales** : 13 px pour tout texte informatif, 32 px pour ce qui se lit à distance | Lecture en mouvement | Contrôle automatisé |
| P18 | **Le bleu mène au « Pourquoi ? »** par le glyphe `◆` | Comprendre sans chercher | Tap sur `◆` → S14 |

---

## Section 3 — Spécification

### 3.1 Carte des fichiers

| Fichier | Contenu | Il fait autorité sur |
|---|---|---|
| [`spec/01-ecrans.md`](spec/01-ecrans.md) | 28 écrans et surcouches : objectif, contenu, interactions, états, critères | Ce que voit et touche l'utilisateur |
| [`spec/02-parcours.md`](spec/02-parcours.md) | 11 parcours de bout en bout à la maison | L'enchaînement des écrans dans le temps |
| [`spec/03-coach.md`](spec/03-coach.md) | Moteur adaptatif, échelle de progression à charge plafonnée, garde-fous | Toute valeur proposée par Helio |
| [`spec/04-assistant-vocal.md`](spec/04-assistant-vocal.md) | 30 questions de conception, vocabulaire, compteur, moteurs, boucle d'écoute, critères | Tout ce qui passe par le micro ou le haut-parleur |
| [`spec/05-appareil.md`](spec/05-appareil.md) | Micro, mouvement, maintien de l'écran, sons, vibration ; éléments retirés | Ce que Helio utilise du téléphone |
| [`spec/06-architecture.md`](spec/06-architecture.md) | Stack, organisation du code, données, sauvegarde, hébergement statique | Les choix techniques |
| [`spec/07-engagement-reglages.md`](spec/07-engagement-reglages.md) | Engagement, réglages, accessibilité, critères de qualité, périmètre | Ce que l'utilisateur peut configurer |
| [`spec/08-design-system.md`](spec/08-design-system.md) | Direction artistique, jetons, postures, composants, sons | L'apparence et la sensation |
| [`mockups/`](mockups/README.md) | 26 écrans et états (thèmes sombre et clair) et 1 prototype de séance avec comptage vocal réel | La référence visuelle |
| [`SEANCE-LIBRE.md`](SEANCE-LIBRE.md) | Séance libre : sélecteur d'exercice (S27), choix de la suite (S28), parcours J11, coach, données, critères A1–A12 | Tout ce qui touche à choisir soi-même ses exercices |
| [`AUDIT-UX.md`](AUDIT-UX.md) | Audit UI/UX v3 : changements par lot, lexique d'interface | Le delta à appliquer aux lots déjà livrés |
| [`ml/MODELE.md`](ml/MODELE.md) | Modèle du coach : choix, équations, a priori, implémentation de référence, banc d'essai | Les équations et les a priori du coach |
| [`PLAN-DEV.md`](PLAN-DEV.md) | Lots de développement, dépendances, vagues, briefs pour agents | L'ordre de construction |

### 3.2 Carte fonctionnelle

| Couche | Contenu | Fonctionne sans |
|---|---|---|
| **Socle** | Séance au tap, coach adaptatif, 4 modes de saisie, matériel, remplacement, progrès, plan, hors ligne | — |
| **Mains libres** | Comptage vocal, mots-clés, posture du téléphone, sons et annonces | Le socle fonctionne sans elle ; elle se désactive entièrement |

---

## Section 4 — Tableau des écarts

| # | Sujet | Spec v0.1 | Spec v2.1 | Pourquoi | Gain pour l'utilisateur |
|---|---|---|---|---|---|
| 1 | Mains libres | Hors périmètre | Comptage vocal + 4 mots-clés, facultatif | On compte déjà ses reps à voix haute | Séries enregistrées sans toucher l'écran |
| 2 | Voix | — | Vocabulaire fermé, compteur qui ne recule jamais, Vosk hors ligne par défaut, Web Speech en repli (boucle de MealPrep) | La fluidité prime sur la richesse des commandes | Pas d'erreur silencieuse, pas d'attente |
| 3 | Postures | Une interface de séance | **En main** et **posée** (lecture à 2 m) | Le téléphone est posé la moitié du temps | Information lisible là où est le téléphone |
| 4 | Effort ressenti | Pastilles RIR 0–4+ | Réserve facultative, au tap, déduite sinon | Moins de taps | Coach précis sans saisie forcée |
| 5 | Forme du jour | Absente | Déclarée en 1 tap, facultative | Adapter la séance avant qu'elle commence | Moins de séances ratées les jours de fatigue |
| 6 | Matériel | Inventaire unique | Inventaire unique de la maison, coché à l'onboarding | Entraînement uniquement à domicile | Exercices et charges toujours réalisables |
| 7 | Progression | Double progression | Double progression + **échelle à charge plafonnée** | Les haltères de la maison plafonnent | La progression ne s'arrête pas au poids maximum |
| 8 | Modes de saisie | Charge et reps | Charge, poids du corps (avec lest), isométrique (« go » / « stop »), unilatéral | Repris de Jim | Aucun exercice hors système |
| 9 | Stratégie de charge | Unique | Fixe ou variable, regroupement des réglages d'haltères | Repris de Jim | Moins de manipulations |
| 10 | Préparation | Séance figée | Écran **Préparer** : temps, ordre, vérifications | Séance adaptée au temps disponible | Pas de séance trop longue |
| 11 | Récupération musculaire | Interne | Carte visible | Repris de Jim | On voit pourquoi le coach propose une séance |
| 12 | Prudence | Absente | Signal « douleur », allègement | Rend visible ce que Jim gardait en `[API seule]` | Progression plus sûre, sans discours médical |
| 13 | Progrès | Courbes | 4 questions, dont « Le coach a-t-il raison ? » | Un graphique répond à une question | Lecture rapide |
| 14 | Plateforme | PWA | PWA seule | Les capteurs qui justifiaient une coque native sont retirés | Un seul code, rien à installer depuis un store |
| 15 | Hébergement | Supabase + Cloudflare Pages | Statique (Vercel ou Hetzner), aucun backend, **sans Python** | Contrainte d'hébergement | Coût et maintenance minimaux |
| 16 | Polices | Google Fonts | Auto-hébergées | Hors ligne d'abord | Rendu identique partout |
| 17 | Maquettes | 8 écrans figés | 13 écrans + prototype avec micro réel | Retour Gemini fondé | La voix se teste avant le développement |
| 18 | Profils multiples | Non traités | **Rejetés** | Usage personnel | Simplicité |
| 19 | Score de séance | Absent | **Toujours absent** | Un score récompense le générateur | Des raisons au lieu d'un chiffre |
| 20 | Développement | Non planifié | Lots indépendants pour agents, contrats figés tôt | Développement par agents Sonnet | Livraison incrémentale testable |
| 21 | Thème | Sombre seul | Sombre · Clair · Système | Coût faible une fois tout en jetons | Lisible dans une pièce très lumineuse |
| 22 | Validation posée | Tap n'importe où | Appui maintenu 300 ms | Taps accidentels en posant le téléphone | Plus de série validée par erreur |
| 23 | Repos | En main seulement | En main et posé | Le téléphone reste au sol pendant le repos | Temps lisible à 1,5 m |
| 24 | Textes | Au cas par cas | Lexique `L-xx` et règles de ton | Cohérence entre lots | Ton constant, sans reproche |

## Changements v3.0

| Ajouté ou modifié | Raison |
|---|---|
| Persona de référence (Sam) et principes P13–P18 | Arbitrer chaque écran et chaque texte sur une situation réelle |
| Couleurs par rôle : le jaune réservé à l'action principale ; `--current`, `--timer`, `--caution`, `--selected` ; récupération en une seule teinte | Le jaune portait 9 rôles ; le rouge signifiait aussi « muscle au repos » |
| **Thème clair** (Sombre · Clair · Système), contrastes ≥ 7:1 vérifiés par test ; `--coach` clair corrigé (`#17469E`) | Pièce lumineuse ; l'ancien bleu clair ne faisait que 5,2:1 |
| Jetons d'espacement, échelle typographique, jetons de mouvement | Une vingtaine de tailles et de marges différentes dans les maquettes v2.1 |
| Séance continue : en-tête unique, rail de séance, transitions à élément partagé | Savoir où on en est sans relire |
| Repos posé (S07P), transition d'exercice (S23), pré-permission micro (S24), Ton plan (S25), feuille Pause (S26), série unilatérale | Écrans absents de la v2.1 |
| Validation posée par **appui maintenu 300 ms** ; geste « glisser vers le bas = annuler » supprimé | Validations accidentelles en posant le téléphone ; geste invisible à 1,5 m |
| Bilan : un ressenti termine la séance | Critère « 1 tap » tenu |
| Lexique d'interface (30 textes `L-xx`, règles de ton, mots interdits) | Textes cohérents entre lots |
| **Modèle du coach** spécifié : filtre de Kalman par exercice avec séries censurées, biais de réserve, fatigue intra-séance (cibles par série), fatigue musculaire apprise ; décisions par probabilité (`p*` = réglage Progression) | « Filtre de type Kalman » non spécifié en v2.1 ; sur banc d'essai : 2,3 × plus de séries dans la cible, 4 × moins d'échecs qu'une double progression |

## Changements v2.1

| Retiré ou modifié | Raison |
|---|---|
| Health Connect, ceinture cardio Bluetooth, NFC, position GPS, géorepérage | Non utilisés par l'utilisateur |
| Coque Android (Capacitor), notification persistante sur l'écran verrouillé, relais montre, Web Push | N'étaient justifiés que par les capteurs ci-dessus ou par la salle |
| Lieux multiples (salle / maison), disques de barre olympique au premier plan | Entraînement exclusivement à la maison |
| Confidentialité commerciale, RGPD, règles de store, indicateurs de rétention | Usage strictement personnel |
| Assistant vocal à grammaire riche (charges, réserve, commandes de navigation) | Remplacé par un comptage à vocabulaire fermé, plus fluide et plus sûr |
| Écrans S07 écran verrouillé et S21 capteurs | Retirés ; ajout de S06 isométrique et S20 test de la voix |
