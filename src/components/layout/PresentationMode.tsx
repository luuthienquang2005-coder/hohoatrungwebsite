"use client";

/**
 * Chế độ Trình diễn Hội đồng (Cinematic Judge Mode) — 6 bước.
 *
 * Thanh điều khiển nổi ở đáy màn hình dạng kính tối, có tiến trình từng bước,
 * tự chạy (tạm dừng được) và điều khiển bằng phím ← → Space Esc.
 */

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play, Presentation, Waves, X } from "lucide-react";
import { useApp } from "./AppProviders";

const AUTO_MS = 20000;

export function PresentationMode() {
  const { presenting, step, steps, goStep, exitPresentation } = useApp();
  const router = useRouter();
  const [auto, setAuto] = useState(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!presenting || !auto) return;
    timerRef.current = window.setTimeout(() => {
      if (step < steps.length - 1) goStep(step + 1);
    }, AUTO_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [presenting, auto, step, steps.length, goStep]);

  useEffect(() => {
    setAuto(true);
  }, [step]);

  if (!presenting) return null;

  const cur = steps[step];
  if (!cur) return null;
  const last = step >= steps.length - 1;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 18 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="no-print hud glow-edge"
        style={{
          position: "fixed",
          left: "50%",
          bottom: 18,
          transform: "translateX(-50%)",
          width: "min(820px, calc(100vw - 24px))",
          maxHeight: "min(190px, 30dvh)",
          overflowY: "auto",
          borderRadius: 14,
          padding: "12px 15px",
          zIndex: 60,
        }}
        role="region"
        aria-label="Chế độ trình diễn hội đồng"
      >
        <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 34,
              height: 34,
              borderRadius: 9,
              background: "linear-gradient(135deg, rgba(6,182,212,.2), rgba(99,102,241,.18))",
              border: "1px solid rgba(56,189,248,.36)",
              color: "var(--accent-2)",
              flexShrink: 0,
            }}
          >
            <Presentation size={16} strokeWidth={1.8} />
          </span>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                marginBottom: 4,
                flexWrap: "wrap",
              }}
            >
              <span className="mono-label" style={{ fontSize: 9, color: "var(--accent-2)" }}>
                BƯỚC {step + 1}/{steps.length}
              </span>
              <span className="tiny faint">·</span>
              <b style={{ fontSize: 13, letterSpacing: "-0.015em" }}>{cur.title}</b>
            </div>
            <p style={{ margin: 0, fontSize: 12, lineHeight: 1.55, color: "var(--muted)" }}>
              {cur.script}
            </p>
            <div style={{ display: "flex", gap: 3, marginTop: 9 }} aria-hidden>
              {steps.map((s, i) => (
                <span
                  key={s.n}
                  style={{
                    height: 3,
                    flex: 1,
                    borderRadius: 2,
                    background:
                      i <= step
                        ? "linear-gradient(90deg, var(--accent), var(--accent-2))"
                        : "var(--line)",
                    boxShadow: i === step ? "0 0 12px var(--accent-glow)" : "none",
                    transition: "background-color 220ms var(--ease)",
                  }}
                />
              ))}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => router.push("/twin-3d?focus=dam&year=2026&xray=1&flood=PMF")}
              title="Phát diễn biến lũ PMF 36 h ngay trên không gian 3D (mực nước dâng đồng bộ)"
              aria-label="Phát diễn biến lũ 3D"
              style={{ padding: "4px 7px", fontSize: 10.5 }}
            >
              <Waves size={13} />
              Lũ 3D
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => goStep(step - 1)}
              disabled={step === 0}
              aria-label="Bước trước"
              title="Bước trước (←)"
              style={{ padding: "4px 6px" }}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={() => setAuto((a) => !a)}
              aria-label={auto ? "Tạm dừng tự động chuyển bước" : "Tiếp tục tự động chuyển bước"}
              title={auto ? "Tạm dừng" : "Tiếp tục"}
              style={{ padding: "4px 6px" }}
            >
              {auto ? <Pause size={13} /> : <Play size={13} />}
            </button>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => goStep(step + 1)}
              disabled={last}
              aria-label="Bước tiếp"
              title="Bước tiếp (→)"
              style={{ padding: "4px 9px" }}
            >
              <ChevronRight size={15} />
            </button>
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              onClick={exitPresentation}
              aria-label="Thoát chế độ trình diễn"
              title="Thoát (Esc)"
              style={{ padding: "4px 6px" }}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
