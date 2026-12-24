// 像素素材：图集角色 + 手绘像素 + 程序化石材贴图
import atlasUrl from '../assets/atlas.png';
import atlas from '../assets/atlas.json';
import { PIX, PAL, HUES } from './pixels.js';
let img;
export const loadArt = () => new Promise((ok, no) => { img = new Image(); img.onload = ok; img.onerror = no; img.src = atlasUrl; });
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function recolor(c, hue) {
  const H = HUES[hue]; if (!H) return c;
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height), a = d.data;
  for (let i = 0; i < a.length; i += 4) {
    if (!a[i + 3]) continue; const r = a[i] / 255, g = a[i + 1] / 255, b = a[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b); let l = (mx + mn) / 2; const df = mx - mn;
    if (l < .17) continue; let s = df ? df / (1 - Math.abs(2 * l - 1)) : 0; s = Math.min(1, Math.max(s, .22) * H[1]); l = Math.min(1, l * H[2] + H[3]);
    const h = H[0] / 60, C = (1 - Math.abs(2 * l - 1)) * s, X = C * (1 - Math.abs(h % 2 - 1)), m = l - C / 2, [R, G, B] = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X];
    a[i] = (R + m) * 255; a[i + 1] = (G + m) * 255; a[i + 2] = (B + m) * 255;
  }
  x.putImageData(d, 0, 0); return c;
}
function pixCanvas(id, pal) {
  const P = PIX[id], w = P.d[0].length * (P.m ? 2 : 1), c = mk(w, P.d.length), x = c.getContext('2d'), C = pal || P.c;
  P.d.forEach((row, y) => { const r = P.m ? row + [...row].reverse().join('') : row; [...r].forEach((ch, i) => { if (ch === '.') return; x.fillStyle = '1234'.includes(ch) ? C[+ch - 1] : PAL[ch] || '#f0f'; x.fillRect(i, y, 1, 1); }); });
  return c;
}
// 横排动画条。返回 { c, n, w, h }，每帧 w×h，脚底贴底边
const cache = new Map();
export function sprite(name, hue) {
  const k = name + '|' + (hue || ''); if (cache.has(k)) return cache.get(k);
  let frames = [];
  if (atlas[name]) frames = atlas[name].map(([x, y, w, h]) => { const c = mk(w, h); c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); return c; });
  else { // 手绘怪只有一张，四帧靠压扁和浮动
    const b = pixCanvas(name), fl = name === 'ghost' || name === 'bat' || name === 'shard' || name === 'eye' || name === 'book';
    for (let i = 0; i < 4; i++) { const c = mk(b.width + 2, b.height + 3), x = c.getContext('2d'); x.imageSmoothingEnabled = false; const sq = [0, 1, 2, 1][i]; if (fl) x.drawImage(b, 1, 3 - sq); else x.drawImage(b, 1 - (sq === 2 ? 1 : 0), 3 + sq, b.width + (sq === 2 ? 2 : 0), b.height - sq); frames.push(c); }
  }
  const w = Math.max(...frames.map(f => f.width)), h = Math.max(...frames.map(f => f.height)), c = mk(w * frames.length, h), x = c.getContext('2d');
  frames.forEach((f, i) => x.drawImage(f, i * w + (w - f.width >> 1), h - f.height)); recolor(c, hue);
  const o = { c, n: frames.length, w, h }; cache.set(k, o); return o;
}
const GEM = { a: null, s: ['#1f4fa8', '#3f86e8', '#8fc8ff', '#f0faff'], m: ['#1f7a5a', '#3fc08a', '#98f0c0', '#f0fff4'] };
const KEYC = { y: null, b: ['#1f4fa0', '#3f8ae0', '#9accff', '#ffffff'], r: ['#8a1f2a', '#e04848', '#ff9a8a', '#ffffff'] };
const SW = ['w_rusty_sword', 'w_regular_sword', 'w_duel_sword', 'w_katana', 'w_lavish_sword', 'w_red_gem_sword', 'w_anime_sword', 'w_golden_sword'];
const SHC = [['#5a4a3a', '#8a7a68', '#b8a890', '#fff'], ['#6a6a50', '#a8a480', '#dcd8b0', '#fff'], null, ['#5a4a8a', '#8f7fd0', '#cdc2ff', '#fff'], ['#8a5a1a', '#d09a3a', '#ffd880', '#fff'], ['#3a2f3a', '#5f4f60', '#9a86a0', '#fff'], ['#6a2a4a', '#a84a70', '#e890b0', '#fff'], null];
export function icon(id, ch = 1) {
  const k = 'i:' + id + ':' + ('wWQ'.includes(id) ? ch : ''); if (cache.has(k)) return cache.get(k);
  let c; const at = n => { const s = sprite(n), o = mk(s.w, s.h); o.getContext('2d').drawImage(s.c, 0, 0); return o; };
  if (id in GEM) c = pixCanvas('gem', GEM[id]); else if (id in KEYC) c = pixCanvas('key', KEYC[id]);
  else if (id === 'h') c = at('flask'); else if (id === 'H') c = at('flask_big'); else if (id === 'holy') c = at('flask_holy'); else if (id === '$') c = at('coin');
  else if (id === 'w') c = at(SW[ch - 1]); else if (id === 'W') c = pixCanvas('shield', SHC[ch - 1]);
  else c = pixCanvas({ Q: 'r' + (ch - 1), frost: 'staff', quake: 'scroll', up: 'feather', down: 'feather' }[id] || id);
  if (id === 'down') { const o = mk(c.width, c.height), x = o.getContext('2d'); x.scale(1, -1); x.drawImage(c, 0, -c.height); c = recolor(o, 'violet'); }
  // 裁掉透明边
  const x = c.getContext('2d'), d = x.getImageData(0, 0, c.width, c.height).data; let a = c.width, b = c.height, e = 0, f = 0;
  for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3]) { a = Math.min(a, i); b = Math.min(b, j); e = Math.max(e, i); f = Math.max(f, j); }
  const o = mk(e - a + 1, f - b + 1); o.getContext('2d').drawImage(c, -a, -b); cache.set(k, o); return o;
}
export const iconURL = (id, ch) => icon(id, ch).toDataURL();
export function portraitURL(name, hue, scale = 1) { const s = sprite(name, hue), c = mk(s.w, s.h); c.getContext('2d').drawImage(s.c, 0, 0); return c.toDataURL(); }

// ───────────── 八章石材
export const THEME = [null,
  { floor: ['#74594c', '#836757', '#5c463e'], wall: ['#6e4a3a', '#8a5f48', '#4a3029'], top: '#4a322c', grout: '#33241f', moss: '#a0522d', sky: ['#1a1226', '#5a2f2a', '#c96a3a'], fog: '#3a2226', sun: '#ffb27a', amb: '#6a5a8a', fire: '#ff9440', water: '#3a6f8f' },
  { floor: ['#4b4a50', '#58585c', '#3b3a42'], wall: ['#4d5a4a', '#64735a', '#323b34'], top: '#28302c', grout: '#232826', moss: '#7fa03c', sky: ['#0e1518', '#23402f', '#7f9a4a'], fog: '#1b2a24', sun: '#cfe08a', amb: '#4a7a6a', fire: '#b8ff6a', water: '#5a8f2a' },
  { floor: ['#6d88a4', '#7f9cb8', '#587089'], wall: ['#5f86ae', '#86b0d2', '#3f5f84'], top: '#6487a8', grout: '#3c5674', moss: '#e8f6ff', sky: ['#0d1a36', '#2f5f90', '#a8d8f0'], fog: '#27476a', sun: '#d8f0ff', amb: '#5a86c8', fire: '#ffb45a', water: '#1f6f9f' },
  { floor: ['#5a4f78', '#6a5f8c', '#473d62'], wall: ['#5f4f8a', '#8270b4', '#3d325e'], top: '#2c2448', grout: '#2f2650', moss: '#d8b8ff', sky: ['#120c28', '#43306f', '#c090d8'], fog: '#2a1f4a', sun: '#e8d0ff', amb: '#7a60c0', fire: '#ffb0e0', water: '#5a4fb0' },
  { floor: ['#6a5638', '#7d6643', '#54432b'], wall: ['#7a5c30', '#a37f42', '#503a1e'], top: '#3a2a18', grout: '#38291a', moss: '#e0b050', sky: ['#1a130c', '#5f4220', '#e8b860'], fog: '#3a2a16', sun: '#ffdf9a', amb: '#7a7060', fire: '#ffc050', water: '#3f7f80' },
  { floor: ['#4a3c3c', '#584846', '#382c2e'], wall: ['#4e3a3a', '#6b4e48', '#2e2224'], top: '#221a1c', grout: '#1c1416', moss: '#ff6a20', sky: ['#180808', '#5f1a0c', '#ff7a2a'], fog: '#3a120c', sun: '#ff9a5a', amb: '#7a3f4a', fire: '#ff7a24', water: '#ff5a10' },
  { floor: ['#5c4a44', '#6c5850', '#493a36'], wall: ['#5a3a30', '#7a5040', '#38241f'], top: '#2b1c1a', grout: '#2a1c1a', moss: '#c8a060', sky: ['#0c1220', '#24364f', '#7f9ac0'], fog: '#1c2638', sun: '#ffe2b0', amb: '#5a6a98', fire: '#ffd08a', water: '#2a4a7a' },
  { floor: ['#57504e', '#676060', '#443e3e'], wall: ['#5b5252', '#7c7270', '#383131'], top: '#2a2424', grout: '#2a2424', moss: '#ff8a4a', sky: ['#0c0a10', '#38222a', '#d8683a'], fog: '#261a20', sun: '#ffc49a', amb: '#6a5a7a', fire: '#ff8a3a', water: '#ff5a10' }];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const shade = (h, k) => { const [r, g, b] = hex(h); return `rgb(${Math.min(255, r * k) | 0},${Math.min(255, g * k) | 0},${Math.min(255, b * k) | 0})`; };
export const PX = 16;
export function floorTile(x, X, Y, ch, R) { // 往 2D 上下文画一格 16×16 地砖
  const t = THEME[ch]; x.fillStyle = t.grout; x.fillRect(X, Y, 16, 16);
  const blocks = ch === 7 ? [[0, 0, 16, 4], [0, 4, 16, 4], [0, 8, 16, 4], [0, 12, 16, 4]] : R() < .45 ? [[0, 0, 16, 16]] : R() < .5 ? [[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 8, 8], [8, 8, 8, 8]] : [[0, 0, 16, 8], [0, 8, 9, 8], [9, 8, 7, 8]];
  for (const [a, b, w, h] of blocks) {
    const base = t.floor[R() * 2 | 0], k = .92 + R() * .16; x.fillStyle = shade(base, k); x.fillRect(X + a, Y + b, w - 1, h - 1);
    x.fillStyle = shade(base, k * 1.16); x.fillRect(X + a, Y + b, w - 1, 1); x.fillRect(X + a, Y + b, 1, h - 1);
    x.fillStyle = shade(t.floor[2], .95); x.fillRect(X + a, Y + b + h - 2, w - 1, 1);
    for (let i = 0; i < w * h / 22; i++) { x.fillStyle = shade(base, k * (R() < .5 ? .84 : 1.12)); x.fillRect(X + a + 1 + R() * (w - 3) | 0, Y + b + 1 + R() * (h - 3) | 0, R() < .3 ? 2 : 1, 1); }
  }
  if (R() < .16) { x.fillStyle = shade(t.floor[2], .62); let a = 3 + R() * 9 | 0, b = 2; for (let i = 0; i < 9; i++) { x.fillRect(X + a, Y + b, 1, 1); a = Math.max(1, Math.min(14, a + (R() * 3 | 0) - 1)); b++; } }
  if (R() < .14) { x.fillStyle = t.moss; x.globalAlpha = .5; for (let i = 0; i < 8; i++) x.fillRect(X + R() * 15 | 0, Y + R() * 15 | 0, 1 + (R() * 2 | 0), 1); x.globalAlpha = 1; }
}
// 墙面图集：4 列侧面 + 4 列顶面，每块 16×24 / 16×16
export function wallAtlas(ch) {
  const t = THEME[ch], c = mk(128, 32), x = c.getContext('2d'), R = rng(ch * 977);
  for (let v = 0; v < 4; v++) {
    const X = v * 16; x.fillStyle = t.grout; x.fillRect(X, 0, 16, 32);
    if (ch === 7) { // 书架
      for (let r = 0; r < 4; r++) { let a = 1; const Y = r * 8; x.fillStyle = shade(t.wall[1], 1); x.fillRect(X, Y + 7, 16, 1); x.fillStyle = shade(t.wall[2], .7); x.fillRect(X, Y, 16, 7); while (a < 15) { const w = 1 + (R() * 2 | 0) + (R() < .3 ? 1 : 0), h = 4 + (R() * 3 | 0); if (R() < .9) { x.fillStyle = ['#a8483c', '#4f7a5a', '#4a5f9a', '#c89a48', '#7a4a8a', '#8a6a4a'][R() * 6 | 0]; x.fillRect(X + a, Y + 7 - h, w, h); x.fillStyle = 'rgba(255,240,200,.35)'; x.fillRect(X + a, Y + 7 - h + 1, w, 1); } a += w + (R() < .2 ? 1 : 0); } }
      x.fillStyle = shade(t.wall[0], 1); x.fillRect(X, 0, 1, 32); x.fillRect(X + 15, 0, 1, 32);
    } else for (let r = 0; r < 6; r++) {
      const Y = r * 5 + 1, off = (r & 1) * 4 + (v & 1) * 2; for (let b = -1; b < 3; b++) { const a = b * 8 + off, k = .85 + R() * .3 - r * .03, base = t.wall[R() < .3 ? 1 : 0]; const L = Math.max(0, a), W = Math.min(16, a + 7) - L; if (W <= 0) continue; x.fillStyle = shade(base, k); x.fillRect(X + L, Y, W, 4); x.fillStyle = shade(base, k * 1.25); x.fillRect(X + L, Y, W, 1); x.fillStyle = shade(t.wall[2], k); x.fillRect(X + L, Y + 3, W, 1); if (R() < .25) { x.fillStyle = shade(t.wall[2], .8); x.fillRect(X + L + 1 + (R() * Math.max(1, W - 2) | 0), Y + 1, 1, 2); } }
    }
    if (ch === 3) { x.fillStyle = '#eaf8ff'; for (let i = 0; i < 16; i++) { const h = 1 + (R() * 4 | 0); x.fillRect(X + i, 0, 1, h); } }
    if (ch === 2 || ch === 1) { x.fillStyle = t.moss; x.globalAlpha = .7; for (let i = 0; i < 16; i++) if (R() < .5) x.fillRect(X + i, 0, 1, 1 + (R() * (ch === 2 ? 6 : 3) | 0)); x.globalAlpha = 1; }
    if (ch === 6 && v === 2) { x.fillStyle = '#ff7a20'; for (let y = 3, a = 8; y < 28; y++) { x.fillRect(X + a, y, 1, 1); if (R() < .5) a += R() < .5 ? 1 : -1; } }
    if (ch === 5 && v === 1) { x.strokeStyle = '#d8a848'; x.lineWidth = 2; x.beginPath(); x.arc(X + 8, 14, 5, 0, 7); x.stroke(); x.fillStyle = '#d8a848'; x.fillRect(X + 7, 13, 2, 2); }
    if (ch === 4 && v === 3) { x.fillStyle = '#e0b860'; x.fillRect(X + 3, 6, 10, 15); x.fillStyle = '#b8a8f0'; x.fillRect(X + 4, 7, 8, 13); x.fillStyle = '#f0ecff'; for (let i = 0; i < 6; i++) x.fillRect(X + 5 + i, 16 - i, 1, 2); }
    const T = 64 + v * 16; x.fillStyle = shade(t.top, 1); x.fillRect(T, 0, 16, 16); for (let i = 0; i < 12; i++) { x.fillStyle = shade(t.top, R() < .5 ? .8 : 1.25); x.fillRect(T + R() * 14 | 0, R() * 14 | 0, 1 + (R() * 3 | 0), 1); }
  }
  return c;
}
// 门、栅、机关面板：画在 16×16（或 16×20）小画布上
export function panel(kind, ch) {
  const k = 'p:' + kind + ch; if (cache.has(k)) return cache.get(k); const c = mk(16, 20), x = c.getContext('2d'), f = (a, b, w, h, s) => { x.fillStyle = s; x.fillRect(a, b, w, h); };
  if (kind[0] === 'D') { const [a, b, d, g] = { y: ['#8a5a1c', '#c8892c', '#5a3710', '#ffd860'], b: ['#24508a', '#3f7fc8', '#16305a', '#a8dcff'], r: ['#8a2430', '#c84048', '#5a1420', '#ffb0a0'] }[kind[1]]; f(0, 0, 16, 20, '#1b1622'); f(1, 1, 14, 18, a); for (let i = 0; i < 4; i++) f(1 + i * 4 - (i > 1 ? 1 : 0), 1, 3, 18, i & 1 ? b : a); f(1, 4, 14, 2, d); f(1, 14, 14, 2, d); f(2, 4, 1, 1, g); f(13, 4, 1, 1, g); f(2, 14, 1, 1, g); f(13, 14, 1, 1, g); f(6, 7, 4, 6, '#1b1622'); f(6, 8, 4, 4, g); f(7, 9, 2, 1, '#1b1622'); f(7, 10, 1, 2, '#1b1622'); f(8, 10, 1, 2, '#1b1622'); }
  if (kind === 'G') { x.clearRect(0, 0, 16, 20); f(0, 0, 16, 2, '#3a3646'); for (let i = 0; i < 4; i++) { f(1 + i * 4, 0, 3, 20, '#1b1622'); f(1 + i * 4, 1, 2, 18, '#8a88a0'); f(1 + i * 4, 1, 1, 18, '#c8c6dc'); } f(0, 6, 16, 2, '#5a586e'); f(0, 13, 16, 2, '#5a586e'); f(6, 8, 4, 5, '#1b1622'); f(7, 9, 2, 3, '#ff9a4a'); }
  cache.set(k, c); return c;
}
