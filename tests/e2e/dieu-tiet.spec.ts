import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 4 — màn Điều tiết hồ: Z~F~V và mực nước thực đo.
 *
 * Số kỳ vọng đọc từ `reference/golden/golden-values.json` (không gõ lại con số), nhãn đọc
 * từ `content/`. Test chạy trên bản dựng thật, so chuỗi hiển thị sau khi làm tròn kiểu Việt Nam.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'golden', 'golden-values.json'), 'utf8')) as {
  zfv: Record<string, { F_1e6m2: number; V_1e6m3: number }>;
  mucnuoc: {
    y0: number;
    perYear: Array<{ y: number; max: number; min: number; n: number; len: number }>;
  };
};
const dt = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'dieu-tiet.json'), 'utf8')) as {
  bang: Record<string, { nhan: string }>;
  nut_nhanh: Array<{ khoa: string; nhan: string; z: number }>;
  thanh_truot: { min: number; max: number; step: number };
};
const mn = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'muc-nuoc.json'), 'utf8')) as {
  che_do: { theo_nam: string; toan_chuoi: string; so_sanh: string };
  nghi_van: { nhan: string };
};
const ui = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'ui.json'), 'utf8')) as {
  muc_nuoc: {
    xuat_csv: string;
    nhiet_nhieu_nam: string;
    nam_truoc: string;
    nam_sau: string;
    chon_kieu_xem: string;
    bang: string;
  };
};

/** Làm tròn đúng quy tắc `engine/format.ts` của bản gốc (2 lẻ mặc định). */
function vn(x: number, n = 2): string {
  return x.toFixed(n).replace('.', ',');
}

async function mo(page: Page): Promise<void> {
  await page.goto('/#/mucnuoc');
  await expect(page.locator('main .page.dieu-tiet')).toBeVisible();
  await expect(page.locator('#mcZ')).toBeVisible();
}

/** Gán giá trị cho input range rồi phát sự kiện `input` để React cập nhật. */
async function keo(page: Page, selector: string, giaTri: number): Promise<void> {
  await page.locator(selector).evaluate((el: HTMLInputElement, v: number) => {
    const dat = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    dat?.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, giaTri);
}

test.describe('Điều tiết hồ — Z~F~V', () => {
  test('4 KPI ở MNDBT khớp golden z23@41,1', async ({ page }) => {
    await mo(page);
    await expect(page.locator('#mcZ')).toContainText(`+${vn(41.1)}`);
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z23@41.1']!.F_1e6m2, 4));
    await expect(page.locator('#mcV')).toContainText(vn(golden.zfv['z23@41.1']!.V_1e6m3, 4));
    await expect(page.locator('#mcD')).toContainText(vn(44.7 - 41.1));
  });

  test('nút nhanh đổi mực nước, KPI tính theo bảng đang dùng', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: 'MNDGC', exact: true }).click();
    await expect(page.locator('#mcZ')).toContainText('+43,26');
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z23@43.26']!.F_1e6m2, 4));
    await expect(page.locator('#mcV')).toContainText(vn(golden.zfv['z23@43.26']!.V_1e6m3, 4));

    await page.getByRole('button', { name: 'MNC', exact: true }).click();
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z23@26.5']!.F_1e6m2, 4));
    await expect(page.locator('#mcV')).toContainText(vn(golden.zfv['z23@26.5']!.V_1e6m3, 4));
  });

  test('đổi bảng z14/z23: số đổi ngay, nguồn ghi rõ', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: dt.bang.z14!.nhan }).click();
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z14@41.1']!.F_1e6m2, 4));
    await expect(page.locator('#mcV')).toContainText(vn(golden.zfv['z14@41.1']!.V_1e6m3, 4));
    await expect(page.locator('.dt-nguon')).toContainText(dt.bang.z14!.nhan);
    await page.getByRole('button', { name: dt.bang.z23!.nhan }).click();
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z23@41.1']!.F_1e6m2, 4));
  });

  test('thanh trượt đúng miền 22–45,6 và giữ lựa chọn sau tải lại', async ({ page }) => {
    await mo(page);
    const slider = page.locator('#mcR');
    await expect(slider).toHaveAttribute('min', String(dt.thanh_truot.min));
    await expect(slider).toHaveAttribute('max', String(dt.thanh_truot.max));
    await keo(page, '#mcR', dt.nut_nhanh.find((n) => n.khoa === 'lkt')!.z);
    await expect(page.locator('#mcZ')).toContainText('+43,62');
    await expect(page.locator('#mcF')).toContainText(vn(golden.zfv['z23@43.62']!.F_1e6m2, 4));
    await page.reload();
    await expect(page.locator('#mcZ')).toContainText('+43,62');
  });

  test('mặt cắt SVG vẽ nước tới mức đang xem', async ({ page }) => {
    await mo(page);
    const svg = page.locator('svg.dt-mat-cat');
    await expect(svg).toBeVisible();
    const truoc = await svg.locator('line.dt-nuoc-mat').getAttribute('y1');
    await page.getByRole('button', { name: dt.nut_nhanh.find((n) => n.khoa === 'mnc')!.nhan }).click();
    await expect.poll(async () => svg.locator('line.dt-nuoc-mat').getAttribute('y1')).not.toBe(truoc);
  });
});

test.describe('Điều tiết hồ — mực nước thực đo', () => {
  test('KPI theo năm khớp golden (năm cuối 2025)', async ({ page }) => {
    await mo(page);
    const nam = golden.mucnuoc.perYear.at(-1)!;
    await expect(page.locator('#mnYear')).toHaveValue(String(nam.y));
    const kpi = page.locator('.mn-kpis');
    await expect(kpi).toContainText(vn(nam.max));
    await expect(kpi).toContainText(vn(nam.min));
    await expect(kpi).toContainText(String(nam.len - nam.n));
  });

  test('◀ ▶ và phím ←/→ đổi năm', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: ui.muc_nuoc.nam_truoc }).click();
    await expect(page.locator('#mnYear')).toHaveValue('2024');
    await expect(page.locator('.mn-kpis')).toContainText(vn(golden.mucnuoc.perYear.at(-2)!.max));
    await page.locator('h2#mn-tieu-de').click();
    await page.keyboard.press('ArrowRight');
    await expect(page.locator('#mnYear')).toHaveValue('2025');
    await page.keyboard.press('ArrowLeft');
    await expect(page.locator('#mnYear')).toHaveValue('2024');
  });

  test('chuyển chế độ toàn chuỗi, so sánh thông số, bảng', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: mn.che_do.toan_chuoi }).click();
    await expect(page.locator('.mn-kpis')).toContainText(vn(44.43));
    await expect(page.locator('.mn-leg')).toContainText('MNDGC +43,26'); // D1
    await page.getByRole('button', { name: mn.che_do.so_sanh }).click();
    const ss = page.locator('.dt-ss');
    await expect(ss.locator('.mnst-kpi')).toBeVisible();
    await expect(ss.locator('canvas.st-canvas')).toBeVisible();
    await ss.getByRole('group', { name: ui.muc_nuoc.chon_kieu_xem }).getByRole('button', { name: ui.muc_nuoc.bang }).click();
    await expect(page.locator('.dt-bang tbody tr')).toHaveCount(golden.mucnuoc.perYear.length);
  });

  test('xuất CSV, mở bản đồ nhiệt và bật/tắt điểm nghi vấn', async ({ page }) => {
    await mo(page);
    const [tai] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: ui.muc_nuoc.xuat_csv }).first().click(),
    ]);
    expect(tai.suggestedFilename()).toBe('muc-nuoc-2025.csv');

    const nutNghiVan = page.getByRole('button', { name: mn.nghi_van.nhan });
    await expect(nutNghiVan).toHaveAttribute('aria-pressed', 'true');
    await nutNghiVan.click();
    await expect(nutNghiVan).toHaveAttribute('aria-pressed', 'false');
    await nutNghiVan.click();

    await page.getByText(ui.muc_nuoc.nhiet_nhieu_nam).click();
    await expect(page.locator('canvas.mn-nhiet-canvas')).toBeVisible();
  });
});
