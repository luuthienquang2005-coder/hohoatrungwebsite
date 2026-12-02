/**
 * content-store.ts — quản lý nội dung đã xuất bản, bản nháp, lịch sử phiên bản.
 *
 * Nguyên tắc (CLAUDE.md §4.1, §9):
 *  - `content/*.json` là nguồn của site. **Chỉ hàm `xuatBan()` ở đây được ghi lên đĩa**, và chỉ
 *    ghi sau khi toàn bộ nội dung đã qua zod.
 *  - Lần chạy đầu: đọc `content/` làm **phiên bản 1 "Dữ liệu gốc…"** và bản nháp ban đầu.
 *  - Mỗi lần xuất bản ghi một bản đầy đủ trong bảng `version` (để xem/so sánh/khôi phục).
 *  - Ghi tệp theo cách an toàn: ghi `.tmp` rồi `rename` — không lúc nào tệp nửa vời trên đĩa.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from './db.ts';

/** Đúng 14 tài liệu trong `content/` (CLAUDE.md §4.2). */
export const TAI_LIEU = [
  'site',
  'ui',
  'cao-trinh',
  'gioi-thieu',
  'dieu-tiet',
  'muc-nuoc',
  'mo-phong-lu',
  'dia-hinh',
  'cong-trinh-3d',
  'webgis',
  'du-lieu',
  'so-mau-thuan',
  'ha-du',
  'trinh-chieu',
] as const;

export type TenTaiLieu = (typeof TAI_LIEU)[number];
/** Nội dung = map tài liệu → JSON đã parse. */
export type NoiDung = Record<TenTaiLieu, unknown>;

const laTaiLieu = (k: string): k is TenTaiLieu => (TAI_LIEU as readonly string[]).includes(k);

export function docThuMucContent(dir: string): NoiDung {
  const ra = {} as NoiDung;
  for (const k of TAI_LIEU) {
    const f = path.join(dir, `${k}.json`);
    ra[k] = JSON.parse(fs.readFileSync(f, 'utf8'));
  }
  return ra;
}

/** Ghi một tài liệu an toàn (tmp + rename, kèm xuống dòng cuối tệp). */
function ghiAnToan(tep: string, noiDung: unknown): void {
  const tmp = `${tep}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(noiDung, null, 2)}\n`, 'utf8');
  fs.renameSync(tmp, tep);
}

export interface PhienBan {
  id: number;
  nhan: string;
  thoi_diem: string;
  nguoi: string;
  noi_dung: string;
}

export class ContentStore {
  private readonly db: Db;
  readonly dir: string;

  constructor(db: Db, dir: string) {
    this.db = db;
    this.dir = dir;
  }

  /** Lần chạy đầu: nhập `content/` làm phiên bản 1 + bản nháp ban đầu. */
  /**
   * Lần chạy đầu: nhập `content/` làm phiên bản 1 + bản nháp ban đầu.
   *
   * `chuanHoa` (tuỳ chọn) phải cho nội dung đi qua zod trước khi lưu — nếu không, phiên bản 1
   * giữ giá trị THÔ của tệp còn bản nháp sau đó đã được zod điền mặc định, và mọi lần so sánh
   * sẽ báo hàng chục "khác biệt" giả (lỗi gặp thật ở bước 10.3).
   */
  khoiTao(nguoi = 'Hệ thống', chuanHoa?: (nd: NoiDung) => NoiDung | null): void {
    const soBan = (this.db.prepare('SELECT COUNT(*) AS n FROM version').get() as { n: number }).n;
    if (soBan > 0) return;
    const tho = docThuMucContent(this.dir);
    const nd = (chuanHoa && chuanHoa(tho)) || tho;
    const json = JSON.stringify(nd);
    const now = new Date().toISOString();
    this.db
      .prepare('INSERT INTO version (nhan, thoi_diem, nguoi, noi_dung) VALUES (?, ?, ?, ?)')
      .run('Dữ liệu gốc từ HoaTrung-Twin_DiaHinh_mucnuoc.html', now, nguoi, json);
    this.db
      .prepare('INSERT OR REPLACE INTO draft (id, thoi_diem, nguoi, noi_dung) VALUES (1, ?, ?, ?)')
      .run(now, nguoi, json);
  }

  /** Nội dung đã xuất bản (đọc từ đĩa — luôn là bản mới nhất đã ghi). */
  daXuatBan(): NoiDung {
    return docThuMucContent(this.dir);
  }

  /** Bản nháp hiện tại (hoặc bản đã xuất bản nếu chưa từng lưu nháp). */
  banNhap(): { noi_dung: NoiDung; thoi_diem: string; nguoi: string } {
    const row = this.db.prepare('SELECT thoi_diem, nguoi, noi_dung FROM draft WHERE id = 1').get() as
      | { thoi_diem: string; nguoi: string; noi_dung: string }
      | undefined;
    if (!row) {
      const nd = this.daXuatBan();
      return { noi_dung: nd, thoi_diem: new Date().toISOString(), nguoi: 'Hệ thống' };
    }
    return { noi_dung: JSON.parse(row.noi_dung) as NoiDung, thoi_diem: row.thoi_diem, nguoi: row.nguoi };
  }

  /** Lưu bản nháp (đã qua zod ở lớp API). */
  luuNhap(nd: NoiDung, nguoi: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO draft (id, thoi_diem, nguoi, noi_dung) VALUES (1, ?, ?, ?)')
      .run(new Date().toISOString(), nguoi, JSON.stringify(nd));
  }

  /** Xuất bản: ghi tệp + lưu một phiên bản. Nhận `nd` đã qua zod. */
  xuatBan(nd: NoiDung, nguoi: string, nhan: string): number {
    for (const k of TAI_LIEU) {
      ghiAnToan(path.join(this.dir, `${k}.json`), nd[k]);
    }
    const r = this.db
      .prepare('INSERT INTO version (nhan, thoi_diem, nguoi, noi_dung) VALUES (?, ?, ?, ?)')
      .run(nhan, new Date().toISOString(), nguoi, JSON.stringify(nd));
    return Number(r.lastInsertRowid);
  }

  danhSach(): Array<Omit<PhienBan, 'noi_dung'>> {
    return this.db
      .prepare('SELECT id, nhan, thoi_diem, nguoi FROM version ORDER BY id DESC')
      .all() as Array<Omit<PhienBan, 'noi_dung'>>;
  }

  layBan(id: number): { id: number; nhan: string; thoi_diem: string; nguoi: string; noi_dung: NoiDung } | null {
    const row = this.db.prepare('SELECT id, nhan, thoi_diem, nguoi, noi_dung FROM version WHERE id = ?').get(id) as
      | PhienBan
      | undefined;
    if (!row) return null;
    return { ...row, noi_dung: JSON.parse(row.noi_dung) as NoiDung };
  }

  /** So sánh khác biệt giữa hai bản, theo từng tài liệu (trả đường dẫn khác nhau). */
  soSanh(aId: number, bId: number): Array<{ tai_lieu: string; duong: string; a: unknown; b: unknown }> | null {
    const a = this.layBan(aId);
    const b = this.layBan(bId);
    if (!a || !b) return null;
    const ra: Array<{ tai_lieu: string; duong: string; a: unknown; b: unknown }> = [];
    for (const k of TAI_LIEU) {
      khacBiet(a.noi_dung[k], b.noi_dung[k], k, '', ra, 0);
      if (ra.length > 2000) break;
    }
    return ra;
  }

  /** Khôi phục: ghi lại đúng nội dung một bản cũ thành bản đang dùng + một bản mới. */
  khoiPhuc(id: number, nguoi: string): boolean {
    const ban = this.layBan(id);
    if (!ban) return false;
    this.xuatBan(ban.noi_dung, nguoi, `Khôi phục từ bản #${id}: ${ban.nhan}`);
    this.luuNhap(ban.noi_dung, nguoi);
    return true;
  }

  /* ---------------- dữ liệu nặng (mực nước theo năm) ---------------- */

  /** Đường dẫn tệp dữ liệu mực nước trong `public/data/`. */
  private tepMucNuoc(): string {
    return path.join(this.dir, '..', 'public', 'data', 'mucnuoc.json');
  }

  banNhapDuLieu(): { noi_dung: unknown; thoi_diem: string; nguoi: string } | null {
    const row = this.db.prepare('SELECT thoi_diem, nguoi, noi_dung FROM draft_data WHERE id = 1').get() as
      | { thoi_diem: string; nguoi: string; noi_dung: string }
      | undefined;
    return row ? { noi_dung: JSON.parse(row.noi_dung), thoi_diem: row.thoi_diem, nguoi: row.nguoi } : null;
  }

  luuNhapDuLieu(nd: unknown, nguoi: string): void {
    this.db
      .prepare('INSERT OR REPLACE INTO draft_data (id, thoi_diem, nguoi, noi_dung) VALUES (1, ?, ?, ?)')
      .run(new Date().toISOString(), nguoi, JSON.stringify(nd));
  }

  /** Xuất bản dữ liệu nặng: ghi `public/data/mucnuoc.json` (tmp + rename). */
  xuatBanDuLieu(nd: unknown): void {
    const tep = this.tepMucNuoc();
    if (!fs.existsSync(path.dirname(tep))) return;
    ghiAnToan(tep, nd);
  }

  /** Ghi nhật ký thao tác. */
  ghiNhatKy(nguoi: string, hanhDong: string, chiTiet: unknown): void {
    this.db
      .prepare('INSERT INTO audit (thoi_diem, nguoi, hanh_dong, chi_tiet) VALUES (?, ?, ?, ?)')
      .run(new Date().toISOString(), nguoi, hanhDong, JSON.stringify(chiTiet ?? null));
  }

  nhatKy(limit = 200): Array<{ id: number; thoi_diem: string; nguoi: string; hanh_dong: string; chi_tiet: unknown }> {
    const rows = this.db
      .prepare('SELECT id, thoi_diem, nguoi, hanh_dong, chi_tiet FROM audit ORDER BY id DESC LIMIT ?')
      .all(limit) as Array<{ id: number; thoi_diem: string; nguoi: string; hanh_dong: string; chi_tiet: string }>;
    return rows.map((r) => ({ ...r, chi_tiet: JSON.parse(r.chi_tiet) }));
  }

  /** Sao lưu: trả danh sách tệp nội dung (để nén zip) kèm tên tương đối. */
  tepDeSaoLuu(): Array<{ ten: string; noiDung: Buffer }> {
    return TAI_LIEU.map((k) => ({
      ten: `content/${k}.json`,
      noiDung: fs.readFileSync(path.join(this.dir, `${k}.json`)),
    }));
  }
}

/** Duyệt đệ quy tìm đường dẫn khác nhau (dừng ở lá; mảng so theo chỉ số). */
function khacBiet(
  a: unknown,
  b: unknown,
  taiLieu: string,
  duong: string,
  ra: Array<{ tai_lieu: string; duong: string; a: unknown; b: unknown }>,
  sau: number,
): void {
  if (sau > 12 || ra.length > 2000) return;
  if (a === b) return;
  const laA = a == null || typeof a !== 'object';
  const laB = b == null || typeof b !== 'object';
  if (laA || laB) {
    ra.push({ tai_lieu: taiLieu, duong: duong || '(gốc)', a, b });
    return;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) khacBiet(a[i], b[i], taiLieu, `${duong}[${i}]`, ra, sau + 1);
    return;
  }
  const oa = a as Record<string, unknown>;
  const ob = b as Record<string, unknown>;
  const khoa = new Set([...Object.keys(oa), ...Object.keys(ob)]);
  for (const k of khoa) khacBiet(oa[k], ob[k], taiLieu, duong ? `${duong}.${k}` : k, ra, sau + 1);
}

export { laTaiLieu };
