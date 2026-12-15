# Maquettes Helio v2

Ouvrir `index.html` pour la galerie, `prototype.html` pour la boucle de séance interactive.

**Format :** HTML + une feuille partagée (`style.css`, qui porte les jetons de [`spec/08-design-system.md`](../spec/08-design-system.md)). Cadre de 390 × 844 px ; les zones centrales défilent réellement. Les polices sont chargées depuis Google Fonts **pour l'aperçu seulement** ; le produit les auto-héberge (voir [architecture](../spec/06-architecture.md#stack)).

| Fichier | Écran | Décision illustrée |
|---|---|---|
| `01-onboarding.html` | S01 · étape Lieux | Le lieu détermine le matériel ; aucune permission pendant l'onboarding |
| `02-aujourdhui.html` | S02 | Forme du jour préremplie (Health Connect), carte de récupération, Démarrer et Préparer dans la zone du pouce |
| `03-preparer.html` | S03 | Budget de temps, ordre glissable, vérifications à la place d'un score |
| `04-serie-main.html` | S04 | Un geste par série, total ⇄ par côté, micro disponible |
| `05-serie-posee.html` | S05 + S23 | Lecture à 2 m sur fond noir, commande vocale comprise avant exécution |
| `06-repos.html` | S06 + S09 | Réserve dite à la voix, repos appris, FC et seuil « prêt », disques sans changement |
| `07-ecran-verrouille.html` | S07 | Notification persistante avec actions ; fin de repos relayée sur la montre |
| `08-remplacer.html` | S10 | Motif + alternative faisable en 2 taps, charges estimées |
| `09-bilan.html` | S12 | Record, ressenti en 1 tap, ajustements annoncés, écriture Health Connect |
| `10-progres.html` | S13 | Quatre questions, réponse avant le graphique |
| `11-pourquoi.html` | S15 | Raison, données, confiance, 4 façons de reprendre la main |
| `12-capteurs.html` | S21 | Chaque source, son usage, un interrupteur |
| `13-reprise.html` | S22 | Retour sans culpabilité, charges à 90 % |
| `prototype.html` | S04 ⇄ S05 → S06 | Valider, annuler pendant 5 s, repos à rebours avec son et vibration, bascule de posture, commandes vocales simulées |
| `style.css` | — | Jetons et composants partagés |
