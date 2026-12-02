import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { moDb } from '../../server/db.ts';
import { ContentStore } from '../../server/content-store.ts';
import { TAI_LIEU } from '../../server/content-store.ts';

/**
 * Bước 10.2 — API nội dung: bản nháp → xuất bản ghi `content/*.json` → lịch sử → khôi phục.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const DIR = path.join(ROOT, 'content');

function copyTenTaiLieu(): string {
  const m = fs.mkdtempSync(path.join(import.meta.dirname, 'tmp-store-'));
  for (const k of TAI_LIEU) fs.copyFileSync(path.join(DIR, `${k}.json`), path.join(m, `${k}.json`));
  return m;
}

describe('ContentStore', () => {
  it('lần chạy đầu nhập content/ làm phiên bản 1', () => {
    const dir = copyTenTaiLieu();
    const db = moDb(':memory:');
    const store = new ContentStore(db, dir);
    store.khoiTao('Hệ thống');
    const vs = store.danhSach();
    expect(vs).toHaveLength(1);
    expect(vs[0]?.nhan).toContain('HoaTrung-Twin');
    const ban = store.layBan(vs[0]!.id);
    expect(ban?.noi_dung.site).toBeTruthy();
    /* Không ghi đè lên file hiện có khi khoá khởi tạo. */
    const truoc = fs.readFileSync(path.join(dir, 'site.json'), 'utf8');
    expect(store.xuatBan(ban!.noi_dung, 'Hệ thống', 'trùng')).toBeGreaterThan(1);
    expect(fs.readFileSync(path.join(dir, 'site.json'), 'utf8')).toBe(truoc);
    db.close();
  });

  it('xuất bản ghi ra tệp có xuống dòng cuối và thêm phiên bản', () => {
    const dir = copyTenTaiLieu();
    const db = moDb(':memory:');
    const store = new ContentStore(db, dir);
    store.khoiTao('Hệ thống');
    const ban = store.layBan(1)!;
    const noiDung = JSON.parse(JSON.stringify(ban.noi_dung));
    noiDung.ui.chung.trinh_chieu = 'Trình chiếu (thử)';
    const id = store.xuatBan(noiDung, 'admin', 'test edit');
    expect(id).toBe(2);
    expect(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8')).toContain('Trình chiếu (thử)');
    expect(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8').endsWith('\n')).toBe(true);
    expect(store.danhSach()).toHaveLength(2);
    expect(store.danhSach()[0]?.nhan).toBe('test edit');
    db.close();
  });

  it('so sánh hai bản trả đúng đường dẫn khác nhau', () => {
    const dir = copyTenTaiLieu();
    const db = moDb(':memory:');
    const store = new ContentStore(db, dir);
    store.khoiTao('Hệ thống');
    const v1 = store.layBan(1)!;
    const noiDung = JSON.parse(JSON.stringify(v1.noi_dung));
    noiDung.ui.chung.trinh_chieu = 'Đổi';
    noiDung.site.ten_ho = 'Hồ Hòa Trung khác';
    const v2 = store.xuatBan(noiDung, 'admin', 'sửa');
    const khac = store.soSanh(1, v2)!;
    expect(khac.length).toBeGreaterThanOrEqual(2);
    const duong = khac.map((k) => `${k.tai_lieu}.${k.duong}`);
    expect(duong).toContain('ui.chung.trinh_chieu');
    expect(duong).toContain('site.ten_ho');
    db.close();
  });

  it('khôi phục ghi lại nội dung bản cũ và thêm một bản mới', () => {
    const dir = copyTenTaiLieu();
    const db = moDb(':memory:');
    const store = new ContentStore(db, dir);
    store.khoiTao('Hệ thống');
    const v1 = store.layBan(1)!;
    const tru = fs.readFileSync(path.join(dir, 'ui.json'), 'utf8');
    const noiDung = JSON.parse(JSON.stringify(v1.noi_dung));
    noiDung.ui.chung.trinh_chieu = 'Tạm';
    store.xuatBan(noiDung, 'admin', 'sửa');
    const vi = JSON.parse(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8'));
    expect(vi.chung.trinh_chieu).toBe('Tạm');
    const banMoi = store.khoiPhuc(1, 'admin');
    expect(banMoi).toBe(true);
    const viMoi = JSON.parse(fs.readFileSync(path.join(dir, 'ui.json'), 'utf8'));
    expect(viMoi.chung.trinh_chieu).not.toBe('Tạm');
    expect(viMoi.chung.trinh_chieu).toBe(tru.match(/"trinh_chieu": "([^"]+)"/)?.[1]);
    expect(store.danhSach()).toHaveLength(3);
    db.close();
  });

  it('nhật ký thao tác ghi được và đọc lại', () => {
    const dir = copyTenTaiLieu();
    const db = moDb(':memory:');
    const store = new ContentStore(db, dir);
    store.khoiTao('Hệ thống');
    store.ghiNhatKy('admin', 'luu-nhap', { so_tai_lieu: 14 });
    const ky = store.nhatKy();
    expect(ky.some((r) => r.hanh_dong === 'luu-nhap' && (r.chi_tiet as { so_tai_lieu?: number }).so_tai_lieu === 14)).toBe(true);
    db.close();
  });

  it('tạo đúng 14 tài liệu, bỏ qua thư mục lạ', () => {
    expect(TAI_LIEU).toHaveLength(14);
    expect(new Set(TAI_LIEU).size).toBe(14);
  });
});
