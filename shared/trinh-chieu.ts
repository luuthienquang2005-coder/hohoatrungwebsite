import { z } from 'zod';

/**
 * trinh-chieu.json — kịch bản trình chiếu (CLAUDE.md §6.1).
 * Mỗi cảnh: { id, man, tham_so, tieu_de, chu_thich, thoi_luong_s }.
 * `chu_thich` chỉ được TRÍCH nội dung/số liệu có sẵn bằng biểu thức gắn khoá {{…}},
 * không viết khẳng định mới. Kịch bản mặc định chỉ dùng tiêu đề có sẵn.
 */

export const ThamSoCanh = z.object({
  nam_dia_hinh: z.string().nullable().default(null),
  muc_nuoc: z.number().nullable().default(null),
  bookmark_camera: z.string().nullable().default(null),
  hang_muc: z.string().nullable().default(null),
  thoi_diem: z.string().nullable().default(null),
  tran_lu: z.string().nullable().default(null),
  tu_chay: z.boolean().default(false),
});

export const Canh = z.object({
  id: z.string(),
  /** Hash màn: gioithieu | webgis | antoan | ct3d | mucnuoc | mophonglu | dulieu */
  man: z.string(),
  tham_so: ThamSoCanh.optional(),
  tieu_de: z.string(),
  /** Rỗng = chưa có chú thích (chủ dự án tự viết trong quản trị). */
  chu_thich: z.string().default(''),
  thoi_luong_s: z.number().min(1),
});

export const TrinhChieuSchema = z.object({
  tieu_de: z.string(),
  /** Màn chờ nạp trước có tiến độ. */
  nap_truoc: z.object({ bat: z.boolean(), nhan: z.string() }),
  canh: z.array(Canh),
});

export type TrinhChieuT = z.infer<typeof TrinhChieuSchema>;
export type CanhT = z.infer<typeof Canh>;
