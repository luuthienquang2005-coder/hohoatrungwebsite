import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Giai đoạn 8 — thước mực nước cạnh sidebar (bước 8.3).
 * Cao trình đọc từ `content/cao-trinh.json`; chỉ kiểm những mốc thước thực sự hiện.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface CaoTrinhT {
  moc: Array<{ khoa: string; ten: string; ky_hieu: string; z: number }>;
}

const ct = read<CaoTrinhT>('content/cao-trinh.json');
/** Thước ẩn "mực nước lúc bay" (không phải mốc thiết kế). */
const mocHien = ct.moc.filter((m) => m.khoa !== 'muc_nuoc_luc_bay');

const vn = (x: number): string => x.toFixed(2).replace('.', ',');

test.describe('Thước mực nước', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await page.goto('/#/mucnuoc');
    await expect(page.locator('.tn')).toBeVisible({ timeout: 30_000 });
  });

  test('hiện đủ mốc cao trình đúng số trong content, đúng thứ tự cao → thấp', async ({ page }) => {
    const vung = page.locator('.tn-vung');
    await expect(vung).toHaveCount(mocHien.length);
    for (let i = 0; i < mocHien.length; i += 1) {
      const m = mocHien[i] as (typeof mocHien)[number];
      await expect(vung.nth(i)).toHaveAttribute('aria-label', new RegExp(`${m.ten} ${vn(m.z)}`));
    }
    /* Thứ tự: mốc đầu cao nhất (tường chắn sóng), mốc cuối thấp nhất (đáy). */
    const cao = mocHien.map((m) => m.z);
    expect(cao[0]).toBe(Math.max(...cao));
    expect(cao[cao.length - 1]).toBe(Math.min(...cao));
  });

  test('nhấp một mốc đặt mực nước đang xem (đồng bộ sang màn khác)', async ({ page }) => {
    const muc = mocHien.find((m) => m.khoa === 'mndgc') as (typeof mocHien)[number];
    await page.locator(`.tn-vung[aria-label^="${muc.ten}"]`).click();
    await expect(page.locator('.tn-hien-gia')).toHaveText(`${vn(muc.z)} m`);
    /* Sang màn Z~F~V, mực nước vẫn là giá trị vừa đặt. */
    await page.goto('/#/mucnuoc');
    await expect(page.locator('.tn-hien-gia')).toHaveText(`${vn(muc.z)} m`);
  });

  test('điều khiển được hoàn toàn bằng bàn phím', async ({ page }) => {
    const vung = page.locator('.tn-vung');
    const muc = mocHien[2] as (typeof mocHien)[number];
    await vung.nth(2).focus();
    await expect(vung.nth(2)).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('.tn-hien-gia')).toHaveText(`${vn(muc.z)} m`);
    /* Space cũng phải đặt được. */
    const muc3 = mocHien[3] as (typeof mocHien)[number];
    await vung.nth(3).focus();
    await page.keyboard.press('Space');
    await expect(page.locator('.tn-hien-gia')).toHaveText(`${vn(muc3.z)} m`);
  });

  test('axe không có vi phạm nghiêm trọng nào', async ({ page }) => {
    const kq = await new AxeBuilder({ page }).disableRules(['color-contrast']).analyze();
    const nghiemTrong = kq.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(nghiemTrong.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test('ẩn ở màn hẹp để không chèn nội dung', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await expect(page.locator('.tn')).toBeHidden();
  });
});
