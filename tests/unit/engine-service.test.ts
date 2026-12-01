import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import { EngineService } from '../../src/workers/engine-service.ts';
import type { TerrainMeta } from '../../src/engine/types.ts';

/**
 * EngineService (dùng trong Web Worker) — kiểm chứng đường ống thật:
 * giải nén → giải mã → loang nước trong worker phải cho CÙNG F/W với golden,
 * và "hủy tác vụ cũ" phải loại kết quả của yêu cầu cũ.
 *
 * Không giả lập worker: gọi trực tiếp lớp service như `terrain.worker.ts` gọi.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

const diaHinh = read<{ bo: Array<TerrainMeta & { cao_trinh_tran: number }> }>('content/dia-hinh.json');
const golden = read<{ terrain: Record<string, { flood: Record<string, { cells: number; F_km2: number; W_tr_m3: number }> }> }>('reference/golden/golden-values.json');

/** Đọc NGUYÊN byte file .bin.gz — worker tự giải nén (đúng giao kèo của `load-terrain`). */
function gz(id: string, file: string): Uint8Array {
  return new Uint8Array(fs.readFileSync(path.join(ROOT, 'public/data/terrain', id, file)));
}

describe('EngineService — worker path', () => {
  const svc = new EngineService();

  it('nạp 2026 + loang 41,10 cho đúng F/W golden', async () => {
    const meta = diaHinh.bo.find((b) => b.id === '2026') as TerrainMeta & { cao_trinh_tran: number };
    const load = await svc.loadTerrain({ type: 'load-terrain', id: 1, key: '2026', meta, z: gz('2026', 'z.bin.gz'), src: gz('2026', 'src.bin.gz'), ho: gz('2026', 'ho.bin.gz') });
    expect(load.type).toBe('loaded');

    const r = svc.flood({ type: 'flood', id: 2, key: '2026', z0: 41.1, caoTrinhTran: meta.cao_trinh_tran, wantMask: true });
    expect(r.type).toBe('flooded');
    if (r.type !== 'flooded') throw new Error('flood failed');
    const exp = golden.terrain['2026']?.flood['41.1'] as { cells: number; F_km2: number; W_tr_m3: number };
    expect(r.cells).toBe(exp.cells);
    expect(Math.abs(r.F_km2 - exp.F_km2)).toBeLessThanOrEqual(1e-9);
    expect(Math.abs(r.W_tr_m3 - exp.W_tr_m3)).toBeLessThanOrEqual(1e-9);
    expect(r.mask?.length).toBe(1036 * 1098);
  });

  it('hủy tác vụ cũ: yêu cầu id nhỏ hơn id mới nhất trả superseded', async () => {
    const r1 = svc.flood({ type: 'flood', id: 10, key: '2026', z0: 37.15, caoTrinhTran: 45.3, wantMask: false });
    expect(r1.type).toBe('flooded');
    const rOld = svc.flood({ type: 'flood', id: 9, key: '2026', z0: 43.26, caoTrinhTran: 45.3, wantMask: false });
    expect(rOld.type).toBe('superseded');
    const rNew = svc.flood({ type: 'flood', id: 11, key: '2026', z0: 43.26, caoTrinhTran: 45.3, wantMask: false });
    expect(rNew.type).toBe('flooded');
  });

  it('nạp BIM + cắt mặt cắt: có khối, bao trên, nước', async () => {
    const core = read<{ bim: { C: number[]; q: number; nv: number; meshes: Array<{ g: string; m: string; c: number[]; t: number; o: number; n: number }>; els: unknown[] } }>('reference/data/core.slim.json');
    const metas = core.bim.meshes.map((m) => ({ g: m.g, m: m.m, c: [m.c[0] ?? 0, m.c[1] ?? 0, m.c[2] ?? 0] as [number, number, number], t: m.t, o: m.o, n: m.n }));
    const res = await svc.loadBim({
      type: 'load-bim',
      id: 20,
      q: core.bim.q,
      cz: core.bim.C[2] ?? 0,
      meshes: metas,
      // Truyền NGUYÊN byte file `.bin.gz` — đúng giao kèo của `load-bim` (worker tự giải nén).
      b64: new Uint8Array(fs.readFileSync(path.join(ROOT, 'public/data/bim/b64.bin.gz'))),
      eb64: new Uint8Array(fs.readFileSync(path.join(ROOT, 'public/data/bim/eb64.bin.gz'))),
      entityCount: core.bim.els.length,
    });
    expect(res.type).toBe('bim-loaded');
    if (res.type !== 'bim-loaded') throw new Error('bim load failed');
    expect(res.meshes).toBe(75);
    expect(res.entities).toBe(1172);
    // Đỉnh đã giải mã + chỉ số cấu kiện mỗi tam giác đi kèm để luồng chính dựng hình.
    expect(res.vertices.length).toBe(core.bim.nv * 3);
    expect(res.TE.length).toBe(core.bim.meshes.reduce((s, m) => s + m.n, 0) / 3);
    expect(res.boxes.length).toBe(core.bim.els.length * 6);

    // lấy hộp đập để chọn A/B giữa đập
    const EB = res.boxes;
    let minX = Infinity;
    let maxX = -Infinity;
    let cy = 0;
    let nDap = 0;
    for (let e = 0; e < core.bim.els.length; e++) {
      if ((EB[e * 6] as number) === 1e9) continue;
      minX = Math.min(minX, EB[e * 6] as number);
      maxX = Math.max(maxX, EB[e * 6 + 3] as number);
      cy += ((EB[e * 6 + 1] as number) + (EB[e * 6 + 4] as number)) / 2;
      nDap++;
    }
    cy /= nDap;
    expect(nDap).toBeGreaterThan(0);
    const cut = svc.cut({ type: 'cut', id: 21, A: [minX + (maxX - minX) * 0.4, cy, 60], B: [minX + (maxX - minX) * 0.6, cy, 60], flip: false, solo: '' });
    expect(cut.type).toBe('cut');
    if (cut.type !== 'cut') throw new Error('cut failed');
    expect(cut.cut.polys.length).toBeGreaterThan(0);
    expect(cut.env.length).toBeGreaterThan(0);
  });

  it('mặt cắt địa hình qua worker: trả series, transfer mảng', async () => {
    // Tuyến qua giữa hồ 2026: E0 531083, N0 1779343, nx 1036 × ny 1098, dx 2 m.
    const E0 = 531083 + 500 * 2;
    const N0 = 1779343 - 550 * 2;
    const r = svc.profile({ type: 'profile', id: 30, keys: ['2026'], current: '2026', A: [E0, N0], B: [E0 + 600, N0], colors: {} });
    expect(r.type).toBe('profile');
    if (r.type !== 'profile') throw new Error('profile failed');
    expect(r.series.length).toBe(1);
    expect(r.n).toBeGreaterThan(2);
    expect(r.series[0]?.cur).toBe(true);
  });
});
