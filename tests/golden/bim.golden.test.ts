import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import { decodeBimVertices, decodeBimEntities, splitMeshes, entityBoxes, entityInfo, entityTriangles, groupBox, pcaAngle, rotateByAngle, flyTarget, entityCountByGroup, triangleCountByGroup, materialRows, summaryText, entityDimensions } from '../../src/engine/bim.ts';
import { cutModel, upperEnvelope, sampleSectionTerrain, floodSection } from '../../src/engine/section.ts';
import { fwd, inv, toLeaflet } from '../../src/engine/vn2000.ts';
import type { BimEntity, BimMesh } from '../../src/engine/types.ts';

/**
 * Golden/kiểm chứng — BIM, mặt cắt, VN-2000.
 *
 * - BIM: 693 495 đỉnh, 231 165 tam giác, 1 172 cấu kiện, 75 mesh, q 0,02, C [532922, 1778467, 0];
 *   cấu kiện "Đất đắp" đầu tiên có hộp bao hữu hạn; số tam giác theo nhóm cộng lại = 231 165.
 * - Mặt cắt: đoạn giao khép kín, bao trên ≥ mọi đoạn, nước lan không vượt tường.
 * - VN-2000: khứ hồi fwd→inv sai số < 0,01 m (CLAUDE.md §6.3); fwd 1 điểm đã biết (marker đập).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

const core = read<{
  bim: {
    C: [number, number, number];
    q: number;
    nv: number;
    meshes: BimMesh[];
    els: BimEntity[];
    flow: { nguong: number; z_nguong: number; B: number; m: number; mui_phun_goc: number };
  };
}>('reference/data/core.slim.json');
const ct3d = read<{ bim: { C: [number, number, number]; q: number; nv: number; so_tam_giac: number; so_cau_kien: number; so_mesh: number } }>('content/cong-trinh-3d.json');
const gt = read<{ anh: { ban_do: { tam: [number, number]; markers: Array<{ latlng: [number, number]; nhan: string }> } } }>('content/gioi-thieu.json');

const gunzip = (p: string) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(p)));

function loadBim() {
  const vtx = gunzip(path.join(ROOT, 'public/data/bim/b64.bin.gz'));
  const eb = gunzip(path.join(ROOT, 'public/data/bim/eb64.bin.gz'));
  const vertices = decodeBimVertices(vtx, core.bim.q, core.bim.C[2]);
  const TE = decodeBimEntities(eb);
  const meshes = splitMeshes(vertices, core.bim.meshes);
  return { vertices, TE, meshes };
}

describe('BIM — giải mã và hình học', () => {
  const { vertices, TE, meshes } = loadBim();

  it('số đỉnh, số tam giác, số cấu kiện, số mesh khớp siêu dữ liệu', () => {
    expect(core.bim.nv).toBe(693495);
    expect(ct3d.bim.so_tam_giac).toBe(231165);
    expect(ct3d.bim.so_cau_kien).toBe(1172);
    expect(ct3d.bim.so_mesh).toBe(75);
    expect(vertices.length / 3).toBe(693495);
    expect(TE.length).toBe(231165);
    expect(meshes.length).toBe(75);
    expect(core.bim.els.length).toBe(1172);
  });

  it('q, C khớp', () => {
    expect(core.bim.q).toBe(0.02);
    expect(core.bim.C).toEqual([532922, 1778467, 0]);
    expect(ct3d.bim.q).toBe(0.02);
    expect(ct3d.bim.C).toEqual([532922, 1778467, 0]);
  });

  it('số tam giác theo nhóm cộng lại bằng 231 165', () => {
    const byGroup = triangleCountByGroup(meshes);
    const sum = Object.values(byGroup).reduce((s, v) => s + v, 0);
    expect(sum).toBe(231165);
    // 75 mesh chia dap 18, nql 45, cong 8, tran 3, nen 1 — theo tài liệu phân tích §2.3.
    const nMesh: Record<string, number> = {};
    for (const m of core.bim.meshes) nMesh[m.g] = (nMesh[m.g] ?? 0) + 1;
    expect(nMesh.nen).toBe(1);
  });

  it('hộp bao cấu kiện: hữu hạn, min ≤ max, cao độ nằm trong khoảng mô hình', () => {
    const EB = entityBoxes(meshes, TE, core.bim.els.length);
    let nValid = 0;
    for (let e = 0; e < core.bim.els.length; e++) {
      const o = e * 6;
      const minZ = EB[o + 2] as number;
      const maxZ = EB[o + 5] as number;
      if (minZ === 1e9) continue;
      nValid++;
      expect(EB[o] as number).toBeLessThanOrEqual(EB[o + 3] as number);
      expect(EB[o + 1] as number).toBeLessThanOrEqual(EB[o + 4] as number);
      expect(minZ).toBeLessThanOrEqual(maxZ);
      expect(minZ).toBeGreaterThan(-100);
      expect(maxZ).toBeLessThan(200);
    }
    expect(nValid).toBeGreaterThan(1000);
  });

  it('entityInfo: đổi X = Northing, Y = Easting, có kích thước/tâm', () => {
    const EB = entityBoxes(meshes, TE, core.bim.els.length);
    let e = -1;
    for (let i = 0; i < core.bim.els.length; i++) if ((EB[i * 6] as number) !== 1e9) {
      e = i;
      break;
    }
    expect(e).toBeGreaterThanOrEqual(0);
    const info = entityInfo(core.bim.els, EB, e, core.bim.C);
    expect(info).not.toBeNull();
    expect(Number.isFinite(info?.rongMatBang)).toBe(true);
    expect(Number.isFinite(info?.cao)).toBe(true);
    expect(info?.tamX).toBeGreaterThan(1777000);
    expect(info?.tamY).toBeGreaterThan(532000);
    const d = entityDimensions(EB, e);
    expect(d.dx).toBeGreaterThanOrEqual(0);
  });

  it('entityTriangles: số đỉnh chia hết cho 9 (tam giác)', () => {
    const EB = entityBoxes(meshes, TE, core.bim.els.length);
    const e = TE[0] as number;
    const tri = entityTriangles(meshes, TE, e);
    expect(tri.length % 9).toBe(0);
    expect((EB[e * 6] as number) !== 1e9).toBe(true);
  });

  it('groupBox: hộp toàn bộ chứa hộp từng hạng mục', () => {
    const all = groupBox(meshes, '');
    for (const g of ['dap', 'cong', 'tran', 'nql']) {
      const b = groupBox(meshes, g);
      if (!Number.isFinite(b.min[0])) continue;
      expect(b.min[0]).toBeGreaterThanOrEqual(all.min[0]);
      expect(b.max[0]).toBeLessThanOrEqual(all.max[0]);
      expect(b.min[1]).toBeGreaterThanOrEqual(all.min[1]);
      expect(b.max[1]).toBeLessThanOrEqual(all.max[1]);
    }
  });

  it('pcaAngle: góc hữu hạn, rotateByAngle giữ độ dài', () => {
    const f = pcaAngle(meshes, 'dap', [0, 0]);
    expect(Number.isFinite(f)).toBe(true);
    const r = rotateByAngle([1, 0, 0], f);
    expect(Math.hypot(r[0], r[1], r[2])).toBeCloseTo(1, 12);
    expect(rotateByAngle([1, 0, 0], 0)).toEqual([1, 0, 0]);
  });

  it('flyTarget: khoảng cách > 0, camera ở phía trên–bên theo hướng', () => {
    const box = groupBox(meshes, 'tran');
    const t = flyTarget(box, [-0.3, -1], 0.62, 38, 16 / 9);
    expect(t.distance).toBeGreaterThan(0);
    expect(t.position[2]).toBeGreaterThan(box.center[2]);
    expect(t.target).toEqual([box.center[0], box.center[1], box.center[2]]);
  });

  it('entityCountByGroup cộng bằng 1 172; materialRows sắp giảm dần, summaryText nhóm nghìn', () => {
    const cnt = entityCountByGroup(core.bim.els);
    expect(Object.values(cnt).reduce((s, v) => s + v, 0)).toBe(1172);
    const rows = materialRows(meshes);
    for (let i = 1; i < rows.length; i++) expect((rows[i - 1] as (typeof rows)[number]).triangles).toBeGreaterThanOrEqual((rows[i] as (typeof rows)[number]).triangles);
    expect(summaryText(1172, 231165, 'Toàn bộ công trình')).toBe('Toàn bộ công trình: 1172 cấu kiện · 231.165 tam giác');
  });
});

describe('mặt cắt công trình', () => {
  const { TE, meshes } = loadBim();
  const box = groupBox(meshes, 'dap');
  void TE;
  const A: [number, number, number] = [box.min[0] + (box.max[0] - box.min[0]) * 0.25, box.center[1], box.max[2]];
  const B: [number, number, number] = [box.min[0] + (box.max[0] - box.min[0]) * 0.75, box.center[1], box.max[2]];

  it('cắt được đập: có khối, L > 0, zmin < zmax, hasDam', () => {
    const cut = cutModel(meshes, () => true, A, B, false);
    expect(cut).not.toBeNull();
    expect(cut?.L).toBeGreaterThan(0);
    expect(cut?.polys.length).toBeGreaterThan(0);
    expect(cut?.hasDam).toBe(true);
    expect((cut?.zmin as number) < (cut?.zmax as number)).toBe(true);
  });

  it('flip đảo A/B nhưng giữ kết quả hình học (L, số khối)', () => {
    const c1 = cutModel(meshes, () => true, A, B, false);
    const c2 = cutModel(meshes, () => true, A, B, true);
    expect(c2?.L).toBeCloseTo(c1?.L as number, 9);
    expect(c2?.polys.length).toBe(c1?.polys.length);
    expect(c2?.A).toEqual(c1?.B);
  });

  it('A ≡ B (L < 0,5) → null', () => {
    expect(cutModel(meshes, () => true, A, A, false)).toBeNull();
  });

  it('thứ tự vật liệu: Đất đắp đứng trước theo MATERIAL_ORDER', () => {
    const cut = cutModel(meshes, () => true, A, B, false);
    const names = cut?.polys.map((p) => p.name) ?? [];
    const iDat = names.findIndex((n) => /đất đắp|Dat dap/i.test(n));
    if (iDat >= 0) expect(iDat).toBe(0);
  });

  it('upperEnvelope = max cao độ các đoạn tại từng cột mẫu', () => {
    const cut = cutModel(meshes, () => true, A, B, false);
    if (!cut) throw new Error('no cut');
    const n = 400;
    const env = upperEnvelope(cut.polys, cut.t0, cut.t1, n);
    expect(env.length).toBe(n);
    const ds = (cut.t1 - cut.t0) / (n - 1);
    for (let k = 0; k < n; k++) {
      const s = cut.t0 + k * ds;
      let exp = NaN;
      for (const P of cut.polys) {
        for (let i = 0; i < P.s.length; i += 4) {
          const sa = P.s[i] as number;
          const sb = P.s[i + 2] as number;
          if (sa === sb) continue;
          const lo = Math.min(sa, sb);
          const hi = Math.max(sa, sb);
          if (s < lo || s > hi) continue;
          const z = (P.s[i + 1] as number) + ((P.s[i + 3] as number) - (P.s[i + 1] as number)) * ((s - sa) / (sb - sa));
          if (!(exp >= z)) exp = z;
        }
      }
      const got = env[k] as number;
      if (exp !== exp) expect(got !== got).toBe(true);
      // env là Float32Array (y bản gốc) — so ở độ chính xác float32.
      else expect(Math.abs(got - exp)).toBeLessThanOrEqual(1e-4);
    }
  });

  it('floodSection: nước lan từ ô ướt, không vượt quá mực nước ở mọi cột ngập', () => {
    // Tuyến đơn giản với A=(0,0,0): đường mặt đất z=30, 5 mẫu giữa ướt sẵn (mask loang).
    const samples = sampleSectionTerrain([0, 0, 0], 1, 0, -50, 50, () => 30, (x) => Math.abs(x) < 5);
    const env = new Float32Array(samples.length).fill(NaN);
    const { bot, wet } = floodSection(samples, env, 35);
    let nWet = 0;
    for (let i = 0; i < samples.length; i++) {
      if (wet[i]) {
        nWet++;
        expect((bot[i] as number) < 35).toBe(true);
      }
    }
    expect(nWet).toBeGreaterThan(0);
    // tường chắn ở hai đầu: mực nước không lan hết tuyến khi wl thấp hơn mặt đất hai bên
    const high = samples.map((s) => ({ ...s, z: Math.abs(s.s) < 30 ? 30 : 40 }));
    const r2 = floodSection(high, env, 35);
    expect(r2.wet[0]).toBe(0);
    expect(r2.wet[high.length - 1]).toBe(0);
  });
});

describe('VN-2000 ↔ WGS84', () => {
  it('khứ hồi fwd → inv: sai số < 0,01 m cho các điểm quanh hồ', () => {
    const pts: Array<[number, number]> = [
      [16.0781, 108.052],
      [16.0812, 108.0592],
      [16.0672, 108.0324],
      [16.0942, 108.0614],
      [16.09, 108.04],
    ];
    for (const [lat, lon] of pts) {
      const en = fwd(lat, lon);
      expect(en.E).toBeGreaterThan(500000);
      expect(en.N).toBeGreaterThan(1770000);
      const back = inv(en.E, en.N, { lat, lon });
      expect(back.residual).toBeLessThan(0.01);
      expect(Math.abs(back.lat - lat)).toBeLessThan(1e-8);
      expect(Math.abs(back.lon - lon)).toBeLessThan(1e-8);
    }
  });

  it('marker đập Hòa Trung (16,0812; 108,0592) → X (Northing) ≈ 1 778 589, Y (Easting) ≈ 532 884', () => {
    const marker = gt.anh.ban_do.markers.find((m) => m.nhan.includes('Đập'));
    expect(marker).toBeDefined();
    const [lat, lon] = (marker as NonNullable<typeof marker>).latlng;
    const en = fwd(lat, lon);
    expect(en.N.toFixed(2)).toBe('1778588.62');
    expect(en.E.toFixed(2)).toBe('532883.99');
  });

  it('toLeaflet trả residual nhỏ', () => {
    const r = toLeaflet(532922, 1778467);
    expect(r.residual).toBeLessThan(0.01);
    expect(r.lat).toBeGreaterThan(16);
    expect(r.lat).toBeLessThan(16.2);
    expect(r.lng).toBeGreaterThan(108);
    expect(r.lng).toBeLessThan(108.2);
  });
});
