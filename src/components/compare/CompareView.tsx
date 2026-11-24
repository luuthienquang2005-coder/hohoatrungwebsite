"use client";

/**
 * So sánh Kịch bản A/B — "Spatial Hydro-Command Twin".
 *
 * Hai cấu hình độc lập cùng chạy trên MỘT động cơ đã đối chiếu 1:1 với bản gốc,
 * nên chênh lệch là công bằng về mặt mô hình. Kết quả được:
 *   · chồng lớp trên một biểu đồ HiDPI (mực nước trục trái, lưu lượng trục phải)
 *   · tóm tắt bằng 3 thẻ chênh lệch ΔZmax / ΔQmax / Δt_đỉnh
 *   · đối chiếu chi tiết trong bảng tổng hợp B − A
 */

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeftRight,
  CloudRain,
  Droplets,
  Gauge,
  Timer,
  Waves,
} from "lucide-react";
import { useAppStatic } from "@/components/layout/AppProviders";
import { LineChart } from "@/components/charts/LineChart";
import { Card, Chip, KpiTile, Note, Section } from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { fmt, fmtDelta, fmtSigned } from "@/lib/format";
import {
  MARKS,
  SOURCE_LABELS,
  simulate,
  type SimConfig,
  type SimOutcome,
  type SourceKey,
} from "@/lib/simulation";
import type { Era5Data } from "@/components/operations/RainfallChart";

const COLOR_A = "var(--accent)";
const COLOR_B = "var(--warn)";

const SRC_OPTIONS: SourceKey[] = ["P10", "P1", "P02", "PMF", "design", "era"];

/** Nhãn ngắn cho từng nguồn, dùng trong bảng tổng hợp. */
const SRC_SHORT: Record<SourceKey, string> = {
  P10: "Lũ P=10%",
  P1: "Lũ P=1%",
  P02: "Lũ P=0,2%",
  PMF: "Lũ cực hạn PMF",
  design: "Mưa thiết kế 72h",
  era: "Mưa ERA5 3 ngày",
  fc: "Mưa dự báo",
};

function defaults(zi: number, over: Partial<SimConfig>): SimConfig {
  return { src: "P1", kq: 1, P: 300, Zi: zi, cong: false, ...over };
}

/** Nội suy tuyến tính chuỗi B lên lưới thời gian chung để vẽ chung trục. */
function resample(tSrc: number[], values: number[], tDst: number[]): number[] {
  const out: number[] = [];
  let j = 0;
  for (const t of tDst) {
    while (j < tSrc.length - 2 && tSrc[j + 1] < t) j++;
    const t0 = tSrc[j] ?? 0;
    const t1 = tSrc[j + 1] ?? t0;
    const v0 = values[j] ?? 0;
    const v1 = values[j + 1] ?? v0;
    const r = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
    out.push(v0 + (v1 - v0) * Math.max(0, Math.min(1, r)));
  }
  return out;
}

function TagBadge({ tag, color }: { tag: "A" | "B"; color: string }) {
  return (
    <span
      className="num"
      aria-hidden
      style={{
        width: 20,
        height: 20,
        borderRadius: 5,
        background: `color-mix(in srgb, ${color} 18%, transparent)`,
        border: `1px solid color-mix(in srgb, ${color} 52%, transparent)`,
        color,
        display: "inline-grid",
        placeItems: "center",
        fontSize: 11,
        fontWeight: 750,
        flexShrink: 0,
      }}
    >
      {tag}
    </span>
  );
}

function ConfigBlock({
  tag,
  color,
  cfg,
  setCfg,
  outcome,
  levels,
}: {
  tag: "A" | "B";
  color: string;
  cfg: SimConfig;
  setCfg: (c: SimConfig) => void;
  outcome: SimOutcome;
  levels: { MNC: number; MNDBT: number; MNLTK: number; tcs: number };
}) {
  const set = (p: Partial<SimConfig>) => setCfg({ ...cfg, ...p });
  const isRain = cfg.src === "design" || cfg.src === "era" || cfg.src === "fc";
  const overTop = outcome.result.Zmax > MARKS.dinh;
  const spills = outcome.result.Zmax > MARKS.MNDBT;

  return (
    <Card
      glow
      title={
        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
          <TagBadge tag={tag} color={color} />
          Kịch bản {tag}
        </span>
      }
      subtitle={SOURCE_LABELS[cfg.src]}
      actions={
        <Chip tone={overTop ? "bad" : spills ? "warn" : "ok"}>
          {overTop ? "Vượt đỉnh" : spills ? "Có tràn" : "An toàn"}
        </Chip>
      }
    >
      <div style={{ display: "grid", gap: 10 }}>
        <label className="field">
          <span>Nguồn nước đến</span>
          <select
            className="select"
            value={cfg.src}
            onChange={(e) => set({ src: e.target.value as SourceKey })}
            aria-label={`Nguồn nước đến kịch bản ${tag}`}
          >
            {SRC_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {SOURCE_LABELS[k]}
              </option>
            ))}
          </select>
        </label>

        <div>
          <div
            className="field"
            style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}
          >
            <span>{isRain ? "Hệ số nhân mưa" : "Hệ số thu phóng lưu lượng"}</span>
            <b className="num" style={{ color: "var(--ink)" }}>
              × {fmt(cfg.kq, 1)}
            </b>
          </div>
          <input
            type="range"
            min={0.4}
            max={2}
            step={0.1}
            value={cfg.kq}
            onChange={(e) => set({ kq: Number(e.target.value) })}
            aria-label={`Hệ số thu phóng kịch bản ${tag}`}
          />
        </div>

        {cfg.src === "design" && (
          <div>
            <div
              className="field"
              style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}
            >
              <span>Tổng mưa thiết kế 72 giờ</span>
              <b className="num" style={{ color: "var(--ink)" }}>
                {fmt(cfg.P, 0)} mm
              </b>
            </div>
            <input
              type="range"
              min={50}
              max={600}
              step={10}
              value={cfg.P}
              onChange={(e) => set({ P: Number(e.target.value) })}
              aria-label={`Tổng mưa thiết kế kịch bản ${tag}`}
            />
          </div>
        )}

        <div>
          <div
            className="field"
            style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}
          >
            <span>Cao trình khởi đầu Z₀</span>
            <b className="num" style={{ color: "var(--ink)" }}>
              {fmtSigned(cfg.Zi)} m
            </b>
          </div>
          <input
            type="range"
            min={levels.MNC}
            max={levels.tcs}
            step={0.05}
            value={cfg.Zi}
            onChange={(e) => set({ Zi: Number(e.target.value) })}
            aria-label={`Cao trình khởi đầu kịch bản ${tag}`}
          />
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
            <span className="tiny faint">MNC +{fmt(levels.MNC, 2)}</span>
            <span className="tiny faint">MNDBT +{fmt(levels.MNDBT, 2)}</span>
            <span className="tiny faint">Tường sóng +{fmt(levels.tcs, 2)}</span>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={cfg.cong}
          onClick={() => set({ cong: !cfg.cong })}
          className="btn btn-sm"
          style={{
            justifyContent: "space-between",
            background: cfg.cong
              ? "color-mix(in srgb, var(--accent) 14%, transparent)"
              : undefined,
            borderColor: cfg.cong ? "color-mix(in srgb, var(--accent) 46%, transparent)" : undefined,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Droplets size={12} strokeWidth={1.9} color={cfg.cong ? "var(--accent-2)" : "var(--muted)"} />
            Cống lấy nước
          </span>
          <span
            aria-hidden
            style={{
              width: 28,
              height: 15,
              borderRadius: 999,
              padding: 2,
              background: cfg.cong ? "var(--accent)" : "color-mix(in srgb, var(--ink) 16%, transparent)",
              display: "inline-flex",
              justifyContent: cfg.cong ? "flex-end" : "flex-start",
              transition: "background 160ms var(--ease)",
            }}
          >
            <span
              style={{
                width: 11,
                height: 11,
                borderRadius: "50%",
                background: cfg.cong ? "var(--on-accent)" : "var(--muted)",
                display: "block",
              }}
            />
          </span>
        </button>

        {/* Kết quả tức thời của kịch bản */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0,1fr))",
            gap: 6,
            borderTop: "1px solid var(--line)",
            paddingTop: 9,
          }}
        >
          <div>
            <div className="mono-label" style={{ fontSize: 8.5 }}>Zmax</div>
            <b className="num" style={{ fontSize: 13, color }}>
              {fmt(outcome.result.Zmax, 3)}
            </b>
          </div>
          <div>
            <div className="mono-label" style={{ fontSize: 8.5 }}>Qmax</div>
            <b className="num" style={{ fontSize: 13 }}>
              {fmt(outcome.result.Qtmax, 0)}
            </b>
          </div>
          <div>
            <div className="mono-label" style={{ fontSize: 8.5 }}>Đỉnh tại</div>
            <b className="num" style={{ fontSize: 13 }}>
              {fmt(outcome.result.tmax, 1)} h
            </b>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function CompareView({ era }: { era: Era5Data }) {
  const { levels } = useAppStatic();
  const [a, setA] = useState<SimConfig>(defaults(MARKS.MNDBT, { src: "P1", kq: 1 }));
  const [b, setB] = useState<SimConfig>(
    defaults(MARKS.MNDBT, { src: "PMF", kq: 1, cong: true }),
  );

  const env = useMemo(() => ({ eraRows: era.rows }), [era.rows]);
  const ra = useMemo(() => simulate(a, env), [a, env]);
  const rb = useMemo(() => simulate(b, env), [b, env]);

  /** Trục thời gian chung: lấy lưới dài hơn. */
  const tA = ra.result.t;
  const tB = rb.result.t;
  const tCommon = tA.length >= tB.length ? tA : tB;

  const zA = resample(tA, ra.result.Z, tCommon);
  const zB = resample(tB, rb.result.Z, tCommon);
  const qA = resample(tA, ra.result.Qt, tCommon);
  const qB = resample(tB, rb.result.Qt, tCommon);

  const dz = rb.result.Zmax - ra.result.Zmax;
  const dq = rb.result.Qtmax - ra.result.Qtmax;
  const dtPeak = rb.result.tmax - ra.result.tmax;

  const freeA = MARKS.dinh - ra.result.Zmax;
  const freeB = MARKS.dinh - rb.result.Zmax;

  const hydMix = ra.hyd !== rb.hyd;
  const safer = dz < 0 ? "B" : dz > 0 ? "A" : null;

  return (
    <>
      <Section
        eyebrow="Kịch bản A/B"
        title="Hai kịch bản chạy song song trên cùng một động cơ"
        lead="Mỗi bên tự chọn nguồn nước đến, hệ số thu phóng, cao trình khởi đầu và trạng thái cống. Chênh lệch được tính B − A."
        actions={
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              const tmp = a;
              setA(b);
              setB(tmp);
            }}
            aria-label="Đổi hai kịch bản A và B cho nhau"
          >
            <ArrowLeftRight size={12} strokeWidth={1.9} />
            Đổi A ↔ B
          </button>
        }
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 12,
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <ConfigBlock tag="A" color={COLOR_A} cfg={a} setCfg={setA} outcome={ra} levels={levels} />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.07, ease: [0.22, 1, 0.36, 1] }}
          >
            <ConfigBlock tag="B" color={COLOR_B} cfg={b} setCfg={setB} outcome={rb} levels={levels} />
          </motion.div>
        </div>
      </Section>

      {/* ------------------------- Ba thẻ chênh lệch ------------------------- */}
      <Section
        eyebrow="Chênh lệch B − A"
        title="Ba đại lượng quyết định"
        lead="Giá trị dương nghĩa là kịch bản B lớn hơn A. Thẻ đổi màu theo mức rủi ro của B so với A."
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 11,
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          >
            <KpiTile
              label="ΔZmax · mực nước đỉnh"
              value={<AnimatedNumber value={dz} format={(v) => fmtDelta(v, 3)} />}
              unit="m"
              tone={dz > 0 ? "bad" : dz < 0 ? "ok" : "neutral"}
              icon={<Waves size={13} strokeWidth={1.8} />}
              note={
                <>
                  A <span className="num">{fmt(ra.result.Zmax, 3)}</span> · B{" "}
                  <span className="num">{fmt(rb.result.Zmax, 3)}</span> m
                </>
              }
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.4, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            <KpiTile
              label="ΔQmax · lưu lượng xả lớn nhất"
              value={<AnimatedNumber value={dq} format={(v) => fmtDelta(v, 1)} />}
              unit="m³/s"
              tone={dq > 0 ? "bad" : dq < 0 ? "ok" : "neutral"}
              icon={<Gauge size={13} strokeWidth={1.8} />}
              note={
                <>
                  A <span className="num">{fmt(ra.result.Qtmax, 0)}</span> · B{" "}
                  <span className="num">{fmt(rb.result.Qtmax, 0)}</span> m³/s
                </>
              }
            />
          </motion.div>
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.4, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <KpiTile
              label="Δt · giờ đỉnh"
              value={<AnimatedNumber value={dtPeak} format={(v) => fmtDelta(v, 1)} />}
              unit="giờ"
              tone="bim"
              icon={<Timer size={13} strokeWidth={1.8} />}
              note={
                <>
                  A <span className="num">{fmt(ra.result.tmax, 1)}</span> · B{" "}
                  <span className="num">{fmt(rb.result.tmax, 1)}</span> giờ
                </>
              }
            />
          </motion.div>
        </div>

        <div
          style={{
            marginTop: 11,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 11,
          }}
        >
          <Note
            tone={safer ? "ok" : "info"}
            label={safer ? `Kịch bản ${safer} an toàn hơn` : "Hai kịch bản cho đỉnh bằng nhau"}
          >
            {safer
              ? `Kịch bản ${safer === "A" ? "B" : "A"} cho mực nước đỉnh thấp hơn ${fmt(
                  Math.abs(dz),
                  3,
                )} m, dư cao tới đỉnh đập ${fmt(
                  safer === "A" ? freeA : freeB,
                  2,
                )} m so với ${fmt(safer === "A" ? freeB : freeA, 2)} m.`
              : "Chênh lệch mực nước đỉnh bằng 0 trong dung sai số thực — hai cấu hình cho cùng một đỉnh lũ."}
          </Note>
          {hydMix ? (
            <Note tone="warn" label="So sánh khác loại nguồn">
              A và B đang dùng hai loại nguồn khác nhau (một bên là đường quá trình lũ thiết kế, một
              bên là mưa – dòng chảy). Chênh lệch vẫn tính đúng số học, nhưng cần đọc kèm bản chất
              mô hình của từng nguồn.
            </Note>
          ) : (
            <Note tone="info" label="Cùng loại nguồn">
              Hai kịch bản dùng cùng loại nguồn nước đến nên chênh lệch phản ánh trực tiếp tác động
              của hệ số thu phóng, cao trình khởi đầu và trạng thái cống.
            </Note>
          )}
        </div>
      </Section>

      {/* ---------------------------- Chồng lớp ----------------------------- */}
      <Section
        eyebrow="Chồng lớp"
        title="Mực nước và lưu lượng xả tràn trên một biểu đồ"
        lead="Trục trái: mực nước hồ (m). Trục phải: lưu lượng xả tràn (m³/s). Nét liền là A, nét đứt là B."
        actions={
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            <Chip tone="info">A · {SRC_SHORT[a.src]}</Chip>
            <Chip tone="warn">B · {SRC_SHORT[b.src]}</Chip>
          </div>
        }
      >
        <Card
          title="Diễn biến Z(t) và Q(t)"
          subtitle={`A: ${ra.label} · B: ${rb.label}`}
        >
          <LineChart
            x={tCommon}
            series={[
              {
                key: "za",
                label: "A · mực nước",
                color: COLOR_A,
                axis: "left",
                points: zA,
                width: 2,
                glow: true,
              },
              {
                key: "zb",
                label: "B · mực nước",
                color: COLOR_B,
                axis: "left",
                points: zB,
                width: 2,
                dash: "6 4",
                glow: true,
              },
              {
                key: "qa",
                label: "A · xả tràn",
                color: COLOR_A,
                axis: "right",
                points: qA,
                width: 1.3,
                dash: "2 3",
              },
              {
                key: "qb",
                label: "B · xả tràn",
                color: COLOR_B,
                axis: "right",
                points: qB,
                width: 1.3,
                dash: "2 3",
              },
            ]}
            thresholds={[
              { value: MARKS.MNDBT, label: `MNDBT +${fmt(MARKS.MNDBT, 2)}`, tone: "ok" },
              { value: MARKS.MNLTK, label: `MNLTK +${fmt(MARKS.MNLTK, 2)}`, tone: "mute" },
              { value: MARKS.dinh, label: `Đỉnh đập +${fmt(MARKS.dinh, 2)}`, tone: "bad" },
            ]}
            height={320}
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
              gap: 16,
              flexWrap: "wrap",
              marginTop: 8,
              fontSize: 11,
              color: "var(--muted)",
            }}
          >
            <Legend color={COLOR_A} label="A · mực nước" />
            <Legend color={COLOR_B} label="B · mực nước" dashed />
            <Legend color={COLOR_A} label="A · xả tràn" thin />
            <Legend color={COLOR_B} label="B · xả tràn" thin dashed />
          </div>
          <p className="tiny faint" style={{ margin: "6px 0 0", lineHeight: 1.55 }}>
            Vạch ngưỡng: MNDBT +{fmt(MARKS.MNDBT, 2)} m · MNLTK/MNDGC +{fmt(MARKS.MNLTK, 2)} m ·
            MNLKT +{fmt(MARKS.MNLKT, 2)} m · MNPMF +{fmt(MARKS.MNPMF, 2)} m · đỉnh đập +
            {fmt(MARKS.dinh, 2)} m. Các mốc sát nhau được ghi đầy đủ tại đây để nhãn trên biểu đồ
            không chồng lên nhau.
          </p>
        </Card>
      </Section>

      {/* -------------------------- Bảng tổng hợp --------------------------- */}
      <Section
        eyebrow="Tổng hợp"
        title="Bảng so sánh chi tiết"
        lead="Mọi giá trị đọc từ cùng một lần chạy động cơ. Cột B − A dùng đúng định dạng chênh lệch kỹ thuật."
      >
        <Card>
          <div className="scroll">
            <div className="tbl-wrap"><table className="tbl">
              <thead>
                <tr>
                  <th>Chỉ tiêu</th>
                  <th style={{ textAlign: "right" }}>A</th>
                  <th style={{ textAlign: "right" }}>B</th>
                  <th style={{ textAlign: "right" }}>B − A</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Nguồn nước đến</td>
                  <td style={{ textAlign: "right" }}>{SRC_SHORT[a.src]}</td>
                  <td style={{ textAlign: "right" }}>{SRC_SHORT[b.src]}</td>
                  <td className="num faint" style={{ textAlign: "right" }}>—</td>
                </tr>
                <tr>
                  <td>Hệ số thu phóng</td>
                  <td className="num">× {fmt(a.kq, 1)}</td>
                  <td className="num">× {fmt(b.kq, 1)}</td>
                  <td className="num">{fmtDelta(b.kq - a.kq, 1)}</td>
                </tr>
                <tr>
                  <td>Cao trình khởi đầu Z₀</td>
                  <td className="num">{fmtSigned(a.Zi)} m</td>
                  <td className="num">{fmtSigned(b.Zi)} m</td>
                  <td className="num">{fmtDelta(b.Zi - a.Zi, 2, "m")}</td>
                </tr>
                <tr>
                  <td>Trạng thái cống</td>
                  <td>{a.cong ? "Mở" : "Đóng"}</td>
                  <td>{b.cong ? "Mở" : "Đóng"}</td>
                  <td className="num faint">—</td>
                </tr>
                <tr>
                  <td>
                    <b>Mực nước đỉnh Zmax</b>
                  </td>
                  <td className="num">{fmt(ra.result.Zmax, 3)} m</td>
                  <td className="num">{fmt(rb.result.Zmax, 3)} m</td>
                  <td className="num">
                    <b style={{ color: dz > 0 ? "var(--bad)" : dz < 0 ? "var(--ok)" : "var(--muted)" }}>
                      {fmtDelta(dz, 3, "m")}
                    </b>
                  </td>
                </tr>
                <tr>
                  <td>
                    <b>Lưu lượng xả lớn nhất Qmax</b>
                  </td>
                  <td className="num">{fmt(ra.result.Qtmax, 1)} m³/s</td>
                  <td className="num">{fmt(rb.result.Qtmax, 1)} m³/s</td>
                  <td className="num">
                    <b style={{ color: dq > 0 ? "var(--bad)" : dq < 0 ? "var(--ok)" : "var(--muted)" }}>
                      {fmtDelta(dq, 1, "m³/s")}
                    </b>
                  </td>
                </tr>
                <tr>
                  <td>Thời điểm đỉnh</td>
                  <td className="num">{fmt(ra.result.tmax, 1)} h</td>
                  <td className="num">{fmt(rb.result.tmax, 1)} h</td>
                  <td className="num">{fmtDelta(dtPeak, 1, "h")}</td>
                </tr>
                <tr>
                  <td>Dư cao tới đỉnh đập (tại Zmax)</td>
                  <td className="num">{fmt(freeA, 3)} m</td>
                  <td className="num">{fmt(freeB, 3)} m</td>
                  <td className="num">
                    <b style={{ color: freeB < freeA ? "var(--warn)" : "var(--ok)" }}>
                      {fmtDelta(freeB - freeA, 3, "m")}
                    </b>
                  </td>
                </tr>
                <tr>
                  <td>Tổng lượng xả</td>
                  <td className="num">{fmt(ra.result.Vout / 1e6, 3)} tr.m³</td>
                  <td className="num">{fmt(rb.result.Vout / 1e6, 3)} tr.m³</td>
                  <td className="num">
                    {fmtDelta((rb.result.Vout - ra.result.Vout) / 1e6, 3, "tr.m³")}
                  </td>
                </tr>
              </tbody>
            </table></div>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
            <Chip tone="neutral">
              <CloudRain size={11} strokeWidth={2} />
              {ra.hyd ? "Đường quá trình lũ" : "Mưa – dòng chảy"}
            </Chip>
            <Chip tone={overAny(ra, rb) ? "bad" : "ok"}>
              {overAny(ra, rb)
                ? "Có kịch bản vượt đỉnh đập"
                : "Cả hai dưới đỉnh đập"}
            </Chip>
            <Chip tone="info">Động cơ đối chiếu 1:1 bản gốc</Chip>
            <Chip tone="bim">Bước thời gian {ra.hyd ? "60 s" : "600 s"}</Chip>
          </div>
        </Card>
      </Section>
    </>
  );
}

function overAny(a: SimOutcome, b: SimOutcome): boolean {
  return a.result.Zmax > MARKS.dinh || b.result.Zmax > MARKS.dinh;
}

function Legend({
  color,
  label,
  dashed,
  thin,
}: {
  color: string;
  label: string;
  dashed?: boolean;
  thin?: boolean;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
      <span
        aria-hidden
        style={{
          display: "inline-block",
          width: 16,
          height: 0,
          borderTop: `${thin ? 1.5 : 2.5}px ${dashed ? "dashed" : "solid"} ${color}`,
          borderRadius: 2,
        }}
      />
      {label}
    </span>
  );
}
