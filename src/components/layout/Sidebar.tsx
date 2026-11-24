"use client";

/**
 * Sidebar — Navigation Dock dạng kính tối.
 *
 * Mặc định 248 px; thu gọn còn 72 px (icon-rail) để nhường tối đa diện tích
 * cho không gian 3D/WebGIS. Trạng thái thu gọn lưu localStorage.
 *
 * Logo Trường Đại học Thủy lợi trích nguyên bản từ file HTML gốc
 * → public/twin-data/brand/tlu-logo.png
 */

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  ChevronsLeft,
  ChevronsRight,
  Database,
  GitCompareArrows,
  Globe2,
  LayoutDashboard,
  Map,
  Settings2,
  SlidersHorizontal,
} from "lucide-react";
import { useAppStatic } from "./AppProviders";
import { StatusDot } from "@/components/ui/primitives";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  hint?: string;
}

const GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Tổng quan",
    items: [{ href: "/", label: "Giới thiệu & Hồ sơ", icon: LayoutDashboard, hint: "Hồ sơ công trình" }],
  },
  {
    title: "Không gian số",
    items: [
      { href: "/twin-3d", label: "Địa hình 3D & BIM", icon: Boxes, hint: "UAV 2023–2026 · Revit" },
      { href: "/webgis", label: "Bản đồ WebGIS", icon: Map, hint: "Vệ tinh · VN-2000" },
    ],
  },
  {
    title: "Điều hành",
    items: [
      { href: "/dieu-hanh", label: "Điều hành & Kịch bản lũ", icon: SlidersHorizontal, hint: "Mô phỏng · CAP 1.2" },
      { href: "/so-sanh", label: "So sánh Kịch bản A/B", icon: GitCompareArrows, hint: "ΔZ · ΔQ" },
      { href: "/portal", label: "Cổng thông tin Hạ du", icon: Globe2, hint: "Bản công khai" },
    ],
  },
  {
    title: "Minh bạch",
    items: [{ href: "/du-lieu", label: "Dữ liệu & Độ tin cậy", icon: Database, hint: "Nguồn · Mâu thuẫn" }],
  },
];

const RAIL = 72;
const FULL = 248;

export function Sidebar({
  maturityLevel,
  maturityLabel,
  mobile = false,
  open = false,
  onClose,
}: {
  maturityLevel: string;
  maturityLabel: string;
  mobile?: boolean;
  open?: boolean;
  onClose?: () => void;
}) {
  const pathname = usePathname();
  const { setConflictOpen, conflicts } = useAppStatic();
  const [collapsed, setCollapsed] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem("ht-sb") === "1");
    } catch {
      /* bỏ qua */
    }
    setReady(true);
  }, []);

  /**
   * Không gian 3D/GIS cần tối đa diện tích → tự thu gọn sidebar thành icon-rail
   * khi vào hai phân hệ này — trừ khi người dùng đã tự bấm thu/mở.
   */
  const autoCollapse = pathname === "/twin-3d" || pathname === "/webgis";
  const userTouched = useRef(false);
  useEffect(() => {
    if (!ready || userTouched.current) return;
    setCollapsed(autoCollapse);
  }, [pathname, autoCollapse, ready]);

  const toggle = () => {
    userTouched.current = true;
    setCollapsed((c) => {
      const next = !c;
      try {
        window.localStorage.setItem("ht-sb", next ? "1" : "0");
      } catch {
        /* bỏ qua */
      }
      return next;
    });
  };

  const width = mobile ? 268 : collapsed ? RAIL : FULL;
  const openConflicts = conflicts.filter((c) => c.status !== "Đã xử lý").length;

  return (
    <>
      {mobile && open && (
        <button
          type="button"
          aria-label="Đóng thanh điều hướng"
          onClick={onClose}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(2,6,12,.62)",
            border: 0,
            zIndex: 45,
            cursor: "pointer",
            backdropFilter: "blur(2px)",
          }}
        />
      )}
      <aside
        className="no-print"
        style={{
          width: ready || mobile ? width : FULL,
          flex: mobile ? "0 0 0" : `0 0 ${ready ? width : FULL}px`,
          background: "linear-gradient(180deg, var(--side-bg-1), var(--side-bg-2))",
          color: "var(--side-ink)",
          display: "flex",
          flexDirection: "column",
          borderRight: "1px solid var(--line)",
          boxShadow: "inset -1px 0 0 var(--side-line), 12px 0 40px -30px rgba(0,0,0,.55)",
          position: mobile ? "fixed" : "sticky",
          top: 0,
          left: mobile ? 0 : undefined,
          height: "100vh",
          overflow: "hidden",
          zIndex: mobile ? 50 : 30,
          transform: mobile ? `translateX(${open ? "0" : "-100%"})` : undefined,
          transition: mobile
            ? "transform 240ms var(--ease)"
            : "width 220ms var(--ease), flex-basis 220ms var(--ease)",
          boxSizing: "border-box",
        }}
        aria-label="Điều hướng chính"
      >
        {/* Thương hiệu */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: collapsed ? "15px 0" : "15px 14px 13px",
            justifyContent: collapsed ? "center" : "flex-start",
            borderBottom: "1px solid var(--side-line)",
          }}
        >
          <Link
            href="/"
            aria-label="Trang chủ HT-HydroTwin"
            style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}
          >
            <span
              style={{
                background: "linear-gradient(160deg, #fff, #dbeafe)",
                borderRadius: 8,
                padding: 4,
                display: "grid",
                placeItems: "center",
                flex: "0 0 auto",
                boxShadow: "0 0 0 1px rgba(56,189,248,.35), 0 6px 18px -8px rgba(56,189,248,.7)",
              }}
            >
              <Image
                src="/twin-data/brand/tlu-logo.png"
                alt="Trường Đại học Thủy lợi"
                width={26}
                height={33}
                priority
              />
            </span>
            {!collapsed && (
              <span style={{ minWidth: 0 }}>
                <b
                  style={{
                    display: "block",
                    color: "var(--side-active-ink)",
                    fontSize: 14.5,
                    letterSpacing: "-0.02em",
                    lineHeight: 1.2,
                    fontFamily: "var(--font-display)",
                  }}
                >
                  HT-HydroTwin
                </b>
                <span
                  className="mono-label"
                  style={{ fontSize: 9.5, color: "var(--side-faint)", letterSpacing: "0.1em" }}
                >
                  HÒA TRUNG · ĐÀ NẴNG
                </span>
              </span>
            )}
          </Link>
        </div>

        {/* Điều hướng */}
        <nav
          className="scroll"
          style={{ flex: 1, overflowY: "auto", overflowX: "hidden", padding: collapsed ? "10px 8px" : "10px 9px" }}
        >
          {GROUPS.map((g) => (
            <div key={g.title} style={{ marginBottom: 12 }}>
              {!collapsed && (
                <div
                  style={{
                    fontSize: 9,
                    letterSpacing: ".13em",
                    textTransform: "uppercase",
                    color: "var(--side-faint)",
                    padding: "8px 9px 5px",
                    fontWeight: 700,
                  }}
                >
                  {g.title}
                </div>
              )}
              {g.items.map((it) => {
                const active = pathname === it.href;
                const Icon = it.icon;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={() => {
                      if (mobile) onClose?.();
                    }}
                    title={!mobile && collapsed ? it.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className="nav-link"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: collapsed ? "10px 0" : "8px 10px",
                      justifyContent: collapsed ? "center" : "flex-start",
                      borderRadius: 8,
                      textDecoration: "none",
                      color: active ? "#fff" : "var(--side-muted)",
                      background: active
                        ? "linear-gradient(90deg, rgba(6,182,212,.22), rgba(6,182,212,.04))"
                        : "transparent",
                      boxShadow: active ? "inset 0 0 0 1px rgba(56,189,248,.24)" : "none",
                      fontSize: 12.5,
                      fontWeight: active ? 650 : 500,
                      transition: "background-color 160ms var(--ease), color 160ms var(--ease)",
                      marginBottom: 2,
                      position: "relative",
                    }}
                  >
                    {active && (
                      <span
                        aria-hidden
                        style={{
                          position: "absolute",
                          left: -9,
                          top: 8,
                          bottom: 8,
                          width: 2.5,
                          borderRadius: 2,
                          background: "linear-gradient(180deg, #22d3ee, #06b6d4)",
                          boxShadow: "0 0 12px #06b6d4",
                        }}
                      />
                    )}
                    <Icon
                      size={16}
                      strokeWidth={1.7}
                      style={{ flex: "0 0 auto", color: active ? "#38BDF8" : undefined }}
                      aria-hidden
                    />
                    {!collapsed && (
                      <span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 0 }}>
                        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {it.label}
                        </span>
                        {it.hint && (
                          <span style={{ fontSize: 9.5, color: active ? "#a5d8ef" : "var(--side-faint)", lineHeight: 1.25 }}>
                            {it.hint}
                          </span>
                        )}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}

          {/* Sổ mâu thuẫn — luôn truy cập được */}
          <div style={{ marginBottom: 12 }}>
            {!collapsed && (
              <div
                style={{
                  fontSize: 9,
                  letterSpacing: ".13em",
                  textTransform: "uppercase",
                  color: "var(--side-faint)",
                  padding: "8px 9px 5px",
                  fontWeight: 700,
                }}
              >
                Kiểm toán dữ liệu
              </div>
            )}
            <button
              type="button"
              onClick={() => setConflictOpen(true)}
              title={collapsed ? "Sổ mâu thuẫn dữ liệu" : undefined}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: collapsed ? "10px 0" : "8px 10px",
                justifyContent: collapsed ? "center" : "flex-start",
                width: "100%",
                borderRadius: 8,
                border: 0,
                background: "transparent",
                color: "var(--side-muted)",
                font: "inherit",
                fontSize: 12.5,
                fontWeight: 500,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <AlertTriangle size={16} strokeWidth={1.7} style={{ flex: "0 0 auto", color: "#F59E0B" }} aria-hidden />
              {!collapsed && (
                <>
                  <span style={{ flex: 1 }}>Sổ mâu thuẫn</span>
                  {openConflicts > 0 && (
                    <span
                      className="num"
                      style={{
                        background: "rgba(245,158,11,.18)",
                        color: "var(--warn)",
                        border: "1px solid rgba(245,158,11,.4)",
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "0 6px",
                        lineHeight: "16px",
                        minWidth: 16,
                        textAlign: "center",
                      }}
                    >
                      {conflicts.length}
                    </span>
                  )}
                </>
              )}
            </button>
          </div>
        </nav>

        {/* Chân sidebar */}
        <div
          style={{
            borderTop: "1px solid var(--side-line)",
            padding: collapsed ? "10px 8px" : "11px 12px 13px",
          }}
        >
          {!collapsed && (
            <div
              title={`${maturityLevel} — ${maturityLabel}. Hệ thống hướng tới Mức 4 (SCADA/IoT), KHÔNG tự động lên Mức 5 và không tự điều khiển cống/cửa van.`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
                marginBottom: 9,
                padding: "3px 8px",
                borderRadius: 999,
                border: "1px solid var(--side-line)",
                background: "var(--side-hover)",
                color: "var(--side-muted)",
                fontSize: 10,
                fontWeight: 600,
                whiteSpace: "nowrap",
                maxWidth: "100%",
                overflow: "hidden",
                cursor: "help",
              }}
            >
              <StatusDot tone="ok" pulse size={6} />
              <span className="num" style={{ color: "var(--side-ink)" }}>
                Digital Twin · Mức 3/4
              </span>
            </div>
          )}
          {collapsed && (
            <div
              title={`${maturityLevel} — ${maturityLabel}. Mục tiêu Mức 4, không hướng tới Mức 5.`}
              aria-label="Mức trưởng thành Digital Twin 3/4"
              style={{
                display: "grid",
                placeItems: "center",
                padding: "4px 0 7px",
                cursor: "help",
              }}
            >
              <StatusDot tone="ok" pulse size={7} />
            </div>
          )}
          <div style={{ display: "flex", gap: 6 }}>
            {!collapsed && (
              <Link
                href="/admin"
                title="Quản trị nội dung"
                style={{
                  flex: 1,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  fontSize: 11,
                  padding: "6px 8px",
                  color: "var(--side-muted)",
                  textDecoration: "none",
                  border: "1px solid var(--side-line)",
                  borderRadius: 7,
                  background: "var(--side-hover)",
                }}
              >
                <Settings2 size={12} strokeWidth={1.8} />
                Quản trị
              </Link>
            )}
            {!mobile && (
              <button
                type="button"
                onClick={toggle}
                aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
                title={collapsed ? "Mở rộng" : "Thu gọn"}
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: collapsed ? "100%" : 30,
                  height: 28,
                  border: "1px solid var(--side-line)",
                  borderRadius: 7,
                  background: "var(--side-hover)",
                  color: "var(--side-muted)",
                  cursor: "pointer",
                }}
              >
                {collapsed ? <ChevronsRight size={14} /> : <ChevronsLeft size={14} />}
              </button>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
