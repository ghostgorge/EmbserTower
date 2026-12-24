// 自动调平衡：让 4 个「普通玩家」各玩一局 → 量出每层真实的攻防与血量 → 改怪物数值 → 再来。
// 用法：node tools/tune.mjs [轮数]。目标：标准难度下普通玩家每章收尾时大约还剩 KEEP 瓶本章小血瓶的血。
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { potion } from '../src/data.js';
const root = fileURLToPath(new URL('..', import.meta.url)), R = +process.argv[2] || 4, KEEP = 3.4, BOTS = 8, rd = f => JSON.parse(readFileSync(root + f, 'utf8')), wr = (f, x) => writeFileSync(root + f, JSON.stringify(x));
const run = i => new Promise(r => { const c = spawn('node', [root + 'tools/human.mjs', '1', '1', String(i)], { env: { ...process.env, JSONOUT: '1' } }); let o = ''; c.stdout.on('data', d => o += d); c.on('close', () => r(o ? JSON.parse(o) : null)); });
const med = a => { a = a.filter(x => x !== undefined).sort((x, y) => x - y); return a.length ? a[a.length >> 1] : undefined; };
if (process.argv[3]) { const b = rd('tools/best.json'); wr('tools/ref.json', b.ref); wr('tools/tune.json', b.tune); execFileSync('node', [root + 'tools/balance.mjs']); }
for (let r = 0; r < R; r++) {
  const res = []; for (let i = 0; i < BOTS; i += 4) res.push(...await Promise.all([0, 1, 2, 3].map(k => run(i + k + 1 + r * 0))));
  const ref = rd('tools/ref.json'), t = rd('tools/tune.json'), at = (f, k) => med(res.map(x => x?.stat[f]?.[k])), wins = res.filter(x => x?.win).length;
  if (!process.argv[4]) for (let f = 2; f <= 40; f++) ['atk', 'def', 'mdef'].forEach((n, k) => { const a = at(f, k), b = at(Math.min(40, f + 1), k) ?? a; if (a !== undefined) ref[f][n] = +(ref[f][n] * .85 + (a * .55 + b * .45) * .15).toFixed(1); });
  for (let f = 3; f <= 40; f++) for (const k of ['atk', 'def', 'mdef']) ref[f][k] = Math.max(ref[f][k], ref[f - 1][k]);
  const U = t.U; let prevE = 0, err = 0, line = '';
  for (let c = 1; c <= 8; c++) { // 每章末的血：活着到下一章的人数不够就算 0
    const hs = res.map(x => c === 8 ? (x?.win ? x.hp : 0) : x?.stat[c * 5 + 1]?.[3] || 0), h = med(hs), got = hs.filter(Boolean).length, reach = c === 1 ? BOTS : res.filter(x => x?.stat[c * 5 - 4]).length, goal = potion(Math.min(40, c * 5 + 1)) * (c === 8 ? 2.4 : KEEP);
    line += `${c}章:${got}/${reach} ${h}→${Math.round(goal)} `; if (!reach) { err += 2; continue; }
    if (!h) { U[c - 1] *= got < reach / 4 ? .94 : .97; err += 1.5; continue; } const e = Math.log(h / goal), own = e - .75 * prevE; prevE = e; err += Math.abs(e); U[c - 1] *= Math.exp(Math.max(-.07, Math.min(.07, own * .13)));
  }
  const best = rd('tools/best.json'); const sc = err + (BOTS - wins) * .35; if (!best.v3 || sc < best.err) wr('tools/best.json', { v2: 1, v3: 1, err: sc, wins, ref: rd('tools/ref.json'), tune: rd('tools/tune.json') });
  t.unit = Array.from({ length: 40 }, (_, i) => +(U[i / 5 | 0] * (.88 + .06 * (i % 5))).toFixed(1)); wr('tools/ref.json', ref); wr('tools/tune.json', t); execFileSync('node', [root + 'tools/balance.mjs']);
  console.log(`第${r + 1}轮 通关${wins}/${BOTS} 误差${err.toFixed(2)} ${line}`);
}
