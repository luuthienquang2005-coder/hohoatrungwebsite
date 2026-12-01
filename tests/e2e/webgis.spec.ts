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
  cong_cu: { do_dai: string; do_dien_tich: string; trac_doc: string; xuat_geojson: string };
  nhan: {
    lop_du_lieu: string;
    doc_toa_do: string;
    khong_ro: string;
    nen_ban_do: string;
    lop_phu: string;
    do_duc: string;
    ket_qua?: {
      chieu_dai: string;
      dien_tich: string;
      chu_vi: string;
      diem: string;
      ten_lop?: { do_dai: string; dien_tich: string; trac_doc: string };
    };
  };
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

test.describe('WebGIS — công cụ đo và xuất GeoJSON (bước 7.2)', () => {
  /** Bấm một loạt điểm trên bản đồ theo tỷ lệ khung. */
  async function bamDiem(page: Page, pts: Array<[number, number]>, dbl = true): Promise<void> {
    const bb = await page.locator('.wg-map').boundingBox();
    expect(bb).not.toBeNull();
    for (const [fx, fy] of pts) {
      await page.mouse.click(bb!.x + bb!.width * fx, bb!.y + bb!.height * fy);
      await page.waitForTimeout(300);
    }
    if (dbl) {
      const [fx, fy] = pts[pts.length - 1] as [number, number];
      await page.mouse.dblclick(bb!.x + bb!.width * fx, bb!.y + bb!.height * fy);
      await page.waitForTimeout(600);
    }
  }

  test('đo chiều dài hiện kết quả và xuất GeoJSON hợp lệ', async ({ page }) => {
    const loi = theoDoiLoi(page);
    await mo(page);
    await page.getByRole('button', { name: wg.cong_cu.do_dai }).click();
    await bamDiem(page, [
      [0.45, 0.5],
      [0.55, 0.56],
      [0.6, 0.42],
    ]);
    const kq = page.locator('.wg-kq');
    await expect(kq).toContainText(wg.nhan.ket_qua!.chieu_dai);
    await expect(kq).toContainText(' m');

    const tai = page.waitForEvent('download', { timeout: 20_000 });
    await page.getByRole('button', { name: wg.cong_cu.xuat_geojson }).click();
    const tep = await tai;
    expect(tep.suggestedFilename()).toBe('HoaTrung_WebGIS.geojson');
    const duong = await tep.path();
    const j = JSON.parse(fs.readFileSync(duong as string, 'utf8')) as {
      type: string;
      features: Array<{ geometry: { type: string; coordinates: number[][] }; properties: { lop: string } }>;
    };
    expect(j.type).toBe('FeatureCollection');
    expect(j.features.length).toBeGreaterThanOrEqual(1);
    const f = j.features[0] as (typeof j.features)[number];
    expect(f.geometry.type).toBe('LineString');
    expect(f.properties.lop).toBe(wg.nhan.ket_qua!.ten_lop!.do_dai);
    /* GeoJSON WGS84: lon trước lat → trong vùng hồ (108,0x ; 16,0x). */
    const [lon, lat] = f.geometry.coordinates[0] as number[];
    expect(lon).toBeGreaterThan(108);
    expect(lon).toBeLessThan(109);
    expect(lat).toBeGreaterThan(15.9);
    expect(lat).toBeLessThan(16.2);
    expect(loi.filter((l) => !/tile|arcgisonline|openstreetmap/i.test(l))).toEqual([]);
  });

  test('đo diện tích ra m² và ha, khép vùng khi bấm đúp', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: wg.cong_cu.do_dien_tich }).click();
    await bamDiem(page, [
      [0.45, 0.5],
      [0.55, 0.5],
      [0.55, 0.6],
    ]);
    const kq = page.locator('.wg-kq');
    await expect(kq).toContainText(wg.nhan.ket_qua!.dien_tich);
    await expect(kq).toContainText('ha');
    await expect(kq).toContainText(wg.nhan.ket_qua!.chu_vi);
    /* vùng kín vẽ thành polygon trên bản đồ (Leaflet dùng canvas vì preferCanvas) */
    const lopVe = page.locator('.wg-map .leaflet-overlay-pane');
    await expect(lopVe.locator('canvas, svg')).not.toHaveCount(0);
  });

  test('trắc dọc vẽ biểu đồ theo tuyến, dùng cao độ DEM (không bịa số)', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: wg.cong_cu.trac_doc }).click();
    await bamDiem(page, [
      [0.42, 0.5],
      [0.5, 0.55],
      [0.58, 0.5],
    ]);
    const td = page.locator('.wg-td');
    await expect(td).toBeVisible();
    await expect(td.locator('svg')).toBeVisible();
    const d = await td.locator('path.wg-td-duong').getAttribute('d');
    expect(d && d.length).toBeGreaterThan(20);
    expect(d).toContain('L');
  });

  test('tắt công cụ khi bấm lại nút đang chọn', async ({ page }) => {
    await mo(page);
    const nut = page.getByRole('button', { name: wg.cong_cu.do_dai });
    await nut.click();
    await expect(nut).toHaveAttribute('aria-pressed', 'true');
    await nut.click();
    await expect(nut).toHaveAttribute('aria-pressed', 'false');
  });
});
