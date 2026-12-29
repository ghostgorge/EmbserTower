// 抖音小站版：npm run build:douyin → dist-douyin/，再由官方 CLI 打成 dist-douyin.zip。
// 平台只认 Three.js r160：这里换成 r160，并把 stage.js、post.js 里只适合网页版的几处换掉，网页版源码不动。
import { build } from 'esbuild';
import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
const OUT = 'dist-douyin', SWAP = {
  stage: [
    ['constructor(canvas, overlay) {', 'constructor(canvas, overlay, gpu) {'], ["this.cv = canvas; this.ov = overlay; this.ox = overlay.getContext('2d');", 'this.cv = canvas;'],
    ['this.r = new THREE.WebGLRenderer(', 'this.r = gpu ? gpu.r : new THREE.WebGLRenderer('], ['this.post = new Post(this.r);', 'this.post = gpu ? gpu.post : new Post(this.r);'],
    ['this.sun.shadow.mapSize.set(2048, 2048);', 'this.sun.shadow.mapSize.set(1024, 1024);'], ['this.sun.shadow.mapSize.set(q > 1 ? 2048 : 1024, q > 1 ? 2048 : 1024);', ''],
    ['[1, 1.5, 2][this.q]) * (w * h > 2.6e6 && this.q < 2 ? .8 : 1)', '[1, 1.5, 1.5][this.q])'],
    ['const w = this.cv.clientWidth || innerWidth, h = this.cv.clientHeight || innerHeight,', 'const w = innerWidth, h = innerHeight,'],
    ['const o = Math.min(devicePixelRatio || 1, 2.5); this.ov.width = w * o; this.ov.height = h * o; this.od = o; ', ''], ['sat: this.sat ?? 1.12 }); this.overlay(dt);', 'sat: this.sat ?? 1.12 });'],
  ],
  art: [
    ["import atlasUrl from '../assets/atlas.png';", "import atlasData from '../douyin/atlas-data.js';"],
    ["export const loadArt = () => new Promise((ok, no) => { img = new Image(); img.onload = ok; img.onerror = no; img.src = atlasUrl; });", "export const loadArt = () => { const { w, h, pal, runs } = atlasData, c = mk(w, h), x = c.getContext('2d'); let i = 0; for (const r of runs.split(',')) { const [k, n] = r.split('.').map((v) => parseInt(v, 16)); if (k) { x.fillStyle = pal[k - 1]; x.fillRect(i % w, i / w | 0, n, 1); } i += n; } img = c; };"],
    ['const o = mk(e - a + 1, f - b + 1);', 'if (e < a) { a = b = 0; e = c.width - 1; f = c.height - 1; } const o = mk(e - a + 1, f - b + 1);']],
  post: [['samples: q > 1 && this.msaaOK() ? 4 : 0', 'samples: 0'], ["{ type: THREE.HalfFloatType, depthBuffer: true, samples: 4 }", "{ type: THREE.HalfFloatType, depthBuffer: true }"]],
};
const port = { name: 'port', setup(b) {
  b.onLoad({ filter: /src[\\/](stage|post|art)\.js$/ }, async (a) => { const n = a.path.match(/(stage|post|art)\.js$/)[1]; let s = await readFile(a.path, 'utf8'); for (const [x, y] of SWAP[n]) { if (s.split(x).length !== 2) throw new Error(`${n}.js 改过了，抖音版的替换对不上：${x}`); s = s.replace(x, () => y); } if (n === 'stage') s = s.replace(/\n  overlay\(dt\) \{[\s\S]*?\n  \}\n/, '\n'); else if (n === 'post') s = s.replace(/\n  \/\/ 有的安卓驱动上[\s\S]*?\n  \}\n/, '\n'); return { contents: s, loader: 'js' }; });
} };
await rm(OUT, { recursive: true, force: true }); await mkdir(OUT, { recursive: true });
const opt = { bundle: true, format: 'esm', target: 'es2020', charset: 'utf8', legalComments: 'inline', plugins: [port] };
await build({ ...opt, entryPoints: ['douyin/main.js'], outfile: `${OUT}/main.js`, external: ['three', './scenes/detail.js'] });
await build({ ...opt, entryPoints: ['douyin/scenes/detail.js'], outfile: `${OUT}/scenes/detail.js`, external: ['three'] });
await cp('node_modules/three-r160/build/three.module.js', `${OUT}/vendor/three/build/three.module.js`); await cp('node_modules/three-r160/LICENSE', `${OUT}/vendor/three/LICENSE`);
for (const f of ['index.html', 'openplay.json', 'douyin-interact-bridge-sdk.js', '.dy', 'assets', 'fonts', 'detail']) if (existsSync(`douyin/${f}`)) await cp(`douyin/${f}`, `${OUT}/${f}`, { recursive: true });
console.log(`${OUT}/ 已生成`);
if (process.argv.includes('--pack')) { const local = `${homedir()}/.local/bin/douyin-interact-bridge-cli`; execFileSync(existsSync(local) ? local : 'douyin-interact-bridge-cli', ['pack', OUT, '--out', 'dist-douyin.zip', '--json'], { stdio: 'inherit' }); }
