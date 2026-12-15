# Helio — Recette sur le téléphone (L17)

> Avec l'utilisateur, sur son téléphone Android, à la maison. Objectif : mesurer ce que les tests automatiques ne peuvent pas voir (voix réelle, bip du micro, posture, appui maintenu, lisibilité à 1,5 m, batterie, justesse du coach) puis recaler les réglages.
> Critères de référence : `spec/04-assistant-vocal.md` § Critères, `spec/05-appareil.md`, `spec/07-engagement-reglages.md` § Critères de qualité, `ml/MODELE.md` §10.

## 1. Préparer (sur l'ordinateur, une fois)

| Étape | Commande / action |
|---|---|
| Récupérer la dernière version | `git -C ~/Downloads/Helio-repo pull --ff-only` puis `npm ci` |
| Télécharger le modèle vocal Vosk (~40 Mo, servi depuis `static/models/`) | `npm run voice:model` |
| Construire et servir | `npm run build && npm run preview -- --port 4173` |
| Exposer au téléphone **en contexte sécurisé** (le micro et le service worker l'exigent) | Téléphone branché en USB, débogage USB actif : `adb reverse tcp:4173 tcp:4173`, puis ouvrir `http://localhost:4173` dans Chrome Android. Autre voie : déploiement HTTPS (`deploy/README.md`, lot L15) |
| Installer | Chrome › menu › « Installer l'application » ; lancer depuis l'icône |
| Activer les traces | Réglages › Voix › **Journal vocal** : activé |

**Prérequis restant (pilote) :** le journal vocal n'est aujourd'hui gardé qu'en mémoire (200 événements, perdu au rechargement, non exportable). Avant la recette, le rendre persistant et exportable (Réglages › Données), sinon les mesures « retard » et « stop → repos » se font à l'œil.

## 2. Déroulé : 5 séances réelles

Séances habituelles, téléphone posé à l'endroit habituel (1,5 m environ), musique comme d'habitude une séance sur deux.

| Séance | Ce qu'on vérifie en plus |
|---|---|
| 1 | Premier lancement complet : onboarding (< 2 min, sans clavier), Ton plan, Démarrer, demande du micro juste avant la 1re série (S24), test de la voix (S20) |
| 2 | Séance entièrement posée, à la voix : comptage, « stop », « non onze », « annule », « go » pour passer le repos, isométrique « go » / « stop » |
| 3 | Séance au doigt uniquement (voix désactivée) : rien ne doit manquer |
| 4 | Avec musique forte ; une coupure réseau volontaire au milieu (mode avion 1 min, puis retour) |
| 5 | Thème clair dans une pièce lumineuse ; une pause de plus de 30 min au milieu (reprise) |

Après chaque séance : Réglages › Données › **Exporter**, puis transmettre le fichier (et l'export du journal vocal quand il existe).

## 3. Mesures et cibles

| # | Mesure | Cible | Comment |
|---|---|---|---|
| V1 | Séries comptées exactement à la voix (séries de 10 à 30 reps) | ≥ 95 % | Journal : compteur final vs reps réelles notées |
| V2 | Retard du compteur sur la voix | ≤ 1 rep | Observation + horodatages du journal vocal |
| V3 | « stop » → repos affiché | < 1 s | Journal vocal |
| V4 | Validations non voulues (faux « stop », dont TV ou anglais ambiant) | 0 | Journal ; noter chaque cas |
| V5 | Bip ou coupure audible à chaque relance du micro | Aucun | Écoute |
| V6 | Mots mal entendus appris au test de la voix | Notés, puis ajoutés aux fixtures de L4 | S20 › Mots appris |
| D1 | Bascules de posture non voulues | < 2 % des séries | Noter les bascules intempestives |
| D2 | Validation accidentelle en posant le téléphone ou en l'effleurant | 0 | Noter |
| D3 | Batterie pour 45 min, voix et posture actives | ≤ 8 % | Pourcentage avant / après |
| D4 | Écran jamais éteint pendant la séance | Oui | Observation |
| U1 | Lecture à 1,5 m : compteur, repos, exercice, série | Lisible sans se lever | Ressenti, thèmes sombre et clair |
| U2 | Séance complète en mode avion (hors voix Web Speech) | Sans perte | Séance 4 |
| C1 | Suggestions gardées telles quelles (après 3 séances) | ≥ 75 % | Progrès › « Le coach a-t-il raison ? » |
| C2 | Calibration du coach : parmi les séries prescrites à p ≈ 0,7, part qui tient le bas de la fourchette | 60 % à 80 % | Analyse de l'export (pilote) |
| C3 | Charges toujours réalisables avec le matériel | 100 % | Observation |

## 4. Après la recette (pilote)

1. Analyser les exports : V1–V4 et C2 (script à écrire à partir de l'export JSON et du journal vocal).
2. Ajouter les transcriptions ratées aux fixtures de L4 (`tests/unit/voice/fixtures/`), rejouer.
3. Recaler les seuils : comblement, mots faibles, délais de relance ; a priori du coach (`sdDay`, `sdRirUnknown`, `δ`, `γ`) et `p*` si C2 sort de la plage, avec une nouvelle `MODEL_VERSION`.
4. Reporter les résultats dans le tableau ci-dessous et le statut de L17 dans `PLAN-DEV.md`.

## 5. Résultats

| Séance | Date | V1 | V2 | V3 | V4 | V5 | D1 | D2 | D3 | Remarques |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | | | |
| 2 | | | | | | | | | | |
| 3 | | | | | | | | | | |
| 4 | | | | | | | | | | |
| 5 | | | | | | | | | | |
