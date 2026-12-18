# Game bake-off: one game, three Claude Code stacks

This is a demo comparison of three harness stacks for Claude Code: **Superpowers**, **gstack** and **pstack**. Each stack builds the same small browser game, *Starfall Catch*, from the same spec. Then you compare what came out: does it work, what did it cost, how long did it take, and how much did you have to step in.

You don't do the setup by hand. Claude Code reads the instructions in this folder and sets everything up for you. Your job is to start the sessions, watch, and judge.

> Tested on Ubuntu 24.04. Other Linux systems with `apt` should work. macOS and Windows are not covered.

## The game

Stars and meteors fall from the sky. You move a catcher along the bottom. A star is +10 points, a meteor costs one of your 3 lives, and every 100 points things fall faster. It has pause and a saved best score.

It's one `index.html` plus a few small JS files: no dependencies, no build step, and you open it by double-clicking. The game rules live in one file with a fixed API, so a hidden test suite (`holdout/`) can grade all three builds the same way.

## What you need

- Claude Code, installed and signed in
- A terminal open in this folder
- About an hour and a half: roughly 10 minutes of setup, then up to 60 minutes while the three builds run side by side

## How it works

### 1. Write down your predictions (optional, but fun)

Open `PREDICTIONS.md` and guess which stack will win, and why. You'll compare at the end.

### 2. Have Claude set things up

Start Claude Code in this folder:

```bash
claude
```

Then tell it:

```text
Read SETUP.md and do step 1
```

Claude checks for git, Node and bun, and installs only what's missing. If something needs `sudo`, it gives you the exact line to run yourself.

When it's done, tell it:

```text
do step 2
```

Claude creates the game repo, one working folder per stack, and a separate Claude Code profile per stack, so no stack can see another. It also adds three shortcuts to your shell: `cc-sp`, `cc-g` and `cc-p`. It may ask you a question or two, such as a name and email for git commits. It finishes with a check that must say **Ready**, then prints the commands for the next step.

### 3. Start the three builds

Open **three new terminals**, so the shortcuts load, and run one line in each:

| Stack | Command |
|---|---|
| Superpowers | `cd sf-cc-superpowers && cc-sp` |
| gstack | `cd sf-cc-gstack && cc-g` |
| pstack | `cd sf-cc-pstack && cc-p` |

In each one, sign in if asked, press **Shift+Tab** until auto mode is on, and paste:

```text
Read BAKEOFF.md and run it end to end.
```

Then sit back and watch:

- **Superpowers** and **gstack** run on their own.
- **pstack** stops four times and shows a line like `>>> OPERATOR ACTION (1 of 4): /pstack:... <<<`. Type exactly what it shows, including the leading `/`.

Each session finishes by printing the path to its `bakeoff/REPORT.md`.

### 4. See the results

Go back to the first Claude session, the one that did the setup, and tell it:

```text
All 3 builds are done. Score them.
```

Or run the scripts yourself:

```bash
tools/score.sh        # tests, hidden rule tests, size, no network, clean game logic
node tools/usage.js   # time, estimated cost, tokens, questions asked
```

Then try the games yourself: double-click `sf-cc-*/index.html` in each folder and play for a few minutes. Each build's `bakeoff/REPORT.md` explains what its stack did at each stage, and where things didn't go as expected.

### 5. Pick a winner

`GUIDE.md` §6 has a 100-point scorecard: works to spec, fun, code quality, process and efficiency. It also has a template for writing up the verdict. For a fair code-quality score, ask Claude to make anonymous A/B/C copies of the builds and judge them blind.

## What each stack is known for

| Stack | Style | Needs from you |
|---|---|---|
| **Superpowers** | Process: design first, a plan, then test-first builds by subagents with a review after each task | Nothing |
| **gstack** | Product thinking: office-hours design review, CEO/design/eng plan reviews, then code review and browser QA | Nothing |
| **pstack** | Rigour: proof for every claim, and other AI models trying to break the code | 4 typed commands |

## Results from one run (2026-12-17)

Not running it yourself? Here's what a full run looked like, all on the same model.

| | Superpowers | gstack | pstack |
|---|---|---|---|
| Hidden rule tests passed | 14/14 | 14/14 | 14/14 |
| Tests it wrote itself | 31 | 14 | 52 |
| Game size (limit 100 KB) | 15 KB | 31 KB | 23 KB |
| Run time | **20 min** | 25 min | 56 min |
| Est. API cost | **$7.63** | $15.48 | $13.28 |
| Questions answered from the answer sheet | 10 | 10 | 0 |
| Commands you had to type | 0 | 0 | 4 |
| Times a human had to rescue it | 0 | 0 | 0 |

**The short version:** all three built a working game that passed every hidden test, so the difference was in *how* they got there.

- **Superpowers was the fastest and cheapest.** It asked its questions, wrote a design and a 5-task plan, then had fresh subagents build each task test-first, with a reviewer checking each one. Its checks caught a test in its own plan that could never pass, and a field named differently from the spec. A final review fixed 8 more issues.
- **gstack spent most of its time planning.** `/autoplan` ran four reviews (CEO, design, developer experience, engineering) before any code was written. The build itself took under 4 minutes. Then `/qa` played the game in a real browser and gave it a health score of 99 out of 100. It cost the most, and wrote the fewest tests.
- **pstack was the most thorough, and the slowest.** It wrote 52 tests, deliberately broke the code 18 times to prove the tests catch each break, then had three AI models try to break the game. They found 7 real issues, all fixed before it finished. About 10 of its 56 minutes were spent waiting for the operator to type its commands.

**What to expect if you run it:** a working game from each stack in 20 to 60 minutes. Superpowers and gstack run without needing you. pstack needs you nearby for its four commands. Your times and costs will vary, and one run is a small sample, so if two stacks come out close, run them again.

## Running it again

Exit all three build sessions, then:

```bash
tools/reset.sh       # archives the old builds and session history (deletes nothing)
tools/preflight.sh   # must say Ready
```

Then go back to step 3.

## Good to know

- **Your normal Claude Code is left alone.** Each stack lives in its own profile folder (`~/.claude-superpowers`, `~/.claude-gstack`, `~/.claude-pstack`). The only change to your normal `~/.claude` is a setting that hides gstack there.
- **Don't run `gstack-upgrade` or gstack's `./setup` yourself.** Both undo the layout the setup creates. To update gstack, ask Claude to redo item 2.6 of `SETUP.md`.
- **gstack remembers you across runs** (in `~/.gstack`), so on a rerun it may greet you as a returning user.
- **Cost figures are API-price estimates.** On a Claude subscription, that's not what you're billed.
- **To undo everything**, see "Undo the whole setup later" in `GUIDE.md` §9.

## What's in the folder

| Path | What it is |
|---|---|
| `README.md` | This file |
| `GUIDE.md` | The full guide: fairness rules, scoring, demo script, known issues |
| `SETUP.md` | Instructions Claude follows for setup (you don't need to read it) |
| `starter/` | The game spec, answer sheet and run instructions every build starts from |
| `holdout/` | Hidden tests no build gets to see |
| `tools/` | Scripts to check, score, measure and reset |
| `PREDICTIONS.md` | Your guesses, written before the run |
