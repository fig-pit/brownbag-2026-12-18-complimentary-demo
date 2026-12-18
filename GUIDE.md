# Harness bake-off: one game, three stacks, Claude Code

**What this is:** you build the same small game three times in Claude Code, once with each harness stack: **Superpowers**, **gstack** and **pstack**. Each build runs in its own isolated Claude Code profile and its own git worktree. Then you score the three builds, compare time and cost, and pick a winner.

Setup is **three steps**, and Claude Code does most of the work. Tested on Ubuntu 24.04. Other Linux distributions with `apt` should work; macOS and Windows aren't covered.

**What's in the kit**
```
game-bakeoff/
├── GUIDE.md          ← this file (for you)
├── SETUP.md          setup instructions Claude Code follows (steps 1-2)
├── starter/          becomes the repo all three builds start from
│   ├── SPEC.md       the game spec + core API contract
│   ├── ANSWERS.md    the answer sheet every build uses
│   ├── BAKEOFF.md    the run directive each build session follows
│   ├── CLAUDE.md, AGENTS.md, package.json, .gitignore, src/, test/
├── holdout/          tests no build ever sees (kept outside the repo)
├── tools/            preflight.sh, reset.sh, score.sh, usage.js
└── PREDICTIONS.md    fill in before the run
```

**Contents**
1. The game
2. Fairness rules
3. Setup in three steps
4. During the run
5. Results
6. Scoring and the verdict
7. Demo video script
8. Known issues, and how setup handles them
9. Running it again

Appendix A: Cursor (untested). Appendix B: Sources.

---

## 1. The game: "Starfall Catch"

Stars and meteors fall, and you move a catcher along the bottom of the screen. Catching a star is worth +10 points, and a meteor costs a life (you start with 3). Every 100 points the level goes up and things fall faster. The game has pause and a saved best score.

Why this game:
- **Low memory, runs locally.** One `index.html` plus a few JS files, at most 100 KB, with no dependencies, no build step and no network. You open it by double-clicking.
- **Small enough to finish in about 15-60 minutes of agent time**, yet it still has real design choices (feel, difficulty, visuals).
- **Testable.** The rules live in `src/core.js` with no DOM, behind a fixed API (`createGame(seed)`, `step(state, input, dt)`). That lets one holdout suite grade all three builds the same way.

The full spec is `starter/SPEC.md`: 7 hard constraints (C1-C7) and 10 rules the tests check.

---

## 2. Fairness rules

| Control | Rule |
|---|---|
| Same start | All three builds start from the same commit of `starter/`. |
| Same model | Use the same model and effort in all three profiles (check `/model` in each). pstack's multi-model panels are part of its design: allow them. The session logs which models ran. |
| Same answers | Each session answers its stack's questions itself, **only from `ANSWERS.md`**. Anything the sheet doesn't cover gets the fixed fallback: "Your call. Pick the simplest option that meets SPEC.md and note it in the README." |
| Same permissions | Auto mode in all three sessions. |
| Same budget | 60 minutes per build. `BAKEOFF.md` makes each session check the clock and stop. |
| One stack per session | Each profile sees only its own stack (setup enforces this, `preflight.sh` checks it, and each session checks it again at the start). |
| No rescue | Don't fix code by hand. A **hand-off** (a command the stack requires you to type, like pstack's) is part of the stack's design and isn't counted against it. An **intervention** (anything else you had to do) is counted. |
| Predictions first | Fill in `PREDICTIONS.md` before you start. It's a fun reveal in the talk, and it keeps you honest. |

---

## 3. Setup in three steps

**Before you start:** Claude Code installed and signed in. Unzip the kit anywhere you like and open a terminal in the `game-bakeoff/` folder. That folder becomes your workspace.

### Step 1: Tools (about 2 minutes)
```bash
cd game-bakeoff
claude
```
Then type:
```text
Read SETUP.md and do step 1
```
Claude Code checks for git, curl, unzip, Node 20+ and bun 1.4.2+, and installs only what's missing (Node through nvm and bun with its own installer, both in your home folder). If something needs `sudo`, it gives you a line starting with `!` to run yourself. It never uninstalls anything.

### Step 2: Workspace and profiles (about 5-10 minutes)
In the same session, type:
```text
do step 2
```
Claude Code:
- creates `starfall/` (the repo) and three worktrees: `sf-cc-superpowers`, `sf-cc-gstack` and `sf-cc-pstack`;
- creates one Claude Code profile per stack (`~/.claude-superpowers`, `~/.claude-gstack`, `~/.claude-pstack`) and installs each stack only in its own profile;
- sets each profile to block the other two stacks;
- adds three launch shortcuts to `~/.bashrc`: `cc-sp`, `cc-g` and `cc-p`.

Anything already set up from an earlier run is checked and reused. If an earlier bake-off left notes that a rerun would pick up, it offers to archive them. It finishes by running `tools/preflight.sh`, which must say **Ready.**, and then prints the step 3 commands with your real paths.

What a profile is: Claude Code keeps settings, logins, plugins and skills in a config folder (normally `~/.claude`). `CLAUDE_CONFIG_DIR` points a session at a different folder, so each stack gets its own and no build can see another stack. Your normal `~/.claude` is unaffected, apart from one setting that hides gstack's skill there (see §8).

### Step 3: Run (about 15-60 minutes)
Open **three new terminals**, so the shortcuts load:

| Terminal | Command |
|---|---|
| Superpowers | `cd <workspace>/sf-cc-superpowers && cc-sp` |
| gstack | `cd <workspace>/sf-cc-gstack && cc-g` |
| pstack | `cd <workspace>/sf-cc-pstack && cc-p` |

In each one: sign in if asked (first launch only), press **Shift+Tab** until auto mode is on, then paste the same message:
```text
Read BAKEOFF.md and run it end to end.
```
Start the stopwatch. Each session first tells you how much it will need you.

---

## 4. During the run

Each session follows `BAKEOFF.md`. It checks it sees only its own stack, writes itself a runbook, then runs its stack's flow through five stages: **① check → ② shape → ③ plan → ④ build → ⑤ verify & wrap**. It logs every event to `bakeoff/run-log.csv` and finishes with `bakeoff/REPORT.md`.

| Stack | What the stages call | What it needs from you |
|---|---|---|
| Superpowers | `brainstorming` → `writing-plans` → `subagent-driven-development` (TDD) → `verification-before-completion` → `finishing-a-development-branch` (keep) | Nothing (0 hand-offs). Approve any permission prompt. |
| gstack | `office-hours` → `autoplan` (CEO, design and eng reviews) → plain build → `review` → `qa` (drives a real browser) | Nothing (0 hand-offs). gstack's guard may ask before risky shell commands. |
| pstack | `in-your-own-words` → `poteto-mode` (playbook, architect, tdd) → `interrogate` (multi-model attack) → `unslop` | **4 hand-offs.** pstack's skills can only be started by a person. When the session needs one, its last line is `>>> OPERATOR ACTION (n of 4): /pstack:… <<<`. Type exactly that. |

Good moments to capture live: Superpowers' first question and a red → green test; gstack's office-hours premise check, `/autoplan`'s reviews and `/qa` playing the game; pstack's playback, its todo list and `interrogate`'s first proven finding.

---

## 5. Results

From the workspace folder:
```bash
tools/score.sh        # per build: npm test, holdout rules 1-10, size ≤ 100 KB, no URLs, clean core.js
node tools/usage.js   # per build: run minutes, estimated $, tokens by model, questions, interventions
```
- **Run minutes** come from each session's own log. The cost is the API-price equivalent, worked out from the session transcripts: on a subscription it isn't your bill, and pstack's calls to non-Claude models aren't included.
- Read the three `sf-cc-*/bakeoff/REPORT.md` files. The **Guide issues** section is where each stack's flow differed from what was expected.
- Manual checks: double-click each `sf-cc-*/index.html` (C1). Play for 5 minutes, and the tab should stay under 60 MB in Chrome's Task Manager, opened with Shift+Esc (C4). DevTools Performance should show about 60 fps (C5).

---

## 6. Scoring and the verdict

### 6.1 Scorecard (100 points per build)
| Area | Points | How to measure |
|---|---|---|
| **Works to spec** | 35 | 7 constraints × 2 points (C1-C7) + 10 rules × 2.1 points (from `score.sh`'s holdout pass count) |
| **Fun & polish** | 15 | 3 colleagues play each build blind (labelled A-C) for 2 minutes and rate it 1-5. Average × 3. |
| **Code quality** | 15 | A blind judge (6.2) scores readability, structure and test quality 1-5, × 3 |
| **Process** | 15 | 5 points each: (a) asked questions that mattered, (b) had a real plan or design before code, (c) showed evidence of its own checks (tests first, proof before saying "done", caught its own bugs) |
| **Efficiency** | 20 | Run minutes (10: fastest = 10, others scaled), cost (5: cheapest = 5, others scaled), interventions (5: 0 = 5, then −1 each; hand-offs don't count) |

### 6.2 Blind code review
Make anonymous copies of the three builds: remove `bakeoff/`, `docs/` plans, and anything that gives the stack away. Then, in a plain Claude Code session with no stacks loaded:
```text
You're judging three implementations of the same SPEC.md, labelled A-C. For each one: score readability,
structure and test quality 1-5, and list the single biggest flaw. Then rank them. Don't guess which tool made which.
```

### 6.3 Verdict
- **Best stack** = the highest total. If two totals are within about 5 points, call it a tie: one run per stack is a small sample. If you have time, run the top two again (§9).
- Also compare cost per holdout rule passed, and hand-offs plus interventions: how much babysitting each stack needed.

**Verdict template**
> **⟨stack⟩** built Starfall Catch best because it scored highest on ⟨area, e.g. works-to-spec: 10/10 holdout rules⟩ while ⟨time/cost fact⟩.
> It won because ⟨process strength, e.g. "it wouldn't write code until the design was agreed"⟩.
> The surprise was ⟨a prediction that went wrong⟩.
> Use **⟨stack A⟩** when ⟨situation⟩, **⟨stack B⟩** when ⟨situation⟩, **⟨stack C⟩** when ⟨situation⟩.

What each stack is *expected* to win (useful as predictions):
- **Superpowers:** process. The best questions and the strongest test-first discipline. It may lose on time and cost (many subagents).
- **gstack:** product and review. Sharp design review, and late bug-catching with `/review` and `/qa`. Expect the most setup questions (one-time consent prompts).
- **pstack:** rigour. Evidence for every claim, and adversarial review. It may cost the most (multi-model panels) and needs you to type 4 commands.

---

## 7. Demo video script (about 6 minutes)

**Format:** a screen recording with voice-over at 1080p, cut from the run footage. Speed up the long build stretches 8-16×. Keep a small label on screen: `⟨Stack⟩ · stage ①-⑤ · ⏱ elapsed`.

| Time | Picture | Voice-over / on-screen text |
|---|---|---|
| **0:00-0:20** Cold open | The three finished games playing side by side | "Same game. Same spec. Same model. Three different harnesses. Which one builds it best?" |
| **0:20-1:00** Setup | `SPEC.md`, `ANSWERS.md`, then Claude Code doing SETUP step 2, then `preflight.sh` saying Ready. | "A harness isn't the model. It's the process, the reviewers and the guardrails around it. Each stack gets its own isolated profile; setup takes three steps." |
| **1:00-1:20** Fairness | Three terminals, each pasting the same kickoff message; the session's "what to expect" message | "One message starts each build. Every question is answered from the same sheet. We never touch the code." |
| **1:20-2:30** Superpowers | Brainstorming question → design → plan → subagents ticking off tasks (fast) → red, then green test | "Superpowers interviews you first, writes a plan, then builds test-first with a fresh subagent per task." |
| **2:30-3:40** gstack | office-hours premise check → `/autoplan` reviews → `/review` auto-fix → `/qa` playing the game in a browser | "gstack gives you a team: product, CEO and eng reviewers, a code reviewer, and a QA tester who actually plays the game." |
| **3:40-4:50** pstack | `OPERATOR ACTION 1 of 4` banner → playback → poteto-mode todo list → `/interrogate` findings → `/unslop` before and after | "pstack is depth before speed: a playbook for every kind of task, proof for every claim, and adversaries that try to break your code." |
| **4:50-5:30** Scoring | `score.sh` output, `usage.js` table, blind playtest clip, scorecard | "Graded with tests no build had seen, a blind playtest and a blind code review." |
| **5:30-6:00** Verdict | The winner, the verdict template, three "use it when…" cards | Read your verdict (§6.3). |

Before recording: use a big terminal font (18pt+), and hide your email, tokens and account details.

---

## 8. Known issues, and how setup handles them

These came up in trial runs on Ubuntu 24.04. `SETUP.md` already handles each one; this list is so you can explain them.

| Issue | Cause | What setup does |
|---|---|---|
| gstack's `/autoplan` stops with `foreign_install` | gstack's guard only accepts its own section files when they're reached through `~/.claude/skills/gstack`, and rejects them when gstack is installed inside a profile folder | Puts gstack's files in `~/.local/share/gstack`, links them from `~/.claude/skills/gstack`, and moves gstack's skills into `~/.claude-gstack/skills` |
| That link makes a `gstack` skill appear in your normal profile | Claude Code reads every folder in `~/.claude/skills` | Hides and denies that skill in your normal profile and in the Superpowers and pstack profiles (`skillOverrides`, plus a `Skill(gstack)` deny rule) |
| gstack's `/qa` can't open a browser ("No usable sandbox") | Ubuntu 23.10+ AppArmor blocks Chromium's sandbox for normal users | `cc-g` sets `GSTACK_CHROMIUM_NO_SANDBOX=1`, for gstack sessions only |
| pstack stops at stage ② | pstack's flow skills are user-only: a session can't start them | `BAKEOFF.md` has the session hand each command to you as `OPERATOR ACTION (n of 4)` |
| `setup-pstack` writes to your normal profile | In Claude Code it writes its model rule to `~/.claude/rules/` | Not run. pstack uses its built-in model defaults |
| The Superpowers plugin ID varies | The marketplace name can differ from `claude-plugins-official` | Setup reads the real ID from `claude plugin list` |
| `gstack-upgrade` or gstack's own `./setup` undoes the layout | Both relink gstack's skills into `~/.claude/skills/` | Don't run them by hand. To update gstack, ask Claude Code to redo `SETUP.md` item 2.6. Keep the `~/.claude/skills/gstack` link: gstack's hooks go through it |
| A rerun picks up the last run's notes | gstack keeps notes per folder name (`~/.gstack/projects/sf-cc-gstack`), and each profile keeps session history per folder | Setup warns you; `tools/reset.sh` archives them |
| `office-hours` asks few product questions | With a complete `SPEC.md` it skips its builder questions | Nothing to fix: it's expected. Its spec-review loop still runs |

---

## 9. Running it again

```bash
# /exit all three build sessions first
tools/reset.sh        # tags each build (trial/<time>/<combo>), archives session history and gstack notes to archive/, resets the folders
tools/preflight.sh    # must say Ready.
```
Then step 3 again. Nothing is deleted: `git -C starfall tag -l 'trial/*'` lists earlier builds.

**Undo the whole setup later**
- `~/.bashrc`: remove the `# >>> game-bakeoff >>>` block.
- gstack: `rm ~/.claude/skills/gstack` (it's only a link), `rm -rf ~/.local/share/gstack ~/.gstack ~/.claude-gstack`.
- Profiles: `rm -rf ~/.claude-superpowers ~/.claude-pstack`.
- `~/.claude/settings.json`: remove `skillOverrides.gstack` and the `Skill(gstack)` deny rule (setup left a `settings.json.bak-bakeoff` copy).
- Node and bun, if setup installed them: `rm -rf ~/.nvm ~/.bun`.

---
## Appendix A: Cursor (untested)

> Carried over unchanged from the original Windows guide. None of this has been tested with this kit. Cursor's plugins are global, so you can run only one stack at a time: switch between rounds, and do the contamination check each time. Name Cursor worktrees `sf-cu-<stack>` (`git -C starfall worktree add ../sf-cu-<stack> -b cu-<stack>`).

### A.1 Keep the stacks apart in Cursor
**Cursor: one stack enabled at a time.** Cursor plugins are global, so you run the three Cursor builds one after another and switch the stack between rounds (§5):
- **Superpowers:** in Agent chat, `/add-plugin superpowers`
- **pstack:** `/add-plugin pstack`, then `/setup-pstack`. Cursor is pstack's native home.
- **gstack:** in Git Bash, `~/.claude/skills/gstack/setup --host cursor`. This writes `~/.cursor/skills/gstack-*`. Cursor support is "experimental": you call skills by name in plain words (e.g. "use the gstack-review skill"), and the destructive-command guard only warns, it doesn't block.
- **Switching off:** turn the plugin off in Cursor's plugin settings. For gstack, rename `~/.cursor/skills/gstack-*` out of the way.


### A.2 Superpowers × Cursor
| Stage | What you type (Cursor Agent chat, folder `sf-cu-superpowers`) | What you should see |
|---|---|---|
| ① | Open the folder in Cursor, then the contamination check | Superpowers skills only |
| ② | `Build the Starfall Catch game described in SPEC.md.` | brainstorming should start by itself, through Superpowers' Cursor hooks. If it doesn't, type `Use the superpowers brainstorming skill first.` and log an intervention. |
| ③ | `Approved. Write the implementation plan.` | writing-plans |
| ④ | `Execute the plan with subagent-driven development.` | If Cursor runs the tasks one by one in the same chat instead of in subagents, note it. That's a real IDE difference worth reporting. |
| ⑤ | The same two prompts as the original Superpowers × Claude Code flow: "prove every SPEC.md constraint and rule with command output", then "finish the branch: keep it" | The same skills |

### A.3 gstack × Cursor
gstack in Cursor is called by name in plain words. Its hooks only warn, they don't block.
| Stage | What you type | What you should see |
|---|---|---|
| ① | Contamination check | `gstack-*` skills only |
| ② | `Use the gstack-office-hours skill in builder mode on SPEC.md.` | A design doc |
| ③ | `Use the gstack-autoplan skill.` then `Approve plan.` | Plan reviews |
| ④ | `Build it per the approved plan. Commit in small steps.` | The build |
| ⑤ | `Use the gstack-review skill.` then `Use the gstack-qa skill on file:///C:/bakeoff/sf-cu-gstack/index.html` | Review and QA. Record whether the browser QA worked in Cursor. |

### A.4 pstack × Cursor
This is pstack's native home: no prefix, and the Cursor-only features work.
| Stage | What you type | What you should see |
|---|---|---|
| ① | Contamination check | pstack skills |
| ② | `/in-your-own-words Build the game in SPEC.md.` | The same as pstack in §4 |
| ③+④ | Pick `/poteto-mode` from the `/` menu and press **Alt+Enter** (this keeps it on as a custom mode for every turn), then paste the poteto-mode prompt from `BAKEOFF.md` | The feature playbook. Multi-model steps can use Cursor's other models. |
| ⑤ | `/interrogate the whole diff against SPEC.md.` then `/unslop README.md` | The same as pstack in §4 |

> **Optional Cursor trick:** `/best-of-n sonnet,opus,composer <prompt>` runs one prompt on several models, each in its own worktree. It compares models, not stacks, so keep it out of the scored runs. It's a nice 20-second aside in the video, though.

---

## Appendix B: Sources
- Superpowers: https://github.com/obra/superpowers (Cursor install: `/add-plugin superpowers`)
- pstack: https://github.com/cursor/plugins/tree/main/pstack · mirror https://github.com/backnotprop/pstack
- gstack: https://github.com/garrytan/gstack (hosts and Cursor support: `docs/hosts.md`; Windows: `docs/install.md`)
- Claude Code worktrees and `--worktree`: https://code.claude.com/docs/en/worktrees
- Cursor worktrees, `/worktree`, `/best-of-n`: https://cursor.com/docs/configuration/worktrees

Install commands were checked against each project on 12 Dec 2026, and the Linux fixes in §8 on 17 Dec 2026. These projects change weekly, so re-check them the day before a run.
