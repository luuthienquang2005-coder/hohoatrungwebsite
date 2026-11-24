"use client";

/**
 * Khung ứng dụng: Command Sidebar + Top Command Header + vùng nội dung.
 *
 * - /twin-3d và /webgis chiếm trọn không gian làm việc (full-bleed, không đệm).
 * - Các phân hệ tài liệu giới hạn 1480 px để dễ đọc.
 * - Chuyển trang mượt bằng framer-motion (0,25 s, cubic-bezier 0.22/1/0.36/1).
 */

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { ConflictDrawer } from "./ConflictDrawer";
import { PresentationMode } from "./PresentationMode";
import { useApp } from "./AppProviders";

const FULL_BLEED = new Set(["/twin-3d", "/webgis"]);

export function AppShell({
  children,
  maturityLevel,
  maturityLabel,
}: {
  children: ReactNode;
  maturityLevel: string;
  maturityLabel: string;
}) {
  const { toast, presenting } = useApp();
  /* Đang trình diễn → chừa chỗ đáy để thanh điều khiển nổi không che nội dung. */
  useEffect(() => {
    document.body.classList.toggle("presenting", presenting);
    return () => document.body.classList.remove("presenting");
  }, [presenting]);
  const pathname = usePathname();
  const [narrow, setNarrow] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const fullBleed = FULL_BLEED.has(pathname);

  /* Theo dõi bề rộng để chuyển sidebar thành ngăn kéo trên màn hình hẹp. */
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const apply = () => {
      setNarrow(mq.matches);
      if (!mq.matches) setNavOpen(false);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  /* Đóng ngăn kéo khi chuyển trang. */
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  return (
    <div style={{ display: "flex", minHeight: "100vh", alignItems: "stretch" }}>
      <Sidebar
        maturityLevel={maturityLevel}
        maturityLabel={maturityLabel}
        mobile={narrow}
        open={navOpen}
        onClose={() => setNavOpen(false)}
      />
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
          minHeight: "100vh",
        }}
      >
        <Topbar onOpenNav={narrow ? () => setNavOpen(true) : undefined} />
        <main
          id="main"
          style={{
            flex: 1,
            minWidth: 0,
            padding: fullBleed ? 0 : "18px 20px 40px",
            maxWidth: fullBleed ? "none" : 1480,
            width: "100%",
            margin: fullBleed ? 0 : "0 auto",
            position: "relative",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              style={{ minWidth: 0, height: fullBleed ? "calc(100vh - 56px)" : undefined }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
        {!fullBleed && (
          <footer
            className="no-print"
            style={{
              borderTop: "1px solid var(--line)",
              padding: "12px 22px",
              fontSize: 11,
              color: "var(--muted)",
              display: "flex",
              gap: 12,
              flexWrap: "wrap",
              justifyContent: "space-between",
              background: "color-mix(in srgb, var(--surface-card) 82%, transparent)",
            }}
          >
            <span>
              <b style={{ color: "var(--ink)" }}>HT-HydroTwin</b> · Bản sao số hồ chứa nước Hòa
              Trung · Trường Đại học Thủy lợi
            </span>
            <span>
              Công cụ hỗ trợ ra quyết định (DSS) · không tự động điều khiển cống/cửa van · không
              dùng cho vận hành thực
            </span>
          </footer>
        )}
      </div>

      <ConflictDrawer />
      <PresentationMode />

      {/* Toast nhẹ */}
      {toast && (
        <motion.div
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          style={{
            position: "fixed",
            left: "50%",
            bottom: 88,
            transform: "translateX(-50%)",
            background: "var(--bg-elevated)",
            color: "var(--ink)",
            border: "1px solid var(--line-strong)",
            padding: "9px 16px",
            borderRadius: 999,
            fontSize: 12,
            boxShadow: "var(--shadow-lift)",
            zIndex: 70,
            maxWidth: "calc(100vw - 32px)",

          }}
        >
          {toast}
        </motion.div>
      )}
    </div>
  );
}
