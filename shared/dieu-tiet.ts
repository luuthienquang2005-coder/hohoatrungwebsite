import { z } from 'zod';

/**
 * dieu-tiet.json — Điều tiết hồ: Z~F~V (z14/z23) + mặt cắt đại diện (mcData) + mốc/mặc định.
 * Nguồn: `reference/data/zfvData.json`, `reference/data/mcData.json`,
 * `hardcoded-constants.json → zfv_section`, `zfv_section.mac_dinh`.
 * Giá trị bảng nằm ở `public/data/zfv.json` và `public/data/dieu-tiet-mat-cat.json` (sửa bằng trình sửa bảng).
 */

export const BangZfvSchema = z.array(z.tuple([z.number(), z.number(), z.number()]));

export const ZfvBundleSchema = z.object({
  z14: BangZfvSchema,
  z23: BangZfvSchema,
});

/** Một khối đa giác của mặt cắt: { m: tên lớp, c: màu, p: [[x,z],…] } */
export const PolygonMatCat = z.object({
  m: z.string(),
  c: z.string(),
  p: z.array(z.tuple([z.number(), z.number()])),
});

export const MatCatSchema = z.object({
  src: z.string(),
  poly: z.array(PolygonMatCat),
  top: z.array(z.tuple([z.number(), z.number()])),
});

export const MocZfv = z.object({
  k: z.string(),
  z: z.number(),
  t: z.string(),
  /** Biến CSS màu của bản gốc (--mcTcs…). */
  c: z.string(),
  /** Nhãn nét đứt: '' hoặc chuỗi khoảng trống kiểu "5 4". */
  d: z.string().default(''),
});

export const DieuTietSchema = z.object({
  tieu_de: z.string(),
  /** Hai bảng Z~F~V (nguyên văn zfvData.json). */
  bang_zfv: ZfvBundleSchema,
  /** Mặt cắt đại diện (nguyên văn mcData.json). */
  mat_cat_data: MatCatSchema,
  /** Hai bảng Z~F~V: nhãn + nguồn. */
  bang: z.object({
    mac_dinh: z.enum(['z14', 'z23']),
    z14: z.object({ nhan: z.string(), nguon: z.string() }),
    z23: z.object({ nhan: z.string(), nguon: z.string() }),
  }),
  /** Mốc cao trình vẽ trên mặt cắt — giữ nguyên văn bản gốc. */
  moc: z.array(MocZfv),
  mat_cat: z.object({
    tieu_de: z.string(),
    /** Tỉ lệ vẽ gốc: 6 px/m ngang, 12 px/m đứng. */
    x0: z.number(),
    x1: z.number(),
    zb: z.number(),
    zt: z.number(),
    px_per_m_ngang: z.number(),
    px_per_m_dung: z.number(),
    ax: z.number(),
    crest: z.number(),
  }),
  thanh_truot: z.object({ min: z.number(), max: z.number(), step: z.number(), value: z.number() }),
  /** Nút nhanh trên thanh trượt, giữ chuỗi gốc. */
  nut_nhanh: z.array(z.object({ khoa: z.string(), nhan: z.string(), z: z.number() })),
  nhan: z.object({
    kpi_z: z.string(),
    kpi_f: z.string(),
    kpi_v: z.string(),
    kpi_dinh: z.string(),
    don_vi_f: z.string(),
    don_vi_v: z.string(),
  }),
});

export type DieuTietT = z.infer<typeof DieuTietSchema>;
export type ZfvBundleT = z.infer<typeof ZfvBundleSchema>;
export type MatCatT = z.infer<typeof MatCatSchema>;
