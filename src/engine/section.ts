/**
 * section.ts — mặt cắt công trình: cắt tam giác BIM bằng mặt phẳng đứng, tô chẵn–lẻ,
 * bao trên, nước lan trong mặt cắt.
 *
 * Port từ khối "MẶT CẮT CÔNG TRÌNH" của `bim3D()` (`reference/js/03-app-main.js`, dòng ~1304–1440):
 *  - mặt phẳng đứng qua A–B; hướng `ux, uy` dọc tuyến, pháp tuyến `nx, ny` vuông góc;
 *  - mỗi tam giác đang hiện → giao với mặt phẳng → đoạn `[s, z]` (s = chiều dài dọc tuyến);
 *  - lấy cả phần nhô ra ngoài A–B (tới `EX = max(80, 0,3·L)`), như bản gốc;
 *  - sắp xếp khối theo vật liệu: Đất đắp → Tầng lọc → Cát → Dăm → Đá → Cỏ;
 *  - bao trên `env` (đường bao mặt trên của công trình) để nước lan tới khi gặp mặt cao hơn;
 *  - cắt nhanh bằng bounding sphere (bỏ tam giác xa mặt phẳng).
 *
 * Viewer vẽ theo cột điểm ảnh chẵn–lẻ như bản gốc; engine chỉ trả đoạn + vật liệu.
 */
import type { BimMeshData } from './bim.ts';

/** Một đoạn cắt của một tam giác: `[s, z]` điểm đầu và điểm cuối. */
export type Seg = readonly [sStart: number, zStart: number, sEnd: number, zEnd: number];

/** Một khối cắt của một vật liệu. */
export interface CutPoly {
  g: string;
  name: string;
  color: readonly [number, number, number];
  transparency: number;
  /** Mảng phẳng `s0,z0,s1,z1,...` cho từng đoạn. */
  s: Float32Array;
}

/** Kết quả cắt mô hình. */
export interface CutResult {
  L: number;
  /** Phạm vi dọc tuyến (m) sau khi mở rộng. */
  t0: number;
  t1: number;
  polys: CutPoly[];
  /** Toạ độ A, B (đã áp `flip`). */
  A: readonly [number, number, number];
  B: readonly [number, number, number];
  /** Đơn vị dọc tuyến (ux, uy) và pháp tuyến (nx, ny). */
  ux: number;
  uy: number;
  nx: number;
  ny: number;
  /** Có ít nhất một khối hạng mục "dap" (đập) hay không. */
  hasDam: boolean;
  zmin: number;
  zmax: number;
}

/** Thứ tự vật liệu khi vẽ (từ dưới lên), y bản gốc. */
const MATERIAL_ORDER: ReadonlyArray<RegExp> = [
  /Dat dap|đất đắp/i,
  /Tang loc|tầng lọc/i,
  /Cát|Cat loc/i,
  /Dăm|Dam soi/i,
  /Đá|VL Da/i,
  /Cỏ|Co \(/i,
];

function materialRank(name: string): number {
  for (let i = 0; i < MATERIAL_ORDER.length; i++) if ((MATERIAL_ORDER[i] as RegExp).test(name)) return i;
  return 10;
}

/**
 * Cắt mô hình: mỗi tam giác có phần nằm hai phía mặt phẳng (hoặc chạm) → đoạn giao.
 * Trả các khối theo vật liệu + phạm vi. `EX` mở rộng thêm phần nhô ra ngoài A–B.
 */
export function cutModel(
  meshes: ReadonlyArray<BimMeshData>,
  visible: (me: BimMeshData) => boolean,
  A0: readonly [number, number, number],
  B0: readonly [number, number, number],
  flip: boolean,
): CutResult | null {
  const A = flip ? B0 : A0;
  const B = flip ? A0 : B0;
  const ux0 = B[0] - A[0];
  const uy0 = B[1] - A[1];
  const L = Math.hypot(ux0, uy0);
  if (L < 0.5) return null;
  const ux = ux0 / L;
  const uy = uy0 / L;
  const nx = -uy;
  const ny = ux;
  const polys: CutPoly[] = [];
  let zmin = 1e9;
  let zmax = -1e9;
  const EX = Math.max(80, L * 0.3);
  for (const me of meshes) {
    if (!visible(me)) continue;
    const p = me.position;
    const bs = me.bounds;
    const dc = (bs.center[0] - A[0]) * nx + (bs.center[1] - A[1]) * ny;
    if (Math.abs(dc) > bs.radius) continue;
    const segs: number[] = [];
    const m = me.mesh;
    for (let t = 0; t < p.length; t += 9) {
      const d0 = ((p[t] as number) - A[0]) * nx + ((p[t + 1] as number) - A[1]) * ny;
      const d1 = ((p[t + 3] as number) - A[0]) * nx + ((p[t + 4] as number) - A[1]) * ny;
      const d2 = ((p[t + 6] as number) - A[0]) * nx + ((p[t + 7] as number) - A[1]) * ny;
      if ((d0 > 0 && d1 > 0 && d2 > 0) || (d0 < 0 && d1 < 0 && d2 < 0)) continue;
      const D = [d0, d1, d2];
      const out: Array<[number, number]> = [];
      for (let a = 0; a < 3; a++) {
        const b = (a + 1) % 3;
        const da = D[a] as number;
        const db = D[b] as number;
        if ((da <= 0 && db > 0) || (da > 0 && db <= 0)) {
          const k = da / (da - db);
          const ia = t + a * 3;
          const ib = t + b * 3;
          const x = (p[ia] as number) + ((p[ib] as number) - (p[ia] as number)) * k;
          const y = (p[ia + 1] as number) + ((p[ib + 1] as number) - (p[ia + 1] as number)) * k;
          const z = (p[ia + 2] as number) + ((p[ib + 2] as number) - (p[ia + 2] as number)) * k;
          out.push([(x - A[0]) * ux + (y - A[1]) * uy, z]);
        }
      }
      if (out.length === 2) {
        const o0 = out[0] as [number, number];
        const o1 = out[1] as [number, number];
        if ((o0[0] >= -EX || o1[0] >= -EX) && (o0[0] <= L + EX || o1[0] <= L + EX)) {
          segs.push(o0[0], o0[1], o1[0], o1[1]);
          if (o0[1] < zmin) zmin = o0[1];
          if (o0[1] > zmax) zmax = o0[1];
          if (o1[1] < zmin) zmin = o1[1];
          if (o1[1] > zmax) zmax = o1[1];
        }
      }
    }
    if (!segs.length) continue;
    polys.push({ g: m.g, name: m.m, color: m.c, transparency: m.t, s: new Float32Array(segs) });
  }
  polys.sort((p, q) => materialRank(p.name) - materialRank(q.name));
  const hasDam = polys.some((P) => P.g === 'dap');
  // Nới zmax nếu có đập: bản gốc đưa lên tới cao trình tường chắn sóng.
  let t0 = 0;
  let t1 = L;
  for (const P of polys) {
    for (let i = 0; i < P.s.length; i += 2) {
      const v = P.s[i] as number;
      if (v < t0) t0 = v;
      if (v > t1) t1 = v;
    }
  }
  t0 = t0 - (t0 < -2 ? 15 : 2);
  t1 = t1 + (t1 > L + 2 ? 15 : 2);
  if (t0 > -2) t0 = 0;
  if (t1 < L + 2) t1 = L;
  return { L, t0, t1, polys, A, B, ux, uy, nx, ny, hasDam, zmin, zmax };
}

/**
 * Bao trên mặt cắt theo cột mẫu — nguyên văn khối tính `env` trong `draw()`.
 * `n` mẫu trải `t0..t1`; mỗi khối đóng góp cao độ tại cột (lấy max, `NaN` nếu chưa có).
 */
export function upperEnvelope(polys: ReadonlyArray<CutPoly>, t0: number, t1: number, n: number): Float32Array {
  const env = new Float32Array(n).fill(NaN);
  const ds = (t1 - t0) / (n - 1);
  for (const P of polys) {
    const g = P.s;
    for (let i = 0; i < g.length; i += 4) {
      const sa = g[i] as number;
      const sb = g[i + 2] as number;
      if (sa === sb) continue;
      const lo = Math.max(0, Math.ceil((Math.min(sa, sb) - t0) / ds));
      const hi = Math.min(n - 1, Math.floor((Math.max(sa, sb) - t0) / ds));
      for (let k = lo; k <= hi; k++) {
        const z = (g[i + 1] as number) + (((g[i + 3] as number) - (g[i + 1] as number)) * (t0 + k * ds - sa)) / (sb - sa);
        if (!((env[k] as number) >= z)) env[k] = z;
      }
    }
  }
  return env;
}

/** Mẫu địa hình dọc tuyến cho mặt cắt công trình: `[s, z, wet]`. */
export interface TerrainSample {
  s: number;
  z: number;
  wet: boolean;
}

/**
 * Lấy mẫu địa hình dọc tuyến mặt cắt — nguyên văn khối `ter` của bản gốc:
 * `NS = min(1600, max(60, round((t1−t0)/0,5)))`, mỗi mẫu tại `sx = t0+(t1−t0)·i/NS`.
 */
export function sampleSectionTerrain(
  A: readonly [number, number, number],
  ux: number,
  uy: number,
  t0: number,
  t1: number,
  zAt: (x: number, y: number) => number,
  wetAt: (x: number, y: number) => boolean,
): TerrainSample[] {
  const NS = Math.min(1600, Math.max(60, Math.round((t1 - t0) / 0.5)));
  const out: TerrainSample[] = [];
  for (let i = 0; i <= NS; i++) {
    const sx = t0 + ((t1 - t0) * i) / NS;
    const qx = A[0] + ux * sx;
    const qy = A[1] + uy * sx;
    out.push({ s: sx, z: zAt(qx, qy), wet: wetAt(qx, qy) });
  }
  return out;
}

/**
 * Nước lan trong mặt cắt — nguyên văn khối `wet` của `draw()`.
 * Gieo từ mẫu địa hình ướt (`wetAt` mask của bản gốc) và lan sang hai bên tới khi:
 *  - gặp mặt đất/công trình cao hơn mực nước,
 *  - hoặc gặp mẫu khô có số liệu địa hình và không có bao trên công trình (bản gốc bỏ dừng ngay).
 */
export function floodSection(ter: ReadonlyArray<TerrainSample>, env: Float32Array, wl: number): { bot: Float32Array; wet: Uint8Array } {
  const n = ter.length;
  const bot = new Float32Array(n);
  const wet = new Uint8Array(n);
  const qu: number[] = [];
  for (let i = 0; i < n; i++) {
    const g = (ter[i] as TerrainSample).z;
    const e = env[i] as number;
    let bb = NaN;
    if (g === g) bb = g;
    if (e === e && !(bb >= e)) bb = e;
    bot[i] = bb;
    if ((ter[i] as TerrainSample).wet && !(bb >= wl)) {
      wet[i] = 1;
      qu.push(i);
    }
  }
  while (qu.length) {
    const i = qu.pop() as number;
    for (const j of [i - 1, i + 1]) {
      if (j < 0 || j >= n || wet[j]) continue;
      if ((bot[j] as number) >= wl) continue;
      const g = (ter[j] as TerrainSample).z;
      if (g === g && !(ter[j] as TerrainSample).wet && !((env[j] as number) === (env[j] as number))) continue;
      wet[j] = 1;
      qu.push(j);
    }
  }
  return { bot, wet };
}
