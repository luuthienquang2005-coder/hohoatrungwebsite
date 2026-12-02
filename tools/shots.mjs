#!/usr/bin/env node
/**
 * shots.mjs — chụp ma trận khung hình × 2 chủ đề (CLAUDE.md §11) vào tests/visual/out/.
 *
 * Khung: 360×800, 390×844, 768×1024, 1024×768, 1280×720, 1366×768, 1920×1080, 2560×1440.
 * Màn:  gioithieu, webgis, antoan, ct3d, mucnuoc, mophonglu, dulieu (+ 404, /_ds khi dev).
 *
 * Dùng:
 *   node tools/shots.mjs                 # đủ màn × khung × chủ đề
 *   node tools/shots.mjs --view gioithieu --width 390 --theme dark
 *   node tools/shots.mjs --port 4173     # trỏ tới dev server đang chạy
 *
 * Tự bật dev server nếu chưa có (dùng `vite preview` sau build để chụp bản thật).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'visual', 'out');

const argv = process.argv.slice(2);
const opt = (n, d) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const onlyView = opt('--view', null);
const onlyWidth = opt('--width', null);
const onlyTheme = opt('--theme', null);
const port = Number(opt('--port', '4173'));
const host = opt('--host', 'localhost');
const base = `http://${host}:${port}`;

const VIEWS = ['gioithieu', 'webgis', 'antoan', 'ct3d', 'mucnuoc', 'mophonglu', 'dulieu', 'khong-co-trang', '_ds', 'trinh-chieu'];
const SIZES = [
  [360, 800],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
const THEMES = ['light', 'dark'];
/** `--projector` chụp thêm bộ ảnh CHẾ ĐỘ MÁY CHIẾU (bước 11.4) — đủ 8 khung × 2 chủ đề. */
const PROJECTOR = argv.includes('--projector');
const CHE_DO = PROJECTOR ? [{ ten: 'machine-chieu', projector: true }] : [{ ten: '', projector: false }];

const views = onlyView ? VIEWS.filter((v) => v === onlyView) : VIEWS;
const sizes = onlyWidth ? SIZES.filter(([w]) => String(w) === onlyWidth) : SIZES;
const themes = onlyTheme ? THEMES.filter((t) => t === onlyTheme) : THEMES;

async function waitServer(url, ms = 90_000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try {
      const r = await fetch(url, { method: 'GET' });
      if (r.ok) return true;
    } catch {
      /* chưa lên */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

let server = null;
const up = await fetch(base, { method: 'GET' }).then((r) => r.ok).catch(() => false);
if (!up) {
  console.log('Khởi động dev server…');
  server = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  if (!(await waitServer(base))) {
    server.kill();
    console.error(`Không khởi động được dev server ở ${base}`);
    process.exit(1);
  }
}

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const problems = [];

try {
  for (const mode of CHE_DO)
  for (const theme of themes) {
    for (const [w, h] of sizes) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, locale: 'vi-VN' });
      // Đặt chủ đề trước khi trang chạy để không chớp.
      await ctx.addInitScript(
        ([t, mc]) => {
          try {
            localStorage.setItem('ht-theme', t);
            if (mc) localStorage.setItem('ht-projector', '1');
            else localStorage.removeItem('ht-projector');
          } catch {
            /* ignore */
          }
        },
        [theme, mode.projector],
      );
      const page = await ctx.newPage();
      const errs = [];
      page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160));
      });

      for (const v of views) {
        errs.length = 0;
        const url = `${base}/#/${v}`;
        await page.goto(url, { waitUntil: 'load', timeout: 60_000 });
        await page.waitForTimeout(v === '_ds' ? 700 : 1200);
        /* Màn 3D chỉ có nội dung sau khi dữ liệu nặng nạp xong — chờ đúng trạng thái, không chờ mù. */
        if (v === 'antoan') {
          await page
            .locator('.dh-res')
            .first()
            .locator('b')
            .filter({ hasNotText: '—' })
            .first()
            .waitFor({ state: 'visible', timeout: 90_000 })
            .catch(() => {});
        } else if (v === 'ct3d') {
          await page
            .locator('.ct-tong')
            .filter({ hasNotText: '0 tam giác' })
            .waitFor({ state: 'visible', timeout: 90_000 })
            .catch(() => {});
        }

        // Kiểm tràn ngang: rộng thân phải ≤ khung nhìn (cho phép 1 px làm tròn).
        const overflow = await page.evaluate(() => ({
          doc: document.documentElement.scrollWidth,
          vw: window.innerWidth,
          offenders: Array.from(document.querySelectorAll('body *'))
            .filter((el) => {
              const r = el.getBoundingClientRect();
              if (r.right <= window.innerWidth + 1 || r.width <= 24 || getComputedStyle(el).position === 'fixed') return false;
              // Bảng rộng nằm trong khung cuộn (`.scr`) là hợp lệ — bỏ qua phần tử đã bị cắt.
              for (let p = el.parentElement; p; p = p.parentElement) {
                if (getComputedStyle(p).overflowX !== 'visible') return false;
              }
              return true;
            })
            .slice(0, 4)
            .map((el) => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0]}`),
        }));

        const name = `${v}-${w}x${h}-${theme}${mode.ten ? '-' + mode.ten : ''}.png`;
        await page.screenshot({ path: path.join(OUT, name), fullPage: true, animations: 'disabled' });

        if (overflow.doc > overflow.vw + 1 || overflow.offenders.length) {
          problems.push(
            `${name}: tràn ngang (doc ${overflow.doc} > vw ${overflow.vw})${overflow.offenders.length ? ' — ' + overflow.offenders.join(', ') : ''}`,
          );
        }
        if (errs.length) problems.push(`${name}: ${errs.slice(0, 2).join(' | ')}`);
      }

      // Xoá ảnh trang 404 khi file không tồn tại bình thường — chỉ giữ một bộ để tham chiếu.
      await ctx.close();
      console.log(`✔ ${w}×${h} · ${theme}${mode.ten ? ' · ' + mode.ten : ''}`);
    }
  }
} finally {
  await browser.close();
  if (server) server.kill();
}

if (problems.length) {
  console.error(`\n${problems.length} vấn đề:`);
  for (const p of problems) console.error(' - ' + p);
  process.exitCode = 1;
} else {
  console.log(`\nXong: ${fs.readdirSync(OUT).length} ảnh trong tests/visual/out/, không tràn ngang, không lỗi console.`);
}
