#!/usr/bin/env node
/**
 * serve-dist.mjs — máy chủ tĩnh tối giản phục vụ `dist/` (chạy thử bản build + PWA/offline).
 * Dùng: `node tools/serve-dist.mjs [cổng] [thư-mục]`. Không phụ thuộc thư viện ngoài.
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const port = Number(process.argv[2] ?? 4173);
const dir = path.resolve(ROOT, process.argv[3] ?? 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.gz': 'application/gzip',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

http
  .createServer((req, res) => {
    const rel = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
    let abs = path.join(dir, rel);
    if (!abs.startsWith(dir)) {
      res.writeHead(403).end();
      return;
    }
    if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) abs = path.join(abs, 'index.html');
    if (!fs.existsSync(abs)) {
      /* HashRouter: mọi đường dẫn lạ trả index.html. */
      abs = path.join(dir, 'index.html');
    }
    const type = MIME[path.extname(abs)] ?? 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache' });
    fs.createReadStream(abs).pipe(res);
  })
  .listen(port, '127.0.0.1', () => console.log(`phục vụ ${path.relative(ROOT, dir)} tại http://127.0.0.1:${port}`));
