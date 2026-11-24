"use client";

/**
 * AnimatedNumber — số liệu chạy mượt khi cuộn tới / khi giá trị đổi.
 *
 * Dùng requestAnimationFrame thuần (không phụ thuộc thư viện) để:
 *   - không gây re-render toàn trang
 *   - giữ định dạng Việt Nam qua hàm `format`
 *   - tôn trọng prefers-reduced-motion (nhảy thẳng tới giá trị cuối)
 */

import { useEffect, useRef, useState } from "react";

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function AnimatedNumber({
  value,
  format,
  duration = 900,
  className,
  style,
}: {
  value: number;
  /** Hàm định dạng số, ví dụ (v) => fmt(v, 2). */
  format: (v: number) => string;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [display, setDisplay] = useState(value);
  const fromRef = useRef(value);
  const rafRef = useRef<number | null>(null);
  const startedRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") {
      setDisplay(value);
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setDisplay(value);
      return;
    }

    const from = fromRef.current;
    const delta = value - from;
    if (Math.abs(delta) < 1e-9) {
      setDisplay(value);
      return;
    }

    startedRef.current = 0;
    const tick = (ts: number) => {
      if (!startedRef.current) startedRef.current = ts;
      const t = Math.min(1, (ts - startedRef.current) / duration);
      const eased = easeOutCubic(t);
      setDisplay(from + delta * eased);
      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        fromRef.current = value;
      }
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      fromRef.current = value;
    };
  }, [value, duration]);

  return (
    <span className={className} style={style}>
      {format(display)}
    </span>
  );
}
