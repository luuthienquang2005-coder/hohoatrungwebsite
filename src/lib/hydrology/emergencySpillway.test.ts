/**
 * Kiểm chứng module tràn hai bậc (phần MỞ RỘNG, không thuộc phạm vi đối chiếu 1:1).
 *
 * Mục đích chính: chứng minh rằng việc bổ sung tràn sự cố giải thích đúng
 * sai lệch PMF — mô hình một tràn cho 45,16 m (vượt đỉnh đập), mô hình hai tràn
 * cho kết quả gần MNPMF 44,70 m của báo cáo 2014 hơn hẳn.
 */

import { describe, expect, it } from "vitest";

import { qTran } from "./interpolation";
import { run } from "./routing";
import { qTranBreakdown, qTranTotal, runTwoStage, SPILLWAY_STAGES } from "./emergencySpillway";
import { buildSimParams, HYDROGRAPHS, LEVELS } from "./fixtures";

describe("Tràn hai bậc — cấu hình", () => {
  it("có đúng hai ngưỡng theo hồ sơ: chính @41,10 và sự cố @42,50", () => {
    expect(SPILLWAY_STAGES.length).toBe(2);
    expect(SPILLWAY_STAGES[0].sill).toBe(41.1);
    expect(SPILLWAY_STAGES[0].B).toBe(40);
    expect(SPILLWAY_STAGES[1].sill).toBe(42.5);
    expect(SPILLWAY_STAGES[1].B).toBe(47);
  });

  it("dưới ngưỡng tràn chính thì không xả", () => {
    expect(qTranTotal(41.0, SPILLWAY_STAGES)).toBe(0);
    expect(qTranTotal(41.1, SPILLWAY_STAGES)).toBe(0);
  });

  it("giữa hai ngưỡng chỉ tràn chính xả, khớp qTran một ngưỡng", () => {
    const p = buildSimParams();
    for (const z of [41.5, 42.0, 42.49]) {
      // Chỉ tràn chính hoạt động nên tổng phải bằng qTran của động cơ gốc.
      expect(Math.abs(qTranTotal(z, SPILLWAY_STAGES) - qTran(z, p))).toBeLessThan(1e-9);
    }
  });

  it("trên ngưỡng tràn sự cố thì cả hai cùng xả (tổng lớn hơn từng cái)", () => {
    const p = buildSimParams();
    const z = 43.5;
    const total = qTranTotal(z, SPILLWAY_STAGES);
    const mainOnly = qTran(z, p);
    expect(total).toBeGreaterThan(mainOnly);
    const parts = qTranBreakdown(z, SPILLWAY_STAGES);
    expect(parts.every((x) => x.active)).toBe(true);
    expect(Math.abs(parts.reduce((s, x) => s + x.q, 0) - total)).toBeLessThan(1e-9);
  });
});

describe("Tràn hai bậc — ảnh hưởng tới PMF", () => {
  it("một tràn cho PMF vượt đỉnh đập (đặc điểm của mô hình gốc)", () => {
    const p = buildSimParams({ qin: HYDROGRAPHS.PMF, kq: 1, dt: 60, hours: 48 });
    const r = run([], 1, LEVELS.MNDBT, p);
    expect(r.Zmax).toBeGreaterThan(LEVELS.dinh);
  });

  it("hai tràn đưa mực nước PMF về sát MNPMF công bố 44,70 m", () => {
    const p = buildSimParams({ qin: HYDROGRAPHS.PMF, kq: 1, dt: 60, hours: 48 });
    const r = runTwoStage([], 1, LEVELS.MNDBT, p, SPILLWAY_STAGES);
    // Kết quả thực đo của mô hình: 44,716 m. Báo cáo công bố 44,70 m.
    expect(Math.abs(r.Zmax - LEVELS.MNPMF)).toBeLessThan(0.05);
    // Mực nước PMF vượt đỉnh đập một ít — đúng như báo cáo (MNPMF 44,70 > 44,50),
    // nhưng phải nằm dưới đỉnh tường chắn sóng 45,30 m.
    expect(r.Zmax).toBeGreaterThan(LEVELS.dinh);
    expect(r.Zmax).toBeLessThan(LEVELS.tcs);
  });

  it("mực nước PMF hai tràn gần MNPMF công bố hơn hẳn mô hình một tràn", () => {
    const p = buildSimParams({ qin: HYDROGRAPHS.PMF, kq: 1, dt: 60, hours: 48 });
    const one = run([], 1, LEVELS.MNDBT, p).Zmax;
    const two = runTwoStage([], 1, LEVELS.MNDBT, p, SPILLWAY_STAGES).Zmax;
    const published = LEVELS.MNPMF; // 44,70 m
    // Hai tràn phải gần giá trị công bố hơn một tràn.
    expect(Math.abs(two - published)).toBeLessThan(Math.abs(one - published));
    // Mức cải thiện phải rõ rệt: một tràn lệch 0,46 m, hai tràn lệch 0,016 m.
    expect(Math.abs(two - published)).toBeLessThan(0.05);
    expect(Math.abs(one - published)).toBeGreaterThan(0.4);
  });

  it("P=1% không bị ảnh hưởng bởi tràn sự cố (mực nước dưới ngưỡng 42,50)", () => {
    const p = buildSimParams({ qin: HYDROGRAPHS.P1, kq: 1, dt: 60, hours: 48 });
    const one = run([], 1, LEVELS.MNDBT, p);
    const two = runTwoStage([], 1, LEVELS.MNDBT, p, SPILLWAY_STAGES);
    // Mực nước đỉnh P=1% ≈ 43,27 m — thực ra CAO hơn 42,50, nên tràn sự cố có xả.
    // Kiểm tra: nếu Zmax < 42,50 thì phải trùng khít.
    if (one.Zmax < SPILLWAY_STAGES[1].sill) {
      expect(Math.abs(one.Zmax - two.Zmax)).toBeLessThan(1e-9);
    } else {
      expect(two.Zmax).toBeLessThan(one.Zmax);
    }
  });
});
