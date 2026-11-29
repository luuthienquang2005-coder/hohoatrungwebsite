/**
 * types.ts — kiểu dữ liệu dùng chung của lõi tính toán.
 *
 * Chỉ mô tả HÌNH DẠNG dữ liệu (khớp `content/` + `public/data/` + schema zod ở `shared/`),
 * không chứa phép tính. Mọi trường số giữ đúng đơn vị của bản gốc.
 */

/** Bảng Z~F~V: mỗi dòng `[Z(m), F(10⁶ m²), V(10⁶ m³)]`, Z tăng dần. */
export type ZfvRow = readonly [number, number, number];
export type ZfvTable = ReadonlyArray<ZfvRow>;

/** Siêu dữ liệu một bộ địa hình (không gồm mảng Z/ho, đọc riêng). */
export interface TerrainMeta {
  id: string;
  ten: string;
  nx: number;
  ny: number;
  dx: number;
  E0: number;
  N0: number;
  /** Mực nước lúc bay (m) — chỉ để so sánh; thuật toán loang KHÔNG dùng làm mặc định. */
  wl_bay: number | null;
  zmin: number;
  zmax: number;
  /** Cao trình giới hạn giữ nước khi loang (D9: KHÔNG phải ngưỡng tràn). */
  cao_trinh_tran: number;
  nhom?: string;
}

/** Lưới địa hình đã giải mã. `Z` và `SRC` cùng kích thước nx·ny, thứ tự hàng-major. */
export interface TerrainGrid {
  nx: number;
  ny: number;
  dx: number;
  E0: number;
  N0: number;
  /** Cao độ (m); `NaN` = ô không có số liệu. */
  Z: Float32Array;
  /** 0 = UAV trên cạn, 1 = đo sâu, 2 = nội suy, 255 = không có số liệu. */
  SRC: Uint8Array;
  /** Bitmask ranh lòng hồ: 1 = trong lòng hồ, 0 = ngoài. */
  HO: Uint8Array;
}

/** Kết quả loang mặt nước. */
export interface FloodResult {
  /** Số ô ngập. */
  cells: number;
  /** Diện tích mặt nước (km²) = cells·dx²/10⁶. */
  F_km2: number;
  /** Dung tích (triệu m³) = Σ(z0−Z)·dx²/10⁶. */
  W_tr_m3: number;
  /** Bitmask ô ngập (dùng cho xuất mặt nạ / mặt cắt). */
  mask: Uint8Array;
}

/** Một cấu kiện BIM (dòng của `bim.els`). */
export type BimEntity = readonly [
  nhom: string,
  category: string,
  family: string,
  type: string,
  ten: string,
  idRevit: number,
  moHinh: string,
];

/** Một mesh của mô hình BIM. `n` là SỐ ĐỈNH (chia 3 ra số tam giác). */
export interface BimMesh {
  g: string;
  m: string;
  c: readonly [number, number, number];
  t: number;
  o: number;
  n: number;
}

/** Tham số dòng chảy qua tràn (thứ tự cột của `bim.flow.st` giữ nguyên như dữ liệu gốc). */
export interface BimFlowParams {
  st: ReadonlyArray<readonly [number, number, number, number, number]>;
  nguong: number;
  z_nguong: number;
  B: number;
  m: number;
  mui_phun_goc: number;
}

/** Bảng Z~F~V hai bộ năm dùng ở màn Điều tiết/Mô phỏng lũ. */
export interface ZfvSets {
  z14: ZfvTable;
  z23: ZfvTable;
}

/** Một trận lũ: danh sách `[giờ, Q m³/s]`. */
export type FloodHydrograph = ReadonlyArray<readonly [number, number]>;

/** Kết quả mô phỏng lũ (mảng song song, độ dài n+1). */
export interface FloodSimResult {
  t: Float64Array;
  qi: Float64Array;
  qo: Float64Array;
  z: Float64Array;
  iQi: number;
  iQo: number;
  iZ: number;
  tend: number;
}

/** Thống kê một năm mực nước (đơn vị m; chỉ số theo ngày trong năm của dữ liệu gốc). */
export interface YearStat {
  y: number;
  max: number | null;
  min: number | null;
  avg: number | null;
  im: number;
  inMin: number;
  n: number;
  len: number;
  partial: boolean;
}

/** Dữ liệu mực nước: `d[k]` là mảng cm của năm `y0+k`; `null` = thiếu. */
export interface WaterLevelData {
  y0: number;
  d: ReadonlyArray<ReadonlyArray<number | null>>;
}
