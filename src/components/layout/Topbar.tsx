"use client";

/**
 * Top Command Header — 56 px, kính tối.
 *
 * Trung tâm chỉ huy: tiêu đề phân hệ, Live Telemetry Pill (mực nước · dung tích ·
 * trạng thái), bộ chọn mốc địa hình UAV 2023/2025/2026, nút Trình diễn Hội đồng,
 * nút Sổ mâu thuẫn kèm badge, chuyển Dark/Light và lối vào Admin CMS.
 */

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Menu,
  Presentation,
  Settings2,
  Waves,
} from "lucide-react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { fmt, fmtDateISO, fmtSigned } from "@/lib/format";
import { vol } from "@/lib/hydrology/interpolation";
import { ZFV } from "@/lib/hydrology/fixtures";
import { useApp, waterStatus, TERRAIN_YEARS, type TerrainYear } from "./AppProviders";
import { ThemeToggle } from "./ThemeToggle";
import { StatusDot } from "@/components/ui/primitives";

const TITLES: Record<string, { title: string; crumb: string }> = {
  "/": { title: "Giới thiệu & Hồ sơ", crumb: "TỔNG QUAN" },
  "/twin-3d": { title: "Địa hình 3D & BIM", crumb: "KHÔNG GIAN SỐ" },
  "/webgis": { title: "Bản đồ WebGIS", crumb: "KHÔNG GIAN SỐ" },
  "/dieu-hanh": { title: "Điều hành & Kịch bản lũ", crumb: "ĐIỀU HÀNH" },
  "/so-sanh": { title: "So sánh Kịch bản A/B", crumb: "ĐIỀU HÀNH" },
  "/du-lieu": { title: "Dữ liệu & Độ tin cậy", crumb: "MINH BẠCH" },
  "/portal": { title: "Cổng thông tin Hạ du", crumb: "CÔNG KHAI" },
  "/admin": { title: "Quản trị nội dung", crumb: "ADMIN CMS" },
  "/admin/login": { title: "Đăng nhập quản trị", crumb: "ADMIN CMS" },
};

export function Topbar({ onOpenNav }: { onOpenNav?: () => void }) {
  const pathname = usePathname();
  const {
    waterLevel,
    levels,
    latest,
    setConflictOpen,
    conflicts,
    presenting,
    startPresentation,
    terrainYear,
    setTerrainYear,
  } = useApp();
  const status = waterStatus(waterLevel, levels);
  const openConflicts = conflicts.filter((c) => c.status !== "Đã xử lý").length;
  const meta = TITLES[pathname] ?? { title: "HT-HydroTwin", crumb: "HỆ THỐNG" };
  const volume = vol(waterLevel, { zfv: ZFV }) / 1e6;

  return (
    <header
      className="no-print"
      style={{
        height: 56,
        flex: "0 0 56px",
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "0 14px",
        background: "var(--topbar-bg)",
        borderBottom: "1px solid var(--line)",
        position: "sticky",
        top: 0,
        zIndex: 25,
        backdropFilter: "blur(12px) saturate(140%)",
        WebkitBackdropFilter: "blur(12px) saturate(140%)",
      }}
    >
      {onOpenNav && (
        <button
          type="button"
          className="btn btn-sm btn-ghost"
          onClick={onOpenNav}
          aria-label="Mở thanh điều hướng"
          style={{ padding: "5px 6px", marginLeft: -4 }}
        >
          <Menu size={17} strokeWidth={1.8} />
        </button>
      )}

      <div style={{ minWidth: 0, flex: 1, display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ minWidth: 0 }}>
          <div
            className="mono-label topbar-sub"
            style={{ fontSize: 8.5, letterSpacing: ".16em", color: "var(--accent-2)", lineHeight: 1.2 }}
          >
            {meta.crumb} · HỒ HÒA TRUNG
          </div>
          <b
            style={{
              fontSize: 13.5,
              fontWeight: 650,
              letterSpacing: "-0.015em",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              display: "block",
              lineHeight: 1.3,
            }}
          >
            {meta.title}
          </b>
        </div>
      </div>

      {/* Live Telemetry Pill */}
      <div
        title={
          latest
            ? `Mực nước đo 07h00 ngày ${fmtDateISO(latest.date)}: ${fmtSigned(latest.mn)} m`
            : "Chưa có số liệu đo"
        }
        className="hud"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "5px 12px",
          borderRadius: 999,
          flexShrink: 0,
        }}
      >
        <StatusDot
          tone={status.tone === "ok" ? "ok" : status.tone === "warn" ? "warn" : "bad"}
          pulse={status.tone !== "ok"}
        />
        <span className="num" style={{ fontSize: 13, fontWeight: 700, color: "var(--ink)" }}>
          <AnimatedNumber value={waterLevel} format={(v) => `${fmtSigned(v)} m`} />
        </span>
        <span
          aria-hidden
          style={{ width: 1, height: 14, background: "var(--line-strong)" }}
        />
        <span className="tiny faint topbar-status" style={{ fontSize: 10.5, whiteSpace: "nowrap" }}>
          {status.label}
        </span>
        <span className="topbar-status" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
          <Waves size={11} strokeWidth={1.8} color="var(--accent-2)" aria-hidden />
          <span className="num tiny" style={{ color: "var(--muted)", fontSize: 10.5 }}>
            {fmt(volume, 2)} tr.m³
          </span>
        </span>
      </div>

      {/* Chọn mốc địa hình UAV */}
      <div
        className="topbar-year"
        role="group"
        aria-label="Chọn mốc địa hình UAV"
        title="Mốc địa hình UAV đang hiển thị"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 1,
          padding: 2,
          borderRadius: 999,
          border: "1px solid var(--line)",
          background: "color-mix(in srgb, var(--surface-solid) 55%, transparent)",
          flexShrink: 0,
        }}
      >
        {TERRAIN_YEARS.map((y: TerrainYear) => {
          const active = terrainYear === y;
          return (
            <button
              key={y}
              type="button"
              onClick={() => setTerrainYear(y)}
              aria-pressed={active}
              className="num"
              style={{
                border: 0,
                cursor: "pointer",
                borderRadius: 999,
                padding: "3px 8px",
                fontSize: 10.5,
                fontWeight: active ? 700 : 550,
                color: active ? "var(--on-accent)" : "var(--muted)",
                background: active
                  ? "linear-gradient(135deg, var(--accent), var(--accent-2))"
                  : "transparent",
                boxShadow: active ? "0 0 16px -6px var(--accent-glow)" : "none",
                transition: "background-color 160ms var(--ease), color 160ms var(--ease), box-shadow 160ms var(--ease)",
              }}
            >
              {y}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        className="btn btn-sm"
        onClick={() => setConflictOpen(true)}
        title={`Sổ mâu thuẫn dữ liệu — ${conflicts.length} mục, ${openConflicts} đang mở`}
        style={{ gap: 5 }}
      >
        <AlertTriangle size={13} strokeWidth={1.8} color="var(--warn)" aria-hidden />
        <span className="no-print topbar-label" style={{ display: "inline" }}>
          Sổ mâu thuẫn
        </span>
        <span
          className="num"
          style={{
            background: "rgba(245,158,11,.16)",
            color: "var(--warn)",
            border: "1px solid rgba(245,158,11,.34)",
            borderRadius: 999,
            fontSize: 10,
            fontWeight: 700,
            padding: "0 5px",
            lineHeight: "15px",
            minWidth: 15,
            textAlign: "center",
          }}
        >
          {conflicts.length}
        </span>
      </button>

      {!presenting && (
        <button
          type="button"
          className="btn btn-sm btn-command"
          onClick={startPresentation}
          title="Chế độ Trình diễn Hội đồng (6 bước, ← → Space Esc)"
          style={{ gap: 5 }}
        >
          <Presentation size={13} strokeWidth={1.9} aria-hidden />
          <span className="topbar-label" style={{ display: "inline" }}>Trình diễn</span>
        </button>
      )}

      <ThemeToggle />

      <Link
        href="/admin"
        className="btn btn-sm btn-ghost topbar-admin"
        title="Quản trị nội dung (Admin CMS)"
        aria-label="Quản trị nội dung"
        style={{ padding: "4px 7px" }}
      >
        <Settings2 size={14} strokeWidth={1.8} />
      </Link>

      <span className="sr-only" aria-live="polite">
        {status.label}. Mực nước {fmtSigned(waterLevel)} mét. Dung tích {fmt(volume, 2)} triệu mét khối.
      </span>
    </header>
  );
}
