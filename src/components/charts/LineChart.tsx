"use client";

/**
 * LineChart — biểu đồ đường kỹ thuật, một hoặc hai trục tung.
 *
 * Vẽ bằng SVG (không phụ thuộc thư viện) để:
 *   - nét sắc ở mọi tỉ lệ màn hình, chữ không bị méo khi co giãn
 *   - đường ngưỡng (MNDBT / MNDGC / đỉnh đập) là nét đứt chuẩn kỹ thuật
 *   - tooltip đọc số chính xác, bám theo con trỏ
 *
 * Quy ước thủy văn: đường mực nước màu xanh thủy văn, lưu lượng màu teal,
 * ngưỡng an toàn màu ngữ nghĩa (ok/warn/bad).
 */

import { useMemo, useRef, useState, memo } from "react";
import { fmt, fmtAxis } from "@/lib/format";
import { downsampleMinMax, niceTicks, useMeasure } from "./chart-utils";

export interface LineSeries {
  key: string;
  label: string;
  /** CSS color, ví dụ "var(--hydro)". */
  color: string;
  axis: "left" | "right";
  points: Array<number | null>;
  dash?: string;
  width?: number;
  area?: boolean;
  /** Quầng phát sáng nhẹ quanh đường (dùng cho đường mực nước chính). */
  glow?: boolean;
}

export interface Threshold {
  value: number;
  label: string;
  tone: "ok" | "warn" | "bad" | "mute";
  axis?: "left" | "right";
}

interface Props {
  x: number[];
  series: LineSeries[];
  thresholds?: Threshold[];
  height?: number;
  leftUnit?: string;
  rightUnit?: string;
  xLabel?: string;
  xTickFormat?: (v: number) => string;
  yLeftFormat?: (v: number) => string;
  maxPoints?: number;
  padding?: { top?: number; right?: number; bottom?: number; left?: number };
  /** Nhãn hiển thị trong tooltip cho một mốc x. */
  xTooltipFormat?: (v: number) => string;
}

const TONE_COLOR: Record<Threshold["tone"], string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  bad: "var(--bad)",
  mute: "var(--faint)",
};

function LineChartInner({
  x,
  series,
  thresholds = [],
  height = 240,
  leftUnit = "",
  rightUnit = "",
  xLabel = "",
  xTickFormat = (v) => fmt(v, 0),
  yLeftFormat = fmtAxis,
  maxPoints = 1600,
  padding,
  xTooltipFormat,
}: Props) {
  const { ref, width } = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const haveRight = series.some((s) => s.axis === "right");

  const pad = {
    top: padding?.top ?? 14,
    right: padding?.right ?? (haveRight ? 52 : 16),
    bottom: padding?.bottom ?? 30,
    left: padding?.left ?? 48,
  };

  const reduced = useMemo(() => {
    const out = series.map((s) => ({ ...s, ...downsampleMinMax(x, s.points, maxPoints) }));
    return out;
  }, [series, x, maxPoints]);

  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = Math.max(10, height - pad.top - pad.bottom);

  /** Miền giá trị từng trục, bao gồm cả đường ngưỡng để chúng luôn hiện. */
  const domains = useMemo(() => {
    const calc = (axis: "left" | "right") => {
      let lo = Infinity;
      let hi = -Infinity;
      for (const s of series) {
        if (s.axis !== axis) continue;
        for (const v of s.points) {
          if (v == null || !Number.isFinite(v)) continue;
          if (v < lo) lo = v;
          if (v > hi) hi = v;
        }
      }
      for (const t of thresholds) {
        if ((t.axis ?? "left") !== axis) continue;
        if (t.value < lo) lo = t.value;
        if (t.value > hi) hi = t.value;
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { lo: 0, hi: 1 };
      if (hi === lo) return { lo: lo - 1, hi: hi + 1 };
      const span = hi - lo;
      return { lo: lo - span * 0.08, hi: hi + span * 0.08 };
    };
    return { left: calc("left"), right: calc("right") };
  }, [series, thresholds]);

  const xLo = x.length ? x[0] : 0;
  const xHi = x.length ? x[x.length - 1] : 1;

  const sx = (v: number) =>
    pad.left + (xHi === xLo ? plotW / 2 : ((v - xLo) / (xHi - xLo)) * plotW);
  const sy = (v: number, axis: "left" | "right") => {
    const d = domains[axis];
    const t = (v - d.lo) / (d.hi - d.lo || 1);
    return pad.top + plotH - t * plotH;
  };

  const ticksLeft = niceTicks(domains.left.lo, domains.left.hi, 4);
  const ticksRight = haveRight ? niceTicks(domains.right.lo, domains.right.hi, 4) : [];
  const ticksX = niceTicks(xLo, xHi, 5);

  /** Đường path, ngắt tại điểm null. */
  const pathOf = (s: LineSeries, xs: number[], ys: Array<number | null>) => {
    let d = "";
    let pen = false;
    for (let i = 0; i < xs.length; i++) {
      const v = ys[i];
      if (v == null || !Number.isFinite(v)) {
        pen = false;
        continue;
      }
      const px = sx(xs[i]);
      const py = sy(v, s.axis);
      d += `${pen ? "L" : "M"}${px.toFixed(2)},${py.toFixed(2)} `;
      pen = true;
    }
    return d.trim();
  };

  const areaOf = (s: LineSeries, xs: number[], ys: Array<number | null>) => {
    const line = pathOf(s, xs, ys);
    if (!line) return "";
    let firstX = NaN;
    let lastX = NaN;
    for (let i = 0; i < xs.length; i++) {
      if (ys[i] == null) continue;
      if (Number.isNaN(firstX)) firstX = sx(xs[i]);
      lastX = sx(xs[i]);
    }
    if (Number.isNaN(firstX)) return "";
    const base = pad.top + plotH;
    return `${line} L${lastX.toFixed(2)},${base.toFixed(2)} L${firstX.toFixed(2)},${base.toFixed(2)} Z`;
  };

  /** Tìm chỉ số gần nhất với con trỏ. */
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return;
    const px = e.clientX - rect.left;
    if (px < pad.left || px > pad.left + plotW) {
      setHover(null);
      return;
    }
    const t = (px - pad.left) / plotW;
    const target = xLo + t * (xHi - xLo);
    // Tìm nhị phân trên x đã sắp xếp.
    let lo = 0;
    let hi = x.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (x[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const best =
      lo > 0 && Math.abs(x[lo - 1] - target) < Math.abs(x[lo] - target) ? lo - 1 : lo;
    setHover(best);
  };

  const hoverX = hover != null ? x[hover] : null;
  const tooltipLeft = hoverX != null ? sx(hoverX) : 0;
  const flip = tooltipLeft > width - 190;

  return (
    <div ref={ref} style={{ position: "relative", width: "100%" }}>
      {width > 0 && (
        <svg
          ref={svgRef}
          width={width}
          height={height}
          role="img"
          aria-label={`Biểu đồ ${series.map((s) => s.label).join(", ")}`}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          style={{ display: "block", touchAction: "pan-y" }}
        >
          <defs>
            <filter id="lc-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3.2" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {reduced.map((s) =>
              s.area ? (
                <linearGradient key={`grad-${s.key}`} id={`lc-area-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.24" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.01" />
                </linearGradient>
              ) : null,
            )}
          </defs>
          {/* Lưới ngang + nhãn trục trái */}
          {ticksLeft.map((t) => {
            const y = sy(t, "left");
            if (y < pad.top - 1 || y > pad.top + plotH + 1) return null;
            return (
              <g key={`gl-${t}`}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  stroke="var(--line)"
                  strokeWidth={1}
                  opacity={0.75}
                />
                <text
                  x={pad.left - 7}
                  y={y + 3.5}
                  textAnchor="end"
                  className="num"
                  fontSize={10}
                  fill="var(--muted)"
                >
                  {yLeftFormat(t)}
                </text>
              </g>
            );
          })}

          {/* Nhãn trục phải */}
          {haveRight &&
            ticksRight.map((t) => {
              const y = sy(t, "right");
              if (y < pad.top - 1 || y > pad.top + plotH + 1) return null;
              return (
                <text
                  key={`gr-${t}`}
                  x={pad.left + plotW + 7}
                  y={y + 3.5}
                  textAnchor="start"
                  className="num"
                  fontSize={10}
                  fill="var(--muted)"
                >
                  {fmtAxis(t)}
                </text>
              );
            })}

          {/* Nhãn trục X */}
          {ticksX.map((t) => {
            const xPos = sx(t);
            if (xPos < pad.left - 1 || xPos > pad.left + plotW + 1) return null;
            return (
              <text
                key={`gx-${t}`}
                x={xPos}
                y={height - 10}
                textAnchor="middle"
                className="num"
                fontSize={10}
                fill="var(--muted)"
              >
                {xTickFormat(t)}
              </text>
            );
          })}

          {/* Đường ngưỡng */}
          {thresholds.map((t) => {
            const axis = t.axis ?? "left";
            const y = sy(t.value, axis);
            if (y < pad.top || y > pad.top + plotH) return null;
            return (
              <g key={`th-${t.label}`}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  stroke={TONE_COLOR[t.tone]}
                  strokeWidth={1.35}
                  strokeDasharray="5 4"
                  opacity={0.9}
                  filter="url(#lc-glow)"
                />
                <text
                  x={pad.left + plotW - 3}
                  y={y - 4}
                  textAnchor="end"
                  fontSize={9.5}
                  fill={TONE_COLOR[t.tone]}
                  className="num"
                  style={{ paintOrder: "stroke", stroke: "var(--canvas)", strokeWidth: 3 }}
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Vùng tô + đường */}
          {reduced.map((s) =>
            s.area ? (
              <path
                key={`a-${s.key}`}
                d={areaOf(s, s.xs, s.ys)}
                fill={`url(#lc-area-${s.key})`}
                opacity={0.9}
              />
            ) : null,
          )}
          {reduced.map((s) => (
            <path
              key={`p-${s.key}`}
              d={pathOf(s, s.xs, s.ys)}
              fill="none"
              stroke={s.color}
              strokeWidth={s.width ?? 1.6}
              strokeDasharray={s.dash}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              filter={s.glow ? "url(#lc-glow)" : undefined}
            />
          ))}

          {/* Trục viền */}
          <line
            x1={pad.left}
            x2={pad.left + plotW}
            y1={pad.top + plotH}
            y2={pad.top + plotH}
            stroke="var(--line-strong)"
            strokeWidth={1}
          />

          {/* Con trỏ */}
          {hover != null && hoverX != null && (
            <g pointerEvents="none">
              <line
                x1={sx(hoverX)}
                x2={sx(hoverX)}
                y1={pad.top}
                y2={pad.top + plotH}
                stroke="var(--ink)"
                strokeWidth={1}
                opacity={0.35}
                strokeDasharray="3 3"
              />
              {series.map((s) => {
                const v = s.points[hover];
                if (v == null || !Number.isFinite(v)) return null;
                return (
                  <circle
                    key={`h-${s.key}`}
                    cx={sx(hoverX)}
                    cy={sy(v, s.axis)}
                    r={3}
                    fill="var(--surface)"
                    stroke={s.color}
                    strokeWidth={1.8}
                  />
                );
              })}
            </g>
          )}

          {/* Nhãn đơn vị trục */}
          {leftUnit && (
            <text x={8} y={pad.top - 3} fontSize={9.5} fill="var(--faint)">
              {leftUnit}
            </text>
          )}
          {rightUnit && haveRight && (
            <text
              x={width - 4}
              y={pad.top - 3}
              textAnchor="end"
              fontSize={9.5}
              fill="var(--faint)"
            >
              {rightUnit}
            </text>
          )}
        </svg>
      )}

      {/* Tooltip HTML để chữ sắc nét */}
      {hover != null && hoverX != null && width > 0 && (
        <div
          style={{
            position: "absolute",
            top: 6,
            left: flip ? undefined : tooltipLeft + 12,
            right: flip ? width - tooltipLeft + 12 : undefined,
            pointerEvents: "none",
            background: "color-mix(in srgb, var(--surface-solid) 94%, transparent)",
            border: "1px solid var(--line-strong)",
            borderRadius: 8,
            boxShadow: "var(--shadow-lift)",
            backdropFilter: "blur(8px)",
            padding: "8px 10px",
            minWidth: 140,
            zIndex: 2,
          }}
        >
          <div className="mono-label" style={{ marginBottom: 3 }}>
            {xTooltipFormat ? xTooltipFormat(hoverX) : xTickFormat(hoverX)}
            {xLabel ? ` ${xLabel}` : ""}
          </div>
          {series.map((s) => {
            const v = s.points[hover];
            return (
              <div
                key={`t-${s.key}`}
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  gap: 12,
                  fontSize: 11.5,
                }}
              >
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <i
                    aria-hidden
                    style={{
                      width: 8,
                      height: 2.5,
                      background: s.color,
                      borderRadius: 2,
                      display: "inline-block",
                    }}
                  />
                  <span style={{ color: "var(--muted)" }}>{s.label}</span>
                </span>
                <b className="num" style={{ fontWeight: 600 }}>
                  {v == null || !Number.isFinite(v)
                    ? "—"
                    : `${fmt(v, Math.abs(v) >= 100 ? 1 : 2)}${s.axis === "right" && rightUnit ? " " + rightUnit : leftUnit ? " " + leftUnit : ""}`}
                </b>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const LineChart = memo(LineChartInner);
