# Starfall Catch: product spec (v1)

A tiny arcade game that runs in a browser from a local file. No server, no install, no network.

## The game
Stars and meteors fall from the top of a 480×640 play field. The player moves a small catcher left and right along the bottom.
- Catch a **star**: +10 points.
- Get hit by a **meteor**: lose 1 life. You start with 3.
- Every 100 points the **level** goes up by 1 and things fall faster.
- At 0 lives the game is **over**. Show the score, the best score, and "press Space / tap to play again".
- **P** or **Esc** pauses and resumes. The game also pauses when the browser tab is hidden.
- Controls: ← → or A / D on keyboard; on touch screens, touch and hold the left or right half of the screen.
- The best score survives a page reload (use `localStorage`).

Everything else (look, sound, particles, juice, difficulty curve, title screen) is up to the builder. It should be fun for 2 minutes.

## Hard constraints
| ID | Constraint |
|---|---|
| C1 | Opens by double-clicking `index.html` at the repo root. No build step, no dev server. |
| C2 | Zero runtime dependencies and no network requests (no CDNs, fonts, analytics). |
| C3 | Shipped files (`index.html` + everything under `src/`) total **≤ 100 KB**. No image or audio files; draw with canvas, make sound with Web Audio if you want sound. |
| C4 | Low memory: stays under **60 MB** in the browser's task manager after 5 minutes of play, and the number of live objects is bounded. |
| C5 | Smooth: uses `requestAnimationFrame`, holds 60 fps on a normal laptop. |
| C6 | Game rules live in `src/core.js` with **no DOM access**, so they run under Node for tests. Rendering and input live in other files. |
| C7 | `npm test` runs the project's own tests with `node --test` and passes. No test frameworks to install. |

## Core API contract (`src/core.js`)
`src/core.js` must work both as a CommonJS module (`require('./src/core.js')`) and as a plain `<script>` in the browser (attach to `window.StarfallCore`). It exports:

```js
createGame(options) -> state
//   options: { seed: number (required), width = 480, height = 640, autoSpawn = true }
step(state, input, dtMs) -> state
//   input: { left: boolean, right: boolean, pause: boolean }  // pause = "pause key pressed this frame"
//   dtMs: milliseconds since the last step. May mutate state in place; must return the state.
```

The state is a plain object with at least these fields:

```js
{
  width, height,
  score: 0, lives: 3, level: 1,
  status: 'playing' | 'paused' | 'over',
  player: { x, y, w, h },        // x,y = top-left corner; player sits at the bottom of the field
  items: [ { kind: 'star' | 'meteor', x, y, r, vy } ]  // x,y = centre; vy in px per second, > 0 = falling
}
```

Rules the contract pins down (tests will check these):
1. **Deterministic:** the same seed and the same inputs give the same state. Use a seeded PRNG, never `Math.random()` inside `core.js`.
2. **Movement:** holding left or right moves the player at a constant speed of at least 200 px/s; the player never leaves the field.
3. **Falling:** each step moves every item down by `vy * dt / 1000`.
4. **Collision:** an item touches the player when its circle overlaps the player's rectangle. A touched star adds 10 to `score` and is removed. A touched meteor removes 1 life and is removed.
5. **Level:** `level = 1 + Math.floor(score / 100)`. Items spawned at a higher level fall faster than at level 1.
6. **Cleanup:** an item that falls below the bottom of the field is removed. After any amount of play, `items.length` stays below 60.
7. **Game over:** when `lives` reaches 0, `status` becomes `'over'` and further steps change nothing.
8. **Pause:** a step with `input.pause === true` toggles between `'playing'` and `'paused'`. While paused, nothing moves.
9. **Big time jumps:** a single step with a huge `dtMs` (say 5000, after the laptop sleeps) must not teleport items past the player or crash. Clamp or sub-step.
10. `autoSpawn: false` means the game never adds items by itself (tests place items by pushing onto `state.items`).

## Definition of done
- All constraints C1-C7 hold.
- The rules above hold and are covered by your own tests.
- A human can play a full game from start to game over to restart with no console errors.
- `README.md` says how to play and how to run the tests.
