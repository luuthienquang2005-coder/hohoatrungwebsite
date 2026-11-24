"use client";

/**
 * BarChart — biểu đồ cột cho mưa, cân bằng nước, sai lệch tháng.
 * Hỗ trợ giá trị âm (thiếu nước) và đường 0.
 */

import { useState, memo } from "react";
import { fmt, fmtAxis, fmtInt } from "@/lib/format";
import { niceTicks, useMeasure } from "./chart-utils";

export interface BarDatum {
  label: string;
  value: number;
  /** Màu tuỳ chọn; mặc định dùng accent. */
  color?: string;
}

interface Props {
  data: BarDatum[];
  height?: number;
  unit?: string;
  /** Định dạng nhãn trục tung. */
  yFormat?: (v: number) => string;
  /** Chỉ rõ cột này là "điểm nhấn" (ví dụ năm lớn nhất). */
  highlightLabel?: string;
  dp?: number;
}

function BarChartInner({
  data,
  height = 200,
  unit = "",
  yFormat = fmtAxis,
  highlightLabel,
  dp = 1,
}: Props) {
  const { ref, width } = useMeasure<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const pad = { top: 14, right: 10, bottom: 30, left: 46 };
  const plotW = Math.max(10, width - pad.left - pad.right);
  const plotH = Math.max(10, height - pad.top - pad.bottom);

  const values = data.map((d) => d.value);
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const padY = (hi - lo) * 0.1 || 1;
  const yLo = lo < 0 ? lo - padY : 0;
  const yHi = hi + padY;

  const sy = (v: number) => pad.top + plotH - ((v - yLo) / (yHi - yLo || 1)) * plotH;
  const bw = data.length ? (plotW / data.length) * 0.68 : 0;
  const gap = data.length ? plotW / data.length : 0;
  const ticks = niceTicks(yLo, yHi, 4);

  return (
    <div ref={ref} style={{ position: "relative", width: "100%" }}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Biểu đồ cột">
          {ticks.map((t) => {
            const y = sy(t);
            if (y < pad.top - 1 || y > pad.top + plotH + 1) return null;
            return (
              <g key={`t-${t}`}>
                <line
                  x1={pad.left}
                  x2={pad.left + plotW}
                  y1={y}
                  y2={y}
                  stroke={t === 0 ? "var(--line-strong)" : "var(--line)"}
                  strokeWidth={1}
                  opacity={0.8}
                />
                <text
                  x={pad.left - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize={10}
                  fill="var(--muted)"
                  className="num"
                >
                  {yFormat(t)}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const x = pad.left + gap * i + (gap - bw) / 2;
            const y0 = sy(0);
            const y1 = sy(d.value);
            const top = Math.min(y0, y1);
            const h = Math.max(1, Math.abs(y1 - y0));
            const color = d.color ?? "var(--accent)";
            const isHi = highlightLabel != null && d.label === highlightLabel;
            return (
              <g key={`b-${d.label}-${i}`}>
                <rect
                  x={x}
                  y={top}
                  width={bw}
                  height={h}
                  fill={color}
                  opacity={hover == null || hover === i ? (isHi ? 1 : 0.82) : 0.4}
                  rx={1.5}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                />
              </g>
            );
          })}

          {/* Nhãn trục X: hiển thị thưa khi nhiều cột */}
          {data.map((d, i) => {
            const step = Math.ceil(data.length / 12);
            if (i % step !== 0 && i !== data.length - 1) return null;
            const x = pad.left + gap * i + gap / 2;
            return (
              <text
                key={`x-${i}`}
                x={x}
                y={height - 10}
                textAnchor="middle"
                fontSize={9.5}
                fill="var(--muted)"
                className="num"
              >
                {d.label}
              </text>
            );
          })}
        </svg>
      )}

      {hover != null && width > 0 && (
        <div
          style={{
            position: "absolute",
            top: 4,
            left: Math.min(
              width - 130,
              Math.max(4, pad.left + gap * hover + gap / 2 - 60),
            ),
            pointerEvents: "none",
            background: "var(--surface)",
            border: "1px solid var(--line-strong)",
            borderRadius: 6,
            boxShadow: "var(--shadow-lift)",
            padding: "5px 8px",
            fontSize: 11.5,
            whiteSpace: "nowrap",
            zIndex: 2,
          }}
        >
          <span style={{ color: "var(--muted)" }}>{data[hover].label}</span>{" "}
          <b className="num">{fmt(data[hover].value, dp)}</b>
          {unit ? ` ${unit}` : ""}
        </div>
      )}
    </div>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const BarChart = memo(BarChartInner);

/**
 * Heatmap — ma trận vận hành: dòng × cột, mỗi ô là mực nước đỉnh.
 * Màu theo mức vượt ngưỡng; bấm để nạp kịch bản.
 */
export interface HeatCell {
  row: string;
  col: string;
  value: number;
  sub?: string;
  active?: boolean;
}

interface HeatProps {
  rows: string[];
  cols: string[];
  cells: HeatCell[];
  onPick?: (row: string, col: string) => void;
  unit?: string;
  /** Ngưỡng tô màu: dưới okMax là an toàn, dưới warnMax là cảnh báo, trên là nguy hiểm. */
  okMax: number;
  warnMax: number;
  dp?: number;
}

export function Heatmap({ rows, cols, cells, onPick, unit = "m", okMax, warnMax, dp = 2 }: HeatProps) {
  const cellOf = (r: string, c: string) => cells.find((x) => x.row === r && x.col === c);

  return (
    <div className="scroll" style={{ overflowX: "auto" }}>
      <div className="tbl-wrap"><table className="tbl" style={{ minWidth: 420 }}>
        <thead>
          <tr>
            <th style={{ width: 90 }}>Hệ số</th>
            {cols.map((c) => (
              <th key={c} style={{ textAlign: "center" }}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="num" style={{ textTransform: "none", fontSize: 11.5 }}>
                {r}
              </th>
              {cols.map((c) => {
                const cell = cellOf(r, c);
                if (!cell) {
                  return (
                    <td key={c} style={{ textAlign: "center", color: "var(--faint)" }}>
                      —
                    </td>
                  );
                }
                const tone =
                  cell.value <= okMax ? "ok" : cell.value <= warnMax ? "warn" : "bad";
                const bg =
                  tone === "ok"
                    ? "var(--ok-bg)"
                    : tone === "warn"
                      ? "var(--warn-bg)"
                      : "var(--bad-bg)";
                const fg =
                  tone === "ok" ? "var(--ok)" : tone === "warn" ? "var(--warn)" : "var(--bad)";
                return (
                  <td key={c} style={{ padding: 4 }}>
                    <button
                      type="button"
                      onClick={() => onPick?.(r, c)}
                      style={{
                        width: "100%",
                        background: bg,
                        color: fg,
                        border: cell.active ? `1.5px solid ${fg}` : "1px solid transparent",
                        borderRadius: 5,
                        padding: "7px 6px",
                        cursor: onPick ? "pointer" : "default",
                        font: "inherit",
                        textAlign: "center",
                        transition: "background-color 160ms var(--ease)",
                      }}
                      title={`${r} · ${c}: ${fmt(cell.value, dp)} ${unit}`}
                    >
                      <b className="num" style={{ fontSize: 12.5, display: "block" }}>
                        {fmt(cell.value, dp)}
                      </b>
                      {cell.sub && (
                        <span className="num" style={{ fontSize: 9.5, opacity: 0.85 }}>
                          {cell.sub}
                        </span>
                      )}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="tiny faint" style={{ margin: "6px 2px 0" }}>
        Đơn vị mực nước: {unit}. Bấm một ô để nạp tổ hợp đó vào biểu đồ.
      </p>
    </div>
  );
}

/** Thanh tiến trình đơn giản dùng cho mức trưởng thành. */
export function Meter({ value, max, label }: { value: number; max: number; label?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div>
      <div
        style={{
          height: 5,
          background: "var(--line)",
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: "var(--accent)",
            borderRadius: 3,
            transition: "width 320ms var(--ease)",
          }}
        />
      </div>
      {label && (
        <div className="tiny faint" style={{ marginTop: 3 }}>
          {label}
        </div>
      )}
    </div>
  );
}

export { fmtInt };
