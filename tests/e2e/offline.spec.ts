import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { test, expect } from '@playwright/test';

/**
 * Bước 11.1 — bản offline 1 tệp (`npm run build:offline` → `release/HoaTrung-Twin_TrinhChieu.html`).
 * Mở thẳng bằng `file://` để chứng minh không cần máy chủ, không có tệp phụ.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const TEP = path.join(ROOT, 'release', 'HoaTrung-Twin_TrinhChieu.html');
const URL_TEP = pathToFileURL(TEP).href;

test.describe('Bản offline 1 tệp', () => {
  test.skip(!fs.existsSync(TEP), 'Chưa có bản offline — chạy `npm run build:offline` trước.');

  test('là MỘT tệp HTML, không trỏ tệp ngoài', () => {
    const html = fs.readFileSync(TEP, 'utf8');
    expect(html).toContain('<script type="module"');
    /* Không còn tham chiếu tệp .js/.css bên ngoài. */
    const ngoai = [...html.matchAll(/(?:src|href)="(\.\/[^"]+\.(?:js|css|png|jpg|webp))"/g)].map((m) => m[1]);
    expect(ngoai).toEqual([]);
  });

  test('mở bằng file://: Giới thiệu, Địa hình 3D (F/W) và Công trình 3D (BIM) chạy, 0 lỗi', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'vi-VN' });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(`pageerror: ${e.message}`));
    page.on('console', (m) => m.type() === 'error' && loi.push(`console: ${m.text().slice(0, 160)}`));
    page.on('requestfailed', (r) => loi.push(`fail: ${r.url().slice(0, 120)}`));

    await page.goto(`${URL_TEP}#/gioithieu`);
    await expect(page.locator('h1').first()).toContainText('Hồ chứa nước Hòa Trung', { timeout: 30_000 });

    await page.goto(`${URL_TEP}#/antoan`);
    const fw = page.locator('.dh-res').first();
    await expect(fw).toContainText('0,972', { timeout: 60_000 });
    await expect(fw).toContainText('6,00');

    await page.goto(`${URL_TEP}#/ct3d`);
    const tong = page.locator('.ct-tong');
    await expect(tong).toContainText('1172 cấu kiện', { timeout: 90_000 });
    await expect(tong).toContainText('231.165 tam giác');

    await ctx.close();
    expect(loi).toEqual([]);
  });
});
