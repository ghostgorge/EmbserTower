// 难度曲线：读「普通玩家」模拟的记录，算每层的压力。
// 用法：JSONOUT=1 node tools/human.mjs 1 1 1 > a.json；再 node tools/curve.mjs a.json [b.json …]
// 压力 = 用刚进这一层时的攻防，把这一层的怪全打一遍要掉的血 ÷ 当时手里的血
import { readFileSync } from 'node:fs'; import * as G from '../src/engine.js';
const runs = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, 'utf8'))), out = [];
for (let f = 2; f <= 40; f++) { const v = runs.filter(r => r.stat[f]).map(r => { const [atk, def, mdef, hp] = r.stat[f], S = G.newGame(1); Object.assign(S, { f, atk, def, mdef, hp, arts: 255, p: f === 2 ? G.INFO[2].start : G.INFO[f].down }); let sum = 0, n = 0; S.E[f].forEach((i, p) => { const e = G.ENT[i]; if (e?.t !== 'mon') return; const b = G.battle(S, e.id, p); n++; if (b.ok) sum += b.dmg; }); return { hp, atk, def, mdef, sum, n }; }), av = k => v.reduce((a, x) => a + x[k], 0) / v.length; out.push([f, G.INFO[f].name, av('hp'), av('atk'), av('def'), av('mdef'), av('sum'), av('n')]); }
console.log('| 层 | 名字 | 到达时血 | 攻 / 防 / 魔防 | 清掉整层要掉的血 | 压力 |\n|---|---|---|---|---|---|'); for (const [f, n, hp, a, d, m, s] of out) console.log(`| ${f} | ${n} | ${Math.round(hp)} | ${Math.round(a)} / ${Math.round(d)} / ${Math.round(m)} | ${Math.round(s)} | ${Math.round(s / hp * 100)}% |`);
