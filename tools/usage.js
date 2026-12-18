#!/usr/bin/env node
// Token cost + wall-clock per bake-off build, read from Claude Code transcripts.
//   node tools/usage.js            # all three combos
//   node tools/usage.js cc-gstack  # one combo
//   node tools/usage.js --dir ~/.claude-pstack/projects/<dir>   # any transcript folder
// Reads $HOME/.claude-<stack>/projects/<worktree path>/**/*.jsonl (main session + subagents).
// Prices: USD per million tokens, from https://platform.claude.com/docs/en/about-claude/pricing (checked 2026-12-16).
// Only Claude Code's own API calls are counted; models that pstack runs through other CLIs are not.
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const HERE = path.resolve(__dirname, '..'); // workspace root (tools/ lives inside it)
const COMBOS = {
  'cc-superpowers': '.claude-superpowers',
  'cc-gstack': '.claude-gstack',
  'cc-pstack': '.claude-pstack',
};
// [input, cacheWrite5m, cacheWrite1h, cacheRead, output]
const PRICES = [
  [/fable-5-2|mythos-5-2/, [8, 10, 16, 0.2, 40]],
  [/fable-5-1|mythos-5-1/, [10, 12.5, 20, 0.25, 50]],
  [/fable-5|mythos-5/, [10, 12.5, 20, 1, 50]],
  [/opus-5-5/, [4, 5, 8, 0.2, 20]],
  [/opus-5|opus-4-[5-8]/, [5, 6.25, 10, 0.5, 25]],
  [/opus-4/, [15, 18.75, 30, 1.5, 75]],
  [/sonnet-5-5/, [2, 2.5, 4, 0.1, 10]],
  [/sonnet-5/, [2, 2.5, 4, 0.2, 10]],
  [/sonnet-4/, [3, 3.75, 6, 0.3, 15]],
  [/haiku-5-5/, [0.1, 0.125, 0.2, 0.01, 0.5]], // assumes prompts <= 100k tokens
  [/haiku-4/, [1, 1.25, 2, 0.1, 5]],
];
const priceFor = (m) => (PRICES.find(([re]) => re.test(m)) || [])[1];

function jsonlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? jsonlFiles(p) : e.name.endsWith('.jsonl') ? [p] : [];
  });
}

function combo(name, dir) {
  const wt = path.join(HERE, `sf-${name}`);
  const proj = dir || path.join(os.homedir(), COMBOS[name], 'projects', wt.replace(/[^A-Za-z0-9]/g, '-'));
  const files = jsonlFiles(proj);
  const seen = new Set();
  const models = {};
  let first = null, last = null, msgs = 0;
  for (const f of files) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line) continue;
      let r; try { r = JSON.parse(line); } catch { continue; }
      if (r.timestamp) {
        const t = Date.parse(r.timestamp);
        if (first === null || t < first) first = t;
        if (last === null || t > last) last = t;
      }
      const m = r.message;
      if (!m || m.role !== 'assistant' || !m.usage || !m.model || m.model === '<synthetic>') continue;
      const key = m.id || r.requestId || r.uuid;
      if (seen.has(key)) continue; // one API response is split over several lines
      seen.add(key);
      msgs++;
      const u = m.usage;
      const cc = u.cache_creation || {};
      const w1h = cc.ephemeral_1h_input_tokens || 0;
      const w5m = cc.ephemeral_5m_input_tokens ?? Math.max(0, (u.cache_creation_input_tokens || 0) - w1h);
      const a = (models[m.model] ||= { in: 0, w5m: 0, w1h: 0, read: 0, out: 0 });
      a.in += u.input_tokens || 0; a.w5m += w5m; a.w1h += w1h;
      a.read += u.cache_read_input_tokens || 0; a.out += u.output_tokens || 0;
    }
  }
  let cost = 0, unpriced = [];
  for (const [model, a] of Object.entries(models)) {
    const p = priceFor(model);
    if (!p) { unpriced.push(model); continue; }
    cost += (a.in * p[0] + a.w5m * p[1] + a.w1h * p[2] + a.read * p[3] + a.out * p[4]) / 1e6;
  }
  return { name, proj, files: files.length, msgs, models, cost, unpriced, first, last };
}

// Stage times from the build's own log, if it wrote one.
function stages(name) {
  const f = path.join(HERE, `sf-${name}`, 'bakeoff', 'run-log.csv');
  if (!fs.existsSync(f)) return null;
  const rows = fs.readFileSync(f, 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
  const out = {};
  let first = null, last = null, typed = 0;
  for (const [time, stage, event, detail = ''] of rows) {
    const t = Date.parse(time);
    if (!Number.isNaN(t)) { if (first === null || t < first) first = t; if (last === null || t > last) last = t; }
    if (event === 'stage_start') (out[stage] ||= {}).start = t;
    if (event === 'stage_end') (out[stage] ||= {}).end = t;
    if (event === 'skill_invoked' && /typed by operator/.test(detail)) typed++;
  }
  const count = (e) => rows.filter((r) => r[2] === e).length;
  return { stages: out, first, last, typed, questions: count('question'), interventions: count('intervention') };
}

const fmtMin = (ms) => (ms / 60000).toFixed(1) + ' min';
const fmtK = (n) => (n / 1000).toFixed(1) + 'k';
const di = process.argv.indexOf('--dir');
if (di > 0) {
  const c = combo('custom', path.resolve(process.argv[di + 1]));
  process.argv.splice(di, 2);
  COMBOS.custom = '';
  process.argv.push('custom');
  combo.override = c;
}
const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(COMBOS);
const summary = [];
for (const n of names) {
  if (!(n in COMBOS)) { console.error(`unknown combo ${n}`); continue; }
  const c = n === 'custom' ? combo.override : combo(n);
  console.log(`\n=== ${n}`);
  if (!c.files) { console.log(`  no transcripts in ${c.proj}`); continue; }
  console.log(`  transcripts: ${c.files} files, ${c.msgs} API responses`);
  const st = n === 'custom' ? null : stages(n);
  c.run = st && st.first !== null ? st.last - st.first : null;
  console.log(`  run time (bakeoff/run-log.csv, first to last event): ${c.run === null ? 'no run-log' : fmtMin(c.run)}`);
  console.log(`  session span (first to last transcript entry, includes idle time): ${fmtMin(c.last - c.first)}`);
  if (st) {
    console.log(`  questions ${st.questions}, interventions ${st.interventions}, commands typed by operator ${st.typed}`);
    Object.assign(c, { q: st.questions, iv: st.interventions });
  }
  for (const [m, a] of Object.entries(c.models)) {
    console.log(`  ${m.padEnd(22)} in ${fmtK(a.in)}  cache-write ${fmtK(a.w5m + a.w1h)}  cache-read ${fmtK(a.read)}  out ${fmtK(a.out)}`);
  }
  console.log(`  est. API cost: $${c.cost.toFixed(2)}${c.unpriced.length ? `  (unpriced: ${c.unpriced.join(', ')})` : ''}`);
  if (st) for (const [s, v] of Object.entries(st.stages)) {
    console.log(`  stage ${s.padEnd(18)} ${v.start && v.end ? fmtMin(v.end - v.start) : '(incomplete)'}`);
  }
  summary.push(c);
}
if (summary.length > 1) {
  console.log('\ncombo            run min   est. $   output tokens   questions   interventions');
  for (const c of summary) {
    const out = Object.values(c.models).reduce((s, a) => s + a.out, 0);
    const run = c.run === null ? '-' : (c.run / 60000).toFixed(1);
    console.log(`${c.name.padEnd(16)} ${run.padStart(7)}   ${c.cost.toFixed(2).padStart(6)}   ${fmtK(out).padStart(13)}   ${String(c.q ?? '-').padStart(9)}   ${String(c.iv ?? '-').padStart(13)}`);
  }
}
console.log('\nNote: on a Claude subscription this is the API-equivalent cost, not what you are billed. Compare with /cost or /usage in each session.');
