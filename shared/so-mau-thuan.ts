import { z } from 'zod';

/**
 * so-mau-thuan.json — các mục mâu thuẫn. Bản gốc RỖNG (drawer `#mt` chỉ hiện "Chưa có mục nào").
 * CLAUDE.md: "chỉ thêm mục khi chủ dự án đồng ý". Vì vậy seed ra mảng rỗng và giữ nguyên.
 */

export const MucMauThuan = z.object({
  /** Đại lượng mâu thuẫn. */
  dai_luong: z.string(),
  /** Các nguồn/giá trị đang khác nhau. */
  cac_gia_tri: z.array(z.object({ nguon: z.string(), gia_tri: z.string() })),
  /** Cách mô hình đang xử lý. */
  cach_xu_ly: z.string(),
  /** Mã D# nếu thuộc danh sách điểm lệch. */
  ma: z.string().default(''),
});

export const SoMauThuanSchema = z.object({
  tieu_de: z.string(),
  ghi_chu: z.string(),
  muc: z.array(MucMauThuan),
});

export type SoMauThuanT = z.infer<typeof SoMauThuanSchema>;
