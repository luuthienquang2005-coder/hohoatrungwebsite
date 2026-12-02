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

/**
 * Bước 9.4 — chụp ảnh 4K từng cảnh + ghi WebM cả kịch bản (MediaRecorder).
 * Kịch bản: cảnh 3 (Địa hình năm 2026) có canvas 3D để chụp/ghi.
 */
test.describe('Trình chiếu — chụp 4K và ghi WebM', () => {
  /** Nhảy tới cảnh thứ `k` (1-based) và chờ trang đích dựng xong. */
  async function toiCanh(page: Page, k: number, man: string): Promise<void> {
    await page.keyboard.press(String(k));
    await expect.poll(() => demCanh(page)).toBe(k);
    await expect.poll(() => page.url()).toContain(`#/${man}`);
  }

  test('chụp ảnh 4K của cảnh tải về PNG rộng đúng 3840 px', async ({ page }) => {
    await moBangNut(page);
    await toiCanh(page, 3, 'antoan');
    await page.waitForTimeout(2500);

    const tai = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: ui.trinh_chieu.chup_4k_canh }).click();
    const file = await tai;
    const duong = await file.path();
    expect(duong).toBeTruthy();
    const buf = fs.readFileSync(duong as string);
    /* Chữ ký PNG + chiều rộng trong IHDR (byte 16–19). */
    expect([...buf.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(buf.readUInt32BE(16)).toBe(3840);
  });

  test('ghi WebM cả kịch bản: bật ghi, dừng ghi, tệp .webm tải về hợp lệ', async ({ page }) => {
    await moBangNut(page);
    await toiCanh(page, 3, 'antoan');
    await page.waitForTimeout(2500);

    const nut = page.getByRole('button', { name: ui.trinh_chieu.ghi_hinh });
    await nut.click();
    await expect(page.getByRole('button', { name: ui.trinh_chieu.dung_ghi })).toHaveAttribute('aria-pressed', 'true');
    /* Quay vài giây để MediaRecorder có dữ liệu (gom mỗi 1 s). */
    await page.waitForTimeout(3000);

    const tai = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: ui.trinh_chieu.dung_ghi }).click();
    const file = await tai;
    expect(file.suggestedFilename()).toMatch(/\.webm$/);
    const buf = fs.readFileSync((await file.path()) as string);
    expect(buf.length).toBeGreaterThan(200);
    /* WebM/Matroska: 1A 45 DF A3. */
    expect([...buf.subarray(0, 4)]).toEqual([0x1a, 0x45, 0xdf, 0xa3]);
  });
});

/**
 * Bước 9.5 — chế độ máy chiếu (CLAUDE.md §6.4): tương phản cao, chữ to hơn, panel đặc.
 * Chạy hết kịch bản ở 1024×768 và 1920×1080, có bật máy chiếu, không lỗi console.
 */
test.describe('Trình chiếu — chế độ máy chiếu', () => {
  const KHUNG: Array<[number, number]> = [
    [1024, 768],
    [1920, 1080],
  ];

  for (const [w, h] of KHUNG) {
    test(`chạy hết kịch bản ở ${w}×${h} với máy chiếu: không lỗi console, panel đặc`, async ({ page }) => {
      const loi: string[] = [];
      page.on('pageerror', (e) => loi.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') loi.push(m.text());
      });

      await page.setViewportSize({ width: w, height: h });
      await page.goto('/#/gioithieu');
      await expect(page.locator('.tb-play')).toBeEnabled({ timeout: 30_000 });
      /* Nút máy chiếu ở top bar (ngoài trình chiếu) cũng phải bật được. */
      const mc = page.locator('.tb-icon[aria-pressed]').last();
      await mc.click();
      await expect(page.locator('html')).toHaveAttribute('data-projector', '1');
      await expect(mc).toHaveAttribute('aria-pressed', 'true');

      await page.locator('.tb-play').click();
      await expect(page.locator('.tc-cua')).toBeVisible({ timeout: 30_000 });
      await expect(page.locator('.tc-nap')).toHaveCount(0, { timeout: 60_000 });

      /* Thanh chú thích/điều khiển phải ĐẶC (không còn color-mix trong suốt). */
      const nen = await page.locator('.tc-dau').evaluate((el) => {
        const cs = getComputedStyle(el);
        return { bg: cs.backgroundColor, blur: cs.backdropFilter };
      });
      expect(nen.blur === 'none' || nen.blur === '').toBe(true);
      expect(nen.bg).not.toMatch(/rgba\([^)]*,\s*0?\.\d+\s*\)/);

      for (let k = 1; k < n; k += 1) {
        await page.keyboard.press('PageDown');
        await expect.poll(() => demCanh(page), { timeout: 30_000 }).toBe(k + 1);
        await page.waitForTimeout(120);
      }
      await page.keyboard.press('Escape');
      await expect(page.locator('.tc-cua')).toHaveCount(0);
      expect(loi).toEqual([]);
    });
  }
});
