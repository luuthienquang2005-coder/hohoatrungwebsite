"use client";

/**
 * Mưa ERA5 — lượng mưa 3 ngày lớn nhất mỗi năm (1990–2025).
 *
 * Số liệu tái phân tích thật, lấy từ Open-Meteo Archive API và lưu kèm mốc
 * thời gian. Lưới ~25 km nên thường THẤP HƠN mưa đo tại trạm Hòa Trung —
 * điều này được ghi rõ ngay trong giao diện, không gộp lẫn hai nguồn.
 *
 * Năm mưa lớn nhất được chú thích trực tiếp trên biểu đồ và làm nổi bật cột.
 */

import { useMemo, useState, memo } from "react";
import { CloudRain, Table2, BarChart3 } from "lucide-react";
import { BarChart } from "@/components/charts/BarChart";
import { Card, Chip, Metric, Note } from "@/components/ui/primitives";
import { fmt, fmtInt } from "@/lib/format";

export interface Era5Data {
  rows: Array<[number, number, string]>;
  stats: {
    years: number;
    max: [number, number, string];
    min: [number, number, string];
    mean: number;
  };
  fetchedAt: string;
  point: { lat: number; lon: number; gridElevationM: number | null };
}

function RainfallChartInner({ era }: { era: Era5Data }) {
  const [mode, setMode] = useState<"bar" | "table">("bar");

  const data = useMemo(
    () =>
      era.rows.map(([year, mm]) => ({
        label: String(year),
        value: mm,
        color:
          year === era.stats.max[0]
            ? "var(--bad)"
            : year === era.stats.min[0]
              ? "var(--warn)"
              : "var(--hydro)",
      })),
    [era.rows, era.stats.max, era.stats.min],
  );

  const meanLine = era.stats.mean;

  return (
    <Card
      title="Mưa ERA5 — 3 ngày lớn nhất mỗi năm"
      subtitle={`Tái phân tích ERA5, lưới ~25 km · ${era.stats.years} năm (1990–2025)`}
      actions={
        <div style={{ display: "flex", gap: 4 }}>
          <button
            type="button"
            className={`btn btn-sm ${mode === "bar" ? "btn-primary" : ""}`}
            onClick={() => setMode("bar")}
            aria-pressed={mode === "bar"}
          >
            <BarChart3 size={12} strokeWidth={1.9} />
            Biểu đồ
          </button>
          <button
            type="button"
            className={`btn btn-sm ${mode === "table" ? "btn-primary" : ""}`}
            onClick={() => setMode("table")}
            aria-pressed={mode === "table"}
          >
            <Table2 size={12} strokeWidth={1.9} />
            Bảng
          </button>
        </div>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0,1fr))",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <Metric
          label="Lớn nhất"
          value={fmt(era.stats.max[1], 1)}
          unit="mm"
          size="sm"
          tone="bad"
          note={`Năm ${era.stats.max[0]} · ${era.stats.max[2].split("-").reverse().join("/")}`}
        />
        <Metric
          label="Nhỏ nhất"
          value={fmt(era.stats.min[1], 1)}
          unit="mm"
          size="sm"
          tone="warn"
          note={`Năm ${era.stats.min[0]}`}
        />
        <Metric
          label="Trung bình"
          value={fmt(meanLine, 1)}
          unit="mm"
          size="sm"
          note={`${fmtInt(era.rows.length)} năm liệu`}
        />
      </div>

      {mode === "bar" ? (
        <>
          <BarChart
            data={data}
            height={206}
            unit="mm"
            dp={1}
            highlightLabel={String(era.stats.max[0])}
          />
          <div
            style={{
              marginTop: 6,
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
              fontSize: 10.5,
              color: "var(--muted)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
              <CloudRain size={11} strokeWidth={2} color="var(--bad)" />
              Đỉnh {fmt(era.stats.max[1], 1)} mm năm{" "}
              <b className="num" style={{ color: "var(--bad)" }}>{era.stats.max[0]}</b>
            </span>
            <span style={{ flex: 1 }} />
            <span className="tiny faint">
              Trung bình <b className="num">{fmt(meanLine, 1)}</b> mm
            </span>
          </div>
        </>
      ) : (
        <div className="scroll" style={{ maxHeight: 244, overflowY: "auto" }}>
          <div className="tbl-wrap"><table className="tbl">
            <thead>
              <tr>
                <th>Năm</th>
                <th style={{ textAlign: "right" }}>Mưa 3 ngày (mm)</th>
                <th style={{ textAlign: "right" }}>Ngày kết thúc</th>
              </tr>
            </thead>
            <tbody>
              {[...era.rows].reverse().map(([year, mm, end]) => {
                const hi = year === era.stats.max[0];
                const lo = year === era.stats.min[0];
                return (
                  <tr key={year}>
                    <td className="num">{year}</td>
                    <td
                      className="num"
                      style={{ textAlign: "right", color: hi ? "var(--bad)" : lo ? "var(--warn)" : undefined }}
                    >
                      <b>{fmt(mm, 1)}</b>
                    </td>
                    <td className="num tiny" style={{ textAlign: "right" }}>
                      {end.split("-").reverse().join("/")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        </div>
      )}

      <div style={{ marginTop: 10 }}>
        <Note tone="info" label="Nguồn và giới hạn">
          Số liệu ERA5 (ECMWF Reanalysis v5) tại{" "}
          <span className="num">{era.point.lat.toFixed(4)}°N · {era.point.lon.toFixed(4)}°E</span>, cao độ lưới{" "}
          <span className="num">{era.point.gridElevationM ?? "—"} m</span>. Lấy lúc{" "}
          {era.fetchedAt.slice(0, 16).replace("T", " ")}. Lưới thô nên thường thấp hơn mưa trạm —
          dùng cho xu thế, không thay số liệu trạm.
        </Note>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
          <Chip tone="info">Thật · tái phân tích</Chip>
          <Chip tone="neutral">Đơn vị: mm / 3 ngày</Chip>
        </div>
      </div>
    </Card>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const RainfallChart = memo(RainfallChartInner);
