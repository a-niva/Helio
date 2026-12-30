# Inventaire des défauts des écrans (30/12/2026, deuxième passe)

## Prompt pour Opus, pilote des correctifs

> Tu pilotes la correction de cet inventaire avec des agents Sonnet en parallèle. Tu décides, découpes, relis et intègres. Le but est une app plus juste et plus claire **qui reste visiblement la même**.

### 1. Lire d'abord, par ordre d'autorité

1. `CLAUDE.md` (conventions, git, langue, couleurs).
2. Ce prompt, puis les décisions validées (§3).
3. `spec/08-design-system.md` et `mockups/` pour la direction artistique « Fonte & Craie » ; `UI-HIERARCHIE.md` pour les écrans calmes. Pour les valeurs de couleur, `src/lib/ui/tokens.css` fait foi (les hex de la spec sont en partie périmés).
4. `spec/` pour le comportement, `CRIBLE-ECRANS.md` pour la vérification.

La colonne « Piste » et les formules de cet inventaire sont des **suggestions**, pas une spécification.

### 2. Règles anti-zèle (à recopier dans chaque brief d'agent)

- Seuls les défauts listés. Pour chacun, **le plus petit changement** qui le règle.
- Pas de refonte ni de réorganisation d'écran. Aucun nouveau composant, variante, jeton, couleur, icône, animation, son ou dépendance, sauf décision du §3.
- Réutiliser les primitives de `src/lib/ui`. Pas de refactor ni de renommage au passage.
- **Reproduire avant de corriger.** Si le défaut est faux ou dépend des données fictives, le signaler et passer (la première passe contenait des faux positifs).
- Autre problème remarqué : l'écrire dans « Vu en passant », ne pas le corriger.
- Gravité 3 : seulement dans un fichier déjà ouvert pour un 1 ou un 2, et en quelques lignes.
- Constats à essayer sur téléphone (**T** seul) et « Non couvert » : pas de correctif à l'aveugle, les rendre à l'utilisateur.
- Tests : pour la logique pure modifiée seulement (P1, P3, accords…), aucun pour le cosmétique. Mettre à jour ceux que le changement casse.
- Si un correctif contredit la spec ou une maquette, s'arrêter et demander.

### 3. Décisions validées par l'utilisateur (30/12/2026)

Validées telles quelles, D14 à D18 ajoutées par le pilote. Les agents ne les rediscutent pas.

| Id | Sujet | Décision |
|---|---|---|
| D1 | « × » (T2) | « 2 × 14 kg » reste réservé à la paire d'haltères ; les séries s'écrivent « 2 séries · 8–12 ». Même règle partout. |
| D2 | Chiffres fantômes (T3, P6) | **Conservés** (choix d'origine). Retirer seulement la case vide en tête au bilan (`cells={2}`), pour que « 1 » ne se lise plus « 81 ». |
| D3 | État de séance (T1) | Pas de fond coloré. Une icône et un mot (Série, Repos, Choix, Maintien, Bilan) à la même place dans l'en-tête. Le jaune reste à l'action principale (P14). |
| D4 | Témoin d'écoute (M4) | `MicIndicator` existant, compact, dans l'en-tête de séance. Pas de nouveau pied d'écran. |
| D5 | Réactiver le micro (M1) | Dans Réglages › Voix : l'état réel et « Activer le micro ». |
| D6 | Modèle de voix (M2, M3) | Dire vrai (demande de micro et réglages), lien vers le téléchargement avec sa taille. Pas de téléchargement automatique. |
| D7 | Actions en texte (T8) | `TextAction` reste sans soulignement. Seul « Monter la barre » devient un `Button` fantôme. |
| D8 | Titre du bilan (P1) | « Séance complète » seulement si toutes les séries prévues sont faites ; sinon « Séance terminée ». |
| D9 | Allègement (P2) | Corriger la phrase pour renvoyer vers Aujourd'hui. Pas de bouton dans le journal. |
| D10 | Losange « Pourquoi ? » | Glyphe et bleu conservés (P18). On corrige l'explication : la feuille dit pourquoi la charge baisse. |
| D11 | Charge en posé (P15) | Dans la ligne de contexte en haut, jamais un second grand nombre. |
| D12 | Semaine en cours (P3) | Comptée seulement une fois l'objectif atteint. |
| D13 | Ajouts de fonction | **Hors de cette passe** : nouveaux sons ou annonces (trous du tableau), commande vocale « Commencer » (M8), liste au bilan, liste d'exercices dans « Ajouter », réordonnancement d'Aujourd'hui, images d'accueil. |
| D14 | Icône dans le titre des sous-écrans (T4) | **Abandonnée.** Aucun changement. |
| D15 | Maintien sans bouton | Pas de bouton (spec : maintien de l'écran). Micro coupé, la consigne devient « Maintiens l'écran pour lancer », plus visible, et ne parle plus de voix. |
| D16 | Monter la barre | « ×1 » devient « reste 1 ». Les disques non possédés sont masqués, les disques épuisés restent grisés. |
| D17 | Nom écrasé en préparation | Nom sur toute la largeur, charge et séries sur la ligne du dessous. |
| D18 | « Ta semaine dernière » | Même bloc, une ligne par exercice, sans répéter « Charge montée ». |

### 4. Déroulé

**Git.** Depuis `main` à jour, créer `fix/integration` ; un worktree et une branche `fix/<lot>` par agent, `npm ci` dans chacun. Ne pas utiliser la branche `dev`, en retard. Aucune fusion dans `main` ni push sans l'utilisateur.

**Vague 0, un seul agent.** Captures « avant » (`npm run build && node scripts/shots.mjs`, puis copie vers `refonte/captures/avant/`, car le script efface sa sortie). Ensuite tout ce qui est partagé : `src/lib/ui/**`, les deux `format.ts`, `src/lib/exercise-editor` (utilisé en préparation et en séance), les composants communs de `src/lib/settings` (D1, T7), et ce que D3 et D4 demandent à `SessionHeader` et `MicIndicator` de `src/lib/ui`. Fusionner avant la vague 1.

**Vague 1, quatre agents, fichiers disjoints.**

| Lot | Possède | Traite |
|---|---|---|
| `voix` | `src/lib/voice/**`, `lib/session/voice-bridge.ts` et `header.ts`, `routes/seance/posee/**`, `HoldScreen`, `SessionHeader`, `routes/reglages`, `routes/test-voix`, `lib/settings/group-summary.ts` | M1 à M10 (sauf M8), P5, P7, écrans posés, maintien, demande de micro, réglages, D3 |
| `seance` | le reste de `routes/seance/**`, `lib/loading-bar/**`, `lib/coach-view/pick.ts`, `lib/coach/explain/**` | P1, P4, P6, série, repos, pourquoi, remplacer, choix libre, monter la barre, bilan |
| `consultation` | `routes/(tabs)/**`, `historique`, `journal-coach`, `bibliotheque`, `exercice`, `reprise`, `preparer`, `lib/today/**`, `lib/progress/**`, la phrase d'allègement de `lib/coach/decisions/plan.ts` | P2, P3 et les écrans correspondants |
| `saisie` | `routes/onboarding`, `materiel`, `entrainement`, `ajouter`, `lib/settings/EquipmentEditor.svelte` | les écrans correspondants |

`src/lib/domain/` reste figé. Dans `strings.fr.ts`, chaque lot ne touche que les textes de ses écrans. Besoin d'un autre fichier partagé ou d'un autre lot : le demander au pilote, ne pas l'éditer.

**Intégration, par toi.** Relire chaque diff contre le §2 et rejeter ce qui dépasse. Fusionner un lot à la fois, avec `npm run check && npm run lint && npm test`, puis `npm run test:e2e` à la fin (`PW_PORT` si des worktrees tournent encore). Refaire les captures et comparer avant/après, planche par planche : mêmes polices, couleurs, espacements, mêmes mots pour les mêmes choses, une seule action jaune par écran. Vérifier aussi le thème clair et le mode posé.

### 5. Brief et rapport d'agent

Brief : chemin du worktree, lignes exactes de l'inventaire à traiter, fichiers possédés, §2 entier, décisions utiles.
Rapport, court : corrigé (défaut, fichier) ; écarté et pourquoi ; vu en passant ; à essayer sur téléphone.

Termine par un seul bilan à l'utilisateur, avec la liste des essais à faire sur téléphone.

---

## Inventaire

Crible : `CRIBLE-ECRANS.md`. Les lettres renvoient à ses questions.

## Méthode et limites

- **Images :** 71 captures de `scripts/shots.mjs` (360×780), dont les bas de page (`-suite`), le premier jour (`vide-`), le retour de pause, le mode posé, le micro actif et quelques écrans clairs. Données fictives. Les écrans sont désignés par le nom de capture, sans numéro.
- **Code :** micro, voix, sons, et chaque constat douteux.
- **Jamais essayé :** téléphone réel. Ni son entendu, ni vibration, ni animation, ni clavier Android.

Preuve : **V** vu sur capture, **C** établi dans le code, **T** à essayer sur téléphone.
Gravité : **1** bloque, trompe ou fait perdre une donnée, **2** gêne, **3** finition.

## Retiré ou corrigé de la première passe

| Ancien constat | Verdict |
|---|---|
| « Ta forme aujourd'hui » coupé par la barre d'onglets (gravité 1) | **Faux** : simple défilement |
| « Régulier ? 6/6 » coupé | **Faux** : simple défilement |
| Journal du coach : « Appliquer » et « Remettre » sans valeur (gravité 1) | **Faux pour l'essentiel** : le jeu de données fictif enregistre les charges sous un format que l'app ne produit pas |
| « 2/3 contre 6 semaines au rythme », à vérifier | **Confirmé**, cause trouvée (P3) |
| « Moteur hors ligne » jugé seulement technique | **Aggravé** : le texte peut être faux (M2) |
| « Allègement : pas d'accès direct » | **Aggravé** : la confirmation demandée est impossible (P2) |
| Préparation : « moins de deux exercices visibles » | Précisé : deux exercices visibles |

## Les plus graves

| Id | Défaut | Preuve |
|---|---|---|
| P1 | **« Séance complète » quoi qu'on ait fait.** Une séance de 8 exercices arrêtée après 1 série est déclarée complète. Seul un record change le titre. | V `bilan-prevu`, C `bilan/view.ts:19` |
| P2 | **Avertissement impossible à suivre.** « Allègement proposé : à confirmer dans le journal du coach », alors que le journal n'a aucun bouton pour une proposition en attente. La confirmation est sur Aujourd'hui. | V `preparation`, C `plan.ts:651`, `journal-view.ts` (aucune action si non résolue) |
| P3 | **La semaine en cours compte comme ratée.** Un lundi matin, l'historique dit « 2/3 semaines au rythme » quand Aujourd'hui dit « 6 semaines au rythme ». | V `historique`, C `calendar.ts:118` |
| P4 | **Résultat de série tronqué en mode posé.** À 360 px, « 2 × 14 kg × 12 » s'affiche « 2 × 14 kg × 1 » : un résultat faux, au moment de le vérifier. | V `pose-repos`, C `NoticeLine.svelte:112` (`nowrap` sans repli) |
| P5 | **Refus du micro définitif.** « Plus tard, au doigt » ou un refus : plus aucun écran ne permet de revenir dessus (M1). | C `live.svelte.ts:45, 336` |
| P6 | **Le bilan affiche « 81 » pour 1 série.** Les chiffres fantômes « 88 » encadrent le « 1 ». | V `bilan`, `bilan-prevu` |
| P7 | **« Micro coupé » et « Dis go » sur le même écran.** La consigne vocale ignore l'état du micro. | V `maintien-pret`, C `HoldScreen.svelte:24` |

## Défauts transversaux

| Id | G | Q | Défaut | Piste |
|---|---|---|---|---|
| T1 | 1 | B | Série, repos, choix libre, maintien, bilan : même fond noir, même en-tête. L'état ne se sait qu'en lisant. | Voir D3 |
| T2 | 1 | C | « × » a trois sens. « 2 × 14 kg » = deux haltères, « 2 × 8–12 » = deux séries, « 30 kg × 9 » = neuf reps. Les deux premiers se côtoient sur la même ligne. | Voir D1 |
| T3 | 1 | B, D | Chiffres fantômes derrière les grands nombres : se lisent comme d'autres chiffres (P6). | Voir D2 |
| T4 | 2 | B | Tous les sous-écrans : même en-tête « retour + titre », sans repère. | Icône de l'écran dans le titre |
| T5 | 2 | J | Valeurs nulles ou sans objet affichées : « 0 séance », « — / 0 / — », réglage du coach avant toute séance, disques non possédés, barre de progression d'une séance libre. | Masquer, ou remplacer par l'action |
| T6 | 2 | C | Signes et jargon sans légende : « en réserve », losange bleu, « ↓4 kg », « +5 », « Progression : charge ». | Mots courants |
| T7 | 2 | C | La charge d'un exercice chronométré lesté (marche du fermier) n'apparaît nulle part : seulement « 30 s ». | Afficher « 2 × 14 kg · 30 s » |
| T8 | 2 | D | Les actions secondaires sont des textes sans forme de bouton : « Monter la barre », « Voir la séance », « Reprendre la séance », « J'ai déjà une sauvegarde », « Plus tard ». | Voir D7 |

## Micro et commandes vocales (établi par le code)

Le micro est actif pendant les séries, les repos et les maintiens, si la permission a été accordée et la voix activée. Il est coupé sur les écrans de choix et de bilan.

| Id | G | Q | Défaut | Preuve |
|---|---|---|---|---|
| M1 | 1 | F | « Plus tard » ou refus : mémorisé dans `helio.mic`, seul le premier écran de demande l'écrit. Ni les réglages, ni le test de voix, ni « Tout effacer » ne le changent. | C `live.svelte.ts:45, 148-153, 329, 336` |
| M2 | 1 | F | Réglages affiche « Voix active · moteur hors ligne » d'après la préférence, même si le micro est refusé ou le modèle absent. | C `group-summary.ts:41` |
| M3 | 1 | F | Le modèle hors ligne ne se télécharge que depuis « Test de la voix ». Sinon l'app bascule sans le dire sur la voix du navigateur : réseau requis, son envoyé à un serveur, alors que l'écran de demande dit « Rien n'est enregistré ». Aucune taille de téléchargement indiquée. | C `engines/select.ts:13`, `test-voix/+page.svelte` |
| M4 | 1 | F | Sur les écrans « en main » (série et repos), le micro écoute et agit sans aucun témoin ni consigne. Un nombre prononcé change les reps. Le témoin de l'en-tête n'apparaît qu'en cas d'anomalie. | V `serie-micro-actif` identique à `seance-serie`, C `session/header.ts` |
| M5 | 2 | F | Les consignes « Dis … » s'affichent même micro coupé : maintien, repos posé (« Dis un ou go », « Dis non puis le nombre »). | V `maintien-pret`, C `HoldScreen.svelte:24`, `RestPosed.svelte:25, 108` |
| M6 | 2 | F | Une feuille ouverte (monter la barre, pourquoi, remplacer) ne met pas l'écoute en sourdine : seules la pause et la reprise le font. Des nombres dits à voix haute peuvent être comptés. | C `voice-bridge.ts:105`, T |
| M7 | 2 | F | Aucun moteur disponible : ni demande, ni témoin, ni message. La voix ne marche pas, sans explication. | C `live.svelte.ts:102, 217-221` |
| M8 | 2 | F | Aucune commande vocale pour « Commencer » : il faut toucher, ou compter la première rep. | C `voice/phases.ts` |
| M9 | 3 | F | Pendant la pause, le micro reste ouvert (commandes ignorées). | C `voice-bridge.ts:105` |
| M10 | 3 | F | Bandeau « hors ligne » présent sur les écrans posés et de maintien seulement. | C `VoiceBanner` |

## Sons, voix, vibrations (établi par le code, jamais entendu)

| Événement | Son | Voix | Vibration | Trou |
|---|---|---|---|---|
| Ouverture de séance, choix d'exercice libre | — | — | choix seul | rien ne dit « à toi » |
| « Commencer » (début de série) | — | — | — | **silencieux** |
| Compte pendant la série | mot-clé reconnu | total si incertain | — | |
| Série validée | oui | — | oui | pas de rappel du résultat |
| 10 s avant la fin du repos | bip quand la phrase ne s'applique pas | « Dix secondes » si repos d'au moins 30 s | — | |
| Fin du repos | oui, une fois | série suivante | oui | **aucun rappel** si on n'a pas entendu ; rien si plus de 2 s de retard (écran éteint) |
| Changement d'exercice | — | « Ensuite : … » pendant le repos | — | |
| Maintien | décompte et fin | « Moitié », « Cinq… Un » | — | |
| Record | oui, au bilan | — | oui | rien au moment où il tombe |
| Fin de séance sans record | — | — | — | **silencieux** |

Pour les annonces, l'audio n'est débloqué qu'après un premier toucher sur l'écran de séance (T : séance rouverte depuis une notification).

## Écran par écran

Verdicts : **KO**, **AR** (à revoir), les autres questions sont correctes ou sans objet. F, G, H ne valent qu'en séance (voir ci-dessus).

### Premier lancement

**`onboarding`, `accueil-2` à `accueil-5`** — KO : — · AR : B, C, J

| G | Q | Défaut |
|---|---|---|
| 2 | A | Étape 3 : les cartes de matériel sont des cadres vides, sans case ni signe « à toucher ». |
| 2 | A | Étape 3 : le compteur « 44 exercices faisables », seul retour du choix, est sous la ligne de flottaison. |
| 3 | B | Étapes 1 et 2 : grand vide au milieu, aucune image de ce qu'est l'application. |
| 3 | C | Étape 5 : le dernier bouton dit « Continuer » au lieu d'annoncer la fin. |
| 3 | C | « Passer » sur chaque étape, et « J'ai déjà une sauvegarde » ressemble à une légende (T8). |
| 3 | E | Étapes 1 et 2 avancent au toucher, les suivantes demandent « Continuer ». |

### Accueil

**`aujourdhui`, `vide-aujourdhui`** — KO : C · AR : A, D

| G | Q | Défaut |
|---|---|---|
| 1 | C | « Ta semaine dernière » : paragraphe dense, « Charge montée » répété, « : » rejeté à la ligne, « (Planche, 56 s +11) » illisible. |
| 2 | A | Sept blocs concurrents et deux écrans de haut : en-tête, semaine, bilan, séance, conseil, allègement, forme, puis demande de notification. |
| 2 | A | « Démarrer » est un texte dans la carte jaune, pas un bouton. |
| 2 | C | « Plus de reps : … » et « +1 rep » disent la même chose. |
| 3 | C | « Ta forme aujourd'hui » sur deux lignes à côté de « Facultatif ». |
| 3 | A | La demande de notification, tout en bas, sera rarement vue. |
| 3 | J | Premier jour : « 0 séance cette semaine » et sept cases vides, sans mot d'accueil. |

**`retour-aujourdhui`, `retour-reprise`, `preparer`** — AR : A, C

| G | Q | Défaut |
|---|---|---|
| 2 | A | Deux exercices visibles : le texte d'accueil et trois boutons prennent l'écran. |
| 2 | C | « 2 × 16 kg » à côté de « 5 × 8–12 » (T2). |
| 3 | C | « Environ 90 % » alors que le squat passe de 22 à 18 kg (82 %). |

### Onglets et consultation

**`plan`, `vide-plan`** — AR : B, C

| G | Q | Défaut |
|---|---|---|
| 2 | C | « Semaine 6 sur 6 » avec sept cases (la septième est l'allègement). Au-delà de six semaines, le compteur reste à 6 sur 6 (`plan-view.ts:28`). |
| 3 | D | « LUN » souligné et « S1 » non expliqués. |

**`progres`, `vide-progres`** — AR : C, D, J

| G | Q | Défaut |
|---|---|---|
| 2 | C | « Je progresse ? +30 s » : la réponse générale est la durée d'une planche. |
| 2 | C | « +5 » sous « Pectoraux » se lit comme une valeur des pectoraux, c'est « 5 autres muscles ». Libellés minuscules. |
| 3 | C | « 60 % gardées » puis « 60 % de ses suggestions gardées telles quelles » : doublon. |
| 3 | A | Vide : bon message, mais aucun bouton pour démarrer une séance. |
| 3 | B | Vide : une fausse courbe en pointillés ressemble à un graphique. |

**`historique`, `vide-historique`** — KO : C (P3) · AR : B, D, J

| G | Q | Défaut |
|---|---|---|
| 2 | D | La légende montre « séance » en blanc et « prévue » ; tous les jours faits sont rouges (record). |
| 2 | D | Tout est « record » (25 en 6 séances dans ces données) : le marqueur ne signale plus rien. |
| 3 | J | Vide : les lignes en pointillés ressemblent à un chargement. |

**`journal-coach`, `vide-journal-coach`** — AR : A, C

| G | Q | Défaut |
|---|---|---|
| 2 | A | Rien ne dit à quoi sert l'écran. |
| 2 | A | Une proposition en attente n'a aucun bouton (P2). |
| 3 | D | Un grand titre de date avec la même icône pour une seule ligne. |

**`bibliotheque`** — AR : C, E

| G | Q | Défaut |
|---|---|---|
| 2 | C | Noms coupés : « Abduction de hanche élasti… », « Curl ischio-jambiers élastiq… ». |
| 3 | C | Filtres coupés au bord, sans indice de défilement. |
| 3 | E | Recherche sans focus ; à juger sur téléphone. |

**`exercice`, `vide-exercice`** — AR : C, J

| G | Q | Défaut |
|---|---|---|
| 2 | C | Légende du graphique coupée : « tendance 4 s… ». |
| 2 | J | Premier jour : « — / 0 / — », deux fausses lignes et « Ne plus ajuster cet exercice » avant toute séance. |
| 2 | C | « 22 kg × 13 » pour deux haltères, quand l'historique écrit « 2 × 18 kg » (T2). |
| 3 | C | « Progression : charge » ne veut rien dire. |
| 3 | D | « Record » en gris ici, en rouge dans l'historique. |

### Réglages et saisie

**`materiel`** — AR : C

| G | Q | Défaut |
|---|---|---|
| 2 | C | Paragraphe d'explication permanent sur les haltères réglables. |
| 2 | C, D | Les douze « charges possibles » répètent minimum, maximum et pas, et ressemblent à des boutons. |

**`reglages`** — KO : F (M1, M2) · AR : C

| G | Q | Défaut |
|---|---|---|
| 2 | C | Sauvegarde dite deux fois de suite : bandeau « Pas de sauvegarde récente » puis « Jamais exporté ». |
| 3 | C | « Coach / Coach · progression standard ». |
| 3 | D | L'icône de la section « Plus » ne signifie rien. |

**`entrainement`** — AR : H

| G | Q | Défaut |
|---|---|---|
| 2 | H | Enregistrement immédiat sans aucun retour : on cherche un bouton « Enregistrer ». |

**`ajouter`, `ajouter-choix`** — AR : A, E, J

| G | Q | Défaut |
|---|---|---|
| 2 | J | Écran presque vide : trois dates et un bouton. La liste d'exercices pourrait y être directement. |
| 3 | C | La date écrite répète « Aujourd'hui ». |
| 3 | E | La feuille « Exercice » n'ouvre pas le clavier. |

**`test-voix`** — AR : A, C

| G | Q | Défaut |
|---|---|---|
| 2 | A | « Commencer le test » est l'action principale alors que le modèle manque : le test portera sur la voix du navigateur sans le dire (M3). |
| 2 | C | « Télécharger le modèle » sans taille ni avertissement de données mobiles. |

### Préparer

**`preparation`, `preparation-ligne`** — KO : C · AR : A, D

| G | Q | Défaut |
|---|---|---|
| 1 | C | Charge, étiquette et poignée écrasent le nom : « Soulevé de terre roumain haltères » sur quatre lignes. |
| 1 | I | Allègement impossible à confirmer là où on est envoyé (P2). |
| 2 | A | Durées, forme et avertissement : deux exercices visibles. |
| 2 | A | Ligne dépliée : le début du nom sort de l'écran. |
| 2 | C | Ligne fermée « 2 × 8–12 », réglage ouvert « 12 reps » : deux vérités. |
| 3 | D | « Série par série » et sa flèche sur deux lignes séparées. |
| 3 | A | « Ta forme » demandée ici et sur Aujourd'hui. |

### En séance

**`seance-serie`, `serie-micro-actif`, `libre-serie`** — KO : F (M4) · AR : C, D

| G | Q | Défaut |
|---|---|---|
| 1 | A | La charge passe de 18 à 14 kg ; le seul signal est un petit losange bleu à côté du texte gris. |
| 2 | C | Espace manquant : « 8–12 reps· 3 en réserve » (`SetInHand.svelte:143`). |
| 2 | C | « Régler » ne dit pas quoi. |
| 2 | D | Libre : « Monter la barre » en gris pâle, et « 30 kg » ne dit pas si la barre est comprise. |
| 3 | B | Charge et reps de même taille, presque collées. |
| 3 | C | « Autre exercice » sur deux lignes. |

**`serie-menu`, `serie-remplacer`** — AR : C, D

| G | Q | Défaut |
|---|---|---|
| 3 | D | Menu : trois boutons identiques, « Passer l'exercice » compris, sans icône ni titre. |
| 3 | C | « Fessiers et ischios, même mouvement. » répété sur les trois propositions. |
| 3 | C | « Passer » et « Reporter en fin » : la différence n'est pas dite. |

**`serie-pourquoi`** — KO : C · AR : A

| G | Q | Défaut |
|---|---|---|
| 1 | C | N'explique pas la baisse : « À 14 kg, tu devrais tenir 8 reps 10 fois sur 10 », puis « en hausse d'environ 11 % par semaine ». On lit l'inverse de la décision. La justesse de la baisse reste à vérifier sur de vraies données. |
| 3 | C | « 10 fois sur 10 » est une tournure étrange. |

**`seance-repos`, `libre-repos`, `transition`** — AR : A, C, D

| G | Q | Défaut |
|---|---|---|
| 2 | A | Changement d'exercice : « Il t'en restait combien ? » (série précédente) placé sous l'exercice suivant. |
| 2 | D, H | Le « 3 » encadré de bleu a l'air déjà enregistré alors que c'est facultatif. |
| 2 | A | Libre : trois boutons de même poids. |
| 3 | C | « Repos habituel 1:45 » répète le minuteur ; question sans unité (reps). |

**`pose-serie`** — AR : A, C

| G | Q | Défaut |
|---|---|---|
| 2 | A | **La charge n'est pas affichée.** Impossible de savoir quoi prendre sans reprendre le téléphone. |
| 2 | C | « 12 » géant avant d'avoir rien fait : on croit 12 reps comptées, seul « Objectif » en petit le dément. |

**`pose-repos`** — KO : C (P4) · AR : C

| G | Q | Défaut |
|---|---|---|
| 2 | C | Nom réduit à « SOULEVÉ D… ». |
| 2 | C | « Ensuite » sans nom d'exercice. |

**`maintien-pret`** — KO : F (P7) · AR : A, C

| G | Q | Défaut |
|---|---|---|
| 1 | A | Aucun bouton : il faut maintenir toute la surface, dit seulement en petit après « Dis go ». |
| 2 | C | Cible écrite deux fois (« cible 55 s »). |
| 2 | A | La charge d'un maintien lesté n'est pas affichée (T7). |

**`seance-pause`, `seance-plan`** — AR : C

| G | Q | Défaut |
|---|---|---|
| 3 | C | Durée sans libellé, rejetée seule à la ligne. |
| 2 | C | « 2 × 12 », « 3 × 9 », « 3 séries · 11 / 10 / 9 » : trois écritures dans la même liste (T2). |

**`libre-choix`** — KO : C · AR : A, E

| G | Q | Défaut |
|---|---|---|
| 2 | C | Titre coupé : « COMMENCES- / TU ? ». |
| 2 | C | **Fautes d'accord :** « Épaules prêts », « Cuisses prêts » (`pick.ts:180`). |
| 2 | B | Barre de progression en pointillés, « Exo 1 » et bouton pause avant d'avoir rien commencé. |
| 2 | E | Clavier ouvert, peu de résultats visibles. T : le focus est donné par le code, Android peut ne pas ouvrir le clavier. |
| 3 | C | Puces de familles coupées au bord. |

**`monter-la-barre`** — KO : C · AR : D

| G | Q | Défaut |
|---|---|---|
| 1 | C | « 10 ×1 » signifie « il en reste 1 », se lit « 1 posé ». Le disque de 5 kg réellement posé n'a aucune marque. |
| 2 | D, J | Disques non possédés (20, 15, 2) grisés comme les disques déjà utilisés : deux cas, un même aspect. |
| 2 | D | « Retirer le dernier disque » est la flèche « retour », à la place d'un disque. |
| 3 | A | Une seule moitié de barre dessinée, sans le dire. |

**`bilan`, `bilan-prevu`** — KO : C (P1, P6) · AR : A, H, J

| G | Q | Défaut |
|---|---|---|
| 2 | A | Aucune liste de ce qui a été fait : un nombre et « 1 min ». |
| 2 | H | Fin de séance silencieuse sans record. |
| 3 | J | « Comment c'était ? » après une seule série. |

**`micro-question`** — AR : C, D

| G | Q | Défaut |
|---|---|---|
| 1 | C | « Rien n'est enregistré » sans dire que le son peut partir sur un serveur (M3). |
| 3 | D | La légende « un, deux, trois… » chevauche le cercle. |

**`clair-aujourdhui`, `clair-serie`** — Rien de propre au thème clair sur ces trois images ; les autres écrans n'ont pas été vus en clair.

## Écrans qui se confondent

| Paire | Marqueur proposé |
|---|---|
| Série en main / série avec micro actif | Témoin d'écoute |
| Repos / repos avec changement d'exercice | Bandeau « Nouvel exercice » |
| Reprise / préparer / accueil au retour | Trois adresses, un seul écran : normal, à garder en tête |
| Bilan libre / bilan prévu après arrêt | Titre selon ce qui a été fait |

## Non couvert

Feuille de correction d'une série, feuille de regroupement de journée, exercice unilatéral (changement de côté), maintien en cours, test de voix en cours, bilan avec record, états d'erreur et hors ligne, police agrandie, écran plus large que 360 px.

## Ordre de traitement proposé

1. P1, P4, P6 : ce que l'app affiche est faux.
2. M1 à M4 : le micro (réactivation, état vrai, témoin).
3. P2, P3 : impasse et culpabilisation.
4. T2 et « monter la barre » : lever les ambiguïtés de chiffres.
5. T1 et les trous sonores : reconnaître l'état sans lire.
6. Le reste, écran par écran.
