/**
 * routing.ts — mô phỏng điều tiết lũ qua tràn tự do, port nguyên văn `sim()`.
 *
 * Nguồn: `reference/js/07-flood-routing-sim.js` (hàm `lin()` và `sim()`).
 * Thuật toán (CLAUDE.md §3.7, không được đổi):
 *
 *   V0 = V(ZBT) theo bảng Z~F~V;            dt = 30 s;  n = round(tend·3600/dt)
 *   qo(z) = z > ZBT ? M·B·√(2·9,81)·(z−ZBT)^1,5 : 0
 *   lặp k = 0..n:
 *     t  = k·dt/3600
 *     z  = Z(V)                  (lin ngoại suy hai đầu)
 *     qi = Q(t)
 *     q  = qo(z)
 *     ghi (t, qi, q, z)
 *     z2  = Z(V + (qi−q)·dt/2)
 *     qi2 = Q(t + dt/7200)
 *     V  += (qi2 − qo(z2))·dt
 *
 * `lin()` KẸP bằng điểm đầu khi `x ≤ xs[0]`, chỉ NGOẠI SUY ở đầu trên theo 2 điểm cuối
 * (mã + docstring cùng mô tả một hành vi; `interp()` của `zfv.ts` cũng vậy).
 */
import type { FloodHydrograph, FloodSimResult, ZfvTable } from './types.ts';

/**
 * Nội suy/ngoại suy tuyến tính — nguyên văn `lin()` của bản gốc.
 * Nhánh cuối (x > xs[cuối]) là NGOẠI SUY theo 2 điểm cuối; nhánh đầu (x ≤ xs[0]) kẹp bằng ys[0].
 */
export function lin(xs: ReadonlyArray<number>, ys: ReadonlyArray<number>, x: number): number {
  if (x <= (xs[0] as number)) return ys[0] as number;
  for (let i = 1; i < xs.length; i++) {
    if (x <= (xs[i] as number)) {
      return (
        (ys[i - 1] as number) +
        (((ys[i] as number) - (ys[i - 1] as number)) * (x - (xs[i - 1] as number))) / ((xs[i] as number) - (xs[i - 1] as number))
      );
    }
  }
  const n = xs.length;
  return (
    (ys[n - 1] as number) +
    (((ys[n - 1] as number) - (ys[n - 2] as number)) * (x - (xs[n - 1] as number))) / ((xs[n - 1] as number) - (xs[n - 2] as number))
  );
}

/** Tham số mô phỏng. Mặc định lấy từ `content/mo-phong-lu.json → tham_so`. */
export interface RoutingParams {
  /** Cao trình ngưỡng tràn (m). */
  zbt: number;
  /** Bề rộng tràn (m). */
  B: number;
  /** Hệ số lưu lượng. D2: 0,385 cho cả mô phỏng lũ và cảnh 3D. */
  m: number;
  /** Gia tốc trọng trường (9,81). */
  g: number;
  /** Bước thời gian (30 s). */
  dt: number;
}

/** Tham số mặc định của bản gốc (`flood_sim`: ZBT 41,10; B 40; M 0,385; dt 30 s; g 9,81). */
export const DEFAULT_ROUTING: RoutingParams = { zbt: 41.1, B: 40, m: 0.385, g: 9.81, dt: 30 };

/** qo(z) của bản gốc: 0 khi z ≤ ngưỡng, ngược lại m·B·√(2g)·(z−ngưỡng)^1,5. */
export function outletFlow(z: number, p: RoutingParams): number {
  return z > p.zbt ? p.m * p.B * Math.sqrt(2 * p.g) * Math.pow(z - p.zbt, 1.5) : 0;
}

/**
 * Mô phỏng một trận lũ — port NGUYÊN VĂN `sim()`. `h` là đường quá trình đến
 * `[[giờ, Q]]`, `tab` là bảng Z~F~V (mảng `[Z, F, V_10⁶]`).
 */
export function simulateFlood(h: FloodHydrograph, tab: ZfvTable, p: RoutingParams = DEFAULT_ROUTING): FloodSimResult {
  const zs = tab.map((r) => r[0]);
  const vs = tab.map((r) => r[2] * 1e6);
  const T = h.map((pt) => pt[0]);
  const Q = h.map((pt) => pt[1]);
  const tend = T[T.length - 1] as number;
  const dt = p.dt;
  const n = Math.round((tend * 3600) / dt);
  const v0 = lin(zs, vs, p.zbt);
  const tOut = new Float64Array(n + 1);
  const qiOut = new Float64Array(n + 1);
  const qoOut = new Float64Array(n + 1);
  const zOut = new Float64Array(n + 1);
  let v = v0;
  for (let k = 0; k <= n; k++) {
    const t = (k * dt) / 3600;
    const z = lin(vs, zs, v);
    const qi = lin(T, Q, t);
    const q = outletFlow(z, p);
    tOut[k] = t;
    qiOut[k] = qi;
    qoOut[k] = q;
    zOut[k] = z;
    const z2 = lin(vs, zs, v + ((qi - q) * dt) / 2);
    const qi2 = lin(T, Q, t + dt / 7200);
    v += (qi2 - outletFlow(z2, p)) * dt;
  }
  const iQi = argMax(qiOut);
  const iQo = argMax(qoOut);
  const iZ = argMax(zOut);
  return { t: tOut, qi: qiOut, qo: qoOut, z: zOut, iQi, iQo, iZ, tend };
}

/** Chỉ số phần tử lớn nhất (phần tử bằng nhau: giữ chỉ số đầu, y bản gốc `<`). */
export function argMax(a: ArrayLike<number>): number {
  let b = 0;
  for (let i = 1; i < a.length; i++) if ((a[i] as number) > (a[b] as number)) b = i;
  return b;
}
