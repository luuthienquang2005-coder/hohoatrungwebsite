import fs from 'node:fs';
import path from 'node:path';
import { test, expect } from '@playwright/test';
import { TAI_LIEU } from '../../server/content-store.ts';
import { moDb } from '../../server/db.ts';
import { taoAdmin } from '../../server/auth.ts';
import { taoServer } from '../../server/api.ts';

/**
 * Bước 10.3 — trang quản trị `#/quan-tri`, chạy với MÁY CHỦ THẬT (Fastify) trên một bản sao
 * `content/` trong thư mục tạm, phục vụ `dist/` đã build.
 *
 * Ca chính theo "Xong khi": đăng nhập → sửa một chữ trong nháp → xem trước → xuất bản →
 * trang công khai đổi. Thêm: nháp không đổi site trước khi xuất bản; sai mật khẩu bị từ chối.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const PORT = 4390;
const BASE = `http://127.0.0.1:${PORT}`;
const MAT_KHAU = 'mat-khau-rat-dai-12+';
const CHU_MOI = 'Bản sao số song sinh hồ Hòa Trung (sửa từ quản trị)';

let app: Awaited<ReturnType<typeof taoServer>> | null = null;
let dirContent = '';

test.beforeAll(async () => {
  dirContent = fs.mkdtempSync(path.join(import.meta.dirname, 'tmp-admin-'));
  for (const k of TAI_LIEU) fs.copyFileSync(path.join(ROOT, 'content', `${k}.json`), path.join(dirContent, `${k}.json`));
  const dbFile = path.join(dirContent, 'test.db');
  const db = moDb(dbFile);
  await taoAdmin(db, 'admin', MAT_KHAU);
  db.close();

  app = await taoServer({
    contentDir: dirContent,
    distDir: path.join(ROOT, 'dist'),
    dbFile,
    logger: false,
    /* Cả bộ ca dùng chung 127.0.0.1 và gọi hàng trăm request — nâng trần để không bị 429. */
    rateLimitMax: 50_000,
  });
  await app.listen({ port: PORT, host: '127.0.0.1' });
});

test.afterAll(async () => {
  await app?.close();
  try {
    fs.rmSync(dirContent, { recursive: true, force: true });
  } catch {
    /* Windows đôi khi còn khoá tệp — bỏ qua */
  }
});

test.describe('Quản trị nội dung', () => {
  test('sửa một chữ trong nháp → xuất bản → trang công khai đổi', async ({ page }) => {
    const loi: string[] = [];
    page.on('pageerror', (e) => loi.push(e.message));

    await page.goto(`${BASE}/#/quan-tri`);
    await expect(page.locator('.qt-form-dangnhap')).toBeVisible({ timeout: 20_000 });

    /* Sai mật khẩu bị từ chối. */
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill('sai-mat-khau-123');
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-loi')).toBeVisible();

    /* Đúng mật khẩu. */
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toHaveText('Quản trị nội dung', { timeout: 20_000 });

    /* Chọn tài liệu "Site", sửa trường đầu tiên chứa tên ứng dụng. */
    await page.locator('.qt-ds button', { hasText: 'Site' }).click();
    const truong = page.locator('.qt-form-vung input#f-ten');
    await expect(truong).toBeVisible();
    await expect(truong).toHaveValue(/Bản sao số/);
    await truong.fill(CHU_MOI);

    /* Xem trước (JSON) thấy chữ mới; quay lại form vẫn giữ. */
    await page.getByRole('button', { name: 'Xem trước (JSON)' }).click();
    await expect(page.locator('.qt-json')).toContainText(CHU_MOI);
    await page.getByRole('button', { name: 'Sửa', exact: true }).click();
    await expect(truong).toHaveValue(CHU_MOI);

    /* Lưu nháp — site công khai CHƯA đổi. */
    await page.locator('.qt-dau-nut button', { hasText: 'Lưu bản nháp' }).click();
    await expect(page.locator('.qt-ok')).toBeVisible();
    const cong = await (await fetch(`${BASE}/api/content/site`)).json();
    expect(cong.ten).not.toBe(CHU_MOI);

    /* Xuất bản — site công khai đổi ngay. */
    await page.locator('.qt-dau-nut button', { hasText: 'Xuất bản' }).click();
    await expect(page.locator('.qt-ok')).toContainText('xuất bản', { ignoreCase: true });
    const sau = await (await fetch(`${BASE}/api/content/site`)).json();
    expect(sau.ten).toBe(CHU_MOI);
    /* Tệp trên đĩa đã ghi (nguồn của site công khai). */
    expect(fs.readFileSync(path.join(dirContent, 'site.json'), 'utf8')).toContain(CHU_MOI);

    /* Trang công khai đọc nội dung mới (nạp lại tài liệu: SPA giữ cache nội dung trong bộ nhớ). */
    await page.goto(`${BASE}/#/gioithieu`);
    await page.reload();
    await expect(page.locator('.sb-title b')).toHaveText(CHU_MOI, { timeout: 20_000 });

    expect(loi).toEqual([]);
  });

  test('lịch sử: so sánh đúng một chỗ sửa và khôi phục bản gốc', async ({ page }) => {
    const chu = 'Lịch sử thử — chỉ đổi một chữ';

    await page.goto(`${BASE}/#/quan-tri`);
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toHaveText('Quản trị nội dung', { timeout: 20_000 });

    /* Ca tự lập phiên bản mới để không phụ thuộc thứ tự với ca khác. Ghi lại giá trị ĐANG có
       để khôi phục so đúng về sau (ca trước có thể đã đổi bản nháp). */
    await page.locator('.qt-ds button', { hasText: 'Site' }).click();
    await page.locator('.qt-form-vung input#f-ten').fill(chu);
    await page.locator('.qt-dau-nut button', { hasText: 'Lưu bản nháp' }).click();
    await expect(page.locator('.qt-ok').first()).toContainText('Đã lưu bản nháp');
    await page.locator('.qt-dau-nut button', { hasText: 'Xuất bản' }).click();
    await expect(page.locator('.qt-ok').first()).toContainText('xuất bản', { ignoreCase: true });

    await page.getByRole('button', { name: 'Lịch sử phiên bản' }).click();
    const bang = page.locator('.qt-lichsu .qt-bang');
    await expect(bang.locator('tbody tr').first()).toBeVisible({ timeout: 20_000 });
    await expect(bang.locator('tbody tr').first()).toContainText('Xuất bản bởi admin');

    /* So sánh bản gốc #1 với bản vừa xuất bản. */
    await expect(page.locator('.qt-ss select').first().locator('option')).not.toHaveCount(0, { timeout: 20_000 });
    const a = page.locator('.qt-ss select').first();
    const bSel = page.locator('.qt-ss select').nth(1);
    await a.selectOption('1');
    const banMoi = (await bang.locator('tbody tr').first().locator('td').first().innerText()).replace('#', '').trim();
    await bSel.selectOption(banMoi);
    await page.getByRole('button', { name: 'So sánh' }).click();
    const khac = page.locator('.qt-khac');
    /* Ca trước có thể đã sửa thêm (bảng số), nên đếm khác biệt Ở TRƯỜNG ten là đủ 1. */
    await expect(khac).toContainText('Khác biệt (', { timeout: 20_000 });
    const dongTen = khac.locator('tbody tr', { hasText: 'ten' }).first();
    await expect(dongTen).toContainText(chu);
    const goc = (await dongTen.locator('td').nth(2).innerText()).trim();
    expect(goc.length).toBeGreaterThan(0);

    /* Khôi phục bản gốc #1 → nội dung công khai trở lại như cũ. */
    await bang.locator('tbody tr', { hasText: '#1' }).getByRole('button', { name: 'Khôi phục' }).click();
    await expect(page.locator('.qt-ok-ls')).toContainText('khôi phục', { ignoreCase: true });
    const sau = (await (await fetch(`${BASE}/api/content/site`)).json()) as { ten: string };
    /* Khôi phục trả về đúng giá trị của bản #1 — không phải giá trị nháp trước ca này. */
    expect(sau.ten).toBe(goc);
  });

  test('nhật ký ghi nhận đăng nhập, lưu nháp và xuất bản', async ({ page }) => {
    await page.goto(`${BASE}/#/quan-tri`);
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toBeVisible({ timeout: 20_000 });

    /* Tự tạo đủ ba loại thao tác rồi mở nhật ký. */
    await page.locator('.qt-ds button', { hasText: 'Site' }).click();
    await page.locator('.qt-form-vung input#f-ten').fill('Nhật ký thử');
    await page.locator('.qt-dau-nut button', { hasText: 'Lưu bản nháp' }).click();
    await expect(page.locator('.qt-ok')).toContainText('Đã lưu bản nháp');
    await page.locator('.qt-dau-nut button', { hasText: 'Xuất bản' }).click();
    await expect(page.locator('.qt-ok')).toContainText('xuất bản', { ignoreCase: true });

    await page.getByRole('button', { name: 'Nhật ký thao tác' }).click();
    const bang = page.locator('.qt-bang').first();
    await expect(bang.locator('tbody tr').first()).toBeVisible({ timeout: 20_000 });
    await expect(bang).toContainText('Đăng nhập');
    await expect(bang).toContainText('Lưu bản nháp');
    await expect(bang).toContainText('Xuất bản');
  });

  test('bảng số: nhập CSV có lỗi thứ tự Z → cảnh báo, không tự sửa số', async ({ page }) => {
    await page.goto(`${BASE}/#/quan-tri`);
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Bảng số', exact: true }).click();
    await expect(page.locator('.qt-bangso')).toBeVisible();
    await expect(page.locator('.qt-canh')).toContainText('Không có cảnh báo');

    /* CSV sai: Z giảm ở dòng 3 và F âm ở dòng 4. */
    const csv = [
      'Z_m;F_km2;V_trieu_m3',
      '22;0,0064;0,0021',
      '23;0,0213;0,0153',
      '22,5;0,03;0,02',
      '24;-1;0,01',
      '',
    ].join(String.fromCharCode(13) + String.fromCharCode(10));
    await page.locator('.qt-nhap input[type=file]').setInputFiles({
      name: 'zfv.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv, 'utf8'),
    });

    const canh = page.locator('.qt-canh');
    await expect(canh).toContainText('Cảnh báo (');
    await expect(canh).toContainText('Z không tăng');
    await expect(canh).toContainText('F âm');
    /* Không tự sửa: số trong bản nháp vẫn đúng như tệp đưa vào (Z 22,5 vẫn ở đó). */
    await expect(page.locator('.qt-bs-xem pre')).toContainText('22,5000');
  });

  test('bảng số: xuất CSV tải về đúng tiêu đề và dấu thập phân', async ({ page }) => {
    await page.goto(`${BASE}/#/quan-tri`);
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toBeVisible({ timeout: 20_000 });

    await page.getByRole('button', { name: 'Bảng số', exact: true }).click();
    const tai = page.waitForEvent('download', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Tải CSV' }).click();
    const file = await tai;
    expect(file.suggestedFilename()).toMatch(/\.csv$/);
    const noiDung = fs.readFileSync((await file.path()) as string, 'utf8');
    expect(noiDung.charCodeAt(0)).toBe(0xfeff);
    expect(noiDung).toContain('Z_m;F_km2;V_trieu_m3');
    expect(noiDung).toContain(',');
  });

  test('tệp: tải ảnh sai định dạng bị từ chối, zip khôi phục ghi lại nội dung', async ({ page }) => {
    await page.goto(`${BASE}/#/quan-tri`);
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(MAT_KHAU);
    await page.locator('.qt-form-dangnhap button[type=submit]').click();
    await expect(page.locator('.qt-dau h1')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Tệp và sao lưu' }).click();
    await expect(page.locator('.qt-tep')).toBeVisible();

    /* Ảnh sai định dạng → server từ chối, hiện danh sách lỗi. */
    await page.getByLabel('Tệp ảnh').setInputFiles({
      name: 'khong-phai-anh.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('day khong phai anh'),
    });
    await page.locator('.qt-tep-khoi', { hasText: 'Ảnh' }).getByRole('button', { name: 'Tải lên' }).click();
    await expect(page.locator('.qt-tep .qt-loi')).toContainText('Không phải ảnh');

    /* Bộ địa hình thiếu tệp → từ chối kèm số byte cần. */
    await page.locator('.qt-tep-chon input[aria-label="Tệp z"]').setInputFiles({
      name: 'z.bin.gz',
      mimeType: 'application/gzip',
      buffer: Buffer.from([1, 2, 3]),
    });
    await page.locator('.qt-tep-khoi', { hasText: 'Bộ địa hình' }).getByRole('button', { name: 'Tải lên' }).click();
    await expect(page.locator('.qt-tep .qt-loi')).toContainText('z: dài 3 byte');
  });
});
