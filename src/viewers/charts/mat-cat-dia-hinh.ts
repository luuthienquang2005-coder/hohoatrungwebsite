/**
 * mat-cat-dia-hinh.ts — biểu đồ mặt cắt địa hình nhiều năm (canvas 2D).
 *
 * Port NGUYÊN VĂN `draw()` + `nice()` trong `terrain3D()` của bản gốc
 * (`reference/js/03-app-main.js` dòng 1226–1246), giữ đúng:
 *  - trục Y "đẹp" bằng `nice()` trên khoảng [lo,hi] đã nới 8 % mỗi đầu;
 *  - trục X theo cự ly dọc tuyến (`V0`,`V1` là chỉ số mẫu đang xem, không phải mét);
 *  - nhãn số lẻ phụ thuộc bước chia: `sy<1 ? 1 : 0` cho trục Z, `sx<1 ? 1 : 0` cho trục cự ly;
 *  - tô nước chỉ trên các đoạn `wet` liên tiếp của bộ ĐANG XEM;
 *  - nền địa hình dưới tuyến đang xem (gradient xanh ô-liu → nâu);
 *  - vạch rê chuột `#00b8d4` + chấm trên từng tuyến.
 *
 * Khác bản gốc (chỉ phần trình bày, không đổi số): font lấy từ token của site (tự to lên ở
 * chế độ máy chiếu), màu lấy từ token, nhãn A/B lấy từ `content/dia-hinh.json`.
 */
import { vn } from '../../engine/format.ts';
import { cssVar, fontSo, fontUi } from './canvas.ts';

/** Một tuyến cao độ của một bộ địa hình (dữ liệu do worker trả về). */
export interface MatCatTuyen {
  id: string;
  ten: string;
  z: Float32Array;
  cur: boolean;
  color: string;
}

/** Dữ liệu mặt cắt sau khi lấy mẫu. */
export interface MatCatDuLieu {
  /** A, B dạng `[E, N]` (Easting, Northing). */
  A: readonly [number, number];
  B: readonly [number, number];
  /** Chiều dài tuyến (m). */
  L: number;
  /** Số đoạn mẫu (`0…n` là n+1 mẫu). */
  n: number;
  S: MatCatTuyen[];
  /** Ô ngập theo từng mẫu (bộ đang xem). */
  wet: Uint8Array;
}

/** Trạng thái khung nhìn/biểu diễn của biểu đồ. */
export interface MatCatKhung {
  /** Chỉ số mẫu đầu/cuối đang xem (zoom/pan). */
  V0: number;
  V1: number;
  /** `true` = ẩn tuyến đó. */
  hide: Readonly<Record<string, boolean>>;
  /** Hiện dải nước theo mực nước đang xem. */
  water: boolean;
  /** Mực nước đang xem (m). */
  wl: number;
  /** Chỉ số mẫu đang rê chuột; -1 = không. */
  hov: number;
  /** Nhãn A/B (content), dùng cho ô chữ ở hai đầu tuyến. */
  nhanA: string;
  nhanB: string;
}

/** Hình học quy đổi chỉ số mẫu ↔ toạ độ vẽ (để nơi gọi xử lý rê chuột/kéo). */
export interface MatCatHinhHoc {
  /** Biên trái vùng vẽ (px CSS). */
  l: number;
  /** Bề rộng vùng vẽ. */
  pw: number;
  /** Chỉ số mẫu → x. */
  X: (k: number) => number;
  /** Cao độ → y. */
  Y: (z: number) => number;
  /** Vùng vẽ (để vẽ vạch chia). */
  t: number;
  ph: number;
}

/**
 * Bước chia "đẹp" — port `nice()` của bản gốc: 1 / 2 / 5 / 10 × 10ⁿ.
 * `r ≤ 0` (khoảng cao độ bằng 0) trả 1 để tránh chia cho 0.
 */
export function nice(r: number): number {
  if (!(r > 0) || !Number.isFinite(r)) return 1;
  const s = Math.pow(10, Math.floor(Math.log10(r)));
  const m = r / s;
  return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * s;
}

/** Màu nước của mặt cắt — giữ nguyên giá trị bản gốc (cùng bộ màu với biểu đồ Điều tiết). */
const NUOC_FILL = 'rgba(42,116,168,.32)';
const NUOC_STROKE = '#2a74a8';
const HOV = '#00b8d4';

/**
 * Vẽ mặt cắt. Trả hình học để nơi gọi quy đổi con trỏ → chỉ số mẫu.
 * `null` khi vùng vẽ quá nhỏ (giống bản gốc trả sớm khi `pn.hidden`).
 */
export function veMatCat(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  d: MatCatDuLieu,
  k: MatCatKhung,
): MatCatHinhHoc | null {
  if (w < 40 || h < 40) return null;
  const l = 58;
  const rr = 16;
  const t = 10;
  const b = 28;
  const pw = w - l - rr;
  const ph = h - t - b;
  if (pw < 20 || ph < 20) return null;

  const k0 = Math.max(0, Math.floor(k.V0));
  const k1 = Math.min(d.n, Math.ceil(k.V1));
  const vis = d.S.filter((s) => !k.hide[s.id]);

  let lo = 1e9;
  let hi = -1e9;
  for (const s of vis) {
    for (let i = k0; i <= k1; i++) {
      const z = s.z[i] as number;
      if (z === z) {
        if (z < lo) lo = z;
        if (z > hi) hi = z;
      }
    }
  }
  if (k.water) {
    let any = false;
    for (let i = k0; i <= k1; i++) if (d.wet[i]) any = true;
    if (any) {
      hi = Math.max(hi, k.wl);
      lo = Math.min(lo, k.wl);
    }
  }
  if (lo > hi) {
    lo = 0;
    hi = 10;
  }
  const pad = Math.max(1, (hi - lo) * 0.08);
  lo -= pad;
  hi += pad;
  const sy = nice((hi - lo) / 5);
  lo = Math.floor(lo / sy) * sy;
  hi = Math.ceil(hi / sy) * sy;

  const span = k.V1 - k.V0;
  const X = (i: number): number => l + ((i - k.V0) / (span || 1)) * pw;
  const Y = (z: number): number => t + ((hi - z) / (hi - lo || 1)) * ph;

  const ink = cssVar('--ink') || '#0c2340';
  const mute = cssVar('--ink-3') || '#5c7186';
  const line = cssVar('--line') || '#c3d2de';

  ctx.clearRect(0, 0, w, h);
  ctx.font = fontSo(12);
  ctx.fillStyle = ink;
  ctx.strokeStyle = mute;

  /* ---------- lưới ngang + nhãn cao độ ---------- */
  for (let v = lo; v <= hi + 1e-6; v += sy) {
    const yy = Math.round(Y(v)) + 0.5;
    ctx.setLineDash([10, 3, 2, 3]);
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.moveTo(l, yy);
    ctx.lineTo(l + pw, yy);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.setLineDash([]);
    ctx.textAlign = 'right';
    ctx.fillText(`${vn(v, sy < 1 ? 1 : 0)} m`, l - 6, yy + 4);
  }

  /* ---------- vạch chia dọc + nhãn cự ly ---------- */
  const d0 = (d.L * k.V0) / d.n;
  const d1 = (d.L * k.V1) / d.n;
  const sx = nice((d1 - d0) / 6);
  ctx.textAlign = 'center';
  for (let dd = Math.ceil(d0 / sx) * sx; dd <= d1 + 1e-6; dd += sx) {
    const xx = l + ((dd - d0) / (d1 - d0 || 1)) * pw;
    ctx.beginPath();
    ctx.moveTo(xx, t + ph);
    ctx.lineTo(xx, t + ph + 5);
    ctx.stroke();
    ctx.fillText(`${vn(dd, sx < 1 ? 1 : 0)} m`, xx, t + ph + 18);
  }
  ctx.textAlign = 'left';

  /* ---------- nhãn A / B ở hai đầu tuyến ---------- */
  ctx.font = fontUi(12, 700);
  if (k.V0 <= 0) {
    ctx.fillStyle = cssVar('--ok') || '#1d6b3a';
    ctx.fillText(k.nhanA, l + 2, t + 12);
  }
  if (k.V1 >= d.n) {
    ctx.fillStyle = cssVar('--bad') || '#a01f28';
    ctx.textAlign = 'right';
    ctx.fillText(k.nhanB, l + pw - 2, t + 12);
    ctx.textAlign = 'left';
  }

  /* ---------- phần vẽ bị cắt trong khung ---------- */
  ctx.save();
  ctx.beginPath();
  ctx.rect(l, t, pw, ph);
  ctx.clip();

  const cur = vis.find((s) => s.cur);
  if (k.water && cur) {
    ctx.fillStyle = NUOC_FILL;
    ctx.strokeStyle = NUOC_STROKE;
    ctx.lineWidth = 1.5;
    for (let i = 0; i <= d.n; i++) {
      if (!d.wet[i] || (cur.z[i] as number) !== (cur.z[i] as number)) continue;
      let j = i;
      while (j + 1 <= d.n && d.wet[j + 1] && (cur.z[j + 1] as number) === (cur.z[j + 1] as number)) j++;
      ctx.beginPath();
      ctx.moveTo(X(i), Y(k.wl));
      for (let q = i; q <= j; q++) ctx.lineTo(X(q), Y(cur.z[q] as number));
      ctx.lineTo(X(j), Y(k.wl));
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(X(i), Y(k.wl));
      ctx.lineTo(X(j), Y(k.wl));
      ctx.stroke();
      i = j;
    }
  }

  /* ---------- các tuyến ---------- */
  for (const s of vis) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.cur ? 2.2 : 1.6;
    ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= d.n; i++) {
      const z = s.z[i] as number;
      if (z !== z) {
        pen = false;
        continue;
      }
      if (pen) ctx.lineTo(X(i), Y(z));
      else ctx.moveTo(X(i), Y(z));
      pen = true;
    }
    ctx.stroke();

    if (s.cur) {
      const gr = ctx.createLinearGradient(0, t, 0, t + ph);
      gr.addColorStop(0, 'rgba(120,150,80,.30)');
      gr.addColorStop(1, 'rgba(120,100,70,.10)');
      ctx.fillStyle = gr;
      let i = 0;
      while (i <= d.n) {
        while (i <= d.n && (s.z[i] as number) !== (s.z[i] as number)) i++;
        if (i > d.n) break;
        const i0 = i;
        ctx.beginPath();
        ctx.moveTo(X(i0), t + ph);
        while (i <= d.n && (s.z[i] as number) === (s.z[i] as number)) {
          ctx.lineTo(X(i), Y(s.z[i] as number));
          i++;
        }
        ctx.lineTo(X(i - 1), t + ph);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  ctx.restore();

  /* ---------- khung ---------- */
  ctx.strokeStyle = line;
  ctx.lineWidth = 1;
  ctx.strokeRect(l + 0.5, t + 0.5, pw, ph);

  /* ---------- vạch rê chuột ---------- */
  if (k.hov >= 0 && k.hov <= d.n) {
    const hx = X(k.hov);
    ctx.strokeStyle = HOV;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(hx, t);
    ctx.lineTo(hx, t + ph);
    ctx.stroke();
    ctx.setLineDash([]);
    for (const s of vis) {
      const z = s.z[k.hov] as number;
      if (z !== z) continue;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(hx, Y(z), 3.5, 0, 7);
      ctx.fill();
    }
  }

  return { l, pw, X, Y, t, ph };
}

/** Quy đổi vị trí con trỏ (px trong canvas CSS) → chỉ số mẫu; `-1` = ngoài vùng vẽ. */
export function chiSoTaiMatCat(h: MatCatHinhHoc, px: number, n: number, V0: number, V1: number): number {
  const k = Math.round(V0 + ((px - h.l) / h.pw) * (V1 - V0));
  return k < 0 || k > n ? -1 : k;
}

/** Phóng/giữ khoảng đang xem quanh con trỏ — port phần `wheel` của bản gốc. */
export function thuPhongMatCat(
  px: number,
  h: MatCatHinhHoc,
  V0: number,
  V1: number,
  n: number,
  ra: boolean,
): { V0: number; V1: number } {
  let f = (px - h.l) / h.pw;
  f = Math.max(0, Math.min(1, f));
  const c = V0 + f * (V1 - V0);
  let w = (V1 - V0) * (ra ? 1.25 : 0.8);
  w = Math.max(Math.min(n, 20), Math.min(n, w));
  let a0 = Math.max(0, c - f * w);
  let a1 = a0 + w;
  if (a1 > n) {
    a1 = n;
    a0 = a1 - w;
  }
  return { V0: a0, V1: a1 };
}
