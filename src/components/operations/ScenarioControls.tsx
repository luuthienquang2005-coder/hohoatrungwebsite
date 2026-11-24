"use client";

/**
 * Bảng điều khiển kịch bản: chọn nguồn nước đến, hệ số, mực nước đầu kỳ, cống và
 * công tắc ngưỡng tràn (Tràn đơn 1:1 bản gốc ↔ Tràn 2 bậc MT-08).
 *
 * Các thanh trượt không áp dụng được sẽ BỊ KHOÁ kèm lý do hiển thị rõ — tránh
 * người dùng hiểu nhầm rằng tham số đang có tác dụng.
 */

import { RotateCcw, SplitSquareVertical, Waypoints } from "lucide-react";
import type { SimConfig, SourceKey } from "@/lib/simulation";
import { HYD_SOURCES, SOURCE_LABELS } from "@/lib/simulation";
import { fmt, fmtSigned } from "@/lib/format";
import type { Levels } from "@/components/layout/AppProviders";
import { Note } from "@/components/ui/primitives";

export function ScenarioControls({
  cfg,
  setCfg,
  levels,
  latest,
  forecastState,
  twoStage,
  setTwoStage,
}: {
  cfg: SimConfig;
  setCfg: (c: SimConfig) => void;
  levels: Levels;
  latest: { date: string; mn: number } | null;
  forecastState: "idle" | "loading" | "ok" | "error";
  twoStage: boolean;
  setTwoStage: (v: boolean) => void;
}) {
  const hyd = HYD_SOURCES.includes(cfg.src);
  const isDesign = cfg.src === "design";

  const set = (patch: Partial<SimConfig>) => setCfg({ ...cfg, ...patch });

  return (
    <div style={{ display: "grid", gap: 13 }}>
      {/* Nguồn nước đến */}
      <label className="field">
        <span>Nguồn nước đến</span>
        <select
          className="select"
          value={cfg.src}
          onChange={(e) => {
            const src = e.target.value as SourceKey;
            set({ src });
          }}
        >
          <optgroup label="Kịch bản lũ thiết kế">
            {(["P10", "P1", "P02", "PMF"] as SourceKey[]).map((k) => (
              <option key={k} value={k}>
                {SOURCE_LABELS[k]}
              </option>
            ))}
          </optgroup>
          <optgroup label="Kịch bản mưa">
            <option value="design">Mưa thiết kế 72 giờ</option>
            <option value="era">Mưa ERA5 (3 ngày lớn nhất)</option>
            <option value="fc" disabled={forecastState === "error"}>
              Mưa dự báo Open-Meteo{forecastState === "error" ? " — không có kết nối" : ""}
            </option>
          </optgroup>
        </select>
      </label>

      {/* Ngưỡng tràn — công tắc then chốt của MT-08 */}
      <div>
        <div className="mono-label" style={{ marginBottom: 5 }}>
          Ngưỡng tràn
        </div>
        <div
          role="group"
          aria-label="Chọn ngưỡng tràn"
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 2,
            padding: 3,
            borderRadius: 9,
            border: "1px solid var(--line)",
            background: "color-mix(in srgb, var(--surface-solid) 52%, transparent)",
          }}
        >
          <button
            type="button"
            onClick={() => setTwoStage(false)}
            aria-pressed={!twoStage}
            className="btn btn-sm"
            style={{
              border: "1px solid transparent",
              background: !twoStage
                ? "linear-gradient(135deg, color-mix(in srgb, var(--ok) 22%, transparent), color-mix(in srgb, var(--accent-2) 10%, transparent))"
                : "transparent",
              color: !twoStage ? "var(--ink)" : "var(--muted)",
              fontWeight: !twoStage ? 650 : 500,
              padding: "4px 8px",
              justifyContent: "center",
            }}
            title="Một ngưỡng tràn — động cơ gốc, giữ đối chiếu 1:1"
          >
            <Waypoints size={12} strokeWidth={1.9} />
            Tràn đơn
          </button>
          <button
            type="button"
            onClick={() => setTwoStage(true)}
            aria-pressed={twoStage}
            className="btn btn-sm"
            style={{
              border: "1px solid transparent",
              background: twoStage
                ? "linear-gradient(135deg, color-mix(in srgb, var(--warn) 22%, transparent), color-mix(in srgb, var(--accent-2) 10%, transparent))"
                : "transparent",
              color: twoStage ? "var(--ink)" : "var(--muted)",
              fontWeight: twoStage ? 650 : 500,
              padding: "4px 8px",
              justifyContent: "center",
            }}
            title="Hai ngưỡng tràn — module mở rộng ngoài phạm vi bản gốc (MT-08)"
          >
            <SplitSquareVertical size={12} strokeWidth={1.9} />
            Tràn 2 bậc
          </button>
        </div>
        <div className="tiny faint" style={{ marginTop: 4, lineHeight: 1.45 }}>
          {twoStage
            ? "Tràn chính 40 m @ +41,10 + tràn sự cố 47 m @ +42,50 (MT-08)."
            : "Một ngưỡng tràn B = 40 m @ +41,10 m — khớp 1:1 bản gốc."}
        </div>
      </div>

      {/* Tổng lượng mưa — chỉ dùng cho mưa thiết kế */}
      <label className="field" style={{ opacity: isDesign ? 1 : 0.45 }}>
        <span>
          Tổng lượng mưa 72 giờ: <b className="num">{cfg.P} mm</b>
          {!isDesign && <span className="faint"> · chỉ áp dụng cho mưa thiết kế</span>}
        </span>
        <input
          type="range"
          min={50}
          max={900}
          step={10}
          value={cfg.P}
          disabled={!isDesign}
          onChange={(e) => set({ P: Number(e.target.value) })}
          aria-label="Tổng lượng mưa thiết kế 72 giờ (mm)"
        />
      </label>

      {/* Hệ số */}
      <label className="field">
        <span>
          Hệ số {hyd ? "lưu lượng lũ" : "mưa"}: <b className="num">×{fmt(cfg.kq, 1)}</b>
        </span>
        <input
          type="range"
          min={0.4}
          max={2}
          step={0.1}
          value={cfg.kq}
          onChange={(e) => set({ kq: Number(e.target.value) })}
          aria-label="Hệ số nhân lưu lượng hoặc mưa"
        />
      </label>

      {/* Mực nước đầu kỳ */}
      <label className="field">
        <span>
          Mực nước đầu kỳ Z₀: <b className="num">{fmtSigned(cfg.Zi)} m</b>
        </span>
        <input
          type="range"
          min={levels.MNC}
          max={levels.tcs}
          step={0.05}
          value={cfg.Zi}
          onChange={(e) => set({ Zi: Number(e.target.value) })}
          aria-label="Mực nước đầu kỳ"
        />
        <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
          {[
            { label: "MNC", v: levels.MNC },
            { label: "MNDBT", v: levels.MNDBT },
            { label: "MNLTK", v: levels.MNLTK },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              className="btn btn-sm"
              onClick={() => set({ Zi: b.v })}
              style={{ padding: "1px 7px", fontSize: 10.5 }}
            >
              {b.label}
            </button>
          ))}
          {latest && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => set({ Zi: latest.mn })}
              style={{ padding: "1px 7px", fontSize: 10.5 }}
              title={`Mực nước đo ngày ${latest.date}`}
            >
              Đo gần nhất
            </button>
          )}
        </div>
      </label>

      {/* Cống */}
      <label
        className="field"
        style={{ flexDirection: "row", alignItems: "center", gap: 8, cursor: "pointer" }}
      >
        <input
          type="checkbox"
          checked={cfg.cong}
          onChange={(e) => set({ cong: e.target.checked })}
          style={{ width: 15, height: 15, accentColor: "var(--accent)" }}
        />
        <span style={{ color: "var(--ink)", fontSize: 12.5 }}>
          Mở cống lấy nước (Q = 1,7 m³/s khi mực nước trên ngưỡng +24,50 m)
        </span>
      </label>

      <div style={{ display: "flex", gap: 6 }}>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => set({ kq: 1, P: 300, Zi: levels.MNDBT, cong: false })}
          style={{ flex: 1 }}
        >
          <RotateCcw size={12} strokeWidth={1.8} />
          Đặt lại kịch bản
        </button>
      </div>

      {cfg.src === "fc" && forecastState === "error" && (
        <Note tone="warn" label="Không có dự báo">
          Máy không kết nối được Open-Meteo. Các kịch bản lũ thiết kế và ERA5 vẫn chạy bình
          thường vì dữ liệu đã lưu sẵn trong hệ thống.
        </Note>
      )}
    </div>
  );
}
