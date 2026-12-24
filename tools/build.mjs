// 打成单文件网页：dist/index.html（图片、字体、代码全部内联，断网也能玩）。--serve 起本地预览
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild'; import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs'; import { createServer } from 'node:http';
const R = fileURLToPath(new URL('..', import.meta.url)), rd = f => readFileSync(R + f, 'utf8'), b64 = f => readFileSync(R + f).toString('base64');
export async function make() {
  const r = await build({ entryPoints: [R + 'src/main.js'], bundle: true, minify: true, format: 'iife', target: ['es2020', 'safari15'], write: false, loader: { '.png': 'dataurl' }, legalComments: 'none', logLevel: 'warning' });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script'), fonts = [600, 700].map(w => `@font-face{font-family:"Ember Serif";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(`assets/fonts/ember-${w}.woff2`)}) format("woff2")}`).join('\n'), css = fonts + (await transform(rd('src/style.css').replace('/*FONTS*/', ''), { loader: 'css', minify: true, target: ['chrome80', 'safari15'] })).code;
  const icon = existsSync(R + 'assets/icon-180.png') ? `<link rel="icon" href="data:image/png;base64,${b64('assets/icon-64.png')}">\n<link rel="apple-touch-icon" href="data:image/png;base64,${b64('assets/icon-180.png')}">` : '';
  const html = rd('index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js).replace('<!--ICON-->', () => icon); mkdirSync(R + 'dist', { recursive: true }); writeFileSync(R + 'dist/index.html', html); return html.length;
}
if (process.argv[1].endsWith('build.mjs')) { console.log(`dist/index.html ${(await make() / 1024).toFixed(0)} KB`); if (process.argv.includes('--serve')) createServer(async (q, s) => { try { await make(); } catch (e) { console.error(e.message); } s.setHeader('content-type', 'text/html; charset=utf-8'); s.end(readFileSync(R + 'dist/index.html')); }).listen(5173, () => console.log('http://localhost:5173')); }
