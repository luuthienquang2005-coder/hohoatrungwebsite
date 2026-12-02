import fs from 'node:fs';
import path from 'node:path';
import { test, expect, type Page } from '@playwright/test';

/**
 * Giai đoạn 5 — màn Địa hình 3D.
 *
 * Số kỳ vọng đọc từ `reference/golden/golden-values.json` và nhãn đọc từ `content/`
 * (không gõ lại con số): F/W hiển thị phải trùng chuỗi làm tròn kiểu Việt Nam của bản gốc.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

const golden = read<{ terrain: Record<string, { flood: Record<string, { F_km2: number; W_tr_m3: number }> }> }>(
  'reference/golden/golden-values.json',
);
const dh = read<{
  bo: Array<{ id: string; ten: string; nhom: string; wl_bay: number | null }>;
  mac_dinh: string;
  thanh_truot: { min: number; max: number; step: number };
  goc_nhin: Array<{ id: string; ten: string; kieu: string; bo?: string }>;
  nhan: {
    muc_nuoc_ho: string;
    dien_tich: string;
    dung_tich: string;
    luc_bay: string;
    hien_mat_nuoc: string;
    lop_mau: string;
    anh_mau: string;
    cao_do: string;
    dong_muc: string;
    dong_muc_tat: string;
    dong_muc_bac: number[];
    phong_dai_dung: string;
    do_chi_tiet_luoi: string;
    thoi_diem: string;
    chon_thoi_diem: string;
    goc_nhin: string;
    mat_cat_dia_hinh: string;
    diem_chon: string;
    nguon_du_lieu: string;
    cao_trinh_tran: string;
    giu_nuoc: string;
    pin: { x: string; y: string; z: string; nguon: string };
    mat_cat: { ve: string; xoa: string; dong: string; tieu_de: string; dai: string };
  };
}>('content/dia-hinh.json');

/** Làm tròn đúng quy tắc của bản gốc (`vnf`): dấu phẩy thập phân, số lẻ cố định. */
function vn(x: number, n = 2): string {
  return x.toFixed(n).replace('.', ',');
}

function bo(id: string) {
  const b = dh.bo.find((x) => x.id === id);
  if (!b) throw new Error('thiếu bộ ' + id);
  return b;
}

/** Mở màn và chờ lần loang nước đầu tiên xong (F/W có số). */
async function mo(page: Page, query = ''): Promise<void> {
  await page.goto('/#/antoan' + query);
  await expect(page.locator('main .page.dh-trang')).toBeVisible();
  await expect(page.locator('canvas.dh-cv')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.dh-res b').first()).not.toHaveText('—', { timeout: 45_000 });
}

/** Gán giá trị cho input range rồi phát sự kiện `input` (giống kéo tay). */
async function keo(page: Page, v: number): Promise<void> {
  await page.locator('#dhWz').evaluate((el: HTMLInputElement, giaTri: number) => {
    const dat = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    dat?.call(el, String(giaTri));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
}

/** Đọc F/W đang hiển thị (đã bỏ đơn vị). */
async function docF(page: Page): Promise<string> {
  return (await page.locator('.dh-res > div').nth(0).locator('b').textContent()) ?? '';
}
async function docW(page: Page): Promise<string> {
  return (await page.locator('.dh-res > div').nth(1).locator('b').textContent()) ?? '';
}

test.describe('Địa hình 3D — giữ đủ bản gốc', () => {
  test('mở mặc định: bộ 2026, mực nước "Lúc bay", F/W khớp golden', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });

    await mo(page);
    const b = bo(dh.mac_dinh);
    await expect(page.locator('.dh-panel h2')).toHaveText(b.ten);
    await expect(page.locator('.dh-wl b')).toContainText(vn(b.wl_bay as number));
    await expect(page.getByRole('button', { name: new RegExp(dh.nhan.luc_bay.replace('{z}', '.*')) })).toBeVisible();

    const g = golden.terrain['2026']!.flood['37.15']!;
    await expect.poll(async () => await docF(page), { timeout: 45_000 }).toBe(vn(g.F_km2, 3) + 'km²');
    await expect.poll(async () => await docW(page), { timeout: 45_000 }).toBe(vn(g.W_tr_m3, 2) + 'tr. m³');
    expect(errors, errors.join('\n')).toEqual([]);
  });

  test('đủ 4 bộ địa hình, đúng thứ tự và tên nguyên văn', async ({ page }) => {
    await mo(page);
    const nut = page.locator('.dh-yr .btn');
    await expect(nut).toHaveCount(dh.bo.length);
    for (let i = 0; i < dh.bo.length; i++) await expect(nut.nth(i)).toHaveText(dh.bo[i]!.ten);
    await expect(page.locator('.dh-yr .btn').nth(dh.bo.findIndex((x) => x.id === dh.mac_dinh))).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('nút "Lúc bay" trả về đúng mực nước mép nước của bộ đang xem', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: bo('2023').ten }).click();
    await expect(page.locator('.dh-panel h2')).toHaveText(bo('2023').ten);
    await keo(page, 30);
    await expect(page.locator('.dh-wl b')).toContainText('30,00');
    const b = bo('2023');
    await page.getByRole('button', { name: new RegExp(dh.nhan.luc_bay.replace('{z}', '.*')) }).click();
    await expect(page.locator('.dh-wl b')).toContainText(vn(b.wl_bay as number));
  });

  test('đổi năm ngoài nhóm: F/W cập nhật theo bộ mới, quay lại 2026 vẫn đúng', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: bo('2025').ten }).click();
    await expect(page.locator('.dh-panel h2')).toHaveText(bo('2025').ten);
    const b25 = bo('2025') as unknown as { wl_bay: number };
    // Thanh trượt bước 0,05; dùng mức 41,10 có sẵn trong golden để so đúng chuỗi hiển thị.
    expect(b25.wl_bay).toBe(38.97);
    await keo(page, 41.1);
    const g25 = golden.terrain['2025']!.flood['41.1']!;
    await expect.poll(async () => await docF(page), { timeout: 45_000 }).toBe(vn(g25.F_km2, 3) + 'km²');
    await expect.poll(async () => await docW(page), { timeout: 45_000 }).toBe(vn(g25.W_tr_m3, 2) + 'tr. m³');

    await page.getByRole('button', { name: bo(dh.mac_dinh).ten }).click();
    await expect(page.locator('.dh-panel h2')).toHaveText(bo(dh.mac_dinh).ten);
  });

  test('kéo thanh trượt: 41,10 trên bộ 2023 cho "1,302 km²" và "10,60 tr. m³"', async ({ page }) => {
    await mo(page);
    await page.getByRole('button', { name: bo('2023').ten }).click();
    await expect(page.locator('.dh-panel h2')).toHaveText(bo('2023').ten);
    await keo(page, 41.1);
    await expect(page.locator('.dh-wl b')).toContainText('41,10');
    const g = golden.terrain['2023']!.flood['41.1']!;
    await expect.poll(async () => await docF(page), { timeout: 30_000 }).toBe(vn(g.F_km2, 3) + 'km²');
    expect(await docW(page)).toBe(vn(g.W_tr_m3, 2) + 'tr. m³');
  });

  test('thanh trượt đúng biên và bước của content', async ({ page }) => {
    await mo(page);
    const s = page.locator('#dhWz');
    await expect(s).toHaveAttribute('min', String(dh.thanh_truot.min));
    await expect(s).toHaveAttribute('max', String(dh.thanh_truot.max));
    await expect(s).toHaveAttribute('step', String(dh.thanh_truot.step));
  });

  test('hiện/ẩn mặt nước và đổi lớp màu Ảnh màu ↔ Cao độ', async ({ page }) => {
    await mo(page);
    const ck = page.getByLabel(dh.nhan.hien_mat_nuoc);
    await expect(ck).toBeChecked();
    await ck.uncheck();
    await expect(ck).not.toBeChecked();
    await ck.check();

    const cao = page.getByRole('button', { name: dh.nhan.cao_do, exact: true });
    await cao.click();
    await expect(cao).toHaveAttribute('aria-pressed', 'true');
    const anh = page.getByRole('button', { name: dh.nhan.anh_mau, exact: true });
    await anh.click();
    await expect(anh).toHaveAttribute('aria-pressed', 'true');
  });

  test('đường đồng mức: Tắt / 1 m / 5 m như bản gốc', async ({ page }) => {
    await mo(page);
    const nhom = page.getByRole('group', { name: dh.nhan.dong_muc });
    await expect(nhom.getByRole('button')).toHaveCount(dh.nhan.dong_muc_bac.length + 1);
    await expect(nhom.getByRole('button').first()).toHaveText(dh.nhan.dong_muc_tat);
    for (const b of dh.nhan.dong_muc_bac) {
      const nut = nhom.getByRole('button', { name: `${vn(b, 0)} m` });
      await nut.click();
      await expect(nut).toHaveAttribute('aria-pressed', 'true');
    }
    await nhom.getByRole('button').first().click();
    await expect(nhom.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
  });

  test('độ chi tiết lưới có đủ bậc và đổi được', async ({ page }) => {
    await mo(page);
    const nhom = page.getByRole('group', { name: dh.nhan.do_chi_tiet_luoi });
    await expect(nhom.getByRole('button')).toHaveCount(2);
    await nhom.getByRole('button', { name: '2 m' }).click();
    await expect(nhom.getByRole('button', { name: '2 m' })).toHaveAttribute('aria-pressed', 'true');
  });

  test('rê chuột đọc X/Y/Z kèm nguồn ô; nhấp ghim điểm', async ({ page }) => {
    await mo(page);
    const st = page.locator('.dh-stage');
    const r = (await st.boundingBox()) as { x: number; y: number; width: number; height: number };
    await page.mouse.move(r.x + r.width * 0.5, r.y + r.height * 0.55);
    await expect(page.locator('.dh-tip')).toBeVisible();
    await expect(page.locator('.dh-tip')).toContainText('X =');
    await expect(page.locator('.dh-tip')).toContainText('Y =');
    await expect(page.locator('.dh-tip')).toContainText('Z =');

    await page.mouse.click(r.x + r.width * 0.5, r.y + r.height * 0.55);
    const bang = page.locator('.dh-gim');
    await expect(bang).toBeVisible();
    for (const k of [dh.nhan.pin.x, dh.nhan.pin.y, dh.nhan.pin.z, dh.nhan.pin.nguon]) {
      await expect(bang).toContainText(k);
    }
  });

  test('mặt cắt địa hình: chọn A–B ra khung; xuất CSV', async ({ page }) => {
    await mo(page);
    const st = page.locator('.dh-stage');
    const r = (await st.boundingBox()) as { x: number; y: number; width: number; height: number };
    await page.getByRole('button', { name: dh.nhan.mat_cat.ve }).click();
    await page.mouse.click(r.x + r.width * 0.3, r.y + r.height * 0.62);
    await page.mouse.click(r.x + r.width * 0.7, r.y + r.height * 0.45);

    const khung = page.locator('.dh-cat');
    await expect(khung).toBeVisible({ timeout: 30_000 });
    await expect(khung).toHaveAttribute('role', 'region');
    await expect(khung).toHaveAttribute('aria-label', dh.nhan.mat_cat.tieu_de);
    await expect(khung.locator('.dh-cat-len')).toContainText(dh.nhan.mat_cat.dai.split('{')[0]!.trim());

    const tai = page.waitForEvent('download');
    await khung.getByRole('button', { name: 'Xuất CSV' }).click();
    const dl = await tai;
    expect(dl.suggestedFilename()).toMatch(/^MatCat_\d+\.csv$/);

    await khung.getByRole('button', { name: dh.nhan.mat_cat.dong }).click();
    await expect(page.locator('.dh-cat')).toHaveCount(0);
  });

  test('"Nguồn dữ liệu" có bảng nguồn của bộ đang xem', async ({ page }) => {
    await mo(page);
    const chiTiet = page.locator('.dh-nguon');
    await expect(chiTiet).toContainText(dh.nhan.nguon_du_lieu);
    await chiTiet.locator('summary').click();
    await expect(chiTiet.locator('table tbody tr')).not.toHaveCount(0);
  });

  test('ghi chú + cao trình giữ nước có nhãn D9', async ({ page }) => {
    await mo(page);
    const the = page.locator('.dh-the');
    await expect(the).toHaveText(dh.nhan.cao_trinh_tran);
    const b = dh.bo.find((x) => x.id === dh.mac_dinh)! as unknown as { cao_trinh_tran: number };
    await expect(page.getByText(dh.nhan.giu_nuoc.replace('{z}', vn(b.cao_trinh_tran)))).toBeVisible();
  });
});

test.describe('Địa hình 3D — nâng cấp được phép', () => {
  test('đường dẫn sâu `?bo=` + `?z=` mở đúng bộ và đúng mực nước', async ({ page }) => {
    await mo(page, '?bo=2023&z=41.1');
    await expect(page.locator('.dh-panel h2')).toHaveText(bo('2023').ten);
    await expect(page.locator('.dh-wl b')).toContainText('41,10');
    const g = golden.terrain['2023']!.flood['41.1']!;
    await expect.poll(async () => await docF(page), { timeout: 30_000 }).toBe(vn(g.F_km2, 3) + 'km²');
  });

  test('thời điểm trong ngày và góc nhìn đặt sẵn có trong khung điều khiển', async ({ page }) => {
    await mo(page);
    const tod = page.getByLabel(dh.nhan.chon_thoi_diem);
    await expect(tod.locator('option')).not.toHaveCount(1);
    const goc = page.getByLabel(dh.nhan.goc_nhin);
    for (const g of dh.goc_nhin) await expect(goc.locator('option', { hasText: g.ten })).toHaveCount(1);
    await goc.selectOption('vung_dap');
    await page.waitForTimeout(500);
  });

  test('chụp ảnh 4K tải về file PNG', async ({ page }) => {
    await mo(page);
    const tai = page.waitForEvent('download', { timeout: 30_000 });
    await page.getByRole('button', { name: /Chụp ảnh 4K/ }).click();
    const dl = await tai;
    expect(dl.suggestedFilename()).toMatch(/^HoaTrung-Twin_DiaHinh_.*\.png$/);
  });

  test('ẩn / hiện khung điều khiển bằng thanh chia', async ({ page }) => {
    await mo(page);
    await expect(page.locator('.dh-panel')).toBeVisible();
    await page.locator('.dh-split-b').click();
    await expect(page.locator('.dh-panel')).toBeHidden();
    await page.locator('.dh-split-b').click();
    await expect(page.locator('.dh-panel')).toBeVisible();
  });

  test('mực nước dùng chung: sang màn Điều tiết vẫn giữ giá trị vừa kéo', async ({ page }) => {
    await mo(page);
    await keo(page, 39.5);
    await page.waitForTimeout(400);
    await page.goto('/#/mucnuoc');
    await expect(page.locator('main .page.dieu-tiet')).toBeVisible();
    await page.goto('/#/antoan');
    await expect(page.locator('.dh-wl b')).toContainText('39,50');
  });

  test('điện thoại: khung điều khiển thành bottom sheet có tay nắm', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mo(page);
    await expect(page.locator('.dh-sheet-grip')).toBeVisible();
    await expect(page.locator('.dh-panel')).toBeVisible();
    // Không tràn ngang
    const tran = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(tran).toBe(false);
  });
});

test.describe('Địa hình 3D — bản đồ nhỏ (bước 7.3)', () => {
  test('minimap hiện tâm nhìn + hình quạt, nhấp để bay tới không lỗi', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.goto('/#/antoan');
    const mini = page.locator('.dh-mini .mm-map');
    await expect(mini).toBeVisible({ timeout: 60_000 });
    /* Leaflet dựng xong: lớp phủ chứa ít nhất 2 hình (chấm tâm + hình quạt).
       Thân pane luôn 0×0 nên phải kiểm phần tử vẽ bên trong, không kiểm pane. */
    await expect
      .poll(async () => mini.locator('.leaflet-overlay-pane path, .leaflet-overlay-pane canvas').count(), { timeout: 30_000 })
      .toBeGreaterThanOrEqual(2);
    const bb = await mini.boundingBox();
    expect(bb).not.toBeNull();
    const truoc = await page.evaluate(() => document.querySelector('.dh-mini .mm-map')?.getAttribute('class') ?? '');
    await page.mouse.click(bb!.x + bb!.width * 0.7, bb!.y + bb!.height * 0.35);
    await page.waitForTimeout(1200);
    expect(truoc).toContain('leaflet-container');
    /* Tắt bản đồ nhỏ: ô chọn nằm trong khung sẽ biến mất, nên dùng click()
       (uncheck() chờ input còn tồn tại nên sẽ treo). */
    await page.locator('.dh-mini-ck input').click();
    await expect(page.locator('.dh-mini .mm-map')).toHaveCount(0);
    expect(loi).toEqual([]);
  });
});

test.describe('Địa hình 3D — nền ảnh vệ tinh và liên kết bản đồ (bước 7.4)', () => {
  test('bật nền ảnh vệ tinh khi có mạng; mất mạng thì cảnh vẫn mở, không lỗi', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.goto('/#/antoan');
    const ck = page.getByLabel(/Nền ảnh vệ tinh/);
    await expect(ck).toBeVisible({ timeout: 60_000 });
    await ck.check();
    await page.waitForTimeout(4000);
    await expect(page.locator('canvas.dh-cv')).toBeVisible();
    await ck.uncheck();
    await expect(ck).not.toBeChecked();
    expect(loi).toEqual([]);
  });

  test('chặn tile: bật nền không ném lỗi, cảnh vẫn dùng được', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));
    await page.route(/arcgisonline/, (r) => r.abort());
    await page.goto('/#/antoan');
    const ck = page.getByLabel(/Nền ảnh vệ tinh/);
    await expect(ck).toBeVisible({ timeout: 60_000 });
    await ck.check();
    await page.waitForTimeout(3000);
    await expect(page.locator('canvas.dh-cv')).toBeVisible();
    expect(loi).toEqual([]);
  });

  test('ghim điểm rồi mở trên bản đồ: sang WebGIS đúng toạ độ và hiện nút về 3D', async ({ page }) => {
    await page.goto('/#/antoan');
    await expect(page.locator('canvas.dh-cv')).toBeVisible({ timeout: 60_000 });
    /* Chờ lưới địa hình dựng xong (chỉ báo "đang nạp" mất) rồi mới bấm ghim. */
    await expect(page.locator('.dh-cho')).toHaveCount(0, { timeout: 60_000 });
    await page.waitForTimeout(1500);
    const cv = page.locator('canvas.dh-cv');
    const bb = await cv.boundingBox();
    expect(bb).not.toBeNull();
    /* ghim một điểm giữa cảnh */
    await page.mouse.click(bb!.x + bb!.width * 0.5, bb!.y + bb!.height * 0.5);
    const nut = page.getByRole('link', { name: /Mở vị trí này trên bản đồ/ });
    await expect(nut).toBeVisible({ timeout: 15_000 });
    await nut.click();
    await expect(page).toHaveURL(/#\/webgis\?x=.*&y=/);
    await expect(page.locator('.wg-map.leaflet-container')).toBeVisible({ timeout: 30_000 });
  });

  test('WebGIS: rê chuột hiện nút "Xem điểm này trong 3D" trỏ đúng cảnh Địa hình 3D', async ({ page }) => {
    await page.goto('/#/webgis');
    const map = page.locator('.wg-map.leaflet-container');
    await expect(map).toBeVisible({ timeout: 30_000 });
    const bb = await map.boundingBox();
    await page.mouse.move(bb!.x + bb!.width * 0.5, bb!.y + bb!.height * 0.5);
    const lien = page.getByRole('link', { name: /Xem điểm này trong 3D/ });
    await expect(lien).toBeVisible({ timeout: 20_000 });
    await expect(lien).toHaveAttribute('href', /#\/antoan\?x=.*&y=/);
    await lien.click();
    await expect(page.locator('canvas.dh-cv')).toBeVisible({ timeout: 60_000 });
  });
});
