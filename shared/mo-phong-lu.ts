import { z } from 'zod';

/**
 * mo-phong-lu.json — màn Mô phỏng lũ.
 * Nguồn: `reference/data/flData.json` (5 trận × 24 điểm, [[giờ, Q]]),
 * `hardcoded-constants.json → flood_sim` (LIST, REP_thiet_ke, ZBT, B, M, LV, S_default).
 * Quyết định D4: giữ Z~F~V 2014 và ghi rõ trên màn hình. D5: cho phép bảng "Mô hình ↔ Thiết kế".
 */

/** Một trận lũ: khoá + nhãn hiển thị + đường quá trình [[giờ, Q m³/s]]. */
export const TranLu = z.object({
  khoa: z.string(),
  nhan: z.string(),
  duong: z.array(z.tuple([z.number(), z.number()])),
});

export const MoPhongLuSchema = z.object({
  tieu_de: z.string(),
  /** Danh sách trận theo thứ tự gốc: p1, p02, pmf, dh1999, p10. */
  tran: z.array(TranLu),
  /** Bảng Z~F~V dùng cho mô phỏng — bản gốc cố định z14 (D4). */
  bang_zfv: z.enum(['z14', 'z23']),
  /** Nhãn ghi rõ bảng dùng (D4). */
  nhan_bang_zfv: z.string(),
  /** Tham số tràn. */
  tham_so: z.object({
    zbt: z.number(),
    B: z.number(),
    /** Hệ số lưu lượng — 0,385 (D2). */
    m: z.number(),
    /** Gia tốc trọng trường của bản gốc. */
    g: z.number(),
    /** Phải đọc dt từ gốc: 30 s. */
    dt_s: z.number(),
  }),
  /** Mốc vẽ ngang: [z, nhãn dài, biến màu, nhãn ngắn]. */
  moc: z.array(z.tuple([z.number(), z.string(), z.string(), z.array(z.number()), z.string()])),
  /** Kết quả thiết kế hồ sơ: { p1: [Zmax, Q], p02: […], pmf: […] }. */
  rep_thiet_ke: z.record(z.string(), z.tuple([z.number(), z.number()])),
  /** Bảng "Mô hình ↔ Thiết kế" (D5 = cho phép). */
  hien_bang_kiem_chung: z.boolean(),
  /** Cấu hình phát lại. */
  phat_lai: z.object({
    /** Cả trận chạy trong bao nhiêu giây ở 1×. */
    giay_o_1x: z.number(),
    toc_do: z.array(z.number()),
    toc_do_mac_dinh: z.number(),
  }),
  /** Mặc định. */
  mac_dinh: z.object({ f: z.string(), src: z.enum(['z14', 'z23']), tp: z.number(), play: z.boolean(), spd: z.number() }),
  /** Nhãn KPI + pha. */
  nhan: z.object({
    thoi_diem: z.string(),
    luu_luong_den: z.string(),
    luu_luong_xa: z.string(),
    muc_nuoc: z.string(),
    don_vi_gio: z.string(),
    pha: z.object({
      bat_dau: z.string(),
      dang_len: z.string(),
      dang_rut: z.string(),
      ket_thuc: z.string(),
    }),
  }),
});

export type MoPhongLuT = z.infer<typeof MoPhongLuSchema>;
