import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import { test, expect } from '@playwright/test';

/**
 * Bước 11.2 — PWA/Service Worker: sau lần tải đầu, tắt mạng vẫn mở được màn 3D (dữ liệu nặng
 * đã cache). Chạy máy chủ tĩnh riêng trên `dist/` đã build.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = 4388;
const BASE = `http://127.0.0.1:${PORT}`;

let srv: ChildProcess | null = null;

test.beforeAll(async () => {
  srv = spawn(process.execPath, ['tools/serve-dist.mjs', String(PORT)], { cwd: ROOT, stdio: 'ignore' });
  for (let i = 0; i < 100; i += 1) {
    try {
      if ((await fetch(`${BASE}/`)).ok) return;
    } catch {
      /* chờ */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Máy chủ tĩnh không lên');
});

test.afterAll(() => {
  srv?.kill();
});

test.describe('PWA — tải lần 2 khi tắt mạng', () => {
  test('Service Worker đăng ký; tắt mạng vẫn mở Địa hình 3D với F/W đúng', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'vi-VN' });
    const page = await ctx.newPage();
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));

    await page.goto(`${BASE}/#/antoan`);
    const fw = page.locator('.dh-res').first();
    await expect(fw).toContainText('0,972', { timeout: 90_000 });
    await expect(page.locator('.dh-panel h2')).toContainText('Địa hình năm 2026');

    /* Service Worker phải đăng ký và kiểm soát trang. */
    await expect
      .poll(async () => await page.evaluate(async () => Boolean(await navigator.serviceWorker.getRegistration())), {
        timeout: 30_000,
      })
      .toBe(true);
    /* Lượt tải thứ hai khi CÒN mạng: SW đã kiểm soát trang nên các request `content/` và `data/`
       được ghi vào cache (NetworkFirst / CacheFirst). */
    await page.reload();
    await expect(page.locator('.dh-res').first()).toContainText('0,972', { timeout: 90_000 });
    await page.waitForTimeout(2000);

    /* Tắt mạng hẳn, tải lại: SW phục vụ từ cache. */
    await ctx.setOffline(true);
    await page.reload();
    await expect(page.locator('.dh-panel h2')).toContainText('Địa hình năm 2026', { timeout: 60_000 });
    await expect(page.locator('.dh-res').first()).toContainText('0,972', { timeout: 90_000 });
    await expect(page.locator('.dh-res').first()).toContainText('6,00');

    await ctx.setOffline(false);
    await ctx.close();
    expect(loi).toEqual([]);
  });
});
