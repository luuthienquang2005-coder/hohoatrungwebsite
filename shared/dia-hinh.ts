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

/**
 * Một góc nhìn đặt sẵn (bản nâng cấp giai đoạn 5).
 * `mac_dinh` = khung nhìn gốc của `terrain3D()` (tâm lưới, cách 0,37·DD / −1,1·DD / +0,72·DD);
 * `hop_bao` = khung nhìn ôm hộp bao của bộ địa hình `bo` (ví dụ dải đập của bộ `dap2026`).
 * Không lưu toạ độ tuyệt đối: mọi số suy ra từ siêu dữ liệu lưới, không phải số mới.
 */
export const GocNhin = z.object({
  id: z.string(),
  ten: z.string(),
  kieu: z.enum(['mac_dinh', 'hop_bao']),
  /** Bộ địa hình dùng để lấy hộp bao (chỉ với `kieu: 'hop_bao'`). */
  bo: z.string().default(''),
});

export const MatCatNhan = z.object({
  tieu_de: z.string(),
  ve: z.string(),
  dang_chon: z.string(),
  xoa: z.string(),
  chon_a: z.string(),
  chon_b: z.string(),
  doi_chieu: z.string(),
  xuat_csv: z.string(),
  phong_to: z.string(),
  thu_nho: z.string(),
  thu_gon: z.string(),
  dong: z.string(),
  keo_cao: z.string(),
  keo_di: z.string(),
  cuon: z.string(),
  /** Khuôn gắn số: `{l}` chiều dài đã định dạng. */
  dai: z.string(),
  /** Khuôn gắn toạ độ: `{x}` = X (Northing), `{y}` = Y (Easting). */
  tu_a: z.string(),
  tu_b: z.string(),
  /** Khuôn gắn số: `{d}` cự ly mẫu. */
  cuc_ly: z.string(),
  dang_xem: z.string(),
  /** Khuôn gắn số: `{z}` mực nước đang xem. */
  muc_nuoc: z.string(),
  /** Khuôn một dòng tooltip: `{ten}` = tên bộ, `{z}` = cao độ đã định dạng kiểu VN. */
  gia_tri: z.string(),
  /** Ô không có số liệu (nguyên văn bản gốc). */
  khong: z.string(),
  dinh_a: z.string(),
  dinh_b: z.string(),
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
  /** Góc nhìn đặt sẵn — suy từ siêu dữ liệu lưới, không phải số đo mới. */
  goc_nhin: z.array(GocNhin),
  nhan: z.object({
    /** D9: nhãn hiển thị cho cao_trinh_tran. */
    cao_trinh_tran: z.string(),
    muc_nuoc_ho: z.string(),
    dien_tich: z.string(),
    dung_tich: z.string(),
    anh_mau: z.string(),
    cao_do: z.string(),
    dong_muc: z.string(),
    dong_muc_tat: z.string(),
    phong_dai_dung: z.string(),
    /** Khuôn hiện hệ số phóng đại đứng: `{v}` đã định dạng kiểu VN (ví dụ `×1,0`). */
    phong_dai_gia_tri: z.string(),
    do_chi_tiet_luoi: z.string(),
    /** Khuôn bước lưới của hai nút chọn: `{v}` đã định dạng kiểu VN. */
    luoi_bac: z.string(),
    mat_cat_dia_hinh: z.string(),
    diem_chon: z.string(),
    nguon_du_lieu: z.string(),
    /** Nhãn nút "Lúc bay ≈ {z}" (nguyên văn bản gốc, `{z}` đã định dạng kiểu VN). */
    luc_bay: z.string(),
    /** Chú thích của nút "Lúc bay" (nguyên văn `title` của bản gốc). */
    luc_bay_ghi_chu: z.string(),
    hien_mat_nuoc: z.string(),
    /** Dòng HUD dưới cảnh 3D (nguyên văn `#hud3` của bản gốc). */
    hud: z.string(),
    /** Khuôn ghi chú D9 dưới khung điều khiển; `{z}` = cao_trinh_tran đã định dạng. */
    giu_nuoc: z.string(),
    /** Bậc đồng mức của bộ chọn (mét) — bản gốc: Tắt / 1 m / 5 m. */
    dong_muc_bac: z.array(z.number()),
    /** Ghi rõ nguồn F/W của màn này; `{bo}` = tên bộ địa hình. */
    loang_nguon: z.string(),
    /** Ghi rõ nguồn màn này ĐỘC LẬP với bảng Z~F~V ở màn Điều tiết (nguyên tắc 6). */
    so_sanh_nguon: z.string(),
    /** Ô đọc điểm (bảng X/Y/Z/Nguồn). */
    pin: z.object({ x: z.string(), y: z.string(), z: z.string(), nguon: z.string() }),
    /** Đề mục "Hiển thị" của khung điều khiển (nguyên văn bản gốc). */
    hien_thi: z.string(),
    /** Dòng gợi ý khi chưa ghim điểm (nguyên văn bản gốc). */
    chon_diem: z.string(),
    /** Thông báo khi probe không chạm địa hình (nguyên văn bản gốc). */
    khong_chon_duoc: z.string(),
    /** Nhãn nút mở vị trí đang ghim trên WebGIS (nhãn mới cho điều khiển mới). */
    mo_tren_ban_do: z.string().default('Mở vị trí này trên bản đồ'),
    /** Nhãn ô bật nền ảnh vệ tinh trong cảnh 3D (nhãn mới). */
    nen_ve_tinh: z.string().default('Nền ảnh vệ tinh (cần mạng)'),
    /** Khuôn tooltip khi rê chuột: `{v}` = số đã định dạng kiểu VN. */
    tip: z.object({ x: z.string(), y: z.string(), z: z.string() }),
    /** Nhãn nguồn ô: bảng đầy đủ và nhãn ngắn khi rê chuột. */
    nguon_o: z.object({
      uav: z.string(),
      do_sau: z.string(),
      noi_suy: z.string(),
      khong: z.string(),
      tip_uav: z.string(),
      tip_do_sau: z.string(),
      tip_noi_suy: z.string(),
    }),
    /** Nhãn bộ chọn thời điểm trong ngày (dùng preset `cong-trinh-3d.json → thoi_diem`). */
    thoi_diem: z.string(),
    /** Nhãn lựa chọn "ánh sáng gốc" — đúng cách chiếu sáng cố định của `terrain3D()`. */
    thoi_diem_goc: z.string(),
    /** Nhãn nhóm góc nhìn đặt sẵn. */
    goc_nhin: z.string(),
    /** Nhãn nút chụp ảnh 4K. */
    chup_4k: z.string(),
    /** Nhãn nút ẩn/hiện khung điều khiển (nguyên văn `title` của bản gốc). */
    an_khung: z.string(),
    hien_khung: z.string(),
    /** Nhãn ô chọn bộ địa hình cho trình đọc màn hình. */
    chon_bo: z.string(),
    /** Nhãn ô chọn thời điểm cho trình đọc màn hình. */
    chon_thoi_diem: z.string(),
    /** Nhãn thanh trượt mực nước cho trình đọc màn hình (nguyên văn `aria-label` bản gốc). */
    chon_muc_nuoc: z.string(),
    /** Nhãn thông báo đang dựng lưới (nguyên văn `#tStat`). */
    dang_dung_luoi: z.string(),
    /** Nhãn "Lớp màu" của hai nút Ảnh màu / Cao độ (nguyên văn bản gốc). */
    lop_mau: z.string(),
    mat_cat: MatCatNhan,
  }),
});

export type DiaHinhT = z.infer<typeof DiaHinhSchema>;
export type MatCatNhanT = z.infer<typeof MatCatNhan>;
export type BoDiaHinhT = z.infer<typeof BoDiaHinh>;
