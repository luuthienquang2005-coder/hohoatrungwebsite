import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';

import { decodeTerrain, findSeed, floodFill, hillshade, sampleGridBilinear, sampleAtEN, paintTerrain, buildTerrainMesh, profileSampleCount, sampleProfile, profileToCsv, rampColor, waterColor, bottomColor, rayMarchTerrain, type ColorStop, type WaterStop } from '../../src/engine/terrain.ts';
import { vn } from '../../src/engine/format.ts';
import type { TerrainGrid, TerrainMeta } from '../../src/engine/types.ts';

/**
 * Golden — Địa hình (CLAUDE.md §11).
 *
 * So với `reference/golden/golden-values.json → terrain`: số ô hợp lệ, zmin/zmax, tổng Z,
 * đếm theo nguồn ô, số ô lòng hồ, hạt giống loang, sha256 mảng Z (Float32), và F/W ở các mức.
 * Số thực so tuyệt đối ≤ 1e-9; mảng số so sha256 byte-for-byte là chặt nhất có thể.
 *
 * Dữ liệu: `public/data/terrain/<id>/{z,src,ho}.bin.gz` (đã sinh từ reference/, sha256 khớp manifest).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const golden = JSON.parse(fs.readFileSync(path.join(ROOT, 'reference/golden/golden-values.json'), 'utf8')) as {
  terrain: Record<
    string,
    {
      nx: number;
      ny: number;
      dx: number;
      valid: number;
      zmin: number;
      zmax: number;
      zsum: number;
      src: Record<string, number>;
      lakeMaskCells: number;
      seedIndex: number;
      seedZ: number;
      seedFromBathy: boolean;
      Z_sha256: string;
      flood: Record<string, { cells: number; F_km2: number; W_tr_m3: number }>;
    }
  >;
};
const diaHinh = JSON.parse(fs.readFileSync(path.join(ROOT, 'content/dia-hinh.json'), 'utf8')) as {
  bo: Array<TerrainMeta & { cao_trinh_tran: number }>;
};

const gunzipFile = (p: string) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(p)));

/** Đọc + giải mã một bộ địa hình từ `public/data/`. */
function loadGrid(id: string): { meta: TerrainMeta & { cao_trinh_tran: number }; grid: TerrainGrid } {
  const meta = diaHinh.bo.find((b) => b.id === id);
  if (!meta) throw new Error(`Không có bộ địa hình ${id} trong content/dia-hinh.json`);
  const dir = path.join(ROOT, 'public/data/terrain', id);
  const grid = decodeTerrain(meta, gunzipFile(path.join(dir, 'z.bin.gz')), gunzipFile(path.join(dir, 'src.bin.gz')), gunzipFile(path.join(dir, 'ho.bin.gz')));
  return { meta, grid };
}

const TOL = 1e-9;

for (const id of Object.keys(golden.terrain)) {
  describe(`địa hình ${id} — giải mã`, () => {
    const g = golden.terrain[id] as NonNullable<(typeof golden.terrain)[string]>;
    const { meta, grid } = loadGrid(id);
    const N = grid.nx * grid.ny;

    it('kích thước lưới, dx, gốc khớp content', () => {
      expect(grid.nx).toBe(g.nx);
      expect(grid.ny).toBe(g.ny);
      expect(grid.dx).toBe(g.dx);
      expect(grid.Z.length).toBe(N);
      expect(grid.SRC.length).toBe(N);
      expect(grid.HO.length).toBe(N);
      expect(meta.nx).toBe(g.nx);
    });

    it('sha256 mảng Z (Float32) trùng byte-for-byte', () => {
      const h = crypto.createHash('sha256').update(Buffer.from(grid.Z.buffer)).digest('hex');
      expect(h).toBe(g.Z_sha256);
    });

    it('số ô hợp lệ, zmin, zmax, tổng Z', () => {
      let valid = 0;
      let zmin = Infinity;
      let zmax = -Infinity;
      let sum = 0;
      for (let i = 0; i < N; i++) {
        const z = grid.Z[i] as number;
        if (z === z) {
          valid++;
          if (z < zmin) zmin = z;
          if (z > zmax) zmax = z;
          sum += z;
        }
      }
      expect(valid).toBe(g.valid);
      expect(zmin).toBe(g.zmin);
      expect(zmax).toBe(g.zmax);
      expect(Math.abs(sum - g.zsum)).toBeLessThanOrEqual(TOL);
    });

    it('đếm ô theo nguồn (src 0/1/2/255)', () => {
      const cnt: Record<string, number> = { 0: 0, 1: 0, 2: 0, 255: 0, other: 0 };
      for (let i = 0; i < N; i++) {
        const s = grid.SRC[i] as number;
        const key = String(s);
        if (key in cnt) cnt[key] = (cnt[key] as number) + 1;
        else cnt.other = (cnt.other as number) + 1;
      }
      expect(cnt).toEqual(g.src);
    });

    it('số ô lòng hồ (HO = 1)', () => {
      let lake = 0;
      for (let i = 0; i < N; i++) if (grid.HO[i]) lake++;
      expect(lake).toBe(g.lakeMaskCells);
    });

    it('hạt giống loang và nguồn hạt giống', () => {
      const si = findSeed(grid.Z, grid.SRC, grid.HO);
      expect(si.seed).toBe(g.seedIndex);
      expect(grid.Z[si.seed] as number).toBe(g.seedZ);
      expect(!si.noBathy).toBe(g.seedFromBathy);
    });

    for (const level of Object.keys(g.flood)) {
      it(`loang F/W tại z = ${level}`, () => {
        const exp = (g.flood as Record<string, { cells: number; F_km2: number; W_tr_m3: number }>)[level] as NonNullable<{ cells: number; F_km2: number; W_tr_m3: number }>;
        const r = floodFill(grid, Number(level), meta.cao_trinh_tran);
        expect(r.cells).toBe(exp.cells);
        expect(Math.abs(r.F_km2 - exp.F_km2)).toBeLessThanOrEqual(TOL);
        expect(Math.abs(r.W_tr_m3 - exp.W_tr_m3)).toBeLessThanOrEqual(TOL);
      });
    }
  });
}

describe('địa hình — hàm phụ trợ', () => {
  const { grid } = loadGrid('2026');

  it('findSeed: có hạt đo sâu (seedFromBathy = true)', () => {
    const si = findSeed(grid.Z, grid.SRC, grid.HO);
    expect(si.noBathy).toBe(false);
    expect(grid.SRC[si.seed]).toBe(1);
  });

  it('hillshade: 0 ở biên, giá trị trong [0, 1]', () => {
    const HS = hillshade(grid.Z, grid.nx, grid.ny, grid.dx);
    expect(HS[0]).toBe(0);
    expect(HS[grid.nx * grid.ny - 1]).toBe(0);
    let mx = -Infinity;
    let mn = Infinity;
    for (let i = 0; i < HS.length; i++) {
      const v = HS[i] as number;
      if (v > mx) mx = v;
      if (v < mn) mn = v;
    }
    expect(mn).toBeGreaterThanOrEqual(0);
    expect(mx).toBeLessThanOrEqual(1);
  });

  it('sampleGridBilinear: đúng giá trị tại tâm ô (NaN khi ngoài lưới)', () => {
    const i = 100 * grid.nx + 200;
    expect(sampleGridBilinear(grid.Z, grid.nx, grid.ny, 200, 100)).toBe(grid.Z[i]);
    expect(sampleGridBilinear(grid.Z, grid.nx, grid.ny, -1, 0)).toBeNaN();
    expect(sampleGridBilinear(grid.Z, grid.nx, grid.ny, grid.nx, 0)).toBeNaN();
  });

  it('sampleAtEN: bậc một theo E (không NaN trong lòng lưới)', () => {
    const E = grid.E0 + 50 * grid.dx;
    const N = grid.N0 - 50 * grid.dx;
    const z = sampleAtEN(grid, E, N);
    expect(z).toBe(grid.Z[50 * grid.nx + 50]);
  });

  it('buildTerrainMesh: bước 2 → mx·my đỉnh, tam giác chỉ khi 3 đỉnh hợp lệ', () => {
    const m = buildTerrainMesh(grid, 2, 17.27, 0, 0);
    expect(m.mx).toBe(Math.floor((grid.nx - 1) / 2) + 1);
    expect(m.my).toBe(Math.floor((grid.ny - 1) / 2) + 1);
    expect(m.position.length).toBe(m.mx * m.my * 3);
    expect(m.index.length % 3).toBe(0);
    // mọi chỉ số nằm trong [0, số đỉnh)
    let mxIdx = -1;
    for (let i = 0; i < m.index.length; i++) if ((m.index[i] as number) > mxIdx) mxIdx = m.index[i] as number;
    expect(mxIdx).toBeLessThan(m.mx * m.my);
  });

  it('profileSampleCount: n = max(2, min(4000, ceil(L/(dx<1?dx:dx/2))))', () => {
    expect(profileSampleCount(1000, 2)).toBe(1000);
    expect(profileSampleCount(10, 2)).toBe(10);
    expect(profileSampleCount(10_000, 2)).toBe(4000);
    expect(profileSampleCount(1, 2)).toBe(2);
    expect(profileSampleCount(100, 0.5)).toBe(200);
  });

  it('sampleProfile: hai bộ, mẫu đầu/cuối trùng cao độ A/B, CSV có BOM + cột đúng', () => {
    const g2 = loadGrid('2023');
    const A: [number, number] = [grid.E0 + 100 * grid.dx, grid.N0 - 500 * grid.dx];
    const B: [number, number] = [grid.E0 + 400 * grid.dx, grid.N0 - 500 * grid.dx];
    const pf = sampleProfile(A, B, [{ id: '2026', ten: '2026', grid }, { id: '2023', ten: '2023', grid: g2.grid }], '2026', {}, null);
    expect(pf.n).toBe(profileSampleCount(pf.L, grid.dx));
    expect(pf.series.length).toBe(2);
    const cur = pf.series.filter((s) => s.cur);
    expect(cur.length).toBe(1);
    expect(cur[0]?.id).toBe('2026');
    expect(cur[0]?.color).toBe('#2f7d32');
    const other = pf.series.filter((s) => !s.cur);
    expect(other[0]?.color).toBe('#8e44ad');
    expect(cur[0]?.z[0]).toBe(sampleAtEN(grid, A[0], A[1]));
    const csv = profileToCsv(A, B, pf.n, pf.L, pf.series);
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.split('\n');
    expect(lines[0]).toBe('﻿cu_ly_m,X,Y,Z_2023,Z_2026');
    expect(lines.length).toBe(pf.n + 2);
    expect(lines[1]?.split(',')[0]).toBe('0.00');
  });

  it('paintTerrain: ô NaN alpha 0, ô hợp lệ alpha 255; đổi chế độ cho màu khác', () => {
    const HS = hillshade(grid.Z, grid.nx, grid.ny, grid.dx);
    const hy: ColorStop[] = [
      [-1e9, [70, 92, 96]],
      [22, [84, 104, 98]],
      [30, [64, 140, 80]],
      [40, [120, 176, 92]],
      [55, [200, 206, 118]],
      [70, [214, 170, 96]],
      [90, [170, 116, 74]],
      [115, [150, 140, 130]],
      [150, [236, 234, 230]],
      [1e9, [250, 250, 250]],
    ];
    const a = paintTerrain(grid.Z, grid.SRC, grid.nx, grid.ny, { col: 'cao', ctr: 0, hy, wlBay: 37.15, waterLevel: 37.15, seedZ: 21.92, HS });
    const b = paintTerrain(grid.Z, grid.SRC, grid.nx, grid.ny, { col: 'cao', ctr: 5, hy, wlBay: 37.15, waterLevel: 37.15, seedZ: 21.92, HS });
    let nanSeen = false;
    let validSeen = false;
    let diff = 0;
    for (let i = 0; i < grid.Z.length; i++) {
      if ((grid.Z[i] as number) !== (grid.Z[i] as number)) {
        expect(a[i * 4 + 3]).toBe(0);
        nanSeen = true;
      } else {
        expect(a[i * 4 + 3]).toBe(255);
        validSeen = true;
      }
      if (a[i * 4] !== b[i * 4] || a[i * 4 + 1] !== b[i * 4 + 1] || a[i * 4 + 2] !== b[i * 4 + 2]) diff++;
    }
    expect(nanSeen).toBe(true);
    expect(validSeen).toBe(true);
    expect(diff).toBeGreaterThan(0);
  });

  it('rampColor/waterColor/bottomColor: nội suy đúng điểm dừng', () => {
    const hy: ColorStop[] = [
      [0, [0, 0, 0]],
      [10, [100, 100, 100]],
      [20, [200, 200, 200]],
    ];
    // Bản gốc KHÔNG kẹp dưới điểm dừng đầu: z ≤ stop[1].z thì nội suy (ngoại suy) tuyến tính.
    // Dữ liệu thật luôn có stop đầu = -1e9 nên không bao giờ chạm nhánh này; test ghi nhận hành vi gốc.
    expect(rampColor(-5, hy)).toEqual([-50, -50, -50]);
    expect(rampColor(5, hy)).toEqual([50, 50, 50]);
    expect(rampColor(10, hy)).toEqual([100, 100, 100]);
    expect(rampColor(25, hy)).toEqual([200, 200, 200]);
    const ws: WaterStop[] = [
      [0, [150, 215, 215, 120]],
      [2, [95, 185, 205, 160]],
    ];
    expect(waterColor(0, ws)).toEqual([150, 215, 215, 120]);
    expect(waterColor(1, ws)).toEqual([122.5, 200, 210, 140]);
    expect(waterColor(5, ws)).toEqual([95, 185, 205, 160]);
    expect(bottomColor(10, 10, 20)).toEqual([96, 86, 70]);
    expect(bottomColor(20, 10, 20)).toEqual([158, 142, 112]);
  });
});

describe('địa hình — chuỗi hiển thị và ray-march (CLAUDE.md §11, ví dụ trong PROMPTS.md)', () => {
  const { grid, meta } = loadGrid('2026');

  it('F/W tại mực nước lúc bay hiển thị đúng "0,972 km²" và "6,00 tr. m³"', () => {
    const r = floodFill(grid, 37.15, meta.cao_trinh_tran);
    expect(vn(r.F_km2, 3) + ' km²').toBe('0,972 km²');
    expect(vn(r.W_tr_m3, 2) + ' tr. m³').toBe('6,00 tr. m³');
    // TRS 2026 được gieo từ ô đo sâu (seedFromBathy true) — không rơi vào nhánh gieo mọi ô.
    expect(r.cells).toBe(242980);
  });

  it('F/W tại MNDBT hiển thị "1,260 km²" / "10,52 tr. m³"', () => {
    const r = floodFill(grid, 41.1, meta.cao_trinh_tran);
    expect(vn(r.F_km2, 3) + ' km²').toBe('1,260 km²');
    expect(vn(r.W_tr_m3, 2) + ' tr. m³').toBe('10,52 tr. m³');
  });

  it('rayMarchTerrain: tia thẳng đứng từ trên cao chạm đúng cao độ lưới tại tâm', () => {
    const Ec = grid.E0 + ((grid.nx - 1) * grid.dx) / 2;
    const Nc = grid.N0 - ((grid.ny - 1) * grid.dx) / 2;
    const hit = rayMarchTerrain(grid, [0, 0, 200], [0, 0, -1], Ec, Nc, 1, meta.zmax, 200);
    expect(hit).not.toBeNull();
    const [x, y] = hit as [number, number];
    expect(Math.abs(x)).toBeLessThanOrEqual(grid.dx * 2);
    expect(Math.abs(y)).toBeLessThanOrEqual(grid.dx * 2);
    // Cao độ tại điểm chạm phải xấp xỉ cao độ tia tại đó (200 − t); kiểm bằng cách dò lại lưới.
    const zGround = sampleAtEN(grid, x + Ec, y + Nc);
    expect(Number.isFinite(zGround)).toBe(true);
    expect(zGround).toBeGreaterThan(meta.zmin);
    expect(zGround).toBeLessThan(250);
  });

  it('rayMarchTerrain: tia chĩa lên trời không chạm lưới → null', () => {
    expect(rayMarchTerrain(grid, [0, 0, 300], [0, 0, 1], 0, 0, 1, meta.zmax, 300)).toBeNull();
  });
});
