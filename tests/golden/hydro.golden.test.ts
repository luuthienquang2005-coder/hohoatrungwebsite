import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

import { simulateFlood, lin, outletFlow, DEFAULT_ROUTING } from '../../src/engine/routing.ts';
import { interp, xHit } from '../../src/engine/zfv.ts';
import { allYearStats, chainExtremes, chainKpis, suspectPoints, dayPos, isLeap, totals, dailyBand, yearKpis, ddmmyyyy } from '../../src/engine/wl-stats.ts';
import { buildSpillPath, buildSpillWater, createJetParticles, stepJet } from '../../src/engine/spillway.ts';
import { buildSpillPath as _bsp } from '../../src/engine/spillway.ts';
import { vn } from '../../src/engine/format.ts';
import type { BimFlowParams, FloodHydrograph, WaterLevelData, ZfvTable } from '../../src/engine/types.ts';

void _bsp;

/**
 * Golden — Mô phỏng lũ, Z~F~V, mực nước, Q qua tràn (CLAUDE.md §11).
 *
 * So với `reference/golden/golden-values.json`:
 *  - `flood`: mọi trận × z14/z23 — số bước, đỉnh Q đến/xả, Zmax, giờ đạt, Z cuối,
 *    và MẪU mỗi 100 bước (sai số ≤ 1e-9).
 *  - `zfv`: F/V tại các mức có sẵn (đúng từng bit nếu cùng công thức, so ≤ 1e-9).
 *  - `mucnuoc`: từng năm (max/min/avg/im/in_/n/len/partial), điểm nghi vấn.
 *  - `bimFlow`: Q qua tràn ở các mức.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

const golden = read<{
  flood: Record<string, { steps: number; tend_h: number; Qin_max: number; t_Qin_max_h: number; Qout_max: number; Z_max: number; t_Zmax_h: number; Z_end: number; sample_every_100: number[] }>;
  zfv: Record<string, { F_1e6m2: number; V_1e6m3: number }>;
  bimFlow: Record<string, number>;
  mucnuoc: {
    y0: number;
    years: number;
    perYear: Array<{ y: number; max: number | null; min: number | null; avg: number | null; im: number; in_: number; n: number; len: number; partial: boolean }>;
    nghi_van_1_ngay: Array<{ ngay: string; truoc_m: number; gia_tri_m: number; sau_m: number }>;
  };
}>('reference/golden/golden-values.json');

const dataZfv = read<{ z14: ZfvTable; z23: ZfvTable }>('public/data/zfv.json');
const dataFl = read<{ tran: Array<{ khoa: string; duong: FloodHydrograph }>; tham_so: { zbt: number; B: number; m: number; g: number; dt_s: number } }>('content/mo-phong-lu.json');
const dataMn = read<{ y0: number; d: Array<Array<number | null>> }>('public/data/mucnuoc.json');
const contentCt3d = read<{ flow: BimFlowParams & { m_goc_bim?: number } }>('content/cong-trinh-3d.json');

const TOL = 1e-9;

/* ---------------- Mô phỏng lũ ---------------- */
describe('mô phỏng lũ — golden mọi trận × z14/z23', () => {
  const params = { zbt: dataFl.tham_so.zbt, B: dataFl.tham_so.B, m: dataFl.tham_so.m, g: dataFl.tham_so.g, dt: dataFl.tham_so.dt_s };

  it('tham số content khớp hằng số gốc (ZBT 41,10; B 40; M 0,385; dt 30; g 9,81)', () => {
    expect(params).toEqual({ zbt: 41.1, B: 40, m: 0.385, g: 9.81, dt: 30 });
    expect(DEFAULT_ROUTING).toEqual(params);
  });

  for (const src of ['z14', 'z23'] as const) {
    for (const storm of dataFl.tran) {
      const key = `${src}.${storm.khoa}`;
      it(`${key}`, () => {
        const exp = golden.flood[key];
        expect(exp).toBeDefined();
        const g = exp as NonNullable<typeof exp>;
        const r = simulateFlood(storm.duong, baseZfv(src), params);
        expect(r.t.length).toBe(g.steps);
        expect(r.tend).toBe(g.tend_h);
        expect(Math.abs((r.qi[r.iQi] as number) - g.Qin_max)).toBeLessThanOrEqual(TOL);
        expect(Math.abs((r.t[r.iQi] as number) - g.t_Qin_max_h)).toBeLessThanOrEqual(TOL);
        expect(Math.abs((r.qo[r.iQo] as number) - g.Qout_max)).toBeLessThanOrEqual(TOL);
        expect(Math.abs((r.z[r.iZ] as number) - g.Z_max)).toBeLessThanOrEqual(TOL);
        expect(Math.abs((r.t[r.iZ] as number) - g.t_Zmax_h)).toBeLessThanOrEqual(TOL);
        expect(Math.abs((r.z[r.z.length - 1] as number) - g.Z_end)).toBeLessThanOrEqual(TOL);
        const samples: number[] = [];
        for (let i = 0; i < r.z.length; i += 100) samples.push(r.z[i] as number);
        expect(samples.length).toBe(g.sample_every_100.length);
        for (let i = 0; i < samples.length; i++) {
          const d = Math.abs((samples[i] as number) - (g.sample_every_100[i] as number));
          if (d > TOL) throw new Error(`Bước ${i * 100}: ${samples[i]} lệch golden ${g.sample_every_100[i]}`);
        }
      });
    }
  }

  it('lin(): kẹp dưới bằng điểm đầu; nội suy; ngoại suy trên theo 2 điểm cuối', () => {
    const xs = [0, 10, 20];
    const ys = [100, 200, 400];
    expect(lin(xs, ys, -5)).toBe(100);
    expect(lin(xs, ys, 15)).toBe(300);
    // Ngoại suy theo 2 điểm cuối (10,200)-(20,400): hệ số 20/m → x=30 cho 600 (KHÔNG phải 800).
    expect(lin(xs, ys, 30)).toBe(600);
  });

  it('outletFlow(): 0 ở/below ngưỡng; đúng công thức m·B·√(2g)·H^1,5', () => {
    expect(outletFlow(41.1, DEFAULT_ROUTING)).toBe(0);
    expect(outletFlow(41.0, DEFAULT_ROUTING)).toBe(0);
    const h = 2.16;
    // So tuyệt đối ≤ 1e-9 (chuẩn golden), không dùng toBeCloseTo với độ chính xác mặc định.
    expect(Math.abs(outletFlow(41.1 + h, DEFAULT_ROUTING) - 0.385 * 40 * Math.sqrt(2 * 9.81) * Math.pow(h, 1.5))).toBeLessThanOrEqual(TOL);
  });
});

function baseZfv(src: 'z14' | 'z23'): ZfvTable {
  return dataZfv[src];
}

/* ---------------- Z~F~V ---------------- */
describe('Z~F~V — golden và quy tắc nội suy/ngoại suy', () => {
  for (const key of Object.keys(golden.zfv)) {
    const [srcRaw, zRaw] = key.split('@');
    const src = srcRaw as 'z14' | 'z23';
    const z = Number(zRaw);
    it(`${key}: F và V`, () => {
      const exp = golden.zfv[key] as NonNullable<(typeof golden.zfv)[string]>;
      const tab = dataZfv[src];
      expect(Math.abs(interp(tab, z, 1) - exp.F_1e6m2)).toBeLessThanOrEqual(TOL);
      expect(Math.abs(interp(tab, z, 2) - exp.V_1e6m3)).toBeLessThanOrEqual(TOL);
    });
  }

  it('kẹp dưới bằng dòng đầu', () => {
    const tab = dataZfv.z14;
    expect(interp(tab, 0, 2)).toBe((tab[0] as [number, number, number])[2]);
  });

  it('ngoại suy trên đỉnh theo 2 dòng cuối', () => {
    const tab = dataZfv.z14;
    const n = tab.length;
    const a = tab[n - 2] as [number, number, number];
    const b = tab[n - 1] as [number, number, number];
    const z = b[0] + 2;
    const expectV = b[2] + ((b[2] - a[2]) * (z - b[0])) / (b[0] - a[0]);
    expect(Math.abs(interp(tab, z, 2) - expectV)).toBeLessThanOrEqual(TOL);
  });

  it('xHit(): chạm mái thượng lưu tại đúng cao độ', () => {
    const mc = read<{ top: Array<[number, number]> }>('public/data/dieu-tiet-mat-cat.json');
    const x = xHit(mc.top, 41.1);
    expect(Number.isFinite(x)).toBe(true);
    // thử tuyến: tại cao độ MNC (thấp nhất) trả x mép trái; tại trên đỉnh trả x điểm cuối
    expect(xHit(mc.top, 0)).toBe((mc.top[0] as [number, number])[0]);
    expect(xHit(mc.top, 999)).toBe((mc.top[mc.top.length - 1] as [number, number])[0]);
  });
});

/* ---------------- Mực nước ---------------- */
describe('mực nước — golden từng năm + toàn chuỗi', () => {
  const data: WaterLevelData = { y0: dataMn.y0, d: dataMn.d };

  it('hằng số cơ bản: 36 năm, 12 326 ngày có số liệu, 823 ngày thiếu', () => {
    expect(data.y0).toBe(golden.mucnuoc.y0);
    expect(data.d.length).toBe(golden.mucnuoc.years);
    expect(totals(data)).toEqual({ have: 12326, missing: 823, years: 36 });
  });

  it('mọi năm khớp golden (max/min/avg/im/in_/n/len/partial)', () => {
    const stats = allYearStats(data);
    expect(stats.length).toBe(golden.mucnuoc.perYear.length);
    for (let k = 0; k < stats.length; k++) {
      const s = stats[k] as (typeof stats)[number];
      const g = golden.mucnuoc.perYear[k] as NonNullable<(typeof golden.mucnuoc.perYear)[number]>;
      expect(s.y).toBe(g.y);
      expect(s.max).toBe(g.max);
      expect(s.min).toBe(g.min);
      // Phải cùng null-hay-không TRƯỚC, rồi mới so số — nếu không `null <= 0` luôn đúng (pass rỗng).
      if (s.avg === null || g.avg === null) expect(s.avg).toBe(g.avg);
      else expect(Math.abs(s.avg - g.avg)).toBeLessThanOrEqual(TOL);
      expect(s.im).toBe(g.im);
      expect(s.inMin).toBe(g.in_);
      expect(s.n).toBe(g.n);
      expect(s.len).toBe(g.len);
      expect(s.partial).toBe(g.partial);
    }
  });

  it('năm thiếu: n < len·0,9 — 2017, 2019, 2020, 2021, 2025', () => {
    const partialYears = allYearStats(data)
      .filter((r) => r.partial)
      .map((r) => r.y);
    expect(partialYears).toEqual([2017, 2019, 2020, 2021, 2025]);
  });

  it('điểm nghi vấn 1 ngày khớp danh sách golden (D6)', () => {
    const pts = suspectPoints(data);
    expect(pts.length).toBe(golden.mucnuoc.nghi_van_1_ngay.length);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i] as (typeof pts)[number];
      const g = golden.mucnuoc.nghi_van_1_ngay[i] as NonNullable<(typeof golden.mucnuoc.nghi_van_1_ngay)[number]>;
      expect(p.ngay).toBe(g.ngay);
      expect(p.truoc_m).toBe(g.truoc_m);
      expect(p.gia_tri_m).toBe(g.gia_tri_m);
      expect(p.sau_m).toBe(g.sau_m);
    }
  });

  it('KPI toàn chuỗi: cao nhất 44,43 m (2010, ngày 01/01), thấp nhất 24,60 m (1998)', () => {
    const r = chainKpis(data, 41.1, 26.5);
    expect(vn(r.gx as number)).toBe('44,43');
    expect(r.yx).toBe(2010);
    expect(r.ix).toBe(0);
    expect(vn(r.gn as number)).toBe('24,60');
    expect(r.yn).toBe(1998);
    expect(r.inn).toBe(245);
    // Đếm ngày của nhánh "toàn chuỗi" (04-mucnuoc-chart.js `kpis()` — 44 43/41,1/26,5).
    expect(r.above).toBe(2332);
    expect(r.below).toBe(332);
    expect(r.missing).toBe(823);
    expect(r.total).toBe(12326);
    // Giờ + ngày của cực trị in bằng dOf(yx,ix) / dOf(yn,inn).
    expect(ddmmyyyy(r.yx, r.ix)).toBe('01/01/2010');
    expect(ddmmyyyy(r.yn, r.inn)).toBe('03/09/1998');
  });

  it('cực trị theo loại (bỏ năm thiếu): Lớn nhất/Nhỏ nhất/Trung bình', () => {
    const stats = allYearStats(data);
    const exMax = chainExtremes(stats, 'max');
    expect(vn(statMax(exMax.hi) as number)).toBe('44,43');
    expect(exMax.hi?.y).toBe(2010);
    expect(exMax.count).toBe(31);
    const exMin = chainExtremes(stats, 'min');
    expect(vn(statMin(exMin.lo) as number)).toBe('24,60');
    expect(exMin.lo?.y).toBe(1998);
    const exAvg = chainExtremes(stats, 'avg');
    expect(exAvg.count).toBe(31);
    expect(Number.isFinite(exAvg.avg)).toBe(true);
  });

  it('dayPos(): năm thường bỏ vị trí 59 (29/2); năm nhuận giữ', () => {
    expect(isLeap(2024)).toBe(true);
    expect(isLeap(2023)).toBe(false);
    expect(isLeap(2000)).toBe(true);
    expect(isLeap(1900)).toBe(false);
    expect(dayPos(2024, 59)).toBe(59);
    expect(dayPos(2023, 59)).toBe(60);
    expect(dayPos(2023, 58)).toBe(58);
  });

  it('dailyBand(): 366 vị trí, mỗi vị trí mn ≤ md ≤ mx', () => {
    const band = dailyBand(data);
    expect(band.length).toBe(366);
    for (const b of band) {
      if (!b) continue;
      expect(b.mn).toBeLessThanOrEqual(b.md);
      expect(b.md).toBeLessThanOrEqual(b.mx);
    }
    expect(band[59]).not.toBeNull();
  });
});

function statMax(r: { max: number | null } | null): number | null {
  return r ? r.max : null;
}

function statMin(r: { min: number | null } | null): number | null {
  return r ? r.min : null;
}

/* ---------------- Q qua tràn ---------------- */
describe('Q qua tràn — golden cảnh BIM', () => {
  // Golden sinh với m = 0,387 (core.bim.flow). Engine nhận m làm THAM SỐ nên phải khớp ở 0,387.
  const flowGoc: BimFlowParams = { ...contentCt3d.flow, m: contentCt3d.flow.m_goc_bim ?? 0.387 };

  for (const zRaw of Object.keys(golden.bimFlow)) {
    const z = Number(zRaw);
    it(`z = ${zRaw} m (m = 0,387 — giá trị gốc)`, () => {
      const H = z - flowGoc.nguong;
      const Q = H > 0.005 ? flowGoc.m * Math.sqrt(2 * 9.81) * Math.pow(H, 1.5) * flowGoc.B : 0;
      expect(Math.abs(Q - (golden.bimFlow[zRaw] as number))).toBeLessThanOrEqual(TOL);
    });
  }

  it('D2: với m = 0,385 (nội dung chốt), Q @43,26 ≈ 216,55 và @43,62 ≈ 272,88', () => {
    const flow: BimFlowParams = { ...contentCt3d.flow, m: 0.385 };
    const q = (z: number) => flow.m * flow.B * Math.sqrt(2 * 9.81) * Math.pow(z - flow.nguong, 1.5);
    expect(vn(q(43.26))).toBe('216,55');
    expect(vn(q(43.62))).toBe('272,88');
  });

  it('dưới ngưỡng tràn: Q = 0', () => {
    const w = buildSpillWater(buildSpillPath(contentCt3d.flow), contentCt3d.flow, 41.1);
    expect(w.on).toBe(false);
    expect(w.Q).toBe(0);
  });

  it('trên ngưỡng: Q, hc, v0, hj dương; mặt nước đúng số mặt cắt', () => {
    const path = buildSpillPath(contentCt3d.flow);
    const w = buildSpillWater(path, contentCt3d.flow, 43.26);
    expect(w.on).toBe(true);
    expect(w.Q).toBeGreaterThan(0);
    expect(w.hc).toBeGreaterThan(0);
    expect(w.v0).toBeGreaterThan(0);
    expect(w.hj).toBeGreaterThan(0);
    expect(w.position.length).toBe(path.sections.length * 6);
    expect(w.index.length).toBe((path.sections.length - 1) * 6);
    // mặt nước luôn trên đáy mặt cắt
    for (let i = 0; i < path.sections.length; i++) {
      expect((w.zTop[i] as number) > (path.sections[i] as { zBed: number }).zBed).toBe(true);
    }
  });

  it('tia phun: hạt rơi xuống theo thời gian, luôn dưới đỉnh mũi phun', () => {
    const path = buildSpillPath(contentCt3d.flow);
    const w = buildSpillWater(path, contentCt3d.flow, 43.26);
    let seed = 1234567;
    const rand = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const parts = createJetParticles(900, rand);
    const p0 = stepJet(path, parts, w, 0.016);
    expect(p0.length).toBe(900 * 3);
    let moved = 0;
    const p1 = stepJet(path, parts, w, 0.016);
    for (let i = 0; i < 900; i++) {
      if (p0[i * 3 + 2] !== p1[i * 3 + 2]) moved++;
      expect(Number.isFinite(p1[i * 3 + 2] as number)).toBe(true);
    }
    expect(moved).toBeGreaterThan(0);
  });
});

describe('mực nước — KPI chế độ "Theo năm" (04-mucnuoc-chart.js: stats + kpis)', () => {
  const data: WaterLevelData = { y0: dataMn.y0, d: dataMn.d };

  it('năm 2025: đếm ngày dưới MNC/trên MNDBT, thiếu, đầu/cuối, Δ cuối−đầu (25,888…)', () => {
    const k = yearKpis(data, 2025, 41.1, 26.5);
    expect(k.empty).toBe(false);
    expect(k.max).toBe(41.5);
    expect(k.min).toBe(39.85);
    expect(k.miss).toBe(163); // 365 − 202
    expect(k.first).toBe(0);
    expect(k.last).toBe(201);
    expect(k.len).toBe(365);
    expect(k.below).toBe(0);
    expect(k.above).toBe(62); // 62 ngày mực nước trên MNDBT trong 202 ngày có số liệu
    expect(vn(k.delta as number)).toBe('-0,30');
  });

  it('năm 2010: cao nhất 44,43 đúng ngày 01/01 (i = 0), Δ cuối−đầu âm', () => {
    const k = yearKpis(data, 2010, 41.1, 26.5);
    expect(vn(k.max as number)).toBe('44,43');
    expect(k.im).toBe(0);
    expect(k.above).toBeGreaterThan(0);
    expect(k.delta as number).toBeLessThan(0);
  });

  it('năm đủ số liệu: miss = 0, first = 0, last = len−1 (trừ 29/2 nhuận)', () => {
    const k = yearKpis(data, 1990, 41.1, 26.5);
    expect(k.miss).toBe(0);
    expect(k.first).toBe(0);
    expect(k.last).toBe(364);
    expect(k.empty).toBe(false);
  });

  it('năm rỗng hoàn toàn → empty = true, delta = null', () => {
    const k = yearKpis({ y0: 1, d: [[null, null]] }, 1, 41.1, 26.5);
    expect(k.empty).toBe(true);
    expect(k.delta).toBeNull();
    expect(k.first).toBeNull();
  });
});
