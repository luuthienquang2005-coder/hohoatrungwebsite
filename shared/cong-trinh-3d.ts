import { z } from 'zod';

/**
 * cong-trinh-3d.json — siêu dữ liệu BIM, tên/màu nhóm, TOD, tham số flow, góc bay, điểm nóng.
 * Nguồn: `core.slim.json → bim`, `hardcoded-constants.json → bim.mau_hang_muc`, `bim.TOD`.
 * Quyết định D2: flow.m hiển thị/tính dùng 0,385 (không phải 0,387 trong core.bim.flow).
 */

export const NhomBim = z.object({
  khoa: z.string(),
  ten: z.string(),
  mau: z.string(),
});

/**
 * Thời điểm trong ngày: chỉ đổi gradient trời + cường độ đèn phát sáng (theo mã gốc đang chạy).
 * Màu đèn lưu dạng chuỗi '#rrggbb' (đổi từ số hex của bản gốc khi seed) cho dễ đọc/sửa.
 */
export const ThoiDiem = z.object({
  khoa: z.string(),
  nhan: z.string(),
  sky: z.string(),
  /** Màu đèn bán cầu (hemisphere sky). */
  hs: z.string(),
  /** Màu đèn bán cầu (hemisphere ground). */
  hg: z.string(),
  /** Cường độ đèn bán cầu. */
  hi: z.number(),
  /** Màu đèn mặt trời. */
  sc: z.string(),
  /** Cường độ đèn mặt trời. */
  si: z.number(),
  sp: z.tuple([z.number(), z.number(), z.number()]),
});

export const CongTrinh3dSchema = z.object({
  _ghi_chu: z.string().default(''),
  bim: z.object({
    /** Gốc tọa độ cục bộ (E, N, Z). */
    C: z.tuple([z.number(), z.number(), z.number()]),
    /** Bước lượng tử tọa độ. */
    q: z.number(),
    nv: z.number(),
    so_tam_giac: z.number(),
    so_cau_kien: z.number(),
    so_mesh: z.number(),
    b64: z.object({ duong_dan: z.string(), sha256: z.string(), bytes: z.number() }),
    eb64: z.object({ duong_dan: z.string(), sha256: z.string(), bytes: z.number() }),
    nguon: z.string(),
    dinh_vi: z.string(),
    nhom: z.array(NhomBim),
    /** Các hạng mục để tách lẻ / bay tới. */
    hang_muc: z.array(z.object({ g: z.string(), ten: z.string(), huong: z.tuple([z.number(), z.number()]), z: z.number() })),
  }),
  flow: z.object({
    /** Ngưỡng tràn (41,10) — tính Q. */
    nguong: z.number(),
    /** Cao trình hình học ngưỡng trong Revit (41,005) — vẽ mặt nước. */
    z_nguong: z.number(),
    B: z.number(),
    /** Hệ số lưu lượng — D2: 0,385. */
    m: z.number(),
    /** Hệ số gốc của mô hình Revit (0,387) — giữ để đối chiếu golden, KHÔNG dùng tính Q hiển thị. */
    m_goc_bim: z.number().optional(),
    /** Ghi chú nguồn hệ số m (trích quyết định D2). */
    m_nguon: z.string().optional(),
    /** Góc mũi phun (độ). */
    mui_phun_goc: z.number(),
    /** 12 mặt cắt dọc tràn [x1,y1,x2,y2,z_đáy] — tọa độ cục bộ. */
    st: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()])),
    ghi: z.string(),
  }),
  /** Điểm nóng: nhãn CSS2D mỗi hạng mục; nội dung lấy từ GTI. */
  diem_nong: z.array(
    z.object({
      g: z.string(),
      ten: z.string(),
      /** Khoá trỏ tới thẻ trong gioi-thieu.dau_moi (rỗng nếu chỉ có tên + số cấu kiện). */
      the: z.string().default(''),
    }),
  ),
  thoi_diem: z.array(ThoiDiem),
  thoi_diem_mac_dinh: z.string(),
  /** Góc bay camera mỗi hạng mục. */
  camera: z.object({ fov: z.number(), near: z.number(), far: z.number(), max_polar: z.number() }),
  /** Nhãn giao diện. */
  nhan: z.object({
    hang_muc: z.string(),
    huong_nhin: z.string(),
    trinh_dien: z.string(),
    mat_cat: z.string(),
    muc_nuoc_ho: z.string(),
    hien_mat_nuoc: z.string(),
    dia_hinh: z.string(),
    luu_luong_xa: z.string(),
    xoay_tu_dong: z.string(),
    tham_quan: z.string(),
    chup_4k: z.string(),
    xem_360: z.string(),
  }),
});

export type CongTrinh3dT = z.infer<typeof CongTrinh3dSchema>;
