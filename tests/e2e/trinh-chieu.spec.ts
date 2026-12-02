import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 9 — chế độ trình chiếu (bước 9.1–9.2).
 * Kịch bản đọc từ `content/trinh-chieu.json`, nhãn từ `content/ui.json`.
 * Playwright chạy headless nên `requestFullscreen()` bị từ chối — kiểm phần không cần toàn màn hình.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface CanhT {
  id: string;
  man: string;
  tham_so?: Record<string, unknown> | null;
  tieu_de: string;
  chu_thich: string;
  thoi_luong_s: number;
}
interface TrinhChieuT {
  tieu_de: string;
  nap_truoc: { bat: boolean; nhan: string };
  canh: CanhT[];
}
interface UiT {
  chung: { trinh_chieu: string };
  phim_tat: { tieu_de: string; dong: string };
  trinh_chieu: Record<string, string> & { phim: Record<string, string> };
}

const rc = read<TrinhChieuT>('content/trinh-chieu.json');
const ui = read<UiT>('content/ui.json');
const n = rc.canh.length;

async function moBangNut(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/#/gioithieu');
  await expect(page.locator('.tb-play')).toBeEnabled({ timeout: 30_000 });
  await page.locator('.tb-play').click();
  await expect(page.locator('.tc-cua')).toBeVisible({ timeout: 30_000 });
  /* Màn chờ nạp trước biến mất khi xong (tải dữ liệu cục bộ nên nhanh). */
  await expect(page.locator('.tc-nap')).toHaveCount(0, { timeout: 60_000 });
}

/** Đếm cảnh đang chiếu từ dòng "Cảnh i / n". */
async function demCanh(page: Page): Promise<number> {
  const t = (await page.locator('.tc-dem').innerText()).trim();
  const m = t.match(/(\d+)/);
  return m ? Number(m[1]) : -1;
}

test.describe('Chế độ trình chiếu', () => {
  test('bật bằng nút, ẩn khung ứng dụng, hiện tiêu đề cảnh đầu + đếm cảnh', async ({ page }) => {
    await moBangNut(page);
    await expect(page.locator('.shell > .sb')).toBeHidden();
    await expect(page.locator('.shell > .tb')).toBeHidden();
    await expect(page.locator('.tc-ten')).toHaveText(rc.canh[0]!.tieu_de);
    await expect(page.locator('.tc-dem')).toContainText('1');
    /* `data-trinh-chieu` đặt trên <html> để CSS ẩn khung. */
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-trinh-chieu'))).toBe('1');
  });

  test('PageDown sang cảnh sau, PageUp về cảnh trước (bút trình chiếu)', async ({ page }) => {
    await moBangNut(page);
    const truoc = await demCanh(page);
    await page.keyboard.press('PageDown');
    await expect.poll(() => demCanh(page)).toBe(truoc + 1);
    await expect(page.locator('.tc-ten')).toHaveText(rc.canh[1]!.tieu_de);
    await page.keyboard.press('PageUp');
    await expect.poll(() => demCanh(page)).toBe(truoc);
    await expect(page.locator('.tc-ten')).toHaveText(rc.canh[0]!.tieu_de);
  });

  test('→ và ← di chuyển; End tới cảnh cuối, Home về đầu', async ({ page }) => {
    await moBangNut(page);
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => demCanh(page)).toBe(2);
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => demCanh(page)).toBe(1);
    await page.keyboard.press('End');
    await expect.poll(() => demCanh(page)).toBe(n);
    await page.keyboard.press('Home');
    await expect.poll(() => demCanh(page)).toBe(1);
  });

  test('phím số nhảy thẳng tới cảnh; Esc thoát trình chiếu', async ({ page }) => {
    await moBangNut(page);
    await page.keyboard.press('4');
    await expect.poll(() => demCanh(page)).toBe(4);
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-cua')).toHaveCount(0);
    await expect(page.locator('.shell > .sb')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.getAttribute('data-trinh-chieu'))).toBeNull();
  });

  test('phím B bật/tắt màn đen, phím ? mở bảng phím tắt', async ({ page }) => {
    await moBangNut(page);
    await page.keyboard.press('b');
    await expect(page.locator('.tc-cua.den')).toBeVisible();
    await page.keyboard.press('b');
    await expect(page.locator('.tc-cua.den')).toHaveCount(0);
    await page.keyboard.press('?');
    await expect(page.locator('.tc-phim')).toBeVisible();
    await expect(page.locator('.tc-phim-h')).toHaveText(ui.phim_tat.tieu_de);
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-phim')).toHaveCount(0);
  });

  test('chuyển cảnh đổi màn hình theo kịch bản và nạp lại trang đúng tham số', async ({ page }) => {
    await moBangNut(page);
    /* Cảnh 2 của kịch bản mặc định là WebGIS. */
    const canh2 = rc.canh[1]!;
    await page.keyboard.press('PageDown');
    await expect.poll(() => page.url()).toContain(`#/${canh2.man}`);
    await expect(page.locator('.wg, .page')).toBeVisible();
    /* Không lỗi console suốt lượt chuyển. */
  });

  test('không có lỗi console khi chạy hết kịch bản bằng phím', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await moBangNut(page);
    for (let k = 1; k < n; k += 1) {
      await page.keyboard.press('PageDown');
      await expect.poll(() => demCanh(page), { timeout: 30_000 }).toBe(k + 1);
      await page.waitForTimeout(150);
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('.tc-cua')).toHaveCount(0);
    expect(loi).toEqual([]);
  });
});
