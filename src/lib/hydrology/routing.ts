/**
 * Mô phỏng điều tiết lũ hồ chứa — chép nguyên thuật toán `run`, `qHyd` và `month`
 * từ khối HTSIM của bản gốc (`legacy-engine.cjs`).
 *
 * PHƯƠNG TRÌNH CÂN BẰNG NƯỚC (dạng hiện, bước thời gian dt cố định):
 *
 *     W(k+1) = W(k) + [ Q_đến(k) − Q_tràn(k) − Q_cống(k) ] · dt
 *
 * với Q_tràn từ quan hệ thủy lực tràn đỉnh rộng và Q_cống là hằng số khi cống
 * mở và mực nước vượt ngưỡng cống.
 *
 * THỨ TỰ PHÉP TÍNH giữ đúng bản gốc để sai số đối chiếu bằng 0:
 *   1. Z = zOf(W) → A = area(Z)
 *   2. nguồn đến: lũ thiết kế (`p.qin`) hoặc mưa – dòng chảy tuyến tính (hồ chứa tuyến tính)
 *   3. Q_tràn tại Z hiện tại; Q_cống nếu mở và Z > z_ngưỡng_cống
 *   4. cập nhật W, cộng dồn Vin/Vout
 *   5. Z sau bước, cập nhật các cực trị
 */

import { area, ip, qTran, vol, zOf } from "./interpolation";
import type { Hydrograph, RunResult, SimParams } from "./types";

/**
 * Lưu lượng đến từ đường quá trình lũ, nội suy theo thời gian.
 * Sau đỉnh cuối: giảm tuyến tính về 0 trong một khoảng dT.
 */
export function qHyd(th: number, p: Pick<SimParams, "qin" | "kq">): number {
  const qin = p.qin as Hydrograph;
  const T = qin.T;
  const Q = qin.Q;
  const n = T.length;
  const dT = n > 1 ? T[n - 1] - T[n - 2] : 1;
  if (th < T[0] || th > T[n - 1] + dT) return 0;
  const v = th <= T[n - 1] ? (ip(th, T, Q) as number) : Q[n - 1] * (1 - (th - T[n - 1]) / dT);
  return v * (p.kq || 1);
}

/**
 * Chạy mô hình điều tiết.
 *
 * @param rain  Chuỗi mưa theo bước `stepH` giờ (rỗng nếu dùng `p.qin`).
 * @param stepH Bước thời gian của chuỗi mưa (giờ).
 * @param Zi    Cao trình khởi đầu (m).
 * @param p     Tham số mô hình.
 */
export function run(rain: number[], stepH: number, Zi: number, p: SimParams): RunResult {
  const n = Math.round((p.hours * 3600) / p.dt);
  const dt = p.dt;
  let W = vol(Zi, p);
  let Qr = 0;
  // Hệ số san mũ của bể tuyến tính (thời gian trễ K giờ).
  const c = 1 - Math.exp(-dt / (p.K * 3600));

  const out: RunResult = {
    t: [],
    Z: [],
    Qin: [],
    Qt: [],
    Qc: [],
    R: [],
    Zmax: Zi,
    tmax: 0,
    Qtmax: 0,
    Qinmax: 0,
    Vin: 0,
    Vout: 0,
    over: false,
  };

  let Zmax = Zi;
  let tmax = 0;
  let Qtmax = 0;
  let Qinmax = 0;
  let Vin = 0;
  let Vout = 0;

  for (let k = 0; k < n; k++) {
    const th = (k * dt) / 3600;
    let Z = zOf(W, p);
    const A = area(Z, p);
    let qin: number;
    let r = 0;

    if (p.qin) {
      qin = qHyd(th, p);
    } else {
      const idx = Math.floor(th / stepH + 1e-9);
      r = (idx < rain.length ? rain[idx] : 0) / stepH;
      // Phần diện tích lưu vực chưa ngập (km² → m²).
      const Fc = Math.max(p.Flv * 1e6 - A, 0);
      // Dòng chảy mặt trễ hoá: Qr tiến dần tới alpha·r·Fc (mm/h → m³/s).
      Qr += (((p.alpha * r) / 3.6e6) * Fc - Qr) * c;
      // Lưu lượng đến = dòng chảy trễ + mưa rơi trực tiếp trên mặt hồ.
      qin = Qr + (r / 3.6e6) * A;
    }

    const qt = qTran(Z, p);
    const qc = p.congOpen && Z > p.zc ? p.Qc : 0;

    W = Math.max(0, W + (qin - qt - qc) * dt);
    Vin += qin * dt;
    Vout += (qt + qc) * dt;

    Z = zOf(W, p);
    if (Z > Zmax) {
      Zmax = Z;
      tmax = th + dt / 3600;
    }
    if (qt > Qtmax) Qtmax = qt;
    if (qin > Qinmax) Qinmax = qin;

    if (k % 3 === 0) {
      out.t.push(th);
      out.Z.push(Z);
      out.Qin.push(qin);
      out.Qt.push(qt);
      out.Qc.push(qc);
      out.R.push(r);
    }
  }

  out.Zmax = Zmax;
  out.tmax = tmax;
  out.Qtmax = Qtmax;
  out.Qinmax = Qinmax;
  out.Vin = Vin;
  out.Vout = Vout;
  out.over = Zmax > p.zfv.Z[p.zfv.Z.length - 1];
  return out;
}
