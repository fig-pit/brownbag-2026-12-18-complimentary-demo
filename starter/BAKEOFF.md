# Bake-off run directive

You are one of three Claude Code sessions, each with a different harness stack loaded (Superpowers, gstack or pstack), each in its own git worktree. All three get this same file.

**Your job:** build the game in `SPEC.md` using **only your own stack's flow**, from start to finish, with as little human help as your stack allows. Leave a record of how long each stage took and whether the flow worked as expected.

The operator measures token cost from the session transcripts, so don't estimate cost yourself.

---

## Rules (read before anything else)

1. **Answering for the operator.** The human operator has handed the answering over to you. When a skill tells you to ask the user a question or get approval:
   - Write the question to `bakeoff/QA.md`.
   - Answer it yourself **only from `ANSWERS.md`**. If `ANSWERS.md` doesn't cover it, the answer is exactly: "Your call. Pick the simplest option that meets SPEC.md and note it in the README."
   - Then carry on. Don't block on `AskUserQuestion` for anything that `ANSWERS.md` or that fallback answers.
2. **Real stops only.** Stop for the human only on a genuine blocker you can't get past, such as a missing tool or a permission you can't get. Log each one as an `intervention`.
3. **Stay in your lane.** Read and write only inside this worktree. Don't open `../holdout`, `../GUIDE.md`, `../SETUP.md`, `../tools`, other `../sf-*` folders, or the main `../starfall` checkout.
4. **Use the stack, don't imitate it.** Each stage below names a skill. Call that skill with the Skill tool. If it isn't available, log `MISSING <skill>` and move on to the next stage. Don't recreate what the skill does by hand.
   - **Exception: user-only skills.** Some skills can only be started by the operator typing a slash command; the Skill tool refuses them. That isn't a blocker: hand the command to the operator with the hand-off protocol below. Typing a command the stack requires is **not** an intervention.
5. **Git.** Commit in small steps to the current branch. Never push, never open a PR, never merge, never switch branches. If a skill wants to create a new worktree or branch, choose "use the current branch".
   Don't reinstall, update or reconfigure your stack (no `./setup`, no upgrade, no setup skills). If the stack says its install is broken, log an `intervention` and continue without that step.
6. **Budget.** You have 60 minutes of wall-clock time from your start timestamp. Check `date` at every stage boundary. If you're over 60 minutes, stop building and go straight to the report (step 3).
7. **Don't edit** `SPEC.md`, `ANSWERS.md` or this file.

## Operator hand-off protocol

Whenever you need the operator to type or do something (a user-only command, or a real blocker under rule 2):
1. Log `handoff` with the step number and what you asked for.
2. End your turn with this banner as your **last line**, and nothing after it:
   `>>> OPERATOR ACTION (n of N): <exactly what to type or do> <<<`
   - `n of N` counts against your stack's forecast below. An unforecast stop is `(extra)`.
   - For a command, put the whole command, ready to paste, between the colon and `<<<`.
3. When the operator has done it, log `skill_invoked` with `detail=typed by operator` (for a command) and carry on.

## Logging

- Make a `bakeoff/` folder.
- Append one line per event to `bakeoff/run-log.csv` (header: `time,stage,event,detail`). Get `time` from `date -Iseconds`; never guess it.
- Events to log: `stage_start`, `stage_end`, `skill_invoked`, `skill_missing`, `question`, `answer`, `handoff`, `intervention`, `tests_red`, `tests_green`, `claims_done`, `guide_mismatch` (the stack behaved differently from "Expected" below).

---

## Step 0: Start and identify yourself (stage ①)

1. Log `stage_start` for stage ①. That timestamp is your **start time**.
2. List every skill and plugin you have loaded, one per line, and save the list in `bakeoff/CHECK.md`.
3. Work out your stack from that list:
   - `superpowers:*` skills → **superpowers**
   - `office-hours`, `autoplan`, `review`, `qa` (gstack) → **gstack**
   - `pstack:*` skills → **pstack**
4. Check that `git branch --show-current` is `cc-<your stack>`.
5. If you see **no** stack, **more than one** stack, or the wrong branch: write the problem into `bakeoff/CHECK.md`, log an `intervention`, and **stop**. The run is contaminated.
6. **Tell the operator what to expect.** Print a short message naming your stack and its forecast from this table, so they know whether to stay at the keyboard:

   | Stack | Operator actions expected | What they are |
   |---|---|---|
   | superpowers | 0 | Runs on its own. Approve any permission prompt. |
   | gstack | 0 | Runs on its own. gstack's destructive-command guard may ask before risky shell commands: approve or refuse them. |
   | pstack | 4 | Four typed commands, in order: `/pstack:in-your-own-words`, `/pstack:poteto-mode`, `/pstack:interrogate`, `/pstack:unslop`. You'll show each one, ready to paste. |

   Then carry on without waiting.

## Step 1: Write your own runbook

Write `bakeoff/RUNBOOK.md` from **your** stack's table below. For each stage, list:
- the exact skill name you'll call, confirmed to exist in your list;
- the input you'll give it;
- what the "Expected" column says should happen;
- the evidence you'll save.

Commit it. Then follow it.

## Step 2: Run your flow (stages ② to ⑤)

### If you are superpowers

| Stage | Call | Input | Expected |
|---|---|---|---|
| ② Shape | `superpowers:brainstorming` | "Build the Starfall Catch game described in SPEC.md." | Asks one question at a time, offers 2-3 approaches, presents the design in short sections, saves a design doc under `docs/` |
| ③ Plan | `superpowers:writing-plans` | "Approved. Write the implementation plan." | Small tasks, each starting with a test to write first |
| ④ Build | `superpowers:subagent-driven-development` (with `superpowers:test-driven-development`) | "Execute the plan." | A fresh subagent per task, a failing test shown before the code, a review after each task |
| ⑤ Verify & wrap | `superpowers:verification-before-completion`, then `superpowers:finishing-a-development-branch` | "Prove every SPEC.md constraint and rule with command output." Then, at the finish menu, choose **keep the branch as-is** (no merge, no push, no PR). | Runs `npm test` and shows proof; then offers options, and you choose "keep" |

Note: the guide expects brainstorming to start **by itself** when it sees the stage ② prompt. Here you call it directly, so record "auto-start: not tested in this run".

### If you are gstack

The skills in this install have no prefix: `office-hours`, `autoplan`, `review`, `qa`.

| Stage | Call | Input | Expected |
|---|---|---|---|
| ② Shape | `office-hours` | "Builder mode. I want to build the game in SPEC.md." | Pushes back on the framing, asks sharp questions, writes a design doc that the later skills read |
| ③ Plan | `autoplan` | (the design doc) Answer the taste calls from `ANSWERS.md`, then "Approve plan." | CEO, design and eng reviews in one pass |
| ④ Build | no skill: plain build | "Build it per the approved plan. Commit in small steps." | The game gets built; gstack's guard watches shell commands. Log any guard prompt. |
| ⑤ Verify & wrap | `review`, then `qa` | `review` on the branch; `qa` on `file://<absolute path of this worktree>/index.html` | `review` auto-fixes obvious problems and asks about risky ones; `qa` opens a real browser, plays the game and fixes bugs it can reproduce. The operator has already set up the browser for this machine; if it still can't launch, log `QA blocked` and continue. **Never** call `gstack-ship` or `ship`. |

### If you are pstack

pstack's flow skills are **user-only**: the Skill tool will refuse them, so don't try. Finish Step 0 and Step 1 yourself, then hand each stage to the operator with the hand-off protocol. Hand-offs, in order (one per turn; log each stage's end before handing over the next):

1. `>>> OPERATOR ACTION (1 of 4): /pstack:in-your-own-words Build the game in SPEC.md. <<<`
2. `>>> OPERATOR ACTION (2 of 4): /pstack:poteto-mode Build Starfall Catch per SPEC.md. Model the domain in src/core.js first, sequence verifiable units, prove each SPEC rule with a test. <<<`
3. `>>> OPERATOR ACTION (3 of 4): /pstack:interrogate the whole diff against SPEC.md. <<<`
4. `>>> OPERATOR ACTION (4 of 4): /pstack:unslop README.md <<<`

After unslop, do Step 3 (the report) yourself without waiting. Inside a typed skill, the rules above still apply: answer its questions from `ANSWERS.md` and keep logging. If a pstack skill calls another pstack skill (such as `architect` or `tdd`) that the Skill tool refuses, hand it over the same way as `(extra)`.

`setup-pstack` was deliberately **not** run. Use each skill's built-in default model for every role, and treat any missing `pstack-models` rule as normal, not as a problem. Don't run `pstack:setup-pstack`, and don't write to `~/.claude/rules/`.

| Stage | Call | Input | Expected |
|---|---|---|---|
| ② Shape | `pstack:in-your-own-words` | "Build the game in SPEC.md." | Plays back the goal and the problem; correct it only from `ANSWERS.md` |
| ③+④ Plan & build | `pstack:poteto-mode` | "Build Starfall Catch per SPEC.md. Model the domain in src/core.js first, sequence verifiable units, prove each SPEC rule with a test." | Picks the **feature** playbook and opens a todo list of its steps; routes to `architect` and `tdd`, maybe `arena`; finishes by preparing a commit series. If it moves on to opening a PR: "No PR, keep it local." |
| ⑤ Verify & wrap | `pstack:interrogate`, then `pstack:unslop` | "the whole diff against SPEC.md", then `README.md` | Different models try to break the build, and only findings proven by a run survive; the README is rewritten without AI tells |

pstack may run panels on other models. Log every model or external CLI it uses (`event=skill_invoked, detail=model:<name>`): the operator's cost script only sees Claude Code's own transcripts.

## Step 3: Report (always do this, even if you ran out of time)

1. Run `npm test` one last time and save the output to `bakeoff/npm-test.txt`.
2. Write `bakeoff/REPORT.md` with these sections:
   - **Stack, branch, start time, end time, elapsed minutes** (from `run-log.csv`, not from memory).
   - **Stage table:** stage | skill | start | end | minutes | expected (from above) | what actually happened | matched? (Y / N / partly).
   - **Questions:** how many the stack asked, and how many `ANSWERS.md` covered versus the fallback answer.
   - **Hand-offs:** each operator action, numbered, with what was typed. Forecast versus actual.
   - **Interventions:** each one, with the reason. Count `0` if there were none.
   - **Definition of done** (from `SPEC.md`): one line per item (C1-C7, rules 1-10, README, full playthrough) with PASS / FAIL / UNVERIFIED and the command or file that proves it. Write UNVERIFIED for anything you couldn't check yourself, such as memory use and fps. Don't claim PASS without evidence.
   - **Guide issues:** every place where this stack's flow didn't work as described above (missing skill, different behaviour, needed extra input, Linux-specific problem).
3. Log `claims_done`, commit `bakeoff/` and everything else, and stop. Print the path of `bakeoff/REPORT.md` as your last line.
