// 整页界面的排版：一页由若干条目组成，从上往下排，排不下就拖动。measure 和 draw 用同一段代码，绘制和点按不会错位。
import { C } from './hud.js';

export function lay(hud, list, x, y0, w, want, done, top = -1e9, bot = 1e9) {
  let y = y0; const G = 14, act = (o) => () => (o.fn ? o.fn() : done?.(o.v));
  list.forEach((it, n) => {
    if (!it) return; const draw = want && y < bot && y > top - 1600, id = (i) => `${n}:${i}`;
    if (it.p !== undefined) { y += hud.para(it.p, x, y, w, it.size || 29, { color: it.color || C.ink, align: it.align }, draw) + G; return; }
    if (it.h !== undefined) { if (draw) hud.text(it.h, x, y + 22, 30, { color: C.gold }); y += 44 + 4; return; }
    if (it.big) { if (draw) hud.text(it.big, x + w / 2, y + 56, 88, { color: C.gold, align: 'center' }); y += 112 + G; return; }
    if (it.btns) { for (const [i, b] of it.btns.entries()) { const h = b.sub ? 104 : 88; if (draw) hud.button(id(i), x, y, w, h, act(b), { label: b.n, sub: b.sub, key: b.k, on: !b.off, align: it.center ? 'center' : 'left' }); y += h + G; } y += 4; return; }
    if (it.grid) { const c = it.cols || 3, cw = (w - (c - 1) * 12) / c, h = it.ch || 104; it.grid.forEach((b, i) => { const Y = y + (i / c | 0) * (h + 12); if (draw && Y < bot && Y + h > top) hud.button(id(i), x + (i % c) * (cw + 12), y + (i / c | 0) * (h + 12), cw, h, act(b), { label: b.n, sub: b.sub, key: b.k, on: !b.off, size: 28 }); }); y += Math.ceil(it.grid.length / c) * (h + 12) + 4; return; }
    if (it.stats) { const c = it.cols || 4, cw = (w - (c - 1) * 8) / c; it.stats.forEach(([a, b], i) => { if (!draw) return; const X = x + (i % c) * (cw + 8), Y = y + (i / c | 0) * 92; hud.box(X, Y, cw, 84, C.bg2, null, 6); hud.text(a, X + cw / 2, Y + 25, 24, { color: C.dim, align: 'center' }); hud.text(String(b), X + cw / 2, Y + 58, 32, { align: 'center', max: cw - 10 }); }); y += Math.ceil(it.stats.length / c) * 92 + G; return; }
    if (it.head) { const m = it.pic; if (draw) { if (m) hud.pic(m.c, x + 52, y + 52, 100, m.w, m.h); hud.text(it.head, x + 122, y + 30, 36, { max: w - 126 }); hud.text(it.sub, x + 122, y + 76, 32, { color: it.color, max: w - 126 }); } y += 108 + G; return; }
    if (it.seg) { const o = it.seg, bw = Math.min(96, (w - 210) / o.length - 8); if (draw) { hud.text(it.n, x, y + 44, 31, { max: w - o.length * (bw + 8) - 10 }); o.forEach(([v, t], i) => hud.button(id(i), x + w - (o.length - i) * (bw + 8) + 8, y, bw, 88, () => it.fn(v), { label: t, size: 27, key: it.v === v })); } y += 88 + G; return; }
    // 列表行：图、标题、说明、右边的数或按钮
    const bw = 104, right = (it.acts?.length || 0) * (bw + 10), tx = x + (it.pic ? 82 : 0), tw = w - (tx - x) - Math.max(right, it.r ? 130 : 0) - 8, sh = it.sub ? hud.para(it.sub, tx, 0, tw, 24, { lh: 1.4 }, false) : 0, h = Math.max(it.pic ? 84 : 64, 44 + sh + 18, right ? 104 : 0);
    if (draw) { const g = hud.g; g.save(); if (it.dimmed) g.globalAlpha *= 0.5; if (it.pic) hud.pic(it.pic.c, x + 36, y + h / 2, 64, it.pic.w, it.pic.h); const ty = y + (h - (40 + sh)) / 2; hud.text(it.n, tx, ty + 20, 31, { max: tw }); if (it.sub) hud.para(it.sub, tx, ty + 42, tw, 24, { lh: 1.4, color: C.dim }); if (it.r) hud.text(it.r, x + w - 6, y + h / 2, 34, { color: it.rc, align: 'right', max: 124 }); g.restore(); (it.acts || []).forEach((b, i) => hud.button(id(i), x + w - (it.acts.length - i) * (bw + 10) + 10, y + (h - 88) / 2, bw, 88, act(b), { label: b.n, size: 29, on: !b.off, key: b.k })); if (it.fn) hud.hit(id('r'), x, y, w - right, h, it.fn, 60); g.fillStyle = 'rgba(240,192,112,.16)'; g.fillRect(x, y + h + 5, w, 2); }
    y += h + 12;
  });
  return y - y0;
}
