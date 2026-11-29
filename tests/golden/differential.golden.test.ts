import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { lin, simulateFlood, DEFAULT_ROUTING } from '../../src/engine/routing.ts';
import { interp, xHit } from '../../src/engine/zfv.ts';
import { allYearStats, chainExtremes, chainKpis, suspectPoints, dailyBand } from '../../src/engine/wl-stats.ts';
import type { WaterLevelData, ZfvTable } from '../../src/engine/types.ts';

/**
 * Kiểm chứng vi sai (differential fuzz) — bản port phải cho KẾT QUẢ BIT-FOR-BIT trùng
 * đoạn mã gốc chép nguyên văn (sao chép từ `reference/js/*`) trên đầu vào ngẫu nhiên tất định.
 *
 * Bổ sung cho test golden: golden chỉ kiểm các mức có sẵn; test này quét 20 000 ca ngẫu nhiên
 * cho mỗi phép nội suy, 40 trận lũ ngẫu nhiên, và toàn bộ chuỗi mực nước.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const J = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

type Pt = readonly [number, number];
type FloodPt = readonly [number, number];

/* ---------- mã gốc chép nguyên văn ---------- */
function linO(xs: number[], ys: number[], x: number): number {
  if (x <= (xs[0] as number)) return ys[0] as number;
  for (let i = 1; i < xs.length; i++)
    if (x <= (xs[i] as number)) return (ys[i - 1] as number) + (((ys[i] as number) - (ys[i - 1] as number)) * (x - (xs[i - 1] as number))) / ((xs[i] as number) - (xs[i - 1] as number));
  const n = xs.length;
  return (ys[n - 1] as number) + (((ys[n - 1] as number) - (ys[n - 2] as number)) * (x - (xs[n - 1] as number))) / ((xs[n - 1] as number) - (xs[n - 2] as number));
}
function interpO(tab: number[][], z: number, col: number): number {
  if (z <= (tab[0] as number[])[0]!) return (tab[0] as number[])[col]!;
  for (let i = 1; i < tab.length; i++)
    if (z <= (tab[i] as number[])[0]!) {
      const a = tab[i - 1] as number[];
      const b = tab[i] as number[];
      const t = (z - (a[0] as number)) / ((b[0] as number) - (a[0] as number));
      return (a[col] as number) + ((b[col] as number) - (a[col] as number)) * t;
    }
  const n = tab.length;
  const a2 = tab[n - 2] as number[];
  const b2 = tab[n - 1] as number[];
  return (b2[col] as number) + (((b2[col] as number) - (a2[col] as number)) * (z - (b2[0] as number))) / ((b2[0] as number) - (a2[0] as number));
}
function xHitO(T: number[][], z: number): number {
  for (let i = 0; i < T.length; i++)
    if ((T[i] as number[])[1]! >= z) {
      if (i === 0) return (T[0] as number[])[0]!;
      const a = T[i - 1] as number[];
      const b = T[i] as number[];
      return (a[0] as number) + (((b[0] as number) - (a[0] as number)) * (z - (a[1] as number))) / ((b[1] as number) - (a[1] as number));
    }
  return (T[T.length - 1] as number[])[0]!;
}

function rng(seed0: number): () => number {
  let seed = seed0;
  return () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
}

describe('vi sai — nội suy và mô phỏng', () => {
  it('lin() trùng bản gốc trên 20 000 ca ngẫu nhiên', () => {
    const rnd = rng(1);
    for (let t = 0; t < 20000; t++) {
      const n = 2 + Math.floor(rnd() * 5);
      const xs: number[] = [];
      let acc = rnd() * 10;
      for (let i = 0; i < n; i++) {
        acc += 1 + rnd() * 5;
        xs.push(acc);
      }
      const ys = xs.map(() => rnd() * 1000);
      const x = (xs[0] as number) - 5 + rnd() * ((xs[n - 1] as number) - (xs[0] as number) + 15);
      expect(lin(xs, ys, x)).toBe(linO(xs, ys, x));
    }
  });

  it('interp() trùng bản gốc trên 20 000 bảng ngẫu nhiên (cả cột F và V)', () => {
    const rnd = rng(7);
    for (let t = 0; t < 20000; t++) {
      const n = 3 + Math.floor(rnd() * 6);
      const tab: number[][] = [];
      let z = 20 + rnd() * 2;
      for (let i = 0; i < n; i++) {
        z += 0.5 + rnd() * 3;
        tab.push([z, rnd() * 5, rnd() * 100]);
      }
      const zz = (tab[0] as number[])[0]! - 5 + rnd() * ((tab[n - 1] as number[])[0]! - (tab[0] as number[])[0]! + 15);
      for (const col of [1, 2] as const) expect(interp(tab as unknown as ZfvTable, zz, col)).toBe(interpO(tab, zz, col));
    }
  });

  it('xHit() trùng bản gốc trên 20 000 ca ngẫu nhiên', () => {
    const rnd = rng(11);
    for (let t = 0; t < 20000; t++) {
      const n = 2 + Math.floor(rnd() * 6);
      const top: number[][] = [];
      let z = 20 + rnd() * 2;
      for (let i = 0; i < n; i++) {
        z += 0.5 + rnd() * 3;
        top.push([rnd() * 100, z]);
      }
      const zz = 20 + rnd() * 15;
      const a = xHit(top as unknown as ReadonlyArray<Pt>, zz);
      const b = xHitO(top, zz);
      expect(Object.is(a, b) || (Number.isNaN(a) && Number.isNaN(b))).toBe(true);
    }
  });

  it('simulateFlood() trùng bản gốc trên 40 trận lũ ngẫu nhiên (z14/z23)', () => {
    const rnd = rng(13);
    const zfv = J<{ z14: ZfvTable; z23: ZfvTable }>('public/data/zfv.json');
    for (let t = 0; t < 40; t++) {
      const n = 5 + Math.floor(rnd() * 20);
      const h: Array<[number, number]> = [];
      for (let i = 0; i < n; i++) h.push([i * (0.5 + rnd() * 1.5), rnd() * 400]);
      h.sort((a, b) => a[0] - b[0]);
      let last = -1;
      const hh: FloodPt[] = [];
      for (const p of h)
        if (p[0] > last) {
          hh.push(p);
          last = p[0];
        }
      const tab = t % 2 ? zfv.z14 : zfv.z23;
      const r = simulateFlood(hh, tab, DEFAULT_ROUTING);
      const zs = tab.map((x) => x[0]);
      const vs = tab.map((x) => x[2] * 1e6);
      const T = hh.map((p) => p[0]);
      const Q = hh.map((p) => p[1]);
      const tend = T[T.length - 1] as number;
      const dt = 30;
      const nn = Math.round((tend * 3600) / dt);
      const qo = (z: number) => (z > 41.1 ? 0.385 * 40 * Math.sqrt(2 * 9.81) * Math.pow(z - 41.1, 1.5) : 0);
      let v = linO(zs, vs, 41.1);
      for (let k = 0; k <= nn; k++) {
        const tt = (k * dt) / 3600;
        const z = linO(vs, zs, v);
        const qi = linO(T, Q, tt);
        const q = qo(z);
        expect(r.z[k]).toBe(z);
        expect(r.qi[k]).toBe(qi);
        expect(r.qo[k]).toBe(q);
        const z2 = linO(vs, zs, v + ((qi - q) * dt) / 2);
        const qi2 = linO(T, Q, tt + dt / 7200);
        v += (qi2 - qo(z2)) * dt;
      }
      expect(r.z.length).toBe(nn + 1);
    }
  });
});

describe('vi sai — thống kê mực nước', () => {
  it('thống kê năm, cực trị, KPI chuỗi, điểm nghi vấn, dải ngày trùng bản gốc', () => {
    const mn = J<{ y0: number; d: Array<Array<number | null>> }>('public/data/mucnuoc.json');
    const data: WaterLevelData = { y0: mn.y0, d: mn.d };
    const Y0 = mn.y0;
    const D = mn.d;
    const NY = D.length;

    const R: Array<{ y: number; max: number | null; min: number | null; avg: number | null; im: number; in_: number; n: number; len: number }> = [];
    for (let k = 0; k < NY; k++) {
      const a = D[k] as Array<number | null>;
      let mx: number | null = null;
      let mnv: number | null = null;
      let im = 0;
      let in_ = 0;
      let s = 0;
      let n = 0;
      for (let i = 0; i < a.length; i++) {
        const raw = a[i];
        if (raw == null) continue;
        const v = raw / 100;
        n++;
        s += v;
        if (mx == null || v > mx) {
          mx = v;
          im = i;
        }
        if (mnv == null || v < mnv) {
          mnv = v;
          in_ = i;
        }
      }
      R.push({ y: Y0 + k, max: mx, min: mnv, avg: n ? s / n : null, im, in_, n, len: a.length });
    }
    const ours = allYearStats(data);
    for (let k = 0; k < NY; k++) {
      const a = R[k] as (typeof R)[number];
      const b = ours[k] as (typeof ours)[number];
      expect(b.max).toBe(a.max);
      expect(b.min).toBe(a.min);
      expect(b.avg).toBe(a.avg);
      expect(b.im).toBe(a.im);
      expect(b.inMin).toBe(a.in_);
      expect(b.n).toBe(a.n);
      expect(b.len).toBe(a.len);
    }

    const partial = (r: { n: number; len: number }) => r.n < r.len * 0.9;
    for (const kind of ['max', 'min', 'avg'] as const) {
      let hi: (typeof R)[number] | null = null;
      let lo: (typeof R)[number] | null = null;
      let s = 0;
      let c = 0;
      const val = (r: (typeof R)[number]) => r[kind];
      for (const r of R) {
        const v = val(r);
        if (v == null || partial(r)) continue;
        if (!hi || v > (val(hi) as number)) hi = r;
        if (!lo || v < (val(lo) as number)) lo = r;
        s += v;
        c++;
      }
      const e = chainExtremes(ours, kind);
      expect(e.hi?.y).toBe((hi as unknown as (typeof R)[number]).y);
      expect(e.lo?.y).toBe((lo as unknown as (typeof R)[number]).y);
      expect(e.avg).toBe(s / c);
      expect(e.count).toBe(c);
    }

    const MNDBT = 41.1;
    const MNC = 26.5;
    let gx: number | null = null;
    let gn: number | null = null;
    let yx = 0;
    let yn = 0;
    let ix = 0;
    let inn = 0;
    let tot = 0;
    let miss = 0;
    let ab = 0;
    let be = 0;
    for (let k = 0; k < NY; k++) {
      const a2 = D[k] as Array<number | null>;
      for (let i = 0; i < a2.length; i++) {
        const raw = a2[i];
        if (raw == null) {
          miss++;
          continue;
        }
        const v = raw / 100;
        tot++;
        if (gx == null || v > gx) {
          gx = v;
          yx = Y0 + k;
          ix = i;
        }
        if (gn == null || v < gn) {
          gn = v;
          yn = Y0 + k;
          inn = i;
        }
        if (v > MNDBT) ab++;
        if (v < MNC) be++;
      }
    }
    const r = chainKpis(data, MNDBT, MNC);
    expect(r.gx).toBe(gx);
    expect(r.gn).toBe(gn);
    expect(r.yx).toBe(yx);
    expect(r.yn).toBe(yn);
    expect(r.ix).toBe(ix);
    expect(r.inn).toBe(inn);
    expect(r.above).toBe(ab);
    expect(r.below).toBe(be);
    expect(r.missing).toBe(miss);
    expect(r.total).toBe(tot);

    const golden = J<{ mucnuoc: { nghi_van_1_ngay: unknown } }>('reference/golden/golden-values.json');
    expect(suspectPoints(data)).toEqual(golden.mucnuoc.nghi_van_1_ngay);

    const BAND: Array<{ mn: number; mx: number; md: number } | null> = [];
    const leap = (y: number) => y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    for (let p = 0; p < 366; p++) {
      const arr: number[] = [];
      for (let k = 0; k < NY; k++) {
        const y = Y0 + k;
        const i = leap(y) ? p : p === 59 ? 58 : p > 59 ? p - 1 : p;
        const v = (D[k] as Array<number | null>)[i];
        if (v != null) arr.push(v / 100);
      }
      arr.sort((x, z) => x - z);
      BAND.push(
        arr.length
          ? {
              mn: arr[0] as number,
              mx: arr[arr.length - 1] as number,
              md: arr.length % 2 ? (arr[(arr.length - 1) / 2] as number) : ((arr[arr.length / 2 - 1] as number) + (arr[arr.length / 2] as number)) / 2,
            }
          : null,
      );
    }
    expect(dailyBand(data)).toEqual(BAND);
  });
});
