// 推荐页和详情页共用：点哪走哪、出招演出、撤销。规则全在 src/engine.js，这里只把事件演出来（照 src/main.js 的演出顺序）。
import * as G from '../src/engine.js';
import { MONSTERS, ARTS, TOOLS, ITEMS, KEY_NAME, SWORDS, SHIELDS, RELICS, DIFF, chapterOf } from '../src/data.js';
import { icon } from '../src/art.js';
import { route } from '../src/hint.js';
import * as A from './audio.js';
const { ENT, NN, N, INFO } = G, cx = (p) => p % N - 5, cz = (p) => (p / N | 0) - 5;
export const tone = (b, hp) => !b.ok ? '#b8aca8' : b.dmg === 0 ? '#a6f0a0' : b.dmg >= hp ? '#ff6f5e' : b.dmg > hp * 0.35 ? '#ffac60' : b.dmg > hp * 0.12 ? '#ffd888' : '#fff4e2';
export const chMusic = (S) => G.bossAlive(S) && S.f !== 40 ? A.BOSS : S.f === 1 ? 1 : chapterOf(S.f);
const same = (a, b) => a.hp === b.hp && a.E[a.f] === b.E[b.f] && a.T[a.f] === b.T[b.f] && a.f === b.f && a.phase === b.phase;

/** on：live 能不能操作、changed 数值变了、say 提示一句，以及 art/relic/npc/floor/ambush/boss/exit/blocked 这些剧情点 */
export function createPlay(stage, on) {
  const P = { S: null, stage, busy: false, path: [], queued: null, aim: null, hist: [], run: { time: 0, undo: 0 }, showTags: true };
  const wait = P.wait = (s) => stage.tick(s, () => { });
  P.changed = () => {
    const S = P.S; if (!S) return; const E = S.E[S.f], tags = []; for (let p = 0; p < NN; p++) { const e = ENT[E[p]]; if (e?.t !== 'mon') continue; const b = G.battle(S, e.id, p); tags.push({ p, s: b.ok ? String(b.dmg) : '?', c: tone(b, S.hp), sub: e.g ? '守卫' : '' }); }
    stage.setTags(P.showTags ? tags : []); on.changed?.();
  };
  P.show = (S) => { P.S = S; stage.build(S); P.changed(); };
  P.perform = async (ev) => {
    let rolling = null; const S = P.S;
    for (const e of ev) {
      const x = cx(e.p ?? 0), z = cz(e.p ?? 0);
      switch (e.t) {
        case 'move': A.play({ walk: 'step', slide: 'slide', belt: 'belt', hook: 'hook', mirror: 'mirror' }[e.k]); await Promise.all([stage.hop(e.to, e.k), rolling]); rolling = null; break;
        case 'item': { const c = { a: '#ff8a7a', s: '#8ac0ff', m: '#8affc0', h: '#a8ffb0', H: '#a8ffb0', w: '#ff8a7a', W: '#8ac0ff', $: '#ffd860' }[e.id] || '#ffe6a8', big = 'wW'.includes(e.id), n = { a: '攻 +', s: '防 +', m: '魔防 +', h: '+', H: '+', w: '攻 +', W: '防 +', $: '金 +' }[e.id]; A.play(e.id === '$' ? 'coin' : 'hH'.includes(e.id) ? 'potion' : 'ybr'.includes(e.id) ? 'key' : 'gem'); stage.take(e.p, c, big ? 40 : 14); stage.text(e.p, n ? n + e.v : (ITEMS[e.id] || TOOLS[e.id]).name, c);
          if (big) on.say(`拿到了「${(e.id === 'w' ? SWORDS : SHIELDS)[S.f]}」，${e.id === 'w' ? '攻击' : '防御'} +${e.v}`); if (TOOLS[e.id]) on.say(`${TOOLS[e.id].name}：${TOOLS[e.id].desc}`, 5); P.changed(); break; }
        case 'art': stage.take(e.p, '#ffe0a0', 50); A.play('art'); await stage.hold(icon(e.id), 1.7); stage.sync(S); P.changed(); stage.banner = { a: ARTS[e.id].name, t: 0 }; await on.art?.(e.id); stage.unhold(); break;
        case 'relic': stage.take(e.p, '#ffd0a0', 40); A.play('relic'); await stage.hold(icon('Q', e.i + 1), 1.5); P.changed(); await on.relic?.(e.i); stage.unhold(); break;
        case 'fight': { const m = MONSTERS[e.id]; stage.onHit = () => { A.play('swing'); A.play(m.boss ? 'big' : 'hit', 0.05); }; if (m.boss) { stage.zoomT = 1.7; stage.focusP = e.p; } await stage.fight(e.p, e); A.play('die'); if (e.gold > 0) A.play('coin', 0.1); if (m.boss) { stage.zoomT = 1; stage.focusP = null; } on.fought?.(e); P.changed(); break; }
        case 'door': A.play('door'); await stage.openDoor(e.p, { y: '#ffd060', b: '#7ab8ff', r: '#ff7a7a' }[e.c]); break;
        case 'gate': await wait(0.12); A.play('gate'); stage.shake = 0.5; await stage.openDoor(e.p, '#ffd890'); break;
        case 'burn': A.play('burn'); stage.burst(x, 0.3, z, 40, '#ff8a30', { v: 1.2, up: 2.6, g: -1, life: 1 }); await wait(0.18); stage.sync(S, 0, 'T'); break;
        case 'fire': A.play('fire'); stage.sync(S, 0, 'T'); stage.burst(x, 0.8, z, 36, stage.th.fire, { v: 1.2, up: 3, g: 1, life: 1 }); await wait(0.25); break;
        case 'lever': A.play('lever'); stage.shake = 0.4; stage.sync(S, 0, 'T'); await wait(0.16); break;
        case 'rotate': A.play('rotate'); stage.sync(S, 0, 'T'); await wait(0.1); break;
        case 'recv': A.play('recv'); stage.sync(S, 0, 'T'); stage.burst(x, 1, z, 40, '#ffe9a8', { v: 1.6, up: 2, g: 0, life: 1 }); await wait(0.2); break;
        case 'phase': A.play('phase'); stage.phase = e.v; stage.flash = 0.14; stage.beams(S); await wait(0.1); break;
        case 'push': A.play('push'); if (e.sink) A.play('sink', 0.14 + 0.07 * e.path.length); if (e.plate) A.play('lever', 0.1 + 0.07 * e.path.length); rolling = stage.roll(e.path, e.sink); break;
        case 'freeze': A.play('freeze'); stage.sync(S, 0, 'T'); stage.burst(x, 0.1, z, 26, '#c8f0ff', { v: 1.2, up: 1.8, size: 0.055 }); break;
        case 'break': A.play('break'); stage.shake = 0.6; stage.sync(S, 0, 'T'); stage.burst(x, 0.4, z, 34, '#c8b8a8', { v: 2.4, up: 2.4, glow: 0.8, size: 0.1 }); await wait(0.12); break;
        case 'quake': A.play('break'); A.play('boss'); stage.shake = 1.2; stage.sync(S, 0, 'T'); for (const p of e.ps) if (Math.random() < 0.6) stage.burst(cx(p), 0.3, cz(p), 8, '#c8b8a8', { v: 2, up: 2.4, glow: 0.8, size: 0.09 }); await wait(0.5); break;
        case 'bomb': A.play('break'); A.play('big'); stage.shake = 1; stage.flash = 0.4; stage.burst(x, 0.4, z, 90, '#ffb050', { v: 4, up: 3 }); stage.take(e.p, '#ff7030', 30); await wait(0.2); break;
        case 'heal': A.play('heal'); stage.text(S.p, '+' + e.v, '#a8ffb0', { k: 1.3 }); stage.burst(cx(S.p), 0.4, cz(S.p), 40, '#a8ffb0', { g: -1.5, v: 0.9, up: 1.4, life: 1.1 }); P.changed(); await wait(0.2); break;
        case 'hurt': A.play('hurt'); stage.text(e.p, '-' + e.n, '#ff7a6a'); stage.shake = Math.max(stage.shake, 0.3); P.changed(); break;
        case 'boss': await on.boss?.(e.id); break;
        case 'npc': await on.npc?.(e.id, e.p); break;
        case 'floor': await P.arrive(e); break;
        case 'ambush': await on.ambush?.(); break;
        case 'atstair': on.say(`楼梯在脚下。再点一下就${e.d > 0 ? '上' : '下'}楼。`); break;
      }
    }
    if (rolling) await rolling;
  };
  P.arrive = async (e) => { A.play('stair'); await stage.wipe(1); stage.build(P.S); P.changed(); A.music(chMusic(P.S)); await stage.wipe(0); await on.floor?.(e); };
  P.act = async (fn) => {
    if (P.busy || !on.live() || P.S.over) return false; P.busy = true; P.aim = null; const prev = P.S, R = G.clone(P.S), ev = fn(R); let ok = true;
    try {
      const b = ev.at(-1); if (ev.length === 1 && b?.t === 'block') { P.S.dir = R.dir; await P.blocked(b); return false; }
      if (ev.some((e) => e.t === 'exit')) { P.busy = false; await on.exit?.(); return false; }
      if (on.guard && !on.guard(ev)) return false;
      P.S = R; if (!same(prev, R) || ev.some((e) => e.k === 'mirror')) { P.hist.push(prev); if (P.hist.length > 600) P.hist.shift(); } stage.route = null; await P.perform(ev); if (on.live(1)) { stage.sync(P.S); if (!same(prev, P.S)) P.changed(); } if (ev.some((e) => e.t !== 'move')) ok = false;
    } catch (err) { console.error('[play]', err); if (on.live(1)) P.show(P.S); } finally { P.busy = false; on.changed?.(); }
    return ok;
  };
  let lastBump = 0;
  P.blocked = async (b) => {
    if (b.why === 'cantwin' || b.why === 'lethal') { A.play('no'); await stage.lunge(b.p, 0.35); const m = MONSTERS[b.id]; on.say(b.why === 'cantwin' ? `打不动「${m.name}」，攻击至少要 ${b.need}` : `打「${m.name}」要掉 ${b.dmg} 血，会死的`); return; }
    if (b.why === 'key') { A.play('no'); on.say(`没有${KEY_NAME[b.c]}`); return; }
    if (await on.blocked?.(b)) return; const t = performance.now(); if (t - lastBump > 120) A.play('bump'); lastBump = t; await on.bumped?.(b);
  };
  P.move = async (d) => { if (P.aim) { const t = P.aim; P.aim = null; return P.act((R) => G.useTool(R, t, d)); } const n = G.nb(P.S.p, d), e = n >= 0 && ENT[P.S.E[P.S.f][n]]; if (e?.t === 'mon' && MONSTERS[e.id].boss && on.duel) { const b = G.battle(P.S, e.id, n); if (b.ok && b.dmg < P.S.hp) { if (P.busy) return false; P.busy = true; const go = await on.duel(e.id, b); P.busy = false; if (!go) return false; } } return P.act((R) => G.step(R, d)); };
  /** 立牌往后仰，点到怪的上半身会落在它身后那格：那格要是走不了，就算点的是怪 */
  P.target = (p) => { const S = P.S, at = (q) => { const e = q < NN && q >= 0 && ENT[S.E[S.f][q]]; return e?.t === 'mon' ? MONSTERS[e.id] : null; }; if (at(p) || P.aim) return p; if (at(p + N)?.boss) return p + N; if (at(p + 2 * N)?.boss && !route(S, p)) return p + 2 * N; return at(p + N) && !route(S, p) ? p + N : p; };
  P.walk = (p) => {
    const S = P.S; if (!S || !on.live()) return false; p = P.target(p); if (p === S.p) { if (ENT[S.E[S.f][p]]?.t === 'stair') void P.act((R) => G.climb(R)); return true; }
    if (P.aim) { const d = [0, 1, 2, 3].find((d) => G.nb(S.p, d) === p); if (d !== undefined) void P.move(d); else { P.aim = null; on.changed?.(); } return true; }
    const r = route(S, p); if (!r) return false; P.path = r; if (!P.busy) void P.drain(); return true;
  };
  P.drain = async () => { while (P.path.length && on.live()) { const d = P.path.shift(), last = !P.path.length, ok = await P.move(d); if (ok === false && !last) P.path = []; if (P.queued != null) { P.path = []; const q = P.queued; P.queued = null; await P.move(q); } } };
  P.press = async (d) => { if (!on.live()) return; P.path = []; if (P.busy) { P.queued = d; return; } await P.move(d); while (on.live() && P.queued != null) { const q = P.queued; P.queued = null; await P.move(q); } };
  P.undo = () => { if (P.busy || !P.hist.length || !on.live()) return false; P.path = []; const f = P.S.f; P.S = G.clone(P.hist.pop()); P.run.undo++; A.play('undo'); if (P.S.f !== f) { stage.build(P.S); A.music(chMusic(P.S)); } else { stage.sync(P.S); stage.placeHero(P.S.p); } stage.route = null; P.changed(); return true; };
  return P;
}
