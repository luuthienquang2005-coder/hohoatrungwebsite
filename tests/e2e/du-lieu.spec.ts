import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';

/**
 * Giai đoạn 8 — màn "Dữ liệu & độ tin cậy" (`#/dulieu`).
 *
 * Điều kiện của bước 8.1: so **từng chữ** trên trang với `content/du-lieu.json`
 * và `content/dia-hinh.json` (không gõ lại câu chữ trong test).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface DuLieuT {
  tieu_de: string;
  bang_nguon: { tieu_de: string; cot: string[]; hien_thi: boolean };
  nguon_bim: { tieu_de: string; nguon: string; dinh_vi: string };
  muc_truong_thanh: {
    tieu_de: string;
    cot: string[];
    dong: Array<{ muc: string; noi_dung: string }>;
    ghi_chu_hien_tai: string;
    muc_de_xuat_can_cu: string[];
  };
  he_thong_khong_lam: { tieu_de: string; bat: boolean; dong: string[] };
  bang_trong: { kiem_ke: string; thong_so: string; kiem_tra_mo_hinh: string; danh_muc_du_lieu: string };
  nhan?: { nguon: string; dinh_vi: string; chua_co: string };
}

interface DiaHinhT {
  bo: Array<{ id: string; ten: string; nguon: Array<{ k: string; f: string; ghi: string }> }>;
}

const dl = read<DuLieuT>('content/du-lieu.json');
const dh = read<DiaHinhT>('content/dia-hinh.json');

test.describe('Dữ liệu & độ tin cậy', () => {
  test('tiêu đề trang và mọi đề mục hiện đúng chữ trong content', async ({ page }) => {
    await page.goto('/#/dulieu');
    await expect(page.getByRole('heading', { level: 1, name: dl.tieu_de })).toBeVisible();
    for (const t of [dl.bang_nguon.tieu_de, dl.nguon_bim.tieu_de, dl.muc_truong_thanh.tieu_de, dl.he_thong_khong_lam.tieu_de]) {
      await expect(page.getByRole('heading', { name: t, exact: true })).toBeVisible();
    }
  });

  test('bảng nguồn địa hình: đủ 4 bộ, đúng tên bộ, đúng cột và từng câu ghi chú', async ({ page }) => {
    await page.goto('/#/dulieu');
    const sec = page.locator('.dl-sec').filter({ hasText: dl.bang_nguon.tieu_de }).first();
    for (const c of dl.bang_nguon.cot) {
      await expect(sec.getByRole('columnheader', { name: c, exact: true }).first()).toBeVisible();
    }
    /* Các khối nằm đúng thứ tự trong `dh.bo`, nên duyệt theo chỉ số —
       lọc theo chuỗi có thể khớp nhầm ("Địa hình năm 2026" ⊂ "Đập đất năm 2026"). */
    const khoi = sec.locator('.dl-bo');
    await expect(khoi).toHaveCount(dh.bo.length);
    for (let i = 0; i < dh.bo.length; i += 1) {
      const bo = dh.bo[i] as (typeof dh.bo)[number];
      const bloc = khoi.nth(i);
      await expect(bloc.getByRole('heading', { level: 3, name: bo.ten, exact: true })).toBeVisible();
      for (const n of bo.nguon) {
        await expect(bloc).toContainText(n.ghi);
        if (n.f) await expect(bloc).toContainText(n.f);
        await expect(bloc.getByRole('rowheader', { name: n.k, exact: true })).toBeVisible();
      }
    }
  });

  test('nguồn mô hình BIM: nguyên văn nguồn và định vị', async ({ page }) => {
    await page.goto('/#/dulieu');
    const sec = page.locator('.dl-sec').filter({ hasText: dl.nguon_bim.tieu_de }).first();
    await expect(sec).toContainText(dl.nguon_bim.nguon);
    await expect(sec).toContainText(dl.nguon_bim.dinh_vi);
    if (dl.nhan) {
      await expect(sec.getByText(dl.nhan.nguon, { exact: true })).toBeVisible();
      await expect(sec.getByText(dl.nhan.dinh_vi, { exact: true })).toBeVisible();
    }
  });

  test('mức trưởng thành: 5 mức, đúng nội dung từng mức, có căn cứ đề xuất', async ({ page }) => {
    await page.goto('/#/dulieu');
    const sec = page.locator('.dl-sec').filter({ hasText: dl.muc_truong_thanh.tieu_de }).first();
    for (const d of dl.muc_truong_thanh.dong) {
      const hang = sec.locator('tbody tr').filter({ has: page.getByRole('rowheader', { name: d.muc, exact: true }) });
      await expect(hang).toContainText(d.noi_dung.replace(/<[^>]+>/g, ''));
    }
    await expect(sec).toContainText(dl.muc_truong_thanh.ghi_chu_hien_tai);
    for (const c of dl.muc_truong_thanh.muc_de_xuat_can_cu) {
      await expect(sec).toContainText(c);
    }
  });

  test('"Hệ thống không làm" hiện đầy đủ (bản gốc bị CSS ẩn) — từng dòng', async ({ page }) => {
    await page.goto('/#/dulieu');
    const sec = page.locator('.dl-sec').filter({ hasText: dl.he_thong_khong_lam.tieu_de }).first();
    await expect(sec.getByRole('listitem')).toHaveCount(dl.he_thong_khong_lam.dong.length);
    for (const d of dl.he_thong_khong_lam.dong) {
      await expect(sec.getByRole('listitem').filter({ hasText: d })).toHaveCount(1);
    }
  });

  test('bảng "chưa có" có trạng thái rỗng rõ ràng, không phải bảng trống', async ({ page }) => {
    await page.goto('/#/dulieu');
    const sec = page.locator('.dl-sec-rong');
    await expect(sec).toBeVisible();
    for (const s of [dl.bang_trong.kiem_ke, dl.bang_trong.thong_so, dl.bang_trong.kiem_tra_mo_hinh, dl.bang_trong.danh_muc_du_lieu]) {
      await expect(sec).toContainText(s);
    }
  });

  test('không lỗi console và không tràn ngang ở 390 px', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/#/dulieu');
    await expect(page.getByRole('heading', { level: 1, name: dl.tieu_de })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
    expect(loi).toEqual([]);
  });
});
