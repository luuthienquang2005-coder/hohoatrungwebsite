/**
 * mn-heat.ts — bản đồ nhiệt nhiều năm: port `heat()` của `reference/js/04-mucnuoc-chart.js`.
 *
 * Mỗi hàng một năm, mỗi ô một ngày; màu nội suy tuyến tính giữa các mốc `STOPS` (đơn vị cm
 * trong dữ liệu gốc, ở đây m). Ô thiếu dùng màu `--chip`, năm thường được vẽ thêm ô trống ở
 * vị trí 29/2 (vị trí 59) như bản gốc.
 */
import type { WaterLevelData } from '../../engine/types.ts';
import { isLeap, dayPos } from '../../engine/wl-stats.ts';
import { cssVar, coChu, fontUi, fontSo } from './canvas.ts';

export interface MnHeatOptions {
  data: WaterLevelData;
  nam: number;
  cheDo: 'nam' | 'all' | 'ss';
  stops: ReadonlyArray<readonly [number, string]>;
  tenThang: readonly string[];
}

/** Hình học để bắt sự kiện chọn ô. */
export interface HeatHinhHoc {
  L: number;
  T: number;
  pw: number;
  rowH: number;
  soNam: number;
}

/** MDAY 12 tháng trên trục 366 (đã chèn 29/2). */
const MDAY = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;

function hex(h: string): [number, number, number] {
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
}

/** Màu tại cao trình z (m) — nguyên văn `col()` của bản gốc. */
export function mauTheoZ(z: number, stops: ReadonlyArray<readonly [number, string]>): [number, number, number] {
  const first = stops[0];
  if (!first) return [0, 0, 0];
  if (z <= first[0]) return hex(first[1]);
  for (let i = 1; i < stops.length; i++) {
    const b = stops[i] as readonly [number, string];
    if (z <= b[0]) {
      const a = stops[i - 1] as readonly [number, string];
      const t = (z - a[0]) / (b[0] - a[0]);
      const A = hex(a[1]);
      const B = hex(b[1]);
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t];
    }
  }
  return hex((stops[stops.length - 1] as readonly [number, string])[1]);
}

/** Chiều cao hàng của bản gốc: 9 px khi màn hẹp (< 560), ngược lại 12 px. */
export function chieuCaoHang(rongMan: number): number {
  return rongMan < 560 ? 9 : 12;
}

/** Chiều cao CSS của canvas (bản gốc đặt inline `NY·rowH + 26`). */
export function chieuCaoHeat(soNam: number, rowH: number): number {
  return soNam * rowH + 26;
}

export function veHeat(ctx: CanvasRenderingContext2D, w: number, h: number, o: MnHeatOptions, rowH: number): HeatHinhHoc {
  const L = 40;
  const R = 8;
  const T = 4;
  const pw = Math.max(1, w - L - R);
  const soNam = o.data.d.length;
  const csChip = cssVar('--chip');
  const csMute = cssVar('--mute');
  const csAcc = cssVar('--acc');
  const csInk = cssVar('--ink');

  ctx.clearRect(0, 0, w, h);
  const cw = pw / 366;

  for (let k = 0; k < soNam; k++) {
    const y = o.data.y0 + k;
    const a = o.data.d[k] ?? [];
    const ry = T + k * rowH;
    for (let i = 0; i < a.length; i++) {
      const p = dayPos(y, i);
      const raw = a[i];
      if (raw == null) ctx.fillStyle = csChip;
      else {
        const c = mauTheoZ(raw / 100, o.stops);
        ctx.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
      }
      ctx.fillRect(L + p * cw, ry, cw + 0.6, rowH - 1);
      if (p === 58 && !isLeap(y)) ctx.fillRect(L + 59 * cw, ry, cw + 0.6, rowH - 1);
    }
    ctx.fillStyle = y === o.nam && o.cheDo !== 'ss' ? csAcc : csMute;
    ctx.font = fontUi(Math.max(9, coChu('fs-0')), y === o.nam && o.cheDo !== 'ss' ? 600 : 400);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    if (y % 2 === 0 || (y === o.nam && o.cheDo !== 'ss') || rowH >= 12) ctx.fillText(String(y), L - 6, ry + rowH / 2);
  }

  if (o.cheDo === 'nam') {
    const ky = o.nam - o.data.y0;
    ctx.strokeStyle = csInk;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(L - 1, T + ky * rowH - 1, pw + 2, rowH + 1);
  }

  ctx.fillStyle = csMute;
  ctx.font = fontSo(Math.max(9, coChu('fs-0')));
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let m = 0; m < 12; m++) {
    const p0 = (MDAY[m] as number) + (m >= 2 ? 1 : 0);
    ctx.fillText(rowH < 12 ? String(m + 1) : (o.tenThang[m] ?? String(m + 1)), L + (p0 + 15) * cw, T + soNam * rowH + 8);
  }

  return { L, T, pw, rowH, soNam };
}

/** Ô dưới con trỏ → { năm, chỉ số ngày } hoặc `null`. Nguyên văn `hpick()`. */
export function pickHeat(data: WaterLevelData, g: HeatHinhHoc, mx: number, my: number): { y: number; i: number } | null {
  const k = Math.floor((my - g.T) / g.rowH);
  const p = Math.floor(((mx - g.L) / g.pw) * 366);
  if (k < 0 || k >= g.soNam || p < 0 || p > 365) return null;
  const y = data.y0 + k;
  const i = isLeap(y) ? p : p === 59 ? -1 : p > 59 ? p - 1 : p;
  return { y, i: i < 0 ? 58 : i };
}
