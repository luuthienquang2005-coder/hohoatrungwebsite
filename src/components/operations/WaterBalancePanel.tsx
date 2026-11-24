"use client";

/**
 * Cân bằng nước tháng ứng với tần suất P = 85%.
 *
 * Dùng đúng mô hình `month()` của động cơ gốc: nhu cầu nông nghiệp + sinh hoạt
 * + công nghiệp, tổn thất bốc hơi và thấm 1 % dung tích, không cấp dưới MNC.
 * Số liệu đầu vào lấy từ Bảng 4.8–4.10 BCTNN.
 */

import { useMemo, useState, memo } from "react";
import { Droplets, ShieldCheck, TriangleAlert } from "lucide-react";
import { month } from "@/lib/hydrology/scenarios";
import { buildSimParams, ZFV } from "@/lib/hydrology/fixtures";
import { vol } from "@/lib/hydrology/interpolation";
import { BarChart } from "@/components/charts/BarChart";
import { Card, Chip, Metric, Note } from "@/components/ui/primitives";
import { fmt, fmtSigned } from "@/lib/format";
import type { Levels } from "@/components/layout/AppProviders";

export interface WbParams {
  thang: number[];
  Wden: number[];
  WNN: number[];
  WSH: number[];
  WCN: number[];
  /** Bốc hơi gia tăng theo tháng (mm). */
  BH: number[];
  capacity: { SH_m3s: number; CN_m3s: number };
  reportNote: string;
}

const MONTH_LABELS = ["T1", "T2", "T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10", "T11", "T12"];

function WaterBalancePanelInner({
  wb,
  levels,
  startLevel,
}: {
  wb: WbParams;
  levels: Levels;
  startLevel: number;
}) {
  const [m0, setM0] = useState(0);
  const [z0, setZ0] = useState(Math.min(levels.MNDBT, Math.max(levels.MNC, startLevel)));

  const result = useMemo(() => {
    const p = buildSimParams();
    return month(z0, m0, p, {
      W: wb.Wden,
      NN: wb.WNN,
      BH: wb.BH,
      SH: wb.capacity.SH_m3s,
      CN: wb.capacity.CN_m3s,
    });
  }, [z0, m0, wb]);

  const bars = result.rows.map((r) => ({
    label: MONTH_LABELS[r.m - 1],
    value: Math.round(r.thieu * 1000) / 1000,
    color: r.thieu > 0.005 ? "var(--warn)" : "var(--ok)",
  }));

  const deficitMonths = result.rows.filter((r) => r.thieu > 0.005).length;
  const zMin = Math.min(...result.rows.map((r) => r.Z));
  const totalNeed = result.rows.reduce((s, r) => s + r.need, 0);
  const totalCap = result.rows.reduce((s, r) => s + r.cap, 0);
  const satisfyPct = totalNeed > 0 ? (totalCap / totalNeed) * 100 : 100;
  const startVol = vol(z0, { zfv: ZFV }) / 1e6;

  return (
    <Card
      title="Cân bằng nước tháng · P = 85%"
      subtitle="Năm đại biểu 1991 · nhu cầu tưới, sinh hoạt, công nghiệp và tổn thất"
      actions={
        <Chip tone={deficitMonths > 0 ? "warn" : "ok"}>
          {deficitMonths > 0 ? `${deficitMonths} tháng thiếu` : "Đủ nước cả năm"}
        </Chip>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 10,
          marginBottom: 12,
        }}
        className="two-grid"
      >
        <label className="field">
          <span>
            Mực nước đầu kỳ: <b className="num">{fmtSigned(z0)} m</b>
            <span className="faint"> · {fmt(startVol, 2)} tr.m³</span>
          </span>
          <input
            type="range"
            min={levels.MNC}
            max={levels.MNDBT}
            step={0.05}
            value={z0}
            onChange={(e) => setZ0(Number(e.target.value))}
            aria-label="Mực nước đầu kỳ cho cân bằng nước"
          />
        </label>
        <label className="field">
          <span>Tháng bắt đầu</span>
          <select
            className="select"
            value={m0}
            onChange={(e) => setM0(Number(e.target.value))}
            aria-label="Tháng bắt đầu"
          >
            {MONTH_LABELS.map((l, i) => (
              <option key={l} value={i}>
                {l}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, minmax(0,1fr))",
          gap: 10,
          marginBottom: 10,
        }}
        className="four-grid"
      >
        <Metric
          label="Tổng thiếu"
          value={fmt(result.thieu, 2)}
          unit="tr.m³"
          size="sm"
          tone={result.thieu > 0.5 ? "warn" : "ok"}
        />
        <Metric label="Số tháng thiếu" value={String(deficitMonths)} unit="/ 12" size="sm" />
        <Metric
          label="Mực nước thấp nhất"
          value={fmtSigned(zMin)}
          unit="m"
          size="sm"
          tone={zMin <= levels.MNC + 0.1 ? "warn" : "neutral"}
        />
        <Metric
          label="Tỉ lệ đáp ứng"
          value={fmt(satisfyPct, 0)}
          unit="%"
          size="sm"
          tone={satisfyPct >= 99.5 ? "ok" : "warn"}
        />
      </div>

      <BarChart data={bars} height={150} unit="tr.m³" dp={3} />

      <div className="scroll" style={{ maxHeight: 240, overflowY: "auto", marginTop: 10 }}>
        <div className="tbl-wrap"><table className="tbl">
          <thead>
            <tr>
              <th>Tháng</th>
              <th style={{ textAlign: "right" }}>W đến</th>
              <th style={{ textAlign: "right" }}>Nhu cầu</th>
              <th style={{ textAlign: "right" }}>Cấp được</th>
              <th style={{ textAlign: "right" }}>Thiếu</th>
              <th style={{ textAlign: "right" }}>Z cuối</th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((r) => (
              <tr key={r.m}>
                <td className="num">{MONTH_LABELS[r.m - 1]}</td>
                <td className="num" style={{ textAlign: "right" }}>{fmt(r.W, 3)}</td>
                <td className="num" style={{ textAlign: "right" }}>{fmt(r.need, 3)}</td>
                <td className="num" style={{ textAlign: "right" }}>{fmt(r.cap, 3)}</td>
                <td
                  className="num"
                  style={{
                    textAlign: "right",
                    color: r.thieu > 0.005 ? "var(--warn)" : "var(--faint)",
                  }}
                >
                  {r.thieu > 0.005 ? fmt(r.thieu, 3) : "—"}
                </td>
                <td className="num" style={{ textAlign: "right" }}>{fmtSigned(r.Z)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </div>

      <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Chip tone="info">
            <Droplets size={10} strokeWidth={2} />
            Đơn vị: triệu m³
          </Chip>
          <Chip tone="neutral">Thấm 1 % dung tích/tháng</Chip>
          <Chip tone="neutral">
            <ShieldCheck size={10} strokeWidth={2} />
            Không cấp dưới MNC
          </Chip>
        </div>
        <Note tone="warn" label="Kết luận của báo cáo gốc">
          {wb.reportNote}
        </Note>
        <p className="tiny faint" style={{ margin: 0, lineHeight: 1.5 }}>
          <TriangleAlert size={10} strokeWidth={2} style={{ verticalAlign: "-1px", marginRight: 3 }} />
          Bảng này KHÔNG thay thế biểu đồ điều phối trong quy trình vận hành được phê duyệt.
        </p>
      </div>
    </Card>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const WaterBalancePanel = memo(WaterBalancePanelInner);
