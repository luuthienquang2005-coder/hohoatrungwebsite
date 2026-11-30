/**
 * mn-chart.ts — biểu đồ mực nước thực đo: port `draw()`/`hover()` của
 * `reference/js/04-mucnuoc-chart.js`, giữ nguyên bố cục, bước trục, độ dày nét và quy tắc
 * gãy đường ở ngày thiếu.
 *
 * Khác bản gốc chỉ ở phần trình bày (đọc màu từ token CSS, font tự host, DPR ≤ 2) và việc
 * đánh dấu 10 điểm nghi vấn D6 — CHỈ vẽ thêm vòng tròn, KHÔNG sửa hay loại số liệu.
 */
import type { WaterLevelData } from '../../engine/types.ts';
import { dayPos, valueAt, ddmmyyyy, yearKpis } from '../../engine/wl-stats.ts';
import { vn } from '../../engine/format.ts';
import { cssVar, fontUi, fontSo } from './canvas.ts';

export interface DuongThamChieu {
  k: string;
  z: number;
  ten: string;
  mau: string; // tên biến CSS, ví dụ '--mnGC'
  dash: readonly number[];
  all: boolean;
}

export interface MnVeOptions {
  data: WaterLevelData;
  cheDo: 'nam' | 'all';
  nam: number;
  zmin: number;
  zmax: number;
  mndbt: number;
  mnc: number;
  refs: readonly DuongThamChieu[];
  tenThang: readonly string[];
  /** Vị trí con trỏ trên trục x (CSS px) hoặc `null`. */
  hov: number | null;
  /** Các ngày nghi vấn D6 ở dạng `YYYY-MM-DD`. */
  nghiVan: ReadonlySet<string>;
  /** Bật/tắt vòng đánh dấu nghi vấn. */
  hienNghiVan: boolean;
}

/** Hình học để trang tính tooltip và bắt click trên canvas. */
export interface MnHinhHoc {
  L: number;
  T: number;
  pw: number;
  ph: number;
  NX: number;
  W: number;
  H: number;
  offs: number[];
  /** Vị trí x của một điểm trên trục (ngày thường 366 vị trí, hoặc gộp toàn chuỗi). */
  X: (p: number) => number;
  /** Vị trí y của cao trình. */
  Z: (z: number) => number;
  /** Đổi tọa x chuột sang chỉ số điểm và ngược lại. */
  chiSoTuX: (mx: number) => number;
}

/** MDAY của bản gốc — mùng 1 của 12 tháng trên trục 366 vị trí (đã gồm 29/2). */
const MDAY = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;

/** Thông tin một điểm dưới con trỏ — dùng để dựng tooltip trong React. */
export interface DiemHoverMn {
  p: number;
  nam: number;
  i: number;
  ngay: string;
  giaTri: number | null;
  nghiVan: boolean;
  /** Chế độ toàn chuỗi: nhấp để xem riêng năm này. */
  coTheChonNam: boolean;
}

export function thongSoMn(data: WaterLevelData): { y0: number; soNam: number; tongNgay: number; offs: number[] } {
  const offs: number[] = [];
  let tong = 0;
  for (const a of data.d) {
    offs.push(tong);
    tong += a.length;
  }
  return { y0: data.y0, soNam: data.d.length, tongNgay: tong, offs };
}

/** Tìm chỉ số điểm từ tọa độ x (CSS px), kẹp trong [0, NX−1]. */
export function chiSoMn(g: MnHinhHoc, mx: number): number {
  const p = Math.round(((mx - g.L) / g.pw) * (g.NX - 1));
  return Math.max(0, Math.min(g.NX - 1, p));
}

/** Đọc điểm tại chỉ số p, kể cả trong chế độ toàn chuỗi. */
export function diemTai(g: MnHinhHoc, data: WaterLevelData, cheDo: 'nam' | 'all', nam: number, p: number): DiemHoverMn {
  if (cheDo === 'nam') {
    const le = nam % 4 === 0 && (nam % 100 !== 0 || nam % 400 === 0);
    const i = le ? p : p === 59 ? 58 : p > 59 ? p - 1 : p;
    return {
      p,
      nam,
      i,
      ngay: ddmmyyyy(nam, i),
      giaTri: valueAt(data, nam, i),
      nghiVan: false,
      coTheChonNam: false,
    };
  }
  let k = 0;
  while (k < data.d.length - 1 && (g.offs[k + 1] ?? 0) <= p) k++;
  const y = data.y0 + k;
  const i = p - (g.offs[k] ?? 0);
  return { p, nam: y, i, ngay: ddmmyyyy(y, i), giaTri: valueAt(data, y, i), nghiVan: false, coTheChonNam: true };
}

function namTuIso(iso: string): number {
  return Number(iso.slice(0, 4));
}

/** Chỉ số ngày trong năm của một chuỗi ISO (D6). */
function iTuIso(iso: string): number {
  const d = new Date(`${iso}T00:00:00Z`);
  return Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000);
}

/**
 * Vẽ biểu đồ. Trả hình học để trang đặt tooltip / bắt sự kiện.
 */
export function veBieuDoMn(ctx: CanvasRenderingContext2D, w: number, h: number, o: MnVeOptions): MnHinhHoc {
  const nar = w < 560;
  const L = nar ? 38 : 46;
  const R = nar ? 8 : 118;
  const T = 12;
  const B = 28;
  const pw = Math.max(1, w - L - R);
  const ph = Math.max(1, h - T - B);
  const all = o.cheDo === 'all';
  const { tongNgay, offs } = thongSoMn(o.data);
  const NX = all ? Math.max(2, tongNgay) : 366;
  const X = (p: number) => L + (p / (NX - 1)) * pw;
  const Z = (z: number) => T + ((o.zmax - z) / (o.zmax - o.zmin)) * ph;
  const g: MnHinhHoc = { L, T, pw, ph, NX, W: w, H: h, offs, X, Z, chiSoTuX: () => 0 };
  g.chiSoTuX = (mx: number) => chiSoMn(g, mx);

  const csLine = cssVar('--line');
  const csMute = cssVar('--mute');
  const csInk = cssVar('--ink');
  const csPanel = cssVar('--panel');
  const csNone = cssVar('--none');
  const csMn = cssVar('--mnLine');

  ctx.clearRect(0, 0, w, h);
  ctx.lineWidth = 1;

  /* ---------- lưới cao trình + ngày ---------- */
  const f0 = fontSo(Math.max(9, coChuSmall()));
  ctx.font = f0;
  ctx.fillStyle = csMute;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let z = o.zmin; z <= o.zmax; z += 2) {
    ctx.strokeStyle = csLine;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(L, Math.round(Z(z)) + 0.5);
    ctx.lineTo(L + pw, Math.round(Z(z)) + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillText(vn(z, 0), L - 6, Z(z));
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  if (!all) {
    for (let m = 0; m < 12; m++) {
      const p0 = (MDAY[m] as number) + (m >= 2 ? 1 : 0);
      const p1 = m < 11 ? (MDAY[m + 1] as number) + (m + 1 >= 2 ? 1 : 0) : 366;
      ctx.strokeStyle = csLine;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(Math.round(X(p0)) + 0.5, T);
      ctx.lineTo(Math.round(X(p0)) + 0.5, T + ph);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillText(nar ? String(m + 1) : (o.tenThang[m] ?? String(m + 1)), X((p0 + p1) / 2), T + ph + 7);
    }
  } else {
    for (let k = 0; k < o.data.d.length; k++) {
      const y = o.data.y0 + k;
      const px = X(offs[k] ?? 0);
      ctx.strokeStyle = csLine;
      ctx.globalAlpha = y % 5 === 0 ? 0.9 : 0.35;
      ctx.beginPath();
      ctx.moveTo(Math.round(px) + 0.5, T);
      ctx.lineTo(Math.round(px) + 0.5, T + ph);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (y % (nar ? 10 : 5) === 0) ctx.fillText(String(y), px, T + ph + 7);
    }
  }

  /* ---------- đường tham chiếu ---------- */
  for (const r of o.refs) {
    if (r.all && !all) continue;
    ctx.strokeStyle = cssVar(r.mau);
    ctx.lineWidth = r.k === 'mndbt' || r.k === 'mnc' ? 1.8 : 1.4;
    ctx.setLineDash([...r.dash]);
    ctx.beginPath();
    ctx.moveTo(L, Z(r.z));
    ctx.lineTo(L + pw, Z(r.z));
    ctx.stroke();
    ctx.setLineDash([]);
    if (!nar) {
      ctx.fillStyle = cssVar(r.mau);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = fontUi(Math.max(9, coChuSmall()), 600);
      let ty = Z(r.z);
      if (r.k === 'mndgc') ty += 2;
      if (r.k === 'dinh') ty -= 2;
      ctx.fillText(r.ten, L + pw + 6, ty);
      ctx.font = f0;
    }
  }

  /* ---------- chuỗi mực nước ---------- */
  const veChuoi = (nam: number, mau: string, day: number) => {
    const a = o.data.d[nam - o.data.y0] ?? [];
    ctx.strokeStyle = mau;
    ctx.lineWidth = day;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let on = false;
    for (let i = 0; i < a.length; i++) {
      const raw = a[i];
      if (raw == null) {
        on = false;
        continue;
      }
      const px = X(all ? (offs[nam - o.data.y0] ?? 0) + i : dayPos(nam, i));
      const py = Z(raw / 100);
      if (on) ctx.lineTo(px, py);
      else {
        ctx.moveTo(px, py);
        on = true;
      }
    }
    ctx.stroke();
  };

  if (!all) {
    veChuoi(o.nam, csMn, 2.4);
    const s = yearKpis(o.data, o.nam, o.mndbt, o.mnc);
    if (!s.empty) {
      veDiemCucTri(ctx, X(dayPos(o.nam, s.im)), Z(s.max as number), csMn, vn(s.max as number), -1, w, csPanel, csInk);
      veDiemCucTri(ctx, X(dayPos(o.nam, s.inMin)), Z(s.min as number), csMn, vn(s.min as number), 1, w, csPanel, csInk);
    }
    if (s.miss) {
      const a = o.data.d[o.nam - o.data.y0] ?? [];
      ctx.fillStyle = csNone;
      ctx.globalAlpha = 0.18;
      for (let i = 0; i < a.length; i++) {
        if (a[i] == null) ctx.fillRect(X(dayPos(o.nam, i)) - pw / 732, T, pw / 366 + 0.5, ph);
      }
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.strokeStyle = csMn;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    let on = false;
    for (let k = 0; k < o.data.d.length; k++) {
      const a = o.data.d[k] ?? [];
      const base = offs[k] ?? 0;
      for (let i = 0; i < a.length; i++) {
        const raw = a[i];
        if (raw == null) {
          on = false;
          continue;
        }
        const px = X(base + i);
        const py = Z(raw / 100);
        if (on) ctx.lineTo(px, py);
        else {
          ctx.moveTo(px, py);
          on = true;
        }
      }
    }
    ctx.stroke();
  }

  /* ---------- điểm nghi vấn D6: CHỈ đánh dấu, không đổi số liệu ---------- */
  if (o.hienNghiVan && o.nghiVan.size) {
    ctx.strokeStyle = cssVar('--warn');
    ctx.lineWidth = 1.6;
    for (const iso of o.nghiVan) {
      const y = namTuIso(iso);
      const i = iTuIso(iso);
      const v = valueAt(o.data, y, i);
      if (v == null) continue;
      let p: number;
      if (all) p = (offs[y - o.data.y0] ?? 0) + i;
      else {
        if (y !== o.nam) continue;
        p = dayPos(y, i);
      }
      if (p < 0 || p > NX - 1) continue;
      ctx.beginPath();
      ctx.arc(X(p), Z(v), 5, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /* ---------- khung ---------- */
  ctx.strokeStyle = csLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(L + 0.5, T + 0.5, pw - 1, ph - 1);

  /* ---------- con trỏ ---------- */
  if (o.hov != null && o.hov >= L && o.hov <= L + pw) {
    const p = chiSoMn(g, o.hov);
    const d = diemTai(g, o.data, o.cheDo, o.nam, p);
    const px = X(p);
    ctx.save();
    ctx.strokeStyle = csInk;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(Math.round(px) + 0.5, T);
    ctx.lineTo(Math.round(px) + 0.5, T + ph);
    ctx.stroke();
    ctx.restore();
    if (d.giaTri != null) {
      ctx.fillStyle = csMn;
      ctx.beginPath();
      ctx.arc(px, Z(d.giaTri), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = csPanel;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  return g;
}

function coChuSmall(): number {
  const rem = parseFloat(cssVar('--fs-0'));
  return Number.isFinite(rem) ? rem * 16 : 11;
}

function veDiemCucTri(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  mau: string,
  nhan: string,
  huong: number,
  W: number,
  nen: string,
  chu: string,
): void {
  ctx.fillStyle = mau;
  ctx.beginPath();
  ctx.arc(px, py, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = nen;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.font = fontUi(Math.max(9, coChuSmall()), 600);
  ctx.textAlign = px > W - 170 ? 'right' : 'left';
  ctx.textBaseline = huong < 0 ? 'bottom' : 'top';
  ctx.fillStyle = chu;
  ctx.fillText(nhan, px + (px > W - 170 ? -6 : 6), py + huong * 6);
}
