#!/usr/bin/env bash
# Put all three build folders back at the starting point for a fresh run.
# Nothing is deleted:
#   - each build branch is tagged  trial/<stamp>/<combo>  (uncommitted work is committed first)
#   - each profile's session history for that folder, and gstack's project notes,
#     are moved to  archive/<stamp>/
# Usage: tools/reset.sh            (all three)
#        tools/reset.sh cc-pstack  (just one)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"   # workspace root (tools/ lives inside it)
stamp="$(date +%Y%m%d-%H%M%S)"
arch="$here/archive/$stamp"
combos=("$@"); [ ${#combos[@]} -eq 0 ] && combos=(cc-superpowers cc-gstack cc-pstack)

# Refuse while a Claude session is still open in a build folder.
for p in $(pgrep -x claude || true); do
  cwd="$(readlink "/proc/$p/cwd" 2>/dev/null || true)"
  for c in "${combos[@]}"; do
    if [ "$cwd" = "$here/sf-$c" ]; then
      echo "A Claude session (pid $p) is still open in sf-$c. Exit it first (/exit), then re-run." >&2
      exit 1
    fi
  done
done

mkdir -p "$arch/transcripts"
for c in "${combos[@]}"; do
  d="$here/sf-$c"
  stack="${c#cc-}"
  echo "== $c"
  if [ -n "$(git -C "$d" status --porcelain)" ]; then
    git -C "$d" add -A
    git -C "$d" commit -q -m "archive: uncommitted work at reset $stamp"
    echo "  committed leftover changes"
  fi
  if [ "$(git -C "$d" rev-parse HEAD)" != "$(git -C "$d" rev-parse main)" ]; then
    git -C "$d" tag "trial/$stamp/$c"
    echo "  archived branch as tag trial/$stamp/$c"
  fi
  git -C "$d" reset -q --hard main
  git -C "$d" clean -q -fdx
  echo "  reset to main ($(git -C "$d" log --oneline -1))"

  proj="$HOME/.claude-$stack/projects/$(printf '%s' "$d" | sed 's/[^A-Za-z0-9]/-/g')"
  if [ -d "$proj" ]; then
    mv "$proj" "$arch/transcripts/$c"
    echo "  moved session history to archive/$stamp/transcripts/$c"
  fi
  if [ "$stack" = gstack ] && [ -d "$HOME/.gstack/projects/sf-$c" ]; then
    mv "$HOME/.gstack/projects/sf-$c" "$arch/gstack-project-sf-$c"
    echo "  moved gstack project notes to archive/$stamp/"
  fi
done
date -Iseconds > "$here/.run-reset"
echo
echo "Done. Archive: $arch"
echo "Old builds: git -C starfall tag -l 'trial/$stamp/*'"
