// 求解器公用部分：在「不消耗资源的动作」上做最短路，列出所有能碰到的「资源动作」。
import * as G from './engine.js';
import { MONSTERS, TOOL_IDS, altarCost } from './data.js';
const { ENT, TC, NN, nb, step, clone } = G;

const fh = new WeakMap();
function floorHash(a, salt) {
  let h = fh.get(a); if (h !== undefined) return h;
  let x = 2166136261 ^ salt, y = 5381 + salt;
  for (let i = 0; i < a.length; i++) { x = Math.imul(x ^ a[i], 16777619); y = (Math.imul(y, 33) + a[i]) | 0; }
  h = (x >>> 0) * 1048576 + (y >>> 12); fh.set(a, h); return h;
}
export function worldKey(S, lo, hi) {
  let s = S.phase + ',' + S.frost + ',' + S.mirrored.length;
  for (let f = lo; f <= hi; f++) if (S.ow || 1) { const t = S.T[f], e = S.E[f]; if (t !== G.initialTerrain(f)) s += '|' + f + 't' + floorHash(t, f); if (e !== G.initialEnt(f)) s += '|' + f + 'e' + floorHash(e, f + 100); }
  return s;
}
const plain = new Set([TC.floor, TC.fake, TC.plate, TC.fill]);

// opts: lo, hi 允许走动的楼层；mirror 是否把对称之镜当作可选动作；maxCfg 谜题状态上限
export function explore(S0, opts) {
  let { lo, hi, maxCfg = 1500, mirror = true, first = false, local = false } = opts;
  const targets = [], best = new Map(), cfgs = new Map();
  const cfgOf = S => { const k = worldKey(S, lo, hi); let c = cfgs.get(k); if (!c) { c = { id: cfgs.size, seen: new Float64Array((hi - lo + 1) * NN).fill(Infinity), aura: null }; cfgs.set(k, c); } return c; };
  const c0 = cfgOf(S0);
  // 双桶队列：代价 0 的走队头，付血的进堆
  let q = [{ S: S0, p: S0.p, hp: S0.hp, c: c0, prev: null, d: -1, n: 0 }], heap = [];
  c0.seen[(S0.f - lo) * NN + S0.p] = 0;
  const auraCache = new Map();
  const hazard = (S, p) => { const k = S.E[S.f]; let a = auraCache.get(k); if (!a) { a = new Int32Array(NN).fill(-1); auraCache.set(k, a); } if (a[p] < 0) { const o = S.p; a[p] = G.hazardAt(S, p); S.p = o; } return a[p]; };
  const pathOf = n => { const o = []; for (; n.prev; n = n.prev) o.push(n.d); return o.reverse(); };
  while (q.length || heap.length) {
    if (first && targets.some(first)) break;
    let nq = [];
    if (!q.length) { heap.sort((a, b) => b.hp - a.hp || a.n - b.n); const h = heap[0].hp; let i = 0; while (i < heap.length && heap[i].hp === h) i++; q = heap.splice(0, i).filter(x => x.c.seen[(x.S.f - lo) * NN + x.p] >= S0.hp - x.hp); if (!q.length) continue; }
    for (const nd of q) {
      const S = nd.S, T = S.T[S.f], E = S.E[S.f];
      for (let d = 0; d < 6; d++) {
        let R, ev, np;
        if (d < 4) {
          np = nb(nd.p, d); if (np < 0 && ENT[E[nd.p]]?.t !== 'stair') continue;
          const t = np < 0 ? -1 : T[np], e = np < 0 ? 0 : E[np];
          if (t === TC.wall) continue;
          if (!e && plain.has(t) && plain.has(T[nd.p])) {
            const hz = hazard(S, np);
            if (!hz) { const k = (S.f - lo) * NN + np, cost = S0.hp - nd.hp; if (nd.c.seen[k] <= cost) continue; nd.c.seen[k] = cost; nq.push({ S, p: np, hp: nd.hp, c: nd.c, prev: nd, d, n: nd.n + 1 }); continue; }
          }
          const ent = e ? ENT[e] : null;
          if (ent && ent.t === 'gate') continue;
          R = clone(S); R.p = nd.p; R.hp = nd.hp;
          ev = step(R, d);
          if (ev.length && ev.at(-1).t === 'block' && ev.length === 1) continue;
        } else if (d === 4) { if (!mirror || !(S.arts & 8) || S.mirrored.includes(S.f)) continue; R = clone(S); R.p = nd.p; R.hp = nd.hp; ev = G.useMirror(R); if (ev[0].t === 'block') continue; }
        else { if (!(S.arts & 64)) continue; R = clone(S); R.p = nd.p; R.hp = nd.hp; ev = G.useBell(R); if (ev[0].t === 'block') continue; }
        let kind = null, id = null, at = np;
        for (const x of ev) {
          if (x.t === 'fight' || x.t === 'door' || x.t === 'item' || x.t === 'art' || x.t === 'relic' || x.t === 'npc' || x.t === 'exit' || x.t === 'ambush') { if (!kind || kind === 'item') { kind = x.t; id = x.id ?? x.c; at = x.p ?? np; } }
          if (x.t === 'floor' && (R.f < lo || R.f > hi)) { kind = 'leave'; id = R.f; }
          if (local && !kind && (x.t === 'burn' || x.t === 'fire' || x.t === 'lever' || x.t === 'break')) { kind = 'mono'; id = x.t; at = x.p; }
          if (local && x.t === 'gate') { kind = 'gate'; id = 'open'; at = x.p; maxCfg = Math.min(maxCfg, cfgs.size); }
        }
        // local：机关只在起点所在的楼层摆弄；走到别的楼层算一个「goto」目标，但普通走路可以穿过
        if (local && !kind && R.f !== S.f) { const g = 'goto:' + R.f; const old = best.get(g); if (old === undefined || old < R.hp) { best.set(g, R.hp); targets.push({ kind: 'goto', id: R.f, S: R, f: S.f, at: R.p, key: g, cfg: nd.c.id, walk: S0.hp - R.hp, path: (n => () => pathOf(n))({ prev: nd, d, S: R }), n: nd.n + 1 }); } }
        if (local && !kind && S.f !== S0.f && ev.some(x => x.t === 'push' || x.t === 'freeze' || x.t === 'rotate' || x.t === 'phase' || x.k === 'mirror')) continue;
        const node = { S: R, p: R.p, hp: R.hp, c: null, prev: nd, d, n: nd.n + 1 };
        if (kind) { const k = kind + ':' + S.f + ':' + at + ':' + (kind === 'npc' || kind === 'leave' ? 0 : nd.c.id); const old = best.get(k); if (old === undefined || old < R.hp) { best.set(k, R.hp); targets.push({ kind, id, S: R, f: S.f, at, key: k, cfg: nd.c.id + (d === 4 ? 5000 : 0), walk: S0.hp - nd.hp, path: () => pathOf(node), n: node.n }); } continue; }
        if (cfgs.size > maxCfg) continue;
        const c = cfgOf(R), k = (R.f - lo) * NN + R.p, cost = S0.hp - R.hp;
        if (c.seen[k] <= cost) continue; c.seen[k] = cost; node.c = c;
        if (R.hp === nd.hp) nq.push(node); else heap.push(node);
      }
    }
    q = nq;
  }
  // 同一个目标只留最好的几个版本
  const out = targets.filter(t => best.get(t.key) === t.S.hp);
  out.cfgs = cfgs.size; return out;
}

// ───────────── 给玩家的提示：先找不花代价的路，再按「眼前最划算」推荐
const DN = ['上', '右', '下', '左'];
export function hint(S) {
  const f = S.f, G0 = clone(S), puzzle = G.INFO[f].gate, ts = explore(G0, { lo: f, hi: f, mirror: true, maxCfg: 1400 }), free = t => t.S.hp >= S.hp && t.kind !== 'fight' && t.kind !== 'door';
  const pick = f0 => ts.filter(f0).sort((a, b) => a.n - b.n)[0], loot = pick(t => free(t) && (t.kind === 'art' || t.kind === 'relic')) || pick(t => free(t) && t.kind === 'item');
  if (loot) return { t: loot, path: loot.path(), text: loot.kind === 'art' ? '这层的神器现在就拿得到，跟我来。' : '那边有东西可以白捡，先拿了再说。' };
  // 打开机关门的走法：把机关动作全部走一遍，看哪条能让门消失
  const gated = S.E[f].some(i => ENT[i]?.t === 'gate'); if (gated && puzzle && !['boss', 'guard', 'talk'].includes(puzzle)) { const g = explore(G0, { lo: f, hi: f, mirror: true, maxCfg: 1400, local: true }).filter(t => t.kind === 'gate' || t.kind === 'mono').sort((a, b) => (b.kind === 'gate') - (a.kind === 'gate') || a.n - b.n)[0]; if (g) return { t: g, path: g.path(), text: g.kind === 'gate' ? '我看明白了。照这几步走，门会开。' : '先把那边的机关动一下。' }; }
  const fights = ts.filter(t => t.kind === 'fight' && !MONSTERS[t.id].boss).sort((a, b) => b.S.hp - a.S.hp), doors = ts.filter(t => t.kind === 'door').sort((a, b) => a.n - b.n), up = pick(t => t.kind === 'leave' && t.id === f + 1), talk = pick(t => t.kind === 'npc' && !S.talked.includes(t.id) && t.id !== 'altar');
  if (talk) return { t: talk, path: talk.path(), text: '那边有人。去说句话？' };
  const cheap = fights[0], cost = cheap ? S.hp - cheap.S.hp : Infinity; if (cheap && cost < S.hp * .22) return { t: cheap, path: cheap.path(), text: cost ? `「${MONSTERS[cheap.id].name}」现在打最划算，掉 ${cost} 血。` : `「${MONSTERS[cheap.id].name}」伤不到你，拿它换金币。` };
  if (doors[0]) return { t: doors[0], path: doors[0].path(), text: '钥匙够，那扇门可以开。先想好里面值不值。' };
  if (up) return { t: up, path: up.path(), text: '能上楼了。剩下的，变强了再回来拿也行。' };
  if (cheap) return { t: cheap, path: cheap.path(), text: `挑来挑去，「${MONSTERS[cheap.id].name}」最便宜，掉 ${cost} 血。` };
  const boss = ts.find(t => t.kind === 'fight'); if (boss) return { t: boss, path: boss.path(), text: `只剩他了。这一战要掉 ${S.hp - boss.S.hp} 血。` };
  return { t: null, path: [], text: has(S, 'wing') ? '这会儿哪儿都去不了。用「羽」飞回本层入口，机关会复位；或者退几步。' : '走到死胡同了。撤销几步，换个顺序试试。' };
}
const has = (S, a) => G.has(S, a);
// 点哪走哪：只走安全的平地，最后一步可以撞东西
export function route(S, to) {
  const T = S.T[S.f], E = S.E[S.f], ok = p => { const e = ENT[E[p]]; return (plain.has(T[p]) || (T[p] === TC.red || T[p] === TC.blue) && G.standable(S, p)) && (T[p] !== TC.fake || has(S, 'lantern')) && (!e || e.t === 'item' || e.t === 'art' || (e.t === 'stair' && p === S.inert)) && !G.hazardAt(S, p); };
  if (to === S.p) return []; const prev = new Int16Array(NN).fill(-1), dir = new Int8Array(NN), q = [S.p]; prev[S.p] = S.p;
  for (let i = 0; i < q.length; i++) { const p = q[i]; for (let d = 0; d < 4; d++) { const n = nb(p, d); if (n < 0 || prev[n] >= 0) continue; if (n === to) { const o = [d]; for (let k = p; k !== S.p; k = prev[k]) o.push(dir[k]); return o.reverse(); } if (!ok(n)) continue; prev[n] = p; dir[n] = d; q.push(n); } }
  return null;
}
