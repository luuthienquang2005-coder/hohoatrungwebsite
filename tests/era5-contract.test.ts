/**
 * Hợp đồng dữ liệu ERA5 giữa script sinh số liệu và giao diện.
 *
 * Bản cũ `fetch-era5.mjs` ghi `stats.max/min` dạng object, trong khi
 * `RainfallChart` đọc dạng tuple `[năm, mm, ngày]` → trang /dieu-hanh ném lỗi
 * SSR. Test này khoá đúng dạng đã chuẩn hoá để lỗi không tái diễn.
 */

import { describe, expect, it } from "vitest";
import { getEra5 } from "@/lib/data";

describe("ERA5 — hợp đồng stats.max / stats.min", () => {
  const era = getEra5();

  it("max là tuple [năm, mm, ngày] và ngày đúng định dạng ISO", () => {
    expect(Array.isArray(era.stats.max)).toBe(true);
    expect(era.stats.max).toHaveLength(3);
    const [year, mm, end] = era.stats.max;
    expect(Number.isInteger(year)).toBe(true);
    expect(Number.isFinite(mm)).toBe(true);
    expect(String(end)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("min là tuple [năm, mm, ngày]", () => {
    expect(Array.isArray(era.stats.min)).toBe(true);
    expect(era.stats.min).toHaveLength(3);
    expect(Number.isFinite(era.stats.min[1])).toBe(true);
  });

  it("giá trị cực trị khớp với chuỗi rows", () => {
    const maxRow = era.rows.reduce((a, b) => (b[1] > a[1] ? b : a));
    const minRow = era.rows.reduce((a, b) => (b[1] < a[1] ? b : a));
    expect(era.stats.max[0]).toBe(maxRow[0]);
    expect(era.stats.max[1]).toBe(maxRow[1]);
    expect(era.stats.min[0]).toBe(minRow[0]);
    expect(era.stats.min[1]).toBe(minRow[1]);
  });
});
