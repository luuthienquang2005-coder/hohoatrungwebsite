/**
 * Kiểu dữ liệu dùng chung cho động cơ thủy văn – thủy lực.
 *
 * Mọi tên trường bám sát bản gốc trong `HoaTrung-Twin_DiaHinh.html`
 * để bảo đảm đối chiếu 1:1 (xem legacy-engine.cjs).
 */

/** Bảng quan hệ cao độ – diện tích mặt hồ – dung tích. */
export interface ZfvTable {
  /** Cao trình (m). */
  Z: number[];
  /** Diện tích mặt hồ tại Z, đơn vị 10⁶ m² (triệu m²). */
  F: number[];
  /** Dung tích tại Z, đơn vị 10⁶ m³ (triệu m³). */
  V: number[];
}

/** Đường quá trình lũ đến. */
export interface Hydrograph {
  /** Thời điểm (giờ). */
  T: number[];
  /** Lưu lượng đến (m³/s). */
  Q: number[];
}

/** Tham số mô hình điều tiết hồ. */
export interface SimParams {
  /** Bảng Z–F–V. */
  zfv: ZfvTable;
  /** Cao trình mực nước dâng bình thường (m). */
  MNDBT: number;
  /** Cao trình mực nước chết (m). */
  MNC: number;
  /** Cao trình ngưỡng tràn (m). */
  sill: number;
  /** Bề rộng ngưỡng tràn (m). */
  B: number;
  /** Hệ số lưu lượng tràn (không thứ nguyên). */
  m: number;
  /** Cao trình ngưỡng cống lấy nước (m). */
  zc: number;
  /** Lưu lượng cống khi mở (m³/s). */
  Qc: number;
  /** Diện tích lưu vực (km²). */
  Flv: number;
  /** Hệ số dòng chảy. */
  alpha: number;
  /** Thời gian trễ mưa – dòng chảy (giờ). */
  K: number;
  /** Cống đang mở. */
  congOpen: boolean;
  /** Thời gian mô phỏng (giờ). */
  hours: number;
  /** Bước thời gian (giây). */
  dt: number;
  /** Đường quá trình lũ đến (nếu mô phỏng bằng lũ thiết kế). */
  qin?: Hydrograph;
  /** Hệ số thu phóng lưu lượng. */
  kq?: number;
}

/** Kết quả mô phỏng điều tiết. */
export interface RunResult {
  t: number[];
  Z: number[];
  Qin: number[];
  Qt: number[];
  Qc: number[];
  R: number[];
  Zmax: number;
  tmax: number;
  Qtmax: number;
  Qinmax: number;
  Vin: number;
  Vout: number;
  over: boolean;
}

/** Tham số cân bằng nước tháng. */
export interface MonthParams {
  /** Nhu cầu nông nghiệp theo tháng, 10⁶ m³. */
  NN: number[];
  /** Lượng nước đến theo tháng, 10⁶ m³. */
  W: number[];
  /** Bốc hơi gia tăng theo tháng, mm. */
  BH: number[];
  /** Nhu cầu sinh hoạt (m³/s). */
  SH: number;
  /** Nhu cầu công nghiệp (m³/s quy đổi). */
  CN: number;
}

/** Một dòng cân bằng nước tháng. */
export interface MonthRow {
  m: number;
  W: number;
  need: number;
  loss: number;
  cap: number;
  thieu: number;
  spill: number;
  Z: number;
  V: number;
}

export interface MonthResult {
  rows: MonthRow[];
  thieu: number;
}

/** Thư viện kịch bản (lưới P × Z₀). */
export interface ScenarioLibrary {
  P: number[];
  Z: number[];
  L: number[][];
  ms: number;
}
