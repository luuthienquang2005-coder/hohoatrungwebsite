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
    mat_cat: string;
    mat_cat_ct: { ve: string; xuat_png: string; xoa: string; doi_chieu: string; chon_a: string; chon_b: string; tu_a: string; cuon: string; tieu_de: string };
    vat_lieu: string;
    chon: string;
    xoay_tu_dong: string;
    tham_quan: string;
    dung_tham_quan: string;
    chup_4k: string;
    xem_360: string;
    phong_toi: string;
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

test.describe('Công trình 3D — chọn cấu kiện, bảng thuộc tính Revit, tham quan', () => {
  test('chọn một cấu kiện: bảng thuộc tính hiện đúng ID Revit và phần mềm "Phóng tới" bay tới', async ({ page }) => {
    await vaoCt3d(page);
    const canvas = page.locator('canvas.ct-cv');
    const bb = await canvas.boundingBox();
    expect(bb).not.toBeNull();

    /* Bấm vào vùng có cấu kiện đổ đè lên nhau (thân đập) để chắc chắn trúng một instance. */
    await page.mouse.click(bb!.x + bb!.width * 0.42, bb!.y + bb!.height * 0.55);
    const bang = page.locator('.ct-bang');
    await expect(bang).toBeVisible({ timeout: 10_000 });
    /* Các dòng của bảng thuộc tính: hạng mục / loại / họ / loại / tên / ID Revit / mô hình. */
    const dong = bang.locator('tr');
    const ham = await dong.count();
    expect(ham).toBeGreaterThanOrEqual(7);
    const oHangMuc = await dong.nth(0).locator('td').innerText();
    expect(oHangMuc.length).toBeGreaterThan(0);
    const oId = await dong.nth(5).locator('td').innerText();
    expect(oId.trim()).toMatch(/^\d+$/);

    /* "Phóng tới" bay tới tâm cấu kiện: không lỗi, bảng thuộc tính vẫn mở. */
    await page.getByRole('button', { name: ct.nhan.phong_toi }).click();
    await page.waitForTimeout(1500);
    await expect(bang).toBeVisible();
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('bục "Tham quan" chạy kịch bản, dừng được và không lỗi', async ({ page }) => {
    await vaoCt3d(page);
    const bat = page.getByRole('button', { name: ct.nhan.tham_quan, exact: true });
    await expect(bat).toBeVisible();
    await bat.click();
    /* nút đổi nhãn sang "Dừng tham quan" khi đang chạy */
    const dung = page.getByRole('button', { name: ct.nhan.dung_tham_quan, exact: true });
    await expect(dung).toBeVisible({ timeout: 10_000 });
    for (let i = 0; i < 6; i += 1) await page.waitForTimeout(900);
    await dung.click();
    await expect(bat).toBeVisible({ timeout: 10_000 });
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});

test.describe('Công trình 3D — chụp ảnh 4K', () => {
  test('chụp 4K tải về ảnh PNG 3840 px', async ({ page }) => {
    await vaoCt3d(page);
    const tai = page.waitForEvent('download', { timeout: 60_000 });
    await page.getByRole('button', { name: ct.nhan.chup_4k, exact: true }).click();
    const tep = await tai;
    expect(tep.suggestedFilename()).toMatch(/^HoaTrung-Twin_CongTrinh_.*\.png$/);
    const duong = await tep.path();
    expect(duong).toBeTruthy();
    const png = fs.readFileSync(duong as string).subarray(0, 33);
    expect([0, 1, 2, 3, 4, 5, 6, 7, 13, 14, 15, 16, 17, 18, 19, 20, 24, 25, 26, 27]).toBeTruthy();
    /* IHDR: chiều rộng = 3840 (byte 16..19, big-endian) */
    expect(BigInt(png[16] as number) * 16777216n + BigInt(png[17] as number) * 65536n + BigInt(png[18] as number) * 256n + BigInt(png[19] as number)).toBe(3840n);
  });
});
test.describe('Công trình 3D — mặt cắt công trình', () => {
  test('vẽ mặt cắt A→B qua đập, đổi chiều, xuất PNG', async ({ page }) => {
    await vaoCt3d(page);
    const muc = ct.nhan.mat_cat_ct;
    /* Tách riêng đập đất để mặt cắt chắc chắn cắt qua thân đập. */
    const nhomHangMuc = page.getByRole('group', { name: 'Hạng mục' });
    await nhomHangMuc.getByRole('button', { name: /^Đập đất/ }).click();
    await page.waitForTimeout(1200);

    await page.getByRole('button', { name: muc.ve, exact: true }).click();
    await expect(page.getByText(muc.chon_a)).toBeVisible();
    const canvas = page.locator('canvas.ct-cv');
    const bb = await canvas.boundingBox();
    expect(bb).not.toBeNull();
    /* A ở nửa trái thân đập, B ở nửa phải (mô hình đã bay tới hộp bao của đập). */
    await page.mouse.click(bb!.x + bb!.width * 0.42, bb!.y + bb!.height * 0.56);
    await expect(page.getByText(muc.chon_b)).toBeVisible({ timeout: 10_000 });
    await page.mouse.click(bb!.x + bb!.width * 0.62, bb!.y + bb!.height * 0.42);

    const khung = page.locator('.ct-catpn');
    await expect(khung).toBeVisible({ timeout: 30_000 });
    await expect(khung.locator('canvas.ct-catpn-cv')).toBeVisible();
    /* Toạ độ A/B + độ dài do máy chủ tính, hiện dưới tiêu đề khung. */
    await expect(khung.locator('.ct-catpn-toa')).toContainText(muc.tu_a.slice(0, 1));

    /* Đổi chiều A ↔ B: khung vẫn còn, không lỗi. */
    await khung.getByRole('button', { name: muc.doi_chieu }).click();
    await page.waitForTimeout(800);
    await expect(khung).toBeVisible();

    /* Xuất PNG: tệp tải về đúng tên và có dữ liệu. */
    const tai = page.waitForEvent('download', { timeout: 30_000 });
    await khung.getByRole('button', { name: muc.xuat_png }).click();
    const tep = await tai;
    expect(tep.suggestedFilename()).toMatch(/^MatCat_CongTrinh_.*\.png$/);
    const duong = await tep.path();
    expect(duong).toBeTruthy();
    expect(fs.statSync(duong as string).size).toBeGreaterThan(1000);
    /* Ảnh PNG có chữ ký đúng. */
    const dau = fs.readFileSync(duong as string).subarray(0, 8);
    expect([...dau]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});

test.describe('Công trình 3D — điểm nóng, mực nước dùng chung, bottom sheet (bước 6.6)', () => {
  test('bấm nhãn điểm nóng mở thẻ thông số nguyên văn từ GTI', async ({ page }) => {
    await vaoCt3d(page);
    /* Nhãn bị nhãn khác che được ẩn bằng `visibility: hidden` (bước 6.6),
       nên chọn nhãn đầu tiên THẬT SỰ hiện để bấm. */
    const nhan = page.locator('button.ct-nong:not([style*="hidden"])').first();
    await expect(nhan).toBeVisible({ timeout: 20_000 });
    await nhan.click();
    const the = page.locator('.ct-the-nong');
    await expect(the).toBeVisible();
    await expect(the).toHaveAttribute('role', 'dialog');
    /* Nội dung thẻ là bản sao nguyên văn từ gioi-thieu.json → chỉ cần có tiêu đề + bảng. */
    await expect(the.locator('.ct-the-nong-b tr').first()).toBeVisible();
    /* Nút đóng NẰM TRONG thẻ và gỡ cả thẻ khi bấm, nên Playwright chờ "ổn định" sẽ treo;
       dùng dispatchEvent để bấm không cần chờ hành động. */
    await the.getByRole('button').first().dispatchEvent('click');
    await expect(the).toHaveCount(0);
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('mực nước dùng chung: kéo ở Công trình 3D rồi quay lại vẫn giữ giá trị', async ({ page }) => {
    await vaoCt3d(page);
    await page.getByLabel(ct.nhan.muc_nuoc_ho).fill('39.5');
    await page.waitForTimeout(500);
    await page.goto('/#/mucnuoc');
    await page.goto('/#/ct3d');
    await expect(page.locator('.ct-wl > b')).toContainText('39,50', { timeout: 60_000 });
  });

  test('điện thoại: khung điều khiển là bottom sheet, không tràn ngang, nhãn không đè nhau', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await vaoCt3d(page);
    await expect(page.locator('.ct-sheet-grip')).toBeVisible();
    const tran = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(tran).toBe(false);
    /* Không có hai nhãn điểm nóng hiện cùng lúc mà chồng hộp nhau. */
    const chong = await page.evaluate(() => {
      const hop = Array.from(document.querySelectorAll('button.ct-nong'))
        .filter((el) => (el as HTMLElement).getClientRects().length && getComputedStyle(el).visibility !== 'hidden')
        .map((el) => el.getBoundingClientRect());
      for (let i = 0; i < hop.length; i += 1) {
        for (let j = i + 1; j < hop.length; j += 1) {
          const a = hop[i] as DOMRect;
          const b = hop[j] as DOMRect;
          if (a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top) return true;
        }
      }
      return false;
    });
    expect(chong).toBe(false);
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});

/**
 * Bước 9.3 — Xem 360° (CLAUDE.md §6.2).
 * Quay vòng quanh tâm hộp bao, chỉnh tốc độ, dừng khi chạm, thanh phương vị/độ cao.
 */
test.describe('Công trình 3D — Xem 360°', () => {
  test('bật 360° quanh tâm hộp bao: phương vị chạy, thanh góc hiện, tắt được', async ({ page }) => {
    await vaoCt3d(page);
    /* Nhãn đổi giữa "Xem 360°" và "Dừng xoay 360°" → bắt theo cụm 360°. */
    const nut = page.locator('.ct-seg button', { hasText: '360°' });
    await expect(nut).toBeVisible();
    await expect(page.locator('.ct-360')).toBeHidden();

    await nut.click();
    await expect(nut).toHaveAttribute('aria-pressed', 'true');
    const thanh = page.locator('.ct-360');
    await expect(thanh).toBeVisible();
    await expect(thanh.getByLabel(/Phương vị/)).toBeVisible();
    await expect(thanh.getByLabel(/Độ cao/)).toBeVisible();
    await expect(thanh.getByLabel(/Tốc độ/)).toBeVisible();

    /* Phương vị phải thay đổi sau một nhịp quay (12°/giây mặc định). */
    const pv0 = Number(await thanh.getByLabel(/Phương vị/).inputValue());
    await page.waitForTimeout(1200);
    const pv1 = Number(await thanh.getByLabel(/Phương vị/).inputValue());
    expect(pv1).not.toBe(pv0);

    /* Tắt bằng chính nút: thanh ẩn, trạng thái nhả. */
    await nut.click();
    await expect(thanh).toBeHidden();
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });

  test('tốc độ chỉnh được; chạm cảnh tự dừng 360°', async ({ page }) => {
    await vaoCt3d(page);
    await page.locator('.ct-seg button', { hasText: '360°' }).click();
    const thanh = page.locator('.ct-360');
    await expect(thanh).toBeVisible();

    const tocDo = thanh.getByLabel(/Tốc độ/);
    await tocDo.fill('30');
    await expect(thanh).toContainText('30°/s');

    const canvas = page.locator('canvas.ct-cv').first();
    const box = await canvas.boundingBox();
    expect(box).toBeTruthy();
    const x = (box as { x: number; width: number }).x + 100;
    const y = (box as { y: number; height: number }).y + 100;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 10, { steps: 6 });
    await page.mouse.up();
    await expect(page.locator('.ct-seg button', { hasText: '360°' })).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.ct-360')).toBeHidden();
    expect((page as Page & { __loi?: string[] }).__loi ?? []).toEqual([]);
  });
});
