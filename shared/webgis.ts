import { z } from 'zod';

/**
 * webgis.json — lớp nền (Esri, OSM + ghi công), lớp phủ, độ đục mặc định.
 * Nguồn: `reference/js/03-app-main.js` `initMap()` (dòng 1724–1730).
 */

export const LopNen = z.object({
  khoa: z.string(),
  nhan: z.string(),
  url: z.string(),
  max_zoom: z.number(),
  ghi_cong: z.string(),
  mac_dinh: z.boolean(),
});

export const LopPhu = z.object({
  khoa: z.string(),
  nhan: z.string(),
  /** Khoá trỏ tới lớp ảnh trong dia-hinh.json: '2023.map.anh' | '2023.map.cao'. */
  nguon: z.string(),
  do_duc: z.number().min(0).max(100),
  bat: z.boolean(),
});

export const WebgisSchema = z.object({
  tieu_de: z.string(),
  lop_nen: z.array(LopNen),
  lop_phu: z.array(LopPhu),
  /** Ghi công bắt buộc hiển thị. */
  ghi_cong: z.string(),
  crs_band: z.string(),
  thong_bao_mat_mang: z.string(),
  /** Công cụ (bản gốc đã có nút nhưng bị disabled; bản mới kích hoạt). */
  cong_cu: z.object({
    do_dai: z.string(),
    do_dien_tich: z.string(),
    trac_doc: z.string(),
    xuat_geojson: z.string(),
  }),
  nhan: z.object({
    lop_du_lieu: z.string(),
    cong_cu: z.string(),
    doc_toa_do: z.string(),
    khong_ro: z.string(),
    nen_ban_do: z.string().default('Nền bản đồ'),
    lop_phu: z.string().default('Lớp phủ địa hình'),
    /** Nhãn bản đồ nhỏ trong cảnh 3D (nhãn mới cho điều khiển mới). */
    ban_do_nho: z.string().default('Bản đồ nhỏ'),
    /** Nhãn nút mở điểm đang đọc trên cảnh Địa hình 3D (nhãn mới). */
    xem_trong_3d: z.string().default('Xem điểm này trong 3D'),
    ban_do_nho_mo_ta: z.string().default('Bản đồ nhỏ — vị trí và hướng nhìn camera'),
    do_duc: z.string().default('độ đục'),
    /** Hướng dẫn từng công cụ (nhãn mới cho công cụ mới — CLAUDE.md §1.7). */
    huong_dan: z
      .object({
        do_dai: z.string(),
        do_dien_tich: z.string(),
        trac_doc: z.string(),
        tat: z.string(),
      })
      .optional(),
    /** Nhãn kết quả đo. */
    ket_qua: z
      .object({
        chieu_dai: z.string(),
        dien_tich: z.string(),
        chu_vi: z.string(),
        diem: z.string(),
        truc_ngang: z.string(),
        truc_dung: z.string(),
        cao_do: z.string(),
        khong_co_du_lieu: z.string(),
        ten_lop: z.object({ do_dai: z.string(), dien_tich: z.string(), trac_doc: z.string() }),
      })
      .optional(),
  }),
});

export type WebgisT = z.infer<typeof WebgisSchema>;
