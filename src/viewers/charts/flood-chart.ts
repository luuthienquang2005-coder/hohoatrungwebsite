/**
 * flood-chart.ts — biểu đồ hai trục của mô phỏng lũ: port `draw()`/`frame()` của
 * `reference/js/07-flood-routing-sim.js`.
 *
 * Giữ nguyên: trục trái lưu lượng (m³/s) chia đều theo `nice()` = [50,100,200,250,500],
 * trục phải mực nước hồ đặt cố định đỉnh 46 m và cùng số vạch với trục trái, 3 mốc cao trình
 * cao nhất dùng màu ngữ nghĩa, nét mờ vẽ trước nét đậm (vệt quá khứ), con trỏ gạch đứt.
 *
 * Khác bản gốc chỉ ở trình bày: DPR ≤ 2, màu đọc từ token, nhãn độ dày theo `--fs-0`.
 */
import type { FloodSimResult } from '../../engine/types.ts';
import { cssVar, coChu, fontUi, fontSo } from './canvas.ts';

/** Mốc cao trình trên nền biểu đồ — thứ tự cột của `content/mo-phong-lu.json → moc`. */
export type MocLu = readonly [z: number, nhan: string, mau: string, dash: readonly number[], nhanNgan: string];

export interface FloodVeOptions {
  sim: FloodSimResult;
  /** Chỉ số bước thời gian đang xem (`idx()`). */
  i: number;
  moc: readonly MocLu[];
}

export interface FloodHinhHoc {
  L: number;
  T: number;
  pw: number;
  ph: number;
  /** Trục x: giờ → px. */
  X: (t: number) => number;
  /** Trục trái: lưu lượng. */
  Y: (q: number) => number;
  /** Trục phải: mực nước hồ. */
  ZY: (z: number) => number;
  zLo: number;
  zHi: number;
  qHi: number;
}

/** Thang trục lưu lượng — nguyên văn `nice()`. */
export function nice(v: number): number {
  const s = [50, 100, 200, 250, 500];
  for (const x of s) if (v / x <= 7) return x;
  return 500;
}

export function veBieuDoLu(ctx: CanvasRenderingContext2D, w: number, h: number, o: FloodVeOptions): FloodHinhHoc {
  const sm = w < 600;
  const L = 48;
  const R = sm ? 40 : 48;
  const T = 10;
  const B = 24;
  const pw = Math.max(1, w - L - R);
  const ph = Math.max(1, h - T - B);
  const sim = o.sim;
  const N = sim.t.length - 1;
  const px = Math.max(9, coChu('fs-0'));

  /* ---------- thang trục ---------- */
  const qm = Math.max(sim.qi[sim.iQi] as number, sim.qo[sim.iQo] as number);
  const st = nice(qm * 1.1);
  let nq = Math.ceil((qm * 1.08) / st);
  const qHi = nq * st;
  let zlo = 46 - nq;
  const zhi = 46;
  if (Math.min(sim.z[0] as number, o.moc[0]?.[0] ?? 41.1) - 0.5 < zlo) {
    nq = Math.ceil(46 - Math.min(sim.z[0] as number, o.moc[0]?.[0] ?? 41.1) + 0.5);
    zlo = 46 - nq;
  }

  const X = (t: number) => L + (t / sim.tend) * pw;
  const Y = (q: number) => T + ((qHi - q) / qHi) * ph;
  const ZY = (z: number) => T + ((zhi - z) / (zhi - zlo)) * ph;

  const csLine = cssVar('--line');
  const csMute = cssVar('--mute');
  const csPanel = cssVar('--panel');
  const csQi = cssVar('--flQi');
  const csQo = cssVar('--flQo');
  const csZ = cssVar('--flZ');

  ctx.clearRect(0, 0, w, h);
  ctx.font = fontSo(px);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 1;

  /* ---------- lưới trái (m³/s) ---------- */
  for (let v = 0; v <= qHi + 1e-9; v += st) {
    ctx.strokeStyle = csLine;
    ctx.beginPath();
    ctx.moveTo(L, Math.round(Y(v)) + 0.5);
    ctx.lineTo(L + pw, Math.round(Y(v)) + 0.5);
    ctx.stroke();
    ctx.fillStyle = csMute;
    ctx.fillText(String(v), L - 6, Y(v));
  }

  /* ---------- trục thời gian ---------- */
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const ts = sim.tend > 16 ? 4 : 2;
  for (let t = 0; t <= sim.tend + 1e-9; t += ts) {
    ctx.fillStyle = csMute;
    ctx.fillText(`${t}h`, X(t), T + ph + 7);
    ctx.strokeStyle = csLine;
    ctx.beginPath();
    ctx.moveTo(Math.round(X(t)) + 0.5, T + ph);
    ctx.lineTo(Math.round(X(t)) + 0.5, T + ph + 4);
    ctx.stroke();
  }

  /* ---------- trục phải (m, mực nước hồ) ---------- */
  ctx.font = fontSo(px);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = csZ;
  for (let z = zlo; z <= zhi; z++) ctx.fillText(String(z), L + pw + 6, ZY(z));

  /* ---------- nhãn đơn vị (đúng chỗ bản gốc: 'm³/s' trong khung, 'm' mép phải) ---------- */
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillStyle = csMute;
  ctx.fillText('m³/s', L + 4, T + 2);
  ctx.textAlign = 'right';
  ctx.fillText('m', L + pw - 4, T + 2);

  /* ---------- mốc cao trình ---------- */
  for (const l of o.moc) {
    const y = ZY(l[0]);
    ctx.strokeStyle = cssVar(l[2]);
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = 0.85;
    if (l[3].length) ctx.setLineDash([...l[3]]);
    ctx.beginPath();
    ctx.moveTo(L, y);
    ctx.lineTo(L + pw, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = cssVar(l[2]);
    ctx.font = fontUi(sm ? 10 : px, 600);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillText(sm ? l[4] : l[1], L + pw - 4, y - 2);
  }

  /* ---------- đường ---------- */
  const veDuong = (arr: Float64Array, Yf: (v: number) => number, i1: number, mau: string, day: number, alpha: number) => {
    ctx.strokeStyle = mau;
    ctx.lineWidth = day;
    ctx.globalAlpha = alpha;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let k = 0; k <= i1; k += k + 4 <= i1 ? 4 : 1) {
      const cx = X(sim.t[k] as number);
      const cy = Yf(arr[k] as number);
      if (k === 0) ctx.moveTo(cx, cy);
      else ctx.lineTo(cx, cy);
    }
    ctx.stroke();
    ctx.globalAlpha = 1;
  };

  veDuong(sim.qi, Y, N, csQi, 1.5, 0.18);
  veDuong(sim.qo, Y, N, csQo, 1.5, 0.18);
  veDuong(sim.z, ZY, N, csZ, 1.5, 0.18);

  /* ---------- con trỏ ---------- */
  const cxp = Math.round(X(sim.t[o.i] as number)) + 0.5;
  ctx.strokeStyle = csMute;
  ctx.globalAlpha = 0.5;
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cxp, T);
  ctx.lineTo(cxp, T + ph);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  veDuong(sim.qi, Y, o.i, csQi, 2.5, 1);
  veDuong(sim.qo, Y, o.i, csQo, 2.5, 1);
  veDuong(sim.z, ZY, o.i, csZ, 2.5, 1);

  const cham = (arr: Float64Array, Yf: (v: number) => number, mau: string) => {
    ctx.fillStyle = mau;
    ctx.strokeStyle = csPanel;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(X(sim.t[o.i] as number), Yf(arr[o.i] as number), 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  cham(sim.qi, Y, csQi);
  cham(sim.qo, Y, csQo);
  cham(sim.z, ZY, csZ);

  return { L, T, pw, ph, X, Y, ZY, zLo: zlo, zHi: zhi, qHi };
}
