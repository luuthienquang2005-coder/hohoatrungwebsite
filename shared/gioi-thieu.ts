import { z } from 'zod';
import { DongThongSo, DongThongSo4, Htmlish, LatLng } from './primitives.ts';

/**
 * gioi-thieu.json — trang Giới thiệu.
 * Nguồn nguyên văn: `hardcoded-constants.json → gioi_thieu.GTI`, `gioi_thieu.text`,
 * `gioi_thieu.ban_do_nho`; ảnh UAV: `core.gt_anh` (assets/gt_anh.webp, 1036×1098).
 */

/** Một mốc mực nước của thước: [tên, ký hiệu, cao trình, ghi chú] */
export const MucNuocThuo = z.tuple([Htmlish, z.string(), z.number(), Htmlish]);

/**
 * Một dòng dung tích ở trang Giới thiệu.
 * Bản gốc lưu [tên, ký hiệu, giá trị hiển thị, đơn vị, ghi chú]; bản mới thêm `nguon` và
 * `tham_chieu` (D3 — mỗi dung tích có 4 nguồn: hồ sơ, Z~F~V 2014, Z~F~V 2023, loang DEM).
 */
export const DungTichThuo = z.object({
  ten: Htmlish,
  ky_hieu: z.string(),
  /** Chuỗi hiển thị nguyên văn của bản gốc ("11,01"…). */
  gia_tri: z.string(),
  don_vi: z.string(),
  ghi_chu: Htmlish,
  nguon: z.string(),
  /** Các giá trị tham chiếu khác của cùng đại lượng, kèm nhãn nguồn. */
  tham_chieu: z.array(z.object({ nhan: z.string(), gia_tri: z.string() })).default([]),
});

export const CardDauMoi = z.object({
  /** Khoá hạng mục BIM: dap | tran | cong | nql */
  g: z.string(),
  ten: z.string(),
  phu: z.string(),
  mau: z.string(),
  rows: z.array(DongThongSo4),
});

export const GioiThieuSchema = z.object({
  hero: z.object({
    kicker: z.string(),
    tieu_de: z.string(),
    lead_heading: z.string(),
    /** HTML rút gọn; chỉ cho <b><i><sub><sup><br>. */
    lead: Htmlish,
    nhiem_vu: z.array(Htmlish),
    cum_cong_trinh: z.array(Htmlish),
    /** Chú thích cho bản vẽ đồng mức/nước dâng sinh từ DEM 2026 ở đầu trang. */
    chu_thich_ban_do: Htmlish,
  }),
  anh: z.object({
    /** Ảnh UAV 2026 trực giao đã tách nền (file trong public/data). */
    duong_dan: z.string(),
    alt: z.string(),
    /** Chú thích — gồm mực nước lúc bay, sinh từ dữ liệu. */
    chu_thich_mau: z.string(),
    /** Dòng chữ đứng trước liên kết Google Earth dưới bản đồ nhỏ — nguyên văn bản gốc. */
    chu_thich_ban_do_nho: z.string(),
    /** Tâm bản đồ nhỏ + marker (WGS84). */
    ban_do: z.object({
      tam: LatLng,
      zoom: z.number(),
      markers: z.array(
        z.object({
          latlng: LatLng,
          nhan: z.string(),
          /** `diem` = điểm đánh dấu có chấm đỏ; `nhan` = nhãn cố định không có chấm. */
          kieu: z.enum(['diem', 'nhan']).default('diem'),
        }),
      ),
    }),
    google_earth_url: z.string(),
  }),
  tong_quan: z.object({
    tieu_de: z.string(),
    rows: z.array(DongThongSo),
  }),
  ho: z.object({
    tieu_de: z.string(),
    muc: z.array(MucNuocThuo),
    dung_tich: z.array(DungTichThuo),
    dinh_dap: z.number(),
    tuong: z.number(),
    nguong_cong: z.number(),
    /** Thước mực nước SVG: miền vẽ cao trình. */
    thuoc: z.object({ z0: z.number(), z1: z.number() }),
  }),
  dau_moi: z.object({
    tieu_de: z.string(),
    cards: z.array(CardDauMoi),
  }),
  /** Bảng 4 bộ địa hình ở trang Giới thiệu (mảng `rows` có sẵn trong mã gốc). */
  dia_hinh: z.object({
    tieu_de: z.string(),
    hien_thi: z.boolean(),
  }),
});

export type GioiThieuT = z.infer<typeof GioiThieuSchema>;
