import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

/**
 * Giai đoạn 8 — Sổ mâu thuẫn (ngăn kéo) và Cổng hạ du (`#hadu`).
 * Chữ đọc từ `content/so-mau-thuan.json` và `content/ha-du.json`.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface SmtT {
  tieu_de: string;
  ghi_chu: string;
  muc: Array<{ dai_luong: string; cach_xu_ly: string; ma: string; cac_gia_tri: Array<{ nguon: string; gia_tri: string }> }>;
}
interface HaDuT {
  tieu_de: string;
  phu: string;
  dong_thong_bao: { nhan: string; gia_tri: string };
  ghi_chu_bao_dong: string;
  dong_xa_huong: { nhan: string; gia_tri: string };
  dong_muc_nuoc: { nhan: string; gia_tri_khong_co: string };
  dong_du_bao: { nhan: string; gia_tri_khong_co: string };
  so_khan_cap: { tieu_de: string; so: Array<{ so: string; nhan: string }> };
  mien_tru: string;
}

const smt = read<SmtT>('content/so-mau-thuan.json');
/** Nhãn mục menu (ngắn hơn tiêu đề trang) — lấy từ `site.json`. */
const nhanMenu: string =
  (
    read<{ menu: Array<{ muc: Array<{ id: string; nhan: string; con: Array<{ id: string; nhan: string }> }> }> }>('content/site.json').menu
      .flatMap((g) => g.muc)
      .flatMap((m) => [m, ...m.con])
      .find((m) => m.id === 'so-mau-thuan') as { nhan: string } | undefined
  )?.nhan ?? smt.tieu_de;
const hd = read<HaDuT>('content/ha-du.json');

test.describe('Sổ mâu thuẫn — ngăn kéo', () => {
  test('nút menu có số mục; mở ngăn kéo, Esc đóng, trả focus về nút', async ({ page }) => {
    await page.goto('/#/gioithieu');
    const nut = page.getByRole('button', { name: new RegExp(nhanMenu) });
    await expect(nut).toBeVisible();
    await nut.click();

    const ngan = page.getByRole('dialog');
    await expect(ngan).toBeVisible();
    await expect(ngan.getByRole('heading', { name: smt.tieu_de, exact: true })).toBeVisible();
    if (smt.muc.length === 0) {
      await expect(ngan).toContainText(smt.ghi_chu);
    }

    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    /* Esc đóng thì focus quay về nút đã mở (bẫy focus có trả focus). */
    await expect(nut).toBeFocused();
  });

  test('đóng bằng nút X; nút menu hiện đúng số mục', async ({ page }) => {
    await page.goto('/#/gioithieu');
    const nut = page.getByRole('button', { name: new RegExp(nhanMenu) });
    await expect(nut.locator('.sb-dem')).toHaveText(String(smt.muc.length));
    await nut.click();
    const ngan = page.getByRole('dialog');
    await expect(ngan).toBeVisible();
    await ngan.getByRole('button').first().click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('đường dẫn sâu #/so-mau-thuan vẫn mở được (trang riêng)', async ({ page }) => {
    await page.goto('/#/so-mau-thuan');
    await expect(page.getByRole('heading', { level: 1, name: smt.tieu_de, exact: true })).toBeVisible();
  });
});

test.describe('Cổng hạ du (#hadu)', () => {
  test('mở được khi ẩn khỏi menu, hiện đủ nội dung gốc và không có số bịa', async ({ page }) => {
    await page.goto('/#/dulieu');
    /* Ẩn khỏi menu theo content/site.json (an: true hoặc không có mục). */
    await expect(page.locator('nav[aria-label="Menu chính"]').getByRole('link', { name: hd.tieu_de })).toHaveCount(0);

    await page.goto('/#/hadu');
    await expect(page.getByRole('heading', { level: 1, name: hd.tieu_de, exact: true })).toBeVisible();
    await expect(page.getByText(hd.phu, { exact: true })).toBeVisible();
    await expect(page.getByText(hd.dong_thong_bao.nhan, { exact: true })).toBeVisible();
    await expect(page.getByText(hd.ghi_chu_bao_dong, { exact: false })).toBeVisible();
    await expect(page.getByText(hd.dong_xa_huong.nhan, { exact: true })).toBeVisible();
    await expect(page.getByText(hd.dong_muc_nuoc.nhan, { exact: true })).toBeVisible();
    await expect(page.getByText(hd.dong_du_bao.nhan, { exact: true })).toBeVisible();
    /* Hai dòng "gần nhất"/"72 giờ" không có số trong reference → phải giữ "—".
       Cả hai cùng hiện "—" nên phải kiểm trong phạm vi từng khối. */
    const khoiMn = page.locator('.hd-sec').filter({ hasText: hd.dong_muc_nuoc.nhan }).first();
    const khoiDb = page.locator('.hd-sec').filter({ hasText: hd.dong_du_bao.nhan }).first();
    await expect(khoiMn.locator('.hd-gia-tri')).toHaveText(hd.dong_muc_nuoc.gia_tri_khong_co);
    await expect(khoiDb.locator('.hd-gia-tri')).toHaveText(hd.dong_du_bao.gia_tri_khong_co);

    for (const s of hd.so_khan_cap.so) {
      const a = page.getByRole('link', { name: new RegExp(`${s.so}\\s*${s.nhan}`) });
      await expect(a).toHaveAttribute('href', `tel:${s.so}`);
    }
    await expect(page.getByText(/Miễn trừ:/)).toBeVisible();
  });
});
