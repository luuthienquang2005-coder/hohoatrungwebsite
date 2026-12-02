import { z } from 'zod';

/**
 * cong-trinh-3d.json — siêu dữ liệu BIM, tên/màu nhóm, TOD, tham số flow, góc bay, điểm nóng.
 * Nguồn: `core.slim.json → bim`, `hardcoded-constants.json → bim.mau_hang_muc`, `bim.TOD`.
 * Quyết định D2: flow.m hiển thị/tính dùng 0,385 (không phải 0,387 trong core.bim.flow).
 *
 * `bim.meshes` và `bim.els` là siêu dữ liệu của mô hình — chép nguyên văn từ `core.bim`
 * (không phải số mới): `meshes[]` cho biết mỗi khối hình học nằm từ đỉnh nào (o) dài bao nhiêu
 * đỉnh (n), màu vật liệu (c), độ trong suốt (t), tên vật liệu (m), hạng mục (g);
 * `els[]` là bảng cấu kiện `[hạng mục, loại, family, type, tên, ID Revit, mô hình]`.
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

/** Một khối hình học của mô hình — nguyên văn `core.bim.meshes[k]`. */
export const BimMesh = z.object({
  /** Hạng mục: dap | tran | cong | nql | nen. */
  g: z.string(),
  /** Tên vật liệu trong Revit. */
  m: z.string(),
  /** Màu vật liệu RGB 0–255. */
  c: z.tuple([z.number(), z.number(), z.number()]),
  /** Độ trong suốt 0–100 (0 = đặc); gốc đặt `transparent: t>0`, `opacity: 1−t/100`. */
  t: z.number(),
  /** Đỉnh bắt đầu (chỉ số đỉnh, không phải float). */
  o: z.number(),
  /** Số đỉnh của khối. */
  n: z.number(),
});

/** Một dòng bảng cấu kiện — nguyên văn `core.bim.els[e]`. */
export const BimEntity = z.tuple([
  z.string(), // hạng mục
  z.string(), // loại
  z.string(), // family
  z.string(), // type
  z.string(), // tên
  z.number(), // ID Revit
  z.string(), // mô hình
]);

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
    /** 75 khối hình học (thứ tự = thứ tự ghép đỉnh trong `b64`). */
    meshes: z.array(BimMesh),
    /** 1 172 cấu kiện (chỉ số tam giác → cấu kiện qua `eb64`). */
    els: z.array(BimEntity),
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
  /** Nhãn giao diện (nhãn mới cho điều khiển mới — CLAUDE.md §1.7). */
  nhan: z.object({
    tieu_de: z.string(),
    hang_muc: z.string(),
    toan_bo: z.string(),
    huong_nhin: z.string(),
    trinh_dien: z.string(),
    mat_cat: z.string(),
    muc_nuoc_ho: z.string(),
    hien_mat_nuoc: z.string(),
    dia_hinh: z.string(),
    dia_hinh_2023: z.string(),
    dien_tich: z.string(),
    dung_tich: z.string(),
    luu_luong_xa: z.string(),
    /** Chú thích cạnh Q khi hồ dưới ngưỡng tràn: `{z}` = cao trình ngưỡng. */
    duoi_nguong: z.string(),
    xoay_tu_dong: z.string(),
    tham_quan: z.string(),
    dung_tham_quan: z.string(),
    chup_4k: z.string(),
    xem_360: z.string(),
    dung_xem_360: z.string(),
    /** Thanh điều khiển xem 360° (CLAUDE.md §6.2). */
    xem_360_phuong_vi: z.string(),
    xem_360_do_cao: z.string(),
    xem_360_toc_do: z.string(),
    vat_lieu: z.string(),
    cau_kien: z.string(),
    tong_ket: z.string(),
    chon_cau_kien: z.string(),
    bo_chon: z.string(),
    phong_toi: z.string(),
    bang_thuoc_tinh: z.object({
      hang_muc: z.string(),
      loai: z.string(),
      family: z.string(),
      type: z.string(),
      ten: z.string(),
      id_revit: z.string(),
      mo_hinh: z.string(),
      kich_thuoc: z.string(),
      cao_trinh: z.string(),
      tam_xy: z.string(),
    }),
    /** "{a} × {b} m" + ghi chú "(mặt bằng × cao)" của bảng gốc. */
    kich_thuoc_gia_tri: z.string(),
    cao_trinh_gia_tri: z.string(),
    mat_cat_ct: z.object({
      tieu_de: z.string(),
      ve: z.string(),
      dang_chon: z.string(),
      chon_a: z.string(),
      chon_b: z.string(),
      xoa: z.string(),
      doi_chieu: z.string(),
      cat_3d: z.string(),
      xuat_png: z.string(),
      phong_to: z.string(),
      thu_nho: z.string(),
      thu_gon: z.string(),
      dong: z.string(),
      keo_cao: z.string(),
      keo_di: z.string(),
      cuon: z.string(),
      dai: z.string(),
      tu_a: z.string(),
      tu_b: z.string(),
      mat_ground: z.string(),
      muc_nuoc: z.string(),
      /** Trục ngang/dọc của khung vẽ mặt cắt. */
      truc_ngang: z.string(),
      truc_dung: z.string(),
      /** Tooltip con trỏ trong khung mặt cắt. */
      cu_ly: z.string(),
      con_tro: z.string(),
      huong_tc: z.string(),
      huong_dd: z.string(),
      dinh_a: z.string(),
      dinh_b: z.string(),
      khong_co: z.string(),
    }),
    tour: z.object({
      cum: z.string(),
      toan_canh: z.string(),
      n_cau_kien: z.string(),
      n_cau_kien_4: z.string(),
    }),
    hud: z.string(),
    tip: z.object({
      x: z.string(),
      y: z.string(),
      z: z.string(),
      nhom: z.string(),
    }),
    diem_nong_the: z.string(),
    nguon_du_lieu: z.string(),
    ghi_chu: z.string(),
    /** Nhãn hướng nhìn cố định của Revit (giữ nguyên chữ tiếng Anh như bản gốc). */
    huong: z.array(z.object({ khoa: z.string(), nhan: z.string() })),
    /** Nút "3D" về hướng nhìn mặc định. */
    ve_3d: z.string(),
    quay_360: z.string(),
    /** Chữ "B" (Bắc) trên vòng la bàn của ViewCube. */
    huong_bac: z.string(),
    /** Gợi ý khi rê lên ViewCube (thuộc tính `title`). */
    vc_hint: z.string(),
    /** Gợi ý của 4 mũi tên lật. */
    vc_lat: z.object({ up: z.string(), down: z.string(), left: z.string(), right: z.string() }),
    /** Nhãn bật/tắt nhãn điểm nóng trên mô hình. */
    hien_diem_nong: z.string(),
  }),
});

export type CongTrinh3dT = z.infer<typeof CongTrinh3dSchema>;
