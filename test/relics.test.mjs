// 七件遗物都能真正拿到：带齐八件神器从入口走进去，不用任何消耗道具；并保存走法重放一遍
import test from 'node:test'; import assert from 'node:assert/strict'; import * as G from '../src/engine.js'; import { explore } from '../src/hint.js'; import { RELICS } from '../src/data.js';
const { ENT } = G; let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const enter = f => { const S = G.newGame(1); Object.assign(S, { f, p: INFO(f), arts: 255, hp: 1e8, atk: 1e5, def: 1e5, mdef: 1e5, ky: 99, kb: 99, kr: 99, visited: Array.from({ length: 40 }, (_, i) => i + 1) }); S.inert = S.p; return S; }, INFO = f => G.INFO[f].down;
RELICS.forEach((r, k) => test(`${r.floor} 层：${r.name}`, () => {
  const f = r.floor, t0 = Date.now(); let ok = 0, moves = null;
  for (let n = 0; n < 60 && !ok && Date.now() - t0 < 40000; n++) {
    let S = enter(f); const walk = [];
    for (let i = 0; i < 80 && !ok; i++) {
      const ts = explore(S, { lo: f, hi: f, mirror: true, maxCfg: 600, first: null }), hit = ts.find(t => t.kind === 'relic');
      const c = hit || (l => l[Math.floor(rnd() ** 2 * l.length)])(ts.filter(t => t.kind !== 'exit' && t.kind !== 'leave' && t.kind !== 'npc').sort((a, b) => a.cfg - b.cfg || a.n - b.n)); if (!c) break;
      walk.push(...c.path()); S = c.S; if (S.relics >> k & 1) { ok = 1; moves = walk; }
    }
  }
  assert.ok(ok, '没找到拿法'); const S = enter(f); for (const m of moves) m === 4 ? G.useMirror(S) : m === 5 ? G.useBell(S) : G.step(S, m); assert.ok(S.relics >> k & 1, '重放没拿到');
}));
