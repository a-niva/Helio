#!/usr/bin/env bash
# Intègre helio-ux-v3/ dans le dépôt Helio (lot D1). À lancer depuis la racine du dépôt.
#   bash helio-ux-v3/integrate.sh --check   # rapport seul, ne modifie rien (défaut)
#   bash helio-ux-v3/integrate.sh --apply   # applique
# Règles : aucune commande git ; rien n'est écrit dans src/ (L3b copie lui-même tokens.css et le lexique) ;
# un fichier dont la base a changé n'est jamais écrasé : le patch est tenté, sinon le fichier est signalé.
set -euo pipefail

MODE="${1:---check}"
[[ "$MODE" == "--check" || "$MODE" == "--apply" ]] || { echo "Usage : $0 [--check|--apply]"; exit 2; }
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="$(pwd)"
[[ -f "$ROOT/PLAN-DEV.md" && -d "$ROOT/spec" ]] || { echo "Lancer depuis la racine du dépôt Helio (PLAN-DEV.md et spec/ attendus)."; exit 2; }

if command -v sha256sum >/dev/null; then SHA() { sha256sum "$1" | cut -d' ' -f1; }; else SHA() { shasum -a 256 "$1" | cut -d' ' -f1; }; fi
base_sha() { grep "  $1\$" "$HERE/BASE.sha256" | cut -d' ' -f1; }

DOCS=(SPEC.md PLAN-DEV.md spec/01-ecrans.md spec/03-coach.md spec/02-parcours.md spec/05-appareil.md spec/06-architecture.md spec/07-engagement-reglages.md spec/08-design-system.md)
TODO=()
say() { printf '%-8s %s\n' "$1" "$2"; }

echo "== Documents (mode $MODE)"
for f in "${DOCS[@]}"; do
  cur="$(SHA "$ROOT/$f")"; base="$(base_sha "$f")"; new="$(SHA "$HERE/docs/$f")"
  patchf="$HERE/patches/$(echo "$f" | tr '/' '_').patch"
  if [[ "$cur" == "$new" ]]; then say "déjà" "$f"; continue; fi
  if [[ "$cur" == "$base" ]]; then
    say "copie" "$f (base intacte)"
    [[ "$MODE" == "--apply" ]] && cp "$HERE/docs/$f" "$ROOT/$f"
  elif patch -p1 --dry-run -s -d "$ROOT" < "$patchf" >/dev/null 2>&1; then
    say "patch" "$f (base modifiée, le patch s'applique)"
    [[ "$MODE" == "--apply" ]] && patch -p1 -s -d "$ROOT" < "$patchf"
  else
    say "FUSION" "$f : base modifiée et patch en conflit → fusionner à la main avec $patchf (référence : docs/$f)"
    TODO+=("$f")
  fi
done

echo "== Maquettes"
changed=0
while read -r sum path; do
  [[ "$path" == mockups/* ]] || continue
  if [[ ! -f "$ROOT/$path" ]] || [[ "$(SHA "$ROOT/$path")" != "$sum" ]]; then changed=1; say "modifié" "$path (depuis la base)"; fi
done < "$HERE/BASE.sha256"
if [[ $changed -eq 0 ]]; then
  say "remplace" "mockups/ par helio-ux-v3/mockups/ (base intacte)"
  if [[ "$MODE" == "--apply" ]]; then rm -rf "$ROOT/mockups"; cp -R "$HERE/mockups" "$ROOT/mockups"; fi
else
  say "FUSION" "mockups/ a changé depuis la base : comparer avec helio-ux-v3/mockups/ fichier par fichier"
  TODO+=("mockups/")
fi

echo "== Modèle du coach (ml/)"
if [[ -e "$ROOT/ml" ]] && ! diff -rq "$ROOT/ml" "$HERE/ml" >/dev/null 2>&1; then
  say "FUSION" "ml/ existe déjà et diffère : comparer avec helio-ux-v3/ml/"; TODO+=("ml/")
else
  say "copie" "ml/ → racine (MODELE.md, référence, tests, banc d'essai)"
  [[ "$MODE" == "--apply" ]] && { rm -rf "$ROOT/ml"; cp -R "$HERE/ml" "$ROOT/ml"; }
fi

echo "== Audit, skill"
say "copie" "AUDIT-UX.md → racine"
say "copie" "skill/audit-ux-helio → .claude/skills/audit-ux-helio"
if [[ "$MODE" == "--apply" ]]; then
  cp "$HERE/AUDIT-UX.md" "$ROOT/AUDIT-UX.md"
  mkdir -p "$ROOT/.claude/skills/audit-ux-helio" && cp "$HERE/skill/audit-ux-helio/SKILL.md" "$ROOT/.claude/skills/audit-ux-helio/SKILL.md"
fi

echo "== Pour L3b (non copié ici, dossier src/ possédé par L3b)"
say "à faire" "design-system/tokens.css → src/lib/ui/tokens.css"
say "à faire" "design-system/lexique.fr.json → src/lib/ui/strings.fr.ts (objet typé, mêmes clés)"
say "à faire" "design-system/check-contrast.mjs → test Vitest"
echo "== Pour L5 (non copié ici, dossier src/ possédé par L5)"
say "à faire" "ml/reference/coach-model.mjs → src/lib/coach/ (TypeScript), tests et banc d'essai → tests/unit/coach/"

echo
if [[ ${#TODO[@]} -gt 0 ]]; then
  echo "Reste à fusionner à la main : ${TODO[*]}"; exit 1
fi
[[ "$MODE" == "--check" ]] && echo "Aucun conflit. Relancer avec --apply pour intégrer." || echo "Intégration terminée. Vérifier : node helio-ux-v3/acceptance/prototype.test.mjs mockups/prototype.html ; node --test ml/reference/coach-model.test.mjs ; node ml/sim/simulate.mjs 1000"
