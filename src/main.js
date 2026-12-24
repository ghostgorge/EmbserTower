// 主程序：输入 → 规则引擎 → 演出 → 界面
import * as G from './engine.js';
import { MONSTERS, ARTS, ART_IDS, TOOLS, TOOL_IDS, ITEMS, KEY_NAME, SWORDS, SHIELDS, RELICS, CHAPTERS, DIFF, traitsOf, TRAITS, chapterOf, altarCost, altarGain, potion } from './data.js';
import { Stage } from './stage.js';
import { loadArt, sprite, icon, iconURL } from './art.js';
import * as A from './audio.js';
import { hint, route } from './hint.js';
import * as T from './story.js';
const { ENT, NN, N, INFO } = G, $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SVG = { undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', hint: '<path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-2 0-5 1-8z"/>', book: '<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v14c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v14"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>' }, svg = k => `<svg viewBox="0 0 24 24">${SVG[k]}</svg>`;
const mURL = new Map(), monURL = m => { const k = m.sp + m.hue; if (!mURL.has(k)) { const s = sprite(m.sp, m.hue), c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.getContext('2d').drawImage(s.c, 0, 0); mURL.set(k, c.toDataURL()); } return mURL.get(k); };

// ───────────── 存档
// 双击打开网页文件（file://）时，Chromium 在机器很忙的情况下刷新会读到空的 localStorage。标签页的 window.name 能跨刷新，留一份副本兜底
const FILE = location.protocol === 'file:', TAG = 'ember2:', mirror = () => { if (FILE) window.name = TAG + JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => k.startsWith('ember2.')).map(k => [k, localStorage[k]]))); };
if (FILE) try { if (window.name.startsWith(TAG) && localStorage.getItem('ember2.auto') === null) for (const [k, v] of Object.entries(JSON.parse(window.name.slice(TAG.length)))) localStorage.setItem(k, v); } catch { /* 没有存储权限就算了 */ }
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ember2.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ember2.' + k, JSON.stringify(v)); mirror(); return true; } catch { return false; } } };
const touch = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1; // 有的安卓机接着（虚拟）鼠标，只看指针会认成电脑
let cfg = { m: .55, s: .7, speed: 1, q: -1, tags: 1, pad: 0, ...store.get('cfg', {}) }, ach = store.get('ach', {}), seen = store.get('seen', {}), S = null, hist = [], cps = {}, run = null, stage, busy = false, queued = null, mode = 'title', path = [], aim = null, undos = 0;
const saveCfg = () => store.set('cfg', cfg), save = () => { if (S && mode === 'play' && !S.over) store.set('auto', { s: G.serialize(S), cps, run, t: Date.now() }); };
export const ACH = {
  rust: ['松开的誓言', '放维恩回家'], heart: ['两次心跳', '让塞蕾重新听见自己'], song: ['第二个音', '陪伊瑟唱完那首歌'], face: ['棕色的眼睛', '告诉洛可他忘了什么'], clock: ['三点零一分', '让奥托的钟继续走'], pain: ['疼就对了', '让巴隆记起什么是疼'], name: ['绕两圈', '叫出薇拉的名字'], king: ['第九位', '打败灰烬王'],
  arts: ['八样东西', '集齐全部神器'], relics: ['都带着呢', '找到七件遗物'], dawn: ['早上', '看到黎明'], loop: ['椅子还是温的', '坐了下来'], night: ['身后的脚步声', '踩灭了火'], home: ['回家吃饭', '其实你可以往上走的'],
  clean: ['一滴血没掉', '无伤打败十只怪'], thrift: ['一分没花', '不用祭坛打败巴隆'], hard: ['炉心', '在最高难度通关'],
  konami: ['上上下下', '你居然还记得'], moon: ['月有阴晴', '月亮眨了眼'], cat: ['第九条命', '摸了九次猫'], wall: ['墙也会疼', '跟一堵墙过不去'], pipe: ['另一座塔', '找到绿色的管子'], old: ['拿上这个', '一个人走太危险了'], three: ['凌晨三点', '在三点整走进钟楼'],
};
const grant = k => { if (ach[k]) return; ach[k] = Date.now(); store.set('ach', ach); toast(`<b style="color:var(--gold)">成就　${ACH[k][0]}</b>`); A.play('egg'); };

// ───────────── 小界面
function toast(h, ms = 2400) { const t = $('#toast'), d = document.createElement('div'); d.innerHTML = h; if (t.lastChild?.innerHTML === h) t.lastChild.remove(); t.append(d); while (t.children.length > 3) t.firstChild.remove(); setTimeout(() => d.remove(), ms); }
function banner(a, b) { const e = $('#banner'); e.innerHTML = `<b>${a}</b><span>${b || ''}</span>`; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
let modalClose = null;
function modal(title, html, onOpen, { close = true } = {}) { return new Promise(res => { const m = $('#modal'); m.innerHTML = `<div class="bx" role="dialog" aria-label="${title}"><header><span>${title}</span>${close ? '<button data-x aria-label="关闭">✕</button>' : ''}</header><main>${html}</main></div>`; m.hidden = false; const done = v => { m.hidden = true; m.innerHTML = ''; modalClose = null; res(v); }; modalClose = close ? () => done(null) : null; m.onclick = e => { if (close && (e.target === m || e.target.closest('[data-x]'))) { A.play('ui'); done(null); } }; onOpen?.(m, done); }); }
const ask = (title, text, opts) => modal(title, `<p style="margin-bottom:14px;white-space:pre-wrap">${text}</p><div class="ch">${opts.map((o, i) => `<button class="pb${o.k ? ' k' : ''}" data-i="${i}" ${o.off ? 'disabled' : ''}>${o.n}${o.d ? `<small>${o.d}</small>` : ''}</button>`).join('')}</div>`, (m, done) => m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { A.play('ui'); done(opts[+b.dataset.i].v); }), { close: opts.every(o => !o.must) });

// 对话
let dlgNext = null, dlgSkip = null, auto = false;
export function talk(lines, { black = false } = {}) {
  if (auto || !lines?.length) return Promise.resolve();
  return new Promise(res => {
    const D = $('#dlg'); let i = -1, typing = null, full = ''; D.className = black ? 'blk' : ''; D.hidden = false; path = []; document.body.classList.add('talk');
    const end = () => { clearInterval(typing); D.hidden = true; D.innerHTML = ''; document.body.classList.remove('talk'); dlgNext = dlgSkip = null; res(); };
    const next = () => {
      if (typing) { clearInterval(typing); typing = null; D.querySelector('.tx').textContent = full; D.querySelector('.nx').style.visibility = ''; return; }
      if (++i >= lines.length) return end(); const l = lines[i], k = l.indexOf('|'), who = k < 0 ? '' : l.slice(0, k); full = k < 0 ? l : l.slice(k + 1); const w = T.WHO[who];
      D.innerHTML = `<div class="db ${who ? '' : 'nar'}">${who ? `<div class="nm">${who}</div>` : ''}${w ? `<div class="pt"><img src="${monURL(w)}" alt=""></div>` : ''}<span class="tx"></span><span class="nx" style="visibility:hidden">▼</span>${lines.length > 1 ? '<button class="sk">跳过</button>' : ''}</div>`;
      D.querySelector('.sk')?.addEventListener('click', e => { e.stopPropagation(); end(); }); const tx = D.querySelector('.tx'); let n = 0; typing = setInterval(() => { n++; tx.textContent = full.slice(0, n); if (n % 2 && who) A.play('talk'); if (n >= full.length) { clearInterval(typing); typing = null; D.querySelector('.nx').style.visibility = ''; } }, black ? 55 : 26);
    }; D.onclick = next; dlgNext = next; dlgSkip = end; next();
  });
}

// ───────────── 数值面板
let shown = {};
const cls = (b, hp) => !b.ok ? 'c5' : b.dmg === 0 ? 'c0' : b.dmg >= hp ? 'c4' : b.dmg > hp * .35 ? 'c3' : b.dmg > hp * .12 ? 'c2' : 'c1', COL = { c0: '#a6f0a0', c1: '#fff4e2', c2: '#ffd888', c3: '#ffac60', c4: '#ff6f5e', c5: '#b8aca8' };
function hud() {
  if (!S) return; const d = (k, v) => { const o = shown[k]; shown[k] = v; return o === undefined || o === v ? '' : v > o ? 'up' : 'dn'; }, I = (id, c) => `<img src="${iconURL(id, c)}" alt="">`;
  $('#stat').innerHTML = `<div class="fl"><b>${S.f}F</b><span>${INFO[S.f].name}</span></div><div class="hp">${I('h')}<b class="${d('hp', S.hp)}">${S.hp}</b></div>
<div class="sv">${[['atk', '攻击'], ['def', '防御'], ['mdef', '魔防']].map(([k, n]) => `<div><small>${n}</small><b class="${d(k, S[k])}">${S[k]}</b></div>`).join('')}</div>
<div class="ky"><span title="金币">${I('$')}${S.gold}</span><span title="黄钥匙">${I('y')}${S.ky}</span><span title="蓝钥匙">${I('b')}${S.kb}</span><span class="rl" title="遗物">${RELICS.map((r, i) => S.relics >> i & 1 ? `<img src="${iconURL('Q', i + 1)}" alt="${r.name}">` : '<i></i>').join('')}</span></div>
${S.arts ? `<div class="ar">${ART_IDS.map(a => G.has(S, a) ? `<button data-art="${a}" title="${ARTS[a].name}">${I(a)}</button>` : '<i></i>').join('')}</div>` : ''}`;
  $('#stat').querySelectorAll('[data-art]').forEach(b => b.onclick = () => artInfo(b.dataset.art));
  // 本层怪物
  const E = S.E[S.f], m = new Map(), tags = []; for (let p = 0; p < NN; p++) { const e = ENT[E[p]]; if (e?.t !== 'mon') continue; const b = G.battle(S, e.id, p); if (!m.has(e.id)) m.set(e.id, [p, 0, b]); m.get(e.id)[1]++; const c = cls(b, S.hp); tags.push({ p, s: b.ok ? String(b.dmg) : '?', c: COL[c], sub: e.g ? '守卫' : '' }); }
  stage.setTags(cfg.tags && mode === 'play' ? tags : []);
  $('#foes').innerHTML = `<h4>${m.size ? '这一层的怪' : '这一层清干净了'}</h4>` + [...m].sort((a, b) => a[1][2].dmg - b[1][2].dmg).map(([id, [p, n, b]]) => { const x = MONSTERS[id]; return `<button class="fo" data-p="${p}"><img src="${monURL(x)}" alt=""><span><b>${x.name}${n > 1 ? ` ×${n}` : ''}</b><small>${b.x.hp} / ${b.x.atk} / ${b.x.def}${b.x.mag ? ` / 魔${b.x.mag}` : ''}</small></span><em class="${cls(b, S.hp)}">${b.ok ? b.dmg : '打不动'}</em></button>`; }).join('');
  $('#foes').hidden = !m.size; $('#foes').querySelectorAll('.fo').forEach(b => { b.onclick = () => foeInfo(+b.dataset.p); b.onmouseenter = () => { stage.hover = +b.dataset.p; }; b.onmouseleave = () => { stage.hover = null; }; });
  bar();
}
function bar() {
  const B = [['undo', '撤销', svg('undo'), 'Z', hist.length ? '' : 'off'], ['hint', '问烛', svg('hint'), 'H', '']], I = (id, c) => `<img src="${iconURL(id, c)}" alt="">`;
  if (G.has(S, 'mirror')) B.push(['mirror', '镜', I('mirror'), 'Q', S.mirrored.includes(S.f) ? 'off' : '']); if (G.has(S, 'bell')) B.push(['bell', '铃', I('bell'), 'E', '']); if (G.has(S, 'wing')) B.push(['wing', '羽', I('wing'), 'G', S.f === 40 ? 'off' : '']); if (G.has(S, 'frost')) B.push(['frost', '冰 ' + S.frost + '/3', I('frost'), '', S.frost ? '' : 'off']);
  TOOL_IDS.forEach((t, i) => { if (S.tools[i]) B.push(['t:' + t, TOOLS[t].name.slice(0, 4), I(t), String(i + 1), aim === t ? 'aim' : '', S.tools[i]]); }); B.push(['book', '图鉴', svg('book'), 'B', ''], ['menu', '菜单', svg('menu'), 'Esc', '']);
  $('#bar').innerHTML = B.map(([k, n, h, key, c, x]) => `<button class="bt ${c}" data-k="${k}" title="${k.startsWith('t:') ? TOOLS[k.slice(2)].desc : n}">${h}<span>${n}</span>${x ? `<sup>${x}</sup>` : ''}${key ? `<kbd>${key}</kbd>` : ''}</button>`).join('');
  $('#bar').querySelectorAll('.bt').forEach(b => b.onclick = e => { e.stopPropagation(); b.blur(); command(b.dataset.k); }); layout();
}
function layout() { // 告诉舞台哪些地方被界面挡住了
  if (!stage) return; const w = innerWidth, h = innerHeight; if (mode !== 'play') { stage.setSafe(mode === 'title' && w > h ? w * .3 : 0, mode === 'title' && w < h ? h * .02 : 0, 0, mode === 'title' && w < h ? h * .34 : 0); return; }
  const r = s => { const e = $(s); return e.hidden || getComputedStyle(e).display === 'none' ? null : e.getBoundingClientRect(); }, a = r('#stat'), f = r('#foes'), b = r('#bar');
  if (w <= 900 && h > w) stage.setSafe(0, a.bottom + 4, 0, h - b.top + 4); else if (h <= 520) stage.setSafe(a.right, 0, w - b.left, 0); else { const wide = w > 1080; stage.setSafe(a.right, 6, wide ? w - (f ? f.left : w - a.right) : 0, h - b.top + 2); }
}

// ───────────── 说明卡
function foeHTML(id, p) {
  const m = MONSTERS[id], b = G.battle(S, id, p), t = b.ok ? G.thresholds(S, id, p, 3) : [], k = traitsOf(m), w = m.boss && INFO[S.f].weak ? G.weakCount(S) : 0;
  return `<div class="mh"><img src="${monURL(m)}" alt=""><div style="flex:1"><b>${m.name}</b><span class="${cls(b, S.hp)}">${b.ok ? (b.dmg ? `掉 ${b.dmg} 血` : '无伤') : `打不动，攻击要 ${b.need}`}</span></div></div>
<div class="ms">${[['生命', b.x.hp], ['攻击', b.x.atk], ['防御', b.x.def], b.x.mag ? ['魔攻', b.x.mag] : ['金币', b.x.gold]].map(([n, v]) => `<div><small>${n}</small>${v}</div>`).join('')}</div>
${k.map(x => `<p class="tr"><b>${TRAITS[x][0]}</b>　${TRAITS[x][1]}</p>`).join('')}${w ? `<p class="tr"><b>破绽 ×${w}</b>　机关已经削弱了他</p>` : ''}${b.ok && b.dmg ? `<p class="th">${b.turns} 回合。${t.length ? t.map(([d, v]) => `攻 +${d} 少掉 <b>${v}</b>`).join('，') : ''}</p>` : ''}`;
}
const foeInfo = p => { const e = ENT[S.E[S.f][p]]; if (e?.t === 'mon') modal('怪物', foeHTML(e.id, p)); };
const artInfo = a => modal(ARTS[a].name, `<div class="mh"><img src="${iconURL(a)}" alt="" style="height:44px"><p>${ARTS[a].desc}</p></div><p style="color:var(--dim)">${ARTS[a].line}</p>`);
function tipFor(p, x, y) {
  const t = $('#tip'); if (p == null || p < 0 || !S || mode !== 'play') { t.hidden = true; return; } const e = ENT[S.E[S.f][p]], c = S.T[S.f][p]; let h = '';
  if (e?.t === 'mon') h = foeHTML(e.id, p); else if (e?.t === 'item' || e?.t === 'art') h = itemText(e); else if (e?.t === 'door') h = `<b>${{ y: '黄门', b: '蓝门', r: '红门' }[e.c]}</b>　你有 ${S['k' + e.c]} 把${KEY_NAME[e.c]}`; else if (e?.t === 'gate') h = `<b>机关门</b><br>${T.GATE[INFO[S.f].gate] || ''}`; else if (e?.t === 'boulder') h = '<b>巨石</b>　有护手就能推';
  else h = { [G.TC.crack]: '<b>裂墙</b>　锤子一撞就碎', [G.TC.vine]: '<b>荆棘</b>　提灯能烧掉', [G.TC.brazier]: '<b>冷火盆</b>　提灯能点亮', [G.TC.water]: `<b>${chapterOf(S.f) === 6 || S.f > 35 ? '岩浆' : '深水'}</b>　法杖能冻住`, [G.TC.pit]: '<b>深坑</b>　巨石能填，钩爪能过', [G.TC.hook]: '<b>钩桩</b>　隔着坑正对它走过去', [G.TC.lever]: '<b>拉杆</b>　撞一下', [G.TC.crystal]: '<b>相位水晶</b>　撞一下，红蓝互换', [G.TC.m1]: '<b>转镜</b>　撞一下转 90°', [G.TC.m2]: '<b>转镜</b>　撞一下转 90°', [G.TC.recv]: '<b>受光石</b>　等一道光', [G.TC.plate]: '<b>压板</b>　要巨石压住', [G.TC.swamp]: `<b>毒沼</b>　每踩一格掉 ${Math.round(potion(S.f) * .15 * DIFF[S.diff].mul)} 血` }[c] || '';
  if (c === G.TC.fake && G.has(S, 'lantern')) h = '<b>暗墙</b>　能直接走进去'; if (!h) { t.hidden = true; return; } t.innerHTML = h; t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 20)) + 'px'; t.style.top = Math.max(8, Math.min(innerHeight - r.height - 8, touch ? y - r.height + 10 : y - r.height / 2)) + 'px';
}
function itemText(e) { const f = S.f, c = chapterOf(f); if (e.t === 'art') return `<b>${ARTS[e.id].name}</b><br>${ARTS[e.id].desc}`; const i = ITEMS[e.id] || TOOLS[e.id], v = { a: `攻击 +${c}`, s: `防御 +${c}`, m: `魔防 +${c * 2}`, h: `生命 +${potion(f)}`, H: `生命 +${potion(f, 1)}`, w: `攻击 +${8 + 2 * c}`, W: `防御 +${8 + 2 * c}`, $: `金币 +${20 * c}` }[e.id]; const n = e.id === 'w' ? SWORDS[f] : e.id === 'W' ? SHIELDS[f] : e.id === 'Q' ? RELICS.find(r => r.floor === f)?.name : i.name; return `<b>${n || i.name}</b>　${v || i.desc}`; }

// ───────────── 演出
const cx = p => p % N - 5, cz = p => (p / N | 0) - 5, wait = s => stage.tick(s, () => { });
async function perform(ev) {
  let rolling = null;
  for (let i = 0; i < ev.length; i++) {
    const e = ev[i], x = cx(e.p ?? 0), z = cz(e.p ?? 0);
    switch (e.t) {
      case 'move': { A.play({ walk: 'step', slide: 'slide', belt: 'belt', hook: 'hook', mirror: 'mirror' }[e.k]); await Promise.all([stage.hop(e.to, e.k), rolling]); rolling = null; break; }
      case 'item': { const q = ITEMS[e.id], c = { a: '#ff8a7a', s: '#8ac0ff', m: '#8affc0', h: '#a8ffb0', H: '#a8ffb0', w: '#ff8a7a', W: '#8ac0ff', $: '#ffd860' }[e.id] || '#ffe6a8'; A.play(e.id === '$' ? 'coin' : 'hH'.includes(e.id) ? 'potion' : 'ybr'.includes(e.id) ? 'key' : 'gem'); stage.take(e.p, c, 'wW'.includes(e.id) ? 40 : 14);
        const n = { a: '攻 +', s: '防 +', m: '魔防 +', h: '+', H: '+', w: '攻 +', W: '防 +', $: '金 +' }[e.id]; stage.text(e.p, n ? n + e.v : (q || TOOLS[e.id]).name, c);
        if (e.id === 'w' || e.id === 'W') { const nm = (e.id === 'w' ? SWORDS : SHIELDS)[S.f]; toast(`拿到了「${nm}」，${e.id === 'w' ? '攻击' : '防御'} +${e.v}`); } if (TOOLS[e.id]) toast(`<b>${TOOLS[e.id].name}</b>　${TOOLS[e.id].desc}`, 4200); hud(); break; }
      case 'art': stage.take(e.p, '#ffe0a0', 50); A.play('art'); await stage.hold(icon(e.id), 1.7); stage.sync(S); hud(); banner(ARTS[e.id].name, ''); await talk(T.ART[e.id]); stage.unhold(); if (ART_IDS.every(a => G.has(S, a))) grant('arts'); break;
      case 'relic': stage.take(e.p, '#ffd0a0', 40); A.play('relic'); await stage.hold(icon('Q', e.i + 1), 1.5); hud(); await talk([`|「${RELICS[e.i].name}」\n${RELICS[e.i].desc}`, T.RELIC[e.i]]); stage.unhold(); if (S.relics === 127) grant('relics'); break;
      case 'fight': { const m = MONSTERS[e.id]; stage.onHit = (k, n) => { A.play('swing'); A.play(m.boss ? 'big' : 'hit', .05); }; if (m.boss) { stage.zoomT = 1.7; stage.focusP = e.p; } if (navigator.vibrate && touch) navigator.vibrate(m.boss ? 60 : 12); await stage.fight(e.p, e); A.play('die'); if (e.gold > 0) A.play('coin', .1); stage.zoomT = 1; stage.focusP = null; if (!e.dmg) { run.clean = (run.clean || 0) + 1; if (run.clean >= 10) grant('clean'); } hud(); break; }
      case 'door': A.play('door'); await stage.openDoor(e.p, { y: '#ffd060', b: '#7ab8ff', r: '#ff7a7a' }[e.c]); break;
      case 'gate': await wait(.12); A.play('gate'); stage.shake = .5; await stage.openDoor(e.p, '#ffd890'); break;
      case 'burn': A.play('burn'); stage.burst(x, .3, z, 40, '#ff8a30', { v: 1.2, up: 2.6, g: -1, life: 1 }); await wait(.18); stage.sync(S, 0, 'T'); break;
      case 'fire': A.play('fire'); stage.sync(S, 0, 'T'); stage.burst(x, .8, z, 36, stage.th.fire, { v: 1.2, up: 3, g: 1, life: 1 }); await wait(.25); break;
      case 'lever': A.play('lever'); stage.shake = .4; stage.sync(S, 0, 'T'); await wait(.16); break;
      case 'rotate': A.play('rotate'); stage.sync(S, 0, 'T'); await wait(.1); break;
      case 'recv': A.play('recv'); stage.sync(S, 0, 'T'); stage.burst(x, 1, z, 40, '#ffe9a8', { v: 1.6, up: 2, g: 0, life: 1 }); await wait(.2); break;
      case 'phase': A.play('phase'); stage.phase = e.v; stage.flash = .14; stage.beams(S); await wait(.1); break;
      case 'push': A.play('push'); if (e.sink) A.play('sink', .14 + .07 * e.path.length); if (e.plate) A.play('lever', .1 + .07 * e.path.length); rolling = stage.roll(e.path, e.sink); break;
      case 'freeze': A.play('freeze'); stage.sync(S, 0, 'T'); stage.burst(x, .1, z, 26, '#c8f0ff', { v: 1.2, up: 1.8, size: .055 }); break;
      case 'break': A.play('break'); stage.shake = .6; stage.sync(S, 0, 'T'); stage.burst(x, .4, z, 34, '#c8b8a8', { v: 2.4, up: 2.4, glow: .8, size: .1 }); await wait(.12); break;
      case 'quake': A.play('break'); A.play('boss'); stage.shake = 1.2; stage.sync(S, 0, 'T'); for (const p of e.ps) if (Math.random() < .6) stage.burst(cx(p), .3, cz(p), 8, '#c8b8a8', { v: 2, up: 2.4, glow: .8, size: .09 }); await wait(.5); break;
      case 'bomb': A.play('break'); A.play('big'); stage.shake = 1; stage.flash = .4; stage.burst(x, .4, z, 90, '#ffb050', { v: 4, up: 3 }); stage.take(e.p, '#ff7030', 30); await wait(.2); break;
      case 'heal': A.play('heal'); stage.text(S.p, '+' + e.v, '#a8ffb0', { k: 1.3 }); stage.burst(cx(S.p), .4, cz(S.p), 40, '#a8ffb0', { g: -1.5, v: .9, up: 1.4, life: 1.1 }); hud(); await wait(.2); break;
      case 'hurt': A.play('hurt'); stage.text(e.p, '-' + e.n, '#ff7a6a'); stage.shake = Math.max(stage.shake, .3); hud(); break;
      case 'boss': await bossDown(e.id); break;
      case 'npc': await npc(e.id, e.p); break;
      case 'floor': await arriveFloor(e); break;
      case 'ambush': await ambush(); break;
      case 'exit': break;
      case 'atstair': toast(e.d > 0 ? '楼梯在脚下。再点一下（或朝外走）就上楼。' : '楼梯在脚下。再点一下（或朝外走）就下楼。', 1800); break;
    }
  }
  if (rolling) await rolling;
}
const chMusic = () => G.bossAlive(S) && S.f !== 40 ? A.BOSS : S.f === 1 ? 1 : chapterOf(S.f);
async function arriveFloor(e, quiet) {
  A.play('stair'); await stage.wipe(1); shown = {}; stage.build(S); hud(); A.music(chMusic()); await stage.wipe(0); const f = S.f, c = chapterOf(f);
  if (e.first) { cps[f] = G.serialize(S); save(); const start = CHAPTERS[c - 1].from === f; if (start || INFO[f].boss) { banner(start ? CHAPTERS[c - 1].name : INFO[f].name, start ? `第${'一二三四五六七八'[c - 1]}章` : `${f}F`); if (INFO[f].boss) A.play('boss'); await wait(1.6 * stage.speed); } else banner(INFO[f].name, `${f}F`); if (!quiet && T.FLOOR[f]) await talk(T.FLOOR[f]); if (f === 25 && new Date().getHours() % 12 === 3 && new Date().getMinutes() < 5) { grant('three'); await talk(T.EGG.clock); } }
  save();
}
async function ambush() { A.play('boss'); stage.shake = 1.4; stage.flash = 1; await wait(.4); await stage.wipe(1); A.stopMusic(); await talk(T.AMBUSH, { black: true }); shown = {}; hist = []; stage.build(S); hud(); A.music(1); await stage.wipe(0); cps[2] = G.serialize(S); save(); banner('遗忘地牢', '2F'); await wait(.8); await talk(T.FLOOR[2]); }
const BOSSACH = ['', 'rust', 'heart', 'song', 'face', 'clock', 'pain', 'name', 'king'];
async function bossDown(id) {
  const n = +id.slice(4); A.stopMusic(); await wait(.5); hud(); if (n === 8) return finale(); await talk(T.BOSS[id]); grant(BOSSACH[n]); if (n === 6 && !S.altar) grant('thrift');
  if (n === 1) { A.play('art'); await stage.hold(icon('wing'), 1.4); hud(); banner(ARTS.wing.name, ''); await talk(T.ART.wing); stage.unhold(); } A.music(chapterOf(S.f)); save();
}
async function npc(id, p) {
  if (id === 'altar') return altar(p);
  if (id === 'cat') { A.play('meow'); const n = ach.pet = (ach.pet || 0) + 1; store.set('ach', ach); await talk(n === 9 ? ['猫|喵！', '|猫绕着你走了一圈，然后在你的影子里坐下来，像是打算一直坐到你回来。'] : T.NPC.cat[(n - 1) % T.NPC.cat.length]); if (n >= 9) grant('cat'); return; }
  const first = !S.talked.includes(id), W = /^w[2-8]$/.test(id), i = W ? +id[1] - 2 : 0, lines = T.NPC[id]; if (W && !(S.relics >> i & 1)) return talk([lines[0], '|' + ['他想摸一摸剑柄上的什么，摸了个空。', '她的手停在头顶，那里少了点什么。', '她把手放在嘴边，又放下了。', '他低头找着什么，像少了一张纸。', '他习惯性地去掏口袋，口袋是空的。', '他在膝盖上比了个很小的高度，没说话。', '她翻开书，书里没有夹着东西。'][i]]);
  await talk(lines); if (first) { const ev = G.talk(S, id); await perform(ev); hud(); }
}
async function altar() {
  if (!S.talked.includes('altar')) { S.talked.push('altar'); await talk([...T.EGG.alone, '|得到了「圣水」。', ...T.NPC.altar]); S.tools[TOOL_IDS.indexOf('holy')]++; grant('old'); hud(); }
  if (auto) return; const draw = m => { const c = altarCost(S.altar), g = altarGain(S.f), free = S.altar === 24 && !S.gift; m.querySelector('main').innerHTML = `<p style="margin-bottom:12px">「金子 ${S.gold}。这回要 ${free ? '……算了，送你' : c}。」</p><div class="ch">${[['hp', `生命 +${g.hp}`], ['atk', `攻击 +${g.atk}`], ['def', `防御 +${g.def}`]].map(([k, n]) => `<button class="pb" data-b="${k}" ${S.gold < c && !free ? 'disabled' : ''}>${n}</button>`).join('')}</div>`; m.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { const f = S.altar === 24 && !S.gift; if (f) { S.gift = 1; S.gold += c; } if (G.altarBuy(S, b.dataset.b)) { A.play('buy'); stage.burst(cx(S.p), .4, cz(S.p), 24, '#c080ff', { g: -1, up: 1.6, v: .8 }); hud(); draw(m); } }); };
  await modal('秤婆婆的祭坛', '<i></i>', draw);
}
async function finale() {
  grant('king'); hud(); await talk(T.FINAL.boss); const n = RELICS.filter((r, i) => S.relics >> i & 1).length, k = auto ? (n === 7 ? 'dawn' : 'loop') : await ask('最后的火', `你带来了 ${n} 件遗物。`, T.FINAL.choices.map(([v, a, d]) => ({ v, n: a, d: v === 'dawn' && n < 7 ? `还差 ${7 - n} 件遗物` : d, off: v === 'dawn' && n < 7, k: v === 'dawn' && n === 7, must: 1 })));
  S.over = k; if (k === 'dawn') { A.music(A.DAWN); $('#hud').hidden = true; mode = 'end'; layout(); await stage.dawn(7); } else { A.music(A.TITLE); await stage.wipe(1); } await ending(k);
}
async function ending(k) {
  mode = 'end'; $('#hud').hidden = true; stage.setTags([]); const E = T.ENDING[k]; await talk(E.lines, { black: k !== 'dawn' }); grant({ exit: 'home', loop: 'loop', night: 'night', dawn: 'dawn' }[k]); if (k !== 'exit' && S.diff === 2) grant('hard'); seen['end_' + k] = 1; store.set('seen', seen); store.set('auto', k !== 'exit' && cps[40] ? { s: cps[40], cps, run } : null); // 通关后「继续」回到 40 层入口，别的结局不用从头再打
  const rel = RELICS.filter((r, i) => S.relics >> i & 1).length, mins = Math.round(run.time / 60), rank = k === 'exit' ? '汤' : (rel * 8 + (S.diff * 12) + Math.min(20, S.hp / 400) + Math.max(0, 20 - run.undo / 8)) > 78 ? '晨星' : rel >= 5 ? '灯塔' : rel >= 2 ? '炬火' : '余烬';
  await modal(`结局　${E.name}`, `<p style="font-size:44px;color:var(--gold);text-align:center;line-height:1.3">${rank}</p>${k === 'exit' ? '' : `<div class="ms" style="margin:14px 0">${[['难度', DIFF[S.diff].name], ['打倒', S.kills], ['流血', S.lost], ['步数', S.steps], ['遗物', rel + '/7'], ['祭坛', S.altar], ['撤销', run.undo], ['用时', mins + ' 分']].map(([a, b]) => `<div><small>${a}</small>${b}</div>`).join('')}</div>`}<p style="color:var(--dim);margin-bottom:14px">${k === 'dawn' ? '谢谢你陪他们走完这一程。' : k === 'exit' ? '还有别的结局。塔门一直开着。' : '还有别的结局。点「继续」会回到第 40 层，也能从菜单回到更早的楼层。'}</p><button class="pb k" data-x style="width:100%">回到塔门</button>`);
  title();
}

// ───────────── 行动
function same(a, b) { return a.hp === b.hp && a.E[a.f] === b.E[b.f] && a.T[a.f] === b.T[b.f] && a.f === b.f && a.phase === b.phase; }
async function act(fn, raw) {
  if (busy || mode !== 'play' || S.over) return false; busy = true; aim = null; const prev = S, R = G.clone(S), ev = fn(R); let ok = true;
  try {
    const b = ev.at(-1); if (ev.length === 1 && b?.t === 'block') { S.dir = R.dir; ok = false; await blocked(b); return false; }
    if (ev.some(e => e.t === 'exit')) { ok = false; busy = false; const go = auto ? 0 : await ask('塔门', '门还开着，外面的风是凉的。\n走出去，这个故事就到此为止了。', [{ v: 1, n: '走出去', d: '回家' }, { v: 0, n: '再想想', k: 1 }]); if (go) { busy = true; S.over = 'exit'; await stage.wipe(1); await ending('exit'); } return false; }
    S = R; if (!same(prev, R) || ev.some(e => e.k === 'mirror')) { hist.push(prev); if (hist.length > 1500) hist.shift(); } if (stage.route) stage.route = null; await perform(ev); if (mode === 'play') { stage.sync(S); if (!same(prev, S)) hud(); } if (ev.some(e => e.t !== 'move')) { ok = false; }
  } catch (err) { console.error(err); if (mode === 'play') { stage.build(S); hud(); } } finally { busy = false; }
  if (S.over === 0 && stuckSoon()) { } return ok;
}
const stuckSoon = () => false;
let wallHits = [0, -1], lastBlock = 0;
async function blocked(b) {
  const now = performance.now(); if (b.why === 'cantwin' || b.why === 'lethal') { A.play('no'); await stage.lunge(b.p, .35); const m = MONSTERS[b.id]; toast(b.why === 'cantwin' ? `打不动「${m.name}」，攻击至少要 ${b.need}` : `打「${m.name}」要掉 ${b.dmg} 血，会死的`); return; }
  if (b.why === 'gate') { A.play('no'); toast(T.GATE[INFO[S.f].gate]); return; } if (b.why === 'key') { A.play('no'); toast(`没有${KEY_NAME[b.c]}`); return; }
  if (T.BLOCK[b.why]) { A.play('no'); toast(T.BLOCK[b.why]); return; } if (now - lastBlock > 120) A.play('bump'); lastBlock = now;
  if (b.why === 'edge' && S.f === 11 && S.p === 110 && S.dir === 2) { grant('pipe'); await talk(T.EGG.pipe); }
  if (b.why === 'wall') { const k = S.f * 121 + b.p; wallHits = wallHits[1] === k ? [wallHits[0] + 1, k] : [1, k]; if (wallHits[0] === 7) await talk(T.EGG.wall7); if (wallHits[0] === 20) { stage.shake = 1; A.play('boss'); grant('wall'); await talk(T.EGG.wall20); } }
}
async function move(d) {
  if (aim) { const t = aim; aim = null; return act(R => G.useTool(R, t, d)); } const n = G.nb(S.p, d), e = n >= 0 && ENT[S.E[S.f][n]];
  if (e?.t === 'mon' && MONSTERS[e.id].boss && !auto) { const b = G.battle(S, e.id, n); if (b.ok && b.dmg < S.hp) { if (busy) return; busy = true; const w = INFO[S.f].weak, go = await ask(MONSTERS[e.id].name, `这一战要掉 ${b.dmg} 血，打完还剩 ${S.hp - b.dmg}。${w && !G.weakCount(S) ? '\n他身上还没有破绽。这一层的机关也许能削弱他。' : ''}`, [{ v: 1, n: '拔剑', k: 1 }, { v: 0, n: '再准备一下' }]); busy = false; if (!go) return; } }
  return act(R => G.step(R, d));
}
function undo() { if (busy || !hist.length || mode !== 'play') return; path = []; const f = S.f; S = hist.pop(); S = G.clone(S); run.undo++; undos++; A.play('undo'); if (S.f !== f) { stage.build(S); A.music(chMusic()); } else { stage.sync(S); stage.placeHero(S.p); } stage.route = null; hud(); if (undos === 50) talk(T.EGG.undo50); }
async function walk(p) {
  if (!S || mode !== 'play') return; if (p === S.p) { const e = ENT[S.E[S.f][p]]; if (e?.t === 'stair') act(R => G.climb(R)); return; }
  if (aim) { const d = [0, 1, 2, 3].find(d => G.nb(S.p, d) === p); if (d !== undefined) move(d); else { aim = null; bar(); } return; }
  const r = route(S, p); if (!r) { toast('走不过去'); A.play('bump'); return; } path = r; if (!busy) drain();
}
let held = null, heldAt = 0;
async function drain() { while (path.length && mode === 'play') { const d = path.shift(), last = !path.length; const ok = await move(d); if (ok === false && !last) path = []; if (queued != null) { path = []; const q = queued; queued = null; await move(q); } } }
async function press(d) { // 点一下走一步；按住超过 0.22 秒才连走
  const free = () => mode === 'play' && $('#modal').hidden && $('#dlg').hidden; if (!free()) return; path = []; heldAt = performance.now(); if (busy) { queued = d; return; } await move(d);
  while (free()) { if (queued != null) { const q = queued; queued = null; await move(q); } else if (held != null) { if (performance.now() - heldAt < 220) { await new Promise(r => setTimeout(r, 16)); continue; } const h = held, r = await move(h); if (r === false && held === h) await new Promise(r => setTimeout(r, 140)); } else return; } held = null;
}

// ───────────── 命令
async function command(k) {
  if (mode !== 'play') return; if (k === 'undo') return undo(); if (busy) return; A.play('ui');
  if (k === 'menu') return menu(); if (k === 'book') return book();
  if (k === 'hint') { const h = hint(S); toast('<b style="color:var(--gold)">烛</b>　' + h.text, 4200); let R = G.clone(S); const o = []; for (const d of h.path.slice(0, 40)) { if (d > 3) break; const f = R.f; const ev = G.step(R, d); for (const e of ev) if (e.t === 'move') o.push(e.to); else if (e.p != null && e.t !== 'recv') o.push(e.p); if (R.f !== f) break; } stage.route = o; run.hints = (run.hints || 0) + 1; if (h.path.includes(4)) toast('中间要照一次镜子（Q）', 4200); if (h.path.includes(5)) toast('中间要摇一次铃（E）', 4200); return; }
  if (k === 'mirror') return act(R => G.useMirror(R)); if (k === 'bell') return act(R => G.useBell(R)); if (k === 'wing') return fly(); if (k === 'frost') return toast(ARTS.frost.desc, 3600);
  if (k.startsWith('t:')) { const t = k.slice(2); if (TOOLS[t].aim) { aim = aim === t ? null : t; bar(); if (aim) toast(`${TOOLS[t].name}：选一个方向`); return; } const go = await ask(TOOLS[t].name, TOOLS[t].desc, [{ v: 1, n: '用掉它', k: 1 }, { v: 0, n: '先留着' }]); if (go) act(R => G.useTool(R, t)); }
}
async function fly() {
  if (S.f === 40) return toast(T.BLOCK.sealed); const f = await modal('归巢之羽', `<p style="margin-bottom:12px;color:var(--dim)">飞回当前这层，会落在入口，机关复位。</p><div class="gd">${S.visited.slice().sort((a, b) => b - a).map(f => { const left = S.E[f].filter(i => ENT[i]?.t === 'mon').length, it = S.E[f].filter(i => ENT[i]?.t === 'item').length; return `<button class="pb ${f === S.f ? 'k' : ''}" data-f="${f}">${f}F ${INFO[f].name}<small>${left || it ? `怪 ${left}　物 ${it}` : '清空了'}</small></button>`; }).join('')}</div>`, (m, done) => m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => done(+b.dataset.f)));
  if (f) act(R => G.flyTo(R, f));
}
function book() {
  const ids = new Set(Object.keys(seen.mon || {})); for (const i of S.E[S.f]) if (ENT[i]?.t === 'mon') ids.add(ENT[i].id); return modal('怪物图鉴', [...ids].reverse().map(id => { const m = MONSTERS[id], b = G.battle(S, id, -1, m.f); return `<div class="li"><img src="${monURL(m)}" alt=""><div><b>${m.name}</b><small>血 ${b.x.hp}　攻 ${b.x.atk}　防 ${b.x.def}${b.x.mag ? `　魔攻 ${b.x.mag}` : ''}　${traitsOf(m).map(t => TRAITS[t][0]).join('、')}</small></div><span class="${cls(b, S.hp)}" style="font-size:18px">${b.ok ? b.dmg : '打不动'}</span></div>`; }).join('') || '<p>还没见过怪。</p>');
}
async function menu() {
  const k = await modal('菜单', `<div class="ch">${[['go', '继续'], ['cp', '回到某一层刚进来的时候'], ['slot', '手动存档 / 读档'], ['set', '设置'], ['ach', '成就'], ['story', '重看剧情'], ['help', '玩法说明'], ['title', '存档并回到标题']].map(([k, n]) => `<button class="pb" data-k="${k}">${n}</button>`).join('')}</div>`, (m, d) => m.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { A.play('ui'); d(b.dataset.k); }));
  if (k === 'cp') { const f = await modal('存档点', `<p style="margin-bottom:12px;color:var(--dim)">每层第一次进来时会自动记一个。回去之后，后面的进度就没有了。</p><div class="gd">${Object.keys(cps).map(Number).sort((a, b) => b - a).map(f => { const s = JSON.parse(cps[f]); return `<button class="pb" data-f="${f}">${f}F ${INFO[f].name}<small>血 ${s.hp}<br>攻 ${s.atk} 防 ${s.def}</small></button>`; }).join('')}</div>`, (m, d) => m.querySelectorAll('[data-f]').forEach(b => b.onclick = () => d(+b.dataset.f))); if (f) { hist.push(S); load(cps[f]); } }
  else if (k === 'slot') await slots(); else if (k === 'set') await settings(); else if (k === 'ach') await achs(); else if (k === 'help') await help(); else if (k === 'story') await stories(); else if (k === 'title') { save(); title(); }
}
function load(s) { S = G.deserialize(s); shown = {}; stage.build(S); hud(); A.music(chMusic()); save(); }
async function slots() { const d = store.get('slots', [null, null, null]); await modal('手动存档', d.map((x, i) => `<div class="li"><div><b>第 ${i + 1} 格</b><small>${x ? `${x.f}F ${INFO[x.f].name}　血 ${x.hp}　${new Date(x.t).toLocaleString('zh-CN')}` : '空的'}</small></div><button class="pb" data-s="${i}">存</button><button class="pb" data-l="${i}" ${x ? '' : 'disabled'}>读</button></div>`).join(''), (m, done) => { m.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { d[+b.dataset.s] = { f: S.f, hp: S.hp, t: Date.now(), s: G.serialize(S), cps, run }; toast(store.set('slots', d) ? '存好了' : '存不下了，浏览器的空间满了'); done(); }); m.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { const x = d[+b.dataset.l]; cps = x.cps; run = x.run; hist = []; done(); load(x.s); }); }); }
function settings() {
  const seg = (k, o) => `<div class="sg" data-g="${k}">${o.map(([v, n]) => `<button data-v="${v}" class="${cfg[k] === v ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  return modal('设置', `<div class="li"><div><b>音乐</b></div><input type="range" min="0" max="1" step=".05" value="${cfg.m}" data-r="m" aria-label="音乐音量"></div><div class="li"><div><b>音效</b></div><input type="range" min="0" max="1" step=".05" value="${cfg.s}" data-r="s" aria-label="音效音量"></div><div class="li"><div><b>动画速度</b></div>${seg('speed', [[1, '普通'], [1.6, '快'], [3, '飞快']])}</div><div class="li"><div><b>画质</b><small>卡的话往低调</small></div>${seg('q', [[-1, '自动'], [0, '低'], [1, '中'], [2, '高']])}</div><div class="li"><div><b>怪物脚下显示伤害</b></div>${seg('tags', [[1, '开'], [0, '关']])}</div><div class="li"><div><b>屏幕方向键</b><small>横屏时出现在右下角</small></div>${seg('pad', [[1, '开'], [0, '关']])}</div>`, m => { m.querySelectorAll('[data-r]').forEach(r => r.oninput = () => { cfg[r.dataset.r] = +r.value; A.setVol(cfg.m, cfg.s); saveCfg(); }); m.querySelectorAll('[data-g]').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => { cfg[g.dataset.g] = +b.dataset.v; g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); A.play('ui'); apply(); saveCfg(); })); });
}
const achs = () => modal(`成就　${Object.keys(ACH).filter(k => ach[k]).length}/${Object.keys(ACH).length}`, Object.entries(ACH).map(([k, [n, d]]) => `<div class="li ${ach[k] ? '' : 'lk'}"><div><b>${ach[k] ? n : '？？？'}</b><small>${ach[k] || !['konami', 'moon', 'cat', 'wall', 'pipe', 'three', 'home'].includes(k) ? d : '还没有人发现'}</small></div></div>`).join(''));
const help = () => modal('玩法说明', `<div style="display:grid;gap:12px"><p>走到怪身上就会打，走到门上就会开。每一仗掉多少血都写在怪脚下，不靠运气，只靠顺序。</p><p><b style="color:var(--gold)">怎么走</b><br>${touch ? '点一个格子自己走过去，或者在屏幕上滑动。长按怪看详情。' : '方向键或 WASD，也可以用鼠标点。鼠标停在东西上看说明。'}</p><p><b style="color:var(--gold)">怎么变强</b><br>红宝石加攻，蓝宝石加防，绿宝石加魔防。攻击过了「临界」，少打一回合，就能少掉一大截血。怪物卡片上写着还差几点。</p><p><b style="color:var(--gold)">怎么用神器</b><br>撞上去就用：提灯撞荆棘，护手撞石头，法杖撞水，钩爪撞坑，锤子撞裂墙。只有镜、铃、羽要按按钮。</p><p><b style="color:var(--gold)">走错了</b><br>撤销不限次数。菜单里能回到任何一层刚进来的时候。实在想不出来，问烛。</p>${touch ? '' : '<p style="color:var(--dim)">Z 撤销　H 问烛　G 飞楼层　Q 镜　E 铃　B 图鉴　1–7 道具　Esc 菜单　F11 全屏</p>'}</div>`);
async function stories() { const L = [['序章', T.PROLOGUE.map(x => '|' + x)], ...S.visited.filter(f => T.FLOOR[f]).sort((a, b) => a - b).map(f => [`${f}F ${INFO[f].name}`, T.FLOOR[f]]), ...[1, 2, 3, 4, 5, 6, 7].filter(b => S.bosses >> b & 1).map(b => [MONSTERS['boss' + b].name, T.BOSS['boss' + b]])]; const i = await modal('重看剧情', `<div class="gd">${L.map(([n], i) => `<button class="pb" data-i="${i}">${n}</button>`).join('')}</div>`, (m, d) => m.querySelectorAll('[data-i]').forEach(b => b.onclick = () => d(+b.dataset.i))); if (i != null) await talk(L[i][1]); }

// ───────────── 标题
function title() {
  mode = 'title'; busy = false; path = []; held = queued = null; $('#hud').hidden = true; $('#tip').hidden = true; $('#modal').hidden = true; const sv = store.get('auto', null), t = $('#title'), far = sv ? JSON.parse(sv.s) : null, now = new Date(), xmas = now.getMonth() === 11 && [24, 25].includes(now.getDate());
  const D = G.newGame(1); D.f = far && far.f > 1 ? far.f : 13; D.p = INFO[D.f].down; D.arts = 255; stage.fade = 1; stage.build(D); stage.hero.visible = false; stage.setTags([]); stage.zoomT = stage.zoom = .74; stage.pitch = .4; stage.lift = 3.4; layout(); A.music(A.TITLE);
  t.className = ''; t.innerHTML = `${xmas ? `<div class="snow">${Array.from({ length: 40 }, () => `<i style="left:${Math.random() * 100}%;animation-duration:${6 + Math.random() * 9}s;animation-delay:-${Math.random() * 12}s"></i>`).join('')}</div>` : ''}<div id="moon" role="button" aria-label="月亮"></div><h1>烬塔</h1><h2>最后的守夜人</h2><nav>${far ? `<button data-k="cont">继续<small>${far.f}F ${INFO[far.f].name}</small></button>` : ''}<button data-k="new">开始登塔</button><button data-k="ach">成就</button><button data-k="set">设置</button><button data-k="help">玩法说明</button></nav>`;
  let c = 0; $('#moon').onclick = e => { e.stopPropagation(); A.init(); A.play('gem'); if (++c === 7) { $('#moon').classList.add('wink'); grant('moon'); toast(T.EGG.moon); setTimeout(() => $('#moon')?.classList.remove('wink'), 1600); } };
  t.querySelectorAll('nav button').forEach(b => b.onclick = async () => { A.init(); A.setVol(cfg.m, cfg.s); A.music(A.TITLE); A.play('ui'); const k = b.dataset.k; if (k === 'set') settings(); else if (k === 'ach') achs(); else if (k === 'help') help(); else if (k === 'cont') begin(sv); else { const d = await ask('选一个难度', far ? '开始新的一局会覆盖自动存档，手动存档还在。' : '难度只影响怪物的伤害，地图和剧情都一样。', DIFF.map((x, i) => ({ v: i, n: x.name, d: x.desc, k: i === 1 }))); if (d != null) begin(null, d); } });
}
async function begin(sv, diff = 1) {
  $('#title').classList.add('out'); setTimeout(() => { if (mode !== 'title') $('#title').innerHTML = ''; }, 700); hist = []; path = []; undos = 0; shown = {}; stage.lift = 0; stage.zoomT = 1; stage.focusP = null;
  if (sv) { S = G.deserialize(sv.s); cps = sv.cps || {}; run = sv.run; mode = 'play'; await stage.wipe(1); $('#hud').hidden = false; stage.build(S); hud(); A.music(chMusic()); await stage.wipe(0); return; }
  S = G.newGame(diff); cps = {}; run = { time: 0, undo: 0, start: Date.now() }; mode = 'intro'; await stage.wipe(1); A.stopMusic(); await talk(T.PROLOGUE.map(x => '|' + x), { black: true }); mode = 'play'; $('#hud').hidden = false; stage.build(S); hud(); A.music(1); await stage.wipe(0); cps[1] = G.serialize(S); banner(CHAPTERS[0].name, '第一章'); await wait(1); await talk(T.FLOOR[1]); toast(touch ? '点格子走路，点楼梯上楼' : '方向键走路，或者用鼠标点', 5000);
}
function apply() { A.setVol(cfg.m, cfg.s); stage.speed = cfg.speed; const q = cfg.q < 0 ? (touch ? 1 : 2) : cfg.q; if (stage.q !== q) { stage.setQuality(q); if (S && mode === 'play') stage.build(S); } if (S && mode === 'play') hud(); pad(); layout(); }
function pad() { let e = $('.pad'); if (!e) { e = document.createElement('div'); e.className = 'pad'; e.innerHTML = '<button aria-label="上">▲</button><button aria-label="右">▶</button><button aria-label="下">▼</button><button aria-label="左">◀</button>'; $('#hud').append(e); [...e.children].forEach((b, d) => { b.onpointerdown = ev => { ev.preventDefault(); ev.stopPropagation(); held = d; press(d); }; b.onpointerup = b.onpointerleave = b.onpointercancel = () => { if (held === d) held = null; }; }); } e.style.display = cfg.pad ? 'block' : 'none'; }

// ───────────── 输入
const KD = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 }, KON = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']; let kon = [];
function keydown(e) {
  if (e.code === 'F11' && window.runtime?.WindowIsFullscreen) { e.preventDefault(); window.runtime.WindowIsFullscreen().then(f => f ? window.runtime.WindowUnfullscreen() : window.runtime.WindowFullscreen()); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; idle = 0; kon.push(e.code); kon = kon.slice(-10); if (kon.join() === KON.join()) { kon = []; seen.gold = !seen.gold; store.set('seen', seen); stage.heroHue(seen.gold ? 'gold' : undefined); grant('konami'); if (mode === 'play' && !busy && $('#modal').hidden) talk(T.EGG.konami); return; }
  if (!$('#dlg').hidden) { if (['Space', 'Enter', 'KeyZ', 'KeyX'].includes(e.code)) { e.preventDefault(); if (!e.repeat) dlgNext?.(); } else if (e.code === 'Escape') dlgSkip?.(); return; }
  if (!$('#modal').hidden) { const b = [...$('#modal').querySelectorAll('main button:not(:disabled)')], i = b.indexOf(document.activeElement); if (e.code === 'Escape') modalClose?.(); else if (KD[e.code] !== undefined && b.length && document.activeElement?.type !== 'range') { e.preventDefault(); const d = KD[e.code]; b[(i + (d === 1 || d === 2 ? 1 : -1) + b.length) % b.length].focus(); } return; }
  if (mode === 'title') { const b = [...document.querySelectorAll('#title nav button')], i = b.indexOf(document.activeElement); if (KD[e.code] === 0 || KD[e.code] === 2) { e.preventDefault(); b[(i + (KD[e.code] === 2 ? 1 : -1) + b.length + (i < 0 && KD[e.code] === 0 ? 1 : 0)) % b.length].focus(); } return; }
  if (mode !== 'play') return; const d = KD[e.code]; if (d !== undefined) { e.preventDefault(); if (e.repeat) return; held = d; press(d); return; }
  if (e.code === 'KeyZ' || e.code === 'KeyU' || e.code === 'Backspace') { e.preventDefault(); undo(); return; } if (e.repeat) return;
  const k = { KeyH: 'hint', KeyG: 'wing', KeyQ: 'mirror', KeyE: 'bell', KeyB: 'book', KeyX: 'book', Escape: 'menu' }[e.code]; if (k) { if (k === 'wing' && !G.has(S, 'wing')) return; command(k); return; }
  if (/^Digit[1-7]$/.test(e.code)) { const t = TOOL_IDS[+e.code[5] - 1]; if (S.tools[+e.code[5] - 1]) command('t:' + t); return; } if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (ENT[S.E[S.f][S.p]]?.t === 'stair') act(R => G.climb(R)); }
}
let ptr = null, idle = 0;
function pointers() {
  const c = $('#gl'); c.addEventListener('pointerdown', e => { idle = 0; A.init(); if (mode !== 'play') return; const p = stage.pick(e.clientX, e.clientY); ptr = { x: e.clientX, y: e.clientY, p, t: performance.now(), sw: 0 }; if (e.pointerType !== 'mouse') ptr.lp = setTimeout(() => { if (ptr && !ptr.sw) { ptr.long = 1; tipFor(p, e.clientX, e.clientY - 60); if (!$('#tip').hidden && navigator.vibrate) navigator.vibrate(8); } }, 380); });
  addEventListener('pointermove', e => { stage.mx = (e.clientX / innerWidth - .5) * 2; stage.my = (e.clientY / innerHeight - .5) * 2; if (e.pointerType === 'mouse' && mode === 'play' && e.target === c) { const p = stage.pick(e.clientX, e.clientY); stage.hover = p >= 0 ? p : null; tipFor(p, e.clientX, e.clientY); } else if (e.pointerType === 'mouse') { $('#tip').hidden = true; } if (!ptr || e.pointerType === 'mouse') return; const dx = e.clientX - ptr.x, dy = e.clientY - ptr.y; if (ptr.long) { if (Math.hypot(dx, dy) > 26 && performance.now() - ptr.t < 900) { ptr.long = 0; $('#tip').hidden = true; } else return; } if (Math.hypot(dx, dy) > 26) { clearTimeout(ptr.lp); const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0); if (!ptr.sw || performance.now() - ptr.sw > 150 || ptr.d !== d) { ptr.sw = performance.now(); ptr.d = d; ptr.x = e.clientX; ptr.y = e.clientY; press(d); } } });
  const up = e => { if (!ptr) return; clearTimeout(ptr.lp); const q = ptr; ptr = null; if (q.long) { $('#tip').hidden = true; return; } if (!q.sw && e.type === 'pointerup' && q.p >= 0) walk(q.p); }; addEventListener('pointerup', up); addEventListener('pointercancel', up); c.addEventListener('contextmenu', e => { e.preventDefault(); if (mode === 'play') undo(); });
}
function gamepad() { const g = navigator.getGamepads?.()[0]; if (!g) return; const b = i => g.buttons[i]?.pressed, a = g.axes, d = b(12) || a[1] < -.6 ? 0 : b(15) || a[0] > .6 ? 1 : b(13) || a[1] > .6 ? 2 : b(14) || a[0] < -.6 ? 3 : null, P = gamepad.p || {}; const n = { d, a: b(0), b: b(1), x: b(2), y: b(3), s: b(9) }; if (d !== P.d) { held = d; if (d != null && $('#dlg').hidden) press(d); } if (n.a && !P.a) { if (!$('#dlg').hidden) dlgNext?.(); else if (!$('#modal').hidden) (document.activeElement?.closest('#modal button') || $('#modal .k') || $('#modal main button'))?.click(); else if (mode === 'title') (document.activeElement?.closest('nav button') || $('#title nav button'))?.click(); else if (S && ENT[S.E[S.f][S.p]]?.t === 'stair') act(R => G.climb(R)); } if (n.b && !P.b) { if (modalClose) modalClose(); else undo(); } if (n.x && !P.x) command('hint'); if (n.s && !P.s) command('menu'); gamepad.p = n; }

// ───────────── 启动
async function main() {
  await Promise.all([loadArt(), document.fonts?.ready]); stage = new Stage($('#gl'), $('#ov')); stage.speed = cfg.speed; const q = cfg.q < 0 ? (touch ? 1 : 2) : cfg.q; if (q !== 2) stage.setQuality(q); if (seen.gold) stage.heroHue('gold');
  addEventListener('resize', () => { stage.resize(); layout(); }); addEventListener('keydown', keydown); addEventListener('keyup', e => { if (KD[e.code] === held) held = null; }); addEventListener('blur', () => { held = null; }); pointers(); pad(); title();
  document.addEventListener('visibilitychange', () => { A.suspend(document.hidden); if (document.hidden) save(); }); addEventListener('pagehide', save); addEventListener('pointerdown', () => A.init(), { capture: true }); addEventListener('keydown', () => A.init(), { capture: true });
  let last = performance.now(), slow = 0, frames = 0, sec = 0; const loop = t => { const dt = Math.min(.1, (t - last) / 1000); last = t; gamepad(); if (!window.__pause) stage.render(dt); if (mode === 'play') { run.time += dt; idle += dt; if (idle > 60 && !busy && $('#dlg').hidden && $('#modal').hidden) { idle = -240; talk(T.EGG.idle); } if ((sec += dt) > 12) { sec = 0; if (!busy) { save(); const M = seen.mon ||= {}; for (const i of S.E[S.f]) if (ENT[i]?.t === 'mon') M[ENT[i].id] = 1; store.set('seen', seen); } } } if (cfg.q < 0 && frames++ > 40 && !document.hidden) { slow = slow * .96 + dt * .04; if (slow > .034 && stage.q > 0 && frames > 150) { stage.setQuality(stage.q - 1); frames = 0; slow = 0; layout(); } } requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
// 安卓返回键：关弹窗 / 翻对话 / 开菜单；标题画面返回 false，让系统退到桌面
window.__back = () => { if (!$('#dlg').hidden) { dlgNext?.(); return true; } if (!$('#modal').hidden) { modalClose?.(); return true; } if (mode === 'play') { if (!busy) command('menu'); return true; } return mode !== 'title'; };
// 测试接口：自动通关脚本用
window.__ember = { get S() { return S; }, set S(v) { S = v; }, get mode() { return mode; }, get busy() { return busy; }, get stage() { return stage; }, get hist() { return hist; }, G, begin, act, move, hud, title, auto(v) { auto = v; }, load, command, talk, undo, walk };
main().catch(e => { console.error(e); document.body.insertAdjacentHTML('beforeend', `<p style="position:fixed;inset:auto 0 0;padding:20px;background:#400;z-index:99">启动失败：${esc(e.message)}。这个游戏需要 WebGL 2，请换一个较新的浏览器试试。</p>`); });
