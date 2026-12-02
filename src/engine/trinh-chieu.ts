/**
 * trinh-chieu.ts — logic thuần của chế độ trình chiếu (CLAUDE.md §6.1).
 *
 * Không React, không DOM:
 * - dựng hash màn từ một cảnh (`hashCanh`) — thứ tự tham số cố định để hash tất định;
 * - phân giải biểu thức gắn khoá `{{…}}` trong `chu_thich` (`phanGiaiChuThich`);
 * - liệt kê mọi biểu thức để test kiểm chúng có thật (`bieuThucTrong`).
 *
 * `chu_thich` chỉ được TRÍCH nội dung có sẵn bằng `{{khoá}}` hoặc `{{khoá | 2}}` (số chữ số lẻ);
 * chuỗi trích nguyên văn (kèm đơn vị) giữ đúng như trong nội dung, số được định dạng kiểu Việt Nam.
 */

import { vn } from './format.ts';

/** Kết quả phân giải biểu thức. */
export type GiaTri = string | number | null | undefined;

/** Cây nội dung: mảng tra theo chỉ số dạng số, object tra theo khoá. */
export type Cay = Record<string, unknown>;

function tra(cay: unknown, duong: readonly string[]): unknown {
  let x: unknown = cay;
  for (const k of duong) {
    if (x == null || typeof x !== 'object') return undefined;
    if (Array.isArray(x)) {
      const i = Number(k);
      if (!Number.isInteger(i) || i < 0 || i >= x.length) return undefined;
      x = x[i];
    } else {
      if (!Object.prototype.hasOwnProperty.call(x, k)) return undefined;
      x = (x as Cay)[k];
    }
  }
  return x;
}

const MAU = /\{\{\s*([A-Za-z0-9_.-]+)\s*(?:\|\s*(\d+)\s*)?\}\}/g;

/** Mọi đường dẫn biểu thức xuất hiện trong một chuỗi (giữ nguyên thứ tự, có lặp). */
export function bieuThucTrong(chu: string): Array<{ duong: string; soLe: number | null }> {
  const ra: Array<{ duong: string; soLe: number | null }> = [];
  for (const m of chu.matchAll(MAU)) {
    if (!m[1]) continue;
    ra.push({ duong: m[1], soLe: m[2] == null ? null : Number(m[2]) });
  }
  return ra;
}

/** Biểu thức trỏ tới khoá KHÔNG có trong cây (test dùng để chặn chú thích hỏng). */
export function bieuThucThieu(chu: string, cay: Cay): string[] {
  return bieuThucTrong(chu)
    .filter((b) => traDuong(cay, b.duong) == null)
    .map((b) => b.duong);
}

/** Tra một đường dẫn trong cây; `null` nếu không có. */
export function traDuong(cay: Cay, duong: string): GiaTri {
  const v = tra(cay, duong.split('.'));
  return v == null ? null : (v as GiaTri);
}

function dinhDang(v: GiaTri, soLe: number | null): string {
  if (v == null) return '';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) return '';
    if (soLe != null) return vn(v, soLe);
    return Number.isInteger(v) ? String(v) : vn(v);
  }
  if (typeof v === 'boolean') return v ? '1' : '0';
  return String(v);
}

/**
 * Thay `{{đường | số_lẻ}}` bằng giá trị trong cây.
 * Khoá không tồn tại → giữ nguyên biểu thức (hiện rõ lỗi trên màn chiếu thay vì lặng lẽ bỏ trống).
 */
export function phanGiaiChuThich(chu: string, cay: Cay): string {
  return chu.replace(MAU, (ca, duong: string, soLe: string | undefined) => {
    const v = traDuong(cay, duong);
    return v == null ? ca : dinhDang(v, soLe == null ? null : Number(soLe));
  });
}

/** Tham số cảnh (đã qua zod nên có thể thiếu khoá). */
export interface ThamSoHash {
  nam_dia_hinh?: string | null;
  muc_nuoc?: number | null;
  bookmark_camera?: string | null;
  hang_muc?: string | null;
  thoi_diem?: string | null;
  tran_lu?: string | null;
  tu_chay?: boolean | null;
}

export interface CanhHash {
  man: string;
  tham_so?: ThamSoHash | null;
}

/** Đường dẫn router của một cảnh — vd `/antoan?bo=2026&z=41.1&goc=vung_dap`. */
export function duongCanh(c: CanhHash): string {
  const t = c.tham_so ?? {};
  const q = new URLSearchParams();
  const them = (k: string, v: string | null | undefined) => {
    if (v != null && v !== '') q.set(k, v);
  };
  if (c.man === 'antoan') {
    them('bo', t.nam_dia_hinh);
  } else if (c.man === 'ct3d') {
    them('g', t.hang_muc);
    them('tod', t.thoi_diem);
  } else if (c.man === 'mophonglu') {
    them('tran', t.tran_lu);
    if (t.tu_chay) them('play', '1');
  }
  if (c.man === 'antoan' || c.man === 'ct3d' || c.man === 'mucnuoc') {
    them('z', t.muc_nuoc == null ? null : String(t.muc_nuoc));
  }
  if (c.man === 'antoan') them('goc', t.bookmark_camera);
  const s = q.toString();
  return `/${c.man}${s ? `?${s}` : ''}`;
}

/** Hash của một cảnh — dạng `#/…` như bản gốc (dùng cho test và tài liệu). */
export function hashCanh(c: CanhHash): string {
  return `#${duongCanh(c)}`;
}

/** Số cảnh có thể nhảy bằng phím 1–9. */
export const SO_CANH_PHIM = 9;

/**
 * Chỉ số cảnh đích theo phím trình chiếu (CLAUDE.md §6.1).
 * `null` = phím này không phải điều hướng cảnh.
 */
export function canhTheoPhim(key: string, i: number, n: number): number | null {
  if (n <= 0) return null;
  const cuoi = n - 1;
  switch (key) {
    case 'ArrowRight':
    case 'PageDown':
    case ' ':
    case 'Spacebar':
      return Math.min(cuoi, i + 1);
    case 'ArrowLeft':
    case 'PageUp':
      return Math.max(0, i - 1);
    case 'Home':
      return 0;
    case 'End':
      return cuoi;
    default: {
      if (key.length === 1 && key >= '1' && key <= String(Math.min(9, n))) {
        return Number(key) - 1;
      }
      return null;
    }
  }
}
