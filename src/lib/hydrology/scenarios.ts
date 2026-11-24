/**
 * Cân bằng nước tháng và thư viện kịch bản (surrogate model).
 *
 * Chép nguyên thuật toán `month`, `grid`, `library`, `surrogate`, `rmse`
 * từ khối HTSIM của bản gốc.
 *
 * MÔ HÌNH CÂN BẰNG NƯỚC THÁNG (P=85%):
 *   need  = W_nông nghiệp[m] + (Q_sinh hoạt + Q_công nghiệp)·số ngày
 *   loss  = bốc hơi gia tăng (mm → 10⁶ m³) + thấm 1 % dung tích bình quân
 *   avail = V + W_đến − loss − V_chết
 *   cap   = min(need, avail), không âm
 *   V_new = V + W_đến − loss − cap;  tràn nếu vượt V(MNDBT); không cấp dưới MNC
 */

import { area, design, vol, zOf } from "./interpolation";
import { run } from "./routing";
import type { MonthParams, MonthResult, ScenarioLibrary, SimParams } from "./types";

const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/**
 * Cân bằng nước 12 tháng liên tiếp, bắt đầu từ tháng `m0` (0 = tháng 1).
 *
 * @param Zs  Cao trình mực nước đầu kỳ (m).
 * @param m0  Tháng bắt đầu (0-based).
 * @param p   Tham số mô hình.
 * @param b   Tham số cân bằng nước.
 */
export function month(
  Zs: number,
  m0: number,
  p: Pick<SimParams, "zfv" | "MNC" | "MNDBT">,
  b: MonthParams,
): MonthResult {
  const Vd = vol(p.MNC, p) / 1e6;
  const Vmax = vol(p.MNDBT, p) / 1e6;
  let V = vol(Zs, p) / 1e6;
  const rows: MonthResult["rows"] = [];
  let thieu = 0;

  for (let i = 0; i < 12; i++) {
    const m = (m0 + i) % 12;
    const days = DAYS_IN_MONTH[m];
    const F = area(zOf(V * 1e6, p), p) / 1e6;
    // Nhu cầu = nông nghiệp (triệu m³) + sinh hoạt & công nghiệp quy đổi.
    const need = b.NN[m] + ((b.SH + b.CN) * days * 86400) / 1e6;
    // Tổn thất = bốc hơi gia tăng trên mặt hồ + thấm 1 % dung tích.
    const loss = (b.BH[m] / 1000) * F + 0.01 * V;
    const avail = V + b.W[m] - loss - Vd;
    const cap = Math.max(0, Math.min(need, avail));

    let Vn = V + b.W[m] - loss - cap;
    let spill = 0;
    if (Vn > Vmax) {
      spill = Vn - Vmax;
      Vn = Vmax;
    }
    if (Vn < Vd) Vn = Vd;

    const sh = need - cap;
    thieu += sh;
    rows.push({ m: m + 1, W: b.W[m], need, loss, cap, thieu: sh, spill, Z: zOf(Vn * 1e6, p), V: Vn });
    V = Vn;
  }

  return { rows, thieu };
}

/** Lưới kịch bản: P = 0…700 mm bước 50, Z₀ = MNDBT−5 … MNDBT. */
export function grid(p: Pick<SimParams, "MNDBT">): { GP: number[]; GZ: number[] } {
  const GP: number[] = [];
  const GZ: number[] = [];
  for (let i = 0; i <= 14; i++) GP.push(i * 50);
  [-5, -4, -3, -2, -1, -0.5, 0].forEach((d) => {
    // toFixed(2) giữ đúng hành vi bản gốc (tránh sai số dấu phẩy động).
    GZ.push(Number((p.MNDBT + d).toFixed(2)));
  });
  return { GP, GZ };
}

/**
 * Dựng thư viện kịch bản (chạy mô hình vật lý cho toàn lưới P × Z₀).
 * Một mô hình thay thế (surrogate) giúp trả kết quả tức thời trên UI.
 */
export function library(p: SimParams): ScenarioLibrary {
  const t0 = Date.now();
  const G = grid(p);
  const L = G.GZ.map((z) => G.GP.map((P) => run(design(P), 1, z, p).Zmax));
  return { P: G.GP, Z: G.GZ, L, ms: Date.now() - t0 };
}

/**
 * Nội suy song tuyến tính trên thư viện; `ood` báo giá trị nằm ngoài miền dựng.
 */
export function surrogate(
  lib: ScenarioLibrary,
  P: number,
  Z: number,
): { z: number; ood: boolean } {
  const nP = lib.P.length;
  const nZ = lib.Z.length;
  const oo = P < lib.P[0] || P > lib.P[nP - 1] || Z < lib.Z[0] || Z > lib.Z[nZ - 1];
  const Pc = Math.min(Math.max(P, lib.P[0]), lib.P[nP - 1]);
  const Zc = Math.min(Math.max(Z, lib.Z[0]), lib.Z[nZ - 1]);
  let i = 0;
  let j = 0;
  while (i < nP - 2 && Pc > lib.P[i + 1]) i++;
  while (j < nZ - 2 && Zc > lib.Z[j + 1]) j++;
  const a = (Pc - lib.P[i]) / (lib.P[i + 1] - lib.P[i]);
  const b = (Zc - lib.Z[j]) / (lib.Z[j + 1] - lib.Z[j]);
  return {
    z:
      (1 - a) * (1 - b) * lib.L[j][i] +
      a * (1 - b) * lib.L[j][i + 1] +
      (1 - a) * b * lib.L[j + 1][i] +
      a * b * lib.L[j + 1][i + 1],
    ood: oo,
  };
}

/**
 * RMSE giữa surrogate và mô hình vật lý trên `nTest` điểm ngẫu nhiên.
 * Bộ sinh số giả ngẫu nhiên (Lehmer) cố định hạt giống 7 — tái lập được.
 */
export function rmse(lib: ScenarioLibrary, p: SimParams, nTest: number): number {
  let s = 0;
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let k = 0; k < nTest; k++) {
    const P = rnd() * 700;
    const Z = lib.Z[0] + rnd() * (lib.Z[lib.Z.length - 1] - lib.Z[0]);
    const d = surrogate(lib, P, Z).z - run(design(P), 1, Z, p).Zmax;
    s += d * d;
  }
  return Math.sqrt(s / nTest);
}
