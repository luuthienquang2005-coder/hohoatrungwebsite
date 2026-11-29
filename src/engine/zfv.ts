/**
 * zfv.ts — tra quan hệ Z~F~V, điểm nước chạm mái thượng lưu.
 *
 * Port nguyên văn `interp()` và `xHit()` của `reference/js/06-zfv-cross-section.js`:
 *
 *   interp(tab, z, col):
 *     - z ≤ dòng đầu      → giá trị dòng đầu (kẹp dưới)
 *     - dòng k-1 < z ≤ k  → nội suy tuyến tính
 *     - z > dòng cuối     → NGOẠI SUY tuyến tính theo 2 dòng cuối
 *
 *   xHit(z): dò `mcData.top` (đường mái thượng lưu), trả x (m) nơi cao độ = z.
 *
 * KHÔNG được "cải tiến" (CLAUDE.md §3, nguyên tắc 3): đổi nội suy/ngoại suy là đổi số.
 */
import type { ZfvTable } from './types.ts';

/** Cột 0 = Z, 1 = F (10⁶ m²), 2 = V (10⁶ m³). */
export type ZfvCol = 1 | 2;

/**
 * Tra bảng Z~F~V, y bản gốc `interp()`.
 * Kẹp dưới bằng dòng đầu; nội suy tuyến tính; ngoại suy trên đỉnh theo 2 dòng cuối.
 */
export function interp(tab: ZfvTable, z: number, col: ZfvCol): number {
  const first = tab[0];
  if (!first) return NaN;
  if (z <= first[0]) return first[col];
  for (let i = 1; i < tab.length; i++) {
    const b = tab[i];
    if (!b) break;
    if (z <= b[0]) {
      const a = tab[i - 1] as (typeof tab)[number];
      const t = (z - a[0]) / (b[0] - a[0]);
      return a[col] + (b[col] - a[col]) * t;
    }
  }
  const n = tab.length;
  const a2 = tab[n - 2] as (typeof tab)[number];
  const b2 = tab[n - 1] as (typeof tab)[number];
  return b2[col] + ((b2[col] - a2[col]) * (z - b2[0])) / (b2[0] - a2[0]);
}

/** Tra F (10⁶ m²). */
export const zfvF = (tab: ZfvTable, z: number): number => interp(tab, z, 1);

/** Tra V (10⁶ m³). */
export const zfvV = (tab: ZfvTable, z: number): number => interp(tab, z, 2);

/**
 * Điểm nước chạm mái thượng lưu — port nguyên văn `xHit()` của bản gốc.
 * `top` là danh sách `[x, z]` tăng dần theo z (đường mái); trả x (m) tại cao độ z.
 */
export function xHit(top: ReadonlyArray<readonly [number, number]>, z: number): number {
  for (let i = 0; i < top.length; i++) {
    const b = top[i] as readonly [number, number];
    if (b[1] >= z) {
      if (i === 0) return top[0]?.[0] ?? NaN;
      const a = top[i - 1] as readonly [number, number];
      return a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
    }
  }
  return top[top.length - 1]?.[0] ?? NaN;
}
