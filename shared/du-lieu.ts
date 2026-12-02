import { z } from 'zod';
import { Htmlish } from './primitives.ts';

/**
 * du-lieu.json — màn Dữ liệu & độ tin cậy.
 * Nguồn: `hardcoded-constants.json` (không có bảng maturity/inv → lấy nguyên văn từ `blank()`
 * trong `js/03-app-main.js` dòng 1708–1712), `core.terrains[].nguon`, `core.bim.nguon`.
 */

export const DongMucTruongThanh = z.object({
  muc: z.string(),
  noi_dung: Htmlish,
});

export const DuLieuSchema = z.object({
  tieu_de: z.string(),
  /** Bảng nguồn địa hình — sinh từ dia-hinh.json nhưng cho phép ghi chú thêm. */
  bang_nguon: z.object({
    tieu_de: z.string(),
    cot: z.array(z.string()),
    hien_thi: z.boolean(),
  }),
  /** Nguồn BIM (bản gốc ẩn/hiếm; bản mới hiện thêm). */
  nguon_bim: z.object({
    tieu_de: z.string(),
    nguon: z.string(),
    dinh_vi: z.string(),
  }),
  muc_truong_thanh: z.object({
    tieu_de: z.string(),
    cot: z.array(z.string()),
    dong: z.array(DongMucTruongThanh),
    /** D8: câu "mức 0" của chế độ mẫu trống — bản mới thay bằng mức tự đánh giá (chờ duyệt). */
    ghi_chu_hien_tai: z.string(),
    muc_de_xuat: z.number().nullable(),
    muc_de_xuat_can_cu: z.array(z.string()),
  }),
  he_thong_khong_lam: z.object({
    tieu_de: z.string(),
    /** Bản gốc ẩn nội dung này do CSS `.note{display:none}` — bản mới hiện lại (mục 5). */
    bat: z.boolean(),
    dong: z.array(z.string()),
  }),
  /** Nhãn phụ của trang (nhãn mới cho bố cục mới — CLAUDE.md §1.7). */
  nhan: z
    .object({
      nguon: z.string(),
      dinh_vi: z.string(),
      chua_co: z.string(),
    })
    .optional(),
  bang_trong: z.object({
    kiem_ke: z.string(),
    thong_so: z.string(),
    kiem_tra_mo_hinh: z.string(),
    danh_muc_du_lieu: z.string(),
    muc_sap_xep: z.string(),
  }),
  ghi_chu: z.string(),
});

export type DuLieuT = z.infer<typeof DuLieuSchema>;
