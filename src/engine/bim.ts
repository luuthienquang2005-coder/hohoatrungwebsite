/**
 * bim.ts — giải mã mô hình BIM, hộp bao cấu kiện, hướng PCA, tham số bay camera.
 *
 * Port từ `bim3D()` (`reference/js/03-app-main.js`, dòng 6130–6521 file gốc):
 *  - toạ độ đỉnh: `x = q·i16`, `y = q·i16`, `z = q·i16 + C[2]` (Int16, bước lượng tử `q`).
 *  - mỗi tam giác → chỉ số cấu kiện qua `eb64` (`TE[tam_giác]`), tam giác không chỉ mục.
 *  - hộp bao từng cấu kiện `EB` (6 số: minX,minY,minZ,maxX,maxY,maxZ).
 *  - hướng hạng mục: PCA mặt bằng trên mẫu đỉnh cách nhau 27 float (mỗi 9 đỉnh),
 *    rồi lật 180° nếu trục "Front" (−ey) đang quay lưng về phía hồ (tâm mặt nước).
 *  - `fly()`: khoảng cách camera `max(Lh/(tan·aspect), sz.z/tan, 0,9·Lh/tan)·1,25`.
 *
 * Không dùng THREE: trả mảng số; viewer dựng BufferGeometry.
 */
import type { BimEntity, BimMesh } from './types.ts';
import { nhomNghin } from './format.ts';

/** Một mesh đã giải mã (toạ độ cục bộ, mét). */
export interface BimMeshData {
  mesh: BimMesh;
  /** Mảng phẳng xyz, mỗi tam giác 3 đỉnh. */
  position: Float32Array;
  /** Tâm + bán kính hộp bao (dùng cắt nhanh mặt cắt). */
  bounds: { min: readonly [number, number, number]; max: readonly [number, number, number]; center: readonly [number, number, number]; radius: number };
}

/** Giải mã toàn bộ toạ độ đỉnh từ Int16 + bước q + cao độ gốc C[2]. */
export function decodeBimVertices(int16: Uint8Array, q: number, cz: number): Float32Array {
  const n = Math.floor(int16.byteLength / 2);
  const src = new Int16Array(int16.buffer.slice(int16.byteOffset, int16.byteOffset + n * 2));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i += 3) {
    out[i] = (src[i] as number) * q;
    out[i + 1] = (src[i + 1] as number) * q;
    out[i + 2] = (src[i + 2] as number) * q + cz;
  }
  return out;
}

/** Giải mã chỉ số cấu kiện cho từng tam giác. */
export function decodeBimEntities(eb64: Uint8Array): Uint16Array {
  const n = Math.floor(eb64.byteLength / 2);
  return new Uint16Array(eb64.buffer.slice(eb64.byteOffset, eb64.byteOffset + n * 2));
}

/** Tách toạ độ đỉnh thành từng mesh theo `o` (đỉnh) và `n` (số đỉnh) của `meshes[]`. */
export function splitMeshes(vertices: Float32Array, meshes: ReadonlyArray<BimMesh>): BimMeshData[] {
  return meshes.map((m) => {
    const position = vertices.subarray(m.o * 3, m.o * 3 + m.n * 3).slice();
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < position.length; i += 3) {
      const x = position[i] as number;
      const y = position[i + 1] as number;
      const z = position[i + 2] as number;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const center: readonly [number, number, number] = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
    const radius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2;
    return { mesh: m, position, bounds: { min: [minX, minY, minZ] as const, max: [maxX, maxY, maxZ] as const, center, radius } };
  });
}

/**
 * Hộp bao từng cấu kiện — nguyên văn vòng lặp `EB` của bản gốc.
 * Trả `Float32Array(els.length·6)`, bố cục `[minX,minY,minZ,maxX,maxY,maxZ]` mỗi cấu kiện.
 */
export function entityBoxes(meshes: ReadonlyArray<BimMeshData>, TE: Uint16Array, entityCount: number): Float32Array {
  const EB = new Float32Array(entityCount * 6);
  for (let i = 0; i < entityCount; i++) {
    EB[i * 6] = EB[i * 6 + 1] = EB[i * 6 + 2] = 1e9;
    EB[i * 6 + 3] = EB[i * 6 + 4] = EB[i * 6 + 5] = -1e9;
  }
  for (const me of meshes) {
    const p = me.position;
    const t0 = me.mesh.o / 3;
    for (let t = 0; t < p.length / 9; t++) {
      const e = (TE[t0 + t] as number) * 6;
      for (let v = 0; v < 3; v++) {
        const o = t * 9 + v * 3;
        for (let c = 0; c < 3; c++) {
          const val = p[o + c] as number;
          if (val < (EB[e + c] as number)) EB[e + c] = val;
          if (val > (EB[e + 3 + c] as number)) EB[e + 3 + c] = val;
        }
      }
    }
  }
  return EB;
}

/** Hình học chọn cấu kiện (tô vàng): gom mọi tam giác có chỉ số cấu kiện `e`. */
export function entityTriangles(meshes: ReadonlyArray<BimMeshData>, TE: Uint16Array, e: number): Float32Array {
  const parts: number[] = [];
  for (const me of meshes) {
    const p = me.position;
    const t0 = me.mesh.o / 3;
    for (let t = 0; t < p.length / 9; t++) {
      if (TE[t0 + t] === e) for (let j = 0; j < 9; j++) parts.push(p[t * 9 + j] as number);
    }
  }
  return new Float32Array(parts);
}

/** Hộp bao một hạng mục (`g` rỗng = toàn bộ). */
export function groupBox(meshes: ReadonlyArray<BimMeshData>, g: string): { min: readonly [number, number, number]; max: readonly [number, number, number]; center: readonly [number, number, number]; size: readonly [number, number, number] } {
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  for (const me of meshes) {
    if (g && me.mesh.g !== g) continue;
    minX = Math.min(minX, me.bounds.min[0]);
    minY = Math.min(minY, me.bounds.min[1]);
    minZ = Math.min(minZ, me.bounds.min[2]);
    maxX = Math.max(maxX, me.bounds.max[0]);
    maxY = Math.max(maxY, me.bounds.max[1]);
    maxZ = Math.max(maxZ, me.bounds.max[2]);
  }
  return {
    min: [minX, minY, minZ] as const,
    max: [maxX, maxY, maxZ] as const,
    center: [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2] as const,
    size: [maxX - minX, maxY - minY, maxZ - minZ] as const,
  };
}

/**
 * Góc PCA mặt bằng của một hạng mục — nguyên văn `phi()`.
 * Lấy mẫu mỗi 9 đỉnh (`i += 27` trên mảng float), tính phương sai/hiệp phương sai,
 * `f = ½·atan2(2·bb, a−c)`, rồi lật π nếu trục −ey (Front) quay lưng về hồ.
 * `lakeCenter` là tâm mặt nước trong toạ độ cục bộ (thường ≈ 0 vì lưới đối xứng).
 */
export function pcaAngle(meshes: ReadonlyArray<BimMeshData>, g: string, lakeCenter: readonly [number, number] = [0, 0]): number {
  let sx = 0;
  let sy = 0;
  let n = 0;
  const xs: number[] = [];
  for (const me of meshes) {
    if (me.mesh.g !== g) continue;
    const p = me.position;
    for (let i = 0; i < p.length; i += 27) {
      xs.push(p[i] as number, p[i + 1] as number);
      sx += p[i] as number;
      sy += p[i + 1] as number;
      n++;
    }
  }
  if (!n) return 0;
  const mx = sx / n;
  const my = sy / n;
  let a = 0;
  let bb = 0;
  let c = 0;
  for (let i = 0; i < xs.length; i += 2) {
    const dx = (xs[i] as number) - mx;
    const dy = (xs[i + 1] as number) - my;
    a += dx * dx;
    bb += dx * dy;
    c += dy * dy;
  }
  let f = 0.5 * Math.atan2(2 * bb, a - c);
  const wx = lakeCenter[0] - mx;
  const wy = lakeCenter[1] - my;
  if (-Math.sin(f) * wx + Math.cos(f) * wy > 0) f += Math.PI;
  return f;
}

/** Xoay véc-tơ mặt bằng theo góc PCA (cho ViewCube): [x', y', z]. */
export function rotateByAngle(v: readonly [number, number, number], f: number): [number, number, number] {
  const c = Math.cos(f);
  const s = Math.sin(f);
  return [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
}

/** Kích thước cấu kiện như bảng thuộc tính gốc: mặt bằng × cao (m). */
export function entityDimensions(EB: Float32Array, e: number): { dx: number; dy: number; dz: number } {
  const o = e * 6;
  return {
    dx: (EB[o + 3] as number) - (EB[o] as number),
    dy: (EB[o + 4] as number) - (EB[o + 1] as number),
    dz: (EB[o + 5] as number) - (EB[o + 2] as number),
  };
}

/** Tâm cấu kiện trong toạ độ cục bộ. */
export function entityCenter(EB: Float32Array, e: number): [number, number, number] {
  const o = e * 6;
  return [((EB[o] as number) + (EB[o + 3] as number)) / 2, ((EB[o + 1] as number) + (EB[o + 4] as number)) / 2, ((EB[o + 2] as number) + (EB[o + 5] as number)) / 2];
}

/** Hồ sơ cấu kiện để hiển thị (giữ nguyên nhãn tiếng Việt của bảng gốc). */
export interface EntityInfo {
  nhom: string;
  loai: string;
  family: string;
  type: string;
  ten: string;
  idRevit: number;
  moHinh: string;
  rongMatBang: number;
  cao: number;
  zMin: number;
  zMax: number;
  tamX: number;
  tamY: number;
}

/** Ghép dòng `els[]` + hộp bao thành hồ sơ cấu kiện; `C` để đổi X=Northing, Y=Easting. */
export function entityInfo(els: ReadonlyArray<BimEntity>, EB: Float32Array, e: number, C: readonly [number, number, number]): EntityInfo | null {
  const el = els[e];
  if (!el) return null;
  const d = entityDimensions(EB, e);
  const cen = entityCenter(EB, e);
  return {
    nhom: el[0],
    loai: el[1],
    family: el[2],
    type: el[3],
    ten: el[4],
    idRevit: el[5],
    moHinh: el[6],
    rongMatBang: Math.hypot(d.dx, d.dy),
    cao: d.dz,
    zMin: (EB[e * 6 + 2] as number),
    zMax: (EB[e * 6 + 5] as number),
    tamX: cen[1] + C[1],
    tamY: cen[0] + C[0],
  };
}

/**
 * Đích bay camera tới hạng mục — nguyên văn `fly()`.
 * `huong` là hướng mặt bằng trong content; `z` là hệ số độ cao (0,62 hạng mục / 0,75 toàn bộ).
 */
export function flyTarget(
  box: { center: readonly [number, number, number]; size: readonly [number, number, number] },
  huong: readonly [number, number],
  zFactor: number,
  fovDeg: number,
  aspect: number,
): { position: [number, number, number]; target: [number, number, number]; distance: number } {
  const c = box.center;
  const sz = box.size;
  const dir = normalize3([huong[0], huong[1], 0]);
  dir[2] = zFactor;
  const dn = normalize3(dir);
  const th = Math.tan((fovDeg * Math.PI) / 360);
  const Lh = Math.max(sz[0], sz[1]) / 2;
  const d = Math.max(Lh / (th * aspect), sz[2] / th, (Lh * 0.9) / th) * 1.25;
  return {
    position: [c[0] + dn[0] * d, c[1] + dn[1] * d, c[2] + dn[2] * d],
    target: [c[0], c[1], c[2]],
    distance: d,
  };
}

function normalize3(v: [number, number, number]): [number, number, number] {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}

/** Số cấu kiện theo hạng mục (dùng cho nút tách lẻ / thống kê). */
export function entityCountByGroup(els: ReadonlyArray<BimEntity>): Record<string, number> {
  const cnt: Record<string, number> = {};
  for (const e of els) cnt[e[0]] = (cnt[e[0]] ?? 0) + 1;
  return cnt;
}

/** Số tam giác theo hạng mục. */
export function triangleCountByGroup(meshes: ReadonlyArray<BimMeshData>): Record<string, number> {
  const cnt: Record<string, number> = {};
  for (const me of meshes) cnt[me.mesh.g] = (cnt[me.mesh.g] ?? 0) + me.mesh.n / 3;
  return cnt;
}

/** Một dòng danh sách vật liệu (bật/tắt theo `g|m`). */
export interface MaterialRow {
  key: string;
  g: string;
  name: string;
  color: readonly [number, number, number];
  transparency: number;
  triangles: number;
}

/** Danh sách vật liệu như `buildMats()` gốc, sắp xếp giảm dần theo số tam giác. */
export function materialRows(meshes: ReadonlyArray<BimMeshData>, solo = ''): MaterialRow[] {
  const rows: Record<string, MaterialRow> = {};
  for (const me of meshes) {
    const m = me.mesh;
    if (solo && m.g !== solo) continue;
    const key = `${m.g}|${m.m}`;
    if (!rows[key]) rows[key] = { key, g: m.g, name: m.m, color: m.c, transparency: m.t, triangles: 0 };
    (rows[key] as MaterialRow).triangles += m.n / 3;
  }
  return Object.keys(rows)
    .map((k) => rows[k] as MaterialRow)
    .sort((a, b) => b.triangles - a.triangles);
}

/** Dòng tổng kết "N cấu kiện · M tam giác" (M nhóm hàng nghìn kiểu vi-VN). */
export function summaryText(entityCount: number, triangles: number, label: string): string {
  return `${label}: ${entityCount} cấu kiện · ${nhomNghin(Math.round(triangles))} tam giác`;
}
