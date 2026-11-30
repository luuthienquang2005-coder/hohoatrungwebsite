import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 3 — đối chiếu chữ/số trên trang Giới thiệu với `content/`.
 *
 * Mọi chuỗi hiển thị được đọc từ nội dung đã xuất bản rồi so với text thực của DOM:
 * nếu component sửa/gõ lại một con số, test này đỏ. Đây là lớp kiểm bổ sung cho
 * `tests/unit/seed.test.ts` (so content với file gốc).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const gt = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'gioi-thieu.json'), 'utf8')) as {
  hero: { kicker: string; tieu_de: string; lead_heading: string; lead: string; nhiem_vu: string[]; cum_cong_trinh: string[] };
  anh: { chu_thich_mau: string; chu_thich_ban_do_nho: string };
  tong_quan: { tieu_de: string; rows: string[][] };
  ho: {
    tieu_de: string;
    muc: [string, string, number, string][];
    dung_tich: { ten: string; gia_tri: string; don_vi: string; ghi_chu: string; nguon: string }[];
  };
  dau_moi: { tieu_de: string; cards: { ten: string; phu: string; rows: string[][] }[] };
  dia_hinh: { tieu_de: string };
};

/** Bỏ thẻ `<sub>/<sup>/<b>/<i>` — innerText của trình duyệt chỉ giữ phần chữ. */
function thoat(html: string): string {
  return html.replace(/<[^>]+>/g, '');
}

/** Định dạng số kiểu bản gốc: dấu +, phẩy thập phân, 2 lẻ (engine/format.ts `sgn`). */
function sgn(x: number): string {
  return `${x >= 0 ? '+' : ''}${x.toFixed(2).replace('.', ',')}`;
}

async function textTrang(page: Page): Promise<string> {
  await page.goto('/#/gioithieu');
  await expect(page.locator('main .page.gt')).toBeVisible();
  // Chờ ảnh tải xong rồi lấy toàn bộ chữ hiển thị trong trang.
  await expect(page.locator('img.gt-anh')).toHaveJSProperty('complete', true);
  return (await page.locator('main .page.gt').innerText()).replace(/\s+/g, ' ');
}

/** `noUncheckedIndexedAccess`: các mảng nội dung lấy theo chỉ số phải kiểm rỗng trước. */
function o(arr: string[], i: number, nhan: string): string {
  const v = arr[i];
  if (v == null) throw new Error(`content/gioi-thieu.json: "${nhan}" thiếu phần tử ${i}`);
  return v;
}

test.describe('Giới thiệu — đối chiếu nội dung', () => {
  test('hero, nhiệm vụ và cụm công trình đúng nguyên văn', async ({ page }) => {
    const text = await textTrang(page);
    const expected = [
      gt.hero.kicker,
      gt.hero.tieu_de,
      gt.hero.lead_heading,
      gt.hero.lead,
      ...gt.hero.nhiem_vu.map(thoat),
      ...gt.hero.cum_cong_trinh,
    ];
    for (const s of expected) {
      expect(text, `thiếu chữ: ${s}`).toContain(thoat(s).replace(/\s+/g, ' '));
    }
  });

  test('8 dòng "Vị trí công trình" đúng nguyên văn, gồm 16,50 km² và 10.000 m³/ngày đêm', async ({ page }) => {
    const text = await textTrang(page);
    expect(text).toContain(gt.tong_quan.tieu_de);
    for (const row of gt.tong_quan.rows) {
      for (const cell of row) {
        if (!cell) continue;
        expect(text, `thiếu ô: ${cell}`).toContain(thoat(cell).replace(/\s+/g, ' '));
      }
    }
    expect(text).toContain('16,50 km²');
    expect(text).toContain('10.000 m³/ngày đêm');
  });

  test('3 mực nước và 3 dung tích đúng chữ bản gốc (D3 giữ nguyên "theo hồ sơ")', async ({ page }) => {
    const text = await textTrang(page);
    expect(text).toContain(gt.ho.tieu_de);
    for (const [ten, ky, z, ghi] of gt.ho.muc) {
      expect(text).toContain(ten);
      expect(text).toContain(ky);
      expect(text, `sai cao trình ${ky}`).toContain(sgn(z));
      expect(text).toContain(ghi);
    }
    for (const d of gt.ho.dung_tich) {
      expect(text).toContain(thoat(d.ten));
      // Giá trị được in nguyên văn, không làm tròn lại ("11,01", "10,67", "0,34").
      expect(text, `sai dung tích ${d.ten}`).toContain(d.gia_tri);
      expect(text).toContain(d.don_vi);
      expect(text).toContain(d.ghi_chu);
    }
    expect(text).toContain('theo hồ sơ');
    expect(text).toContain('Nguồn');
  });

  test('3 thẻ công trình đầu mối đúng số liệu và có liên kết Xem 3D / Xem 360°', async ({ page }) => {
    const text = await textTrang(page);
    expect(text).toContain(gt.dau_moi.tieu_de);
    for (const c of gt.dau_moi.cards) {
      expect(text).toContain(c.ten);
      expect(text).toContain(c.phu);
      for (const r of c.rows) {
        expect(text).toContain(thoat(o(r, 0, c.ten)));
        expect(text).toContain(thoat(o(r, 1, c.ten)));
        expect(text, `sai số liệu ${thoat(o(r, 1, c.ten))}`).toContain(o(r, 2, c.ten));
        expect(text).toContain(thoat(o(r, 3, c.ten)));
      }
    }
    expect(text).toContain('896,64 m');
    expect(text).toContain('216,50 m³/s');
    expect(text).toContain('+37,15 m'); // chú thích ảnh UAV — mực nước lúc bay

    // HashRouter: `to="/ct3d?g=dap"` → href="#/ct3d?g=dap"; nút 360° thêm `&x=360`.
    await expect(page.locator('.gt-act a[href="#/ct3d?g=dap"]')).toHaveCount(1);
    await expect(page.locator('.gt-act a[href="#/ct3d?g=dap&x=360"]')).toHaveCount(1);
    await expect(page.locator('.gt-act a[href="#/ct3d?g=tran&x=360"]')).toHaveCount(1);
    await expect(page.locator('.gt-act a[href="#/ct3d?g=cong&x=360"]')).toHaveCount(1);
  });

  test('bảng bốn bộ địa hình có đủ tên + nút Xem 3D', async ({ page }) => {
    const text = await textTrang(page);
    expect(text).toContain(gt.dia_hinh.tieu_de);
    const rows = page.locator('.gt-ter tbody tr');
    await expect(rows).toHaveCount(4);
    for (let i = 0; i < 4; i++) {
      await expect(rows.nth(i).locator('a')).toHaveText('Xem 3D');
    }
  });

  test('khoảnh khắc chuyển động: đồng mức vẽ dần khi bình thường, tắt khi giảm chuyển động', async ({ page }) => {
    await page.goto('/#/gioithieu');
    const dong = page.locator('.gt-dong-muc .gt-draw').first();
    await expect(dong).toHaveCount(1);
    const binhThuong = await dong.evaluate((el) => getComputedStyle(el).animationName);
    expect(binhThuong).toBe('gt-ve-dong-muc');

    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload();
    await expect(page.locator('.gt-dong-muc .gt-draw').first()).toHaveCount(1);
    const giam = await page.locator('.gt-dong-muc .gt-draw').first().evaluate((el) => getComputedStyle(el).animationName);
    expect(giam).toBe('none');
    // Trạng thái cuối vẫn hiển thị: đường vẽ đủ (dashoffset 0), tiêu đề rõ.
    const offset = await page.locator('.gt-dong-muc .gt-draw').first().evaluate((el) => getComputedStyle(el).strokeDashoffset);
    expect(Number.parseFloat(offset)).toBe(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Hồ chứa nước Hòa Trung' })).toBeVisible();
  });

  test('đổi tab sang bản đồ: marker "Đập Hòa Trung" và nhãn "Hồ Hòa Trung"', async ({ page }) => {
    await page.goto('/#/gioithieu');
    await expect(page.locator('img.gt-anh')).toBeVisible();
    await page.getByRole('tab', { name: 'Vị trí trên ảnh vệ tinh' }).click();
    // Chính `.gt-map` là phần tử Leaflet gắn class `leaflet-container` vào.
    await expect(page.locator('.gt-map.leaflet-container')).toBeVisible();
    // Leaflet permanent tooltip cho nhãn hồ; marker đập có tooltip khi rê chuột.
    await expect(page.locator('.gt-lbl')).toContainText('Hồ Hòa Trung');
    const dam = page.locator('.gt-marker-diem');
    await expect(dam).toBeVisible();
    await dam.hover();
    await expect(page.getByRole('tooltip', { name: 'Đập Hòa Trung' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Google Earth/ })).toHaveAttribute('href', /earth\.google\.com/);
  });
});
