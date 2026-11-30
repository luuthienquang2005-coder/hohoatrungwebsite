/**
 * st-chart.ts — biểu đồ cột so sánh thống kê nhiều năm: port `draw()` của
 * `reference/js/05-mucnuoc-stats.js`.
 *
 * Giữ nguyên: trục cao độ làm tròn về bội 2, bước lưới 4 khi dải > 12 m ngược lại 2,
 * bước nhãn năm tuỳ bề rộng cột (10/5/3), cột bo góc trên, năm thiếu vẽ mờ 55 %,
 * đường trung bình đứt nét, cột năm cực trị tô màu đậm.
 */
import type { YearStat } from '../../engine/types.ts';
import { statValue, type StatKind } from '../../engine/wl-stats.ts';
import { vn } from '../../engine/format.ts';
import { cssVar, coChu, cotBoTron, fontSo } from './canvas.ts';

/** Cực trị của loại thống kê đang xem — nguyên văn `ext()`. */
export interface StCucTri {
  hi: YearStat | null;
  lo: YearStat | null;
  avg: number;
  count: number;
}

/** Hình học để trang đặt tooltip và bắt chuột. */
export interface StHinhHoc {
  L: number;
  T: number;
  pw: number;
  ph: number;
  bw: number;
  zLo: number;
  zHi: number;
  Z: (z: number) => number;
  /** Chỉ số dãy năm dưới tọa x; `-1` khi ngoài khung. */
  cotTuX: (mx: number) => number;
}

export interface StVeOptions {
  stats: readonly YearStat[];
  kind: StatKind;
  hi: YearStat | null;
  lo: YearStat | null;
  avg: number;
  /** Chỉ số năm đang rê chuột; `-1` = không có. */
  hov: number;
}

export function veBieuDoSt(ctx: CanvasRenderingContext2D, w: number, h: number, o: StVeOptions): StHinhHoc {
  const L = 44;
  const R = 8;
  const T = 10;
  const B = 24;
  const pw = Math.max(1, w - L - R);
  const ph = Math.max(1, h - T - B);
  const N = o.stats.length;
  const bw = pw / Math.max(1, N);

  const vals: number[] = [];
  for (const r of o.stats) {
    const v = statValue(r, o.kind);
    if (v != null) vals.push(v);
  }
  let lo = Math.floor(Math.min(...vals)) - 2;
  let hi = Math.ceil(Math.max(...vals)) + 1;
  lo = Math.floor(lo / 2) * 2;
  hi = Math.ceil(hi / 2) * 2;
  if (!(hi > lo)) hi = lo + 2;

  const Z = (z: number) => T + ((hi - z) / (hi - lo)) * ph;
  const X = (k: number) => L + k * bw;

  const csLine = cssVar('--line');
  const csMute = cssVar('--mute');
  const csBar = cssVar('--stBar');
  const csHi = cssVar('--stHi');
  const csLo = cssVar('--stLo');
  const px = Math.max(9, coChu('fs-0'));

  ctx.clearRect(0, 0, w, h);
  ctx.font = fontSo(px);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';

  /* ---------- lưới cao độ ---------- */
  const step = hi - lo > 12 ? 4 : 2;
  for (let z = lo; z <= hi; z += step) {
    ctx.strokeStyle = csLine;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.moveTo(L, Math.round(Z(z)) + 0.5);
    ctx.lineTo(L + pw, Math.round(Z(z)) + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = csMute;
    ctx.fillText(vn(z, 2), L - 6, Z(z));
  }

  /* ---------- cột ---------- */
  const y0 = o.stats[0]?.y ?? 0;
  const nhanMoi = bw < 14 ? 10 : bw < 24 ? 5 : 3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  for (let k = 0; k < N; k++) {
    const r = o.stats[k] as YearStat;
    if ((r.y - y0) % nhanMoi === 0) {
      ctx.fillStyle = csMute;
      ctx.font = fontSo(px, 600);
      ctx.fillText(String(r.y), X(k) + bw / 2, T + ph + 7);
    }
    const v = statValue(r, o.kind);
    if (v == null) continue;
    const c = r === o.hi ? csHi : r === o.lo ? csLo : csBar;
    const gap = Math.max(2, bw * 0.22);
    const bx = X(k) + gap / 2;
    const bwv = bw - gap;
    const top = Z(v);
    ctx.fillStyle = c;
    ctx.globalAlpha = o.hov >= 0 && o.hov !== k ? 0.55 : 1;
    if (r.partial) ctx.globalAlpha *= 0.55;
    cotBoTron(ctx, bx, top, bwv, T + ph, 3);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ---------- trung bình + đáy ---------- */
  ctx.strokeStyle = csMute;
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(L, Z(o.avg));
  ctx.lineTo(L + pw, Z(o.avg));
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = csLine;
  ctx.beginPath();
  ctx.moveTo(L, T + ph + 0.5);
  ctx.lineTo(L + pw, T + ph + 0.5);
  ctx.stroke();

  return {
    L,
    T,
    pw,
    ph,
    bw,
    zLo: lo,
    zHi: hi,
    Z,
    cotTuX: (mx: number) => {
      const k = Math.floor((mx - L) / bw);
      return k < 0 || k >= N ? -1 : k;
    },
  };
}
