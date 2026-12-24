// 束搜索求解整座塔。用法：node tools/solve.mjs [束宽] [起始章] [结束章] [--save]
import { fileURLToPath } from 'node:url';
import * as G from '../src/engine.js';
import { explore, worldKey } from './lib.mjs';
import { MONSTERS, altarCost, altarGain, CHAPTERS } from '../src/data.js';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
const { ENT, NN } = G, root = fileURLToPath(new URL('..', import.meta.url));
const K = +process.argv[2] || 16, C0 = +process.argv[3] || 1, C1 = +process.argv[4] || 8;
const TUNE = JSON.parse(readFileSync(root + 'tools/tune.json', 'utf8'));

const contents = new WeakMap();
function census(E) { // 每层剩余的怪和门
  let c = contents.get(E); if (c) return c; c = { mon: [], doors: 0, items: 0 };
  for (let p = 0; p < NN; p++) { const e = ENT[E[p]]; if (!e) continue; if (e.t === 'mon') c.mon.push([e.id, p]); else if (e.t === 'door') c.doors += e.c === 'y' ? 1 : 2.4; else if (e.t === 'item' || e.t === 'art') c.items++; }
  contents.set(E, c); return c;
}
function score(S, lo, hi) {
  const u = TUNE.unit[hi - 1]; let v = S.hp;
  const memo = new Map(), dmg = (id, f) => { let d = memo.get(id); if (d === undefined) { const b = G.battle(S, id, -1, f); d = b.ok ? Math.min(b.dmg, u * 12) : u * 8 + Math.max(0, b.need - S.atk) * u * .5; memo.set(id, d); } return d; };
  for (let f = lo; f <= Math.min(40, hi + 3); f++) { const c = census(S.E[f]), w = f <= hi ? 1.04 : .55; for (const [id] of c.mon) v -= dmg(id, f) * w; if (f <= hi) v -= c.doors * u * 1.4; }
  v += (S.ky * 1.1 + S.kb * 2.6) * u;
  const g = altarGain(hi), n = altarCost(S.altar); v += Math.min(S.gold / n, 6) * g.hp * .9;
  v += S.mdef * u * .02; return v;
}
const FROSTY = new Set([13, 14, 15, 26, 27, 29, 30, 36]);
function cfgCap(S) {
  if (S.f === 14 && S.E[14].includes(G.BOULDER) && S.E[14] !== null) return 500;
  const f = S.f, c = census(S.E[f]), gate = S.E[f].some(i => i && ENT[i].t === 'gate'), k = G.INFO[f].gate;
  if (!c.mon.length && !c.items && !c.doors && !gate) return 1;
  if (k === 'boss') return FROSTY.has(f) ? 60 : 24;
  if (gate && k === 'plate') return 700;
  if (FROSTY.has(f)) return 60;
  return gate && k === 'beam' ? 40 : f > 30 ? 8 : 6;
}
export function solveChapter(seeds, ch, width, log = () => {}) {
  const { from, to } = CHAPTERS[ch - 1], lo = Math.max(2, from), hi = to, done = [];
  let furthest = null; let beam = seeds.map(S => ({ S, prev: S.trace || null, moves: [] })), depth = 0; const seen = new Map(), entry = {};
  const settle = n => { // 白送的东西和单向好处直接拿
    for (;;) {
      const ts = explore(n.S, { lo, hi, local: true, mirror: false, maxCfg: 1 });
      const t = ts.filter(t => t.cfg === 0 && t.walk === 0 && (t.kind === 'item' || t.kind === 'art' || t.kind === 'relic' || t.kind === 'mono' || (t.kind === 'npc' && t.id !== 'altar' && !n.S.talked.includes(t.id)) || (t.kind === 'fight' && t.S.hp >= n.S.hp && !MONSTERS[t.id].curse))).sort((a, b) => a.n - b.n)[0];
      if (!t) return n; const S = t.S; if (t.kind === 'npc') G.talk(S, t.id);
      n = { S, prev: n, moves: t.path(), talk: t.kind === 'npc' ? t.id : null };
    }
  };
  while (beam.length && depth++ < 400) {
    const next = [];
    for (let n of beam) {
      n = settle(n);
      const base = n.S, ts = explore(base, { lo, hi, local: true, mirror: true, maxCfg: cfgCap(base) });
      const cheap = new Map();
      for (const t of ts) {
        if (t.kind === 'exit' || t.kind === 'ambush') continue;
        if (t.kind === 'leave') { if (t.id === hi + 1) done.push({ S: t.S, prev: n, moves: t.path() }); continue; }
        if (t.kind === 'goto') { const c = census(base.E[t.id]); if (!c.mon.length && !c.doors && !c.items) continue; }
        if (t.kind === 'npc') { if (t.id !== 'altar') { if (!base.talked.includes(t.id)) { const S = t.S; G.talk(S, t.id); next.push({ S, prev: n, moves: t.path(), talk: t.id }); } continue; }
          if (base.gold < altarCost(base.altar)) continue;
          for (const k of ['atk', 'def', 'hp']) { const S = G.clone(t.S); G.altarBuy(S, k); next.push({ S, prev: n, moves: t.path(), buy: k }); } continue; }
        const k = t.kind + t.f + ':' + t.at, o = cheap.get(k); if (!o || o.S.hp < t.S.hp || (o.S.hp === t.S.hp && o.cfg > t.cfg)) cheap.set(k, t);
        if (t.cfg && t.kind !== 'goto') { const o2 = cheap.get(k + 'z'); if (!o2) cheap.set(k + 'z', t); }
      }
      for (const t of cheap.values()) next.push({ S: t.S, prev: n, moves: t.path(), what: t.kind + (t.id || '') });
      if (hi === 40 && (base.bosses & 256)) done.push(n);
    }
    const uniq = new Map();
    for (const n of next) {
      const S = n.S, k = worldKey(S, lo, hi) + ';' + [S.f, S.atk, S.def, S.mdef, S.ky, S.kb, S.gold, S.altar].join() ;
      const old = seen.get(k); if (old !== undefined && old >= S.hp) continue; seen.set(k, S.hp); uniq.set(k, n);
    }
    beam = [...uniq.values()]; for (const n of beam) n.v = score(n.S, lo, hi);
    beam.sort((a, b) => b.v - a.v);
    // 多样性：同样攻防钥匙的只留几个
    const cnt = {}, keep = []; { const per = {}; for (const n of beam) { const f = n.S.f; per[f] = (per[f] || 0) + 1; n.late = per[f] > width / 2; } } for (const n of beam) { const s = n.S, k = s.atk + ',' + s.def + ',' + s.ky + ',' + s.kb + ',' + s.f; cnt[k] = (cnt[k] || 0) + 1; if (cnt[k] > Math.max(2, width / 5) || (n.late && Object.keys(cnt).length > 1 && n.S.f === beam[0].S.f && beam.some(x => x.S.f !== n.S.f && !x.late))) continue; keep.push(n); if (keep.length >= width) break; }
    beam = keep; for (const n of beam) if (!furthest || n.S.f > furthest.S.f || (n.S.f === furthest.S.f && n.v > furthest.v)) furthest = n;
    if (done.length > width * 6 && beam.length && Math.max(...done.map(n => score(n.S, lo, hi))) > beam[0].v + TUNE.unit[hi - 1] * 3) break;
  }
  for (const n of done) n.v = score(n.S, hi + 1 > 40 ? 36 : hi + 1, Math.min(40, hi + 5)) ;
  done.sort((a, b) => b.v - a.v); done.depth = depth; done.furthest = furthest;
  return done;
}
export function show(S, f = S.f) { for (let r = 0; r < 11; r++) console.log('   ' + [...Array(11)].map((_, c) => { const p = r * 11 + c, e = ENT[S.E[f][p]]; return p === S.p && f === S.f ? '@' : e ? (e.t === 'mon' ? 'M' : e.t === 'item' ? e.id : e.t === 'stair' ? (e.d > 0 ? 'u' : 'd') : e.t === 'gate' ? 'G' : e.t === 'boulder' ? 'O' : e.t === 'door' ? e.c.toUpperCase() : e.t === 'art' ? '!' : 'n') : String.fromCharCode(S.T[f][p]); }).join('')); }
const chain = n => { const o = []; for (; n; n = n.prev) o.push(n); return o.reverse(); };
export function report(n) {
  const rows = {}; let last = null, minHp = {}, gain = {};
  for (const x of chain(n)) { const S = x.S; if (!rows[S.f]) rows[S.f] = { f: S.f, hp: S.hp, atk: S.atk, def: S.def, mdef: S.mdef, ky: S.ky, kb: S.kb, gold: S.gold, altar: S.altar, lost: S.lost }; minHp[S.f] = Math.min(minHp[S.f] ?? Infinity, S.hp); }
  return Object.values(rows).map(r => ({ ...r, min: minHp[r.f] }));
}
if (process.argv[1].endsWith('solve.mjs')) {
  if (process.env.MUL) (await import('../src/data.js')).DIFF[1].mul = +process.env.MUL;
  const t0 = Date.now(); let seeds;
  if (C0 === 1) { const S = G.newGame(1); G.fallToPrison(S); S.inert = -1; seeds = [S]; }
  else seeds = readFileSync(root + `tools/.seed${C0}.json`, 'utf8').split('\n').map(G.deserialize);
  for (let ch = C0; ch <= C1; ch++) {
    const done = solveChapter(seeds, ch, K);
    if (!done.length) { const n = done.furthest, S = n?.S; console.log(`第 ${ch} 章：无解，最远 F${S?.f} 血${S?.hp} 攻${S?.atk} 防${S?.def} 黄${S?.ky} 蓝${S?.kb} 深度${done.depth}`); if (S) { show(S); console.log(explore(S, { lo: CHAPTERS[ch - 1].from, hi: CHAPTERS[ch - 1].to, local: true, maxCfg: 200 }).map(t => t.kind + (t.id || '') + '@' + t.f + ':' + (t.at / 11 | 0) + ',' + t.at % 11 + '血' + t.S.hp).slice(0, 20).join('  ')); } process.exit(1); }
    const best = done[0], rep = report(best);
    for (const r of rep) console.log(`F${String(r.f).padEnd(3)} 血${String(r.hp).padStart(6)} 攻${String(r.atk).padStart(4)} 防${String(r.def).padStart(4)} 魔防${String(r.mdef).padStart(4)} 黄${r.ky} 蓝${r.kb} 金${String(r.gold).padStart(4)} 祭坛${r.altar} 最低血${r.min}`);
    const S = best.S; console.log(`== 第${ch}章完 血${S.hp} 攻${S.atk} 防${S.def} 魔防${S.mdef} 金${S.gold} 掉血${S.lost} 方案${done.length} 用时${((Date.now() - t0) / 1000).toFixed(1)}s`);
    const picked = [], ks = new Set(); for (const d of done) { const s = d.S, k = [s.atk, s.def, s.mdef, s.ky, s.kb].join(); if (ks.has(k)) continue; ks.add(k); if (process.env.WALK) s.trace = d; picked.push(s); if (picked.length >= Math.max(8, K * .7)) break; }
    if (process.env.WALK) { if (ch === C1) { const acts = []; for (const n of chain(best)) { if (n.moves.length) acts.push(n.moves.join('')); if (n.talk) acts.push('t:' + n.talk); if (n.buy) acts.push('b:' + n.buy); } writeFileSync(root + process.env.WALK, JSON.stringify(acts)); } } else writeFileSync(root + `tools/.seed${ch + 1}.json`, picked.map(G.serialize).join('\n'));
    seeds = picked;
  }
}
