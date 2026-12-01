import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 7 — màn WebGIS (`#/webgis`).
 *
 * Nhãn đọc từ `content/webgis.json`; khung lớp phủ đọc từ `content/dia-hinh.json`.
 * Không gõ lại chuỗi tiếng Việt hay toạ độ.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface WebgisT {
  tieu_de: string;
  lop_nen: Array<{ khoa: string; nhan: string; mac_dinh: boolean }>;
  lop_phu: Array<{ khoa: string; nhan: string; do_duc: number; bat: boolean }>;
  ghi_cong: string;
  thong_bao_mat_mang: string;
  nhan: { lop_du_lieu: string; doc_toa_do: string; khong_ro: string; nen_ban_do: string; lop_phu: string; do_duc: string };
}

const wg = read<WebgisT>('content/webgis.json');

function theoDoiLoi(page: Page): string[] {
  const loi: string[] = [];
  page.on('pageerror', (e) => loi.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR|ERR_FAILED/.test(m.text())) loi.push(m.text());
  });
  return loi;
}

async function mo(page: Page): Promise<void> {
  await page.goto('/#/webgis');
  await expect(page.locator('.wg-map.leaflet-container')).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
}

test.describe('WebGIS — nền, lớp phủ, đọc toạ độ', () => {
  test('hiện nền Esri mặc định, đổi sang OSM được, có ghi công', async ({ page }) => {
    const loi = theoDoiLoi(page);
    await mo(page);
    const nhom = page.getByRole('group', { name: wg.nhan.nen_ban_do });
    for (const n of wg.lop_nen) {
      await nhom.getByRole('button', { name: n.nhan }).click();
      await page.waitForTimeout(800);
      await expect(nhom.getByRole('button', { name: n.nhan })).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(page.locator('.wg-panel')).toContainText(wg.ghi_cong);
    expect(loi.filter((l) => !/tile|arcgisonline|openstreetmap/i.test(l))).toEqual([]);
  });

  test('hai lớp phủ địa hình 2023 bật/tắt được và đổi độ đục', async ({ page }) => {
    const loi = theoDoiLoi(page);
    await mo(page);
    const cks = page.locator('.wg-lop input[type=checkbox]');
    await expect(cks).toHaveCount(wg.lop_phu.length);
    const soLop = await page.locator('.wg-map .leaflet-image-layer').count();
    expect(soLop).toBeGreaterThanOrEqual(1);

    const thuHai = cks.nth(1);
    await thuHai.check();
    await page.waitForTimeout(1200);
    expect(await page.locator('.wg-map .leaflet-image-layer').count()).toBeGreaterThan(soLop);

    const truot = page.locator('.wg-lop input[type=range]').first();
    await truot.fill('40');
    await expect(page.locator('.wg-duc .num').first()).toContainText('40%');

    await thuHai.uncheck();
    await page.waitForTimeout(800);
    await expect(page.locator('.wg-map .leaflet-image-layer')).toHaveCount(soLop);
    expect(loi.filter((l) => !/tile|arcgisonline|openstreetmap/i.test(l))).toEqual([]);
  });

  test('rê chuột đọc X/Y/Z (X = Northing) và bấm mở popup cùng giá trị', async ({ page }) => {
    await mo(page);
    const bb = await page.locator('.wg-map').boundingBox();
    expect(bb).not.toBeNull();
    await page.mouse.move(bb!.x + bb!.width * 0.5, bb!.y + bb!.height * 0.5);
    const doc = page.locator('.wg-read');
    await expect(doc).toContainText('X =', { timeout: 15_000 });
    await expect(doc).toContainText('Y =');
    await expect(doc).toContainText('Z =');
    const chuoi = (await doc.innerText()).replace(/\s+/g, ' ');

    await page.mouse.click(bb!.x + bb!.width * 0.5, bb!.y + bb!.height * 0.5);
    const popup = page.locator('.leaflet-popup-content');
    await expect(popup).toBeVisible();
    expect((await popup.innerText()).replace(/\s+/g, ' ').slice(0, 24)).toBe(chuoi.slice(0, 24));
  });

  test('thông báo mất mạng của bản gốc hiện khi chặn mọi tile nền', async ({ page }) => {
    await page.route(/arcgisonline|openstreetmap|tile\.openstreetmap/, (r) => r.abort());
    await page.goto('/#/webgis');
    await expect(page.locator('.wg-map.leaflet-container')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('.wg-mang')).toContainText(wg.thong_bao_mat_mang, { timeout: 20_000 });
  });
});
