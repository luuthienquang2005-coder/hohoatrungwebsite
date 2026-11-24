"use client";

/**
 * Nguyên thuỷ giao diện dùng chung — "Spatial Hydro-Command Twin".
 *
 * Ngôn ngữ thị giác: panel kính tối (backdrop-blur), viền sáng mảnh, nhãn mono
 * chữ hoa, số liệu tabular, accent Hydro Cyan. Mọi thành phần đều hoạt động ở
 * cả Dark Command (mặc định) và Light Auditorium.
 */

import { useId, type CSSProperties, type ReactNode } from "react";
import { motion } from "framer-motion";

/* ---------------------------------- Chip ---------------------------------- */

export type Tone = "ok" | "warn" | "bad" | "info" | "neutral" | "bim";

const TONE_CLASS: Record<Tone, string> = {
  ok: "chip chip-ok",
  warn: "chip chip-warn",
  bad: "chip chip-bad",
  info: "chip chip-info",
  neutral: "chip chip-neutral",
  bim: "chip chip-bim",
};

export function Chip({
  tone = "neutral",
  children,
  title,
}: {
  tone?: Tone;
  children: ReactNode;
  title?: string;
}) {
  return (
    <span className={TONE_CLASS[tone]} title={title}>
      {children}
    </span>
  );
}

/** Nhãn độ tin cậy dữ liệu: Thật / Một phần / Minh họa / Chưa có. */
export function TrustChip({ value }: { value: string }) {
  const v = (value || "").trim();
  if (/^Thật$/i.test(v)) return <Chip tone="ok">Thật</Chip>;
  if (/một phần/i.test(v)) return <Chip tone="warn">Một phần</Chip>;
  if (/minh họa|mô phỏng/i.test(v)) return <Chip tone="info">Minh họa</Chip>;
  if (/^chưa/i.test(v)) return <Chip tone="neutral">Chưa có</Chip>;
  if (/đã xử lý/i.test(v)) return <Chip tone="ok">Đã xử lý</Chip>;
  if (/^mở$/i.test(v)) return <Chip tone="warn">Mở</Chip>;
  return <Chip tone="neutral">{v || "—"}</Chip>;
}

/* ---------------------------------- Card ---------------------------------- */

export function Card({
  title,
  subtitle,
  actions,
  children,
  className = "",
  style,
  padding,
  glow = false,
  hud = false,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  padding?: string;
  /** Viền phát sáng chuyển sắc — dùng cho khối điểm nhấn. */
  glow?: boolean;
  /** Panel HUD nổi (đậm hơn, blur sâu hơn). */
  hud?: boolean;
}) {
  return (
    <section
      className={`${hud ? "hud" : "card"} ${glow ? "glow-edge" : ""} ${className}`}
      style={{ ...style, padding }}
    >
      {(title || actions) && (
        <div className="card-h">
          <div style={{ minWidth: 0 }}>
            {title && <h2>{title}</h2>}
            {subtitle && <div className="sub">{subtitle}</div>}
          </div>
          {actions && (
            <div
              style={{
                display: "flex",
                gap: 6,
                flexShrink: 1,
                flexWrap: "wrap",
                justifyContent: "flex-end",
                minWidth: 0,
              }}
            >
              {actions}
            </div>
          )}
        </div>
      )}
      {children}
    </section>
  );
}

/* --------------------------------- Metric --------------------------------- */

export function Metric({
  label,
  value,
  unit,
  note,
  tone,
  size = "md",
  icon,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: ReactNode;
  tone?: Tone;
  size?: "sm" | "md" | "lg" | "xl";
  icon?: ReactNode;
}) {
  const fs = size === "xl" ? 34 : size === "lg" ? 26 : size === "sm" ? 16 : 20;
  const color =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "bad"
          ? "var(--bad)"
          : tone === "info"
            ? "var(--hydro)"
            : tone === "bim"
              ? "var(--bim)"
              : "var(--ink)";
  return (
    <div>
      <div className="mono-label" style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}>
        {icon}
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
        <b
          className="num"
          style={{
            fontSize: fs,
            fontWeight: 620,
            color,
            lineHeight: 1.08,
            letterSpacing: "-0.02em",
            textShadow: tone === "info" || tone === "ok" ? "0 0 24px color-mix(in srgb, currentColor 30%, transparent)" : undefined,
          }}
        >
          {value}
        </b>
        {unit && (
          <span className="num" style={{ fontSize: 11.5, color: "var(--muted)" }}>
            {unit}
          </span>
        )}
      </div>
      {note && (
        <div className="tiny faint" style={{ marginTop: 4, lineHeight: 1.45 }}>
          {note}
        </div>
      )}
    </div>
  );
}

/* ------------------------------- KPI Tile --------------------------------- */

export function KpiTile({
  label,
  value,
  unit,
  note,
  tone = "info",
  icon,
  delay = 0,
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  note?: ReactNode;
  tone?: Tone;
  icon?: ReactNode;
  delay?: number;
}) {
  const accent =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "bad"
          ? "var(--bad)"
          : tone === "bim"
            ? "var(--bim)"
            : "var(--accent)";
  return (
    <div
      className="card glow-edge sheen"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--sheen-x", `${((e.clientX - r.left) / r.width) * 100}%`);
        e.currentTarget.style.setProperty("--sheen-y", `${((e.clientY - r.top) / r.height) * 100}%`);
      }}
      style={{
        padding: "14px 15px 13px",
        animationDelay: `${delay}ms`,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <span
        aria-hidden
        style={{
          position: "absolute",
          inset: "0 0 auto 0",
          height: 2,
          background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
          opacity: 0.75,
        }}
      />
      <div
        className="mono-label"
        style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}
      >
        <span style={{ color: accent, display: "inline-flex" }}>{icon}</span>
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "baseline", gap: 5 }}>
        <b
          className="num"
          style={{
            fontSize: 24,
            fontWeight: 650,
            lineHeight: 1.05,
            letterSpacing: "-0.025em",
            color: "var(--ink)",
          }}
        >
          {value}
        </b>
        {unit && (
          <span className="num" style={{ fontSize: 11, color: "var(--muted)" }}>
            {unit}
          </span>
        )}
      </div>
      {note && (
        <div className="tiny faint" style={{ marginTop: 5, lineHeight: 1.4 }}>
          {note}
        </div>
      )}
    </div>
  );
}

/* --------------------------------- Section -------------------------------- */

export function Section({
  id,
  eyebrow,
  title,
  lead,
  children,
  actions,
  style,
}: {
  id?: string;
  eyebrow?: string;
  title: string;
  lead?: ReactNode;
  children: ReactNode;
  actions?: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <section id={id} style={{ marginTop: 32, ...style }}>
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: 16,
          marginBottom: 14,
          flexWrap: "wrap",
        }}
      >
        <div>
          {eyebrow && (
            <div
              className="mono-label"
              style={{
                marginBottom: 5,
                color: "var(--accent-2)",
                display: "flex",
                alignItems: "center",
                gap: 8,
              }}
            >
              <span
                aria-hidden
                style={{ width: 14, height: 1, background: "var(--accent)", display: "inline-block" }}
              />
              {eyebrow}
            </div>
          )}
          <h2 style={{ fontSize: 19, letterSpacing: "-0.028em", margin: 0 }}>{title}</h2>
          {lead && (
            <p className="muted" style={{ margin: "6px 0 0", maxWidth: "74ch", fontSize: 12.5 }}>
              {lead}
            </p>
          )}
        </div>
        {actions && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/* --------------------------------- Note ---------------------------------- */

export function Note({
  tone = "info",
  label,
  children,
}: {
  tone?: "info" | "ok" | "warn" | "bad";
  label?: string;
  children: ReactNode;
}) {
  const bg =
    tone === "ok"
      ? "var(--ok-bg)"
      : tone === "warn"
        ? "var(--warn-bg)"
        : tone === "bad"
          ? "var(--bad-bg)"
          : "var(--hydro-bg)";
  const fg =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "bad"
          ? "var(--bad)"
          : "var(--hydro)";
  return (
    <div
      style={{
        background: bg,
        border: `1px solid color-mix(in srgb, ${fg} 26%, transparent)`,
        borderLeft: `3px solid ${fg}`,
        borderRadius: "0 8px 8px 0",
        padding: "9px 12px",
        fontSize: 12,
        lineHeight: 1.55,
        backdropFilter: "blur(8px)",
      }}
    >
      {label && (
        <b style={{ color: fg, display: "block", marginBottom: 2, fontSize: 11.5 }}>{label}</b>
      )}
      <div style={{ color: "var(--ink)" }}>{children}</div>
    </div>
  );
}

/* ---------------------------------- Tabs --------------------------------- */

export function Tabs({
  value,
  onChange,
  options,
  size = "md",
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string; icon?: ReactNode }>;
  size?: "sm" | "md";
}) {
  const uid = useId();
  return (
    <div
      role="tablist"
      style={{
        display: "inline-flex",
        gap: 2,
        padding: 3,
        background: "color-mix(in srgb, var(--surface-card) 72%, transparent)",
        borderRadius: 10,
        border: "1px solid var(--line)",
        flexWrap: "wrap",
        position: "relative",
      }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={size === "sm" ? "btn btn-sm" : "btn"}
            style={{
              border: "1px solid transparent",
              background: "transparent",
              boxShadow: "none",
              color: active ? "var(--ink)" : "var(--muted)",
              fontWeight: active ? 650 : 500,
              padding: size === "sm" ? "3px 9px" : "5px 12px",
              gap: 5,
              position: "relative",
              zIndex: 1,
            }}
          >
            {active && (
              <motion.span
                layoutId={`ht-tab-${uid}`}
                aria-hidden
                transition={{ type: "spring", stiffness: 420, damping: 34 }}
                style={{
                  position: "absolute",
                  inset: 0,
                  borderRadius: 7,
                  background:
                    "linear-gradient(135deg, color-mix(in srgb, var(--accent) 24%, transparent), color-mix(in srgb, var(--accent-2) 10%, transparent))",
                  boxShadow: "0 0 20px -8px var(--accent-glow)",
                  zIndex: -1,
                }}
              />
            )}
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------- Key/Value -------------------------------- */

export function KV({
  rows,
  dense,
}: {
  rows: Array<{ k: string; v: ReactNode; note?: ReactNode }>;
  dense?: boolean;
}) {
  return (
    <dl style={{ margin: 0, display: "grid", gap: dense ? 6 : 9 }}>
      {rows.map((r) => (
        <div
          key={r.k}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 14,
            alignItems: "baseline",
            borderBottom: "1px solid var(--line-soft)",
            paddingBottom: dense ? 4 : 6,
          }}
        >
          <dt className="muted" style={{ fontSize: 12, minWidth: 0 }}>
            {r.k}
            {r.note && <span className="faint tiny" style={{ display: "block" }}>{r.note}</span>}
          </dt>
          <dd className="num" style={{ margin: 0, fontSize: 12.5, fontWeight: 600, textAlign: "right" }}>
            {r.v}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------- Empty ---------------------------------- */

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        border: "1px dashed var(--line-strong)",
        borderRadius: 9,
        padding: "16px 14px",
        textAlign: "center",
        color: "var(--muted)",
        fontSize: 12,
        background: "color-mix(in srgb, var(--surface-solid) 30%, transparent)",
      }}
    >
      {children}
    </div>
  );
}

/* -------------------------------- HudDock -------------------------------- */

/**
 * Cụm công cụ nổi kiểu HUD cho không gian 3D/GIS.
 * Mỗi cụm thu/mở độc lập, không xếp thành một cột thẻ dài.
 */
export function HudDock({
  title,
  icon,
  children,
  defaultOpen = true,
  width = 280,
  storageKey,
}: {
  title: string;
  icon?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  width?: number;
  storageKey?: string;
}) {
  return (
    <details
      open={defaultOpen}
      data-hud={storageKey}
      className="hud no-print"
      style={{
        width,
        maxWidth: "calc(100vw - 32px)",
        overflow: "hidden",
        maxHeight: "calc(100vh - 120px)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <summary
        style={{
          listStyle: "none",
          cursor: "pointer",
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "9px 12px",
          borderBottom: "1px solid var(--line)",
          fontSize: 11.5,
          fontWeight: 650,
          letterSpacing: "0.02em",
          color: "var(--ink)",
          userSelect: "none",
        }}
      >
        <span style={{ color: "var(--accent-2)", display: "inline-flex" }}>{icon}</span>
        <span style={{ flex: 1 }}>{title}</span>
        <span className="mono-label" style={{ fontSize: 9 }}>
          ▾
        </span>
      </summary>
      <div className="scroll" style={{ padding: "10px 12px 12px", overflowY: "auto", minHeight: 0 }}>
        {children}
      </div>
    </details>
  );
}

/* ------------------------------ Status Dot ------------------------------- */

export function StatusDot({
  tone = "ok",
  pulse = false,
  size = 7,
}: {
  tone?: "ok" | "warn" | "bad" | "info";
  pulse?: boolean;
  size?: number;
}) {
  const color =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "bad"
          ? "var(--bad)"
          : "var(--accent)";
  return (
    <span
      aria-hidden
      className={pulse ? "pulse-ring" : undefined}
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        boxShadow: `0 0 10px ${color}`,
        display: "inline-block",
        flex: "0 0 auto",
      }}
    />
  );
}
