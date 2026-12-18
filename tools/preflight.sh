#!/usr/bin/env bash
# Pre-run checks for the bake-off. Read-only, no model calls, safe to run any time.
# Usage: tools/preflight.sh      (must end with "Ready.")
here="$(cd "$(dirname "$0")/.." && pwd)"   # workspace root (tools/ lives inside it)
[ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh"
export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH"
ok=1
pass() { echo "  OK    $*"; }
fail() { echo "  FAIL  $*"; ok=0; }
jsonget() { node -e 'try{const s=require(process.argv[1]);const v=process.argv[2].split(".").reduce((o,k)=>o==null?o:o[k],s);console.log(JSON.stringify(v===undefined?null:v))}catch{console.log("null")}' "$1" "$2"; }

echo "== Tools"
for t in git node bun claude; do command -v $t >/dev/null && pass "$t $($t --version 2>/dev/null | head -1)" || fail "$t missing"; done
node -e 'process.exit(+process.versions.node.split(".")[0] >= 20 ? 0 : 1)' 2>/dev/null || fail "node must be 20+"

echo "== Build folders"
for c in cc-superpowers cc-gstack cc-pstack; do
  d="$here/sf-$c"
  if [ ! -d "$d" ]; then fail "sf-$c missing (SETUP.md step 2)"; continue; fi
  [ "$(git -C "$d" branch --show-current)" = "$c" ] || fail "sf-$c is not on branch $c"
  if [ "$(git -C "$d" rev-parse HEAD)" = "$(git -C "$d" rev-parse main)" ] && [ -z "$(git -C "$d" status --porcelain --ignored)" ]; then
    pass "sf-$c clean, at the starting commit"
  else
    fail "sf-$c has work from a previous run (tools/reset.sh)"
  fi
done
[ -f "$here/starfall/BAKEOFF.md" ] && pass "starfall/BAKEOFF.md on main" || fail "starfall/BAKEOFF.md missing"
[ ! -e "$here/starfall/holdout.test.js" ] && [ -f "$here/holdout/holdout.test.js" ] && pass "holdout tests outside the repo" || fail "holdout/holdout.test.js missing or inside the repo"

echo "== Profiles"
sp="$HOME/.claude-superpowers"; g="$HOME/.claude-gstack"; p="$HOME/.claude-pstack"
grep -q '"superpowers@[^"]*": *true' "$sp/settings.json" 2>/dev/null && pass "superpowers plugin enabled in ~/.claude-superpowers" || fail "superpowers plugin not enabled in ~/.claude-superpowers"
grep -q '"pstack@[^"]*": *true' "$p/settings.json" 2>/dev/null && pass "pstack plugin enabled in ~/.claude-pstack" || fail "pstack plugin not enabled in ~/.claude-pstack"
grep -q '"superpowers@[^"]*": *true\|"pstack@[^"]*": *true' "$g/settings.json" 2>/dev/null && fail "~/.claude-gstack has superpowers or pstack enabled" || pass "~/.claude-gstack has no other stack enabled"
grep -q '"pstack@[^"]*": *true' "$sp/settings.json" 2>/dev/null && fail "~/.claude-superpowers has pstack enabled" || pass "~/.claude-superpowers has no pstack"
grep -q '"superpowers@[^"]*": *true' "$p/settings.json" 2>/dev/null && fail "~/.claude-pstack has superpowers enabled" || pass "~/.claude-pstack has no superpowers"
for prof in "$sp" "$p" "$HOME/.claude"; do
  [ "$(jsonget "$prof/settings.json" skillOverrides.gstack)" = '"off"' ] && pass "gstack skill hidden in ${prof/#$HOME/\~}" || fail "gstack skill not hidden in ${prof/#$HOME/\~} (skillOverrides.gstack)"
done
for prof in "$sp" "$g" "$p"; do
  [ -s "$prof/.credentials.json" ] && pass "${prof/#$HOME/\~} signed in" || echo "  NOTE  ${prof/#$HOME/\~} not signed in yet: you'll be asked on first launch"
done

echo "== gstack layout"
[ "$(readlink -f "$HOME/.claude/skills/gstack")" = "$HOME/.local/share/gstack" ] && pass "~/.claude/skills/gstack -> ~/.local/share/gstack" || fail "~/.claude/skills/gstack is not a link to ~/.local/share/gstack"
for s in ceo design dx eng; do
  a="$(readlink -f "$HOME/.claude-gstack/skills/autoplan/sections/$s-phase.md" 2>/dev/null)"
  [ "$a" = "$HOME/.local/share/gstack/autoplan/sections/$s-phase.md" ] || { fail "autoplan $s-phase does not resolve to the canonical path (got: ${a:-nothing})"; continue; }
done
[ -n "$a" ] && [ "$a" = "$HOME/.local/share/gstack/autoplan/sections/eng-phase.md" ] && pass "autoplan sections resolve to the canonical path"
for s in office-hours autoplan review qa; do [ -e "$HOME/.claude/skills/$s" ] && fail "gstack skill '$s' is in ~/.claude/skills (belongs in ~/.claude-gstack/skills)"; done
grep -q 'alias cc-g=.*GSTACK_CHROMIUM_NO_SANDBOX=1.*claude-gstack' "$HOME/.bashrc" && pass "cc-g sets GSTACK_CHROMIUM_NO_SANDBOX=1" || fail "cc-g alias missing or without GSTACK_CHROMIUM_NO_SANDBOX=1"
grep -q 'alias cc-sp=.*claude-superpowers' "$HOME/.bashrc" && grep -q 'alias cc-p=.*claude-pstack' "$HOME/.bashrc" && pass "cc-sp and cc-p aliases" || fail "cc-sp or cc-p alias missing in ~/.bashrc"

echo
[ $ok = 1 ] && echo "Ready." || { echo "Not ready: fix the FAIL lines above."; exit 1; }
