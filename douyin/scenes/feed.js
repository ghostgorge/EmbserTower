// 推荐页：刷到就在玩真正的第二层。只用单击：点哪走哪，点怪就打。上到三层后引去详情。
import * as G from '../../src/engine.js';
import { INFO } from '../../src/engine.js';
import { hint, route } from '../../src/hint.js';
import { icon } from '../../src/art.js';
import { createPlay } from '../play.js';
import { C } from '../hud.js';
const { N, NN } = G;

export function createFeed(app) {
  const { hud, A } = app, stage = app.makeStage(); let msg = null, idle = 0, busy = false, busyAt = 0, ripple = null, alive = false, moved = false;
  const say = (t, sec = 2.6) => { msg = { t, e: sec }; hud.dirty = true; };
  const P = createPlay(stage, {
    live: () => alive, say, changed: () => { hud.dirty = true; focus(); },
    guard: (ev) => { const f = ev.find((e) => e.t === 'floor'); if (f && f.to !== 2 && f.to !== 3) { say(f.to < 2 ? '楼下没什么了，往上走' : '再往上，点下面的按钮继续'); return false; } return true; },
    blocked: (b) => { const t = { gate: '这扇门还开不了', vine: '荆棘挡路，得有火', crack: '墙上有裂缝，得有锤子', boulder: '石头太沉，推不动' }[b.why]; if (t) { A.play('no'); say(t); } return !!t; },
    floor: async () => { stage.banner = { a: INFO[P.S.f].name, b: `${P.S.f}F`, t: 0, y: bannerY() }; },
  });
  const bannerY = () => (hud.safe.t + 330) * hud.S, focus = () => { if (P.S) stage.focusP = P.S.p; };
  function fresh() { const S = G.newGame(1); G.fallToPrison(S); S.inert = -1; G.talk(S, 'raven1'); S.p = 5 * N + 3; S.dir = 1; P.hist = []; P.show(S); stage.zoom = stage.zoomT = 1.7; focus(); stage.look.set(S.p % N - 5, 0.5, (S.p / N | 0) - 5); stage.fade = 1; }
  /** 点在墙上或走不到的地方，就去离它最近、走得到的那格 */
  function go(p) {
    if (P.walk(p)) return true; const S = P.S, r = p / N | 0, c = p % N, o = []; for (let q = 0; q < NN; q++) { const d = Math.hypot((q / N | 0) - r, q % N - c); if (d > 0 && d < 2.9 && q !== S.p) o.push([d, q]); } o.sort((a, b) => a[0] - b[0]);
    for (const [, q] of o) { const w = route(S, q); if (w && !(G.ENT[S.E[S.f][q]]?.t === 'mon')) return P.walk(q); } return false;
  }
  return {
    P, get stage() { return stage; }, get played() { return moved ? P.S : null; },
    mount() { alive = true; busy = false; ripple = null; if (!P.S) fresh(); this.layout(); A.music(1); },
    unmount() { alive = false; P.path = []; },
    layout() { const { safe, S, H } = hud; stage.setSafe(0, (safe.t + 170) * S, 0, (H - safe.b + 60) * S); },
    leave() { if (busy && performance.now() - busyAt < 2500) return; busy = true; busyAt = performance.now(); try { const p = dy.enterDetail?.(); p?.then?.(() => { busy = false; }, () => { busy = false; }); } catch (e) { busy = false; console.warn('[feed] 进入详情失败', e); } },
    update(dt) {
      if (msg && (msg.e -= dt) <= 0) { msg = null; hud.dirty = true; } if (ripple && (ripple.t += dt) > 0.4) ripple = null; if (ripple) hud.dirty = true;
      idle += dt; if (idle > (moved ? 5 : 1.2) && !P.busy && !stage.route) { idle = 0; const h = hint(P.S), R = G.clone(P.S), o = []; for (const d of h.path.slice(0, 24)) { if (d > 3) break; const ev = G.step(R, d); for (const e of ev) if (e.t === 'move') o.push(e.to); else if (e.p != null) o.push(e.p); if (R.f !== P.S.f) break; } if (o.length) stage.route = o; }
    },
    draw() {
      const { safe, g } = hud, S = P.S, t = safe.t, b = hud.band(t, t + 170), k = Math.min(1, b.w / 432);
      hud.text('烬塔', 360, t + 50, 92 * k, { align: 'center', color: '#ffe9c4', stroke: 14 }); hud.text(`${S.f}F ${INFO[S.f].name}`, 360, t + 116, 27, { align: 'center', color: C.gold, stroke: 8, max: b.w });
      const y = t + 146, w = b.w, items = [['h', S.hp], ['a', S.atk], ['s', S.def], ['y', S.ky]]; hud.box(360 - w / 2, y, w, 58, C.bg, C.line);
      items.forEach(([id, v], i) => { const cw = w / 4, X = 360 - w / 2 + i * cw; hud.pic(icon(id), X + 26, y + 29, 30); hud.text(String(v), X + 48, y + 31, 28, { max: cw - 52 }); });
      const by = safe.b - 108, bb = hud.band(by - 70, by + 104), bw = Math.min(440, bb.w), far = app.save.auto?.f;
      hud.text(msg?.t || (moved ? '怪脚下的数字，是打它要掉的血' : '点一个格子走过去，点怪就打'), 360, by - 34, 28, { align: 'center', stroke: 9, max: bb.w });
      hud.button('enter', 360 - bw / 2, by, bw, 96, () => this.leave(), { label: far ? `继续登塔　${far}F` : moved ? '接着往上打' : '登上四十层烬塔', size: 36, key: true });
      if (ripple) { const q = ripple.t / 0.4; g.save(); g.globalAlpha = 1 - q; g.beginPath(); g.arc(ripple.x, ripple.y, 18 + q * 34, 0, 7); g.lineWidth = 5; g.strokeStyle = '#ffe49a'; g.stroke(); g.restore(); }
    },
    onPointer(type, px, py) {
      if (type === 'pointerdown') { const h = hud.at(px, py); this.p = { x: px, y: py, h: h?.id, t: performance.now(), c: h ? -1 : stage.pick(px, py) }; if (h) { hud.down = h.id; hud.dirty = true; } }
      else if (type === 'pointerup') {
        const p = this.p; this.p = null; hud.down = null; hud.dirty = true; if (!p) return; const h = hud.at(px, py); if (p.h) { if (h?.id === p.h) h.fn(); return; }
        if (Math.hypot(px - p.x, py - p.y) > 14 || performance.now() - p.t > 700 || !hud.free(px, py) || p.c < 0) return; idle = 0; stage.route = null; ripple = { x: px / hud.S, y: py / hud.S, t: 0 }; if (go(p.c)) { moved = true; if (msg) msg = null; } else A.play('bump');
      } else if (type === 'pointercancel') { this.p = null; hud.down = null; hud.dirty = true; }
    },
  };
}
