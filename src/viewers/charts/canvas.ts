/**
 * canvas.ts — khung vẽ canvas 2D dùng chung cho biểu đồ giai đoạn 4.
 *
 * Thay cho `setup()` lặp lại trong ba script gốc (`04-mucnuoc-chart.js`,
 * `05-mucnuoc-stats.js`, `07-flood-routing-sim.js`), nhưng giữ đúng các quy tắc:
 *  - tỉ lệ điểm ảnh `min(devicePixelRatio, 2)` (CLAUDE.md §8) và `setTransform` để vẽ theo CSS px;
 *  - vẽ lại khi đổi kích thước (hãm 80 ms như bản gốc), khi đổi chủ đề/máy chiếu/giảm chuyển động,
 *    và khi font tải xong (tránh chữ nhảy);
 *  - gỡ mọi listener khi rời màn — bản gốc rò rỉ listener (CLAUDE.md §8).
 *
 * Hàm vẽ nhận `(ctx, w, h)` theo CSS px; trạng thái dữ liệu do trang giữ.
 */
import { useEffect, useRef, type RefObject } from 'react';

export type HamVe = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

/** Đọc biến CSS đã tính của `<html>` (custom property đã thay `var()`). */
export function cssVar(name: string): string {
  if (typeof document === 'undefined') return '';
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** Cỡ chữ token (`--fs-0`…`--fs-3`) quy ra px — tự to lên ở chế độ máy chiếu. */
export function coChu(name: 'fs-0' | 'fs-1' | 'fs-2' | 'fs-3' = 'fs-1'): number {
  const rem = parseFloat(cssVar(`--${name}`));
  return Number.isFinite(rem) ? rem * 16 : 13;
}

/** Chuỗi `font` cho canvas theo font giao diện; `dam` = 400/600/700. */
export function fontUi(px: number, dam = 400): string {
  return `${dam} ${px}px ${cssVar('--font-ui') || 'system-ui, sans-serif'}`;
}

/** Chuỗi `font` cho số — font mono của site (ô đọc số, nhãn trục). */
export function fontSo(px: number, dam = 400): string {
  return `${dam} ${px}px ${cssVar('--font-mono') || 'ui-monospace, monospace'}`;
}

/** Bo góc trên của cột (dùng cho biểu đồ cột so sánh) — đường cắt kiểu bản gốc. */
export function cotBoTron(ctx: CanvasRenderingContext2D, x: number, yTop: number, w: number, yBase: number, r: number): void {
  const rr = Math.min(r, w / 2);
  ctx.beginPath();
  ctx.moveTo(x, yBase);
  ctx.lineTo(x, yTop + rr);
  ctx.quadraticCurveTo(x, yTop, x + rr, yTop);
  ctx.lineTo(x + w - rr, yTop);
  ctx.quadraticCurveTo(x + w, yTop, x + w, yTop + rr);
  ctx.lineTo(x + w, yBase);
  ctx.closePath();
}

/**
 * Gắn canvas vào một hàm vẽ.
 *
 * `deps` là danh sách phụ thuộc dữ liệu (mực nước đang chọn, năm, chế độ xem, chỉ số rê chuột…).
 * Khi danh sách này đổi, canvas vẽ lại ngay trong khung hình kế tiếp (gộp nhiều lần đổi trong
 * cùng một khung hình).
 */
export function useCanvas(ve: HamVe, deps: readonly unknown[]): RefObject<HTMLCanvasElement | null> {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const veRef = useRef(ve);
  const redrawRef = useRef<() => void>(() => {});

  // Đồng bộ hàm vẽ vào ref SAU khi render xong (không ghi ref trong lúc render).
  useEffect(() => {
    veRef.current = ve;
  });

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;

    let raf = 0;
    let hen = 0;

    const veNgay = () => {
      const r = cv.getBoundingClientRect();
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      if (w < 10 || h < 10) return; // màn đang ẩn: bỏ qua, ResizeObserver sẽ gọi lại khi hiện
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const bw = Math.max(10, Math.round(w * dpr));
      const bh = Math.max(10, Math.round(h * dpr));
      if (cv.width !== bw || cv.height !== bh) {
        cv.width = bw;
        cv.height = bh;
      }
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      veRef.current(ctx, w, h);
    };

    const henVe = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(veNgay);
    };

    const khiDoiKichThuoc = () => {
      clearTimeout(hen);
      hen = window.setTimeout(henVe, 80);
    };

    redrawRef.current = henVe;

    const ro = new ResizeObserver(khiDoiKichThuoc);
    ro.observe(cv);
    const mo = new MutationObserver(henVe);
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'data-projector', 'data-reduce-motion'],
    });
    const khiZoom = () => henVe();
    window.addEventListener('resize', khiZoom);
    const fonts = document.fonts;
    fonts?.addEventListener?.('loadingdone', henVe);

    henVe();

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(hen);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', khiZoom);
      fonts?.removeEventListener?.('loadingdone', henVe);
      redrawRef.current = () => {};
    };
  }, []);

  useEffect(() => {
    redrawRef.current();
    // `deps` do nơi gọi khai báo; danh sách dài vẫn hợp lệ theo hợp đồng của hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
