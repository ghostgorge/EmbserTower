// 谜题检查：假设打怪不掉血、钥匙无限，每层的每样东西是否都拿得到，需要几步机关操作。
import * as G from '../src/engine.js';
import { explore } from './lib.mjs';
import { MONSTERS, ART_IDS, ARTS } from '../src/data.js';
const { ENT, NN } = G;
for (const m of Object.values(MONSTERS)) { m.atk = 0; m.mag = 0; m.def = 0; m.auraDmg = 0; m.solid = 0; m.drain = 0; m.reflect = 0; }
import { fork } from 'node:child_process';
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : Array.from({ length: 39 }, (_, i) => i + 2);
if (only.length > 1) { // 四个进程并行，每层一个任务
  const out = {}, q = only.slice(); let bad = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const f = q.shift(); await new Promise(r => { const c = fork(process.argv[1], [String(f)], { silent: true }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', r2 => { out[f] = o.trim(); if (r2) bad++; r(); }); }); } }));
  for (const f of only) console.log(out[f]);
  process.exit(bad ? 1 : 0); process.exit(bad ? 1 : 0);
}
let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
export function sweep(f, arts, wild = 0, tries = 60) {
  const S = G.newGame(1); Object.assign(S, { f, p: G.INFO[f].start >= 0 ? G.INFO[f].start : G.INFO[f].down, arts, hp: 1e9, atk: 1e6, def: 1e6, ky: 99, kb: 99, kr: 99 }); S.inert = S.p;
  let cur = S, up = null, log = [];
  for (let i = 0; i < tries * 3; i++) {
    const good = t => t.kind !== 'exit' && !(t.kind === 'leave' && (up || t.id !== f + 1)) && !(t.kind === 'npc' && cur.talked.includes(t.id));
    const ts = explore(cur, { lo: f, hi: f, mirror: f === 18 || f === 20, maxCfg: wild ? 400 : 1200, first: wild ? null : good }); log.cfgs = Math.max(log.cfgs || 0, ts.cfgs);
    for (const t of ts) if (t.kind === 'leave' && t.id === f + 1 && !up) up = { n: log.length, pz: t.cfg };
    const cand = ts.filter(t => t.kind !== 'leave' && good(t)).sort((a, b) => a.cfg - b.cfg || a.n - b.n); const c = cand[wild ? Math.floor(rnd() ** 2 * cand.length) : 0];
    if (!c && cur.frozen.length && !log.reset) { const d = ts.find(t => t.kind === 'leave' && t.id === f - 1); if (d) { cur = d.S; G.climb(cur); log.reset = 1; continue; } }
    if (c) log.reset = 0;
    if (!c) { if (ts.some(t => t.kind === 'leave' && t.id === f + 1) && log.at(-1) !== 1 && !log.again) { log.again = 1; continue; } break; } cur = c.S; if (c.kind === 'npc') G.talk(cur, c.id); log.push(c);
  }
  const left = []; for (let p = 0; p < NN; p++) { const e = ENT[cur.E[f][p]]; if (e && !['stair', 'npc', 'boulder', 'gate'].includes(e.t)) left.push(`${p / 11 | 0},${p % 11}:${e.id || e.k || e.c || e.t}`); }
  return { S: cur, left, up, log };
}
let bad = 0;
for (const f of only) {
  let arts = 0;
  const got = { 4: 1, 8: 2, 13: 4, 18: 8, 23: 16, 28: 32, 33: 64 }; for (const k in got) if (f > +k) arts |= got[k]; if (f > 5) arts |= 128;
  let r = sweep(f, arts), full = null, t0 = Date.now(), n = 0, ok = 0;
  const better = (a, b) => ({ ...(a.left.length <= b.left.length ? a : b), up: a.up || b.up });
  while ((!r.up || r.left.length) && n < 40 && Date.now() - t0 < 12000) { const x = sweep(f, arts, 1); n++; if (x.up) ok++; r = better(r, x); }
  if (r.left.length) { full = sweep(f, 255); n = 0; t0 = Date.now(); while (full.left.length && n++ < 40 && Date.now() - t0 < 12000) full = better(full, sweep(f, 255, 1)); }
  const flag = (!r.up && f < 40) ? ' <<< 上不去' : ''; if (flag || full?.left.length) bad++;
  console.log(`F${f} ${G.INFO[f].name} 上楼:${r.up ? '√' : '—'} 状态数:${r.log.cfgs}${r.left.length ? ' 当时拿不到:[' + r.left.join(' ') + ']' : ''}${full?.left.length ? ' 全神器仍拿不到:[' + full.left.join(' ') + ']' : ''}${flag}`);
}
process.exit(bad ? 1 : 0);
