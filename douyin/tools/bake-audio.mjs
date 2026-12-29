// 把 src/audio.js 实时合成的 11 首音乐和全部音效离线录成 MP3：抖音小站不允许运行时合成。
// 改了 audio.js 后重跑：node douyin/tools/bake-audio.mjs（需要 Playwright、Chromium 和 ffmpeg）
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), RATE = 44100, root = new URL('../', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'bake-'));
// 只在录音时把内部的节拍器、音效表和总线露出来，源文件不动
let src = readFileSync(join(root, '../src/audio.js'), 'utf8'); src += "\nexport const _ = { SONG, S, tick, set: (o, i) => { ac = o; cur = i; step = 0; next = 0; }, reset() { ac = undefined; cur = -1; } };";
const js = (await build({ stdin: { contents: src, loader: 'js' }, bundle: true, format: 'iife', globalName: 'A', write: false })).outputFiles[0].text;
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), page = await b.newPage(); await page.addScriptTag({ content: js });
await page.evaluate((RATE) => {
  window.bake = async (sec, fn) => { const off = new OfflineAudioContext(1, Math.ceil(sec * RATE), RATE); let now = 0; const px = new Proxy(off, { get: (o, k) => k === 'state' ? 'running' : k === 'currentTime' ? now : typeof o[k] === 'function' ? o[k].bind(o) : o[k] }); window.AudioContext = function () { return px; }; A._.reset(); A.init(); fn((t) => { now = t; }); return (await off.startRendering()).getChannelData(0); };
  window.b64 = (f) => { const u = new Uint8Array(f.buffer, f.byteOffset, f.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); };
}, RATE);
const mp3 = (d, out, rate) => { const raw = join(tmp, 'x.f32'); writeFileSync(raw, Buffer.from(d, 'base64')); mkdirSync(join(out, '..'), { recursive: true }); execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'f32le', '-ar', RATE, '-ac', 1, '-i', raw, '-ar', RATE, '-ac', 1, '-b:a', rate, '-map_metadata', '-1', out]); return readFileSync(out).length; };
const map = { pad: 0.1, mark: 0.05, music: [], sfx: {} }, n = await page.evaluate(() => A._.SONG.length); let total = 0;
// 音乐：4 遍变奏为一个大循环。多录一遍，截第二遍起，混响自然接上；首尾各多录 0.1 秒，解码延迟再怎么偏都能无缝循环
for (let i = 0; i < n; i++) {
  const r = await page.evaluate(async ([i, pad, RATE]) => { const one = 64 * 60 / A._.SONG[i].bpm / 4, len = one * 4, sec = len + one + 0.4; const d = await bake(sec, (at) => { A._.set(new AudioContext(), i); for (let t = 0; t < sec; t += 0.2) { at(t); A._.tick(); } }); return { len, b: b64(d.slice(Math.round((one - pad) * RATE), Math.round((one + len + pad) * RATE))) }; }, [i, map.pad, RATE]);
  map.music[i] = r.len; total += mp3(r.b, join(root, `${i === 1 ? '' : 'detail/'}assets/m${i}.mp3`), '64k');
}
// 音效：拼成一条音轨；带随机音高的录 4 份换着用
const LONG = { art: 3.4, relic: 2.6, boss: 2.6, recv: 1.8, phase: 1.8, fire: 1.7, mirror: 1.4, freeze: 1.2, burn: 0.8, heal: 1.3, rotate: 1.2 }, names = await page.evaluate(() => Object.keys(A._.S));
const s = await page.evaluate(async ([names, LONG, mark, RATE]) => {
  const out = [], at = {}; let t = 0.3; for (const k of names) for (let v = 0; v < (['step', 'talk', 'freeze', 'hit'].includes(k) ? 4 : 1); v++) { const sec = LONG[k] || 0.75; let d = await bake(sec, () => { A.play(k); }); let e = d.length; while (e > 800 && Math.abs(d[e - 1]) < 0.0004) e--; d = d.subarray(0, e); const real = +(e / RATE).toFixed(3); (at[k] ||= []).push([+t.toFixed(3), real]); out.push([t, d]); t += real + 0.06; }
  const all = new Float32Array(Math.ceil(t * RATE)); for (let n = 0; n < 40; n++) all[Math.round(mark * RATE) + n] = n % 2 ? -0.9 : 0.9;      // 对齐用的记号
  for (const [t0, d] of out) { const o = Math.round(t0 * RATE); for (let n = 0; n < d.length; n++) all[o + n] = d[n] * Math.min(1, (d.length - n) / Math.min(RATE * 0.02, d.length * 0.2)); } return { at, b: b64(all) };
}, [names, LONG, map.mark, RATE]);
map.sfx = s.at; total += mp3(s.b, join(root, 'assets/sfx.mp3'), '96k');
writeFileSync(join(root, 'audio-map.js'), `// 由 tools/bake-audio.mjs 生成\nexport default ${JSON.stringify(map)};\n`); await b.close(); console.log(`音频共 ${(total / 1e6).toFixed(2)} MB`);
