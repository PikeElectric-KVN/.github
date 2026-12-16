#!/usr/bin/env node
// Local preview: serves the repo and shows the README light and dark side by side at GitHub's
// README width. Run `node profile/preview.mjs` (after render.mjs), then open the printed link.
import { createReadStream, existsSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..');
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const readmeRel = (config.readme?.path ?? 'README.md').split(path.sep).join('/');
// Cards linked by absolute URL (readme.imageBase) are shown from the local profile/cards/ instead.
const imageBase = config.readme?.imageBase?.replace(/\/+$/, '') ?? '';
const cardsUrl = '/' + path.relative(repoRoot, path.join(here, 'cards')).split(path.sep).join('/');
const port = Number(process.env.PORT) || 4173;
const TYPES = { '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8', '.png': 'image/png', '.json': 'application/json', '.html': 'text/html; charset=utf-8' };

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Profile README preview</title>
<style>
  body{margin:0;font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;background:#f6f8fa;color:#1f2328}
  header{position:sticky;top:0;z-index:1;display:flex;gap:16px;align-items:center;flex-wrap:wrap;padding:10px 24px;background:#fff;border-bottom:1px solid #d0d7de}
  header b{margin-right:8px} button{font:inherit;padding:4px 10px;border:1px solid #d0d7de;border-radius:6px;background:#f6f8fa;cursor:pointer}
  button[aria-pressed=true]{background:#0969da;color:#fff;border-color:#0969da}
  main{display:flex;gap:24px;padding:24px;align-items:flex-start;overflow-x:auto}
  .col{flex:none} .col h2{font-size:13px;font-weight:600;margin:0 0 8px;color:#59636e}
  .box{border:1px solid;border-radius:6px;padding:24px;box-sizing:content-box}
  .light .box{background:#fff;border-color:#d0d7de;color:#1f2328}
  .dark .box{background:#0d1117;border-color:#3d444d;color:#f0f6fc}
  .markdown-body p{margin:0 0 16px} .markdown-body p:last-child{margin-bottom:0}
  .markdown-body img{max-width:100%;box-sizing:content-box;vertical-align:middle}
  .markdown-body a{color:inherit;text-decoration:none}
</style></head><body>
<header><b>README preview</b>
  <span>Width:</span>
  <button data-w="838" aria-pressed="true">Profile page (838px)</button>
  <button data-w="1012">Repository page (1012px)</button>
  <button data-w="370">Phone (370px)</button>
  <button id="replay">Restart animations</button>
  <span style="color:#59636e">Edits to the SVGs show after re-running render.mjs and pressing Restart.</span>
</header>
<main>
  <section class="col light"><h2>Light</h2><div class="box"><article class="markdown-body"></article></div></section>
  <section class="col dark"><h2>Dark</h2><div class="box"><article class="markdown-body"></article></div></section>
</main>
<script>
  const README = ${JSON.stringify('/' + readmeRel)};
  const base = README.slice(0, README.lastIndexOf('/') + 1);
  const IMAGE_BASE = ${JSON.stringify(imageBase)};
  const CARDS = ${JSON.stringify(cardsUrl)};
  const localUrl = (src) =>
    IMAGE_BASE && src.startsWith(IMAGE_BASE + '/') ? CARDS + src.slice(IMAGE_BASE.length) : new URL(src, location.origin + base).pathname;
  async function load() {
    const html = await (await fetch(README + '?t=' + Date.now())).text();
    const stamp = Date.now();
    for (const mode of ['light', 'dark']) {
      const body = document.querySelector('.' + mode + ' .markdown-body');
      body.innerHTML = html;
      // GitHub picks the <source> by the viewer's colour scheme; here each column forces one.
      body.querySelectorAll('picture').forEach((pic) => {
        const img = pic.querySelector('img');
        const src = pic.querySelector('source[media*="' + mode + '"]')?.getAttribute('srcset') ?? img.getAttribute('src');
        pic.querySelectorAll('source').forEach((s) => s.remove());
        img.src = localUrl(src) + '?t=' + stamp;
      });
    }
  }
  function setWidth(w) {
    document.querySelectorAll('.box').forEach((b) => (b.style.width = w + 'px'));
    document.querySelectorAll('button[data-w]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.w == w));
  }
  document.querySelectorAll('button[data-w]').forEach((b) => b.addEventListener('click', () => setWidth(b.dataset.w)));
  document.getElementById('replay').addEventListener('click', load);
  setWidth(new URLSearchParams(location.search).get('w') || 838);
  load();
</script></body></html>`;

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' || url.pathname === '/index.html') {
    res.writeHead(200, { 'content-type': TYPES['.html'], 'cache-control': 'no-store' });
    return res.end(page);
  }
  const file = path.resolve(repoRoot, '.' + decodeURIComponent(url.pathname));
  const inside = file.startsWith(repoRoot + path.sep);
  const blocked = /[\\/](node_modules|\.git)([\\/]|$)/.test(file);
  if (!inside || blocked || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    return res.end('Not found');
  }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Preview: http://localhost:${port}/`));
