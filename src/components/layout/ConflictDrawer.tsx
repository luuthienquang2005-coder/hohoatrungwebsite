"use client";

/**
 * Sổ mâu thuẫn dữ liệu — ngăn kéo mở được từ MỌI trang.
 *
 * Bảo toàn nguyên vẹn theo CLAUDE.md §3: hiển thị đúng nội dung gốc của
 * từng mâu thuẫn (MT-01 → MT-08), giá trị từ các nguồn, cách xử lý và trạng
 * thái. Không tự ý "hoà giải" hay giấu bớt.
 */

import { useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, ShieldCheck, X } from "lucide-react";
import { useApp } from "./AppProviders";
import { TrustChip } from "@/components/ui/primitives";

export function ConflictDrawer() {
  const { conflictOpen, setConflictOpen, conflicts } = useApp();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!conflictOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConflictOpen(false);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [conflictOpen, setConflictOpen]);

  if (!conflictOpen) return null;

  const open = conflicts.filter((c) => c.status !== "Đã xử lý");
  const closed = conflicts.filter((c) => c.status === "Đã xử lý");

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Sổ mâu thuẫn dữ liệu"
      style={{ position: "fixed", inset: 0, zIndex: 80 }}
    >
      <motion.button
        type="button"
        aria-label="Đóng sổ mâu thuẫn"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        onClick={() => setConflictOpen(false)}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(2,6,12,.66)",
          border: 0,
          cursor: "pointer",
          backdropFilter: "blur(3px)",
        }}
      />
      <motion.div
        ref={panelRef}
        initial={{ x: 40, opacity: 0.6 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          height: "100dvh",
          maxHeight: "100dvh",
          width: "min(560px, 100%)",
          background: "var(--drawer-bg)",
          borderLeft: "1px solid var(--line-strong)",
          boxShadow: "-24px 0 80px -30px rgba(0,0,0,.55)",
          display: "flex",
          flexDirection: "column",
          backdropFilter: "blur(12px)",
        }}
      >
        <header
          style={{
            padding: "15px 18px",
            borderBottom: "1px solid var(--line)",
            display: "flex",
            alignItems: "flex-start",
            gap: 10,
          }}
        >
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 34,
              height: 34,
              borderRadius: 9,
              background: "rgba(245,158,11,.14)",
              border: "1px solid rgba(245,158,11,.35)",
              color: "var(--warn)",
              flexShrink: 0,
            }}
          >
            <AlertTriangle size={17} strokeWidth={1.8} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 style={{ margin: 0, fontSize: 16, letterSpacing: "-0.02em" }}>
              Sổ mâu thuẫn dữ liệu
            </h2>
            <p className="tiny muted" style={{ margin: "3px 0 0" }}>
              {conflicts.length} mục · {open.length} đang mở · {closed.length} đã xử lý. Các mâu
              thuẫn được giữ nguyên vẹn, không tự sửa.
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={() => setConflictOpen(false)}
            aria-label="Đóng"
          >
            <X size={15} strokeWidth={1.9} />
          </button>
        </header>

        <div className="scroll" style={{ flex: 1, overflowY: "auto", padding: "13px 16px 26px" }}>
          {conflicts.length === 0 && (
            <p className="muted" style={{ fontSize: 12.5 }}>
              Chưa có mâu thuẫn nào được ghi nhận.
            </p>
          )}
          {[...open, ...closed].map((c, i) => {
            const isHandled = /đã xử lý/i.test(c.status);
            return (
              <motion.article
                key={c.code}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(0.3, i * 0.03) }}
                style={{
                  border: "1px solid var(--line)",
                  borderLeft: `3px solid ${isHandled ? "var(--ok)" : "var(--warn)"}`,
                  borderRadius: "0 10px 10px 0",
                  padding: "11px 13px",
                  marginBottom: 10,
                  background: "color-mix(in srgb, var(--surface-solid) 55%, transparent)",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 6,
                    flexWrap: "wrap",
                  }}
                >
                  <b
                    className="num"
                    style={{
                      fontSize: 12,
                      color: isHandled ? "var(--ok)" : "var(--warn)",
                      letterSpacing: "0.04em",
                    }}
                  >
                    {c.code}
                  </b>
                  <span className="tiny faint">{c.group}</span>
                  <span style={{ flex: 1 }} />
                  <TrustChip value={c.status} />
                </div>
                <p style={{ margin: "0 0 7px", fontSize: 12.5, lineHeight: 1.55 }}>{c.content}</p>
                <div
                  style={{
                    fontSize: 11,
                    lineHeight: 1.55,
                    color: "var(--muted)",
                    background: "color-mix(in srgb, var(--ink) 4%, transparent)",
                    border: "1px solid var(--line-soft)",
                    borderRadius: 7,
                    padding: "7px 9px",
                    display: "grid",
                    gap: 4,
                  }}
                >
                  <div>
                    <b style={{ color: "var(--accent-2)" }}>Giá trị các nguồn:</b> {c.sources}
                  </div>
                  <div>
                    <b style={{ color: "var(--accent-2)" }}>Xử lý:</b> {c.handling}
                  </div>
                </div>
              </motion.article>
            );
          })}

          <div
            style={{
              marginTop: 14,
              paddingTop: 12,
              borderTop: "1px solid var(--line)",
              display: "flex",
              gap: 9,
              alignItems: "flex-start",
            }}
          >
            <ShieldCheck size={15} strokeWidth={1.8} color="var(--ok)" style={{ marginTop: 1 }} />
            <p className="tiny muted" style={{ margin: 0, lineHeight: 1.6 }}>
              <b style={{ color: "var(--ink)" }}>Nguyên tắc kiểm toán:</b> mâu thuẫn được ghi lại
              công khai thay vì tự chọn một giá trị. Mọi con số hiển thị trên hệ thống đều truy vết
              được về báo cáo gốc và số trang cụ thể.
            </p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
