"use client";

/**
 * Chuỗi mực nước thực đo 07h00 (1990–2026).
 *
 * Dữ liệu gốc là 13.150 ngày liên tục, không có ngày nào bị bỏ sót.
 *
 * Bố cục hai tầng:
 *   1. Dải tổng quan 36 năm — mỗi năm là một dải min–max (không nội suy), đánh
 *      dấu đỉnh lũ lịch sử (tam giác đỏ) và hạn lịch sử (tam giác hổ phách).
 *      Bấm vào dải để chọn năm.
 *   2. Biểu đồ ngày của năm đang chọn, có đủ vạch ngưỡng và số liệu min/max/mean.
 *
 * Đoạn không có số liệu được vẽ ĐỨT (không nội suy) để không tạo cảm giác có
 * dữ liệu liên tục.
 */

import { useMemo, useState, memo } from "react";
import { CalendarRange, Droplets, Flame, TrendingDown } from "lucide-react";
import { LineChart } from "@/components/charts/LineChart";
import { useMeasure } from "@/components/charts/chart-utils";
import { fmt, fmtDateISO, fmtInt, fmtSigned } from "@/lib/format";
import { Card, Chip, Metric } from "@/components/ui/primitives";
import type { Levels } from "@/components/layout/AppProviders";

export interface CompactSeries {
  start: string;
  values: Array<number | null>;
  min: number;
  max: number;
}

export interface YearlyStat {
  year: number;
  count: number;
  min: number;
  max: number;
  mean: number;
}

const MS_DAY = 86400000;

function dayIndexForYear(startISO: string, year: number): number {
  const start = Date.parse(`${startISO}T00:00:00Z`);
  const yStart = Date.parse(`${year}-01-01T00:00:00Z`);
  return Math.round((yStart - start) / MS_DAY);
}

function daysInYear(year: number): number {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
}

/** Dải tổng quan 36 năm — thu nhỏ toàn bộ chuỗi thành min–max theo năm. */
function OverviewStrip({
  yearly,
  levels,
  selected,
  onPick,
  peaks,
  lows,
}: {
  yearly: YearlyStat[];
  levels: Levels;
  selected: number;
  onPick: (y: number) => void;
  peaks: YearlyStat[];
  lows: YearlyStat[];
}) {
  const { ref, width } = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const H = 104;
  const pad = { top: 16, right: 10, bottom: 22, left: 40 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = H - pad.top - pad.bottom;

  const years = yearly.map((d) => d.year);
  const yLo = Math.min(...yearly.map((d) => d.min), levels.MNC - 0.4);
  const yHi = Math.max(...yearly.map((d) => d.max), levels.MNDBT + 0.4);
  const span = Math.max(0.5, yHi - yLo);

  const sx = (i: number) =>
    pad.left + (years.length <= 1 ? plotW / 2 : (i / (years.length - 1)) * plotW);
  const sy = (v: number) => pad.top + plotH - ((v - yLo) / span) * plotH;
  const step = years.length <= 1 ? plotW : plotW / (years.length - 1);
  const bw = Math.max(3, step * 0.6);

  const hovRow = hover != null ? yearly[hover] : null;

  return (
    <div ref={ref} style={{ position: "relative", width: "100%" }}>
      {width > 0 && (
        <svg
          width={width}
          height={H}
          role="img"
          aria-label="Dải tổng quan mực nước 36 năm, đánh dấu đỉnh lũ và hạn lịch sử"
          style={{ display: "block", touchAction: "pan-y" }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id="ovBand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--hydro)" stopOpacity="0.45" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.18" />
            </linearGradient>
          </defs>

          {/* Lưới ngang + nhãn */}
          {[yLo, (yLo + yHi) / 2, yHi].map((t, i) => {
            const y = sy(t);
            return (
              <g key={`g-${i}`}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="var(--line)"
                  strokeWidth={1}
                  opacity={0.55}
                />
                <text
                  x={pad.left - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={9}
                  fill="var(--muted)"
                  className="num"
                >
                  {fmt(t, 1)}
                </text>
              </g>
            );
          })}

          {/* MNDBT */}
          <line
            x1={pad.left}
            x2={pad.left + plotW}
            y1={sy(levels.MNDBT)}
            y2={sy(levels.MNDBT)}
            stroke="var(--ok)"
            strokeWidth={1.1}
            strokeDasharray="5 4"
            opacity={0.8}
          />

          {/* Dải min–max từng năm */}
          {yearly.map((d, i) => {
            const isSel = d.year === selected;
            const isHov = hover === i;
            const yTop = sy(d.max);
            const yBot = sy(d.min);
            return (
              <g key={`b-${d.year}`}>
                <rect
                  x={sx(i) - bw / 2}
                  y={yTop}
                  width={bw}
                  height={Math.max(1.5, yBot - yTop)}
                  rx={1.5}
                  fill="url(#ovBand)"
                  opacity={isSel ? 1 : isHov ? 0.9 : 0.62}
                  stroke={isSel ? "var(--accent-2)" : "transparent"}
                  strokeWidth={isSel ? 1.2 : 0}
                />
                {/* vùng bắt chuột rộng hơn để dễ bấm */}
                <rect
                  x={sx(i) - step / 2}
                  y={pad.top}
                  width={step}
                  height={plotH}
                  fill="transparent"
                  style={{ cursor: "pointer" }}
                  onPointerEnter={() => setHover(i)}
                  onClick={() => onPick(d.year)}
                />
              </g>
            );
          })}

          {/* Đỉnh lũ lịch sử — tam giác đỏ hướng lên */}
          {peaks.map((d) => {
            const i = years.indexOf(d.year);
            if (i < 0) return null;
            const x = sx(i);
            const y = sy(d.max);
            return (
              <g key={`pk-${d.year}`} pointerEvents="none">
                <path
                  d={`M${x},${y - 3} l4.5,7 h-9 Z`}
                  fill="var(--bad)"
                  stroke="var(--canvas)"
                  strokeWidth={0.6}
                />
                <text
                  x={x}
                  y={y - 10}
                  textAnchor="middle"
                  fontSize={8.5}
                  className="num"
                  fill="var(--bad)"
                  style={{ paintOrder: "stroke", stroke: "var(--canvas)", strokeWidth: 2.4 }}
                >
                  {d.year}
                </text>
              </g>
            );
          })}

          {/* Hạn lịch sử — tam giác hổ phách hướng xuống */}
          {lows.map((d) => {
            const i = years.indexOf(d.year);
            if (i < 0) return null;
            const x = sx(i);
            const y = sy(d.min);
            return (
              <g key={`lo-${d.year}`} pointerEvents="none">
                <path
                  d={`M${x},${y + 3} l4.5,-7 h-9 Z`}
                  fill="var(--warn)"
                  stroke="var(--canvas)"
                  strokeWidth={0.6}
                />
                <text
                  x={x}
                  y={y + 13}
                  textAnchor="middle"
                  fontSize={8.5}
                  className="num"
                  fill="var(--warn)"
                  style={{ paintOrder: "stroke", stroke: "var(--canvas)", strokeWidth: 2.4 }}
                >
                  {d.year}
                </text>
              </g>
            );
          })}

          {/* Nhãn trục năm hai đầu */}
          <text x={pad.left} y={H - 6} fontSize={9} fill="var(--muted)" className="num">
            {years[0]}
          </text>
          <text
            x={pad.left + plotW}
            y={H - 6}
            fontSize={9}
            fill="var(--muted)"
            textAnchor="end"
            className="num"
          >
            {years[years.length - 1]}
          </text>
        </svg>
      )}

      {hovRow && width > 0 && (
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            pointerEvents: "none",
            background: "var(--surface-solid)",
            border: "1px solid var(--line-strong)",
            borderRadius: 6,
            boxShadow: "var(--shadow)",
            padding: "4px 7px",
            fontSize: 10.5,
            whiteSpace: "nowrap",
            zIndex: 2,
          }}
        >
          <b className="num">{hovRow.year}</b>{" "}
          <span className="muted">
            đỉnh <b className="num" style={{ color: "var(--bad)" }}>{fmt(hovRow.max, 2)}</b> · đáy{" "}
            <b className="num" style={{ color: "var(--warn)" }}>{fmt(hovRow.min, 2)}</b> · TB{" "}
            <b className="num">{fmt(hovRow.mean, 2)}</b> m
          </span>
        </div>
      )}
    </div>
  );
}

function MonitoringChartInner({
  series,
  levels,
  years,
  yearly,
  latest,
}: {
  series: CompactSeries;
  levels: Levels;
  years: number[];
  yearly: YearlyStat[];
  latest: { date: string; mn: number } | null;
}) {
  const [year, setYear] = useState<number>(years[years.length - 1] ?? 2025);

  const peaks = useMemo(
    () => [...yearly].sort((a, b) => b.max - a.max).slice(0, 3),
    [yearly],
  );
  const lows = useMemo(
    () => [...yearly].sort((a, b) => a.min - b.min).slice(0, 3),
    [yearly],
  );

  const { xs, ys, stats } = useMemo(() => {
    const offset = dayIndexForYear(series.start, year);
    const n = Math.min(daysInYear(year), series.values.length - offset);
    const vals: Array<number | null> = [];
    const xx: number[] = [];
    for (let i = 0; i < n; i++) {
      const v = series.values[offset + i];
      xx.push(i + 1);
      vals.push(v == null ? null : v);
    }
    let lo = Infinity;
    let hi = -Infinity;
    let sum = 0;
    let cnt = 0;
    for (const v of vals) {
      if (v == null) continue;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      sum += v;
      cnt++;
    }
    return {
      xs: xx,
      ys: vals,
      stats: cnt
        ? { min: lo, max: hi, mean: sum / cnt, cnt }
        : { min: NaN, max: NaN, mean: NaN, cnt: 0 },
    };
  }, [series, year]);

  const seriesDef = [
    {
      key: "mn",
      label: "Mực nước đo 07h00",
      color: "var(--hydro)",
      axis: "left" as const,
      points: ys,
      width: 2.1,
      area: true,
      glow: true,
    },
  ];

  const thresholds = [
    { value: levels.MNDBT, label: `MNDBT +${fmt(levels.MNDBT, 2)}`, tone: "ok" as const },
    { value: levels.MNLTK, label: `MNLTK +${fmt(levels.MNLTK, 2)}`, tone: "warn" as const },
    { value: levels.MNC, label: `MNC +${fmt(levels.MNC, 2)}`, tone: "warn" as const },
  ];

  return (
    <Card
      title="Chuỗi mực nước thực đo 07h00"
      subtitle={`Nguồn: ${fmtInt(series.values.length)} ngày liên tục từ ${fmtDateISO(series.start)} · không nội suy chỗ thiếu`}
      actions={
        <div style={{ display: "flex", gap: 5, alignItems: "center" }}>
          <Chip tone="neutral">
            <CalendarRange size={10} strokeWidth={2} />
            {fmtInt(yearly.length)} năm
          </Chip>
          <select
            className="select"
            style={{ width: 92, fontSize: 11.5 }}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Chọn năm xem chi tiết"
          >
            {[...years].reverse().map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      }
    >
      {/* Dải tổng quan 36 năm */}
      <div
        style={{
          border: "1px solid var(--line)",
          borderRadius: 9,
          padding: "6px 4px 0",
          background: "color-mix(in srgb, var(--surface-solid) 34%, transparent)",
          marginBottom: 10,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "0 6px 2px",
            flexWrap: "wrap",
          }}
        >
          <span className="mono-label" style={{ fontSize: 8.5 }}>
            Dải tổng quan {years[0]}–{years[years.length - 1]} · bấm để chọn năm
          </span>
          <span style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
            <span className="tiny faint" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 9.5 }}>
              <Flame size={9} strokeWidth={2.2} color="var(--bad)" />
              Đỉnh lũ
            </span>
            <span className="tiny faint" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 9.5 }}>
              <TrendingDown size={9} strokeWidth={2.2} color="var(--warn)" />
              Hạn
            </span>
            <span className="tiny faint" style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 9.5 }}>
              <Droplets size={9} strokeWidth={2.2} color="var(--ok)" />
              MNDBT
            </span>
          </span>
        </div>
        <OverviewStrip
          yearly={yearly}
          levels={levels}
          selected={year}
          onPick={setYear}
          peaks={peaks}
          lows={lows}
        />
      </div>

      {/* Số liệu năm đang chọn */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0,1fr))",
          gap: 10,
          marginBottom: 8,
        }}
        className="three-grid"
      >
        <Metric
          label={`Cao nhất ${year}`}
          value={fmt(stats.max, 2)}
          unit="m"
          size="sm"
          tone="bad"
          note={stats.cnt ? `${fmtInt(stats.cnt)} ngày có số` : "Năm không đủ số liệu"}
        />
        <Metric label="Thấp nhất" value={fmt(stats.min, 2)} unit="m" size="sm" tone="warn" />
        <Metric
          label="Trung bình"
          value={fmt(stats.mean, 2)}
          unit="m"
          size="sm"
          note={stats.cnt ? `${fmtInt(stats.cnt)} ngày có số` : "—"}
        />
      </div>

      <LineChart
        x={xs}
        series={seriesDef}
        thresholds={thresholds}
        height={226}
        leftUnit="m"
        xTickFormat={(v) => {
          const d = Math.round(v);
          const dt = new Date(Date.UTC(year, 0, d));
          return `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
        }}
        xTooltipFormat={(v) => {
          const d = Math.round(v);
          const dt = new Date(Date.UTC(year, 0, d));
          return `${String(dt.getUTCDate()).padStart(2, "0")}/${String(dt.getUTCMonth() + 1).padStart(2, "0")}/${year}`;
        }}
        maxPoints={400}
      />

      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        <p className="tiny muted" style={{ margin: 0 }}>
          <Chip tone="info">Thật</Chip>{" "}
          {latest ? (
            <>
              Số đo gần nhất: <b className="num">{fmtSigned(latest.mn)} m</b> ngày{" "}
              {fmtDateISO(latest.date)}.
            </>
          ) : (
            <>Nguồn nhập tay từ sổ quan trắc, chưa nối trực tuyến.</>
          )}
        </p>
      </div>
    </Card>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const MonitoringChart = memo(MonitoringChartInner);
