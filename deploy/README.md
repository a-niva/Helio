# Déploiement

Helio est un site statique : `npm run build` produit `build/` (SPA, repli `index.html`, service worker `service-worker.js`).
Le modèle vocal n'est pas dans le dépôt : `npm run voice:model` le télécharge dans `static/models/` avant le build (~40 Mo, copié dans `build/models/`).

- **Caddy (Hetzner)** : copier `build/` vers `/srv/helio`, puis `SITE_ADDRESS=helio.exemple.fr caddy run --config deploy/Caddyfile`. HTTPS automatique.
- **Vercel** : copier `deploy/vercel.json` à la racine du projet déployé (ou le référencer), répertoire de sortie `build/`. Vérifier la limite de taille par fichier pour le modèle ; sinon le servir depuis un autre hébergement statique (adapter `DEFAULT_MODEL_URL`).

En-têtes : `no-cache` sur `index.html`, `service-worker.js` et le manifest ; cache immuable sur `/_app/immutable/*` ; `Permissions-Policy: microphone=(self)` ; CSP avec `wasm-unsafe-eval` et `blob:` pour Vosk (WebAssembly, Worker et AudioWorklet créés depuis des blobs).

`script-src` garde `'unsafe-inline'` : le shell SPA et le script de thème de `app.html` sont en ligne. Pour le durcir, calculer les hachages `sha256` de ces deux scripts dans `build/index.html` après chaque build.
