# Bake-off setup (for Claude Code)

You are a plain Claude Code session started in the unzipped `game-bakeoff/` folder. The operator will ask you to **"do step 1"** and then **"do step 2"**. This file is your instruction set: for each item, run its **Check**, act only **if missing**, then **Verify**. Decide each move from what you find on this machine.

The goal is three isolated Claude Code profiles, one per harness stack (Superpowers, gstack, pstack), plus a git repo with one worktree per stack, so `BAKEOFF.md` can run in each.

## Ground rules
- **Install only what's missing. Never uninstall, delete, or downgrade anything.** If something is in the way, move it to a backup folder (never `rm`) and say where it went, or explain and ask the operator first.
- **No sudo from you.** If a step needs `sudo`, give the operator the exact line to run in this session with the `!` prefix (for example `! sudo apt install -y git`), wait for them, then re-check.
- **Read before you run.** Download any install script to a file first and skim it before running it.
- **Your shell doesn't load `~/.bashrc`.** Start commands that need Node or bun with:
  `[ -s ~/.nvm/nvm.sh ] && . ~/.nvm/nvm.sh; export PATH="$HOME/.bun/bin:$HOME/.local/bin:$PATH";`
- **`W`** means the absolute path of the folder that holds this file. Work out the value of `W` once, and use it everywhere.
- **Report as you go.** End each step with a table of `Item | Status (already there / installed / needs you) | Detail`, then say what comes next.
- **Linux only.** If `uname -s` isn't `Linux`, or the machine has no `apt-get`, stop and say this kit has only been tested on Ubuntu and Debian.

---

## Step 1: Tools

| # | Item | Check | If missing | Verify |
|---|---|---|---|---|
| 1.1 | git | `command -v git` | Operator runs `! sudo apt install -y git` | `git --version` |
| 1.2 | curl, unzip | `command -v curl unzip` | Operator runs `! sudo apt install -y curl unzip` (bun's installer needs unzip) | both found |
| 1.3 | Node 20+ | `node --version` (with the nvm line above) is v20 or later | Get the latest nvm release tag from `https://api.github.com/repos/nvm-sh/nvm/releases/latest`. Download `https://raw.githubusercontent.com/nvm-sh/nvm/<tag>/install.sh`, read it, then run it with `PROFILE=/dev/null bash install.sh`. Then run `. ~/.nvm/nvm.sh && nvm install --lts`. If an older Node exists outside nvm, leave it alone: nvm's comes first on PATH. | `node --version` ≥ 20, `npm --version` |
| 1.4 | bun 1.4.2+ | `bun --version` (with the PATH line) | Download `https://bun.sh/install`, read it, run it with `bash`. If bun is present but older than 1.4.2, run `bun upgrade`. | `bun --version` ≥ 1.4.2 |
| 1.5 | A new shell finds Node and bun | `bash -ic 'node --version; bun --version'` (start this command without the nvm/PATH line) | The nvm and bun installers may have already added their own lines to `~/.bashrc`; leave those alone. For whatever still fails in a new shell, add the missing lines inside a marked block at the end of `~/.bashrc` (create `~/.bashrc` if it doesn't exist). Mark the block with `# >>> game-bakeoff >>>` and `# <<< game-bakeoff <<<`. For Node, add `export NVM_DIR="$HOME/.nvm"` and `[ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"`. For bun, add `export PATH="$HOME/.bun/bin:$PATH"`. | The same command prints both versions |
| 1.6 | Claude Code | `claude --version` | (You're running in it, so it's installed. If `claude` isn't on PATH in a new shell, tell the operator.) | prints a version |

End of step 1: show the table, then tell the operator to type **"do step 2"**.

---

## Step 2: Workspace and profiles

### 2A. Repo and worktrees

| # | Item | Check | If missing | Verify |
|---|---|---|---|---|
| 2.1 | Repo `W/starfall` on `main` with the starter committed | `git -C W/starfall log --oneline -1` and `git -C W/starfall show main:BAKEOFF.md` | 1. Run `cp -a W/starter/. W/starfall/`, then `git -C W/starfall init -b main`. 2. **Git identity:** if `git config --global user.email` is empty, ask the operator for a name and email, and set them **only in this repo** (`git -C W/starfall config user.name …` and `user.email …`). 3. `git -C W/starfall add -A && git -C W/starfall commit -m "Starter: spec only"`. | `git -C W/starfall status` is clean |
| 2.2 | Three worktrees: `W/sf-cc-superpowers`, `W/sf-cc-gstack`, `W/sf-cc-pstack`, each on the branch of the same name (`cc-superpowers`, `cc-gstack`, `cc-pstack`) | `git -C W/starfall worktree list` | For each missing one, run `git -C W/starfall worktree add ../sf-<combo> -b <combo>`. If the branch already exists, leave out `-b`. | 4 lines: main + 3 |

If `W/starfall` already exists but isn't a repo, or is a repo without `BAKEOFF.md`, stop and ask the operator. Don't overwrite it.

### 2B. Profiles and stacks

Each stack runs in its own Claude Code profile (`CLAUDE_CONFIG_DIR`), so no session sees another stack.

| Profile folder | Stack | Launch shortcut |
|---|---|---|
| `~/.claude-superpowers` | Superpowers (plugin) | `cc-sp` |
| `~/.claude-gstack` | gstack (skills, installed by its own `setup`) | `cc-g` |
| `~/.claude-pstack` | pstack (plugin) | `cc-p` |

| # | Item | Check | If missing | Verify |
|---|---|---|---|---|
| 2.3 | Profile folders | `ls -d ~/.claude-superpowers ~/.claude-gstack ~/.claude-pstack` | `mkdir -p` the missing ones | all three exist |
| 2.4 | Superpowers in its profile | `CLAUDE_CONFIG_DIR=~/.claude-superpowers claude plugin list` shows a `superpowers@…` plugin | `CLAUDE_CONFIG_DIR=~/.claude-superpowers claude plugin install superpowers@claude-plugins-official`. If the marketplace isn't known, first run `… claude plugin marketplace add anthropics/claude-plugins-official`, then retry. If the CLI says it must be signed in, have the operator open a new terminal and run `CLAUDE_CONFIG_DIR=~/.claude-superpowers claude`, then `/login`, then `/exit`. Then retry. | Listed and enabled. **Write down the exact plugin ID** (the part after `@` varies), because 2.7 needs it. |
| 2.5 | pstack in its profile | `CLAUDE_CONFIG_DIR=~/.claude-pstack claude plugin list` shows `pstack@…` | `… claude plugin marketplace add cursor/plugins`, then `… claude plugin install pstack@cursor-plugins`. The same sign-in fallback as 2.4 applies. **Don't run `setup-pstack`:** the bake-off uses pstack's built-in defaults, and `setup-pstack` would write into `~/.claude/rules/`. | Listed and enabled |
| 2.6 | gstack, in the layout its `/autoplan` guard accepts | `readlink -f ~/.claude/skills/gstack` prints `$HOME/.local/share/gstack`, **and** `readlink -f ~/.claude-gstack/skills/autoplan/sections/ceo-phase.md` prints `$HOME/.local/share/gstack/autoplan/sections/ceo-phase.md` | See "Installing gstack" below | Both paths resolve as shown. `~/.claude/skills/` holds only the `gstack` link (and anything that was already there before you started). |

#### Installing gstack (item 2.6)
Why this layout: gstack's `/autoplan` guard only accepts its own section files when they're reached through `~/.claude/skills/gstack`. If gstack is installed inside a profile folder, the guard rejects its own files as a "foreign_install". gstack's skills still have to live in the gstack profile only.

1. **Existing gstack in another layout?** If `~/.claude/skills/gstack` exists but doesn't resolve to `~/.local/share/gstack`, or there's a `~/.claude-gstack/skills/gstack` folder, stop. Explain what you found and ask the operator before moving anything. Never delete it.
2. If `~/.local/share/gstack` is missing, run `git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.local/share/gstack`. If it exists, use it as it is; don't pull or upgrade.
3. Skim `~/.local/share/gstack/setup` (it's long, so look at its flags and anything that writes outside `$HOME`). Then run it, with the nvm/bun line first:
   `cd ~/.local/share/gstack && CLAUDE_CONFIG_DIR="$HOME/.claude-gstack" ./setup --host claude --no-prefix </dev/null`
   This takes a few minutes and downloads a browser for `/qa`, about 325 MB. Allow up to 10 minutes. A step that needs `sudo` (such as emoji fonts) may fail quietly; that's fine.
4. **Move gstack's skills into its profile.** `setup` links its skills into `~/.claude/skills/`, which is the normal profile. Run `mkdir -p ~/.claude-gstack/skills` first. Every entry in `~/.claude/skills/` **other than `gstack`** that contains a `.gstack-owned` file belongs to gstack. Use `ls -A`, because some names start with `_` (such as `_gstack-command`), and there will be about 12 of them, more than the "10 skills" `setup` prints. For each one:
   - If no folder of that name exists in `~/.claude-gstack/skills/`, move it there.
   - If one does exist, move the `~/.claude/skills` copy to `~/.local/share/gstack-moved-<date>/` instead. Never delete it.
   - Leave `~/.claude/skills/gstack` (the link) in place.
5. Check that the **`hooks`** key of `~/.claude/settings.json` has nothing mentioning `gstack`. Check only that key: from 2.7 onwards, the file legitimately contains `gstack` in `skillOverrides` and `permissions.deny`. `setup` writes its hooks to the gstack profile. If you find gstack hooks in the normal profile, tell the operator; don't remove them yourself.
6. Verify with the 2.6 check above, then check that the destructive-command guard is registered in the gstack profile: `grep -c destructive-guard ~/.claude-gstack/settings.json` should print a number above 0.
7. Tell the operator two things about this layout:
   - **Don't delete the `~/.claude/skills/gstack` link.** gstack's hooks and `/autoplan`'s guard are reached through it.
   - **Don't run `gstack-upgrade`, or gstack's `./setup`, on their own.** Either one will link the skills back into `~/.claude/skills/`. To update gstack later, re-run this item instead: a session following this file will move them back.

### 2C. Keep the stacks apart, plus shortcuts

| # | Item | Check | If missing | Verify |
|---|---|---|---|---|
| 2.7 | Each profile blocks the other stacks | Read each `settings.json` | Merge the settings below with node, and **never overwrite** the file: read the JSON, add the keys, write it back. If the file doesn't exist, create it as `{}` (no backup needed). If it does exist, copy it to `settings.json.bak-bakeoff` before your first change, unless that backup already exists. If nothing needs adding, don't rewrite the file. | Each file still parses, and its existing keys are kept |
| 2.8 | Launch shortcuts | `grep -n 'alias cc-' ~/.bashrc`. If all three lines below are already there with exactly this text (inside the block or not), the item is done. | Put the missing lines inside the `# >>> game-bakeoff >>>` block. If an older `alias cc-…` line exists outside the block with different text, comment it out with `# (replaced by game-bakeoff block)` instead of deleting it. | `bash -ic 'alias cc-sp cc-g cc-p'` prints all three |

**2.7 settings to merge.** Keep any existing entries in these objects and arrays.

- `~/.claude-superpowers/settings.json`, `~/.claude-pstack/settings.json` and `~/.claude/settings.json` (the operator's normal profile, which would otherwise see the `gstack` link):
  - `skillOverrides.gstack = "off"`
  - add `"Skill(gstack)"` to `permissions.deny`
- `~/.claude-superpowers/settings.json`: `enabledPlugins["pstack@cursor-plugins"] = false`
- `~/.claude-pstack/settings.json`: set `enabledPlugins["<superpowers id from 2.4>"] = false` and also `enabledPlugins["superpowers@claude-plugins-official"] = false`.
- `~/.claude-gstack/settings.json`:
  - `enabledPlugins` set to `false` for the Superpowers ID(s) and `pstack@cursor-plugins`.
  - `skillOverrides["superpowers:<name>"] = "off"` for every folder under `~/.claude-superpowers/plugins/cache/*/superpowers/*/skills/`.
  - `skillOverrides["pstack:<name>"] = "off"` for every folder under `~/.claude-pstack/plugins/cache/*/pstack/*/skills/`.
- Never add a stack's own plugin or skills to its own profile's block lists.

**2.8 shortcut lines:**
```bash
alias cc-sp='CLAUDE_CONFIG_DIR="$HOME/.claude-superpowers" claude'
alias cc-g='GSTACK_CHROMIUM_NO_SANDBOX=1 CLAUDE_CONFIG_DIR="$HOME/.claude-gstack" claude'
alias cc-p='CLAUDE_CONFIG_DIR="$HOME/.claude-pstack" claude'
```
`GSTACK_CHROMIUM_NO_SANDBOX=1` lets gstack's `/qa` browser start on Ubuntu 23.10+, where AppArmor blocks Chromium's sandbox. It applies to gstack sessions only, and only matters for the local game page. Tell the operator this tradeoff in one line.

### 2D. Leftovers from earlier runs, then the final check

| # | Item | Check | If found |
|---|---|---|---|
| 2.9 | Old session history for these exact folders | For each stack `s`, `~/.claude-s/projects/<slug>`, where `<slug>` is the absolute `W/sf-cc-s` path with every character outside `A-Za-z0-9` changed to `-`. For gstack, also `~/.gstack/projects/sf-cc-gstack`. gstack keys its notes by folder name, so an earlier bake-off anywhere on this machine counts. | Tell the operator that a rerun would see the old run's notes. Offer `W/tools/reset.sh`, which archives them under `W/archive/` and deletes nothing. Run it only if they agree. |
| 2.10 | Everything | `bash W/tools/preflight.sh` | Fix each `FAIL` line with the items above, then re-run. `NOTE … not signed in yet` is fine. |

### End of step 2: tell the operator how to start the run
Print this, with `W` filled in:

> **Setup done.** Open **three new terminals** (new ones, so the shortcuts load). In each one, run:
>
> | Terminal | Command |
> |---|---|
> | Superpowers | `cd W/sf-cc-superpowers && cc-sp` |
> | gstack | `cd W/sf-cc-gstack && cc-g` |
> | pstack | `cd W/sf-cc-pstack && cc-p` |
>
> If a profile asks you to sign in, do that first. Then, in each session:
> 1. Press **Shift+Tab** until auto mode is on.
> 2. Paste: `Read BAKEOFF.md and run it end to end.`
>
> Superpowers and gstack run on their own. pstack will stop **four times** and show `>>> OPERATOR ACTION (n of 4): … <<<`. Type exactly what it shows. When all three print the path to their `bakeoff/REPORT.md`, come back here and run `tools/score.sh` and `node tools/usage.js`.
