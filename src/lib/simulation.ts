/**
 * Cấu hình và chạy mô phỏng — dùng chung cho Điều hành, So sánh A/B và 3D.
 *
 * Mọi kịch bản đều đi qua CÙNG một động cơ `run` đã đối chiếu 1:1 với bản gốc,
 * nên kết quả giữa các trang luôn nhất quán.
 */

import { design } from "./hydrology/interpolation";
import { run } from "./hydrology/routing";
import { buildSimParams, HYDROGRAPHS, LEVELS } from "./hydrology/fixtures";
import type { RunResult, SimParams } from "./hydrology/types";

export type SourceKey = "P10" | "P1" | "P02" | "PMF" | "design" | "era" | "fc";

export const HYD_SOURCES: ReadonlyArray<SourceKey> = ["P10", "P1", "P02", "PMF"];

export const SOURCE_LABELS: Record<SourceKey, string> = {
  P10: "Lũ dẫn dòng P=10%",
  P1: "Lũ thiết kế P=1%",
  P02: "Lũ kiểm tra P=0,2%",
  PMF: "Lũ cực hạn PMF",
  design: "Mưa thiết kế 72 giờ",
  era: "Mưa ERA5 (3 ngày lớn nhất)",
  fc: "Mưa dự báo Open-Meteo",
};

export interface SimConfig {
  src: SourceKey;
  /** Hệ số nhân lưu lượng (với lũ) hoặc mưa. */
  kq: number;
  /** Tổng lượng mưa thiết kế (mm) khi src = design. */
  P: number;
  /** Cao trình khởi đầu (m). */
  Zi: number;
  /** Cống mở. */
  cong: boolean;
}

export interface ForecastData {
  time: string[];
  precipMm: number[];
  stepHours: number;
}

export interface SimOutcome {
  result: RunResult;
  label: string;
  hours: number;
  hyd: boolean;
  rain: number[];
}

export interface SimEnvironment {
  eraRows: Array<[number, number, string]>;
  forecast?: ForecastData | null;
}

/** Tổng lượng mưa 3 ngày lớn nhất trong chuỗi ERA5 (mm). */
export function eraMax(rows: Array<[number, number, string]>): number {
  return rows.reduce((m, r) => (r[1] > m ? r[1] : m), 0);
}

/** Năm xảy ra trận mưa 3 ngày lớn nhất. */
export function eraPeakYear(rows: Array<[number, number, string]>): number | null {
  if (!rows.length) return null;
  return rows.reduce((p, r) => (r[1] > p[1] ? r : p), rows[0])[0];
}

/** Dựng tham số mô hình. */
export function buildParams(
  cfg: SimConfig,
  env: SimEnvironment,
): { p: SimParams; hours: number; rain: number[]; hyd: boolean; label: string } {
  const hyd = HYD_SOURCES.includes(cfg.src);
  const common = buildSimParams({ congOpen: cfg.cong });

  if (hyd) {
    const h = HYDROGRAPHS[cfg.src];
    return {
      p: { ...common, qin: h, kq: cfg.kq, dt: 60, hours: 48 },
      hours: 48,
      rain: [],
      hyd: true,
      label: `${SOURCE_LABELS[cfg.src]} — thu phóng từ lũ điển hình 1999 (Bảng 3.19 BCTNN)`,
    };
  }

  if (cfg.src === "era") {
    const P = eraMax(env.eraRows) * cfg.kq;
    return {
      p: { ...common, hours: 120, dt: 600 },
      hours: 120,
      rain: design(P),
      hyd: false,
      label: `Mưa ERA5 3 ngày lớn nhất ${Math.round(P)} mm (phân bố theo mưa thiết kế 72 giờ)`,
    };
  }

  if (cfg.src === "fc") {
    const fc = env.forecast;
    // Không có dự báo → chuỗi rỗng. Giao diện phải nói rõ, không bịa số.
    const rain = fc ? fc.precipMm.map((v) => v * cfg.kq) : [];
    const hours = fc ? Math.max(72, rain.length * fc.stepHours + 24) : 72;
    return {
      p: { ...common, hours, dt: 600 },
      hours,
      rain,
      hyd: false,
      label: fc
        ? `Mưa dự báo Open-Meteo × ${cfg.kq}`
        : "Chưa có dữ liệu dự báo — cần kết nối mạng",
    };
  }

  const P = cfg.P * cfg.kq;
  return {
    p: { ...common, hours: 120, dt: 600 },
    hours: 120,
    rain: design(P),
    hyd: false,
    label: `Mưa thiết kế 72 giờ, tổng ${Math.round(P)} mm`,
  };
}

/** Chạy mô phỏng. */
export function simulate(cfg: SimConfig, env: SimEnvironment): SimOutcome {
  const built = buildParams(cfg, env);
  return {
    result: run(built.rain, 1, cfg.Zi, built.p),
    label: built.label,
    hours: built.hours,
    hyd: built.hyd,
    rain: built.rain,
  };
}

/** Cao trình mốc dùng trong toàn ứng dụng. */
export const MARKS = {
  MNC: LEVELS.MNC,
  MNDBT: LEVELS.MNDBT,
  MNLTK: LEVELS.MNLTK,
  MNLKT: LEVELS.MNLKT,
  MNPMF: LEVELS.MNPMF,
  dinh: LEVELS.dinh,
  tcs: LEVELS.tcs,
} as const;
