# 07 — Engagement, réglages, données

> Fait autorité sur : les mécaniques d'engagement, ce que l'utilisateur peut configurer, la confidentialité, l'accessibilité, les indicateurs et le périmètre.

## Engagement

Règle : **on célèbre un progrès réel, on n'exploite jamais la peur de perdre.**

| Mécanique | Fonctionnement | Pourquoi ça marche sans manipuler |
|---|---|---|
| **Rythme hebdomadaire** | Compte les semaines où l'objectif (ex. 3 séances) est atteint, pas les jours | Une absence ponctuelle ne détruit rien ; correspond à la réalité physiologique |
| **Jokers** | 1 par mois, utilisé automatiquement ; allègements et vacances déclarées ne cassent jamais le rythme | Supprime l'angoisse de rupture, première cause d'abandon après une coupure |
| **Rappels intelligents** | 1 h avant le créneau habituel appris, 1 par jour au plus ; après 2 rappels ignorés, fréquence divisée par deux ; géorepérage facultatif à l'arrivée au lieu | Utile au bon moment, discret quand on ne répond pas |
| **Micro-récompenses** | Tampon « RECORD » au bilan, vibration longue, son de disque, annonce vocale « Record au squat » (verbosité complète) | Récompense un progrès mesuré, jamais une simple ouverture de l'app |
| **Records multiples** | Charge, reps à charge donnée, 1RM estimé, volume, maintien isométrique | Il y a presque toujours un progrès réel quelque part |
| **Récapitulatif hebdomadaire** | Le lundi : séances, records, ajustements du coach | Boucle de réflexion courte |
| **Jalons** | 10e séance, 1 an, premier 100 kg… | Rares, donc précieux |
| **Reprise en douceur** | S22 après 10 jours ou plus | Le retour est accueilli, pas jugé |

**Interdits :** compteur de jours manqués ; notifications culpabilisantes (« Tu nous manques… ») ; badges pour simple ouverture ; classements publics ; récompense liée à l'usage de la voix ou d'un capteur.

## Réglages

Organisés par fréquence d'usage décroissante. Chaque réglage indique son impact.

| Groupe | Réglage | Valeurs (défaut en gras) | Impact |
|---|---|---|---|
| **Coach** | Autonomie | Carnet · **Coach** · Pilote | Suggestions absentes, préremplies ou appliquées |
| | Progression | Prudente · **Standard** · Ambitieuse | Taille des pas et rythme de hausse du volume |
| | Stratégie de charge par défaut | **Fixe** · Variable | Voir [coach](03-coach.md#charge--deux-stratégies) |
| | Demander la réserve | Toujours · **Exercices principaux** · Jamais | Précision contre nombre de taps |
| | Allègements | Automatiques · **Proposés** · Jamais | Gestion de la fatigue |
| | Journal / Réinitialiser | — | Transparence, droit à l'erreur du coach |
| **Séance** | Repos | **Appris** · Durée fixe | Minuteur |
| | Enchaîner après le repos | **Oui** · Non | Un tap de moins par série |
| | Échauffement automatique | **Oui** · Non | Séries de montée en charge |
| | Posture automatique | **Oui** · Non | Bascule main ⇄ posé |
| | Affichage des charges | **Total** · Par côté | Valeur principale affichée |
| **Voix** | Commandes vocales | **Appui pour parler** · Fenêtres · Continu · Désactivées | Voir [voix](04-assistant-vocal.md#modes-découte) |
| | Annonces | Silencieux · **Essentiel** · Complet | Quantité de parole |
| | Reconnaissance en ligne autorisée | Oui · **Non** (si le traitement local existe) | La voix peut-elle quitter l'appareil |
| | Voix et débit | Voix système · débit 0,8–1,4 | Confort d'écoute |
| | Bouton des écouteurs | **Valider la série** · Démarrer l'écoute · Désactivé | Action du bouton média (coque) |
| **Capteurs** | Une ligne par source | Voir S21 | Voir [capteurs](05-capteurs.md) |
| **Lieux** | Lieux et matériel | Voir S19 | Exercices et charges proposés |
| **Retours** | Sons | **Oui** · Non | Sons courts |
| | Vibrations | **Oui** · Non | Retour haptique |
| **Notifications** | Fin de repos en arrière-plan | **Oui** · Non | Web Push ou notification locale |
| | Rappels | **Intelligents** · Heure fixe · Désactivés | Fréquence et moment |
| | Arrivée au lieu | Oui · **Non** | Notification géorepérée (coque) |
| | Récapitulatif hebdomadaire | **Oui** · Non | Message du lundi |
| **Engagement** | Objectif hebdomadaire | 1 à 6 (**3**) | Base du rythme |
| | Célébrations | **Complètes** · Discrètes | Intensité des récompenses |
| **Affichage** | Thème | **Sombre** · Plein soleil · Automatique (horaire) | Lisibilité selon l'éclairage |
| | Taille des chiffres | Standard · **Grande** · Énorme | Lecture à distance |
| | Main dominante | Gauche · **Droite** | Position des `±` et du menu |
| | Unité | **kg** · lb | Toutes les valeurs |
| | Réduire les animations | **Système** · Oui · Non | Suit `prefers-reduced-motion` |
| **Données** | Compte et synchronisation | **Local seul** · Synchronisé | Active le backend |
| | Export | JSON · CSV | Portabilité |
| | Supprimer toutes les données | — | Effacement local et serveur |

## Confidentialité

- **Sans compte par défaut** ; le compte n'ajoute que la sauvegarde et la synchronisation.
- **Minimisation** : aucune identité demandée ; poids de corps seulement si utile ; aucune trace de position ; aucun audio conservé.
- **Transparence** : S21 liste chaque source, son usage et sa dernière utilisation.
- **RGPD** : export et suppression en un écran ; les données de santé issues de Health Connect sont traitées sur l'appareil et ne sont jamais synchronisées sous forme brute ; consentement explicite et séparé par type de donnée.
- **Politique Google Play** : déclaration d'usage des données de santé et de la position en arrière-plan conforme aux exigences en vigueur au moment de la publication.

## Accessibilité

| Exigence | Cible |
|---|---|
| Contraste des chiffres et textes principaux | 7:1 ou plus (AAA) |
| Cibles tactiles | 56 px ou plus en séance, 44 px ou plus ailleurs |
| Lecteurs d'écran | Libellés sur tous les contrôles (« Charge, 102,5 kilogrammes, augmenter de 2,5 ») ; annonces de séance par région live |
| Gestes | Chaque geste (glisser, appui long) a un équivalent bouton visible |
| Zoom système | Mise en page fonctionnelle à 200 % |
| Mouvement | `prefers-reduced-motion` respecté ; aucune animation porteuse d'information seule |
| Voix | Toute information de séance disponible à la demande vocale |

## Indicateurs de succès

| Indicateur | Cible | Ce qu'il mesure |
|---|---|---|
| Temps médian de validation d'une série | Moins de 2 s (tap), moins de 1,5 s (voix) | Principe P3 |
| Séries validées sans modification | 75 % ou plus | Qualité du coach |
| Taux d'acceptation des hausses | 60–85 % | Calibrage du coach |
| Corrections de la forme du jour | Moins de 30 % après 1 mois | Qualité de la lecture des capteurs |
| Séances avec au moins une commande vocale (parmi les utilisateurs ayant activé la voix) | 50 % ou plus | Utilité réelle de la voix |
| Actions vocales annulées | Moins de 5 % | Fiabilité de la voix |
| Rétention à 4 semaines | 40 % ou plus | Engagement |
| Retour après 14 jours d'absence | 30 % ou plus | Reprise sans culpabilité |
| Installation (PWA ou coque) | 50 % ou plus des actifs | Accès aux notifications et capteurs |

## Périmètre

**Inclus :** tout ce qui est décrit dans `spec/`.

**Hors périmètre (projets séparés possibles) :**

| Élément | Raison |
|---|---|
| Application Wear OS dédiée | La notification relayée couvre l'essentiel ; une app montre est un produit à part |
| Analyse vidéo de la technique | Voir [capteurs écartés](05-capteurs.md#capteurs-écartés) |
| Mode binôme / profils multiples | Téléphone personnel ; complexité des capteurs et de la vie privée |
| Social, classements | Contraire aux règles d'engagement |
| Cardio, course, nutrition | Hors du cœur de métier ; Health Connect fournit le contexte utile |
| Capteur de vitesse de barre | Piste future pour le comptage automatique des reps |

## Questions ouvertes

1. Le thème « Plein soleil » doit-il être un thème clair complet ou un renforcement du contraste du thème sombre ? À trancher par un test en salle avec éclairage naturel fort.
2. Seuils de la forme du jour : quelle pondération par défaut entre sommeil, FC au repos et VFC avant apprentissage personnel ? À calibrer sur une cohorte bêta.
3. Monétisation : socle gratuit, abonnement pour la synchronisation et la coque Android ? À valider.
4. Couverture iOS de la voix : la reconnaissance en ligne de Safari est-elle acceptable pour les utilisateurs iPhone, ou faut-il y désactiver la voix par défaut ?
