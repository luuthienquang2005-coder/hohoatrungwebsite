"use client";

/**
 * Bộ đo kích thước phần tử — dùng cho biểu đồ SVG co giãn.
 * Trả bề rộng thực để vẽ đúng tỉ lệ, không bị méo chữ khi co giãn.
 */

import { useEffect, useRef, useState } from "react";

export function useMeasure<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const w = e.contentRect.width;
        setWidth((prev) => (Math.abs(prev - w) > 0.5 ? w : prev));
      }
    });
    ro.observe(el);
    setWidth(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);

  return { ref, width };
}

/**
 * Giảm số điểm để vẽ, giữ nguyên đỉnh/đáy của từng khoảng (min–max bucket).
 * Không dùng lấy mẫu đều vì sẽ làm mất đỉnh lũ — điều tối kỵ với biểu đồ thủy văn.
 */
export function downsampleMinMax(
  xs: number[],
  ys: Array<number | null>,
  target: number,
): { xs: number[]; ys: Array<number | null> } {
  const n = xs.length;
  if (n <= target) return { xs, ys };

  const bucket = Math.ceil(n / (target / 2));
  const outX: number[] = [];
  const outY: Array<number | null> = [];

  for (let i = 0; i < n; i += bucket) {
    const end = Math.min(i + bucket, n);
    let minI = -1;
    let maxI = -1;
    for (let j = i; j < end; j++) {
      const v = ys[j];
      if (v == null) continue;
      if (minI < 0 || (v as number) < (ys[minI] as number)) minI = j;
      if (maxI < 0 || (v as number) > (ys[maxI] as number)) maxI = j;
    }
    if (minI < 0) {
      // Cả khoảng trống: giữ một điểm null để đường bị ngắt đúng chỗ.
      outX.push(xs[i]);
      outY.push(null);
      continue;
    }
    const first = Math.min(minI, maxI);
    const second = Math.max(minI, maxI);
    outX.push(xs[first]);
    outY.push(ys[first]);
    if (second !== first) {
      outX.push(xs[second]);
      outY.push(ys[second]);
    }
  }
  return { xs: outX, ys: outY };
}

/** Chia trục thành các mốc "đẹp" (1-2-5 × 10^n). */
export function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return [min];
  const span = max - min;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 0.5; v += step) {
    if (v >= min - step * 0.001) ticks.push(Math.round(v / step) * step);
  }
  return ticks;
}
