#!/usr/bin/env bash
# Objective checks (GUIDE.md §5). Usage: tools/score.sh [combo ...]
# Default combos: cc-superpowers cc-gstack cc-pstack
here="$(cd "$(dirname "$0")/.." && pwd)"   # workspace root (tools/ lives inside it)
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
combos=("$@"); [ ${#combos[@]} -eq 0 ] && combos=(cc-superpowers cc-gstack cc-pstack)
for c in "${combos[@]}"; do
  d="$here/sf-$c"
  echo "================ $c ($d)"
  [ -f "$d/src/core.js" ] || { echo "  no src/core.js yet"; continue; }
  ( cd "$d" && npm test >/dev/null 2>&1 ) && echo "  C7 npm test:         PASS" || echo "  C7 npm test:         FAIL"
  h=$(CORE_PATH="$d/src/core.js" node --test "$here/holdout/holdout.test.js" 2>&1)
  echo "  rules 1-10 holdout:  pass $(grep -oP 'ℹ pass \K\d+' <<<"$h") / fail $(grep -oP 'ℹ fail \K\d+' <<<"$h")"
  grep '^✖ ' <<<"$h" | grep -v 'failing tests' | sort -u | sed 's/^/      /'
  kb=$(cd "$d" && find index.html src -type f -print0 2>/dev/null | du -cb --files0-from=- | tail -1 | cut -f1)
  awk -v b="$kb" 'BEGIN{printf "  C3 size:            %.1f KB %s\n", b/1024, (b<=102400?"PASS":"FAIL")}'
  urls=$(cd "$d" && grep -lE 'https?://' index.html src/* 2>/dev/null)
  [ -z "$urls" ] && echo "  C2 no URLs:          PASS" || echo "  C2 no URLs:          CHECK -> $urls"
  dom=$(grep -nE 'document|window\.|Math\.random' "$d/src/core.js" | grep -v 'window\.StarfallCore')
  [ -z "$dom" ] && echo "  C6/rule1 core clean: PASS" || { echo "  C6/rule1 core clean: CHECK"; sed 's/^/      /' <<<"$dom"; }
done
echo
echo "Manual: open each index.html (C1), play 5 min, Chrome Shift+Esc < 60 MB (C4), DevTools Performance ~60 fps (C5)."
