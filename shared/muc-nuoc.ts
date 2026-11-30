import { z } from 'zod';

/**
 * muc-nuoc.json — màn Mực nước thực đo (metadata + nhãn + quy tắc).
 * Chuỗi số liệu (36 năm) nằm ở `public/data/mucnuoc.json` — sửa bằng trình sửa bảng.
 * Nguồn: `reference/data/mnData.json` (y0 1990, 36 mảng, đơn vị cm, null = thiếu),
 * `hardcoded-constants.json → mucnuoc_chart`, `mucnuoc_stats`.
 */

export const MucNuocSchema = z.object({
  tieu_de: z.string(),
  /** Ghi chú nguồn sổ đo (nguyên văn chuỗi gốc trong mã). */
  nguon_so_do: z.string(),
  /** Quy tắc năm thiếu — giữ nguyên văn. */
  quy_tac_nam_thieu: z.string(),
  /** Đường tham chiếu trên biểu đồ. `all=1` ⇒ chỉ hiện ở chế độ toàn chuỗi. */
  duong_tham_chieu: z.array(
    z.object({
      k: z.string(),
      z: z.number(),
      t: z.string(),
      c: z.string(),
      /** Số đoạn nét đứt [dài, hở]; rỗng = nét liền. */
      d: z.array(z.number()),
      all: z.number().default(0),
    }),
  ),
  truc: z.object({ zmin: z.number(), zmax: z.number() }),
  thang_mau_nhiet: z.array(z.tuple([z.number(), z.string()])),
  /** Các mốc đặt vạch trên thang màu (nguyên văn mảng `[[z, nhãn],…]` của `scale()`). */
  moc_thang_mau: z.array(z.number()),
  /** Màu đường mực nước/KPI. */
  mau: z.object({
    muc_nuoc: z.string(),
    mndbt: z.string(),
    mnc: z.string(),
    day: z.string(),
    mndgc: z.string(),
  }),
  /** Nhãn chế độ xem. */
  che_do: z.object({
    theo_nam: z.string(),
    toan_chuoi: z.string(),
    so_sanh: z.string(),
  }),
  /** Nhãn KPI. */
  kpi: z.object({
    cao_nhat: z.string(),
    thap_nhat: z.string(),
    ngay_duoi_mnc: z.string(),
    ngay_tren_mndbt: z.string(),
    cuoi_ky: z.string(),
    ngay_thieu: z.string(),
    vuot_mndbt: z.string(),
    duoi_mnc: z.string(),
    don_vi_ngay: z.string(),
  }),
  /** Năm mặc định. */
  nam_mac_dinh: z.number(),
  /** Các loại thống kê so sánh. */
  thong_ke: z.object({
    max: z.object({ t: z.string(), l: z.string() }),
    min: z.object({ t: z.string(), l: z.string() }),
    avg: z.object({ t: z.string(), l: z.string() }),
  }),
  /** Điểm nghi vấn D6 (10 điểm) — hiển thị dấu "nghi vấn", không sửa dữ liệu. */
  /** Ghi chú nguồn dưới chế độ "So sánh thông số" (nguyên văn bản gốc). */
  ghi_chu_so_sanh: z.string(),
  nghi_van: z.object({
    bat: z.boolean(),
    nhan: z.string(),
    ghi_chu: z.string(),
  }),
});

export type MucNuocT = z.infer<typeof MucNuocSchema>;

/** Chuỗi mực nước: { y0, d: (number|null)[][] } — đơn vị cm. */
export const MucNuocDataSchema = z.object({
  y0: z.number(),
  d: z.array(z.array(z.number().nullable())),
});

/** Một điểm nghi vấn. */
export const NghiVanSchema = z.object({
  ngay: z.string(),
  truoc_m: z.number(),
  gia_tri_m: z.number(),
  sau_m: z.number(),
});
