import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 6 — màn Công trình 3D (BIM).
 *
 * Nhãn đọc từ `content/cong-trinh-3d.json`; số kỳ vọng đọc từ `reference/golden/golden-values.json`
 * hoặc suy ra trực tiếp từ `content/` — không gõ lại con số.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface CongTrinhT {
  bim: {
    so_cau_kien: number;
    so_tam_giac: number;
    so_mesh: number;
    C: [number, number, number];
    hang_muc: Array<{ g: string; ten: string }>;
    els: Array<[string, string, string, string, string, number, string]>;
  };
  nhan: {
    huong: Array<{ khoa: string; nhan: string }>;
    huong_nhin: string;
    trinh_dien: string;
    vc_hint: string;
    muc_nuoc_ho: string;
    dien_tich: string;
    dung_tich: string;
    mat_cat: { ve: string; xuat_png: string; xoa: string };
    vat_lieu: string;
    chon: string;
    xoay_tu_dong: string;
    tham_quan: string;
    chup_4k: string;
    xem_360: string;
    hien_diem_nong: string;
    dia_hinh_2023: string;
  };
  flow: { nguong: number; m: number; B: number; ghi: string };
}

const ct = read<CongTrinhT>('content/cong-trinh-3d.json');
const golden = read<{ terrain: Record<string, { flood: Record<string, { F_km2: number; W_tr_m3: number }> }> }>(
  'reference/golden/golden-values.json',
);

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const vn = (x: number, n = 2): string => x.toFixed(n).replace('.', ',');

/** Vào màn và chờ mô hình dựng xong (dòng tổng kết hết "0 tam giác"). */
async function vaoCt3d(page: Page, query = ''): Promise<void> {
  const loi: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') loi.push(m.text());
  });
  page.on('pageerror', (e) => loi.push('pageerror: ' + e.message));
  await page.goto('/#/ct3d' + query);
  await expect(page.locator('.ct-tong')).toContainText('tam giác', { timeout: 60_000 });
  await expect(page.locator('.ct-tong')).not.toContainText('0 tam giác', { timeout: 60_000 });
  (page as Page & { __loi?: string[] }).__loi = loi;
}

test.describe('Công trình 3D — mô hình và thống kê', () => {
  test('mô hình BIM dựng đủ 1.172 cấu kiện · 231.165 tam giác, đủ 4 hạng mục', async ({ page }) => {
    await vaoCt3d(page);
    const tong = await page.locator('.ct-tong').innerText();
    expect(tong).toContain(String(ct.bim.so_cau_kien) + ' cấu kiện');
    expect(tong).toContain('231.165 tam giác');
    const nhomHangMuc = page.getByRole('group', { name: 'Hạng mục' });
    for (const h of ct.bim.hang_muc.filter((x) => x.g)) {
      await expect(nhomHangMuc.getByRole('button', { name: new RegExp('^' + esc(h.ten)) })).toBeVisible();
    }
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('mực nước mặc định 41,10 như bản gốc; F/W khớp golden loang DEM 2023', async ({ page }) => {
    await vaoCt3d(page);
    await expect(page.locator('.ct-wl > b')).toContainText(vn(41.1));
    await expect(page.getByLabel(ct.nhan.muc_nuoc_ho)).toHaveValue('41.1');

    const g = golden.terrain['2023'] as { flood: Record<string, { F_km2: number; W_tr_m3: number }> };
    const fw = g.flood['41.1'];
    expect(fw).toBeTruthy();
    /* Hai khối `.ct-res`: khối đầu là F/W, khối sau là Q qua tràn. */
    const res = page.locator('.ct-res').first();
    await expect(res).toContainText(vn(fw!.F_km2, 3), { timeout: 30_000 });
    await expect(res).toContainText(vn(fw!.W_tr_m3, 2), { timeout: 30_000 });
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('Q qua tràn theo D2 (m = 0,385) và đổi theo mực nước', async ({ page }) => {
    await vaoCt3d(page);
    const truot = page.getByLabel(ct.nhan.muc_nuoc_ho);
    /* Thanh trượt bước 0,05 như bản gốc: 43,25 là mức gần 43,26 (MNDGC) mà thanh trượt đặt được. */
    await truot.fill('43.25');
    await page.waitForTimeout(700);
    const zDat = Number(await truot.inputValue());
    await expect(page.locator('.ct-wl > b')).toContainText(vn(zDat));

    /* Q = m·B·√(2g)·H^1,5, m lấy từ content (D2). */
    const H = zDat - ct.flow.nguong;
    const Q = ct.flow.m * ct.flow.B * Math.sqrt(2 * 9.81) * Math.pow(H, 1.5);
    const Qkhoi = page.locator('.ct-res').nth(1);
    await expect(Qkhoi).toContainText(vn(Q, 2), { timeout: 20_000 });

    /* Ghi rõ nguồn hệ số theo D2 (câu nguyên văn của bản gốc vẫn ghi 0,387). */
    await expect(page.getByText('D2: 0,385', { exact: false })).toBeVisible();
    await expect(page.getByText(ct.flow.ghi.slice(0, 40), { exact: false })).toBeVisible();

    /* Xuống dưới ngưỡng tràn: Q về 0,00 và hiện nhãn "dưới ngưỡng tràn +41,10 m". */
    await truot.fill('40');
    await page.waitForTimeout(700);
    await expect(Qkhoi).toContainText('0,00');
    await expect(Qkhoi).toContainText(vn(ct.flow.nguong));
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});

test.describe('Công trình 3D — ViewCube và 7 hướng nhìn', () => {
  test('bấm lần lượt 7 hướng không lỗi console, nút đang chọn đổi theo', async ({ page }) => {
    await vaoCt3d(page);
    const hang = page.getByRole('group', { name: ct.nhan.huong_nhin });
    for (const h of ct.nhan.huong) {
      await hang.getByRole('button', { name: h.nhan, exact: true }).click();
      await page.waitForTimeout(400);
      await expect(hang.getByRole('button', { name: h.nhan, exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('mũi tên lật trên ViewCube đổi hướng nhìn và cập nhật nút "Hướng nhìn"', async ({ page }) => {
    await vaoCt3d(page);
    const hang = page.getByRole('group', { name: ct.nhan.huong_nhin });
    await hang.getByRole('button', { name: 'Front', exact: true }).click();
    await page.waitForTimeout(500);
    const cv = page.locator('canvas.ct-vc-cv');
    const bb = await cv.boundingBox();
    expect(bb).not.toBeNull();
    /* mũi tên "lên" ở đỉnh canvas */
    await page.mouse.click(bb!.x + 70, bb!.y + 7);
    await page.waitForTimeout(1500);
    const bam = await hang.locator('button[aria-pressed="true"]').count();
    expect(bam).toBe(1);
    const dangChon = await hang.locator('button[aria-pressed="true"]').innerText();
    expect(dangChon.trim().length).toBeGreaterThan(0);
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('ViewCube có canvas, gợi ý chạm và nút về 3D', async ({ page }) => {
    await vaoCt3d(page);
    const cv = page.locator('canvas.ct-vc-cv');
    await expect(cv).toBeVisible();
    await expect(cv).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('.ct-vc-3d')).toBeVisible();
    const bb = await cv.boundingBox();
    expect(bb).not.toBeNull();
    /* lướt qua 4 mũi tên lật, tâm và 2 góc — không được ném lỗi */
    const pts: Array<[number, number]> = [
      [70, 7],
      [70, 133],
      [7, 70],
      [133, 70],
      [70, 70],
      [40, 32],
      [100, 108],
    ];
    for (const [dx, dy] of pts) {
      await page.mouse.move(bb!.x + dx, bb!.y + dy);
      await page.waitForTimeout(80);
    }
    await page.locator('.ct-vc-3d').click();
    await page.waitForTimeout(400);
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('tách hạng mục Đập đất rồi về Toàn bộ: số liệu tổng kết đổi theo', async ({ page }) => {
    await vaoCt3d(page);
    const dap = ct.bim.hang_muc.find((h) => h.g === 'dap');
    expect(dap).toBeTruthy();
    const soDap = ct.bim.els.filter((e) => e[0] === 'dap').length;
    const nhomHangMuc = page.getByRole('group', { name: 'Hạng mục' });
    await nhomHangMuc.getByRole('button', { name: new RegExp('^' + esc(dap!.ten)) }).click();
    await expect(page.locator('.ct-tong')).toContainText(String(soDap) + ' cấu kiện');
    await nhomHangMuc.getByRole('button', { name: /^Toàn bộ/ }).click();
    await expect(page.locator('.ct-tong')).toContainText(String(ct.bim.so_cau_kien) + ' cấu kiện');
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});
