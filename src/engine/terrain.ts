/**
 * terrain.ts — giải mã, chiếu sáng, tô màu, lưới, đọc cao độ, mặt cắt của địa hình.
 *
 * Port NGUYÊN VĂN từ `terrain3D()` (`reference/js/03-app-main.js`, dòng 5919–6128 trong file gốc
 * — nay ở `reference/js/03-app-main.js` dòng ~1055–1270 của bản tách):
 *   - `decodeTerrain()`: gzip → Int16 delta theo hàng → Z = (acc−1)/100 + 10, acc = 0 → NaN.
 *   - hillshade: az 315°, alt 45°, sai phân trung tâm; ô thiếu láng giềng = 0,8; biên = 0.
 *   - `paint()`: chế độ Ảnh màu / Cao độ / đồng mức.
 *   - `build()`: lưới theo bước, tam giác chỉ tạo khi cả 3 đỉnh hợp lệ.
 *   - `hAt()`: bilinear 4 ô; một ô NaN → lấy ô gần nhất.
 *   - `probe()`: ray-march bước 1,5·dx + chia đôi 20 lần.
 *   - mặt cắt: `n = min(4000, ceil(L/(dx<1?dx:dx/2)))` trên mọi bộ địa hình, xuất CSV.
 *
 * Module này KHÔNG đụng DOM/THREE: mọi hàm trả dữ liệu thuần (mảng, màu, điểm) để lớp viewer
 * (three/leaflet/canvas) tự dựng. Phép tính, thứ tự và cách làm tròn giữ y bản gốc.
 */
import type { FloodResult, TerrainGrid, TerrainMeta } from './types.ts';

/** Một điểm tô màu của ô lưới (giá trị 0..255, chưa nhân sáng). */
export type Rgb = readonly [number, number, number];

/** Bậc thang màu: `[cao_độ, [r,g,b]]` tăng dần, phần tử đầu `-1e9` và cuối `1e9` làm chặn. */
export type ColorStop = readonly [number, Rgb];

/** Giai đoạn màu độ sâu nước: `[độ_sâu, [r,g,b,a]]`. */
export type WaterStop = readonly [number, readonly [number, number, number, number]];

/* ------------------------------------------------------------------ *
 * 1. Giải mã
 * ------------------------------------------------------------------ */

/**
 * Địa hình đã giải mã từ ba buffer gzip.
 * `zSrc` là byte gốc của `z.gz` (chưa giải nén cần `zBin` là buffer ĐÃ giải nén).
 */
export function decodeTerrain(meta: TerrainMeta, zBin: Uint8Array, srcBin: Uint8Array, hoBin: Uint8Array | null): TerrainGrid {
  const nx = meta.nx;
  const ny = meta.ny;
  const N = nx * ny;
  const Z = new Float32Array(N);
  const b = zBin;
  for (let r = 0; r < ny; r++) {
    let acc = 0;
    for (let c = 0; c < nx; c++) {
      const i = r * nx + c;
      let d = ((b[i] as number) | ((b[N + i] as number) << 8)) as number;
      if (d > 32767) d -= 65536;
      acc = (acc + d) & 65535;
      Z[i] = acc ? (acc - 1) / 100 + 10 : NaN;
    }
  }
  const SRC = new Uint8Array(N);
  for (let i = 0; i < N; i++) SRC[i] = srcBin[i] as number;
  const HO = new Uint8Array(N);
  if (hoBin) {
    for (let i = 0; i < N; i++) HO[i] = ((hoBin[i >> 3] as number) >> (7 - (i & 7))) & 1;
  } else {
    HO.fill(1);
  }
  return { nx, ny, dx: meta.dx, E0: meta.E0, N0: meta.N0, Z, SRC, HO };
}

/* ------------------------------------------------------------------ *
 * 2. Chiếu sáng (hillshade)
 * ------------------------------------------------------------------ */

/**
 * Mảng hillshade `HS` của bản gốc: gradient sai phân trung tâm trên ô liền kề.
 * Ô biên = 0 (mảng khởi tạo 0); ô có láng giềng NaN = 0,8.
 */
export function hillshade(Z: Float32Array, nx: number, ny: number, dx: number, azDeg = 315, altDeg = 45): Float32Array {
  const HS = new Float32Array(nx * ny);
  const az = (azDeg * Math.PI) / 180;
  const al = (altDeg * Math.PI) / 180;
  const lx = Math.sin(az) * Math.cos(al);
  const ly = Math.cos(az) * Math.cos(al);
  const lz = Math.sin(al);
  for (let r = 1; r < ny - 1; r++) {
    for (let c = 1; c < nx - 1; c++) {
      const i = r * nx + c;
      const a = Z[i - 1] as number;
      const b = Z[i + 1] as number;
      const u = Z[i - nx] as number;
      const d = Z[i + nx] as number;
      if (a !== a || b !== b || u !== u || d !== d) {
        HS[i] = 0.8;
        continue;
      }
      const gx = (b - a) / (2 * dx);
      const gy = (u - d) / (2 * dx);
      const n = Math.sqrt(gx * gx + gy * gy + 1);
      HS[i] = Math.max(0, (-gx * lx - gy * ly + lz) / n);
    }
  }
  return HS;
}

/* ------------------------------------------------------------------ *
 * 3. Điểm giống loang nước
 * ------------------------------------------------------------------ */

/**
 * Chỉ số ô hạt giống của bản gốc: ô đo sâu (`src=1`) thấp nhất; nếu không có ô đo sâu
 * (đập 2026) thì gieo mọi ô `HO=1 && Z<z0` (xử lý ở `floodFill`).
 * Trả `-1` nghĩa là "không có ô đo sâu" (noBathy).
 */
export function findSeed(Z: Float32Array, SRC: Uint8Array, HO: Uint8Array): { seed: number; noBathy: boolean } {
  const N = Z.length;
  let seed = -1;
  for (let i = 0; i < N; i++) if (SRC[i] === 1 && (seed < 0 || (Z[i] as number) < (Z[seed] as number))) seed = i;
  const noBathy = seed < 0;
  if (noBathy) {
    for (let i = 0; i < N; i++) {
      if (HO[i] && (Z[i] as number) === (Z[i] as number) && (seed < 0 || (Z[i] as number) < (Z[seed] as number))) seed = i;
    }
  }
  return { seed, noBathy };
}

/* ------------------------------------------------------------------ *
 * 4. Tô màu
 * ------------------------------------------------------------------ */

/** Nội suy bậc thang màu: `z <= s[k][0]` → nội suy giữa `s[k−1]` và `s[k]`; trên đỉnh → màu cuối. */
export function rampColor(z: number, stops: ReadonlyArray<ColorStop>): Rgb {
  for (let k = 1; k < stops.length; k++) {
    const hi = stops[k] as ColorStop;
    if (z <= hi[0]) {
      const lo = stops[k - 1] as ColorStop;
      const t = (z - lo[0]) / (hi[0] - lo[0]);
      const A = lo[1];
      const B = hi[1];
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
    }
  }
  return (stops[stops.length - 1] as ColorStop)[1];
}

/** Màu theo độ sâu nước (`WS` của bản gốc). Trả RGBA, chưa làm tròn. */
export function waterColor(depth: number, stops: ReadonlyArray<WaterStop>): readonly [number, number, number, number] {
  if (depth <= 0) return (stops[0] as WaterStop)[1];
  for (let k = 1; k < stops.length; k++) {
    const hi = stops[k] as WaterStop;
    if (depth <= hi[0]) {
      const lo = stops[k - 1] as WaterStop;
      const t = (depth - lo[0]) / (hi[0] - lo[0]);
      const A = lo[1];
      const B = hi[1];
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t];
    }
  }
  return (stops[stops.length - 1] as WaterStop)[1];
}

/** Thang đáy lòng hồ `BL` của bản gốc (nội suy thủ công giữa 2 màu). */
export function bottomColor(z: number, seedZ: number, wlBay: number): Rgb {
  const t = Math.max(0, Math.min(1, (z - seedZ) / (wlBay - seedZ)));
  return [96 + (158 - 96) * t, 86 + (142 - 86) * t, 70 + (112 - 70) * t];
}

export interface PaintOptions {
  /** `'anh'` = Ảnh màu (RGB thật cho ô trên cạn); `'cao'` = Cao độ. */
  col: 'anh' | 'cao';
  /** Bước đường đồng mức (mét); 0 = tắt. */
  ctr: number;
  /** Thang màu cao độ `HY`. */
  hy: ReadonlyArray<ColorStop>;
  /**
   * Mực nước lúc bay (`wl_bay`) — dùng xác định ô ướt `src=2`.
   * `null` (bộ đập 2026) ⇒ phép so `z < null` luôn sai, đúng như bản gốc.
   */
  wlBay: number | null;
  /** Mực nước đang xem (`st.wl`, mặc định = wl_bay hoặc 36,5) — làm mẫu số thang màu đáy khi `wlBay` null. */
  waterLevel: number;
  /** Cao độ hạt giống (Z[seed]). */
  seedZ: number;
  HS: Float32Array;
  /** Dữ liệu RGB của ảnh trực giao nx·ny·4 (RGBA). Bỏ trống → chỉ dùng thang màu. */
  rgb?: Uint8ClampedArray | Uint8Array | null;
}

/**
 * Tô toàn bộ ô địa hình thành ảnh RGBA nx·ny (giống `paint()` gốc).
 *
 * Quy tắc của bản gốc (thứ tự y hệt):
 *  - `z` NaN → alpha 0.
 *  - ô ướt = `src=1` hoặc (`src=2` và `z < wl_bay`); `wl_bay` null ⇒ chỉ `src=1`.
 *  - chế độ Ảnh màu & `src=0` → RGB thật.
 *  - ô ướt & Ảnh màu → `BL(z)` × (0,62 + 0,5·hs); mẫu số `BL` dùng `wl_bay`, nếu null thì `st.wl`.
 *  - ngược lại → `HY(z)` × (0,5 + 0,6·hs).
 *  - đồng mức: rẽ bậc qua `floor(z/iv)` sang phải/xuống → hệ số 0,42 (đường cái bội 5·iv) / 0,68.
 */
export function paintTerrain(Z: Float32Array, SRC: Uint8Array, nx: number, ny: number, opt: PaintOptions): Uint8ClampedArray {
  const N = nx * ny;
  const out = new Uint8ClampedArray(N * 4);
  const iv = opt.ctr;
  const rgb = opt.rgb ?? null;
  const wlBay = opt.wlBay;
  const blTop = wlBay != null ? wlBay : opt.waterLevel;
  for (let i = 0; i < N; i++) {
    const z = Z[i] as number;
    const o = i * 4;
    if (z !== z) {
      out[o + 3] = 0;
      continue;
    }
    const s = SRC[i] as number;
    const h = opt.HS[i] as number;
    const wet = s === 1 || (s === 2 && wlBay != null && z < wlBay);
    let k: Rgb;
    if (opt.col === 'anh' && s === 0 && rgb) {
      k = [rgb[o] as number, rgb[o + 1] as number, rgb[o + 2] as number] as const;
    } else if (wet && opt.col === 'anh') {
      const base = bottomColor(z, opt.seedZ, blTop);
      const m = 0.62 + 0.5 * h;
      k = [base[0] * m, base[1] * m, base[2] * m] as const;
    } else {
      const base = rampColor(z, opt.hy);
      const m2 = 0.5 + 0.6 * h;
      k = [base[0] * m2, base[1] * m2, base[2] * m2] as const;
    }
    if (iv) {
      const c = i % nx;
      const q = Math.floor(z / iv);
      const e = c < nx - 1 ? (Z[i + 1] as number) : z;
      const f = i + nx < N ? (Z[i + nx] as number) : z;
      if ((e === e && Math.floor(e / iv) !== q) || (f === f && Math.floor(f / iv) !== q)) {
        const lz = Math.floor(Math.max(z, e === e ? e : z, f === f ? f : z) / iv) * iv;
        const w = Math.round(lz) % (iv * 5) === 0 ? 0.42 : 0.68;
        k = [k[0] * w, k[1] * w, k[2] * w] as const;
      }
    }
    out[o] = k[0];
    out[o + 1] = k[1];
    out[o + 2] = k[2];
    out[o + 3] = 255;
  }
  return out;
}

/* ------------------------------------------------------------------ *
 * 5. Loang mặt nước
 * ------------------------------------------------------------------ */

/**
 * Loang mặt nước — port nguyên văn `flood()` của bản gốc.
 *
 * - Hạt giống: ô đo sâu thấp nhất (`findSeed`); nếu không có ô đo sâu (noBathy) → gieo mọi ô
 *   `Z<z0 && (HO || z0 > cao_trinh_tran)`.
 * - BFS 4 láng giềng qua ô `Z<z0 && (HO || z0 > cao_trinh_tran)`.
 * - F = số ô·dx²; W = Σ(z0−Z)·dx².
 *
 * `reuse` cho phép tái dùng mảng mask/queue khi kéo thanh trượt (tránh cấp phát 2,3 triệu ô mỗi lần).
 * Trả về mask (cùng mảng nếu reuse) và F/W. Gọi lại nhiều lần: `mask` được ghi đè hoàn toàn.
 */
export function floodFill(grid: TerrainGrid, z0: number, caoTrinhTran: number, seedInfo?: { seed: number; noBathy: boolean }, reuse?: { mask: Uint8Array; queue: Int32Array }): FloodResult {
  const { nx, Z, HO, dx } = grid;
  const N = nx * grid.ny;
  const si = seedInfo ?? findSeed(Z, grid.SRC, HO);
  const mask = reuse?.mask ?? new Uint8Array(N);
  const qq = reuse?.queue ?? new Int32Array(N);
  mask.fill(0);
  let h = 0;
  let t = 0;
  let F = 0;
  let V = 0;
  if (si.noBathy) {
    for (let i0 = 0; i0 < N; i0++) {
      const zz = Z[i0] as number;
      if (zz === zz && zz < z0 && (HO[i0] || z0 > caoTrinhTran)) {
        mask[i0] = 1;
        qq[t++] = i0;
      }
    }
  } else if ((Z[si.seed] as number) < z0) {
    qq[t++] = si.seed;
    mask[si.seed] = 1;
  }
  while (h < t) {
    const i = qq[h++] as number;
    const c = i % nx;
    F++;
    V += z0 - (Z[i] as number);
    const nb0 = c > 0 ? i - 1 : -1;
    const nb1 = c < nx - 1 ? i + 1 : -1;
    const nb2 = i - nx;
    const nb3 = i + nx;
    const nb = [nb0, nb1, nb2, nb3];
    for (let k = 0; k < 4; k++) {
      const q = nb[k] as number;
      if (q < 0 || q >= N || mask[q]) continue;
      const zq = Z[q] as number;
      if (zq === zq && zq < z0 && (HO[q] || z0 > caoTrinhTran)) {
        mask[q] = 1;
        qq[t++] = q;
      }
    }
  }
  return { cells: t, F_km2: (F * dx * dx) / 1e6, W_tr_m3: (V * dx * dx) / 1e6, mask };
}

/* ------------------------------------------------------------------ *
 * 6. Lưới 3D
 * ------------------------------------------------------------------ */

export interface TerrainMeshData {
  /** Toạ độ đỉnh theo toạ độ cục bộ (đã trừ tâm bộ tham chiếu). */
  position: Float32Array;
  uv: Float32Array;
  index: Uint32Array;
  /** Đỉnh 1 = hợp lệ, 0 = NaN (đặt z = zmin). */
  ok: Uint8Array;
  mx: number;
  my: number;
}

/**
 * Dựng lưới theo bước `step` (1 hoặc 2 ô), trừ tâm `Ec, Nc` của bộ tham chiếu.
 * Tam giác chỉ tạo khi cả 3 đỉnh hợp lệ; đỉnh không hợp lệ đặt `z = zmin`.
 */
export function buildTerrainMesh(grid: TerrainGrid, step: number, zmin: number, Ec: number, Nc: number): TerrainMeshData {
  const { nx, ny, dx, E0, N0, Z } = grid;
  const s = step;
  const mx = Math.floor((nx - 1) / s) + 1;
  const my = Math.floor((ny - 1) / s) + 1;
  const M = mx * my;
  const position = new Float32Array(M * 3);
  const uv = new Float32Array(M * 2);
  const ok = new Uint8Array(M);
  for (let j = 0; j < my; j++) {
    for (let c = 0; c < mx; c++) {
      const k = j * mx + c;
      const i = j * s * nx + c * s;
      const z = Z[i] as number;
      ok[k] = z === z ? 1 : 0;
      position[k * 3] = E0 + c * s * dx - Ec;
      position[k * 3 + 1] = N0 - j * s * dx - Nc;
      position[k * 3 + 2] = z === z ? z : zmin;
      uv[k * 2] = (c * s + 0.5) / nx;
      uv[k * 2 + 1] = 1 - (j * s + 0.5) / ny;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < my - 1; j++) {
    for (let c = 0; c < mx - 1; c++) {
      const a = j * mx + c;
      const b = a + 1;
      const d = a + mx;
      const e = d + 1;
      if (ok[a] && ok[d] && ok[b]) idx.push(a, d, b);
      if (ok[b] && ok[d] && ok[e]) idx.push(b, d, e);
    }
  }
  return { position, uv, index: new Uint32Array(idx), ok, mx, my };
}

/* ------------------------------------------------------------------ *
 * 7. Đọc cao độ
 * ------------------------------------------------------------------ */

/**
 * Cao độ bilinear tại toạ độ lưới `(c, r)` (không phải toạ độ thực).
 * Nếu một trong 4 ô NaN → lấy ô gần nhất (`Math.round`), y bản gốc `hAt()`.
 * Trả `NaN` khi chỉ số ngoài lưới.
 */
export function sampleGridBilinear(Z: Float32Array, nx: number, ny: number, c: number, r: number): number {
  const c0 = Math.floor(c);
  const r0 = Math.floor(r);
  if (c0 < 0 || r0 < 0 || c0 >= nx - 1 || r0 >= ny - 1) return NaN;
  const i = r0 * nx + c0;
  const a = Z[i] as number;
  const b = Z[i + 1] as number;
  const d = Z[i + nx] as number;
  const e = Z[i + nx + 1] as number;
  if (a !== a || b !== b || d !== d || e !== e) {
    const q = Z[Math.round(r) * nx + Math.round(c)];
    return q as number;
  }
  const u = c - c0;
  const v = r - r0;
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + d * (1 - u) * v + e * u * v;
}

/** Cao độ tại toạ độ thực E, N (bộ địa hình cho trước), y `zAt()` gốc. */
export function sampleAtEN(grid: TerrainGrid, E: number, N: number): number {
  const c = (E - grid.E0) / grid.dx;
  const r = (grid.N0 - N) / grid.dx;
  return sampleGridBilinear(grid.Z, grid.nx, grid.ny, c, r);
}

/** Chuyển toạ độ thực → chỉ số ô làm tròn (dùng cho nguồn ô, mặt cắt, `wetAt`). */
export function cellIndexAtEN(grid: TerrainGrid, E: number, N: number): number {
  const c = Math.round((E - grid.E0) / grid.dx);
  const r = Math.round((grid.N0 - N) / grid.dx);
  if (c < 0 || r < 0 || c >= grid.nx || r >= grid.ny) return -1;
  return r * grid.nx + c;
}

/**
 * Dò cao độ bằng ray-march trên lưới (KHÔNG raycast mesh), y bản gốc `probe()`.
 *
 * Camera đứng tại `origin` nhìn theo `dir`; ở mỗi bước `t` so sánh cao độ tia
 * (`o.z + dir.z·t`, đã nhân phóng đại đứng) với cao độ lưới `hAt(x,y)·ex`.
 * Khi đổi dấu (từ trên mặt đất xuống dưới) → chia đôi 20 lần tìm chỗ chạm.
 * Bước 1,5·dx; dừng khi tia đi qua khỏi zmax (hướng lên) hoặc vượt tầm.
 *
 * Trả toạ độ cục bộ `[x, y]` (đã trừ Ec, Nc) hoặc `null`.
 */
export function rayMarchTerrain(
  grid: TerrainGrid,
  origin: readonly [number, number, number],
  dir: readonly [number, number, number],
  Ec: number,
  Nc: number,
  ex: number,
  zmax: number,
  camDist: number,
): [number, number] | null {
  const { nx, ny, dx } = grid;
  const hAt = (x: number, y: number): number => {
    const c = (x + Ec - grid.E0) / dx;
    const j = (grid.N0 - (y + Nc)) / dx;
    const c0 = Math.floor(c);
    const j0 = Math.floor(j);
    if (c0 < 0 || j0 < 0 || c0 >= nx - 1 || j0 >= ny - 1) return NaN;
    const i = j0 * nx + c0;
    const a = grid.Z[i] as number;
    const b = grid.Z[i + 1] as number;
    const d = grid.Z[i + nx] as number;
    const e = grid.Z[i + nx + 1] as number;
    if (a !== a || b !== b || d !== d || e !== e) return grid.Z[Math.round(j) * nx + Math.round(c)] as number;
    const u = c - c0;
    const v = j - j0;
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + d * (1 - u) * v + e * u * v;
  };
  const hz = (t: number): number => {
    const x = (origin[0] as number) + (dir[0] as number) * t;
    const y = (origin[1] as number) + (dir[1] as number) * t;
    const h = hAt(x, y);
    return h === h ? (origin[2] as number) + (dir[2] as number) * t - h * ex : 1;
  };
  const T = Math.hypot(nx * dx, ny * dx) + camDist * 1.2;
  const step = dx * 1.5;
  let t0 = 0;
  let f0 = hz(0);
  for (let t = step; t < T; t += step) {
    const f = hz(t);
    if (f <= 0 && f0 > 0) {
      let lo = t0;
      let hi = t;
      for (let k = 0; k < 20; k++) {
        const m = (lo + hi) / 2;
        if (hz(m) <= 0) hi = m;
        else lo = m;
      }
      return [(origin[0] as number) + (dir[0] as number) * hi, (origin[1] as number) + (dir[1] as number) * hi];
    }
    t0 = t;
    f0 = f;
    if ((dir[2] as number) > 0 && (origin[2] as number) + (dir[2] as number) * t > zmax * ex + 50) break;
  }
  return null;
}

/* ------------------------------------------------------------------ *
 * 8. Mặt cắt nhiều năm
 * ------------------------------------------------------------------ */

/** Một đường mặt cắt của một bộ địa hình. */
export interface ProfileSeries {
  id: string;
  ten: string;
  /** Cao độ theo từng mẫu; `NaN` = ngoài lưới hoặc ô trống. */
  z: Float32Array;
  /** `true` nếu đây là bộ đang xem (vẽ dày/màu khác). */
  cur: boolean;
  /** Màu tuyến theo `content/dia-hinh.json → mau_tuyen_mat_cat`, hoặc mặc định của bản gốc. */
  color: string;
}

/** Màu tuyến mặc định của bản gốc khi không có trong content. */
export const PROFILE_COLORS: Record<string, string> = {
  '2023': '#8e44ad',
  '2025': '#e67e22',
  '2026': '#c0392b',
  dap2026: '#1f6feb',
};
export const PROFILE_COLOR_CURRENT = '#2f7d32';

/**
 * Số mẫu mặt cắt của bản gốc: `n = max(2, min(4000, ceil(L/(dx<1?dx:dx/2))))`.
 * `dx` lấy theo bộ đang xem (`TR.dx`).
 */
export function profileSampleCount(L: number, dx: number): number {
  return Math.max(2, Math.min(4000, Math.ceil(L / (dx < 1 ? dx : dx / 2))));
}

/**
 * Lấy mẫu mặt cắt A→B trên MỌI bộ địa hình. Mẫu thứ `k` ở `E = A.E + (B.E−A.E)·k/n`,
 * `N = A.N + (B.N−A.N)·k/n`. Bộ không có mẫu hợp lệ (>1) bị bỏ, như bản gốc.
 * Kèm mask ô ướt theo bộ đang xem để vẽ nước.
 */
export function sampleProfile(
  A: readonly [number, number],
  B: readonly [number, number],
  grids: ReadonlyArray<{ id: string; ten: string; grid: TerrainGrid }>,
  currentId: string,
  colors: Record<string, string> = {},
  currentMask: Uint8Array | null = null,
): { L: number; n: number; series: ProfileSeries[]; wet: Uint8Array } {
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const cur = grids.find((g) => g.id === currentId) ?? grids[0];
  const dx = cur ? cur.grid.dx : 1;
  const n = profileSampleCount(L, dx);
  const series: ProfileSeries[] = [];
  for (const T of grids) {
    const z = new Float32Array(n + 1);
    let has = 0;
    for (let k = 0; k <= n; k++) {
      const E = A[0] + ((B[0] - A[0]) * k) / n;
      const N = A[1] + ((B[1] - A[1]) * k) / n;
      z[k] = sampleAtEN(T.grid, E, N);
      if ((z[k] as number) === (z[k] as number)) has++;
    }
    if (has > 1) {
      const isCur = T.id === currentId;
      series.push({
        id: T.id,
        ten: T.ten,
        z,
        cur: isCur,
        color: isCur ? PROFILE_COLOR_CURRENT : colors[T.id] ?? PROFILE_COLORS[T.id] ?? '#555',
      });
    }
  }
  series.sort((a, b) => (a.cur === b.cur ? 0 : a.cur ? 1 : -1));
  const wet = new Uint8Array(n + 1);
  if (cur && currentMask) {
    for (let k = 0; k <= n; k++) {
      const E = A[0] + ((B[0] - A[0]) * k) / n;
      const N = A[1] + ((B[1] - A[1]) * k) / n;
      const c = Math.round((E - cur.grid.E0) / cur.grid.dx);
      const j = Math.round((cur.grid.N0 - N) / cur.grid.dx);
      if (c >= 0 && j >= 0 && c < cur.grid.nx && j < cur.grid.ny) wet[k] = currentMask[j * cur.grid.nx + c] as number;
    }
  }
  return { L, n, series, wet };
}

/**
 * Xuất CSV mặt cắt — cột `cu_ly_m, X, Y, Z_<id>…`, BOM UTF-8 ở đầu như bản gốc.
 * `X = Northing`, `Y = Easting`. Cự ly 2 số lẻ, toạ độ 3 số lẻ, cao độ 3 số lẻ (dấu chấm như bản gốc).
 */
export function profileToCsv(A: readonly [number, number], B: readonly [number, number], n: number, L: number, series: ReadonlyArray<{ id: string; z: Float32Array }>): string {
  const hd = ['cu_ly_m', 'X', 'Y'].concat(series.map((s) => 'Z_' + s.id)).join(',');
  const rows = [hd];
  for (let k = 0; k <= n; k++) {
    const E = A[0] + ((B[0] - A[0]) * k) / n;
    const N = A[1] + ((B[1] - A[1]) * k) / n;
    const zs = series.map((s) => {
      const z = s.z[k] as number;
      return z === z ? z.toFixed(3) : '';
    });
    rows.push([((L * k) / n).toFixed(2), N.toFixed(3), E.toFixed(3), ...zs].join(','));
  }
  return '﻿' + rows.join('\n');
}
