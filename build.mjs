// 把 src/ 下的 HTML + CSS + JS 合并成单文件 dist/index.html
// 用法: node build.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const src = path.join(root, 'src');
const dist = path.join(root, 'dist');

const css = fs.readFileSync(path.join(src, 'style.css'), 'utf8');
const js = fs.readFileSync(path.join(src, 'game.js'), 'utf8');
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');

// 防止脚本内容里出现 </script> 提前闭合
const safeJs = js.replace(/<\/script>/gi, '<\\/script>');

html = html.replace('/*__CSS__*/', () => css);
html = html.replace('//__JS__', () => safeJs);

if (!fs.existsSync(dist)) fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, 'index.html');
fs.writeFileSync(out, html, 'utf8');

const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(`built ${out}  (${kb} KB)`);
