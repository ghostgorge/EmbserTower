// 详情页：完整的四十层。标题、对话、图鉴、存档、设置都直接画在场景里，没有弹窗。
import * as T from '../../src/story.js';

export const ACH = {
  rust: ['松开的誓言', '放维恩回家'], heart: ['两次心跳', '让塞蕾重新听见自己'], song: ['第二个音', '陪伊瑟唱完那首歌'], face: ['棕色的眼睛', '告诉洛可他忘了什么'], clock: ['三点零一分', '让奥托的钟继续走'], pain: ['疼就对了', '让巴隆记起什么是疼'], name: ['绕两圈', '叫出薇拉的名字'], king: ['第九位', '打败灰烬王'],
  arts: ['八样东西', '集齐全部神器'], relics: ['都带着呢', '找到七件遗物'], dawn: ['早上', '看到黎明'], loop: ['椅子还是温的', '坐了下来'], night: ['身后的脚步声', '踩灭了火'], home: ['回家吃饭', '其实你可以往上走的'],
  clean: ['一滴血没掉', '无伤打败十只怪'], thrift: ['一分没花', '不用祭坛打败巴隆'], hard: ['炉心', '在最高难度通关'],
  konami: ['上上下下', '你居然还记得'], moon: ['月有阴晴', '月亮眨了眼'], cat: ['第九条命', '摸了九次猫'], wall: ['墙也会疼', '跟一堵墙过不去'], pipe: ['另一座塔', '找到绿色的管子'], old: ['拿上这个', '一个人走太危险了'], three: ['凌晨三点', '在三点整走进钟楼'],
};
const SECRET = ['konami', 'moon', 'cat', 'wall', 'pipe', 'three', 'home'], BOSSACH = ['', 'rust', 'heart', 'song', 'face', 'clock', 'pain', 'name', 'king'], KON = '00223131', NUM = '一二三四五六七八';

export function createDetail(app) {
  const { hud, G, D, A, C, H, sprite, icon, lay, save, persist, cloud, pack, unpack, tone, chMusic } = app, { ENT, INFO, NN, N } = G, { MONSTERS, ARTS, ART_IDS, TOOLS, TOOL_IDS, ITEMS, KEY_NAME, SWORDS, SHIELDS, RELICS, CHAPTERS, DIFF, TRAITS, traitsOf, chapterOf, altarCost, altarGain, potion } = D;
  const stage = app.makeStage(); let mode = 'title', msg = null, dlg = null, card = null, pg = null, tip = null, ptr = null, cps = {}, sec = 0, idle = 0, undos = 0, wallHits = [0, -1], moon = 0, wink = 0, swipes = '', shown = {}, lastArts = -1, barTop = 0, statBot = 0;
  const pic = (sp, hue) => { const s = sprite(sp, hue); return { c: s.c, w: s.w, h: s.h }; }, mpic = (m) => pic(m.sp, m.hue), ipic = (id, ch) => ({ c: icon(id, ch) }), relN = () => RELICS.filter((r, i) => P.S.relics >> i & 1).length;
  const say = (t, s = 3.2, gold = false) => { msg = { t, e: s, gold }; hud.dirty = true; }, banner = (a, b) => { stage.banner = { a, b, t: 0 }; };
  const grant = (k) => { if (save.ach[k]) return; save.ach[k] = Date.now(); persist(); say(`成就　${ACH[k][0]}`, 3.2, true); A.play('egg'); };

  // ───────────── 对话、选择、整页
  const talk = (lines, { black = false } = {}) => { if (!lines?.length) return Promise.resolve(); return new Promise((res) => { P.path = []; dlg = { lines, i: -1, black, res }; next(); }); };
  function next() { if (!dlg) return; if (dlg.i >= 0 && dlg.n < dlg.full.length) { dlg.n = dlg.full.length; hud.dirty = true; return; } if (++dlg.i >= dlg.lines.length) return endTalk(); const l = dlg.lines[dlg.i], k = l.indexOf('|'); dlg.who = k < 0 ? '' : l.slice(0, k); dlg.full = k < 0 ? l : l.slice(k + 1); dlg.n = 0; dlg.f = 0; hud.dirty = true; }
  function endTalk() { const r = dlg.res; dlg = null; hud.dirty = true; r(); }
  /** 场景里的一段问话，选一个再继续 */
  const ask = (title, text, opts, must) => new Promise((res) => { P.path = []; card = { title, text, opts, must, res: (v) => { card = null; hud.dirty = true; res(v); } }; hud.dirty = true; });
  const page = (title, items, must) => new Promise((res) => { P.path = []; pg = { title, items, must, y: 0, max: 0, res: (v) => { pg = null; hud.dirty = true; res(v ?? null); } }; hud.dirty = true; });

  const P = app.createPlay(stage, {
    live: (inside) => mode === 'play' && (inside || (!dlg && !card && !pg)), say, changed: () => { hud.dirty = true; if (P.S && P.S.arts !== lastArts) { lastArts = P.S.arts; layout(); } },
    fought: (e) => { if (!e.dmg) { P.run.clean = (P.run.clean || 0) + 1; if (P.run.clean >= 10) grant('clean'); } },
    art: async (id) => { await talk(T.ART[id]); if (ART_IDS.every((a) => G.has(P.S, a))) grant('arts'); },
    relic: async (i) => { await talk([`|「${RELICS[i].name}」\n${RELICS[i].desc}`, T.RELIC[i]]); if (P.S.relics === 127) grant('relics'); },
    npc, boss: bossDown, ambush, floor: arrived,
    exit: async () => { const go = await ask('塔门', '门还开着，外面的风是凉的。\n走出去，这个故事就到此为止了。', [{ v: 1, n: '走出去', sub: '回家' }, { v: 0, n: '再想想', k: 1 }]); if (go) { P.busy = true; P.S.over = 'exit'; await stage.wipe(1); await ending('exit'); P.busy = false; } },
    duel: (id, b) => ask(MONSTERS[id].name, `这一战要掉 ${b.dmg} 血，打完还剩 ${P.S.hp - b.dmg}。${INFO[P.S.f].weak && !G.weakCount(P.S) ? '\n他身上还没有破绽。这一层的机关也许能削弱他。' : ''}`, [{ v: 1, n: '拔剑', k: 1 }, { v: 0, n: '再准备一下' }]),
    blocked: async (b) => { const t = b.why === 'gate' ? T.GATE[INFO[P.S.f].gate] : T.BLOCK[b.why]; if (!t) return false; A.play('no'); say(t, 4); return true; },
    bumped: async (b) => {
      const S = P.S; if (b.why === 'edge' && S.f === 11 && S.p === 110 && S.dir === 2) { grant('pipe'); await talk(T.EGG.pipe); }
      if (b.why === 'wall') { const k = S.f * 121 + b.p; wallHits = wallHits[1] === k ? [wallHits[0] + 1, k] : [1, k]; if (wallHits[0] === 7) await talk(T.EGG.wall7); if (wallHits[0] === 20) { stage.shake = 1; A.play('boss'); grant('wall'); await talk(T.EGG.wall20); } }
    },
  });

  // ───────────── 存档
  const store = () => { const S = P.S; if (!S || mode !== 'play' || S.over) return; save.auto = { s: pack(S), f: S.f, cps: { ...cps }, run: { ...P.run }, t: Date.now() }; persist('auto'); };
  const meet = () => { const M = save.seen.mon ||= {}; for (const i of P.S.E[P.S.f]) if (ENT[i]?.t === 'mon') M[ENT[i].id] = 1; };
  function load(s) { stage.lift = 0; stage.zoomT = 1; stage.focusP = null; shown = {}; P.show(unpack(s)); A.music(chMusic(P.S)); store(); }
  function applyCfg() { stage.speed = save.cfg.speed; P.showTags = !!save.cfg.tags; if (P.S && mode === 'play') P.changed(); }

  // ───────────── 剧情点
  async function arrived(e) {
    const S = P.S, f = S.f, c = chapterOf(f); meet();
    if (e.first) {
      cps[f] = pack(S); const start = CHAPTERS[c - 1].from === f; banner(start ? CHAPTERS[c - 1].name : INFO[f].name, start ? `第${NUM[c - 1]}章` : `${f}F`); if (INFO[f].boss) A.play('boss'); if (start || INFO[f].boss) await P.wait(1.6 * stage.speed);
      if (T.FLOOR[f]) await talk(T.FLOOR[f]); const d = new Date(); if (f === 25 && d.getHours() % 12 === 3 && d.getMinutes() < 5) { grant('three'); await talk(T.EGG.clock); }
    } store();
  }
  async function ambush() { A.play('boss'); stage.shake = 1.4; stage.flash = 1; await P.wait(0.4); await stage.wipe(1); A.stopMusic(); await talk(T.AMBUSH, { black: true }); shown = {}; P.hist = []; stage.build(P.S); P.changed(); A.music(1); await stage.wipe(0); cps[2] = pack(P.S); banner('遗忘地牢', '2F'); await P.wait(0.8); await talk(T.FLOOR[2]); P.hist = []; store(); }
  async function bossDown(id) {
    const n = +id.slice(4), S = P.S; A.stopMusic(); await P.wait(0.5); P.changed(); if (n === 8) return finale(); await talk(T.BOSS[id]); grant(BOSSACH[n]); if (n === 6 && !S.altar) grant('thrift');
    if (n === 1) { A.play('art'); await stage.hold(icon('wing'), 1.4); P.changed(); banner(ARTS.wing.name, ''); await talk(T.ART.wing); stage.unhold(); if (ART_IDS.every((a) => G.has(S, a))) grant('arts'); } A.music(chapterOf(S.f)); store();
  }
  async function npc(id) {
    const S = P.S; if (id === 'altar') return altar();
    if (id === 'cat') { if (!S.talked.includes(id)) S.talked.push(id); A.play('meow'); const n = save.ach.pet = (save.ach.pet || 0) + 1; persist(); await talk(n === 9 ? ['猫|喵！', '|猫绕着你走了一圈，然后在你的影子里坐下来，像是打算一直坐到你回来。'] : T.NPC.cat[(n - 1) % T.NPC.cat.length]); if (n >= 9) grant('cat'); return; }
    const first = !S.talked.includes(id), W = /^w[2-8]$/.test(id), i = W ? +id[1] - 2 : 0, lines = T.NPC[id]; if (W && !(S.relics >> i & 1)) return talk([lines[0], '|' + ['他想摸一摸剑柄上的什么，摸了个空。', '她的手停在头顶，那里少了点什么。', '她把手放在嘴边，又放下了。', '他低头找着什么，像少了一张纸。', '他习惯性地去掏口袋，口袋是空的。', '他在膝盖上比了个很小的高度，没说话。', '她翻开书，书里没有夹着东西。'][i]]);
    await talk(lines); if (first) { await P.perform(G.talk(S, id)); P.changed(); }
  }
  async function altar() {
    const S = P.S; if (!S.talked.includes('altar')) { S.talked.push('altar'); await talk([...T.EGG.alone, '|得到了「圣水」。', ...T.NPC.altar]); S.tools[TOOL_IDS.indexOf('holy')]++; grant('old'); P.changed(); }
    const buy = (k) => { const f = S.altar === 24 && !S.gift; if (f) { S.gift = 1; S.gold += altarCost(S.altar); } if (G.altarBuy(S, k)) { A.play('buy'); stage.burst(S.p % N - 5, 0.4, (S.p / N | 0) - 5, 24, '#c080ff', { g: -1, up: 1.6, v: 0.8 }); P.changed(); } else if (f) { S.gift = 0; } };
    await page('秤婆婆的祭坛', () => { const c = altarCost(S.altar), g = altarGain(S.f), free = S.altar === 24 && !S.gift; return [{ head: `金子 ${S.gold}`, sub: free ? '这回算了，送你' : `这回要 ${c}`, color: C.gold, pic: pic('necromancer', 'violet') }, { p: '越买越贵，这是规矩。', color: C.dim }, { btns: [['hp', `生命 +${g.hp}`, S.hp], ['atk', `攻击 +${g.atk}`, S.atk], ['def', `防御 +${g.def}`, S.def]].map(([k, n, v]) => ({ n, sub: `现在 ${v}`, off: S.gold < c && !free, fn: () => buy(k) })) }]; });
  }
  async function finale() {
    const S = P.S; grant('king'); await talk(T.FINAL.boss); const n = relN(), k = await ask('最后的火', `你带来了 ${n} 件遗物。`, T.FINAL.choices.map(([v, a, d]) => ({ v, n: a, sub: v === 'dawn' && n < 7 ? `还差 ${7 - n} 件遗物` : d, off: v === 'dawn' && n < 7, k: v === 'dawn' && n === 7 })), true);
    S.over = k; if (k === 'dawn') { A.music(A.DAWN); mode = 'end'; layout(); await stage.dawn(7); } else { A.music(A.TITLE); await stage.wipe(1); } await ending(k);
  }
  async function ending(k) {
    const S = P.S, run = P.run; mode = 'end'; stage.setTags([]); layout(); const E = T.ENDING[k]; await talk(E.lines, { black: k !== 'dawn' }); grant({ exit: 'home', loop: 'loop', night: 'night', dawn: 'dawn' }[k]); if (k !== 'exit' && S.diff === 2) grant('hard'); save.seen['end_' + k] = 1;
    save.auto = k !== 'exit' && cps[40] ? { s: cps[40], f: 40, cps: { ...cps }, run: { ...run }, t: Date.now() } : null; persist('auto');     // 通关后「继续」回到 40 层入口，别的结局不用从头再打
    const rel = relN(), rank = k === 'exit' ? '汤' : (rel * 8 + S.diff * 12 + Math.min(20, S.hp / 400) + Math.max(0, 20 - run.undo / 8)) > 78 ? '晨星' : rel >= 5 ? '灯塔' : rel >= 2 ? '炬火' : '余烬';
    await page(`结局　${E.name}`, [{ big: rank }, k === 'exit' ? null : { stats: [['难度', DIFF[S.diff].name], ['打倒', S.kills], ['流血', S.lost], ['步数', S.steps], ['遗物', rel + '/7'], ['祭坛', S.altar], ['撤销', run.undo], ['用时', Math.round(run.time / 60) + ' 分']] }, { p: k === 'dawn' ? '谢谢你陪他们走完这一程。' : k === 'exit' ? '还有别的结局。塔门一直开着。' : '还有别的结局。点「继续」会回到第 40 层，也能从菜单回到更早的楼层。', color: C.dim }, { btns: [{ n: '回到塔门', k: 1, v: 1 }], center: 1 }], true); title();
  }

  // ───────────── 说明
  function foeItems(id, p, f) {
    const S = P.S, m = MONSTERS[id], b = G.battle(S, id, p, f || S.f), t = b.ok ? G.thresholds(S, id, p, 3) : [], w = m.boss && INFO[S.f].weak ? G.weakCount(S) : 0;
    return [{ head: m.name, sub: b.ok ? (b.dmg ? `掉 ${b.dmg} 血` : '无伤') : `打不动，攻击要 ${b.need}`, color: tone(b, S.hp), pic: mpic(m) }, { stats: [['生命', b.x.hp], ['攻击', b.x.atk], ['防御', b.x.def], b.x.mag ? ['魔攻', b.x.mag] : ['金币', b.x.gold]] },
      ...traitsOf(m).map((x) => ({ p: `${TRAITS[x][0]}：${TRAITS[x][1]}`, size: 27 })), w ? { p: `破绽 ×${w}：机关已经削弱了他`, size: 27, color: C.gold } : null, b.ok && b.dmg ? { p: `${b.turns} 回合。${t.map(([d, v]) => `攻 +${d} 少掉 ${v}`).join('，')}`, size: 27, color: C.dim } : null];
  }
  function tipItems(p) {
    const S = P.S; if (p == null || p < 0) return null; const e = ENT[S.E[S.f][p]], c = S.T[S.f][p], X = G.TC, f = S.f, ch = chapterOf(f), one = (a, b) => [{ h: a }, { p: b, size: 28 }]; if (e?.t === 'mon') return foeItems(e.id, p);
    if (e?.t === 'art') return one(ARTS[e.id].name, ARTS[e.id].desc);
    if (e?.t === 'item') { const i = ITEMS[e.id] || TOOLS[e.id], v = { a: `攻击 +${ch}`, s: `防御 +${ch}`, m: `魔防 +${ch * 2}`, h: `生命 +${potion(f)}`, H: `生命 +${potion(f, 1)}`, w: `攻击 +${8 + 2 * ch}`, W: `防御 +${8 + 2 * ch}`, $: `金币 +${20 * ch}` }[e.id], n = e.id === 'w' ? SWORDS[f] : e.id === 'W' ? SHIELDS[f] : e.id === 'Q' ? RELICS.find((r) => r.floor === f)?.name : i.name; return one(n || i.name, v || i.desc); }
    if (e?.t === 'door') return one({ y: '黄门', b: '蓝门', r: '红门' }[e.c], `你有 ${S['k' + e.c]} 把${KEY_NAME[e.c]}`); if (e?.t === 'gate') return one('机关门', T.GATE[INFO[f].gate] || ''); if (e?.t === 'boulder') return one('巨石', '有护手就能推');
    if (c === X.fake && G.has(S, 'lantern')) return one('暗墙', '能直接走进去'); const t = { [X.crack]: ['裂墙', '锤子一撞就碎'], [X.vine]: ['荆棘', '提灯能烧掉'], [X.brazier]: ['冷火盆', '提灯能点亮'], [X.water]: [ch === 6 || f > 35 ? '岩浆' : '深水', '法杖能冻住'], [X.pit]: ['深坑', '巨石能填，钩爪能过'], [X.hook]: ['钩桩', '隔着坑正对它走过去'], [X.lever]: ['拉杆', '撞一下'], [X.crystal]: ['相位水晶', '撞一下，红蓝互换'], [X.m1]: ['转镜', '撞一下转 90°'], [X.m2]: ['转镜', '撞一下转 90°'], [X.recv]: ['受光石', '等一道光'], [X.plate]: ['压板', '要巨石压住'], [X.swamp]: ['毒沼', `每踩一格掉 ${Math.round(potion(f) * 0.15 * DIFF[S.diff].mul)} 血`] }[c]; return t ? one(...t) : null;
  }

  // ───────────── 命令
  const click = (f) => () => { A.start(); A.play('ui'); f(); hud.dirty = true; };
  function command(k) {
    if (mode !== 'play') return; const S = P.S; idle = 0; if (k === 'undo') { if (P.undo() && ++undos === 50) void talk(T.EGG.undo50); return; } if (P.busy) return;
    if (k === 'menu') return menu(); if (k === 'book') return book(); if (k === 'bag') return bag();
    if (k === 'hint') { const h = H.hint(S), R = G.clone(S), o = []; for (const d of h.path.slice(0, 40)) { if (d > 3) break; const f = R.f, ev = G.step(R, d); for (const e of ev) if (e.t === 'move') o.push(e.to); else if (e.p != null && e.t !== 'recv') o.push(e.p); if (R.f !== f) break; } stage.route = o; P.run.hints = (P.run.hints || 0) + 1; say('烛：' + h.text + (h.path.includes(4) ? ' 中间要照一次镜子。' : '') + (h.path.includes(5) ? ' 中间要摇一次铃。' : ''), 5); return; }
    if (k === 'mirror') return P.act((R) => G.useMirror(R)); if (k === 'bell') return P.act((R) => G.useBell(R)); if (k === 'wing') return fly(); if (k === 'frost') return say(ARTS.frost.desc, 5);
  }
  async function fly() {
    const S = P.S; if (S.f === 40) return say(T.BLOCK.sealed); const f = await page('归巢之羽', [{ p: '飞回当前这层，会落在入口，机关复位。', color: C.dim }, { cols: 3, grid: S.visited.slice().sort((a, b) => b - a).map((f) => { const l = S.E[f].filter((i) => ENT[i]?.t === 'mon').length, it = S.E[f].filter((i) => ENT[i]?.t === 'item').length; return { v: f, n: `${f}F ${INFO[f].name}`, sub: l || it ? `怪${l}　物${it}` : '清空了', k: f === S.f }; }) }]); if (f) void P.act((R) => G.flyTo(R, f));
  }
  async function bag() {
    const S = P.S, use = (t) => async () => { pg.res(); if (TOOLS[t].aim) { P.aim = t; say(`${TOOLS[t].name}：点身边一格，或朝那边滑`, 60); return; } if (await ask(TOOLS[t].name, TOOLS[t].desc, [{ v: 1, n: '用掉它', k: 1 }, { v: 0, n: '先留着' }])) void P.act((R) => G.useTool(R, t)); };
    const tools = TOOL_IDS.filter((t, i) => S.tools[i]), arts = ART_IDS.filter((a) => G.has(S, a)), rel = RELICS.map((r, i) => [r, i]).filter(([, i]) => S.relics >> i & 1);
    await page('行囊', [{ h: '道具' }, ...(tools.length ? tools.map((t) => ({ n: `${TOOLS[t].name} ×${S.tools[TOOL_IDS.indexOf(t)]}`, sub: TOOLS[t].desc, pic: ipic(t), acts: [{ n: '用', k: 1, fn: use(t) }] })) : [{ p: '还没有道具。', color: C.dim }]), { h: '神器' }, ...(arts.length ? arts.map((a) => ({ n: ARTS[a].name, sub: ARTS[a].desc, pic: ipic(a) })) : [{ p: '还没有神器。', color: C.dim }]), { h: `遗物　${rel.length}/7` }, ...rel.map(([r, i]) => ({ n: r.name, sub: r.desc, pic: ipic('Q', i + 1) }))]);
  }
  async function book() {
    const S = P.S, here = new Map(); for (let p = 0; p < NN; p++) { const e = ENT[S.E[S.f][p]]; if (e?.t === 'mon') { const o = here.get(e.id) || here.set(e.id, { p, n: 0 }).get(e.id); o.n++; } } meet();
    const row = (id, p, n) => { const m = MONSTERS[id], b = G.battle(S, id, p, p < 0 ? m.f : S.f); return { d: b.dmg, n: m.name + (n > 1 ? ` ×${n}` : ''), sub: `血${b.x.hp} 攻${b.x.atk} 防${b.x.def}${b.x.mag ? ` 魔${b.x.mag}` : ''}${traitsOf(m).length ? '　' + traitsOf(m).map((t) => TRAITS[t][0]).join('、') : ''}`, pic: mpic(m), r: b.ok ? String(b.dmg) : '打不动', rc: tone(b, S.hp), fn: click(async () => { const back = pg; pg = null; await page(m.name, foeItems(id, p, p < 0 ? m.f : 0)); pg = back; hud.dirty = true; }) }; };
    const old = Object.keys(save.seen.mon || {}).filter((id) => MONSTERS[id] && !here.has(id)).reverse(); await page('怪物', [{ h: here.size ? '这一层的怪' : '这一层清干净了' }, ...[...here].map(([id, o]) => row(id, o.p, o.n)).sort((a, b) => a.d - b.d), old.length ? { h: '见过的怪' } : null, ...old.map((id) => row(id, -1, 1))]);
  }
  async function menu() {
    const k = await page('菜单', [{ btns: [['go', '继续'], ['cp', '回到某一层刚进来的时候'], ['slot', '手动存档 / 读档'], ['set', '设置'], ['ach', '成就'], ['story', '重看剧情'], ['help', '玩法说明'], ['title', '存档并回到标题']].map(([v, n]) => ({ v, n, k: v === 'go' })) }]);
    if (k === 'cp') { const f = await page('存档点', [{ p: '每层第一次进来时会自动记一个。回去之后，后面的进度就没有了。', color: C.dim }, { cols: 2, grid: Object.keys(cps).map(Number).sort((a, b) => b - a).map((f) => { const s = JSON.parse(cps[f]); return { v: f, n: `${f}F ${INFO[f].name}`, sub: `血${s.hp} 攻${s.atk} 防${s.def}` }; }) }]); if (f) { P.hist.push(P.S); load(cps[f]); } }
    else if (k === 'slot') await slots(); else if (k === 'set') await settings(); else if (k === 'ach') await achs(); else if (k === 'help') await help(); else if (k === 'story') await stories(); else if (k === 'title') { store(); title(); }
  }
  async function slots() {
    const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
    await page('手动存档', () => save.slots.map((x, i) => ({ n: `第 ${i + 1} 格`, sub: x ? `${x.f}F ${INFO[x.f].name}　血${x.hp}　${when(x.t)}` : '空的', acts: [{ n: '存', fn: () => { const S = P.S; save.slots[i] = { f: S.f, hp: S.hp, t: Date.now(), s: pack(S), cps: { ...cps }, run: { ...P.run } }; persist('slot' + i); pg.res(); say(cloud.ok ? '存好了' : '先记在这里，云存档连上后再同步'); } }, { n: '读', off: !x, fn: () => { cps = { ...x.cps }; P.run = { ...x.run }; P.hist = []; pg.res(); load(x.s); } }] })));
  }
  const settings = () => { const c = save.cfg, seg = (k, n, o) => ({ n, v: c[k], seg: o, fn: (v) => { c[k] = v; persist('cfg'); app.applyCfg(); hud.dirty = true; A.play('ui'); } }), V = [[0, '关'], [1, '小'], [2, '中'], [3, '大']]; return page('设置', () => [seg('m', '音乐', V), seg('s', '音效', V), seg('speed', '动画', [[1, '普通'], [1.6, '快'], [3, '飞快']]), seg('tags', '显示伤害', [[1, '开'], [0, '关']])]); };
  const achs = () => page(`成就　${Object.keys(ACH).filter((k) => save.ach[k]).length}/${Object.keys(ACH).length}`, Object.entries(ACH).map(([k, [n, d]]) => ({ n: save.ach[k] ? n : '？？？', sub: save.ach[k] || !SECRET.includes(k) ? d : '还没有人发现', dimmed: !save.ach[k] })));
  const help = () => page('玩法说明', [{ p: '走到怪身上就会打，走到门上就会开。每一仗掉多少血都写在怪脚下，不靠运气，只靠顺序。' }, { h: '怎么走' }, { p: '点一个格子自己走过去，或者在屏幕上滑动。按住怪看详情。' }, { h: '怎么变强' }, { p: '红宝石加攻，蓝宝石加防，绿宝石加魔防。攻击过了「临界」，少打一回合，就能少掉一大截血。怪物卡片上写着还差几点。' }, { h: '怎么用神器' }, { p: '撞上去就用：提灯撞荆棘，护手撞石头，法杖撞水，钩爪撞坑，锤子撞裂墙。只有镜、铃、羽要按按钮。' }, { h: '走错了' }, { p: '撤销不限次数。菜单里能回到任何一层刚进来的时候。实在想不出来，问烛。' }]);
  async function stories() { const L = [['序章', T.PROLOGUE.map((x) => '|' + x)], ...P.S.visited.filter((f) => T.FLOOR[f]).sort((a, b) => a - b).map((f) => [`${f}F ${INFO[f].name}`, T.FLOOR[f]]), ...[1, 2, 3, 4, 5, 6, 7].filter((b) => P.S.bosses >> b & 1).map((b) => [MONSTERS['boss' + b].name, T.BOSS['boss' + b]])], i = await page('重看剧情', [{ cols: 2, ch: 88, grid: L.map(([n], i) => ({ v: i, n })) }]); if (i != null) await talk(L[i][1]); }

  // ───────────── 标题
  function title() {
    mode = 'title'; P.busy = false; P.path = []; P.queued = null; P.aim = null; dlg = card = pg = tip = msg = null; stage.unhold(); stage.banner = null; stage.route = null; stage.tweens.length = 0; const t = G.newGame(1); t.f = save.auto?.f > 1 ? save.auto.f : 13; t.p = INFO[t.f].down < 0 ? INFO[t.f].start : INFO[t.f].down; t.arts = 255;
    stage.fade = 1; stage.build(t); stage.hero.visible = false; stage.setTags([]); stage.focusP = null; stage.zoomT = stage.zoom = 0.74; stage.pitch = 0.4; stage.lift = 3.4; layout(); A.music(A.TITLE); hud.dirty = true;
  }
  async function begin(sv, diff = 1, from = null) {
    P.hist = []; P.path = []; undos = 0; shown = {}; msg = null; stage.lift = 0; stage.zoomT = 1; stage.focusP = null; mode = 'intro'; await stage.wipe(1); const enter = (S) => { P.S = S; mode = 'play'; stage.zoom = 1; stage.build(S); P.changed(); layout(); A.music(chMusic(S)); return stage.wipe(0); };
    if (sv) { cps = { ...sv.cps }; P.run = { ...sv.run }; await enter(unpack(sv.s)); return; }
    cps = {}; P.run = { time: 0, undo: 0 }; A.stopMusic(); await talk(T.PROLOGUE.map((x) => '|' + x), { black: true });
    if (from) { await talk(T.AMBUSH, { black: true }); const S0 = G.newGame(1); G.fallToPrison(S0); cps[2] = pack(S0); if (from.f > 2) cps[3] = pack(from); await enter(G.clone(from)); banner(INFO[from.f].name, `${from.f}F`); store(); await P.wait(1); await talk(T.FLOOR[from.f]); return; }
    const S = G.newGame(diff); await enter(S); cps[1] = pack(S); banner(CHAPTERS[0].name, '第一章'); store(); await P.wait(1); await talk(T.FLOOR[1]); say('点格子走路，点楼梯上楼', 5);
  }
  const pick = async () => { const sv = save.auto, d = await ask('选一个难度', sv ? '开始新的一局会覆盖自动存档，手动存档还在。' : '难度只影响怪物的伤害，地图和剧情都一样。', DIFF.map((x, i) => ({ v: i, n: x.name, sub: x.desc, k: i === 1 }))); if (d != null) void begin(null, d); };

  function layout() {
    const { safe, S, H: HH } = hud; if (mode !== 'play') { stage.setSafe(0, mode === 'title' ? hud.h * 0.02 : 0, 0, mode === 'title' ? hud.h * 0.34 : 0); hud.dirty = true; return; }
    const ar = P.S?.arts; statBot = safe.t + (ar ? 226 : 176); barTop = safe.b - 96 - (ar & 204 ? 108 : 0); stage.setSafe(0, (statBot + 62) * S, 0, (HH - barTop + 4) * S); hud.dirty = true;
  }

  // ───────────── 画
  function drawTitle() {
    const { safe, g, H: HH } = hud, sv = save.auto, from = sv ? null : app.feedPlayed?.(), wait = cloud.busy, gr = g.createLinearGradient(0, HH * 0.42, 0, HH); gr.addColorStop(0, 'rgba(10,7,14,0)'); gr.addColorStop(0.45, 'rgba(10,7,14,.72)'); gr.addColorStop(1, 'rgba(10,7,14,.94)'); g.fillStyle = gr; g.fillRect(0, HH * 0.42, 720, HH * 0.58 + 2);
    const mx = 560, my = safe.t + 130, R = 62; const mg = g.createRadialGradient(mx - 14, my - 18, 4, mx, my, R); mg.addColorStop(0, '#fff8e4'); mg.addColorStop(0.6, '#e8d8b8'); mg.addColorStop(1, '#b09c88'); g.beginPath(); g.arc(mx, my, R, 0, 7); g.fillStyle = mg; g.fill(); g.fillStyle = wink > 0 ? '#5a4a44' : 'rgba(150,130,110,.4)'; for (const [a, b, r] of [[-20, 12, 13], [18, -16, 8]]) { g.beginPath(); if (wink > 0 && a < 0) g.rect(mx - 34, my, 28, 5); else g.arc(mx + a, my + b, r, 0, 7); g.fill(); }
    hud.hit('moon', mx - R, my - R, R * 2, R * 2, () => { A.play('gem'); if (++moon === 7) { wink = 1.6; grant('moon'); say(T.EGG.moon); } });
    const rows = (sv || from ? 1 : 0) + 1, y0 = safe.b - rows * 116 - 100, b = hud.band(y0, safe.b), w = Math.min(560, b.w), x = 360 - w / 2; hud.text('烬塔', 360, y0 - 170, 176, { align: 'center', color: '#ffe9c4', stroke: 18 }); hud.text('最后的守夜人', 360, y0 - 54, 36, { align: 'center', color: C.gold, stroke: 8 });
    let y = y0; if (sv) { hud.button('cont', x, y, w, 100, click(() => begin(sv)), { label: '继续', sub: `${sv.f}F ${INFO[sv.f].name}`, size: 38, key: true }); y += 116; } else if (from) { hud.button('cont', x, y, w, 100, click(() => begin(null, 1, from)), { label: '接着刚才的进度', sub: `${from.f}F ${INFO[from.f].name}　守夜人难度`, size: 34, key: true }); y += 116; }
    hud.button('new', x, y, w, 100, click(pick), { label: wait ? '正在读取存档' : '开始登塔', size: 38, key: !sv && !from, on: !wait }); y += 116; const c = (w - 24) / 3; [['ach', '成就', achs], ['set', '设置', settings], ['help', '玩法', help]].forEach(([k, n, f], i) => hud.button(k, x + i * (c + 12), y, c, 88, click(f), { label: n, size: 30 }));
    if (msg) hud.text(msg.t, 360, safe.t + 250, 30, { align: 'center', stroke: 8, color: msg.gold ? C.gold : C.ink, max: b.w });
  }
  function drawPlay() {
    const { safe, g } = hud, S = P.S, t = safe.t, b = hud.band(t, statBot), x = b.l, w = b.w, val = (k, v) => { const o = shown[k]; if (o === undefined || o.v === v) { shown[k] = { v, c: o?.c, e: o?.e || 0 }; } else shown[k] = { v, c: v > o.v ? '#fff6a8' : '#ff6a52', e: 0.6 }; return shown[k].e > 0 ? shown[k].c : C.ink; };
    hud.box(x, t, w, statBot - t, C.bg, C.line); hud.text(`${S.f}F`, x + 18, t + 38, 46, { color: C.gold }); hud.text(INFO[S.f].name, x + 24 + hud.measure(`${S.f}F`, 46), t + 41, 28, { max: w * 0.32 }); hud.pic(icon('h'), x + w - 24 - hud.measure(String(S.hp), 44) - 26, t + 38, 38); hud.text(String(S.hp), x + w - 18, t + 39, 44, { align: 'right', color: val('hp', S.hp) });
    const cw = (w - 36 - 16) / 3; [['攻', 'atk'], ['防', 'def'], ['魔防', 'mdef']].forEach(([n, k], i) => { const X = x + 18 + i * (cw + 8); hud.box(X, t + 72, cw, 46, C.bg2, null, 5); hud.text(n, X + 12, t + 96, 25, { color: C.dim }); hud.text(String(S[k]), X + cw - 12, t + 96, 32, { align: 'right', color: val(k, S[k]), max: cw - 74 }); });
    const it = [['$', S.gold], ['y', S.ky], ['b', S.kb]]; if (S.kr) it.push(['r', S.kr]); let X = x + 22; for (const [id, v] of it) { hud.pic(icon(id), X + 14, t + 146, 30); hud.text(String(v), X + 36, t + 147, 29, { color: val(id, v) }); X += 62 + hud.measure(String(v), 29); }
    RELICS.forEach((r, i) => { const rx = x + w - 24 - (6 - i) * 34, ry = t + 146; if (S.relics >> i & 1) hud.pic(icon('Q', i + 1), rx, ry, 30); else { g.beginPath(); g.arc(rx, ry, 8, 0, 7); g.strokeStyle = 'rgba(240,192,112,.3)'; g.lineWidth = 1.5; g.stroke(); } });
    if (S.arts) ART_IDS.forEach((a, i) => { const aw = (w - 36) / 8, ax = x + 18 + aw * (i + 0.5); if (G.has(S, a)) hud.pic(icon(a), ax, t + 196, 40); else { g.beginPath(); g.arc(ax, t + 196, 5, 0, 7); g.fillStyle = 'rgba(240,192,112,.22)'; g.fill(); } }); hud.hit('bag2', x, t + 122, w, statBot - t - 122, click(bag), 60);
    if (tip) { const h = lay(hud, tip, 0, 0, w - 44, false) + 26; hud.box(x, statBot + 8, w, h, 'rgba(22,16,26,.96)', C.line); lay(hud, tip, x + 22, statBot + 24, w - 44, true); }
    else if (msg) { const L = hud.wrap(msg.t, 30, w - 20); L.slice(0, 3).forEach((s, i) => hud.text(s, 360, statBot + 34 + i * 40, 30, { align: 'center', stroke: 9, color: msg.gold ? C.gold : C.ink })); }
    if (dlg || card) return;
    // 底部的动作键
    const act = []; if (G.has(S, 'mirror')) act.push(['mirror', '镜', S.mirrored.includes(S.f)]); if (G.has(S, 'bell')) act.push(['bell', '铃', false]); if (G.has(S, 'wing')) act.push(['wing', '羽', S.f === 40]); if (G.has(S, 'frost')) act.push(['frost', `冰 ${S.frost}/3`, !S.frost]);
    const row = (list, y, h) => { const B = hud.band(y, y + h), gap = 10, bw = Math.min(150, (B.w - gap * (list.length - 1)) / list.length); let bx = 360 - (bw * list.length + gap * (list.length - 1)) / 2; for (const [k, n, off, vec, tag] of list) { const o = hud.down === k ? 3 : 0; hud.hit(k, bx, y, bw, h, click(() => command(k))); g.save(); if (off) g.globalAlpha = 0.45; hud.box(bx, y + o, bw, h, C.bg, C.line); if (vec) hud.icon(vec, bx + bw / 2, y + o + 34, 40); else hud.pic(icon(k), bx + bw / 2, y + o + 34, 40); hud.text(n, bx + bw / 2, y + o + h - 23, 25, { align: 'center', max: bw - 8 }); if (tag) hud.text(String(tag), bx + bw - 12, y + o + 20, 25, { align: 'right', color: C.gold }); g.restore(); bx += bw + gap; } };
    if (act.length) row(act, barTop, 96); row([['undo', '撤销', !P.hist.length, 'undo'], ['hint', '问烛', 0, 'hint'], ['book', '怪物', 0, 'book'], ['bag', '行囊', 0, 'bag', S.tools.reduce((a, b) => a + b, 0) || ''], ['menu', '菜单', 0, 'menu']], safe.b - 96, 96);
  }
  function drawTalk() {
    const { safe, g, H: HH } = hud, d = dlg, done = d.n >= d.full.length; hud.hits = [];
    if (d.black) { g.fillStyle = '#07050a'; g.fillRect(0, 0, 720, HH); const b = hud.band(HH * 0.3, HH * 0.6), w = b.w - 20, L = hud.wrap(d.full, 36, w), h = L.length * 68, y = HH * 0.45 - h / 2; let left = d.n; L.forEach((l, i) => { const lw = hud.measure(l, 36); hud.text(l.slice(0, Math.max(0, left)), 360 - lw / 2, y + i * 68 + 34, 36); left -= l.length; }); if (done) hud.text('▼', 360, y + h + 50, 26, { align: 'center', color: C.gold }); if (d.lines.length > 1) hud.button('skip', 270, safe.b - 110, 180, 88, click(endTalk), { label: '跳过', size: 30 }); return; }
    const who = T.WHO[d.who], y1 = safe.b, b = hud.band(y1 - 300, y1), x = b.l, w = b.w, tx = d.who && who ? x + 168 : x + 34, tw = x + w - 30 - tx, L = hud.wrap(d.full, 34, tw), h = Math.max(190, L.length * 56 + 74), y = y1 - h; hud.box(x, y, w, h, 'rgba(28,20,32,.97)', C.line, 10);
    if (who) { const p = pic(who.sp, who.hue); hud.pic(p.c, x + 84, y + h - 92, 136, p.w, p.h); } if (d.who) { const nw = hud.measure(d.who, 30) + 44; hud.box(x + 22, y - 28, nw, 54, C.key, C.keyLine, 6); hud.text(d.who, x + 22 + nw / 2, y, 30, { align: 'center' }); }
    let left = d.n; const y0 = y + (h - L.length * 56) / 2 + 2; L.forEach((l, i) => { const lx = d.who ? tx : 360 - hud.measure(l, 34) / 2; hud.text(l.slice(0, Math.max(0, left)), lx, y0 + i * 56 + 28, 34, { color: d.who ? C.ink : '#e8dcc8' }); left -= l.length; }); if (done) hud.text('▼', x + w - 30, y + h - 26, 24, { align: 'center', color: C.gold });
    if (d.lines.length > 1) hud.button('skip', x + w - 130, y - 104, 130, 88, click(endTalk), { label: '跳过', size: 28 });
  }
  function drawCard() {
    const { safe } = hud, c = card; hud.hits = []; const y1 = safe.b, b = hud.band(y1 - 560, y1), x = b.l, w = b.w, bh = (o) => (o.sub ? 104 : 88), th = hud.para(c.text, 0, 0, w - 56, 31, {}, false), h = 84 + th + 18 + c.opts.reduce((a, o) => a + bh(o) + 12, 0) + 14; let y = y1 - h; hud.box(x, y, w, h, 'rgba(28,20,32,.98)', C.line, 10);
    hud.text(c.title, x + 28, y + 46, 38, { color: C.gold, max: w - 130 }); if (!c.must) hud.button('x', x + w - 104, y + 6, 92, 72, click(() => c.res(null)), { label: '返回', size: 26 }); y += 84; hud.para(c.text, x + 28, y, w - 56, 31); y += th + 18; c.opts.forEach((o, i) => { hud.button('o' + i, x + 24, y, w - 48, bh(o), click(() => c.res(o.v)), { label: o.n, sub: o.sub, key: o.k, on: !o.off, size: 34 }); y += bh(o) + 12; });
  }
  function drawPage() {
    const { safe, g, H: HH } = hud; hud.hits = []; g.fillStyle = '#100b14'; g.fillRect(0, 0, 720, HH); const b = hud.band(safe.t, safe.t + 90), y0 = safe.t + 108, yb = safe.b, B = hud.band(y0, yb), x = B.l + 8, w = B.w - 16, items = typeof pg.items === 'function' ? pg.items() : pg.items;
    const h = lay(hud, items, x, 0, w, false); pg.max = Math.max(0, h - (yb - y0) + 10); pg.y = Math.max(0, Math.min(pg.max, pg.y)); lay(hud, items, x, y0 - pg.y, w, true, (v) => { A.play('ui'); pg.res(v); }, y0, yb); g.fillStyle = '#100b14'; g.fillRect(0, 0, 720, y0 - 8); g.fillRect(0, yb, 720, HH - yb + 2);     // 平台画布的裁剪靠不住，用底色盖住上下多出来的部分
   
    hud.hits = hud.hits.map((o) => { const t = Math.max(o.y, y0), e = Math.min(o.y + o.h, yb); return { ...o, y: t, h: e - t }; }).filter((o) => o.h > 20); if (pg.max > 0) { const H1 = yb - y0, bar = Math.max(60, H1 * H1 / h); hud.box(B.r - 2, y0 + (H1 - bar) * pg.y / pg.max, 5, bar, 'rgba(240,192,112,.5)', null, 3); }
    hud.text(pg.title, b.l + (pg.must ? 8 : 134), safe.t + 46, 42, { color: C.gold, max: b.w - 150 }); if (!pg.must) hud.button('back', b.l, safe.t + 2, 116, 88, click(() => pg.res()), { label: '返回', size: 30 }); g.fillStyle = C.line; g.fillRect(b.l, safe.t + 98, b.w, 2);
  }

  // ───────────── 场景接口
  title();
  return {
    P, stage, applyCfg, mode: () => mode, load, begin, title, talk,
    mount() { applyCfg(); if (mode === 'title') { if (!save.auto && !P.S) title(); A.music(A.TITLE); } else if (mode === 'play') A.music(chMusic(P.S)); layout(); },
    unmount() { this.onPointer('pointercancel'); if (mode === 'play' && !P.busy) store(); }, hide() { if (mode === 'play' && !P.busy) { meet(); store(); } }, layout,
    update(dt) {
      if (dlg && dlg.n < dlg.full.length) { dlg.f += dt / (dlg.black ? 0.055 : 0.026); const n = Math.min(dlg.full.length, Math.floor(dlg.f / 2) * 2 + (dlg.f >= dlg.full.length ? 1 : 0)); if (n > dlg.n) { dlg.n = n; if (dlg.who) A.play('talk'); hud.dirty = true; } }
      if (msg && (msg.e -= dt) <= 0) { msg = null; hud.dirty = true; } if (wink > 0 && (wink -= dt) <= 0) hud.dirty = true; let fl = false; for (const k in shown) if (shown[k].e > 0 && (shown[k].e -= dt) <= 0) fl = true; if (fl) hud.dirty = true;
      if (ptr && !ptr.sw && !ptr.h && !ptr.long && ptr.play && performance.now() - ptr.t > 380) { ptr.long = 1; tip = tipItems(ptr.c); hud.dirty = true; }
      if (mode === 'play') { P.run.time += dt; const calm = !dlg && !card && !pg && !P.busy; idle = calm ? idle + dt : idle; if (idle > 60 && calm) { idle = -240; void talk(T.EGG.idle); } if ((sec += dt) > 15 && !P.busy) { sec = 0; meet(); store(); } }
    },
    draw() { if (mode === 'title') drawTitle(); else if (mode === 'play') drawPlay(); if (pg) drawPage(); else if (card) drawCard(); if (dlg) drawTalk(); },
    onPointer(type, px, py, id) {
      if (type === 'pointerdown') {
        if (ptr) return; idle = Math.min(idle, 0); const h = hud.at(px, py), play = mode === 'play' && !dlg && !card && !pg; ptr = { id, x: px, y: py, x0: px, y0: py, t: performance.now(), h: h?.id, play, c: play && !h ? stage.pick(px, py) : -1, y1: pg?.y, sw: 0 }; if (h) { hud.down = h.id; hud.dirty = true; } return;
      }
      if (!ptr || (id !== undefined && id !== ptr.id)) return; const p = ptr;
      if (type === 'pointermove') {
        const dx = px - p.x, dy = py - p.y; if (pg && p.y1 !== undefined) { const m = p.y0 - py; if (p.drag || Math.abs(m) > 9) { p.drag = 1; hud.down = null; pg.y = Math.max(0, Math.min(pg.max, p.y1 + m / hud.S)); hud.dirty = true; } return; }
        if (p.h) return; if (p.long) { if (Math.hypot(dx, dy) > 26 && (!tip || performance.now() - p.t < 900)) { p.long = 0; tip = null; hud.dirty = true; } else return; } if (Math.hypot(dx, dy) > 26) { const d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0), now = performance.now(); if (!p.sw || now - p.sw > 150 || p.d !== d) { const first = !p.sw || p.d !== d; p.sw = now; p.d = d; p.x = px; p.y = py; if (p.play) void P.press(d); else if (mode === 'title' && !pg && !card && !dlg && first) konami(d); } } return;
      }
      ptr = null; hud.down = null; hud.dirty = true; if (tip) { tip = null; return; } if (type !== 'pointerup' || p.drag || p.long) return;
      const h = hud.at(px, py); if (p.h) { if (h?.id === p.h) h.fn(); return; } if (dlg) { next(); return; } if (p.sw) return; if (card) { return; }
      if (p.play && p.c >= 0) { stage.route = null; if (!P.walk(p.c)) { say('走不过去', 1.6); A.play('bump'); } }
    },
  };
  function konami(d) { swipes = (swipes + d).slice(-8); if (swipes !== KON) return; swipes = ''; save.seen.gold = save.seen.gold ? 0 : 1; persist(); stage.heroHue(save.seen.gold ? 'gold' : undefined); grant('konami'); void talk(T.EGG.konami); }
}
