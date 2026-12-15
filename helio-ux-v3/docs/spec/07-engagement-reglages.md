# 07 — Engagement, réglages, données

> Fait autorité sur : les mécaniques d'engagement, ce qui se configure, la sauvegarde, l'accessibilité, le périmètre.

## Engagement

Règle : **célébrer un progrès réel, ne jamais exploiter la peur de perdre.** Helio n'a qu'un utilisateur : l'engagement sert sa régularité, pas des statistiques d'usage.

| Mécanique | Fonctionnement |
|---|---|
| **Rythme hebdomadaire** | Semaines où l'objectif (ex. 3 séances) est atteint ; jamais de compte de jours |
| **Jokers** | 1 par mois, automatique ; les allègements et les pauses déclarées ne cassent pas le rythme |
| **Records** | Charge, reps (y compris au poids du corps), 1RM estimé, maintien isométrique, nouveau barreau de variante (« Première série de pompes déclinées ») |
| **Micro-récompenses** | Tampon « RECORD » au bilan, son de disque, vibration longue |
| **Récapitulatif hebdomadaire** | Carte en tête d'Aujourd'hui le lundi : séances, records, ajustements du coach |
| **Reprise en douceur** | S21 après 10 jours ou plus |
| **Rappels** | **Désactivés par défaut** ; activables : une notification à l'heure habituelle apprise, au plus une par jour |

**Interdits :** compteur d'absences, messages culpabilisants, récompense pour une simple ouverture. La liste des mots interdits (design system § Textes d'interface) est vérifiée par test.

## Réglages

| Groupe | Réglage | Valeurs (défaut en gras) | Impact |
|---|---|---|---|
| **Coach** | Autonomie | Carnet · **Coach** · Pilote | Suggestions absentes, préremplies ou appliquées |
| | Progression | Prudente · **Standard** · Ambitieuse | Taille des pas, vitesse de l'échelle de variantes |
| | Stratégie de charge | **Fixe** · Variable | Voir [coach](03-coach.md#charge--deux-stratégies) |
| | Demander la réserve | Toujours · **Exercices chargés** · Jamais | Précision contre nombre de taps |
| | Allègements | Automatiques · **Proposés** · Jamais | Gestion de la fatigue |
| | Journal / Réinitialiser | — | Contrôle de l'apprentissage |
| **Voix** | Voix en séance | **Activée** · Désactivée | Comptage et mots-clés |
| | Moteur | **Web Speech** · Vosk (si retenu après l'essai) | Voir [voix](04-assistant-vocal.md#moteurs) |
| | Consigne de comptage | **Compter chaque rep** · Dire seulement le total | Texte affiché et seuil d'annonce |
| | Annonce de la série suivante | **Voix** · Son seul · Rien | Fin de repos |
| | Correspondances apprises | Liste (S20) | Homophones personnels |
| | Journal vocal | Oui · **Non** | 200 derniers événements, pour régler la fluidité |
| **Séance** | Repos | **Appris** · Durée fixe | Minuteur |
| | Enchaîner après le repos | **Oui** · Non | Un tap de moins par série |
| | Posture automatique | **Oui** · Non | Bascule en main ⇄ posé |
| | Décompte isométrique | **3 s** · 5 s · Aucun | Délai après « go » |
| | Affichage des charges | **Par haltère** · Total | Valeur principale |
| **Matériel** | Mon matériel | Voir S18 | Exercices et charges possibles |
| **Retours** | Sons | **Oui** · Non | Sons courts |
| | Volume des sons | Faible · **Moyen** · Fort | Gain relatif 0,4 · 0,7 · 1,0 |
| | Vibrations | **Oui** · Non | Retour haptique |
| **Engagement** | Objectif hebdomadaire | 1 à 6 (**3**) | Base du rythme |
| | Rappels | Oui · **Non** | Notification à l'heure habituelle |
| **Affichage** | Thème | **Sombre** · Clair · Système | Lisibilité ; Système suit le réglage du téléphone |
| | Taille du compteur | Grande (180 px) · **Énorme (240 px)** | Lecture à distance |
| | Main dominante | Gauche · **Droite** | Position des actions |
| | Unité | **kg** · lb | Toutes les valeurs |
| **Données** | Exporter / Importer | JSON | Sauvegarde manuelle |
| | Sauvegarde distante | **Non** · Oui (phrase secrète) | Voir [architecture](06-architecture.md#sauvegarde) |
| | Tout effacer | — | Avec annulation pendant 10 s |

## Données

Tout est sur l'appareil. Aucun compte, aucun traceur. La sauvegarde distante, si elle est activée, ne reçoit qu'un fichier chiffré sur le téléphone.

## Accessibilité

Contraste de 7:1 au moins sur les chiffres et textes principaux, **dans les deux thèmes** (vérifié par test) ; cibles de 44 px partout et 56 px en séance ; aucun texte informatif sous 13 px ; chaque geste a un bouton équivalent ; l'appui maintenu accepte Entrée, Espace et l'activation du lecteur d'écran ; libellés pour lecteur d'écran sur les steppers, le compteur et le rail ; `prefers-reduced-motion` respecté (fondus seulement).

## Critères de qualité

L'app est réussie si, après un mois d'usage personnel :

| Critère | Cible |
|---|---|
| Séries comptées à la voix sans correction | 95 % |
| Séries validées sans toucher l'écran (posture posée) | 80 % |
| Suggestions acceptées sans modification | 75 % |
| Séances perdues ou corrompues | 0 |

## Périmètre

**Hors périmètre :** NFC, position, ceinture cardio, Health Connect, coque Android native, notifications sur l'écran verrouillé, montre, salle de sport et lieux multiples, comptes et multi-utilisateur, social, nutrition, cardio, analyse vidéo.

## Questions ouvertes

1. ~~Thème clair~~ : **tranché en v3**, inclus (Sombre · Clair · Système).
2. Sauvegarde distante : utile (consultation sur ordinateur), ou l'export manuel suffit-il ?
3. Questions vocales : voir [voix](04-assistant-vocal.md#questions-ouvertes-pour-lutilisateur).
