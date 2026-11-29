import { z } from 'zod';
import { LatLng } from './primitives.ts';

/**
 * dia-hinh.json — siêu dữ liệu 4 bộ địa hình + thang màu + mặc định.
 * Nguồn: `core.slim.json → terrains[]`, `hardcoded-constants.json → dia_hinh.thang_mau`.
 * Quyết định D9: nhãn `cao_trinh_tran = 45,30` phải là "Giới hạn giữ nước khi loang",
 * KHÔNG gọi là ngưỡng tràn.
 */

/** Trỏ tới file nhị phân trong public/data, kèm sha256 để kiểm. */
export const TepNhiPhan = z.object({
  duong_dan: z.string(),
  sha256: z.string(),
  bytes: z.number(),
});

/** Một dòng nguồn dữ liệu (Trên cạn / Dưới nước / Ghép). */
export const DongNguon = z.object({
  k: z.string(),
  f: z.string().default(''),
  ghi: z.string(),
});

export const BoDiaHinh = z.object({
  id: z.string(),
  ten: z.string(),
  crs: z.string(),
  nx: z.number(),
  ny: z.number(),
  dx: z.number(),
  E0: z.number(),
  N0: z.number(),
  z: TepNhiPhan,
  src: TepNhiPhan,
  ho: TepNhiPhan,
  rgb: TepNhiPhan,
  /** Mực nước lúc bay; null với bộ đập 2026. */
  wl_bay: z.number().nullable(),
  zmin: z.number(),
  zmax: z.number(),
  /** Cao trình giới hạn giữ nước khi loang (D9). KHÔNG phải ngưỡng tràn. */
  cao_trinh_tran: z.number(),
  dz: z.number(),
  /** Hộp bao WGS84 (nếu có). */
  bounds: z.array(LatLng).nullable(),
  nguon: z.array(DongNguon),
  nhom: z.string(),
  map: z
    .object({
      anh: TepNhiPhan,
      cao: TepNhiPhan,
      bounds: z.array(LatLng),
      ghi: z.string(),
    })
    .nullable(),
});

export const ThangMau = z.object({
  /** [[ngưỡng cao độ, [r,g,b]], …] — nội suy tuyến tính giữa các mốc. */
  HY_cao_do: z.array(z.tuple([z.number(), z.tuple([z.number(), z.number(), z.number()])])),
  /** [[độ sâu m, [r,g,b,a]], …] */
  WS_do_sau_nuoc: z.array(z.tuple([z.number(), z.tuple([z.number(), z.number(), z.number(), z.number()])])),
  hillshade: z.object({ azimuth_deg: z.number(), altitude_deg: z.number() }),
  /** "5 × bước đồng mức" — đường đồng mức chính. */
  contour_major_every: z.string(),
});

export const DiaHinhSchema = z.object({
  _ghi_chu: z.string().default(''),
  bo: z.array(BoDiaHinh),
  /** Bộ mặc định khi mở màn. */
  mac_dinh: z.string(),
  thang_mau: ThangMau,
  thanh_truot: z.object({ min: z.number(), max: z.number(), step: z.number() }),
  /** Màu tuyến mặt cắt địa hình theo từng năm (nguyên văn mã gốc). */
  mau_tuyen_mat_cat: z.record(z.string(), z.string()),
  nhan: z.object({
    /** D9: nhãn hiển thị cho cao_trinh_tran. */
    cao_trinh_tran: z.string(),
    muc_nuoc_ho: z.string(),
    dien_tich: z.string(),
    dung_tich: z.string(),
    anh_mau: z.string(),
    cao_do: z.string(),
    dong_muc: z.string(),
    phong_dai_dung: z.string(),
    do_chi_tiet_luoi: z.string(),
    mat_cat_dia_hinh: z.string(),
    diem_chon: z.string(),
    nguon_du_lieu: z.string(),
  }),
});

export type DiaHinhT = z.infer<typeof DiaHinhSchema>;
export type BoDiaHinhT = z.infer<typeof BoDiaHinh>;
