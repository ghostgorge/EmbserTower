// 跟着 3D 画面动的字和点：怪物脚下的伤害、飘字、提示路线、横幅。每个是一张小贴图，不用每帧重传整张界面。
import * as THREE from 'three';
import { N } from '../src/engine.js';
import { F } from './hud.js';
const cx = (p) => p % N - 5, cz = (p) => (p / N | 0) - 5, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), ease = (t) => t * t * (3 - 2 * t), K = 48;

export class Marks {
  constructor(renderer) {
    this.r = renderer; this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(0, 1, 0, 1, 0.1, 10); this.geo = new THREE.PlaneGeometry(1, 1); this.pool = []; this.n = 0; this.tex = new Map(); this.font = '';
    this.dotT = this.make(64, 64, (g) => { g.beginPath(); g.arc(32, 32, 24, 0, 7); g.fillStyle = '#ffe49a'; g.fill(); g.lineWidth = 9; g.strokeStyle = 'rgba(30,14,10,.9)'; g.stroke(); });
    this.ringT = this.make(128, 128, (g) => { for (const [c, w] of [['rgba(30,14,10,.85)', 16], ['#ffe49a', 8]]) { g.beginPath(); g.arc(64, 64, 52, 0, 7); g.lineWidth = w; g.strokeStyle = c; g.stroke(); } });
  }
  make(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; }
  text(s, color) {
    if (this.font !== F.serif) { this.font = F.serif; for (const o of this.tex.values()) o.t.dispose(); this.tex.clear(); }
    const k = color + s; let o = this.tex.get(k); if (o) { this.tex.delete(k); this.tex.set(k, o); return o; }
    if (this.tex.size > 90) { const [a, b] = this.tex.entries().next().value; b.t.dispose(); this.tex.delete(a); }
    const m = (this.mg ||= document.createElement('canvas').getContext('2d')); m.font = `${K}px ${F.serif}`; const w = Math.ceil(m.measureText(s).width) + 20, h = 70;
    o = { w, h, t: this.make(w, h, (g) => { g.font = `${K}px ${F.serif}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = 'rgba(16,8,20,.92)'; g.strokeText(s, w / 2, h / 2); g.fillStyle = color; g.fillText(s, w / 2, h / 2); }) }; this.tex.set(k, o); return o;
  }
  quad(t, x, y, w, h, a = 1) { let m = this.pool[this.n]; if (!m) { m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide })); m.frustumCulled = false; this.pool.push(m); this.scene.add(m); } if (m.material.map !== t) { const had = !!m.material.map; m.material.map = t; if (!had) m.material.needsUpdate = true; } m.material.opacity = a; m.position.set(x, y, -1); m.scale.set(w, -h, 1); m.renderOrder = this.n++; m.visible = true; }
  put(s, x, y, color, px, a = 1) { const o = this.text(s, color), k = px / K; this.quad(o.t, x, y, o.w * k, o.h * k, a); }
  /** 接在 Stage.render 之后：代替网页版的第二块画布 */
  draw(st, dt) {
    this.n = 0; this.cam.right = st.w; this.cam.bottom = st.h; this.cam.updateProjectionMatrix();
    if (st.fade >= 0.3) {
      const [a] = st.proj(0, 0, 0), [b] = st.proj(1, 0, 0), u = Math.abs(b - a);
      if (st.route?.length) { const R = st.route, n = R.length, P = R.map((p) => st.proj(cx(p), 0.03, cz(p))); P.forEach(([X, Y], i) => { if (i < n - 1) this.quad(this.dotT, X, Y, u * 0.24, u * 0.24, 0.55 + 0.45 * Math.max(0, Math.cos((i - st.time * 7) * 0.9))); }); const [X, Y] = P[n - 1], k = u * 1.1 * (1 + Math.sin(st.time * 5) * 0.08); this.quad(this.ringT, X, Y, k, k * Math.sin(st.pitch)); }
      for (const g of st.tags || []) { if (!st.ent[g.p] || st.ent[g.p].userData.dying) continue; const [X, Y] = st.proj(cx(g.p), 0, cz(g.p) + 0.42), k = clamp(u * 0.34, 11, 26); this.put(g.s, X, Y, g.c, k); if (g.sub) this.put(g.sub, X, Y - k, '#ffd98a', k * 0.72); }
    }
    for (const f of [...st.floats]) { f.t += dt * st.speed ** 0.5; const k = f.t / f.d; if (k >= 1) { st.floats.splice(st.floats.indexOf(f), 1); continue; } const [X, Y] = st.proj(f.x, f.y + ease(Math.min(1, k * 1.6)) * 0.8, f.z), pop = k < 0.12 ? 1.5 - k / 0.12 * 0.5 : 1; this.put(f.s, X, Y, f.c, clamp(st.w * 0.045, 15, 30) * f.k * pop, k > 0.65 ? (1 - k) / 0.35 : 1); }
    const B = st.banner; if (B) { B.t += dt; const k = B.t / 2.4; if (k >= 1) st.banner = null; else { const al = k < 0.18 ? k / 0.18 : k > 0.78 ? (1 - k) / 0.22 : 1, y = B.y || st.h * 0.36, s = Math.min(st.w * 0.1, st.w * 0.86 / Math.max(4, B.a.length)); this.put(B.a, st.w / 2, y, '#ffe9c4', s, al); if (B.b) this.put(B.b, st.w / 2, y + s * 1.05, '#f0c070', s * 0.46, al); } }
    for (let i = this.n; i < this.pool.length; i++) this.pool[i].visible = false; if (!this.n) return;
    const r = this.r, a = r.autoClear; r.autoClear = false; r.setRenderTarget(null); r.render(this.scene, this.cam); r.autoClear = a;
  }
}
