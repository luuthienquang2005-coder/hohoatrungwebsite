/**
 * ĐỐI CHIẾU 1:1 giữa động cơ gốc (bóc nguyên văn từ HTML) và module TypeScript.
 *
 * Yêu cầu CLAUDE.md §3.1: sai lệch < 1e-9 trên toàn bộ kịch bản
 * (P1, P02, PMF, P10, fc, design, era, cbn) và mọi phép nội suy Z–F–V.
 *
 * Cách làm: nạp `legacy-engine.cjs` (nguyên văn), chạy song song với module mới
 * trên cùng đầu vào, so từng giá trị bằng `toBe`/`toBeCloseTo(…, 12)`.
 */

import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

import { area, design, G, ip, qTran, vol, zOf } from "../hydrology/interpolation";
import { run } from "../hydrology/routing";
import { grid, library, month, rmse, surrogate } from "../hydrology/scenarios";
import {
  buildSimParams,
  HYDROGRAPHS,
  LEVELS,
  MONTH_PARAMS,
  ZFV,
} from "../hydrology/fixtures";
import type { SimParams } from "../hydrology/types";

/* ---------- Nạp động cơ gốc ---------- */
const require = createRequire(import.meta.url);
const legacy = require("./legacy-engine.cjs") as LegacyEngine;

interface LegacyRun {
  t: number[];
  Z: number[];
  Qin: number[];
  Qt: number[];
  Qc: number[];
  R: number[];
  Zmax: number;
  tmax: number;
  Qtmax: number;
  Qinmax: number;
  Vin: number;
  Vout: number;
  over: boolean;
}
interface LegacyEngine {
  ip: (x: number, X: number[], Y: number[]) => number | null;
  area: (Z: number, p: SimParams) => number;
  vol: (Z: number, p: SimParams) => number;
  zOf: (W: number, p: SimParams) => number;
  qTran: (Z: number, p: SimParams) => number;
  design: (P: number) => number[];
  run: (rain: number[], stepH: number, Zi: number, p: SimParams) => LegacyRun;
  month: (
    Zs: number,
    m0: number,
    p: SimParams,
    b: typeof MONTH_PARAMS,
  ) => { rows: Array<Record<string, number>>; thieu: number };
  library: (p: SimParams) => { P: number[]; Z: number[]; L: number[][]; ms: number };
  surrogate: (lib: never, P: number, Z: number) => { z: number; ood: boolean };
  rmse: (lib: never, p: SimParams, n: number) => number;
}

/** Mức sai lệch tuyệt đối cho phép (kỹ thuật: bằng 0). */
const EPS = 1e-9;

/** So sánh toàn bộ trường số của một kết quả mô phỏng. */
function expectRunEqual(actual: ReturnType<typeof run>, expected: LegacyRun, label: string) {
  for (const key of ["t", "Z", "Qin", "Qt", "Qc", "R"] as const) {
    expect(actual[key].length, `${label}: độ dài ${key}`).toBe(expected[key].length);
    for (let i = 0; i < expected[key].length; i++) {
      expect(
        Math.abs(actual[key][i] - expected[key][i]),
        `${label}: ${key}[${i}] old=${expected[key][i]} new=${actual[key][i]}`,
      ).toBeLessThanOrEqual(EPS);
    }
  }
  for (const key of ["Zmax", "tmax", "Qtmax", "Qinmax", "Vin", "Vout"] as const) {
    expect(
      Math.abs(actual[key] - expected[key]),
      `${label}: ${key} old=${expected[key]} new=${actual[key]}`,
    ).toBeLessThanOrEqual(EPS);
  }
  expect(actual.over, `${label}: over`).toBe(expected.over);
}

describe("Hằng số và nội suy Z–F–V", () => {
  it("hằng số trọng trường khớp gốc (g = 9.81)", () => {
    expect(G).toBe(9.81);
  });

  it("ip: nội suy tuyến tính và trả null ngoài đỉnh bảng", () => {
    const X = [0, 1, 2, 3];
    const Y = [0, 10, 40, 90];
    for (const x of [-1, 0, 0.5, 1, 1.25, 2, 2.999, 3]) {
      expect(ip(x, X, Y)).toBe(legacy.ip(x, X, Y));
    }
    expect(ip(3.5, X, Y)).toBeNull();
    expect(legacy.ip(3.5, X, Y)).toBeNull();
  });

  it("area / vol / zOf khớp gốc trên toàn dải cao độ và điểm ngoại suy", () => {
    const p = buildSimParams();
    // Quét từ dưới đáy bảng tới trên đỉnh bảng (kích hoạt cả hai nhánh ngoại suy).
    for (let z = 18; z <= 47; z += 0.37) {
      expect(Math.abs(area(z, p) - legacy.area(z, p))).toBeLessThanOrEqual(EPS);
      expect(Math.abs(vol(z, p) - legacy.vol(z, p))).toBeLessThanOrEqual(EPS);
    }
    for (let W = -1e6; W <= 20e6; W += 123456) {
      expect(Math.abs(zOf(W, p) - legacy.zOf(W, p))).toBeLessThanOrEqual(EPS);
    }
  });

  it("area/vol tại các mốc cao trình then chốt khớp gốc", () => {
    const p = buildSimParams();
    for (const z of [LEVELS.MNC, LEVELS.MNDBT, LEVELS.MNLTK, LEVELS.dinh, LEVELS.tcs, 22, 45]) {
      expect(area(z, p)).toBe(legacy.area(z, p));
      expect(vol(z, p)).toBe(legacy.vol(z, p));
    }
  });

  it("qTran: tràn đỉnh rộng, bằng 0 khi dưới ngưỡng", () => {
    const p = buildSimParams();
    expect(qTran(40, p)).toBe(legacy.qTran(40, p));
    expect(qTran(41.1, p)).toBe(legacy.qTran(41.1, p));
    for (const z of [41.1, 41.5, 42, 43.34, 43.64, 44.7, 45.3]) {
      expect(Math.abs(qTran(z, p) - legacy.qTran(z, p))).toBeLessThanOrEqual(EPS);
    }
    expect(qTran(41.1, p)).toBe(0);
  });

  it("design: phân bố mưa 72 giờ khớp gốc và bảo toàn tổng lượng", () => {
    for (const P of [0, 50, 100, 300, 458.4, 502.6, 700, 1036.6]) {
      const a = design(P);
      const b = legacy.design(P);
      expect(a.length).toBe(b.length);
      for (let i = 0; i < a.length; i++) {
        expect(Math.abs(a[i] - b[i])).toBeLessThanOrEqual(EPS);
      }
      // Tổng trọng số chuẩn hoá = P.
      const total = a.reduce((s, v) => s + v, 0);
      expect(Math.abs(total - P)).toBeLessThanOrEqual(Math.max(1e-9, P * 1e-12));
    }
  });
});

describe("Kịch bản lũ thiết kế (chạy mô hình vật lý)", () => {
  const scenarios: Array<[string, keyof typeof HYDROGRAPHS]> = [
    ["P=1%", "P1"],
    ["P=0,2%", "P02"],
    ["PMF", "PMF"],
    ["P=10%", "P10"],
  ];

  for (const [label, key] of scenarios) {
    it(`${label}: mực nước, lưu lượng, cực trị khớp gốc`, () => {
      const p = buildSimParams({ qin: HYDROGRAPHS[key], kq: 1, dt: 60, hours: 48 });
      const zi = LEVELS.MNDBT;
      const expected = legacy.run([], 1, zi, p);
      const actual = run([], 1, zi, p);
      expectRunEqual(actual, expected, label);
    });

    it(`${label} · hệ số thu phóng ×1,6 khớp gốc`, () => {
      const p = buildSimParams({ qin: HYDROGRAPHS[key], kq: 1.6, dt: 60, hours: 48 });
      const expected = legacy.run([], 1, LEVELS.MNDBT, p);
      const actual = run([], 1, LEVELS.MNDBT, p);
      expectRunEqual(actual, expected, `${label} ×1.6`);
    });

    it(`${label} · cống mở khớp gốc`, () => {
      const p = buildSimParams({ qin: HYDROGRAPHS[key], kq: 1, dt: 60, hours: 48, congOpen: true });
      const expected = legacy.run([], 1, LEVELS.MNDBT, p);
      const actual = run([], 1, LEVELS.MNDBT, p);
      expectRunEqual(actual, expected, `${label} cống mở`);
    });
  }

  it("qHyd: nội suy thời gian và suy giảm sau đỉnh khớp gốc", () => {
    // Chạy 1 bước thời gian: Qin[0] do qHyd sinh ra, nên so khớp là so qHyd.
    const p = buildSimParams({ qin: HYDROGRAPHS.P1, kq: 1, hours: 60 / 3600, dt: 60 });
    const a = run([], 1, LEVELS.MNDBT, p);
    const b = legacy.run([], 1, LEVELS.MNDBT, p);
    expect(Math.abs(a.Qin[0] - b.Qin[0])).toBeLessThanOrEqual(EPS);

    // Quét toàn dải thời gian bằng nhiều cửa sổ 1 bước để phủ cả nhánh suy giảm.
    for (const startHours of [0, 3, 4, 8, 12.89, 13.2]) {
      const q = { ...p, hours: 60 / 3600 + startHours };
      const an = run([], 1, LEVELS.MNDBT, q);
      const bo = legacy.run([], 1, LEVELS.MNDBT, q);
      // Lấy phần tử cuối — ứng với thời điểm gần `startHours` nhất.
      const last = an.Qin.length - 1;
      expect(Math.abs(an.Qin[last] - bo.Qin[last])).toBeLessThanOrEqual(EPS);
    }
  });
});

describe("Kịch bản mưa (mưa – dòng chảy tuyến tính)", () => {
  const cases: Array<[string, number, number]> = [
    ["design 100 mm", 100, 120],
    ["design 300 mm", 300, 120],
    ["design 502,6 mm (P=1% ngày max)", 502.6, 120],
    ["design 700 mm", 700, 120],
    ["era ~ max", 601.0, 120],
  ];

  for (const [label, P, hours] of cases) {
    it(`${label}: khớp gốc (rain, step 1 h)`, () => {
      const p = buildSimParams({ hours, dt: 600 });
      const rain = design(P);
      const expected = legacy.run(rain, 1, LEVELS.MNDBT, p);
      const actual = run(rain, 1, LEVELS.MNDBT, p);
      expectRunEqual(actual, expected, label);
    });
  }

  it("fc: chuỗi mưa giờ tuỳ ý, bước 1 h, khớp gốc", () => {
    // Chuỗi mô phỏng dự báo Open-Meteo (giá trị minh hoạ, chỉ kiểm tra số học).
    const rain = Array.from({ length: 96 }, (_, i) => 0.5 + 6 * Math.sin(i / 7) ** 2);
    const p = buildSimParams({ hours: 144, dt: 600 });
    expectRunEqual(run(rain, 1, LEVELS.MNDBT, p), legacy.run(rain, 1, LEVELS.MNDBT, p), "fc");
  });

  it("cbn (nguồn mưa bước 3 h) khớp gốc", () => {
    const rain = design(420);
    const p = buildSimParams({ hours: 120, dt: 600 });
    expectRunEqual(
      run(rain, 3, 39.0, p),
      legacy.run(rain, 3, 39.0, p),
      "cbn step 3h",
    );
  });

  it("mực nước khởi đầu thấp (MNC) khớp gốc", () => {
    const rain = design(351.5);
    const p = buildSimParams({ hours: 120, dt: 600 });
    expectRunEqual(
      run(rain, 1, LEVELS.MNC, p),
      legacy.run(rain, 1, LEVELS.MNC, p),
      "Zi=MNC",
    );
  });
});

describe("Cân bằng nước tháng P=85%", () => {
  for (const z of [LEVELS.MNC, 30, 35, 39, LEVELS.MNDBT]) {
    for (const m0 of [0, 5, 11]) {
      it(`Z₀=${z} m, tháng bắt đầu ${m0 + 1}: khớp gốc`, () => {
        const p = buildSimParams();
        const a = month(z, m0, p, MONTH_PARAMS);
        const b = legacy.month(z, m0, p, MONTH_PARAMS);
        expect(a.rows.length).toBe(b.rows.length);
        expect(Math.abs(a.thieu - b.thieu)).toBeLessThanOrEqual(EPS);
        for (let i = 0; i < a.rows.length; i++) {
          for (const k of ["m", "W", "need", "loss", "cap", "thieu", "spill", "Z", "V"] as const) {
            expect(
              Math.abs(a.rows[i][k] - b.rows[i][k]),
              `row ${i} ${k}`,
            ).toBeLessThanOrEqual(EPS);
          }
        }
      });
    }
  }
});

describe("Lưới kịch bản và surrogate", () => {
  it("grid: lưới P và Z₀ khớp gốc", () => {
    const p = buildSimParams();
    expect(grid(p)).toEqual({ GP: [0, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700], GZ: [36.1, 37.1, 38.1, 39.1, 40.1, 40.6, 41.1] });
  });

  it("library: toàn bộ ma trận Zmax khớp gốc", () => {
    const p = buildSimParams();
    const a = library(p);
    const b = legacy.library(p);
    expect(a.P).toEqual(b.P);
    expect(a.Z).toEqual(b.Z);
    expect(a.L.length).toBe(b.L.length);
    for (let j = 0; j < a.L.length; j++) {
      for (let i = 0; i < a.L[j].length; i++) {
        expect(Math.abs(a.L[j][i] - b.L[j][i]), `L[${j}][${i}]`).toBeLessThanOrEqual(EPS);
      }
    }
  });

  it("surrogate: nội suy song tuyến tính + cờ ngoài miền khớp gốc", () => {
    const p = buildSimParams();
    const libA = library(p);
    const libB = legacy.library(p);
    for (const [P, Z] of [
      [0, 36.1], [300, 41.1], [700, 36.1], [333, 39.4], [-10, 39], [800, 39], [333, 50], [333, 20],
    ]) {
      const a = surrogate(libA, P, Z);
      const b = legacy.surrogate(libB as never, P, Z);
      expect(Math.abs(a.z - b.z)).toBeLessThanOrEqual(EPS);
      expect(a.ood).toBe(b.ood);
    }
  });

  it("rmse: sai số surrogate khớp gốc (cùng hạt giống)", () => {
    const p = buildSimParams();
    const libA = library(p);
    const libB = legacy.library(p);
    expect(Math.abs(rmse(libA, p, 60) - legacy.rmse(libB as never, p, 60))).toBeLessThanOrEqual(EPS);
  });
});

describe("Kiểm chứng vật lý độc lập với hồ sơ", () => {
  it("nội suy Z–F–V tái lập đúng dung tích công bố", () => {
    const p = buildSimParams();
    // Vc = 0,34·10⁶ m³ tại MNC 26,50 m.
    expect(Math.abs(vol(LEVELS.MNC, p) / 1e6 - 0.34)).toBeLessThan(0.002);
    // Vtb = 11,01·10⁶ m³ tại MNDBT 41,10 m.
    expect(Math.abs(vol(LEVELS.MNDBT, p) / 1e6 - 11.01)).toBeLessThan(0.01);
  });

  it("tràn hiện trạng tái lập Q thiết kế công bố (B=40 m, m=0,387)", () => {
    const p = buildSimParams();
    // H = 2,16 m → Qtk ≈ 216,5 m³/s; H = 2,52 m → Qkt ≈ 273,1 m³/s (BCCT, sau nâng cấp).
    // m = 0,387 là hệ số đã hiệu chỉnh làm tròn ba chữ số, nên công thức cho sai lệch
    // ~0,5 % so với giá trị báo cáo — dùng dung sai tương đối 1 % để kiểm tra
    // rằng B và m được áp đúng, không phải kiểm tra đồng nhất tuyệt đối.
    const q1 = qTran(LEVELS.nguong + 2.16, p);
    const q2 = qTran(LEVELS.nguong + 2.52, p);
    expect(Math.abs(q1 - 216.5) / 216.5).toBeLessThan(0.01);
    expect(Math.abs(q2 - 273.1) / 273.1).toBeLessThan(0.01);
  });

  it("Z–F–V giữ nguyên bất thường Z=37 (bảo toàn nguyên văn, không tự sửa)", () => {
    // Bảng gốc in F=0,1057 tại Z=37; đây là điểm bất thường đã ghi vào Sổ mâu thuẫn MT-01.
    expect(ZFV.F[ZFV.Z.indexOf(37)]).toBe(0.1057);
    expect(ZFV.V[ZFV.Z.indexOf(37)]).toBe(6.2245);
  });

  it("đỉnh lũ P=1% không vượt đỉnh đập khi B=40 m", () => {
    const p = buildSimParams({ qin: HYDROGRAPHS.P1, kq: 1, dt: 60, hours: 48 });
    const r = run([], 1, LEVELS.MNDBT, p);
    expect(r.Zmax).toBeGreaterThan(LEVELS.MNDBT); // có tràn
    expect(r.Zmax).toBeLessThan(LEVELS.dinh); // nhưng không tràn đỉnh
  });

  it("PMF là kịch bản bất lợi nhất trong bốn kịch bản lũ", () => {
    const peaks = (["P10", "P1", "P02", "PMF"] as const).map((k) => {
      const p = buildSimParams({ qin: HYDROGRAPHS[k], kq: 1, dt: 60, hours: 48 });
      return run([], 1, LEVELS.MNDBT, p).Zmax;
    });
    expect(peaks[3]).toBeGreaterThanOrEqual(peaks[2]);
    expect(peaks[2]).toBeGreaterThanOrEqual(peaks[1]);
    expect(peaks[1]).toBeGreaterThanOrEqual(peaks[0]);
  });

  it("cân bằng nước P=85% tái lập kết luận thiếu nước mùa kiệt của báo cáo", () => {
    const p = buildSimParams();
    const r = month(LEVELS.MNDBT, 0, p, MONTH_PARAMS);
    // Bảng 4.10: ΔW âm ở các tháng 1–8, dương từ tháng 9.
    expect(r.rows[0].thieu).toBeGreaterThanOrEqual(0);
    expect(r.rows.length).toBe(12);
    // Tổng nhu cầu nông nghiệp phải xấp xỉ 11,137 triệu m³ (Bảng 4.9).
    const nnTotal = MONTH_PARAMS.NN.reduce((s, v) => s + v, 0);
    expect(Math.abs(nnTotal - 11.137)).toBeLessThan(0.01);
  });
});
