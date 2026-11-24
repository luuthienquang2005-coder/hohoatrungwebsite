#!/usr/bin/env node
/**
 * fetch-era5.mjs — Lấy mưa ERA5 thật từ Open-Meteo Archive API và tính
 * lượng mưa 3 ngày lớn nhất mỗi năm.
 *
 * NGUỒN: ERA5 (ECMWF Reanalysis v5) qua Open-Meteo Archive API, lưới ~25 km,
 * toạ độ điểm gần hồ Hòa Trung (16,0807°N · 108,0469°E, cao độ lưới 53 m).
 *
 * VÌ SAO PHẢI GỌI API: khối `core` của bản gốc để `era: null`. Không có số liệu
 * ERA5 nào nhúng sẵn trong HTML hay trong `Du lieu Web/`. Ghi đè bằng số tự bịa
 * sẽ vi phạm CLAUDE.md §3.1. Script này lấy số thật và lưu kèm mốc thời gian.
 *
 * Chạy: node scripts/fetch-era5.mjs
 * Đầu ra: data/era5-rainfall.json
 */

import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "data", "era5-rainfall.json");

const LAT = 16.0807;
const LON = 108.0469;
const START = "1990-01-01";
const END = "2025-12-31";

async function main() {
  const url =
    `https://archive-api.open-meteo.com/v1/archive?latitude=${LAT}&longitude=${LON}` +
    `&start_date=${START}&end_date=${END}&daily=precipitation_sum&timezone=Asia%2FBangkok`;

  process.stdout.write(`  · Gọi ERA5 archive ${START} → ${END} …\n`);
  const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${res.statusText}`);
  const raw = await res.json();

  const time = raw?.daily?.time;
  const precip = raw?.daily?.precipitation_sum;
  if (!Array.isArray(time) || !Array.isArray(precip)) {
    throw new Error("Phản hồi API không có daily.time / daily.precipitation_sum");
  }
  if (time.length !== precip.length) throw new Error("Độ dài time và precipitation lệch");

  // Lượng mưa 3 ngày lớn nhất trong từng năm (cửa sổ trượt 3 ngày).
  const byYear = new Map();
  for (let i = 0; i < time.length; i++) {
    const year = Number(time[i].slice(0, 4));
    const s = (precip[i] ?? 0) + (precip[i + 1] ?? 0) + (precip[i + 2] ?? 0);
    const prev = byYear.get(year);
    if (!prev || s > prev.mm) {
      byYear.set(year, {
        year,
        mm: Math.round(s * 10) / 10,
        endDate: time[Math.min(i + 2, time.length - 1)],
      });
    }
  }

  const rows = [...byYear.values()].sort((a, b) => a.year - b.year);
  const peak = rows.reduce((a, b) => (b.mm > a.mm ? b : a), rows[0]);

  const payload = {
    _provenance: {
      source: "ERA5 (ECMWF Reanalysis v5) qua Open-Meteo Archive API",
      endpoint: "https://archive-api.open-meteo.com/v1/archive",
      gridResolution: "~25 km",
      point: { lat: LAT, lon: LON, gridElevationM: raw.elevation ?? null },
      period: { start: START, end: END, days: time.length },
      fetchedAt: new Date().toISOString(),
      variable: "precipitation_sum (mm/ngày)",
      derived: "Lượng mưa 3 ngày lớn nhất mỗi năm (cửa sổ trượt 3 ngày)",
      note:
        "Số liệu tái phân tích, thường THẤP HƠN mưa đo tại trạm do lưới thô. " +
        "Dùng để tham chiếu xu thế, không thay số liệu trạm Hòa Trung (Bảng 3.11 BCTNN).",
      generator: "scripts/fetch-era5.mjs",
    },
    stats: {
      years: rows.length,
      units: "mm/3 ngày",
      // Hợp đồng giao diện: tuple [năm, mm, ngày kết thúc].
      max: [peak.year, peak.mm, peak.endDate],
      min: [rows.reduce((a, b) => (b.mm < a.mm ? b : a), rows[0]).year,
        rows.reduce((a, b) => (b.mm < a.mm ? b : a), rows[0]).mm,
        rows.reduce((a, b) => (b.mm < a.mm ? b : a), rows[0]).endDate],
      mean: Math.round((rows.reduce((s, r) => s + r.mm, 0) / rows.length) * 10) / 10,
    },
    /** Dạng [năm, mm, ngày kết thúc] — giữ đúng hợp đồng cũ của `C.era.rows`. */
    rows: rows.map((r) => [r.year, r.mm, r.endDate]),
  };

  mkdirSync(path.dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(payload, null, 1), "utf8");

  process.stdout.write(
    `  ✓ era5-rainfall.json → ${rows.length} năm · ` +
      `max ${peak.mm} mm (${peak.year}) · TB ${payload.stats.mean} mm\n`,
  );
}

main().catch((e) => {
  process.stderr.write("\nLỖI ERA5: " + (e?.stack || e) + "\n");
  process.exit(1);
});
