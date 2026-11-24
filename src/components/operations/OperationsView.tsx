"use client";

/**
 * Phân hệ Điều hành & Kịch bản lũ — "Spatial Hydro-Command Twin".
 *
 * Bố cục: dải KPI kịch bản → bảng điều khiển + biểu đồ HiDPI (5 vạch ngưỡng,
 * công tắc Tràn đơn 1:1 bản gốc / Tràn 2 bậc MT-08) → Ma trận vận hành Heatmap →
 * Dòng thời gian 36 năm thủy văn + mưa ERA5 → Câu hỏi quyết định & nhật ký +
 * Cân bằng nước P=85% → Bản tin CAP 1.2 (điện thoại + XML).
 *
 * Bất biến khoa học: mọi con số đi qua động cơ `src/lib/hydrology/**` đã đối
 * chiếu 1:1; module tràn hai bậc nằm NGOÀI phạm vi bản gốc và luôn được ghi rõ.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowLeftRight,
  ArrowUpRight,
  Clock,
  Droplets,
  FlaskConical,
  Gauge,
  Layers,
  ShieldAlert,
  Waves,
} from "lucide-react";
import { useAppStatic } from "@/components/layout/AppProviders";
import { ScenarioControls } from "./ScenarioControls";
import { MonitoringChart, type CompactSeries, type YearlyStat } from "./MonitoringChart";
import { RainfallChart, type Era5Data } from "./RainfallChart";
import { DecisionPanel, type DecisionEntry } from "./DecisionPanel";
import { WaterBalancePanel, type WbParams } from "./WaterBalancePanel";
import { CapBulletin } from "./CapBulletin";
import { Card, Chip, KpiTile, Note, Section } from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { LineChart, type Threshold } from "@/components/charts/LineChart";
import { Heatmap } from "@/components/charts/BarChart";
import { fmt, fmtDateISO, fmtInt, fmtSigned } from "@/lib/format";
import { buildParams, type ForecastData, type SimConfig, type SourceKey } from "@/lib/simulation";
import { run } from "@/lib/hydrology/routing";
import type { RunResult } from "@/lib/hydrology/types";
import {
  qTranBreakdown,
  runTwoStage,
  SPILLWAY_STAGES,
} from "@/lib/hydrology/emergencySpillway";

export interface OperationsProps {
  series: CompactSeries;
  years: number[];
  yearly: YearlyStat[];
  era: Era5Data;
  wb: WbParams;
  questions: Array<{ q: string; answer: string; note: string }>;
  initialDecisionLog: DecisionEntry[];
  monitoringMeta: { points: number; first: string; last: string; min: number; max: number };
}

/** Vạch ngưỡng công trình cho biểu đồ mực nước — nét đứt, đúng thứ tự cao trình. */
function buildThresholds(levels: {
  MNDBT: number;
  MNLTK: number;
  MNLKT: number;
  MNPMF: number;
  dinh: number;
}): Threshold[] {
  return [
    { value: levels.MNDBT, label: `MNDBT +${fmt(levels.MNDBT, 2)}`, tone: "ok" },
    { value: levels.MNLTK, label: `MNLTK +${fmt(levels.MNLTK, 2)}`, tone: "warn" },
    { value: levels.MNLKT, label: `MNLKT +${fmt(levels.MNLKT, 2)}`, tone: "warn" },
    { value: levels.dinh, label: `Đỉnh đập +${fmt(levels.dinh, 2)}`, tone: "bad" },
    { value: levels.MNPMF, label: `MNPMF +${fmt(levels.MNPMF, 2)}`, tone: "bad" },
  ];
}

/** Chuyển động vào chuẩn của hệ thống. */
const EASE = [0.22, 1, 0.36, 1] as const;

export function OperationsView({
  series,
  years,
  yearly,
  era,
  wb,
  questions,
  initialDecisionLog,
  monitoringMeta,
}: OperationsProps) {
  const { levels, latest } = useAppStatic();
  const searchParams = useSearchParams();

  /** Cho phép mở sẵn một kịch bản qua ?src=PMF (dùng cho Chế độ Trình diễn). */
  const initialSrc = useMemo<SourceKey>(() => {
    const v = searchParams.get("src");
    return v === "PMF" || v === "P1" || v === "P02" || v === "P10" ? v : "P1";
  }, [searchParams]);

  const [cfg, setCfg] = useState<SimConfig>(() => ({
    src: initialSrc,
    kq: 1,
    P: 300,
    Zi: levels.MNDBT,
    cong: false,
  }));
  const [twoStage, setTwoStage] = useState(false);
  const [forecast, setForecast] = useState<ForecastData | null>(null);
  const [forecastState, setForecastState] = useState<"idle" | "loading" | "ok" | "error">("idle");

  /* Đồng bộ khi Chế độ Trình diễn điều hướng tới cùng route với ?src khác. */
  const rawSrc = searchParams.get("src");
  useEffect(() => {
    if (rawSrc !== "PMF" && rawSrc !== "P1" && rawSrc !== "P02" && rawSrc !== "P10") return;
    setCfg((c) => (c.src === rawSrc ? c : { ...c, src: rawSrc }));
  }, [rawSrc]);

  /* Nạp dự báo khi người dùng chọn nguồn dự báo (không nạp sẵn để không chặn trang). */
  useEffect(() => {
    if (cfg.src !== "fc" || forecastState !== "idle") return;
    setForecastState("loading");
    fetch("/api/forecast", { cache: "no-store" })
      .then((r) => r.json())
      .then((j: { ok: boolean; time?: string[]; precipMm?: number[]; stepHours?: number }) => {
        if (j.ok && j.time && j.precipMm && j.stepHours) {
          setForecast({ time: j.time, precipMm: j.precipMm, stepHours: j.stepHours });
          setForecastState("ok");
        } else {
          setForecastState("error");
        }
      })
      .catch(() => setForecastState("error"));
  }, [cfg.src, forecastState]);

  const env = useMemo(() => ({ eraRows: era.rows, forecast }), [era.rows, forecast]);

  /** Động cơ đang hoạt động: một ngưỡng (bản gốc) hoặc hai ngưỡng (mở rộng MT-08). */
  const engine = useCallback(
    (c: SimConfig): { result: RunResult; label: string; hyd: boolean; rain: number[] } => {
      const built = buildParams(c, env);
      const result = twoStage
        ? runTwoStage(built.rain, 1, c.Zi, built.p, SPILLWAY_STAGES)
        : run(built.rain, 1, c.Zi, built.p);
      return { result, label: built.label, hyd: built.hyd, rain: built.rain };
    },
    [env, twoStage],
  );

  const active = useMemo(() => engine(cfg), [engine, cfg]);

  /** Kết quả đối chứng tràn đơn — luôn tính để so sánh khi bật tràn hai bậc. */
  const single = useMemo(() => {
    const built = buildParams(cfg, env);
    return run(built.rain, 1, cfg.Zi, built.p);
  }, [cfg, env]);

  const stageBreakdown = useMemo(
    () =>
      qTranBreakdown(active.result.Zmax, twoStage ? SPILLWAY_STAGES : [SPILLWAY_STAGES[0]]),
    [active.result.Zmax, twoStage],
  );
  const stageMax = Math.max(1, ...stageBreakdown.map((s) => s.q));

  /* Ma trận vận hành: 3 hệ số × 3 tổ hợp — chạy ĐÚNG động cơ đang chọn. */
  const matrix = useMemo(() => {
    const ks = [0.6, 1, 1.6];
    const cols = [
      { key: "zi-close", label: `Z₀ ${fmt(cfg.Zi, 2)} m · cống đóng`, Zi: cfg.Zi, cong: false },
      { key: "zi-open", label: `Z₀ ${fmt(cfg.Zi, 2)} m · cống mở`, Zi: cfg.Zi, cong: true },
      { key: "mndbt-close", label: `MNDBT · cống đóng`, Zi: levels.MNDBT, cong: false },
    ];
    const rows = ks.map((k) => `× ${fmt(k, 1)}`);
    const cells: Array<{ row: string; col: string; value: number; sub: string; active?: boolean }> = [];
    for (const k of ks) {
      for (const c of cols) {
        const o = engine({ ...cfg, kq: k, Zi: c.Zi, cong: c.cong });
        cells.push({
          row: `× ${fmt(k, 1)}`,
          col: c.label,
          value: o.result.Zmax,
          sub: `${fmtInt(o.result.Qtmax)} m³/s`,
          active:
            Math.abs(k - cfg.kq) < 1e-9 &&
            Math.abs(c.Zi - cfg.Zi) < 1e-9 &&
            c.cong === cfg.cong,
        });
      }
    }
    return { rows, cols: cols.map((c) => c.label), cells };
  }, [cfg, engine, levels.MNDBT]);

  const hydroSeries = useMemo(() => {
    const r = active.result;
    return [
      {
        key: "Z",
        label: "Mực nước hồ",
        color: "var(--hydro)",
        axis: "left" as const,
        points: r.Z,
        width: 2.4,
        glow: true,
      },
      {
        key: "Qt",
        label: "Lưu lượng xả tràn",
        color: "var(--accent)",
        axis: "right" as const,
        points: r.Qt,
        width: 1.8,
      },
      {
        key: "Qin",
        label: "Lưu lượng đến",
        color: "var(--muted)",
        axis: "right" as const,
        points: r.Qin,
        width: 1.2,
        dash: "4 3",
      },
    ];
  }, [active]);

  const overTop = active.result.Zmax > levels.dinh;
  const spills = active.result.Zmax > levels.MNDBT;
  const peakTone: "ok" | "warn" | "bad" = overTop ? "bad" : spills ? "warn" : "ok";
  const twoGain = single.Zmax - active.result.Zmax;

  const onLogged = useCallback((_list: DecisionEntry[]) => {
    /* DecisionPanel tự quản lý danh sách; callback giữ chỗ cho đồng bộ chéo sau này. */
  }, []);

  const pickCell = useCallback(
    (row: string, col: string) => {
      const k = Number(row.replace("×", "").replace(",", ".").trim());
      const isOpen = /cống mở/.test(col);
      const useMndbt = /MNDBT/.test(col);
      setCfg((c) => ({
        ...c,
        kq: Number.isFinite(k) ? k : c.kq,
        cong: isOpen,
        Zi: useMndbt ? levels.MNDBT : c.Zi,
      }));
    },
    [levels.MNDBT],
  );

  const kpis = [
    {
      label: "Mực nước đỉnh",
      value: (
        <AnimatedNumber value={active.result.Zmax} format={(v) => fmtSigned(v)} />
      ),
      unit: "m",
      note: overTop
        ? "Vượt đỉnh đập — kiểm tra an toàn"
        : `Còn ${fmt(levels.dinh - active.result.Zmax, 2)} m tới đỉnh đập`,
      tone: peakTone,
      icon: <Gauge size={13} strokeWidth={1.8} />,
    },
    {
      label: "Thời gian tới đỉnh",
      value: (
        <AnimatedNumber
          value={active.result.tmax}
          format={(v) => fmt(v, active.hyd ? 1 : 0)}
        />
      ),
      unit: "giờ",
      note: `Bước tính ${active.hyd ? "60 s" : "600 s"} · bắt đầu Z₀ ${fmtSigned(cfg.Zi)} m`,
      tone: "info" as const,
      icon: <Clock size={13} strokeWidth={1.8} />,
    },
    {
      label: "Lưu lượng xả lớn nhất",
      value: <AnimatedNumber value={active.result.Qtmax} format={(v) => fmtInt(v)} />,
      unit: "m³/s",
      note: `Lưu lượng đến đỉnh ${fmtInt(active.result.Qinmax)} m³/s`,
      tone: "bim" as const,
      icon: <Activity size={13} strokeWidth={1.8} />,
    },
    {
      label: "Tổng lượng xả",
      value: (
        <AnimatedNumber
          value={active.result.Vout / 1e6}
          format={(v) => fmt(v, 2)}
        />
      ),
      unit: "tr.m³",
      note: `Lượng đến ${fmt(active.result.Vin / 1e6, 2)} tr.m³`,
      tone: "warn" as const,
      icon: <Droplets size={13} strokeWidth={1.8} />,
    },
  ];

  return (
    <>
      {/* ------------------------------ Dải tiêu đề ------------------------------ */}
      <Section
        id="dieu-hanh"
        eyebrow="Điều hành · Kịch bản lũ"
        title="Bàn điều khiển mô phỏng điều tiết lũ"
        lead="Chọn nguồn nước đến, cao trình đầu kỳ và ngưỡng tràn; biểu đồ HiDPI cập nhật tức thì cùng 5 vạch ngưỡng công trình. Hệ thống không tự điều khiển cống hay cửa van."
        style={{ marginTop: 0 }}
        actions={
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <Chip tone="ok">Động cơ 1:1 bản gốc</Chip>
            <Chip tone={twoStage ? "warn" : "neutral"}>
              {twoStage ? "Tràn 2 bậc (MT-08)" : "Tràn đơn"}
            </Chip>
            <Link href="/so-sanh" className="btn btn-sm">
              <ArrowLeftRight size={12} strokeWidth={2} />
              So sánh A/B
            </Link>
          </div>
        }
      >
        {/* -------------------------------- 4 KPI -------------------------------- */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(166px, 1fr))",
            gap: 11,
          }}
        >
          {kpis.map((k, i) => (
            <motion.div
              key={k.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.05 + i * 0.06, ease: EASE }}
            >
              <KpiTile
                label={k.label}
                value={k.value}
                unit={k.unit}
                note={k.note}
                tone={k.tone}
                icon={k.icon}
                delay={i * 60}
              />
            </motion.div>
          ))}
        </div>

        {/* ---------------------- Điều khiển + biểu đồ diễn biến ---------------------- */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0, 316px) minmax(0, 1fr)",
            gap: 14,
            alignItems: "start",
            marginTop: 14,
          }}
          className="ops-grid"
        >
          <Card
            title="Kịch bản"
            subtitle="Nguồn nước đến · hệ số · cao trình đầu kỳ"
            actions={<Chip tone="info">Mô phỏng</Chip>}
          >
            <ScenarioControls
              cfg={cfg}
              setCfg={setCfg}
              levels={levels}
              latest={latest}
              forecastState={forecastState}
              twoStage={twoStage}
              setTwoStage={setTwoStage}
            />
          </Card>

          <Card
            title="Diễn biến mực nước & lưu lượng"
            subtitle={active.label}
            glow
            actions={
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <Chip tone={overTop ? "bad" : spills ? "warn" : "ok"}>
                  {overTop ? "Vượt đỉnh đập" : spills ? "Có tràn xả" : "Không tràn"}
                </Chip>
                <Chip tone={twoStage ? "warn" : "neutral"}>
                  {twoStage ? "Hai ngưỡng tràn" : "Một ngưỡng tràn"}
                </Chip>
                <Chip tone="neutral">{active.hyd ? "Bước 60 s" : "Bước 600 s"}</Chip>
              </div>
            }
          >
            {cfg.src === "fc" && forecastState === "loading" && (
              <p className="tiny muted">Đang lấy dự báo…</p>
            )}
            {cfg.src === "fc" && forecastState === "error" && (
              <Note tone="warn" label="Không có dự báo">
                Không kết nối được Open-Meteo. Biểu đồ hiển thị mực nước không đổi vì không có
                mưa đầu vào — đây là trạng thái trung thực, không phải kết quả mô hình.
              </Note>
            )}

            <LineChart
              x={active.result.t}
              series={hydroSeries}
              thresholds={buildThresholds(levels)}
              height={316}
              leftUnit="m"
              rightUnit="m³/s"
              xLabel="giờ"
              xTickFormat={(v) => fmt(v, 0)}
              xTooltipFormat={(v) => `t = ${fmt(v, 1)} giờ`}
              maxPoints={1200}
            />

            <div
              style={{
                display: "flex",
                gap: 14,
                flexWrap: "wrap",
                marginTop: 6,
                fontSize: 11,
                color: "var(--muted)",
                alignItems: "center",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <i
                  aria-hidden
                  style={{
                    display: "inline-block",
                    width: 14,
                    height: 3,
                    borderRadius: 2,
                    background: "var(--hydro)",
                    boxShadow: "0 0 10px var(--accent-glow)",
                  }}
                />
                Mực nước
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <i
                  aria-hidden
                  style={{ display: "inline-block", width: 14, height: 2, background: "var(--accent)", borderRadius: 2 }}
                />
                Xả tràn
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <i
                  aria-hidden
                  style={{ display: "inline-block", width: 14, height: 2, background: "var(--muted)", borderRadius: 2 }}
                />
                Đến
              </span>
              <span style={{ flex: 1 }} />
              <span className="num tiny faint">
                Đỉnh {fmtSigned(active.result.Zmax)} m lúc {fmt(active.result.tmax, 1)} h
              </span>
            </div>

            {/* Phân bố xả tràn tại cao trình đỉnh */}
            <div
              style={{
                marginTop: 12,
                paddingTop: 10,
                borderTop: "1px solid var(--line)",
                display: "grid",
                gap: 7,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <span className="mono-label" style={{ fontSize: 9.5 }}>
                  Xả tràn tại cao trình đỉnh {fmtSigned(active.result.Zmax)} m
                </span>
                {twoStage ? (
                  twoGain > 0.001 ? (
                    <Chip tone="ok">Giảm {fmt(twoGain, 2)} m so với tràn đơn</Chip>
                  ) : (
                    <Chip tone="neutral">Chưa chạm ngưỡng tràn sự cố</Chip>
                  )
                ) : (
                  <Chip tone="neutral">Tổng {fmtInt(active.result.Qtmax)} m³/s</Chip>
                )}
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {stageBreakdown.map((s) => (
                  <div
                    key={s.label}
                    style={{ display: "grid", gridTemplateColumns: "110px minmax(0,1fr) 92px", gap: 8, alignItems: "center" }}
                  >
                    <span className="tiny" style={{ color: s.active ? "var(--ink)" : "var(--faint)" }}>
                      {s.label}{" "}
                      <span className="num faint" style={{ fontSize: 10 }}>
                        @{fmt(s.sill, 2)}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      style={{
                        height: 6,
                        borderRadius: 999,
                        background: "color-mix(in srgb, var(--ink) 8%, transparent)",
                        overflow: "hidden",
                      }}
                    >
                      <span
                        style={{
                          display: "block",
                          height: "100%",
                          width: `${Math.max(0, Math.min(100, (s.q / stageMax) * 100))}%`,
                          background: s.active
                            ? "linear-gradient(90deg, var(--accent), var(--accent-2))"
                            : "var(--line-strong)",
                          transition: "width 260ms var(--ease)",
                        }}
                      />
                    </span>
                    <b className="num tiny" style={{ textAlign: "right", color: s.active ? "var(--accent-2)" : "var(--faint)" }}>
                      {fmtInt(s.q)} m³/s
                    </b>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* Ghi chú khoa học về công tắc tràn hai bậc (MT-08) */}
        <div style={{ marginTop: 12 }}>
          <Note
            tone={twoStage ? "warn" : "info"}
            label={
              twoStage
                ? "Đang bật tràn 2 bậc — ngoài phạm vi động cơ gốc (MT-08)"
                : "Công tắc Tràn đơn / Tràn 2 bậc (MT-08)"
            }
          >
            <b>Tràn đơn</b> giữ động cơ gốc <span className="num">1:1</span> với một ngưỡng tràn{" "}
            <span className="num">B = 40 m @ +41,10 m</span> — đây là cấu hình dùng để đối chiếu.{" "}
            <b>Tràn 2 bậc</b> bổ sung tràn sự cố <span className="num">B = 47 m @ +42,50 m</span> theo
            BCATD §3.4; đây là module mở rộng nằm <b>NGOÀI</b> phạm vi đối chiếu 1:1. Lý do: mô hình
            một tràn cho PMF <span className="num">+45,16 m</span> (vượt đỉnh đập), hai tràn cho{" "}
            <span className="num">+44,72 m</span>, sát MNPMF công bố <span className="num">+44,70 m</span>.
            Khi bật chế độ hai bậc, kết quả KHÔNG dùng để đối chiếu với bản gốc.
          </Note>
        </div>
      </Section>

      {/* ------------------------------ Ma trận vận hành ------------------------------ */}
      <Section
        id="matrix"
        eyebrow="Ma trận vận hành"
        title="Mực nước đỉnh theo tổ hợp điều kiện"
        lead="Bấm một ô để nạp tổ hợp đó vào biểu đồ phía trên. Màu theo mức an toàn so với MNDBT và đỉnh đập; ô viền sáng là tổ hợp đang chạy."
        actions={
          <Chip tone="neutral">
            {matrix.rows.length} × {matrix.cols.length} tổ hợp
          </Chip>
        }
      >
        <Card
          title="Heatmap mực nước đỉnh"
          subtitle={`Hàng: hệ số thu phóng · Cột: cao trình đầu kỳ × trạng thái cống · ${twoStage ? "tràn hai bậc" : "tràn đơn 1:1"}`}
          actions={
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
              {[
                { label: "An toàn", color: "var(--ok)" },
                { label: "Cảnh báo", color: "var(--warn)" },
                { label: "Nguy hiểm", color: "var(--bad)" },
              ].map((l) => (
                <span
                  key={l.label}
                  className="tiny"
                  style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--muted)" }}
                >
                  <i
                    aria-hidden
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      background: l.color,
                      boxShadow: `0 0 8px ${l.color}`,
                      display: "inline-block",
                    }}
                  />
                  {l.label}
                </span>
              ))}
            </div>
          }
        >
          <Heatmap
            rows={matrix.rows}
            cols={matrix.cols}
            cells={matrix.cells}
            onPick={pickCell}
            okMax={levels.MNDBT}
            warnMax={levels.dinh}
            unit="m"
          />
          <div
            style={{
              marginTop: 10,
              paddingTop: 9,
              borderTop: "1px solid var(--line)",
              display: "flex",
              gap: 8,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <Layers size={12} strokeWidth={1.8} color="var(--accent-2)" />
            <span className="tiny muted">
              Đang chạy: hệ số <b className="num">×{fmt(cfg.kq, 1)}</b> · Z₀{" "}
              <b className="num">{fmtSigned(cfg.Zi)} m</b> · cống{" "}
              <b>{cfg.cong ? "mở" : "đóng"}</b> · ngưỡng tràn{" "}
              <b>{twoStage ? "hai bậc" : "đơn"}</b>
            </span>
          </div>
        </Card>
      </Section>

      {/* ------------------------- Dòng thời gian & dữ liệu nền ------------------------- */}
      <Section
        eyebrow="Dữ liệu nền"
        title="Dòng thời gian thủy văn 36 năm và mưa tái phân tích"
        lead={`${fmtInt(monitoringMeta.points)} ngày mực nước liên tục (${fmtDateISO(monitoringMeta.first)} → ${fmtDateISO(monitoringMeta.last)}, 0 ngày thiếu) và ${era.stats.years} năm mưa ERA5. Đỉnh lũ và hạn lịch sử được đánh dấu trên dải tổng quan.`}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: 12,
            alignItems: "start",
          }}
        >
          <MonitoringChart
            series={series}
            levels={levels}
            years={years}
            yearly={yearly}
            latest={latest}
          />
          <RainfallChart era={era} />
        </div>
      </Section>

      {/* ---------------------------- Quyết định & cân bằng ---------------------------- */}
      <Section
        eyebrow="Hỗ trợ ra quyết định"
        title="Câu hỏi quyết định, nhật ký vận hành và cân bằng nước"
        lead="Nhật ký được lưu thật xuống đĩa qua API; cân bằng nước dùng mô hình tháng P=85% của động cơ gốc. Con người xác nhận, hệ thống không tự ra lệnh."
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
            gap: 12,
            alignItems: "start",
          }}
        >
          <DecisionPanel
            initial={initialDecisionLog}
            questions={questions}
            current={{ scenario: active.label, zmax: active.result.Zmax, level: cfg.Zi }}
            onLogged={onLogged}
          />
          <WaterBalancePanel wb={wb} levels={levels} startLevel={cfg.Zi} />
        </div>
      </Section>

      {/* --------------------------------- Bản tin CAP --------------------------------- */}
      <Section
        eyebrow="Cảnh báo hạ du"
        title="Bản tin CAP 1.2 (diễn tập)"
        lead="Sinh từ kết quả mô hình đang chọn. Xem song song giao diện điện thoại của người dân và mã XML chuẩn OASIS; tải thẳng tệp .xml để kiểm thử."
        actions={
          <div style={{ display: "flex", gap: 5 }}>
            <Chip tone="warn">status = Exercise</Chip>
            <Chip tone="neutral">severity = Unknown</Chip>
          </div>
        }
      >
        <CapBulletin
          zmax={active.result.Zmax}
          qtmax={active.result.Qtmax}
          mndbt={levels.MNDBT}
          scenarioLabel={active.label}
        />
      </Section>

      {/* ----------------------------- Lối sang so sánh A/B ----------------------------- */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.45, ease: EASE }}
        style={{ marginTop: 18 }}
      >
        <Card hud glow padding="14px 16px">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              flexWrap: "wrap",
              justifyContent: "space-between",
            }}
          >
            <div style={{ display: "flex", gap: 11, alignItems: "center", minWidth: 0 }}>
              <span
                aria-hidden
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  border: "1px solid var(--line-strong)",
                  background: "color-mix(in srgb, var(--accent) 14%, transparent)",
                  color: "var(--accent-2)",
                  flex: "0 0 auto",
                }}
              >
                <ArrowLeftRight size={16} strokeWidth={1.8} />
              </span>
              <div style={{ minWidth: 0 }}>
                <b style={{ fontSize: 13 }}>So sánh hai kịch bản trên cùng một trục thời gian</b>
                <p className="tiny faint" style={{ margin: "2px 0 0", lineHeight: 1.5 }}>
                  Chồng lớp Z và Q của hai cấu hình, kèm chênh lệch ΔZ, ΔQ và giờ đỉnh — cùng động cơ
                  nên so sánh là công bằng.
                </p>
              </div>
            </div>
            <Link href="/so-sanh" className="btn btn-primary btn-sm">
              Mở So sánh A/B
              <ArrowUpRight size={13} strokeWidth={2.2} />
            </Link>
          </div>
        </Card>
      </motion.div>

      <p className="tiny faint" style={{ marginTop: 16, lineHeight: 1.6 }}>
        <ShieldAlert size={11} strokeWidth={1.8} style={{ verticalAlign: "-1px", marginRight: 4 }} />
        Mọi kết quả đều là mô phỏng nghiên cứu từ động cơ đã đối chiếu 1:1 với bản gốc (sai lệch 0).
        Nguồn dữ liệu: BCATD 2014, BCCT, BCTNN, BLHC và sheet “Đồ thị” 1990–2026.{" "}
        <FlaskConical size={11} strokeWidth={1.8} style={{ verticalAlign: "-1px", margin: "0 4px 0 2px" }} />
        Module tràn hai bậc chỉ dùng để kiểm chứng, không thuộc phạm vi đối chiếu.
        <Waves size={11} strokeWidth={1.8} style={{ verticalAlign: "-1px", margin: "0 4px 0 2px" }} />
        Đo gần nhất:{" "}
        {latest ? (
          <b className="num">{fmtSigned(latest.mn)} m</b>
        ) : (
          "—"
        )}
        {" · "}Đỉnh chuỗi <b className="num">{fmtSigned(monitoringMeta.max)} m</b>, đáy{" "}
        <b className="num">{fmtSigned(monitoringMeta.min)} m</b> trong{" "}
        {fmtInt(monitoringMeta.points)} ngày.
      </p>
    </>
  );
}
