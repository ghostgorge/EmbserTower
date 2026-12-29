// 播放离线录好的音乐和音效。平台的音频节点只保证 gain.value 和基本播放，所以淡入淡出每帧自己算，暂停就是停掉、回来从原位接上。
// 接口照着 src/audio.js：play(名字, 延迟秒)、music(编号)、stopMusic()。
import MAP from './audio-map.js';
export const TITLE = 0, BOSS = 9, DAWN = 10; const LEVEL = [0, 0.45, 1, 1.5];
let ctx = null, mBus, sBus, want = -1, cur = null, held = false, keep = null, at0 = null, sfx = null, off = 0, vol = { m: 1, s: 1 }, fade = []; const buf = new Map();
const fetchBuf = (url) => fetch(url).then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => { const p = ctx.decodeAudioData(b, ok, no); p?.catch?.(() => { /* 走回调 */ }); }));
const wake = () => { try { ctx.resume?.()?.catch?.(() => { /* 等第一次点按 */ }); } catch { /* 没有就算了 */ } };
export function start() {
  if (!ctx) {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ctx = new A(); } catch (e) { console.warn('[audio] 不可用', e); return; }
    mBus = ctx.createGain(); sBus = ctx.createGain(); mBus.connect(ctx.destination); sBus.connect(ctx.destination); mBus.gain.value = vol.m; sBus.gain.value = vol.s;
    fetchBuf('assets/sfx.mp3').then((b) => { try { const d = b.getChannelData(0), n = Math.min(d.length, b.sampleRate * 0.25); let i = 0; while (i < n && Math.abs(d[i]) < 0.3) i++; if (i < n) off = i / b.sampleRate - MAP.mark; } catch { /* 读不到采样就按没有延迟算 */ } sfx = b; }).catch((e) => console.warn('[audio] 音效加载失败', e?.message || e)); load();
  }
  if (!held) wake();
}
function load() {
  if (!ctx || want < 0) return; const i = want; if (buf.has(i)) { begin(); return; }
  buf.set(i, null); fetchBuf(`${i === 1 ? '' : 'detail/'}assets/m${i}.mp3`).then((b) => { buf.set(i, b); for (const k of buf.keys()) if (k !== want && k !== i && k !== keep) buf.delete(k); if (want === i) begin(); }).catch((e) => { buf.delete(i); console.warn('[audio] 音乐加载失败', i, e?.message || e); });
}
function begin() {
  const b = buf.get(want); if (!b || held || cur?.i === want) return; const len = MAP.music[want], src = ctx.createBufferSource(), g = ctx.createGain(), at = at0?.i === want ? at0.at % len : 0, t = ctx.currentTime + 0.03; at0 = null; if (cur) fade.push(cur);
  src.buffer = b; src.loop = true; src.loopStart = MAP.pad; src.loopEnd = MAP.pad + len; src.connect(g); g.connect(mBus); g.gain.value = 0; src.start(t, MAP.pad + at); cur = { i: want, src, g, v: 0, t0: t - at };
}
const kill = (x) => { try { x.src.stop(); x.src.disconnect(); x.g.disconnect(); } catch { /* 已停 */ } };
export function music(i) { if (i === want) return; keep = want; want = i; at0 = null; load(); }
export function stopMusic() { want = -1; if (cur) { fade.push(cur); cur = null; } }
export function setVol(m, s) { vol = { m: LEVEL[m] ?? 1, s: LEVEL[s] ?? 1 }; if (ctx) { mBus.gain.value = vol.m; sBus.gain.value = vol.s; } }
export function tick(dt) {
  if (!ctx || held) return; if (cur && cur.v < 1) { cur.v = Math.min(1, cur.v + dt * 2.5); cur.g.gain.value = cur.v; }
  if (fade.length) fade = fade.filter((x) => { x.v = Math.max(0, x.v - dt * 2.5); x.g.gain.value = x.v; if (x.v > 0) return true; kill(x); return false; });
}
export function pause(p) { if (held === p) return; held = p; if (!ctx) return; if (p) { fade.forEach(kill); fade = []; if (cur) { kill(cur); at0 = { i: cur.i, at: Math.max(0, ctx.currentTime - cur.t0) }; cur = null; } } else { wake(); load(); } }
export function play(n, delay = 0) { if (!ctx || held || !sfx || !vol.s) return; const v = MAP.sfx[n]; if (!v) return; const [a, d] = v[Math.random() * v.length | 0], s = ctx.createBufferSource(); s.buffer = sfx; s.connect(sBus); s.start(ctx.currentTime + delay, Math.max(0, a + off), d); }
