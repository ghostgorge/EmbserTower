// 由「每层应有的攻防」反推怪物数值，写入 src/monstats.js。REF 来自求解器上一轮跑出的真实攻防。
import { fileURLToPath } from 'node:url';
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { MONSTERS } from '../src/data.js';
const root = fileURLToPath(new URL('..', import.meta.url));
// UNIT[f]：这一层一只普通怪（w=1）大约该让玩家掉多少血
export const TUNE = JSON.parse(readFileSync(root + 'tools/tune.json', 'utf8'));
export function gen(ref, tune = TUNE) {
  const out = {};
  for (const m of Object.values(MONSTERS)) {
    const f = m.f, { atk: A, def: D, mdef: M } = ref[f], u = tune.unit[f - 1] * (tune.mon?.[m.id] || 1), ch = Math.ceil(f / 5);
    let def = Math.max(0, Math.round(A * m.df)), hp = Math.max(1, Math.round((A - def) * (m.t - .4)));
    if (m.solid) { hp = m.t; }
    const rounds = m.t - 1 + (m.first || 0), hits = m.double ? 2 : m.multi || 1, budget = u * m.w, ramp = m.ramp ? 1 + .15 * (rounds - 1) / 2 : 1;
    const share = m.magShare ?? (m.mag0 || 0);
    let atk = Math.round(D + budget * (1 - share) / (rounds * hits * ramp)), mag = share ? Math.round(M + budget * share / (rounds * ramp)) : 0;
    if (m.mirror) { atk = Math.round(budget / rounds); def = Math.round(A * .2); hp = Math.round(def * (m.t - .4)); }
    const gold = Math.round((m.boss ? 12 : 1) * (1 + ch * 1.5) * Math.sqrt(m.w));
    out[m.id] = { hp, atk, def, mag, gold, ...(m.aura ? { auraDmg: Math.max(1, Math.round(u * m.aura)) } : null) };
  }
  return out;
}
export function write(stats) {
  writeFileSync(root + 'src/monstats.js', '// 由 tools/balance.mjs 生成，不要手改\nexport const MON_STATS = {\n' + Object.entries(stats).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/"/g, '')},`).join('\n') + '\n};\n');
}
if (process.argv[1].endsWith('balance.mjs')) write(gen(JSON.parse(readFileSync(root + 'tools/ref.json', 'utf8'))));
