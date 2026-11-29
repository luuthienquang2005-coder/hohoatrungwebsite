import { z } from 'zod';
import { Htmlish } from './primitives.ts';

/**
 * ha-du.json — cổng hạ du (#hadu). Bản gốc ẩn màn này (không có mục menu).
 * Nguồn nguyên văn: `html/body.readable.html` dòng 135–148 + chuỗi trong `blank()`.
 */

export const HaDuSchema = z.object({
  tieu_de: z.string(),
  /** Nhãn phụ "Cổng thông tin hạ du · chỉ hiển thị lớp Công khai". */
  phu: z.string(),
  dong_thong_bao: z.object({
    nhan: z.string(),
    gia_tri: z.string(),
  }),
  ghi_chu_bao_dong: z.string(),
  dong_xa_huong: z.object({
    nhan: z.string(),
    gia_tri: z.string(),
  }),
  dong_muc_nuoc: z.object({ nhan: z.string(), gia_tri_khong_co: z.string() }),
  dong_du_bao: z.object({ nhan: z.string(), gia_tri_khong_co: z.string() }),
  so_khan_cap: z.object({
    tieu_de: z.string(),
    so: z.array(z.object({ so: z.string(), nhan: z.string() })),
  }),
  mien_tru: Htmlish,
  /** Mặc định ẩn như bản gốc (CLAUDE.md §4.2 `#hadu` mặc định ẩn). */
  an_mac_dinh: z.boolean(),
});

export type HaDuT = z.infer<typeof HaDuSchema>;
