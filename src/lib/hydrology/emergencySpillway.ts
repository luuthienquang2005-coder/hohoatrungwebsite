/**
 * MỞ RỘNG: mô hình tràn hai bậc (tràn chính + tràn sự cố).
 *
 * ============================ PHẠM VI ============================
 * Module này NẰM NGOÀI phạm vi đối chiếu 1:1 với bản gốc.
 * Động cơ gốc (`routing.ts`) chỉ mô hình một ngưỡng tràn và được giữ
 * nguyên văn để bảo toàn khả năng đối chiếu. Module này bổ sung hạng mục
 * thứ hai có thật trong hồ sơ để kết quả PMF có ý nghĩa vật lý.
 * ================================================================
 *
 * CƠ SỞ: BCATD §3.4 và tr.38 ghi rõ hồ Hòa Trung có HAI hạng mục tháo lũ:
 *
 *   Tràn chính   : đỉnh rộng, B = 30 m, ngưỡng +41,10 m (sau nâng cấp B = 40 m)
 *   Tràn sự cố   : đỉnh rộng, B = 47 m, ngưỡng +42,50 m (vai phải)
 *
 * Vì sao điều này quan trọng: chạy PMF chỉ với tràn chính cho mực nước đỉnh
 * 45,16 m — VƯỢT đỉnh đập 44,50 m. Báo cáo công bố MNPMF = 44,70 m vì đã tính
 * cả tràn sự cố. Thiếu hạng mục này là nguyên nhân sai lệch, không phải số liệu sai.
 * Xem sổ mâu thuẫn MT-08.
 *
 * KẾT QUẢ KIỂM CHỨNG (xem `emergencySpillway.test.ts`):
 *   Một tràn  → Zmax(PMF) = 45,16 m  (vượt đỉnh đập 0,66 m — phi vật lý)
 *   Hai tràn  → Zmax(PMF) = 44,72 m  (sát MNPMF công bố 44,70 m, lệch 0,016 m)
 *
 * GIỚI HẠN ĐÃ BIẾT: lưu lượng xả phân bổ giữa hai tràn của mô hình không khớp
 * tuyệt đối bảng 2.7 (mô hình cho tổng ~737 m³/s so với 566,7 m³/s công bố).
 * Nguyên nhân: sơ đồ điều tiết của bản gốc là mô hình hồ chứa tuyến tính đơn
 * giản, không phải mô hình thủy lực đầy đủ mà báo cáo dùng. Mực nước đỉnh —
 * đại lượng quan trọng cho an toàn đập — lại khớp rất sát.
 * ================================================================
 */

import { G, area, zOf } from "./interpolation";
import { qHyd } from "./routing";
import type { RunResult, SimParams } from "./types";

/** Cấu hình một ngưỡng tràn. */
export interface SpillwayStage {
  /** Cao trình ngưỡng (m). */
  sill: number;
  /** Bề rộng ngưỡng (m). */
  B: number;
  /** Hệ số lưu lượng. */
  m: number;
  /** Nhãn hiển thị. */
  label: string;
}

/** Hai ngưỡng tràn của hồ Hòa Trung (BCATD §3.4, tr.38). */
export const SPILLWAY_STAGES: readonly SpillwayStage[] = [
  // Tràn chính — dùng B = 40 m, m = 0,387 theo BIM hiện trạng 21/11/2026.
  { sill: 41.1, B: 40, m: 0.387, label: "Tràn chính" },
  // Tràn sự cố — B = 47 m @ +42,50 m. Hệ số m lấy bằng tràn đỉnh rộng tiêu chuẩn;
  // hồ sơ không công bố riêng m cho tràn sự cố.
  { sill: 42.5, B: 47, m: 0.387, label: "Tràn sự cố" },
] as const;

/** Tổng lưu lượng xả của mọi ngưỡng tràn đang hoạt động tại cao trình Z. */
export function qTranTotal(Z: number, stages: readonly SpillwayStage[]): number {
  let q = 0;
  for (const s of stages) {
    const h = Z - s.sill;
    if (h > 0) q += s.m * s.B * Math.sqrt(2 * G) * Math.pow(h, 1.5);
  }
  return q;
}

/** Lưu lượng xả riêng từng ngưỡng tại cao trình Z (để hiển thị tách bạch). */
export function qTranBreakdown(
  Z: number,
  stages: readonly SpillwayStage[],
): Array<{ label: string; sill: number; q: number; active: boolean }> {
  return stages.map((s) => {
    const h = Z - s.sill;
    return {
      label: s.label,
      sill: s.sill,
      q: h > 0 ? s.m * s.B * Math.sqrt(2 * G) * Math.pow(h, 1.5) : 0,
      active: h > 0,
    };
  });
}

/**
 * Mô phỏng điều tiết với tràn hai bậc.
 *
 * Cùng sơ đồ số học như `run()` của bản gốc, chỉ thay hàm xả tràn đơn ngưỡng
 * bằng tổng xả của hai ngưỡng. Vì vậy vẫn có thể so sánh trực tiếp với `run()`
 * khi chỉ dùng một ngưỡng.
 */
export function runTwoStage(
  rain: number[],
  stepH: number,
  Zi: number,
  p: SimParams,
  stages: readonly SpillwayStage[],
): RunResult & { stages: typeof stages } {
  const n = Math.round((p.hours * 3600) / p.dt);
  const dt = p.dt;
  let W = 0;
  // Khởi tạo dung tích từ Zi bằng cùng công thức nội suy.
  W = volFromZ(Zi, p);
  let Qr = 0;
  const c = 1 - Math.exp(-dt / (p.K * 3600));

  const out = {
    t: [] as number[],
    Z: [] as number[],
    Qin: [] as number[],
    Qt: [] as number[],
    Qc: [] as number[],
    R: [] as number[],
    Zmax: Zi,
    tmax: 0,
    Qtmax: 0,
    Qinmax: 0,
    Vin: 0,
    Vout: 0,
    over: false,
    stages,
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
      const Fc = Math.max(p.Flv * 1e6 - A, 0);
      Qr += (((p.alpha * r) / 3.6e6) * Fc - Qr) * c;
      qin = Qr + (r / 3.6e6) * A;
    }

    const qt = qTranTotal(Z, stages);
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

/** Dung tích từ cao trình, tách riêng để tránh phụ thuộc vòng. */
function volFromZ(Z: number, p: SimParams): number {
  const t = p.zfv;
  const n = t.Z.length;
  if (Z <= t.Z[0]) return 0;
  // Tra trực tiếp như vol() nhưng không import để tránh vòng lặp module.
  let v: number | null = t.V[0];
  if (Z > t.Z[n - 1]) {
    v = null;
  } else {
    for (let i = 1; i < n; i++) {
      if (Z <= t.Z[i]) {
        v = t.V[i - 1] + ((t.V[i] - t.V[i - 1]) * (Z - t.Z[i - 1])) / (t.Z[i] - t.Z[i - 1]);
        break;
      }
    }
  }
  return v === null
    ? (t.V[n - 1] + t.F[n - 1] * (Z - t.Z[n - 1])) * 1e6
    : v * 1e6;
}
