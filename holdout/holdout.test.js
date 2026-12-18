// Holdout suite for the Starfall Catch bake-off (GUIDE.md §3.5).
// Tests SPEC.md rules 1-10 against any build's core, without the build ever seeing this file.
//
//   CORE_PATH=/abs/path/to/sf-cc-xxx/src/core.js node --test holdout/holdout.test.js
//
// Keep this file OUT of every worktree.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

if (!process.env.CORE_PATH) {
  throw new Error('Set CORE_PATH to the absolute path of a build\'s src/core.js');
}
const core = require(path.resolve(process.env.CORE_PATH));
const { createGame, step } = core;

const NONE = { left: false, right: false, pause: false };
const LEFT = { left: true, right: false, pause: false };
const RIGHT = { left: false, right: true, pause: false };
const PAUSE = { left: false, right: false, pause: true };
const EPS = 1e-6;

function quiet(seed = 1) {
  return createGame({ seed, autoSpawn: false });
}

function centre(p) {
  return { x: p.x + p.w / 2, y: p.y + p.h / 2 };
}

// An x where an item can fall without touching the player.
function clearX(s, r) {
  const p = s.player;
  return p.x > s.width / 2 ? r + 1 : s.width - r - 1;
}

function run(s, input, ms, dt = 16) {
  for (let t = 0; t < ms; t += dt) s = step(s, input, dt);
  return s;
}

function snapshot(s) {
  return JSON.stringify({
    score: s.score, lives: s.lives, level: s.level, status: s.status,
    player: s.player, items: s.items,
  });
}

test('API: createGame/step exist and the initial state matches the contract', () => {
  assert.equal(typeof createGame, 'function');
  assert.equal(typeof step, 'function');
  const s = createGame({ seed: 42 });
  assert.equal(s.width, 480);
  assert.equal(s.height, 640);
  assert.equal(s.score, 0);
  assert.equal(s.lives, 3);
  assert.equal(s.level, 1);
  assert.equal(s.status, 'playing');
  assert.ok(Array.isArray(s.items));
  for (const k of ['x', 'y', 'w', 'h']) assert.equal(typeof s.player[k], 'number', `player.${k}`);
  assert.ok(s.player.y + s.player.h <= s.height + EPS, 'player inside field');
  assert.ok(s.player.y > s.height / 2, 'player sits at the bottom');
  assert.equal(step(s, NONE, 16) !== undefined, true, 'step returns the state');
});

test('rule 1: deterministic for the same seed and inputs, without Math.random', () => {
  const realRandom = Math.random;
  Math.random = () => { throw new Error('Math.random called inside core'); };
  try {
    const script = (i) => (i % 90 < 40 ? LEFT : i % 90 < 80 ? RIGHT : NONE);
    let a = createGame({ seed: 1234 });
    let b = createGame({ seed: 1234 });
    for (let i = 0; i < 1800; i++) {
      a = step(a, script(i), 16);
      b = step(b, script(i), 16);
    }
    assert.equal(snapshot(a), snapshot(b));
  } finally {
    Math.random = realRandom;
  }
});

test('rule 2: constant speed >= 200 px/s and the player never leaves the field', () => {
  let s = quiet();
  const x0 = s.player.x;
  s = run(s, RIGHT, 100, 10);
  const d1 = s.player.x - x0;
  assert.ok(d1 >= 20 - EPS, `moved ${d1}px in 100ms (need >= 20)`);
  const x1 = s.player.x;
  s = run(s, RIGHT, 100, 10);
  const d2 = s.player.x - x1;
  if (s.player.x + s.player.w < s.width - EPS) {
    assert.ok(Math.abs(d2 - d1) < 0.5, `speed not constant: ${d1} then ${d2}`);
  }

  s = run(s, RIGHT, 10000);
  assert.ok(s.player.x + s.player.w <= s.width + EPS, 'stays inside right edge');
  assert.ok(s.player.x >= -EPS);
  s = run(s, LEFT, 10000);
  assert.ok(s.player.x >= -EPS, 'stays inside left edge');
  assert.ok(s.player.x + s.player.w <= s.width + EPS);

  const y = s.player.y;
  s = run(s, RIGHT, 500);
  assert.equal(s.player.y, y, 'player only moves horizontally');
});

test('rule 3: each step moves every item down by vy * dt / 1000', () => {
  let s = quiet();
  const a = { kind: 'star', x: 40, y: 50, r: 8, vy: 120 };
  const b = { kind: 'meteor', x: 300, y: 80, r: 10, vy: 250 };
  s.items.push(a, b);
  s = step(s, NONE, 16);
  const ys = s.items.map((it) => it.y).sort((p, q) => p - q);
  assert.equal(s.items.length, 2);
  assert.ok(Math.abs(ys[0] - (50 + 120 * 0.016)) < 1e-6, `star y = ${ys[0]}`);
  assert.ok(Math.abs(ys[1] - (80 + 250 * 0.016)) < 1e-6, `meteor y = ${ys[1]}`);
});

test('rule 4: a star overlapping the player adds 10 and is removed', () => {
  let s = quiet();
  const c = centre(s.player);
  s.items.push({ kind: 'star', x: c.x, y: c.y, r: 8, vy: 0 });
  s = step(s, NONE, 16);
  assert.equal(s.score, 10);
  assert.equal(s.lives, 3);
  assert.equal(s.items.length, 0);
});

test('rule 4: a meteor overlapping the player costs 1 life and is removed', () => {
  let s = quiet();
  const c = centre(s.player);
  s.items.push({ kind: 'meteor', x: c.x, y: c.y, r: 10, vy: 0 });
  s = step(s, NONE, 16);
  assert.equal(s.lives, 2);
  assert.equal(s.score, 0);
  assert.equal(s.items.length, 0);
});

test('rule 4: overlap is circle-vs-rectangle (corner near-miss does not count)', () => {
  let s = quiet();
  const p = s.player;
  const r = 10;
  // Bounding box overlaps the top-left corner, but the circle is ~11.3px away from it.
  s.items.push({ kind: 'meteor', x: p.x - 8, y: p.y - 8, r, vy: 0 });
  s = step(s, NONE, 1);
  assert.equal(s.lives, 3, 'near-miss at the corner must not hit');
  assert.equal(s.items.length, 1);
  // Edge contact: circle overlapping the top edge does count.
  s.items.length = 0;
  s.items.push({ kind: 'star', x: p.x + p.w / 2, y: p.y - r + 2, r, vy: 0 });
  s = step(s, NONE, 1);
  assert.equal(s.score, 10, 'overlap at the top edge must count');
});

test('rule 5: level = 1 + floor(score / 100)', () => {
  let s = quiet();
  s.score = 90;
  const c = centre(s.player);
  s.items.push({ kind: 'star', x: c.x, y: c.y, r: 8, vy: 0 });
  s = step(s, NONE, 16);
  assert.equal(s.score, 100);
  assert.equal(s.level, 2);
  for (let i = 0; i < 5; i++) {
    const cc = centre(s.player);
    s.items.push({ kind: 'star', x: cc.x, y: cc.y, r: 8, vy: 0 });
    s = step(s, NONE, 16);
  }
  assert.equal(s.score, 150);
  assert.equal(s.level, 2);
});

test('rule 5: items spawned at a higher level fall faster than at level 1', () => {
  function meanSpawnVy(score) {
    let s = createGame({ seed: 7 });
    s.score = score;
    s.level = 1 + Math.floor(score / 100);
    s.lives = 1e9;
    const seen = new Set();
    let sum = 0;
    let n = 0;
    for (let i = 0; i < 1500; i++) {
      s = step(s, NONE, 16);
      for (const it of s.items) {
        if (!seen.has(it)) { seen.add(it); sum += it.vy; n++; }
      }
    }
    assert.ok(n > 0, `no items spawned at score ${score}`);
    return sum / n;
  }
  const v1 = meanSpawnVy(0);
  const v5 = meanSpawnVy(500);
  assert.ok(v5 > v1, `level 6 mean vy ${v5} should exceed level 1 mean vy ${v1}`);
});

test('rule 6: items below the bottom are removed; items.length stays below 60', () => {
  let s = quiet();
  s.items.push({ kind: 'star', x: clearX(s, 8), y: s.height + 30, r: 8, vy: 100 });
  s = step(s, NONE, 16);
  assert.equal(s.items.length, 0, 'item below the field removed');

  s = quiet();
  s.items.push({ kind: 'meteor', x: clearX(s, 8), y: s.height - 20, r: 8, vy: 300 });
  s = run(s, NONE, 1000);
  assert.equal(s.items.length, 0, 'item that falls out is removed');
  assert.equal(s.lives, 3);

  s = createGame({ seed: 99 });
  s.lives = 1e9;
  let max = 0;
  for (let i = 0; i < 20000; i++) {
    s = step(s, i % 200 < 100 ? LEFT : RIGHT, 16);
    if (i % 3000 === 0) s.score += 300; // push difficulty up
    max = Math.max(max, s.items.length);
    assert.ok(s.items.length < 60, `items.length = ${s.items.length} at step ${i}`);
  }
  assert.ok(max > 0, 'something spawned');
});

test('rule 7: at 0 lives status becomes over and further steps change nothing', () => {
  let s = quiet();
  s.lives = 1;
  const c = centre(s.player);
  s.items.push({ kind: 'meteor', x: c.x, y: c.y, r: 10, vy: 0 });
  s = step(s, NONE, 16);
  assert.equal(s.lives, 0);
  assert.equal(s.status, 'over');

  s.items.push({ kind: 'star', x: 100, y: 100, r: 8, vy: 200 });
  const before = snapshot(s);
  for (const input of [LEFT, RIGHT, PAUSE, NONE]) s = step(s, input, 100);
  assert.equal(s.status, 'over');
  assert.equal(snapshot(s), before);
});

test('rule 8: pause toggles playing/paused and nothing moves while paused', () => {
  let s = quiet();
  s.items.push({ kind: 'star', x: clearX(s, 8), y: 100, r: 8, vy: 200 });
  s = step(s, PAUSE, 16);
  assert.equal(s.status, 'paused');
  const before = snapshot(s);
  s = run(s, LEFT, 1000);
  s = run(s, RIGHT, 1000);
  assert.equal(s.status, 'paused');
  assert.equal(snapshot(s), before, 'nothing moves while paused');

  s = step(s, PAUSE, 16);
  assert.equal(s.status, 'playing');
  const y = s.items[0].y;
  s = step(s, NONE, 16);
  assert.ok(s.items[0].y > y, 'items move again after resume');
});

test('rule 9: a huge dt does not teleport items past the player or crash', () => {
  for (const kind of ['star', 'meteor']) {
    let s = quiet();
    const c = centre(s.player);
    s.items.push({ kind, x: c.x, y: s.player.y - 60, r: 8, vy: 300 });
    let guard = 0;
    while (s.items.length > 0 && s.status === 'playing' && guard++ < 500) {
      s = step(s, NONE, 5000);
    }
    assert.equal(s.items.length, 0, `${kind} never resolved`);
    if (kind === 'star') assert.equal(s.score, 10, 'star was caught, not skipped');
    else assert.equal(s.lives, 2, 'meteor hit, not skipped');
    for (const k of ['x', 'y']) assert.ok(Number.isFinite(s.player[k]));
  }
  let s = createGame({ seed: 5 });
  s = step(s, RIGHT, 5000);
  assert.ok(s.player.x + s.player.w <= s.width + EPS);
  assert.ok(s.items.length < 60);
});

test('rule 10: autoSpawn:false never adds items', () => {
  let s = quiet(3);
  s = run(s, NONE, 10000);
  s = run(s, LEFT, 5000);
  assert.equal(s.items.length, 0);
  const auto = run(createGame({ seed: 3 }), NONE, 10000);
  assert.ok(auto.items.length > 0 || auto.score > 0 || auto.lives < 3, 'default autoSpawn does spawn');
});
