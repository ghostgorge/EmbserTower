// 「普通玩家」模拟：不做长远规划，只在当前能碰到的目标里挑眼前最划算的。用来检验难度倍率。
// 用法：node tools/human.mjs 倍率 [人数]
import * as G from '../src/engine.js';
import { explore } from './lib.mjs';
import { MONSTERS, DIFF, altarCost, altarGain, potion, gemValue, chapterOf } from '../src/data.js';
import { readFileSync } from 'node:fs';
const mul = +process.argv[2] || 1, N = +process.argv[3] || 4, TUNE = JSON.parse(readFileSync(new URL('./tune.json', import.meta.url), 'utf8')); DIFF[1].mul = mul;
const { ENT, NN } = G;
const show = S => { for (let r = 0; r < 11; r++) console.log('   ' + [...Array(11)].map((_, c) => { const p = r * 11 + c, e = ENT[S.E[S.f][p]]; return p === S.p ? '@' : e ? (e.t === 'mon' ? 'M' : e.t === 'item' ? e.id : e.t === 'stair' ? (e.d > 0 ? 'u' : 'd') : e.t === 'gate' ? 'G' : e.t === 'boulder' ? 'O' : e.t === 'door' ? e.c.toUpperCase() : e.t === 'art' ? '!' : 'n') : String.fromCharCode(S.T[S.f][p]); }).join('')); };
function play(seed) {
  let r = seed * 7919 + 13; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
  let S = G.newGame(1); G.fallToPrison(S); S.inert = -1; const rows = {}; let top = 2, minHp = 1e9, n = 0, dmgLog = {}; const again = {}, stat = {};
  while (n++ < 3000) {
    const f = S.f, u = TUNE.unit[f - 1]; if (!rows[f]) rows[f] = S.hp; (stat[f] ||= [S.atk, S.def, S.mdef, S.hp, S.ky, S.gold, S.altar]); top = Math.max(top, f);
    if (S.bosses & 256) return { win: 1, hp: S.hp, rows, f: 40, stat };
    // 祭坛：站在旁边就按 攻、防 轮流买
    const c0 = Math.max(2, chapterOf(f) * 5 - 4), ts = explore(S, { lo: c0, hi: Math.max(f, top), local: true, mirror: f === 18 || f === 20, maxCfg: G.INFO[f].gate === 'plate' || [13, 14, 26, 27, 29, 36].includes(f) ? 1600 : 60 });
    let best = null;
    for (const t of ts) {
      let v = -1e9; const cost = S.hp - t.S.hp;
      if (t.kind === 'item' || t.kind === 'art' || t.kind === 'relic') v = 5e5 - cost * 100 - t.n;
      else if (t.kind === 'mono' || t.kind === 'gate') v = 3e5 - cost * 100 - t.n - (rnd() < .3 ? 50 : 0);
      else if (t.kind === 'npc') { if (t.id === 'altar') { if (S.gold < altarCost(S.altar)) continue; v = 4e5; } else { if (S.talked.includes(t.id)) continue; v = 4e5; } }
      else if (t.kind === 'fight') { const m = MONSTERS[t.id]; if (m.boss && ts.some(x => x.kind === 'fight' && !MONSTERS[x.id].boss && S.hp - x.S.hp < S.hp * .5)) v = -5e4 - cost; else v = -cost * (.75 + rnd() * .5) - (cost > S.hp * .6 ? 2e4 : 0); }
      else if (t.kind === 'door') v = -u * (t.id === 'y' ? 1 : 1.6) * (.6 + rnd() * .8);
      else if (t.kind === 'leave') { if (t.id !== Math.max(f, top) + 1) continue; const left = ts.filter(x => x.kind === 'fight' && !MONSTERS[x.id].boss && S.hp - x.S.hp < u * 2.2 && S.hp - x.S.hp < S.hp * .5).length; v = left ? -u * 2.3 : -u * 1.2; if (S.bosses === undefined) v = 0; if (G.INFO[f].boss && G.bossAlive(S)) v = -4e4; }
      else if (t.kind === 'goto') { const k = f + '>' + t.id + ':' + S.lost + ':' + S.ky + S.kb; v = again[k] ? -1e8 : -9e6; if (again[k] > 3) continue; }
      else continue;
      if (!best || v > best.v) best = { v, t };
    }
    if ((!best || best.t.kind === 'goto') && f > 5 && (again['fly' + f + S.lost] = (again['fly' + f + S.lost] || 0) + 1) < 3) { const R = G.clone(S), ev = G.flyTo(R, f); if (ev[0].t !== 'block') { S = R; if (best) again['fly' + f + S.lost] = 9; else continue; } }
    if (!best) { // 巨石推死了：下楼再上来，机关会复位
      const dn = ts.find(t => t.kind === 'leave' && t.id === f - 1); if (dn && (again[f] = (again[f] || 0) + 1) < 8) { S = dn.S; G.climb(S); if (S.f === f) continue; }
      if (process.env.SHOW) { console.log(f, S.hp, S.atk, S.def, S.ky, S.kb, ts.map(t => t.kind + t.id).join(' ')); for (let g = c0; g <= top; g++) { console.log('F' + g); show({ ...S, f: g }); } }
      return { win: 0, hp: S.hp, rows, f, why: 'stuck', stat };
    }
    if (process.env.LOG) console.log(f, best.t.kind, best.t.id, best.t.S.hp);
    const t = best.t; if (t.kind === 'goto') { const k = f + '>' + t.id + ':' + S.lost + ':' + S.ky + S.kb; again[k] = (again[k] || 0) + 1; } S = t.S; if (t.kind === 'npc') { if (t.id === 'altar') G.altarBuy(S, S.altar % 5 === 4 ? 'hp' : S.altar % 2 ? 'def' : 'atk'); else G.talk(S, t.id); }
    dmgLog[f] = Math.min(dmgLog[f] ?? 1e9, S.hp);
  }
  return { win: 0, hp: S.hp, rows, f: S.f, why: 'loop', stat };
}
const rs = [], from = +process.argv[4] || 1; if (process.env.JSONOUT) { const x = play(from); process.stdout.write(JSON.stringify(x)); process.exit(0); }
for (let i = from; i < from + N; i++) { const t0 = Date.now(), x = play(i); rs.push(x); console.log(`#${i} ${x.win ? '通关' : '止步F' + x.f + (x.why || '')} 余血${x.hp} ` + [5, 10, 15, 20, 25, 30, 35, 40].map(f => `F${f}:${x.rows[f] ?? '-'}`).join(' ') + ` ${Date.now() - t0}ms`); }
