// 进度存抖音云档。先读成功才允许写，读不到就只留在内存里，游戏照常能玩。
import * as G from '../src/engine.js';
const { ENT, NN, NF, BOULDER } = G;

// ── 压缩一局：每层只记和初始地图不同的地方。40 层打完约 2KB，原来的写法要 100KB
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function pack(S) {
  const o = { ...S }, D = {}; delete o.ow; delete o.T; delete o.E;
  for (let f = 1; f <= NF; f++) {
    const T = S.T[f], E = S.E[f], t0 = G.initialTerrain(f), e0 = G.initialEnt(f); if (T === t0 && E === e0) continue;
    let gone = '', t = '', b = ''; for (let i = 0; i < NN; i += 6) { let v = 0; for (let k = 0; k < 6 && i + k < NN; k++) if (e0[i + k] && !E[i + k]) v |= 1 << k; gone += B64[v]; }
    for (let p = 0; p < NN; p++) { if (T[p] !== t0[p]) t += p.toString(36).padStart(2, '0') + String.fromCharCode(T[p]); if (E[p] && E[p] !== e0[p]) { if (E[p] !== BOULDER) throw Error('存档：没见过的东西 ' + JSON.stringify(ENT[E[p]])); b += p.toString(36).padStart(2, '0'); } }
    D[f] = [gone.replace(/A+$/, ''), t, b];
  }
  o.D = D; return JSON.stringify(o);
}
export function unpack(s) {
  const { D, ...o } = JSON.parse(s), T = [null], E = [null]; for (let f = 1; f <= NF; f++) { T.push(G.initialTerrain(f)); E.push(G.initialEnt(f)); }
  for (const f in D) {
    const [gone, t, b] = D[f], t1 = T[f].slice(), e1 = E[f].slice(); for (let i = 0; i < gone.length; i++) { const v = B64.indexOf(gone[i]); for (let k = 0; k < 6; k++) if (v >> k & 1) e1[i * 6 + k] = 0; }
    for (let i = 0; i < t.length; i += 3) t1[parseInt(t.slice(i, i + 2), 36)] = t.charCodeAt(i + 2); for (let i = 0; i < b.length; i += 2) e1[parseInt(b.slice(i, i + 2), 36)] = BOULDER; T[f] = t1; E[f] = e1;
  }
  return { ...o, T, E, ow: new Set() };
}

export const save = { v: 1, cfg: { m: 2, s: 2, speed: 1, tags: 1 }, ach: {}, seen: {}, auto: null, slots: [null, null, null] };
let loaded = false, loading = null, dirty = false, saving = false, lastAt = 0, timer = null; const touched = new Set(), obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const good = (a) => { try { if (!a?.s || !unpack(a.s).f) return null; return { ...a, cps: obj(a.cps), run: { time: 0, undo: 0, ...obj(a.run) } }; } catch { return null; } };
/** 云档和读档期间的新进度合并：成就、见闻取并集；这次已经动过的存档和设置以玩家为准 */
function merge(o) {
  if (!o || typeof o !== 'object') return; const pet = Math.max(save.ach.pet || 0, +obj(o.ach).pet || 0); Object.assign(save.ach, obj(o.ach)); if (pet) save.ach.pet = pet; const mon = { ...obj(obj(o.seen).mon), ...save.seen.mon }; save.seen = { ...obj(o.seen), ...save.seen, mon };
  if (!touched.has('cfg')) for (const k in save.cfg) if (Number.isFinite(obj(o.cfg)[k])) save.cfg[k] = o.cfg[k]; if (!touched.has('auto')) save.auto = good(o.auto); for (let i = 0; i < 3; i++) if (!touched.has('slot' + i)) save.slots[i] = good(o.slots?.[i]);
}
export const cloud = { get busy() { return !!loading; }, get ok() { return loaded; } };
export function loadCloud(done) {
  if (loaded || loading || typeof dy === 'undefined' || typeof dy.loadArchive !== 'function') return loading;
  return loading = (async () => {
    try {
      const r = await dy.loadArchive(); if (!r?.ok) { console.warn('[save] 读档失败', r?.code, r?.logid); return; }
      if (r.exist && r.data) { try { merge(JSON.parse(r.data)); } catch (e) { console.warn('[save] 云档内容损坏，本次不覆盖', e); return; } }
      loaded = true; if (dirty) queue();
    } catch (e) { console.warn('[save] 读档出错', e); } finally { loading = null; done?.(); }
  })();
}
function queue() { if (loaded && dirty && !saving && timer === null) timer = setTimeout(() => { timer = null; void flush(); }, Math.max(0, 3200 - (Date.now() - lastAt))); }
async function flush() {
  if (!loaded || saving || !dirty) return; saving = true; dirty = false; lastAt = Date.now();
  try { const r = await dy.saveArchive(JSON.stringify(save)); if (!r?.ok) { dirty = true; console.warn('[save] 存档失败', r?.code, r?.logid); } } catch (e) { dirty = true; console.warn('[save] 存档出错', e); }
  lastAt = Date.now(); saving = false; if (dirty) queue();
}
/** 记下改动；key 是玩家主动动过的那一项，之后读到的云档不会盖掉它 */
export function persist(key) { if (key) touched.add(key); dirty = true; queue(); }
