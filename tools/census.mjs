import { FLOORS } from '../src/floors.js';
import { gemValue, swordValue } from '../src/data.js';
let T = {};
for (let c = 0; c < 8; c++) { const s = {}; for (let i = 0; i < 5; i++) { const fl = FLOORS[c * 5 + i]; if (c + i === 0) continue; const ov = fl.e; for (const ch of fl.map.join('')) { const k = ov[ch] ? (/^\d$/.test(ch) ? 'mon' : 0) : ch; if (k) s[k] = (s[k] || 0) + 1; } }
  console.log(`章${c + 1}`, 'a s m h H w W y b Y B mon'.split(' ').map(k => k + ':' + (s[k] || 0)).join(' ')); }
