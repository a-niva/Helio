# 05 — Capteurs et plateforme Android

> Fait autorité sur : toute donnée venant d'un capteur, d'une API système ou d'un appareil connecté.
> Usage des données par le coach : [03-coach.md](03-coach.md). Architecture de la coque Android : [06-architecture.md](06-architecture.md#web-dabord-coque-android-ensuite).

## Règle d'admission

Un capteur n'entre dans Helio que s'il **retire un geste, une question ou une erreur** à l'utilisateur. « Ce serait intéressant de mesurer » n'est pas un motif suffisant.

## Capteurs retenus

| Capteur | Ce qu'il retire à l'utilisateur | Disponible en | Permission | Demandée quand |
|---|---|---|---|---|
| **Mouvement** (accéléromètre, gravité) | Le geste de changer de mode : la posture du téléphone (en main / posé) bascule l'interface ; démarrage automatique des isométriques | Web Android (Generic Sensor API, `DeviceMotionEvent`) ; iOS (`DeviceMotionEvent`, permission explicite) | Aucune sur Android ; demande système sur iOS | Premier passage en séance (iOS), via un tap sur « Activer la posture automatique » |
| **Micro** | La saisie au doigt (voir [voix](04-assistant-vocal.md)) | Web, coque | Micro | Premier repos où le téléphone est posé, ou premier appui sur le bouton micro |
| **Ceinture cardio Bluetooth** | La décision « suis-je prêt ? » pendant le repos | Web Android (Web Bluetooth, service standard *Heart Rate*) ; coque | Appairage Bluetooth | Depuis S21 ou la proposition de S06 après 5 séances |
| **Position** | Le choix du lieu (et donc du matériel) | Web (au premier plan, à l'ouverture) ; coque (géorepérage) | Position approximative ; position en arrière-plan pour le géorepérage | Création d'un lieu : « Reconnaître ce lieu automatiquement ? » |
| **NFC** | Le choix du lieu ou de l'exercice : on touche une étiquette collée au rack | Web Android (Web NFC) ; coque | Aucune (geste explicite de lecture) | Depuis S19 : « Associer une étiquette » |
| **Health Connect : sommeil, FC au repos, VFC** | La question « comment te sens-tu ? » (forme du jour préremplie) | Coque Android uniquement | Lecture Health Connect, par type de donnée | Après 3 séances : « Helio peut préremplir ta forme du jour à partir de ton sommeil » |
| **Health Connect : pas et autres activités** | L'explication d'une fatigue des jambes après un footing ou une randonnée | Coque | Lecture Health Connect | Avec la demande précédente, cochable séparément |
| **Health Connect : écriture des séances** | La double saisie dans d'autres apps | Coque | Écriture des sessions d'exercice | Au premier bilan après activation de Health Connect |
| **Notifications** | Le besoin de regarder l'écran (fin de repos, séance en cours) | Web (Web Push) ; coque (locales et persistantes) | Notifications | Premier repos d'au moins 90 s : « Te prévenir à la fin du repos, même écran éteint ? » |
| **Vibration** | Le besoin d'entendre ou de regarder | Web Android ; coque | Aucune | — |
| **Maintien de l'écran** (Wake Lock) | L'écran qui s'éteint pendant le repos | Web ; coque | Aucune | — |
| **Boutons média des écouteurs** | Le besoin de sortir le téléphone pour valider | Coque (web : partiel) | Aucune | Activable dans les réglages de la voix |
| **Batterie** | Une panne de téléphone en pleine séance | Web Android (Battery Status) ; coque | Aucune | — |

## Capteurs écartés

| Capteur | Raison |
|---|---|
| Comptage des reps par l'accéléromètre du téléphone | Le téléphone n'est ni sur la barre ni sur le corps dans la plupart des exercices ; fiabilité insuffisante. Piste future : capteur de vitesse Bluetooth fixé à la barre |
| Caméra (analyse de la technique) | Placement contraignant, batterie, vie privée en salle partagée ; hors périmètre |
| Capteur de lumière ambiante | Non exposé par défaut dans Chrome ; le thème « Plein soleil » est commuté à la main ou par une règle horaire |
| Proximité, baromètre | Pas d'accès web ; aucun usage qui retire un geste |
| SpO2, température cutanée | Aucun lien établi avec une décision d'entraînement ; risque de discours pseudo-médical |
| Reconnaissance d'activité native | Redondante avec Health Connect |
| Wear OS en application dédiée | Projet séparé (voir [périmètre](07-engagement-reglages.md#périmètre)) |

## Fiches détaillées

### Posture du téléphone

- **Détection** : échantillonnage à 10 Hz, **uniquement en séance**. *Posé* = vecteur gravité proche de la verticale de l'écran (écran vers le haut, inclinaison de moins de 15°) et variance d'accélération sous un seuil pendant 1,5 s. *En main* = inclinaison de plus de 30° ou pic de variance.
- **Effet** : bascule S04 ⇄ S05 en moins de 600 ms ; ouverture des fenêtres d'écoute en posture posée.
- **Repli** : sans capteur ou permission → bouton « Mode distance » dans S04.
- **Critères** : moins de 2 % de bascules non voulues mesurées sur 20 séances réelles ; aucune bascule pendant la manipulation des steppers (verrou de 2 s après chaque tap).

### Ceinture cardio

- **Usage** : FC affichée en S05 et S06 ; signal « prêt » quand la FC passe sous le seuil appris (voir [coach](03-coach.md#estimateurs)) ; FC moyenne de séance dans le bilan.
- **Connexion** : appairage une fois ; reconnexion automatique au démarrage de la séance (coque) ou en un tap (web, contrainte du navigateur).
- **Repli** : perte du signal → l'anneau revient au minuteur seul, sans alerte.

### Position et lieux

- **Web** : une lecture de position approximative à l'ouverture de l'app, comparée aux lieux enregistrés (rayon de 150 m). Aucune lecture en arrière-plan.
- **Coque** : géorepérage système autour des lieux enregistrés ; à l'entrée, notification facultative « Tu es à la salle. Bas du corps A ? ».
- **Conservation** : seules les coordonnées des **lieux** créés par l'utilisateur sont stockées ; aucune trace de déplacement.

### Health Connect

- **Lecture** : sommeil de la nuit, FC au repos, VFC (RMSSD), pas et sessions d'exercice des dernières 48 h.
- **Traitement** : comparaison avec le profil personnel sur 30 jours (voir [coach](03-coach.md#forme-du-jour)) ; aucun seuil absolu.
- **Affichage** : sources visibles dans le bandeau de forme du jour, jamais de valeur brute sans activation explicite.
- **Écriture** : chaque séance terminée est écrite comme session d'exercice (type musculation), avec durée et calories laissées vides (Helio ne les estime pas).

### Notification de séance

- **Coque** : notification persistante pendant toute la séance (service de premier plan, type à valider avec les règles Google Play en vigueur) : repos en cours, série suivante, actions +30 s / Passer / Série faite. Les événements ponctuels (fin de repos, record) sont émis en plus comme **notifications non persistantes**, relayées automatiquement sur une montre Wear OS.
- **Web** : Web Push à la fin du repos quand l'app est en arrière-plan (envoi différé par une fonction serveur, voir [architecture](06-architecture.md#notifications)) ; précision de ±5 s.

## Moments de demande

Les permissions suivent un ordre fixé par la valeur qu'elles apportent, jamais pendant l'onboarding :

| Ordre | Permission | Déclencheur | Écran de pré-demande |
|---|---|---|---|
| 1 | Notifications | Premier repos de 90 s ou plus | Feuille : aperçu de la notification + « Activer » / « Plus tard » |
| 2 | Micro | Premier téléphone posé pendant un repos | Feuille : « Tu peux me parler pendant le repos » + exemple animé |
| 3 | Mouvement (iOS seulement) | Premier passage en séance | Bouton dans S04 |
| 4 | Position | Création ou modification d'un lieu | Case à cocher dans S19 |
| 5 | Health Connect | Après la 3e séance | Carte dans S02, une seule fois |
| 6 | Ceinture cardio | Après la 5e séance, si aucune n'est connectée | Ligne dans S06, une seule fois |

« Plus tard » repousse la proposition de 5 séances ; deux refus la suppriment définitivement (réactivable dans S21).

## Matrice des plateformes

| Fonction | Android, coque | Android, Chrome (PWA) | iOS, Safari (PWA installée) | Ordinateur |
|---|---|---|---|---|
| Socle de séance, coach, hors ligne | Oui | Oui | Oui | Oui |
| Posture automatique | Oui | Oui | Oui (avec permission) | Non |
| Voix | Oui (hors ligne) | Oui (local selon le navigateur) | Partielle (en ligne) | Oui |
| Ceinture cardio | Oui | Oui | Non (pas de Web Bluetooth) | Chrome uniquement |
| NFC | Oui | Oui | Non | Non |
| Position au premier plan | Oui | Oui | Oui | Oui |
| Géorepérage | Oui | Non | Non | Non |
| Health Connect | Oui | Non | Non (pas d'accès web à Santé) | Non |
| Notification persistante avec actions | Oui | Non | Non | Non |
| Fin de repos en arrière-plan | Locale (±1 s) | Web Push (±5 s) | Web Push (±5 s) | Web Push |
| Vibration | Oui | Oui | Non | Non |

## Budget batterie

| Configuration | Consommation cible pour 60 min de séance |
|---|---|
| Socle (écran allumé et atténué au repos) | 6 % ou moins |
| + posture + fenêtres d'écoute | 8 % ou moins |
| + ceinture cardio | 9 % ou moins |

Sous 15 % de batterie : écoute continue coupée, échantillonnage de la posture divisé par deux, et un message en informe l'utilisateur.

## Critères d'acceptation

- Chaque capteur peut être coupé en 1 tap dans S21 ; l'effet est immédiat sur le coach et l'interface.
- Aucun capteur n'est lu en dehors d'une séance, sauf Health Connect (une lecture à l'ouverture) et le géorepérage (système).
- Refuser toutes les permissions laisse le produit complet (socle).
- Aucune donnée brute de capteur n'est synchronisée ; seuls les dérivés utiles au coach (forme du jour confirmée, FC moyenne de séance) le sont, et seulement si la synchronisation est active.
