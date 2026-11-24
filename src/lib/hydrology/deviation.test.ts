/**
 * Đo sai lệch thực tế lớn nhất giữa động cơ gốc và module TypeScript.
 *
 * Test này KHÔNG chỉ kiểm tra ngưỡng — nó in ra con số sai lệch tuyệt đối lớn nhất
 * trên một lưới quét dày, để chứng minh định lượng "sai số bằng 0" thay vì
 * chỉ tin vào một ngưỡng cho trước.
 *
 * Mỗi khối tự khởi tạo bộ ghi riêng để con số in ra là của riêng khối đó.
 */

import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

import { area, design, qTran, vol, zOf } from "./interpolation";
import { run } from "./routing";
import { month } from "./scenarios";
import { buildSimParams, HYDROGRAPHS, LEVELS, MONTH_PARAMS } from "./fixtures";
import type { SimParams } from "./types";

const require = createRequire(import.meta.url);
const legacy = require("./legacy-engine.cjs") as {
  area: (z: number, p: SimParams) => number;
  vol: (z: number, p: SimParams) => number;
  zOf: (w: number, p: SimParams) => number;
  qTran: (z: number, p: SimParams) => number;
  design: (P: number) => number[];
  run: (r: number[], s: number, z: number, p: SimParams) => Record<string, number> & Record<string, number[]>;
  month: (z: number, m: number, p: SimParams, b: typeof MONTH_PARAMS) => { rows: Array<Record<string, number>>; thieu: number };
};

/** Bộ ghi sai lệch độc lập cho từng khối kiểm thử. */
function makeTracker() {
  const state = { d: 0, where: "(không có sai lệch > 0)" };
  return {
    track(d: number, where: string) {
      const ad = Math.abs(d);
      if (ad > state.d) {
        state.d = ad;
        state.where = where;
      }
    },
    get d() {
      return state.d;
    },
    get where() {
      return state.where;
    },
  };
}

describe("Đo sai lệch tuyệt đối lớn nhất", () => {
  it("nội suy Z–F–V: quét dày toàn dải + design", () => {
    const t = makeTracker();
    const p = buildSimParams();
    for (let z = 18; z <= 47; z += 0.013) {
      t.track(area(z, p) - legacy.area(z, p), `area(${z.toFixed(3)})`);
      t.track(vol(z, p) - legacy.vol(z, p), `vol(${z.toFixed(3)})`);
      t.track(qTran(z, p) - legacy.qTran(z, p), `qTran(${z.toFixed(3)})`);
    }
    for (let W = -5e6; W <= 22e6; W += 4567.89) {
      t.track(zOf(W, p) - legacy.zOf(W, p), `zOf(${W.toFixed(0)})`);
    }
    for (const P of [0, 13.7, 50, 137.4, 300, 458.4, 502.6, 700, 1036.6]) {
      const a = design(P);
      const b = legacy.design(P);
      for (let i = 0; i < a.length; i++) t.track(a[i] - b[i], `design(${P})[${i}]`);
    }
    process.stdout.write(`\n  → Sai lệch lớn nhất (nội suy): ${t.d.toExponential(3)} tại ${t.where}\n`);
    expect(t.d).toBeLessThanOrEqual(1e-12);
  });

  it("mô phỏng điều tiết: mọi kịch bản × mọi trường đầu ra", () => {
    const t = makeTracker();
    const cases: Array<[string, Partial<SimParams>, number]> = [];
    for (const key of ["P1", "P02", "PMF", "P10"] as const) {
      for (const kq of [1, 1.6]) {
        for (const congOpen of [false, true]) {
          cases.push([
            `${key}×${kq}${congOpen ? "·cống" : ""}`,
            { qin: HYDROGRAPHS[key], kq, dt: 60, hours: 48, congOpen },
            0,
          ]);
        }
      }
    }
    for (const P of [100, 300, 502.6, 700]) {
      cases.push([`rain${P}`, { hours: 120, dt: 600 }, P]);
    }

    for (const [label, ov, rainP] of cases) {
      const p = buildSimParams(ov);
      const rain = p.qin ? [] : design(rainP);
      const a = run(rain, 1, LEVELS.MNDBT, p);
      const b = legacy.run(rain, 1, LEVELS.MNDBT, p);
      for (const k of ["Z", "Qin", "Qt", "Qc", "R"] as const) {
        const av = a[k] as number[];
        const bv = b[k] as number[];
        for (let i = 0; i < bv.length; i++) t.track(av[i] - bv[i], `${label}.${k}[${i}]`);
      }
      for (const k of ["Zmax", "tmax", "Qtmax", "Qinmax", "Vin", "Vout"] as const) {
        t.track((a[k] as number) - (b[k] as number), `${label}.${k}`);
      }
    }
    process.stdout.write(`  → Sai lệch lớn nhất (điều tiết): ${t.d.toExponential(3)} tại ${t.where}\n`);
    expect(t.d).toBeLessThanOrEqual(1e-12);
  });

  it("cân bằng nước tháng: 12 tháng × 8 trường × 5 mực nước", () => {
    const t = makeTracker();
    const p = buildSimParams();
    for (const z of [26.5, 30, 35, 39, 41.1]) {
      for (const m0 of [0, 5, 11]) {
        const a = month(z, m0, p, MONTH_PARAMS);
        const b = legacy.month(z, m0, p, MONTH_PARAMS);
        for (let i = 0; i < a.rows.length; i++) {
          for (const k of ["W", "need", "loss", "cap", "thieu", "spill", "Z", "V"] as const) {
            t.track(a.rows[i][k] - b.rows[i][k], `month(${z},${m0}).row${i}.${k}`);
          }
        }
        t.track(a.thieu - b.thieu, `month(${z},${m0}).thieu`);
      }
    }
    process.stdout.write(`  → Sai lệch lớn nhất (cân bằng nước): ${t.d.toExponential(3)} tại ${t.where}\n`);
    expect(t.d).toBeLessThanOrEqual(1e-12);
  });

  it("cơ chế đo thực sự phát hiện sai lệch (không phải luôn trả 0)", () => {
    // Kiểm soát: một nhiễu 1e-11 phải bị ghi nhận. Nếu không, test 0.000e+0
    // ở trên là vô nghĩa vì bộ ghi bị hỏng.
    const t = makeTracker();
    const p = buildSimParams();
    t.track(area(41.1, p) * (1 + 1e-11) - legacy.area(41.1, p), "nhiễu cố ý");
    expect(t.d).toBeGreaterThan(0);
    expect(t.where).toBe("nhiễu cố ý");
  });
});
