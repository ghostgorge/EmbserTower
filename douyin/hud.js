// 界面层：画在独立画布上，作为一张贴图叠在 3D 画面上面。按钮的绘制和命中用同一份矩形。
// 坐标系：宽固定 720，高按屏幕比例。
import * as THREE from 'three';

export const F = { serif: 'serif' };
export const C = { ink: '#f4e9d8', dim: '#b7a894', gold: '#f0c070', red: '#ff8a72', green: '#a6f0a0', line: 'rgba(240,192,112,.42)', bg: 'rgba(22,16,26,.88)', bg2: 'rgba(255,236,200,.08)', key: '#8a4a24', keyLine: '#d88a4a', solid: '#1a1320' };
const ICON = {
  undo: 'M9 14 4 9l5-5 M4 9h10a6 6 0 0 1 0 12h-3', hint: 'M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2 0-5 1-8z', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14', menu: 'M4 7h16M4 12h16M4 17h16', bag: 'M6 9h12l1.5 11h-15zM9 9a3 3 0 0 1 6 0',
};
const NO_HEAD = '，。、；：？！…」』）—”.,!?)', paths = new Map();
/** 只认 M L H V C A(圆弧按端点画) Z 的小型路径解析，平台不一定有 Path2D(字符串) */
function trace(g, d) {
  let x = 0, y = 0, sx = 0, sy = 0; const t = paths.get(d) || paths.set(d, d.match(/[a-zA-Z]|-?\d*\.?\d+/g)).get(d); let i = 0, c = '';
  const n = () => +t[i++];
  while (i < t.length) {
    if (/[a-zA-Z]/.test(t[i])) c = t[i++]; const r = c === c.toLowerCase(), ox = r ? x : 0, oy = r ? y : 0;
    switch (c.toUpperCase()) {
      case 'M': x = ox + n(); y = oy + n(); sx = x; sy = y; g.moveTo(x, y); c = r ? 'l' : 'L'; break;
      case 'L': x = ox + n(); y = oy + n(); g.lineTo(x, y); break;
      case 'H': x = ox + n(); g.lineTo(x, y); break; case 'V': y = oy + n(); g.lineTo(x, y); break;
      case 'C': { const a = [n(), n(), n(), n(), n(), n()]; g.bezierCurveTo(ox + a[0], oy + a[1], ox + a[2], oy + a[3], ox + a[4], oy + a[5]); x = ox + a[4]; y = oy + a[5]; break; }
      case 'A': { const R = n(); n(); n(); const large = n(), sw = n(), ex = ox + n(), ey = oy + n(), dx = ex - x, dy = ey - y, q = Math.hypot(dx, dy), rr = Math.max(R, q / 2), h = Math.sqrt(Math.max(0, rr * rr - q * q / 4)), k = large !== sw ? 1 : -1, ax = (x + ex) / 2 - k * h * dy / q, ay = (y + ey) / 2 + k * h * dx / q; g.arc(ax, ay, rr, Math.atan2(y - ay, x - ax), Math.atan2(ey - ay, ex - ax), !sw); x = ex; y = ey; break; }
      case 'Z': g.closePath(); x = sx; y = sy; break; default: return;
    }
  }
}

export class Hud {
  constructor(renderer) {
    this.renderer = renderer; this.c = document.createElement('canvas'); this.g = this.c.getContext('2d'); this.hits = []; this.dirty = true; this.down = null; this.snap = null; this.where = 'feed'; this.wraps = new Map();
    this.mat = new THREE.ShaderMaterial({ name: 'hud', transparent: true, depthTest: false, depthWrite: false, toneMapped: false, premultipliedAlpha: true, uniforms: { map: { value: null } },
      vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; varying vec2 v; uniform sampler2D map; void main(){ gl_FragColor = texture2D(map, v); }' });
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat); m.frustumCulled = false; this.scene.add(m); this.resize();
  }
  resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), r = Math.min(2, Math.max(1, devicePixelRatio || 1)); this.w = w; this.h = h; this.S = w / 720; this.H = h / this.S; this.k = this.S * r;
    const cw = Math.round(w * r), ch = Math.round(h * r);
    if (this.c.width !== cw || this.c.height !== ch || !this.tex) {
      this.c.width = cw; this.c.height = ch; this.tex?.dispose();
      const t = this.tex = new THREE.CanvasTexture(this.c); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.premultiplyAlpha = true; this.mat.uniforms.map.value = t;
    }
    this.layout();
  }
  /** 安全区换算到 720 坐标；拿不到快照时用官方给的对称保守留边 */
  layout() {
    const s = this.snap?.safeArea, S = this.S, d = this.where === 'detail', side = d ? 0.12 : 0.2;
    this.safe = s ? { l: Math.max(0, s.left / S), t: Math.max(0, s.top / S), r: Math.min(720, s.right / S), b: Math.min(this.H, s.bottom / S) } : { l: 720 * side, t: this.H * 0.15, r: 720 * (1 - side), b: this.H * (d ? 0.9 : 0.75) };
    if (d) this.safe.b = Math.min(this.safe.b, this.H - 84 / S);          // 平台的音乐键在右下角，但不在避让区里
    this.avoid = (this.snap?.avoidAreas || []).map((a) => ({ l: a.left / S, t: a.top / S, r: a.right / S, b: a.bottom / S })); this.dirty = true;
  }
  /** 这一段高度里，左右对称、不碰平台控件的最宽范围 */
  band(y0, y1, gap = 16) {
    let l = Math.max(16, this.safe.l), r = Math.min(704, this.safe.r);
    for (const a of this.avoid) { if (a.b + gap <= y0 || a.t - gap >= y1) continue; if (a.r + gap <= 360) l = Math.max(l, a.r + gap); else if (a.l - gap >= 360) r = Math.min(r, a.l - gap); }
    const half = Math.max(0, Math.min(360 - l, r - 360)); return { l: 360 - half, r: 360 + half, w: half * 2 };
  }
  free(px, py) { const x = px / this.S, y = py / this.S, s = this.safe; return x >= s.l && x <= s.r && y >= s.t && y <= s.b && !this.avoid.some((a) => x >= a.l && x <= a.r && y >= a.t && y <= a.b); }
  begin() { const { g } = this; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.c.width, this.c.height); g.setTransform(this.k, 0, 0, this.k, 0, 0); g.globalAlpha = 1; g.imageSmoothingEnabled = false; this.hits = []; }
  end() { this.tex.needsUpdate = true; this.dirty = false; }
  hit(id, x, y, w, h, fn, min = 88) { const mw = Math.max(min, w), mh = Math.max(min, h); this.hits.push({ id, x: x - (mw - w) / 2, y: y - (mh - h) / 2, w: mw, h: mh, fn }); }
  /** 先看是不是真的点在框里，再看放大过的热区 */
  at(px, py) { const x = px / this.S, y = py / this.S; for (let i = this.hits.length - 1; i >= 0; i--) { const b = this.hits[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }

  rr(x, y, w, h, r) { const { g } = this; r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  box(x, y, w, h, fill, line, r = 8, lw = 2) { this.rr(x, y, w, h, r); if (fill) { this.g.fillStyle = fill; this.g.fill(); } if (line) { this.g.strokeStyle = line; this.g.lineWidth = lw; this.g.stroke(); } }
  font(size) { return `${Math.round(size)}px ${F.serif}`; }
  measure(s, size) { this.g.font = this.font(size); return this.g.measureText(s).width; }
  /** 单行文字：放不下就等比缩小 */
  text(s, x, y, size, { color = C.ink, align = 'left', max = 0, stroke = 0, line = 'rgba(16,8,20,.92)', alpha = 1 } = {}) {
    const { g } = this; g.save(); g.globalAlpha *= alpha; g.textAlign = align; g.textBaseline = 'middle'; g.font = this.font(size);
    if (max) { const w = g.measureText(s).width; if (w > max) g.font = this.font(Math.floor(size * max / w)); }
    if (stroke) { g.lineJoin = 'round'; g.miterLimit = 2; g.lineWidth = stroke; g.strokeStyle = line; g.strokeText(s, x, y); }
    g.fillStyle = color; g.fillText(s, x, y); g.restore();
  }
  /** 按宽度折行，标点不放行首 */
  wrap(s, size, w) {
    const k = `${F.serif}|${size}|${Math.round(w)}|${s}`, hit = this.wraps.get(k); if (hit) return hit; if (this.wraps.size > 400) this.wraps.clear(); this.g.font = this.font(size); const out = [];
    for (const para of String(s).split('\n')) { let line = '', lw = 0; for (const ch of para) { const cw = this.g.measureText(ch).width; if (lw + cw > w && line && !NO_HEAD.includes(ch)) { out.push(line); line = ''; lw = 0; } line += ch; lw += cw; } out.push(line); }
    this.wraps.set(k, out); return out;
  }
  /** 折行文字，返回高度；y 是第一行的顶 */
  para(s, x, y, w, size, { lh = 1.55, ...o } = {}, draw = true) { const L = this.wrap(s, size, w); if (draw) L.forEach((t, i) => this.text(t, o.align === 'center' ? x + w / 2 : x, y + (i + 0.5) * size * lh, size, o)); return L.length * size * lh; }
  icon(k, x, y, size, color = C.gold) { const { g } = this; g.save(); g.translate(x - size / 2, y - size / 2); g.scale(size / 24, size / 24); g.strokeStyle = color; g.lineWidth = 1.9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); trace(g, ICON[k]); g.stroke(); g.restore(); }
  /** 像素图居中放进方框；sw、sh 只取第一帧 */
  pic(c, cx, cy, box, sw = c.width, sh = c.height) { const k = Math.min(box / sw, box / sh); this.g.drawImage(c, 0, 0, sw, sh, cx - sw * k / 2, cy - sh * k / 2, sw * k, sh * k); }
  button(id, x, y, w, h, fn, { label = '', sub = '', size = 32, key = false, on = true, align = 'center', fill } = {}) {
    if (on) this.hit(id, x, y, w, h, fn); const o = this.down === id && on ? 3 : 0, { g } = this; g.save(); if (!on) g.globalAlpha *= 0.4;
    this.box(x, y + o, w, h, fill || (key ? C.key : 'rgba(46,34,48,.94)'), key ? C.keyLine : C.line); const tx = align === 'center' ? x + w / 2 : x + 26, m = w - (align === 'center' ? 20 : 48);
    if (sub) { this.text(label, tx, y + o + h * 0.36, size, { align, max: m }); this.text(sub, tx, y + o + h * 0.72, 24, { align, max: m, color: key ? '#f0d8b8' : C.dim }); } else this.text(label, tx, y + o + h / 2 + 1, size, { align, max: m }); g.restore();
  }
  render() { const r = this.renderer, a = r.autoClear; r.autoClear = false; r.setRenderTarget(null); r.render(this.scene, this.cam); r.autoClear = a; }
}
