/**
 * Nội suy tuyến tính trên bảng Z–F–V và các phép tra cứu dẫn xuất.
 *
 * NGUỒN GỐC: chép nguyên thuật toán từ khối HTSIM trong
 * `website/HoaTrung-Twin_DiaHinh.html` (xem `legacy-engine.cjs`).
 *
 * QUY ƯỚC BẢO TOÀN (bắt buộc, xem CLAUDE.md §3.1):
 *   - Ngoại suy trên đỉnh bảng: F giữ không đổi, V cộng tuyến tính theo F cuối.
 *   - Dưới đáy bảng: area trả F[0], vol trả 0, zOf trả Z[0].
 *   - KHÔNG làm tròn, KHÔNG kẹp giá trị, KHÔNG "sửa" bất thường của bảng gốc.
 *
 * Thứ tự phép tính được giữ đúng như bản gốc để sai số đối chiếu bằng 0.
 */

import type { SimParams, ZfvTable } from "./types";

/** Hằng số trọng trường dùng trong toàn bộ động cơ (m/s²). */
export const G = 9.81;

/**
 * Nội suy tuyến tính `x` trong bảng (X, Y).
 * Trả `Y[0]` khi x ≤ X[0]; trả `null` khi x vượt quá đỉnh bảng.
 * Bản gốc dùng đúng dạng này — kể cả việc KHÔNG nội suy ngoại suy.
 */
export function ip(x: number, X: number[], Y: number[]): number | null {
  const n = X.length;
  if (x <= X[0]) return Y[0];
  for (let i = 1; i < n; i++) {
    if (x <= X[i]) {
      return Y[i - 1] + ((Y[i] - Y[i - 1]) * (x - X[i - 1])) / (X[i] - X[i - 1]);
    }
  }
  return null;
}

/** Diện tích mặt hồ tại cao trình Z (m²). */
export function area(Z: number, p: Pick<SimParams, "zfv">): number {
  const t: ZfvTable = p.zfv;
  const n = t.Z.length;
  if (Z <= t.Z[0]) return t.F[0] * 1e6;
  const v = ip(Z, t.Z, t.F);
  return (v === null ? t.F[n - 1] : v) * 1e6;
}

/** Dung tích hồ tại cao trình Z (m³). */
export function vol(Z: number, p: Pick<SimParams, "zfv">): number {
  const t = p.zfv;
  const n = t.Z.length;
  if (Z <= t.Z[0]) return 0;
  // Tra V theo trục Z. Trên đỉnh bảng: cộng tuyến tính với F cuối cùng.
  const v = ip(Z, t.Z, t.V);
  return v === null
    ? (t.V[n - 1] + t.F[n - 1] * (Z - t.Z[n - 1])) * 1e6
    : v * 1e6;
}

/** Cao trình mặt nước ứng với dung tích W (m³). */
export function zOf(W: number, p: Pick<SimParams, "zfv">): number {
  const t = p.zfv;
  const n = t.Z.length;
  const w = W / 1e6;
  if (w <= 0) return t.Z[0];
  const z = ip(w, t.V, t.Z);
  return z === null ? t.Z[n - 1] + (w - t.V[n - 1]) / t.F[n - 1] : z;
}

/**
 * Lưu lượng xả tràn tự do theo công thức đập tràn đỉnh rộng:
 *   Q = m · B · √(2g) · H^1.5   với H = Z − Z_ngưỡng
 */
export function qTran(Z: number, p: Pick<SimParams, "sill" | "m" | "B">): number {
  const h = Z - p.sill;
  return h > 0 ? p.m * p.B * Math.sqrt(2 * G) * Math.pow(h, 1.5) : 0;
}

/**
 * Phân bố mưa thiết kế 72 giờ.
 *
 * Trọng số dạng tam giác không đối xứng: 40 bước tăng (nửa đầu),
 * 32 bước giảm (nửa sau), mỗi trọng số bình phương rồi chuẩn hoá về tổng P.
 * Đây là hàm gốc `design(P)` — dùng cho cả mưa thiết kế và mưa ERA5.
 */
export function design(P: number): number[] {
  const w: number[] = [];
  let s = 0;
  for (let i = 0; i < 72; i++) {
    const x = i < 40 ? (i + 0.5) / 40 : (72 - i - 0.5) / 32;
    w.push(x * x);
    s += x * x;
  }
  return w.map((v) => (P * v) / s);
}
