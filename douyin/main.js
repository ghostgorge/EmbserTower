// 抖音小站版入口：只管首屏就绪、生命周期、安全区、字体和切场景。
import { Stage } from '../src/stage.js';
import * as G from '../src/engine.js';
import * as D from '../src/data.js';
import * as H from '../src/hint.js';
import { loadArt, sprite, icon } from '../src/art.js';
import * as A from './audio.js';
import { Hud, F, C } from './hud.js';
import { Marks } from './marks.js';
import { createPlay, tone, chMusic } from './play.js';
import { lay } from './pages.js';
import { save, persist, loadCloud, cloud, pack, unpack } from './save.js';
import { createFeed } from './scenes/feed.js';

const ready = dy.deferFeedReady(), canvas = document.getElementById('gl');
let gpu = null, quality = 1; const stages = [];
/** 推荐页和详情页各有一座自己的塔，共用一个渲染器：切走时那边整个冻住，回来接着演 */
const makeStage = () => { const s = new Stage(canvas, null, gpu); gpu ||= s; s.setQuality(quality); stages.push(s); return s; };
const app = { makeStage, A, G, D, H, F, C, sprite, icon, createPlay, tone, chMusic, lay, save, persist, cloud, pack, unpack };
let hud, marks, feed, detail = null, asking = null, active = null, wanted = '', visible = false, raf = null, last = performance.now(), sent = false, slow = 0, warm = 0, failed = false;

function mount(s) { if (active === s) return; active?.unmount(); active = s; hud.down = null; hud.where = wanted; hud.layout(); s.stage.resize(); s.mount(); hud.dirty = true; }
function loadDetail() { return asking ||= import('./scenes/detail.js').then((m) => { app.feedPlayed = () => feed.played; detail = m.createDetail(app); detail.applyCfg(); }).catch((e) => { asking = null; throw e; }); }
function sync() {
  if (!feed) return; if (wanted !== 'detail') return mount(feed); if (detail) return mount(detail);
  loadDetail().then(() => { failed = false; if (wanted === 'detail') mount(detail); }, (e) => { failed = true; hud.dirty = true; console.error('[main] 详情加载失败', e); });
}
function layout() { if (!hud) return; hud.resize(); active?.stage.resize(); active?.layout(); hud.dirty = true; }

function frame(now) {
  raf = null; if (!visible || !feed) return; const real = (now - last) / 1000, dt = Math.min(0.05, Math.max(0, real)); last = now; A.tick(dt);
  if (active) {
    const st = active.stage; active.update(dt); st.render(dt); marks.draw(st, dt); if (hud.dirty) { hud.begin(); active.draw(); hud.end(); } hud.render();
    // 持续跑不到 40 帧就降一档画质；越卡降得越快。刚从后台回来的那一帧不算
    if (sent && warm++ > 8 && real < 2) { slow = real > 1 / 40 ? slow + Math.min(30, real * 40) : Math.max(0, slow - 2); if (slow > 120 && quality > 0) { quality--; for (const s of stages) s.setQuality(quality); layout(); slow = 0; } }
    if (!sent) { sent = true; ready(); setTimeout(() => { void fonts(); A.start(); void loadCloud(() => { applyCfg(); hud.dirty = true; }); setTimeout(() => { loadDetail().catch(() => { /* 进详情时会再试 */ }); }, 400); }, 0); }
  } else if (failed) { feed.stage.render(dt); hud.begin(); hud.button('retry', 180, hud.H / 2, 360, 104, () => { failed = false; sync(); }, { key: true, label: '加载失败，点此重试' }); hud.end(); hud.render(); }
  tickOn();
}
function tickOn() { if (visible && raf === null && feed) raf = requestAnimationFrame(frame); }
const applyCfg = app.applyCfg = () => { A.setVol(save.cfg.m, save.cfg.s); if (detail) detail.applyCfg(); };

async function fonts() {
  try {
    let fam = dy.loadFont?.('fonts/serif.ttf');
    if (!fam && typeof FontFace === 'function' && document.fonts) { const f = await new FontFace('EmberSerif', 'url(fonts/serif.ttf)').load(); document.fonts.add(f); fam = 'EmberSerif'; }
    if (fam) F.serif = `${JSON.stringify(fam)}, serif`;
  } catch (e) { console.warn('[main] 字体加载失败', e?.message || e); } hud.dirty = true;
}

for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel']) canvas.addEventListener(type, (e) => {
  if (!visible || !hud) return; if (type === 'pointerdown') A.start(); const r = canvas.getBoundingClientRect(); if (!(r.width > 0)) return;
  const px = (e.clientX - r.left) / r.width * innerWidth, py = (e.clientY - r.top) / r.height * innerHeight;
  if (active) active.onPointer(type, px, py, e.pointerId); else if (failed && type === 'pointerup') hud.at(px, py)?.fn();
});

let snap = null; const area = dy.watchSafeArea((s) => { snap = s; if (!hud) return; hud.snap = s; hud.layout(); active?.layout(); });
addEventListener('resize', () => { if (!area?.supportsChanges) { snap = dy.refreshSafeArea?.() || snap; if (hud) hud.snap = snap; } layout(); });
dy.onLifecycleChange((s) => {
  const was = visible; visible = s.visible !== false && s.type !== 'hide'; const next = s.scene ?? 'feed', changed = next !== wanted; wanted = next;
  if (!visible) { A.pause(true); active?.onPointer('pointercancel'); active?.hide?.(); if (raf !== null) { cancelAnimationFrame(raf); raf = null; } return; }
  if (!was) { last = performance.now(); warm = 0; if (sent) { A.pause(false); void loadCloud(() => { applyCfg(); hud.dirty = true; }); } }
  if (changed || !active) sync(); if (hud) hud.dirty = true; tickOn();
});
addEventListener('pagehide', (e) => { if (e && e.persisted) return; area?.unsubscribe?.(); A.pause(true); });

loadArt().then(() => { feed = createFeed0(); sync(); tickOn(); }).catch((e) => { console.error('[main] 启动失败', e); });
function createFeed0() { const s = makeStage(); app.makeStage = () => { app.makeStage = makeStage; return s; }; app.hud = hud = new Hud(s.r); hud.snap = snap; hud.layout(); marks = new Marks(s.r); return createFeed(app); }
