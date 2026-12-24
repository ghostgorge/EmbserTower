// 全部规则。不碰画面，不碰时间；玩家、求解器和测试跑的是同一份代码。
import { FLOORS } from './floors.js';
import { MONSTERS, ARTS, TOOL_IDS, gemValue, potion, swordValue, swampDamage, altarCost, altarGain, DIFF, RELICS } from './data.js';

export const N = 11, NN = 121, NF = FLOORS.length;
export const DIRS = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] };
export const DN = ['up', 'right', 'down', 'left'];
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
export const nb = (p, d) => { const r = (p / N | 0) + DR[d], c = p % N + DC[d]; return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c; };
export const opp = d => (d + 2) & 3;
const C = s => s.charCodeAt(0);
export const TC = { wall: C('#'), floor: C('.'), fake: C('?'), crack: C('%'), vine: C('"'), water: C('~'), pit: C(':'), plate: C('o'), brazier: C('*'), lit: C('f'), ice: C('='), frozen: C('i'), fill: C('_'), up: C('^'), down: C('v'), left: C('<'), right: C('>'), hook: C('+'), red: C('['), blue: C(']'), crystal: C('|'), lever: C('L'), pulled: C('l'), m1: C('/'), m2: C('\\'), emit: C('!'), recv: C('&'), recvOn: C('$'), swamp: C(',') };
const ARROW = { [TC.up]: 0, [TC.right]: 1, [TC.down]: 2, [TC.left]: 3 };
const TERR = new Set('#.?%"~:o*=^v<>+[]|L/\\!&,'.split(''));
const DEF = { Y: { t: 'door', c: 'y' }, B: { t: 'door', c: 'b' }, R: { t: 'door', c: 'r' }, G: { t: 'gate' }, u: { t: 'stair', d: 1 }, d: { t: 'stair', d: -1 }, O: { t: 'boulder' }, X: { t: 'boss' } };

// 实体总表：编号 → 定义
export const ENT = [null];
const entIdx = new Map();
function ent(o) { const k = JSON.stringify(o); if (!entIdx.has(k)) { entIdx.set(k, ENT.length); ENT.push(o); } return entIdx.get(k); }
export const BOULDER = ent({ t: 'boulder' });

const T0 = [null], E0 = [null];
export const INFO = [null];
FLOORS.forEach((fl, i) => {
  const f = i + 1, T = new Uint8Array(NN).fill(TC.floor), E = new Uint16Array(NN), info = { f, name: fl.name, gate: fl.gate, boss: fl.boss, weak: fl.weak, emit: [], up: -1, down: -1, start: -1, weakTotal: 0, hasBeam: !!fl.emit };
  if (fl.map.length !== N) throw Error(`F${f} 行数 ${fl.map.length}`);
  let ne = 0;
  fl.map.forEach((row, r) => {
    if (row.length !== N) throw Error(`F${f} 第 ${r} 行长度 ${row.length}：${row}`);
    for (let c = 0; c < N; c++) {
      const ch = row[c], p = r * N + c, ov = fl.e && fl.e[ch];
      if (ov) {
        const g = ov.endsWith('!'), s = g ? ov.slice(0, -1) : ov, [k, id] = s.includes(':') ? s.split(':') : ['mon', s];
        if (k === 'mon' && !MONSTERS[id]) throw Error(`F${f} 未知怪物 ${id}`);
        E[p] = ent(k === 'mon' ? { t: 'mon', id, ...(g ? { g: 1 } : null) } : { t: k, id });
      } else if (ch === 'P') info.start = p;
      else if (TERR.has(ch)) { T[p] = C(ch); if (ch === '!') info.emit.push([p, 'URDL'.indexOf(fl.emit[ne++])]); }
      else if (DEF[ch]) {
        const d = DEF[ch];
        if (d.t === 'stair') info[d.d > 0 ? 'up' : 'down'] = p;
        E[p] = ent(d.t === 'gate' ? { t: 'gate', k: fl.gate } : d.t === 'boss' ? { t: 'mon', id: fl.boss } : d);
      } else if ('ysbamhH$wWQr'.includes(ch)) E[p] = ent({ t: 'item', id: ch });
      else throw Error(`F${f} 未知字符 ${ch}`);
    }
  });
  const by = fl.weak?.by, cnt = ch => T.reduce((n, x) => n + (x === ch), 0);
  info.weakTotal = by === 'fire' ? cnt(TC.brazier) : by === 'plate' ? cnt(TC.plate) : by === 'lever' ? cnt(TC.lever) : by === 'crack' ? cnt(TC.crack) : by === 'beam' ? cnt(TC.recv) : 0;
  T0.push(T); E0.push(E); INFO.push(info);
});
export const initialTerrain = f => T0[f], initialEnt = f => E0[f];

export function newGame(diff = 1) {
  return { v: 1, diff, f: 1, p: INFO[1].down, dir: 0, hp: 1000, atk: 100, def: 100, mdef: 0, gold: 0, ky: 0, kb: 0, kr: 0, arts: 0, relics: 0, altar: 0, tools: TOOL_IDS.map(() => 0), phase: 0, mirrored: [], frost: 3, frozen: [], talked: [], visited: [1], steps: 0, kills: 0, lost: 0, bosses: 0, cat: 0, over: 0, inert: INFO[1].down, T: T0.slice(), E: E0.slice(), ow: new Set() };
}
export function clone(S) {
  return { ...S, tools: S.tools.slice(), mirrored: S.mirrored.slice(), frozen: S.frozen.slice(), talked: S.talked.slice(), visited: S.visited.slice(), T: S.T.slice(), E: S.E.slice(), ow: new Set() };
}
export const has = (S, a) => (S.arts & ARTS[a].bit) !== 0;
const own = (S, f) => { if (!S.ow.has(f)) { S.T[f] = S.T[f].slice(); S.E[f] = S.E[f].slice(); S.ow.add(f); } };
const setT = (S, p, v, f = S.f) => { own(S, f); S.T[f][p] = v; };
const setE = (S, p, v, f = S.f) => { own(S, f); S.E[f][p] = v; };

// 开场被剥夺一切之后的状态
export function fallToPrison(S) {
  Object.assign(S, { f: 2, inert: -1, p: INFO[2].start, dir: 2, hp: 400, atk: 10, def: 10, mdef: 0, gold: 0, ky: 0, kb: 0, kr: 0, kills: 0 });
  if (!S.visited.includes(2)) S.visited.push(2);
}

const PASS = new Set([TC.floor, TC.fake, TC.plate, TC.ice, TC.frozen, TC.fill, TC.up, TC.down, TC.left, TC.right, TC.swamp]);
export function standable(S, p, f = S.f) {
  const t = S.T[f][p];
  return PASS.has(t) || (t === TC.red && S.phase === 1) || (t === TC.blue && S.phase === 0);
}
const slippery = t => t === TC.ice || t === TC.frozen;

// ───────────── 战斗
export function weakCount(S, f = S.f) {
  const by = INFO[f].weak?.by, T = S.T[f], E = S.E[f]; if (!by) return 0;
  let n = 0;
  for (let p = 0; p < NN; p++) {
    if (by === 'fire') n += T[p] === TC.lit; else if (by === 'plate') n += T[p] === TC.plate && E[p] === BOULDER;
    else if (by === 'lever') n += T[p] === TC.pulled; else if (by === 'beam') n += T[p] === TC.recvOn; else if (by === 'crack') n += T[p] === TC.crack;
  }
  return by === 'crack' ? INFO[f].weakTotal - n : n;
}
const bits = n => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };
export const relicCount = S => bits(S.relics);

export function statsOf(S, id, p = -1, f = S.f) {
  const m = MONSTERS[id];
  let { hp, atk, def, mag } = m, hits = m.double ? 2 : m.multi || 1, drain = m.drain || 0;
  if (m.boss) {
    const w = INFO[f].weak || {}, n = weakCount(S, f);
    if (m.mirror) { const gap = Math.max(1, Math.round(def * (1 + (w.def || 0) * n * 2))); atk = Math.round(S.def + atk * (1 - (w.atk || 0) * n)); def = S.atk - gap; }
    else { def = Math.round(def * (1 - (w.def || 0) * n)); atk = Math.round(atk * (1 - (w.atk || 0) * n)); mag = Math.round(mag * (1 - (w.mag || 0) * n)); }
    drain *= 1 - (w.drain || 0) * n; hits = Math.max(1, hits - (w.hit || 0) * n);
    if (id === 'boss8') { const r = relicCount(S); hp = Math.round(hp * (1 - .04 * r)); atk = Math.round(atk * (1 - .02 * r)); }
  }
  if (m.solid && !has(S, 'hammer')) def = Math.max(def, S.atk - 1);
  if (m.shadow && p >= 0 && litCells(S, f).has(p)) hp = Math.ceil(hp / 2);
  return { hp, atk, def, mag, hits, drain, first: m.first || 0, reflect: m.reflect || 0, ramp: m.ramp || 0, curse: m.curse || 0, gold: m.gold };
}
// 返回 { ok, dmg, turns, need, per }；dmg 已含难度系数
export function battle(S, id, p = -1, f = S.f, dA = 0, dD = 0, dM = 0) {
  const m = MONSTERS[id], H = dA || dD || dM ? { ...S, atk: S.atk + dA, def: S.def + dD, mdef: S.mdef + dM } : S;
  const x = statsOf(H, id, p, f), per = H.atk - x.def;
  if (per <= 0) return { ok: false, dmg: Infinity, turns: Infinity, need: x.def + 1, per: 0, x };
  const turns = Math.ceil(x.hp / per), rounds = turns - 1 + x.first;
  const phys = Math.max(0, x.atk - H.def), mag = Math.max(0, x.mag - H.mdef);
  let dmg = rounds * (phys * x.hits + mag);
  if (x.ramp) dmg += Math.round((phys * x.hits + mag) * .15 * rounds * (rounds - 1) / 2);
  if (x.reflect) dmg += Math.floor(H.atk * x.reflect) * turns;
  dmg = Math.round(dmg * DIFF[S.diff].mul);
  if (x.drain) dmg += Math.floor(Math.max(0, S.hp - dmg) * x.drain);
  return { ok: true, dmg, turns, need: 0, per, phys, mag, x, gold: x.curse ? -Math.floor(S.gold * .1) + x.gold : x.gold, m };
}
// 下一个攻击临界：再加多少攻能少掉多少血
export function thresholds(S, id, p, count = 4) {
  const base = battle(S, id, p), out = []; if (MONSTERS[id].mirror || (MONSTERS[id].solid && !has(S, 'hammer'))) return out;
  let last = base.dmg;
  for (let d = 1; d <= 400 && out.length < count; d++) { const b = battle(S, id, p, S.f, d); if (b.ok && b.dmg < last) { out.push([d, base.ok ? base.dmg - b.dmg : b.dmg]); last = b.dmg; if (!b.dmg) break; } }
  return out;
}

// ───────────── 光束
const BEAM_STOP = new Set([TC.wall, TC.fake, TC.crack, TC.vine, TC.brazier, TC.lit, TC.crystal, TC.lever, TC.pulled, TC.emit, TC.hook]);
export function traceBeams(S, f = S.f) {
  const T = S.T[f], E = S.E[f], out = [];
  for (const [p0, d0] of INFO[f].emit) {
    let p = p0, d = d0, n = 0; const path = [[p0, d0]]; let hit = -1;
    while (n++ < 200) {
      const q = nb(p, d); if (q < 0) break;
      const t = T[q];
      if (t === TC.recv || t === TC.recvOn) { hit = q; path.push([q, d]); break; }
      if (BEAM_STOP.has(t) || (t === TC.red && S.phase === 0) || (t === TC.blue && S.phase === 1)) break;
      const e = ENT[E[q]]; if (e && (e.t === 'door' || e.t === 'gate' || e.t === 'boulder' || e.t === 'npc')) break;
      if (t === TC.m1) d = [1, 0, 3, 2][d]; else if (t === TC.m2) d = [3, 2, 1, 0][d];
      p = q; path.push([p, d]);
    }
    out.push({ path, hit });
  }
  return out;
}
export const litCells = (S, f = S.f) => { const s = new Set(); if (INFO[f].hasBeam) for (const b of traceBeams(S, f)) for (const [p] of b.path) s.add(p); return s; };
function updateBeams(S, ev) {
  if (!INFO[S.f].hasBeam) return;
  for (const b of traceBeams(S)) if (b.hit >= 0 && S.T[S.f][b.hit] === TC.recv) { setT(S, b.hit, TC.recvOn); ev.push({ t: 'recv', p: b.hit }); }
}
function checkGates(S, ev) {
  const E = S.E[S.f], T = S.T[S.f], k = INFO[S.f].gate; if (!k || k === 'talk') return;
  let gate = false, open = true;
  for (let p = 0; p < NN; p++) {
    const e = ENT[E[p]];
    if (e?.t === 'gate') gate = true;
    if (k === 'fire' && T[p] === TC.brazier) open = false;
    if (k === 'lever' && T[p] === TC.lever) open = false;
    if (k === 'beam' && T[p] === TC.recv) open = false;
    if (k === 'plate' && T[p] === TC.plate && E[p] !== BOULDER) open = false;
    if (k === 'guard' && e?.g) open = false;
    if (k === 'boss' && e?.t === 'mon' && MONSTERS[e.id].boss) open = false;
  }
  if (gate && open) openGates(S, ev);
}
function openGates(S, ev) { for (let p = 0; p < NN; p++) if (ENT[S.E[S.f][p]]?.t === 'gate') { setE(S, p, 0); ev.push({ t: 'gate', p }); } }

// ───────────── 移动
function auraAt(S, p) {
  let n = 0;
  for (let d = 0; d < 4; d++) { const q = nb(p, d); if (q < 0) continue; const e = ENT[S.E[S.f][q]]; if (e?.t === 'mon' && MONSTERS[e.id].aura) n += MONSTERS[e.id].auraDmg || 0; }
  return Math.round(n * DIFF[S.diff].mul);
}
export function hazardAt(S, p) { return (S.T[S.f][p] === TC.swamp ? swampDamage(S.f) : 0) + auraAt(S, p); }

function pickup(S, p, ev) {
  const e = ENT[S.E[S.f][p]]; if (!e || (e.t !== 'item' && e.t !== 'art')) return;
  setE(S, p, 0);
  if (e.t === 'art') { S.arts |= ARTS[e.id].bit; ev.push({ t: 'art', p, id: e.id }); return; }
  const f = S.f; let v = 1;
  switch (e.id) {
    case 'a': v = gemValue(f); S.atk += v; break; case 's': v = gemValue(f); S.def += v; break; case 'm': v = gemValue(f) * 2; S.mdef += v; break;
    case 'h': v = potion(f); S.hp += v; break; case 'H': v = potion(f, 1); S.hp += v; break;
    case 'w': v = swordValue(f); S.atk += v; break; case 'W': v = swordValue(f); S.def += v; break;
    case 'y': S.ky++; break; case 'b': S.kb++; break; case 'r': S.kr++; break; case '$': v = 20 * gemValue(f); S.gold += v; break;
    case 'Q': { const i = RELICS.findIndex(r => r.floor === f); S.relics |= 1 << i; ev.push({ t: 'relic', p, i }); return; }
    default: S.tools[TOOL_IDS.indexOf(e.id)]++;
  }
  ev.push({ t: 'item', p, id: e.id, v });
}
function hookLanding(S, d) {
  if (!has(S, 'hook')) return -1;
  let p = S.p, prev = -1, gap = 0;
  for (let i = 0; i < N; i++) {
    const q = nb(p, d); if (q < 0) return -1;
    const t = S.T[S.f][q], e = ENT[S.E[S.f][q]];
    if (t === TC.hook) return gap && prev >= 0 && standable(S, prev) && !(ENT[S.E[S.f][prev]] && ENT[S.E[S.f][prev]].t !== 'item' && ENT[S.E[S.f][prev]].t !== 'art') ? prev : -1;
    if (t === TC.pit || t === TC.water) gap = 1; else if (!standable(S, q) || (e && e.t !== 'item' && e.t !== 'art')) return -1;
    prev = q; p = q;
  }
  return -1;
}
const freeEnt = (S, p) => { const e = ENT[S.E[S.f][p]]; return !e || e.t === 'item' || e.t === 'art'; };
const againstArrow = (t, d) => t in ARROW && ARROW[t] === opp(d);

function arrive(S, p, d, ev, kind) {
  let cur = p, guard = 0; kind ||= 'walk';
  for (;;) {
    const from = S.p; S.p = cur; S.steps++;
    ev.push({ t: 'move', from, to: cur, k: kind });
    pickup(S, cur, ev);
    const hz = hazardAt(S, cur);
    if (hz) { S.hp -= hz; S.lost += hz; ev.push({ t: 'hurt', n: hz, p: cur, why: S.T[S.f][cur] === TC.swamp ? 'swamp' : 'aura' }); }
    const t = S.T[S.f][cur];
    let nd = -1;
    if (t in ARROW) { nd = ARROW[t]; kind = 'belt'; } else if (slippery(t)) { nd = d; kind = 'slide'; }
    if (nd < 0 || guard++ > 160) return;
    const q = nb(cur, nd);
    if (q < 0 || !standable(S, q) || !freeEnt(S, q) || againstArrow(S.T[S.f][q], nd)) return;
    if (hazardAt(S, q) >= S.hp) return;
    d = nd; cur = q;
  }
}
// 塞尔达规矩：离开房间，没解开的巨石机关会复原，永远不会被自己推死
function resetBoulders(S) {
  const f = S.f, T = S.T[f], E = S.E[f], e0 = E0[f], t0 = T0[f]; if (!e0.includes(BOULDER) || E === e0) return;
  const unsolved = INFO[f].gate === 'plate' ? E.some(i => ENT[i]?.t === 'gate') : !S.visited.includes(f + 1), solved = INFO[f].gate === 'plate' && !unsolved; let sunk = 0;
  for (let p = 0; p < NN; p++) if (S.T[f][p] === TC.fill) { if (unsolved && (t0[p] === TC.pit || t0[p] === TC.water)) setT(S, p, t0[p]); else sunk++; }
  if (solved || (sunk && !unsolved)) return;
  const origin = []; for (let p = 0; p < NN; p++) if (e0[p] === BOULDER) origin.push(p);
  for (let p = 0; p < NN; p++) if (S.E[f][p] === BOULDER) setE(S, p, 0);
  for (const p of origin) if (!S.E[f][p]) setE(S, p, BOULDER);
}
export function changeFloor(S, to, at, ev) {
  for (const p of S.frozen) if (S.T[S.f][p] === TC.frozen) { if (S.E[S.f][p] === BOULDER) { setE(S, p, 0); setT(S, p, TC.fill); } else setT(S, p, TC.water); }
  resetBoulders(S); S.frozen = []; S.frost = 3; S.mirrored = [];
  const first = !S.visited.includes(to); if (first) S.visited.push(to);
  const from = S.f; S.f = to; S.p = at; S.inert = ENT[S.E[to][at]]?.t === 'stair' ? at : -1;
  ev.push({ t: 'floor', from, to, first });
}
function push(S, np, d, ev) {
  let q = nb(np, d), land = -1, prev = np;
  const okb = x => x >= 0 && !S.E[S.f][x] && [TC.floor, TC.plate, TC.ice, TC.frozen, TC.fill, TC.swamp, TC.water, TC.pit].includes(S.T[S.f][x]);
  if (!okb(q)) return false;
  const path = [np];
  for (;;) {
    path.push(q); land = q; const t = S.T[S.f][q];
    if (t === TC.water || t === TC.pit || !slippery(t)) break;
    const nx = nb(q, d); if (!okb(nx)) break; prev = q; q = nx;
  }
  setE(S, np, 0);
  const t = S.T[S.f][land];
  const sink = t === TC.water || t === TC.pit;
  if (sink) setT(S, land, TC.fill); else setE(S, land, BOULDER);
  ev.push({ t: 'push', path, sink, plate: t === TC.plate });
  return true;
}

// 走一步。返回事件列表；最后一个事件是 block 时表示什么都没发生。
export function step(S, d) {
  const ev = [], block = (why, x) => { ev.push({ t: 'block', why, p: np, ...x }); return ev; };
  const np = nb(S.p, d); S.dir = d;
  if (S.over) return ev;
  if (np < 0) return ENT[S.E[S.f][S.p]]?.t === 'stair' ? climb(S) : block('edge');
  const T = S.T[S.f], here = T[S.p], t = T[np], e = ENT[S.E[S.f][np]];
  if (againstArrow(here, d)) return block('belt');
  switch (t) {
    case TC.wall: case TC.hook: case TC.emit: case TC.recv: case TC.recvOn: case TC.lit: case TC.pulled: return block('wall');
    case TC.crack: if (!has(S, 'hammer')) return block('crack'); setT(S, np, TC.floor); ev.push({ t: 'break', p: np }); updateBeams(S, ev); checkGates(S, ev); return ev;
    case TC.vine: if (!has(S, 'lantern')) return block('vine'); setT(S, np, TC.floor); ev.push({ t: 'burn', p: np }); updateBeams(S, ev); return ev;
    case TC.brazier: if (!has(S, 'lantern')) return block('brazier'); setT(S, np, TC.lit); ev.push({ t: 'fire', p: np }); checkGates(S, ev); return ev;
    case TC.lever: setT(S, np, TC.pulled); ev.push({ t: 'lever', p: np }); checkGates(S, ev); return ev;
    case TC.m1: case TC.m2: setT(S, np, t === TC.m1 ? TC.m2 : TC.m1); ev.push({ t: 'rotate', p: np }); updateBeams(S, ev); checkGates(S, ev); return ev;
    case TC.crystal: if (!togglePhase(S, ev)) return block('phase'); return ev;
    case TC.water: case TC.pit: {
      const h = hookLanding(S, d);
      if (h >= 0) { if (hazardAt(S, h) >= S.hp) return block('die'); arrive(S, h, d, ev, 'hook'); updateBeams(S, ev); return ev; }
      if (t === TC.pit) return block('pit');
      if (!has(S, 'frost')) return block('water'); if (S.frost < 1) return block('nofrost');
      S.frost--; setT(S, np, TC.frozen); S.frozen.push(np); ev.push({ t: 'freeze', p: np });
      if (hazardAt(S, np) >= S.hp) return ev;
      arrive(S, np, d, ev); return ev;
    }
  }
  if (againstArrow(t, d)) return block('belt');
  if (!standable(S, np)) return block('phaseblock');
  if (e) switch (e.t) {
    case 'mon': {
      const b = battle(S, e.id, np);
      if (!b.ok) return block('cantwin', { id: e.id, need: b.need });
      if (b.dmg >= S.hp) return block('lethal', { id: e.id, dmg: b.dmg });
      S.hp -= b.dmg; S.lost += b.dmg; S.kills++; S.gold += b.gold; setE(S, np, 0);
      ev.push({ t: 'fight', p: np, id: e.id, dmg: b.dmg, turns: b.turns, gold: b.gold, per: b.per });
      if (MONSTERS[e.id].boss) { S.bosses |= 1 << +e.id.slice(4); if (e.id === 'boss1') S.arts |= ARTS.wing.bit; ev.push({ t: 'boss', id: e.id }); }
      checkGates(S, ev); return ev;
    }
    case 'door': { const k = 'k' + e.c; if (!S[k]) return block('key', { c: e.c }); S[k]--; setE(S, np, 0); ev.push({ t: 'door', p: np, c: e.c }); updateBeams(S, ev); return ev; }
    case 'gate': return block('gate', { k: e.k });
    case 'npc': ev.push({ t: 'npc', p: np, id: e.id }); return ev;
    case 'boulder':
      if (!has(S, 'glove')) return block('boulder');
      if (!push(S, np, d, ev)) return block('stuck');
      updateBeams(S, ev); checkGates(S, ev);
      if (hazardAt(S, np) < S.hp) arrive(S, np, d, ev); return ev;
    case 'stair': ev.push({ t: 'move', from: S.p, to: np, k: 'walk' }); S.steps++; S.p = np;
      // 刚走进这层时脚下的那座楼梯不会误触：路过没事，再朝外走一步（或点它）才离开
      if (np === S.inert) { ev.push({ t: 'atstair', d: e.d }); return ev; }
      return ev.concat(climb(S));
  }
  if (hazardAt(S, np) >= S.hp) return block('die');
  arrive(S, np, d, ev);
  return ev;
}
export function climb(S) {
  const e = ENT[S.E[S.f][S.p]], ev = []; if (e?.t !== 'stair') return [{ t: 'block', why: 'edge' }];
  const to = S.f + e.d;
  if (to < 1) return [{ t: 'exit' }];
  if (S.f === 1 && !S.arts && S.atk >= 100) { fallToPrison(S); return [{ t: 'ambush' }]; }
  changeFloor(S, to, e.d > 0 ? INFO[to].down : INFO[to].up, ev); return ev;
}
export function togglePhase(S, ev) {
  const t = S.T[S.f][S.p]; if (t === TC.red || t === TC.blue) return false;
  S.phase ^= 1; ev.push({ t: 'phase', v: S.phase }); updateBeams(S, ev); checkGates(S, ev); return true;
}

// ───────────── 道具与神器
export const bossAlive = (S, f = S.f) => S.E[f].some(i => i && ENT[i].t === 'mon' && MONSTERS[ENT[i].id].boss);
const sealed = S => !!INFO[S.f].boss;
export function useTool(S, id, d = S.dir) {
  const ev = [], i = TOOL_IDS.indexOf(id), fail = why => [{ t: 'block', why }]; if (S.tools[i] < 1) return fail('none');
  const np = nb(S.p, d), T = S.T[S.f];
  if (id === 'pick') {
    if (sealed(S)) return fail('sealed'); if (np < 0 || ![TC.wall, TC.crack, TC.fake].includes(T[np])) return fail('nowall');
    setT(S, np, TC.floor); ev.push({ t: 'break', p: np });
  } else if (id === 'bomb') {
    const e = np >= 0 && ENT[S.E[S.f][np]]; if (!e || e.t !== 'mon') return fail('nomon'); if (MONSTERS[e.id].boss) return fail('boss');
    setE(S, np, 0); ev.push({ t: 'bomb', p: np, id: e.id }); checkGates(S, ev);
  } else if (id === 'quake') {
    if (sealed(S)) return fail('sealed'); const ps = [];
    for (let p = 0; p < NN; p++) if ([TC.wall, TC.crack, TC.fake].includes(T[p])) ps.push(p);
    for (const p of ps) setT(S, p, TC.floor); ev.push({ t: 'quake', ps });
  } else if (id === 'up' || id === 'down') {
    const to = S.f + (id === 'up' ? 1 : -1); if (to < 2 || to > NF - 1 || (id === 'up' && bossAlive(S))) return fail('sealed');
    if (!standable(S, S.p, to) || S.E[to][S.p]) return fail('notfree');
    changeFloor(S, to, S.p, ev);
  } else if (id === 'holy') { const v = (S.atk + S.def) * 3; S.hp += v; ev.push({ t: 'heal', v }); }
  else if (id === 'mkey') {
    let n = 0; for (let p = 0; p < NN; p++) { const e = ENT[S.E[S.f][p]]; if (e?.t === 'door' && e.c === 'y') { setE(S, p, 0); ev.push({ t: 'door', p, c: 'y' }); n++; } }
    if (!n) return fail('nodoor');
  }
  S.tools[i]--; updateBeams(S, ev); return ev;
}
export function useMirror(S) {
  if (!has(S, 'mirror')) return [{ t: 'block', why: 'none' }];
  if (S.mirrored.includes(S.f)) return [{ t: 'block', why: 'mirrorused' }];
  const q = NN - 1 - S.p; if (q === S.p || !standable(S, q) || !freeEnt(S, q) || hazardAt(S, q) >= S.hp) return [{ t: 'block', why: 'notfree' }];
  const ev = [], from = S.p; S.mirrored.push(S.f); S.p = q; ev.push({ t: 'move', from, to: q, k: 'mirror' }); pickup(S, q, ev);
  const hz = hazardAt(S, q); if (hz) { S.hp -= hz; S.lost += hz; ev.push({ t: 'hurt', n: hz, p: q, why: 'aura' }); }
  return ev;
}
export function useBell(S) { if (!has(S, 'bell')) return [{ t: 'block', why: 'none' }]; const ev = []; return togglePhase(S, ev) ? ev : [{ t: 'block', why: 'phase' }]; }
export function flyTo(S, f) {
  if (!has(S, 'wing') || !S.visited.includes(f)) return [{ t: 'block', why: 'none' }];
  if (S.f === NF) return [{ t: 'block', why: 'sealed' }];
  const ev = [], i = INFO[f]; changeFloor(S, f, f < S.f && i.up >= 0 ? i.up : i.down >= 0 ? i.down : i.start, ev); return ev;
}

// ───────────── NPC 的规则部分（台词在 story.js）
export const GIFTS = { raven1: { open: 1 }, w2: {}, w3: {}, w4: {}, w5: {}, w6: {}, w7: {}, w8: {} };
export function talk(S, id) {
  const ev = []; if (S.talked.includes(id)) return ev; S.talked.push(id);
  const g = GIFTS[id]; if (g?.open) openGates(S, ev);
  // 第 39 层：还了遗物的守夜人会送你最后一程
  if (/^w[2-8]$/.test(id) && (S.relics >> (+id[1] - 2)) & 1) { const v = 1200; S.hp += v; ev.push({ t: 'heal', v }); }
  return ev;
}
export function altarBuy(S, kind) {
  const c = altarCost(S.altar), g = altarGain(S.f); if (S.gold < c) return false;
  S.gold -= c; S.altar++; S[kind] += g[kind]; return true;
}

// ───────────── 存档
export function serialize(S) {
  const o = { ...S }; delete o.ow; o.T = {}; o.E = {};
  for (let f = 1; f <= NF; f++) if (S.T[f] !== T0[f]) { o.T[f] = Array.from(S.T[f]); o.E[f] = Array.from(S.E[f], i => i ? ENT[i] : 0); }
  return JSON.stringify(o);
}
export function deserialize(s) {
  const o = JSON.parse(s), T = T0.slice(), E = E0.slice();
  for (const f in o.T) { T[f] = Uint8Array.from(o.T[f]); E[f] = Uint16Array.from(o.E[f], x => x ? ent(x) : 0); }
  return { ...o, T, E, ow: new Set() };
}
