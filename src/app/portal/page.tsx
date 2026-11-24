import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  Droplets,
  Info,
  Phone,
  ShieldAlert,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { getCms, getLatestReading, getRecovered } from "@/lib/data";
import { fmt, fmtDateISO, fmtSigned } from "@/lib/format";

export const metadata: Metadata = {
  title: "Cổng thông tin Hạ du",
  description: "Thông tin mực nước và vận hành hồ chứa Hòa Trung cho người dân vùng hạ du.",
};

/**
 * Cổng thông tin hạ du — route công khai, tách khỏi AppShell.
 *
 * Ưu tiên đọc trên điện thoại: một cột, chữ lớn, mực nước hiện tại nổi bật,
 * ba số gọi khẩn cấp là vùng chạm cao ≥ 56 px, miễn trừ pháp lý rõ ràng.
 * Toàn bộ bề mặt dùng token của Design System nên hoạt động ở cả hai chế độ.
 */

/** Đọc CMS tại thời điểm request để Admin sửa là hiện ngay. */
export const dynamic = "force-dynamic";

const TONE = {
  ok: { fg: "var(--ok)", bg: "var(--ok-bg)" },
  warn: { fg: "var(--warn)", bg: "var(--warn-bg)" },
  bad: { fg: "var(--bad)", bg: "var(--bad-bg)" },
} as const;

export default function PortalPage() {
  const cms = getCms();
  const latest = getLatestReading();
  const R = getRecovered();
  const L = R.levels.values;
  const portal = cms.portal;

  const status =
    latest == null
      ? null
      : latest.mn >= L.dinh.value
        ? { label: "Mực nước vượt đỉnh đập", tone: "bad" as const }
        : latest.mn >= L.MNLTK.value
          ? { label: "Mực nước cao hơn mực nước lũ thiết kế", tone: "bad" as const }
          : latest.mn >= L.MNDBT.value
            ? { label: "Hồ đang xả tràn", tone: "warn" as const }
            : latest.mn <= L.MNC.value
              ? { label: "Mực nước dưới mực nước chết", tone: "warn" as const }
              : { label: "Hồ tích nước bình thường", tone: "ok" as const };

  const tone = TONE[status?.tone ?? "ok"];

  /* Cao trình hiển thị trên thang sóng: khoảng MNC → tường chắn sóng. */
  const lo = L.MNC.value;
  const hi = L.tcs.value;
  const pct =
    latest == null ? 0 : Math.max(0, Math.min(1, (latest.mn - lo) / Math.max(1e-6, hi - lo)));

  const marks = [
    { label: "Mực nước chết", z: L.MNC.value },
    { label: "MNDBT (ngưỡng tràn)", z: L.MNDBT.value },
    { label: "MNLTK (P=1%)", z: L.MNLTK.value },
    { label: "Đỉnh đập", z: L.dinh.value },
    { label: "Tường chắn sóng", z: L.tcs.value },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--canvas)", color: "var(--ink)" }}>
      {/* -------------------------------- Header -------------------------------- */}
      <header
        className="no-print"
        style={{
          position: "sticky",
          top: 0,
          zIndex: 10,
          background: "color-mix(in srgb, var(--canvas) 82%, transparent)",
          borderBottom: "1px solid var(--line)",
          backdropFilter: "blur(18px) saturate(150%)",
          WebkitBackdropFilter: "blur(18px) saturate(150%)",
        }}
      >
        <div
          style={{
            maxWidth: 760,
            margin: "0 auto",
            padding: "11px 18px",
            display: "flex",
            alignItems: "center",
            gap: 11,
          }}
        >
          <span
            aria-hidden
            style={{
              display: "grid",
              placeItems: "center",
              width: 34,
              height: 34,
              borderRadius: 9,
              flexShrink: 0,
              background: "color-mix(in srgb, var(--accent) 14%, transparent)",
              border: "1px solid color-mix(in srgb, var(--accent) 36%, transparent)",
              color: "var(--accent-2)",
            }}
          >
            <Waves size={17} strokeWidth={1.9} />
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              className="mono-label"
              style={{
                fontSize: 8.5,
                letterSpacing: ".1em",
                color: "var(--accent-2)",
                lineHeight: 1.4,
              }}
            >
              HỒ HÒA TRUNG · ĐÀ NẴNG
            </div>
            <b style={{ fontSize: 14, letterSpacing: "-0.015em", display: "block", lineHeight: 1.3 }}>
              {portal.title}
            </b>
          </div>
          <Link
            href="/"
            className="btn btn-sm"
            style={{ flexShrink: 0, whiteSpace: "nowrap" }}
            aria-label="Mở trang kỹ thuật HT-HydroTwin"
          >
            Kỹ thuật
            <ArrowUpRight size={12} strokeWidth={2} />
          </Link>
        </div>
      </header>

      <main
        id="main"
        style={{ maxWidth: 760, margin: "0 auto", padding: "16px 18px 52px" }}
      >
        {/* --------------------------- Mực nước hiện tại -------------------------- */}
        <section
          className="glow-edge"
          aria-labelledby="wz-title"
          style={{
            position: "relative",
            overflow: "hidden",
            borderRadius: 16,
            border: "1px solid var(--line-strong)",
            background:
              "linear-gradient(165deg, color-mix(in srgb, var(--surface-solid) 88%, transparent), color-mix(in srgb, var(--canvas-2) 92%, transparent))",
            boxShadow: "var(--shadow-lift)",
            padding: "18px 18px 0",
          }}
        >
          {/* Nền lưới + quầng sáng nhẹ */}
          <div
            aria-hidden
            className="contour-bg"
            style={{ position: "absolute", inset: 0, opacity: 0.55, pointerEvents: "none" }}
          />
          <div
            aria-hidden
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              background:
                "radial-gradient(ellipse 70% 80% at 88% -10%, color-mix(in srgb, var(--accent) 20%, transparent), transparent 65%)",
            }}
          />

          <div style={{ position: "relative" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 8 }}>
              <span
                aria-hidden
                className={status && status.tone !== "ok" ? "pulse-ring" : undefined}
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: tone.fg,
                  boxShadow: `0 0 12px ${tone.fg}`,
                  display: "inline-block",
                }}
              />
              <span id="wz-title" className="mono-label" style={{ fontSize: 9.5 }}>
                Mực nước hồ đo gần nhất
              </span>
              <span style={{ flex: 1 }} />
              <span className="tiny faint num" style={{ fontSize: 10 }}>
                {latest ? `07h00 · ${fmtDateISO(latest.date)}` : "Chưa có số đo"}
              </span>
            </div>

            <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
              <b
                className="num"
                style={{
                  fontSize: "clamp(44px, 13vw, 62px)",
                  lineHeight: 0.96,
                  letterSpacing: "-0.045em",
                  fontWeight: 700,
                  color: tone.fg,
                  textShadow: `0 0 40px color-mix(in srgb, ${tone.fg} 32%, transparent)`,
                }}
              >
                {latest ? fmtSigned(latest.mn) : "—"}
              </b>
              <span className="num" style={{ fontSize: 18, color: "var(--muted)", fontWeight: 500 }}>
                m
              </span>
            </div>

            <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 10 }}>
              {status && (
                <span
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    background: tone.bg,
                    color: tone.fg,
                    border: `1px solid color-mix(in srgb, ${tone.fg} 34%, transparent)`,
                    borderRadius: 999,
                    padding: "4px 11px",
                    fontSize: 12,
                    fontWeight: 650,
                  }}
                >
                  {status.tone === "ok" ? (
                    <ShieldCheck size={13} strokeWidth={2} aria-hidden />
                  ) : (
                    <ShieldAlert size={13} strokeWidth={2} aria-hidden />
                  )}
                  {status.label}
                </span>
              )}
              <span className="chip chip-neutral">
                <Droplets size={11} strokeWidth={2} aria-hidden />
                {latest?.manual ? "Số đọc nhập tay" : "Chuỗi quan trắc gốc"}
              </span>
            </div>

            <p className="tiny muted" style={{ margin: "10px 0 0", lineHeight: 1.6 }}>
              {latest
                ? `Đo lúc 07h00 ngày ${fmtDateISO(latest.date)}. `
                : "Chưa có số đọc trong chuỗi quan trắc. "}
              Số liệu do đơn vị quản lý công bố; hệ thống chưa nối trực tuyến nên có thể chậm so
              với thời điểm hiện tại.
            </p>
          </div>

          {/* Thang sóng cao trình */}
          <div style={{ position: "relative", marginTop: 14 }}>
            <svg
              viewBox="0 0 640 104"
              preserveAspectRatio="none"
              aria-hidden
              style={{ display: "block", width: "100%", height: 104 }}
            >
              <defs>
                <linearGradient id="portalWater" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" stopOpacity=".72" />
                  <stop offset="100%" stopColor="#0369A1" stopOpacity=".45" />
                </linearGradient>
                <linearGradient id="portalWaveGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#06B6D4" stopOpacity=".2" />
                  <stop offset="50%" stopColor="#38BDF8" stopOpacity=".55" />
                  <stop offset="100%" stopColor="#06B6D4" stopOpacity=".2" />
                </linearGradient>
                <clipPath id="portalClip">
                  <rect x="0" y={74 - pct * 60} width="640" height={pct * 60 + 2} />
                </clipPath>
              </defs>

              {/* Vạch mốc cao trình — chỉ vẽ vạch, nhãn nằm ở hàng chip bên dưới */}
              {marks.map((m) => {
                const x = Math.max(10, Math.min(630, ((m.z - lo) / (hi - lo)) * 640));
                return (
                  <line
                    key={m.label}
                    x1={x}
                    x2={x}
                    y1={10}
                    y2={74}
                    stroke="var(--line-strong)"
                    strokeWidth={1}
                    strokeDasharray="2 4"
                    opacity={0.5}
                  />
                );
              })}

              {/* Thân nước + sóng động */}
              <g clipPath="url(#portalClip)">
                <rect x="0" y={74 - pct * 60} width="640" height={pct * 60} fill="url(#portalWater)" />
                <path
                  className="wave-shift"
                  style={{ animationDuration: "11s" }}
                  d={`M -320 ${74 - pct * 60 + 6} q 40 -7 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0 t 80 0
                     L 960 74 L -320 74 Z`}
                  fill="url(#portalWaveGrad)"
                  opacity={0.5}
                />
              </g>

              {/* Mức nước hiện tại */}
              <line
                x1="0"
                x2="640"
                y1={74 - pct * 60}
                y2={74 - pct * 60}
                stroke={tone.fg === "var(--ok)" ? "#10B981" : tone.fg === "var(--warn)" ? "#F59E0B" : "#EF4444"}
                strokeWidth={2}
                strokeDasharray="7 5"
                opacity={0.95}
              />
            </svg>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 5,
                paddingBottom: 14,
              }}
            >
              {marks.map((m) => (
                <span
                  key={m.label}
                  className="chip chip-neutral"
                  style={{ fontSize: 9.5, padding: "1px 7px" }}
                  title={m.label}
                >
                  <span className="num" style={{ fontWeight: 600 }}>
                    +{fmt(m.z, 2)}
                  </span>
                  <span className="faint">{m.label}</span>
                </span>
              ))}
              <span style={{ flex: 1 }} />
              <span className="tiny faint num">
                {latest ? `${fmt(pct * 100, 0)} % thang đo` : "—"}
              </span>
            </div>
          </div>
        </section>

        {/* ----------------------------- Mốc cao trình ---------------------------- */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))",
            gap: 8,
            marginTop: 11,
          }}
        >
          {[
            { k: "MNDBT", v: L.MNDBT.value, tone: "ok" },
            { k: "MNLTK", v: L.MNLTK.value, tone: "warn" },
            { k: "Đỉnh đập", v: L.dinh.value, tone: "bad" },
          ].map((m) => (
            <div
              key={m.k}
              className="card"
              style={{ padding: "10px 12px", borderRadius: 11 }}
            >
              <div className="mono-label" style={{ fontSize: 8.5 }}>
                {m.k}
              </div>
              <b
                className="num"
                style={{
                  fontSize: 16,
                  color:
                    m.tone === "ok" ? "var(--ok)" : m.tone === "warn" ? "var(--warn)" : "var(--bad)",
                }}
              >
                +{fmt(m.v, 2)} m
              </b>
            </div>
          ))}
        </div>

        {/* ------------------------------- Thông báo ------------------------------ */}
        <h2
          style={{
            fontSize: 15,
            margin: "24px 0 9px",
            letterSpacing: "-0.015em",
            display: "flex",
            alignItems: "center",
            gap: 7,
          }}
        >
          <Info size={15} strokeWidth={1.9} color="var(--accent-2)" aria-hidden />
          Thông báo hiện tại
        </h2>
        <div style={{ display: "grid", gap: 8 }}>
          {portal.notices.map((n) => {
            const ok = n.tone === "ok";
            return (
              <div
                key={n.title}
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--line)",
                  borderLeft: `3px solid ${ok ? "var(--ok)" : "var(--warn)"}`,
                  borderRadius: "2px 10px 10px 2px",
                  padding: "11px 13px",
                  backdropFilter: "blur(14px)",
                }}
              >
                <b style={{ fontSize: 13, display: "block" }}>{n.title}</b>
                <p className="muted" style={{ margin: "3px 0 0", fontSize: 12.5, lineHeight: 1.6 }}>
                  {n.detail}
                </p>
              </div>
            );
          })}
          {portal.notices.length === 0 && (
            <div
              style={{
                border: "1px dashed var(--line-strong)",
                borderRadius: 10,
                padding: "16px 14px",
                textAlign: "center",
                color: "var(--muted)",
                fontSize: 12,
              }}
            >
              Không có thông báo nào đang hiệu lực.
            </div>
          )}
        </div>

        {/* ------------------------------- Hotlines ------------------------------ */}
        <h2
          style={{
            fontSize: 15,
            margin: "24px 0 9px",
            letterSpacing: "-0.015em",
            display: "flex",
            alignItems: "center",
            gap: 7,
          }}
        >
          <Phone size={15} strokeWidth={1.9} color="var(--bad)" aria-hidden />
          Gọi khẩn cấp
        </h2>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
          {portal.hotlines.map((h) => (
            <a
              key={h.number}
              href={`tel:${h.number}`}
              aria-label={`Gọi ${h.label}: ${h.number}`}
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "center",
                alignItems: "center",
                gap: 1,
                minHeight: 64,
                textDecoration: "none",
                background: "var(--bad-bg)",
                border: "1px solid color-mix(in srgb, var(--bad) 34%, transparent)",
                borderRadius: 11,
                padding: "9px 6px",
                color: "var(--ink)",
                transition: "border-color 160ms var(--ease), box-shadow 160ms var(--ease)",
              }}
            >
              <span className="mono-label" style={{ fontSize: 8.5, color: "var(--muted)" }}>
                {h.label}
              </span>
              <b className="num" style={{ fontSize: 21, color: "var(--bad)", letterSpacing: "-0.01em" }}>
                {h.number}
              </b>
            </a>
          ))}
        </div>

        {/* --------------------------- Miễn trừ pháp lý -------------------------- */}
        <section
          aria-labelledby="legal-title"
          style={{
            marginTop: 18,
            background: "var(--warn-bg)",
            border: "1px solid color-mix(in srgb, var(--warn) 32%, transparent)",
            borderLeft: "3px solid var(--warn)",
            borderRadius: "2px 11px 11px 2px",
            padding: "12px 14px",
          }}
        >
          <b
            id="legal-title"
            style={{ color: "var(--warn)", fontSize: 12.5, display: "flex", alignItems: "center", gap: 6 }}
          >
            <ShieldAlert size={14} strokeWidth={2} aria-hidden />
            Chưa có cấp báo động pháp lý
          </b>
          <p style={{ margin: "5px 0 0", fontSize: 12, lineHeight: 1.65, color: "var(--ink)" }}>
            {portal.legalNote}
          </p>
        </section>

        <p className="tiny muted" style={{ marginTop: 18, lineHeight: 1.65 }}>
          {portal.message}
        </p>
        <p className="tiny faint" style={{ marginTop: 8, lineHeight: 1.65 }}>
          {portal.disclaimer}
        </p>

        <div
          style={{
            marginTop: 20,
            paddingTop: 12,
            borderTop: "1px solid var(--line-soft)",
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <span className="chip chip-neutral">
            <ShieldCheck size={11} strokeWidth={2} aria-hidden />
            Lớp dữ liệu công khai
          </span>
          <span className="chip chip-info">
            <Waves size={11} strokeWidth={2} aria-hidden />
            {latest ? fmtSigned(latest.mn) : "—"} m
          </span>
          <span className="chip chip-neutral">
            <Droplets size={11} strokeWidth={2} aria-hidden />
            {cms.identity.stream}
          </span>
        </div>

        <footer
          style={{
            marginTop: 20,
            paddingTop: 12,
            borderTop: "1px solid var(--line)",
            fontSize: 10.5,
            color: "var(--faint)",
            lineHeight: 1.65,
          }}
        >
          {cms.identity.org} · HT-HydroTwin. Thông tin phục vụ nghiên cứu và tham khảo, không thay
          thế cảnh báo của cơ quan có thẩm quyền.
        </footer>
      </main>
    </div>
  );
}
