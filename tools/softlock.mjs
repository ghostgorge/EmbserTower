// 死局检查：把一层里的怪、门、道具全清掉（或随机清掉一部分）之后，从下楼梯出发还能不能走到上楼梯、解开机关。
import * as G from '../src/engine.js'; import { explore } from './lib.mjs'; import { fork } from 'node:child_process';
import { MONSTERS } from '../src/data.js';
const { ENT, NN } = G, got = { 4: 1, 8: 2, 13: 4, 18: 8, 23: 16, 28: 32, 33: 64 };
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : Array.from({ length: 38 }, (_, i) => i + 2);
if (only.length > 1) { const q = only.slice(), out = {}; await Promise.all([0, 1, 2, 3].map(async () => { while (q.length) { const f = q.shift(); await new Promise(r => { const c = fork(process.argv[1], [String(f)], { silent: true }); let o = ''; c.stdout.on('data', d => o += d); c.stderr.on('data', d => o += d); c.on('close', () => { out[f] = o.trim(); r(); }); }); } })); for (const f of only) console.log(out[f]); process.exit(0); }
const f = only[0]; for (const m of Object.values(MONSTERS)) { m.auraDmg = 0; }
let arts = f > 5 ? 128 : 0; for (const k in got) if (f > +k) arts |= got[k];
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const mk = keep => { const S = G.newGame(1); Object.assign(S, { f, p: G.INFO[f].start >= 0 ? G.INFO[f].start : G.INFO[f].down, arts, hp: 1e9, atk: 1e6, def: 1e6, ky: 99, kb: 99, kr: 99 }); const E = S.E[f] = S.E[f].slice(); for (let p = 0; p < NN; p++) { const e = ENT[E[p]]; if (e && ['mon', 'door', 'item', 'art'].includes(e.t) && rnd() > keep) { if (e.t === 'art') S.arts |= ({ lantern: 1, glove: 2, frost: 4, mirror: 8, hook: 16, hammer: 32, bell: 64, wing: 128 })[e.id]; E[p] = 0; } } S.inert = S.p; S.frost = 3; if (G.INFO[f].boss && !E.some(i => ENT[i]?.t === 'mon' && MONSTERS[ENT[i].id].boss)) S.bosses |= 1 << (f / 5); return S; };
const bad = []; let maxC = 0; let t0 = Date.now();
const solve = S => { // 能不能上楼（中途可开门、打怪、捡东西）
  for (let i = 0; i < 60; i++) { const ts = explore(S, { lo: f, hi: f, mirror: f === 18 || f === 20, maxCfg: 1500, first: t => (t.kind === 'leave' && t.id === f + 1) || t.kind === 'art' }); maxC = Math.max(maxC, ts.cfgs); if (ts.some(t => t.kind === 'leave' && t.id === f + 1)) return true; const c = ts.filter(t => ['mon', 'fight', 'door', 'item', 'art'].includes(t.kind)).sort((a, b) => (b.kind === 'art') - (a.kind === 'art') || a.cfg - b.cfg)[0]; if (!c) return false; S = c.S; } return false; };
for (let k = 0; k < 12 && Date.now() - t0 < 8000; k++) { const S = mk(k === 0 ? 0 : k === 1 ? 1 : rnd()); const I = G.INFO[f]; if (I.gate === 'boss' && k === 0) { } if (!solve(S)) bad.push([k, S]); }
const show = S => [...Array(11)].map((_, r) => '   ' + [...Array(11)].map((_, c) => { const p = r * 11 + c, e = ENT[S.E[f][p]]; return p === S.p ? '@' : e ? (e.t === 'mon' ? 'M' : e.t === 'item' ? e.id : e.t === 'stair' ? (e.d > 0 ? 'u' : 'd') : e.t === 'gate' ? 'G' : e.t === 'boulder' ? 'O' : e.t === 'door' ? e.c.toUpperCase() : e.t === 'art' ? '!' : 'n') : String.fromCharCode(S.T[f][p]); }).join('')).join('\n');
// 第二关：随机乱玩。任何时候都必须还能走回某个楼梯（门和怪挡着也算困住，只有免费的动作不算）
const traps = new Map(); t0 = Date.now(); let plays = 0;
while (Date.now() - t0 < 9000 && plays < 60) {
  plays++; let S = mk(1), trail = [];
  for (let i = 0; i < 80; i++) {
    const ts = explore(S, { lo: f, hi: f, mirror: f > 18 && rnd() < .3, maxCfg: plays % 4 ? 60 : 400 }), leave = ts.some(t => t.kind === 'leave'), cs = ts.filter(t => ['fight', 'door', 'item', 'art'].includes(t.kind));
    if (!leave) { const free = cs.filter(t => t.kind === 'item' || t.kind === 'art'); if (!free.length && ts.cfgs < 60) { const k = (S.p / 11 | 0) + ',' + S.p % 11 + (cs.length ? '(要打怪或开门才能出来)' : '(完全出不来)'); if (!traps.has(k)) traps.set(k, trail.slice(-4).join('>')); if (!cs.length) break; } }
    if (!cs.length) break; const c = cs[Math.floor(rnd() * cs.length)]; trail.push(c.kind + (c.id || '') + (c.at / 11 | 0) + ',' + c.at % 11); S = c.S;
    if (rnd() < .3) { for (let k = 0; k < 12; k++) { const R = G.clone(S), ev = G.step(R, Math.floor(rnd() * 4)); if (R.f !== f || ev.some(e => e.t === 'exit')) continue; S = R; } }
  }
}
console.log(`F${f} 乱玩${plays}局${traps.size ? ' 困住:' + [...traps].map(([k, v]) => k + '←' + v).join(' ; ') : ''} 状态${maxC} ${bad.length ? `有 ${bad.length} 种清法会困住\n` + show(bad[0][1]) : '√'}`);
