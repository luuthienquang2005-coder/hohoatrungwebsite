/**
 * Kiểm chứng dữ liệu quan trắc đã bóc khớp với hồ sơ và với mốc công trình.
 *
 * Mục đích: chắc chắn rằng `data/monitoring-levels.json` không bị hỏng, không bị
 * cắt bớt, và các giá trị nằm trong khoảng vật lý hợp lý của hồ Hòa Trung.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { LEVELS } from "./fixtures";

interface MonitoringPoint {
  date: string;
  year: number;
  month: number;
  day: number;
  mn: number | null;
}

interface MonitoringFile {
  integrity: {
    points: number;
    first_date: string;
    last_date: string;
    span_days: number;
    date_gaps: number;
    complete_daily: boolean;
    numeric_values: number;
    missing_values: number;
    min: number;
    max: number;
  };
  levels_reference: { MNDBT: number; MNC: number; MNDGC: number; ref_day: number };
  continuous: MonitoringPoint[];
  summary: Array<{ year: number; count: number; min: number; max: number; mean: number }>;
}

const file = path.resolve(__dirname, "../../../data/monitoring-levels.json");
const data = JSON.parse(readFileSync(file, "utf8")) as MonitoringFile;

describe("Dữ liệu quan trắc mực nước", () => {
  it("chuỗi liên tục đúng 13150 ngày, không lỗ hổng", () => {
    expect(data.integrity.points).toBe(13150);
    expect(data.integrity.span_days).toBe(13150);
    expect(data.integrity.date_gaps).toBe(0);
    expect(data.integrity.complete_daily).toBe(true);
    expect(data.continuous.length).toBe(13150);
  });

  it("phạm vi ngày đúng 1990-01-01 → 2026-01-01", () => {
    expect(data.integrity.first_date).toBe("1990-01-01");
    expect(data.integrity.last_date).toBe("2026-01-01");
  });

  it("số ô có giá trị và ô trống khớp tổng", () => {
    const present = data.continuous.filter((p) => p.mn !== null).length;
    expect(present).toBe(data.integrity.numeric_values);
    expect(present + data.integrity.missing_values).toBe(13150);
  });

  it("mọi giá trị nằm trong khoảng vật lý của hồ (đáy … đỉnh đập)", () => {
    for (const p of data.continuous) {
      if (p.mn === null) continue;
      expect(p.mn, `${p.date}`).toBeGreaterThan(LEVELS.MNC - 3);
      expect(p.mn, `${p.date}`).toBeLessThan(LEVELS.dinh + 0.1);
    }
  });

  it("mực nước cao nhất không vượt đỉnh đập 44,50 m", () => {
    expect(data.integrity.max).toBeLessThanOrEqual(LEVELS.dinh);
    // Và cao nhất có vượt MNDGC — đây là sự kiện có thật trong sổ.
    expect(data.integrity.max).toBeGreaterThan(data.levels_reference.MNDGC);
  });

  it("mực nước thấp nhất không xuống dưới đáy hồ", () => {
    expect(data.integrity.min).toBeGreaterThanOrEqual(data.levels_reference.ref_day);
    expect(data.integrity.min).toBeGreaterThan(LEVELS.MNC - 3);
  });

  it("bảng tổng hợp phủ đủ các năm CÓ giá trị (1990–2025)", () => {
    // 2026-01-01 tồn tại trong chuỗi nhưng không có giá trị đo, nên đúng là
    // không xuất hiện trong bảng tổng hợp năm. Đây là hành vi mong muốn:
    // summary chỉ chứa năm có ít nhất một số đọc.
    const years = data.summary.map((s) => s.year);
    expect(years[0]).toBe(1990);
    expect(years[years.length - 1]).toBe(2025);
    expect(years.length).toBe(36);

    // Không bỏ sót năm nào trong khoảng 1990–2025.
    for (let y = 1990; y <= 2025; y++) {
      expect(years, `thiếu năm ${y}`).toContain(y);
    }
  });

  it("2026 chỉ có đúng một ngày và không có giá trị (chuỗi dừng)", () => {
    const p2026 = data.continuous.filter((p) => p.year === 2026);
    expect(p2026.length).toBe(1);
    expect(p2026[0].date).toBe("2026-01-01");
    expect(p2026[0].mn).toBeNull();
  });

  it("ngày trong chuỗi tăng đơn điệu từng ngày", () => {
    let prev = new Date(data.continuous[0].date);
    for (let i = 1; i < data.continuous.length; i++) {
      const cur = new Date(data.continuous[i].date);
      const diffDays = (cur.getTime() - prev.getTime()) / 86400000;
      expect(diffDays, `ngày ${i}: ${data.continuous[i].date}`).toBe(1);
      prev = cur;
    }
  });

  it("mực nước trung bình hằng năm nằm trong khoảng hợp lý (MNC…MNDBT)", () => {
    for (const s of data.summary) {
      if (s.count < 300) continue; // bỏ năm không đủ dữ liệu (2026)
      expect(s.mean, `năm ${s.year}`).toBeGreaterThan(LEVELS.MNC);
      expect(s.mean, `năm ${s.year}`).toBeLessThan(LEVELS.MNDBT + 1);
    }
  });
});
