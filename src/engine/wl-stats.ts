/**
 * wl-stats.ts — chuẩn hoá trục ngày 366 vị trí, thống kê năm, điểm nghi vấn.
 *
 * Port từ `reference/js/05-mucnuoc-stats.js` và phần `stats()`/`ext()` của
 * `reference/js/04-mucnuoc-chart.js`. Dữ liệu gốc: `mnData` đơn vị **cm**, `null` = thiếu.
 *
 * Quy tắc quan trọng (giữ nguyên):
 *  - Trục năm chuẩn hoá 0..365; năm nhuận giữ 29/2 ở vị trí 59; năm thường bỏ trống vị trí 59
 *    (`pos(y,i) = i ≥ 59 ? i+1 : i`).
 *  - Năm thiếu: `n < len·0,9` → `partial = true`; KHÔNG tính vào lớn nhất/nhỏ nhất/trung bình.
 *  - KPI "Cao nhất/Thấp nhất" giữ chỉ số ngày của dữ liệu gốc (để đổi ra ngày tháng).
 *  - Điểm nghi vấn (D6): lệch > 1,5 m so với CẢ ngày trước và ngày sau, trong khi hai ngày kề
 *    chênh < 0,3 m; tính cả ranh giới năm. CHỈ để đánh dấu, không sửa dữ liệu.
 */
import type { WaterLevelData, YearStat } from './types.ts';

/** Ngưỡng năm thiếu của bản gốc: `n < len·0,9`. */
export const PARTIAL_THRESHOLD = 0.9;

/** Năm nhuận (lịch Gregorius). */
export function isLeap(y: number): boolean {
  return y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
}

/**
 * Vị trí trên trục 366 của ngày thứ `i` (0-based) trong năm `y`.
 * Năm nhuận giữ nguyên; năm thường: i ≥ 59 (từ 01/3) đẩy +1 để chừa chỗ 29/2.
 */
export function dayPos(y: number, i: number): number {
  return isLeap(y) ? i : i >= 59 ? i + 1 : i;
}

/** Ngày dạng `dd/mm/yyyy` của ngày thứ `i` trong năm `y` (giờ UTC, khớp `dOf()` bản gốc). */
export function ddmmyyyy(y: number, i: number): string {
  const d = new Date(Date.UTC(y, 0, 1 + i));
  return `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${y}`;
}

/**
 * Tên cũ giữ tương thích nội bộ. Trả `dd/mm/yyyy` (KHÔNG phải ISO) — trùng `dOf()` của bản gốc;
 * `suspectPoints()` mới trả ngày ISO thật (để đối chiếu golden).
 */
export const isoOf = ddmmyyyy;

/** Giá trị (m) của ngày `i` năm `y`; `null` khi thiếu. */
export function valueAt(data: WaterLevelData, y: number, i: number): number | null {
  const a = data.d[y - data.y0];
  const v = a ? a[i] : null;
  return v == null ? null : v / 100;
}

/**
 * Thống kê một năm dùng cho bảng/đồ thị so sánh — tái lập vòng lặp `R[]` của
 * `05-mucnuoc-stats.js` (max/min/avg/im/in_/n/len) + cờ `partial` theo quy tắc năm thiếu.
 *
 * Lưu ý: `05` KHÔNG có `avg` trong `stats(y)` của `04-mucnuoc-chart.js`; hai hàm khác nhau.
 * KPI chế độ "Theo năm" (miss/below/above/first/last) ở `yearKpis()` bên dưới.
 */
export function yearStat(data: WaterLevelData, y: number): YearStat {
  const a = data.d[y - data.y0] ?? [];
  let max: number | null = null;
  let min: number | null = null;
  let im = 0;
  let inMin = 0;
  let n = 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const raw = a[i];
    if (raw == null) continue;
    const v = raw / 100;
    n++;
    sum += v;
    if (max == null || v > max) {
      max = v;
      im = i;
    }
    if (min == null || v < min) {
      min = v;
      inMin = i;
    }
  }
  return { y, max, min, avg: n ? sum / n : null, im, inMin, n, len: a.length, partial: n < a.length * PARTIAL_THRESHOLD };
}

/** Thống kê mọi năm, giữ thứ tự dữ liệu. */
export function allYearStats(data: WaterLevelData): YearStat[] {
  const out: YearStat[] = [];
  for (let k = 0; k < data.d.length; k++) out.push(yearStat(data, data.y0 + k));
  return out;
}

/** KPI chế độ "Theo năm" — đủ trường của `stats(y)` thuộc `04-mucnuoc-chart.js`. */
export interface YearKpis {
  y: number;
  /** Không có ngày nào có số liệu. */
  empty: boolean;
  max: number | null;
  min: number | null;
  im: number;
  inMin: number;
  /** Số ngày dưới MNC. */
  below: number;
  /** Số ngày trên MNDBT. */
  above: number;
  /** Ngày thiếu số liệu. */
  miss: number;
  /** Chỉ số ngày có số liệu đầu tiên (`null` nếu không có). */
  first: number | null;
  /** Chỉ số ngày có số liệu cuối cùng. */
  last: number | null;
  /** Biến đổi cuối kỳ − đầu kỳ (m); `null` khi không có số liệu. */
  delta: number | null;
  len: number;
}

/**
 * KPI một năm — nguyên văn `stats(y)` của `04-mucnuoc-chart.js` cộng phần `kpis()`
 * (chế độ "Theo năm"): đếm ngày dưới MNC/trên MNDBT, ngày thiếu, ngày đầu/cuối, Δ cuối−đầu.
 * `mndbt`/`mnc` truyền từ `content/cao-trinh.json` (không viết cứng).
 */
export function yearKpis(data: WaterLevelData, y: number, mndbt: number, mnc: number): YearKpis {
  const a = data.d[y - data.y0] ?? [];
  let max: number | null = null;
  let min: number | null = null;
  let im = 0;
  let inMin = 0;
  let n = 0;
  let miss = 0;
  let below = 0;
  let above = 0;
  let first: number | null = null;
  let last: number | null = null;
  for (let i = 0; i < a.length; i++) {
    const raw = a[i];
    if (raw == null) {
      miss++;
      continue;
    }
    const v = raw / 100;
    n++;
    if (first == null) first = i;
    last = i;
    if (max == null || v > max) {
      max = v;
      im = i;
    }
    if (min == null || v < min) {
      min = v;
      inMin = i;
    }
    if (v < mnc) below++;
    if (v > mndbt) above++;
  }
  const delta = first != null && last != null ? ((a[last] as number) / 100) - ((a[first] as number) / 100) : null;
  return { y, empty: n === 0, max, min, im, inMin, below, above, miss, first, last, delta, len: a.length };
}

export type StatKind = 'max' | 'min' | 'avg';

/** Giá trị theo loại thống kê. */
export function statValue(r: YearStat, kind: StatKind): number | null {
  return kind === 'max' ? r.max : kind === 'min' ? r.min : r.avg;
}

/** Ngày tháng tương ứng của thống kê (max → ngày cao nhất; min → ngày thấp nhất; avg → ''). */
export function statDate(r: YearStat, kind: StatKind): string {
  return kind === 'max' ? isoOf(r.y, r.im) : kind === 'min' ? isoOf(r.y, r.inMin) : '';
}

/**
 * Cực trị toàn chuỗi — nguyên văn `ext()` của `05-mucnuoc-stats.js`.
 * Bỏ năm thiếu (`partial`) và năm không có số liệu. `avg` là trung bình các năm đủ.
 */
export function chainExtremes(stats: ReadonlyArray<YearStat>, kind: StatKind): { hi: YearStat | null; lo: YearStat | null; avg: number; count: number } {
  let hi: YearStat | null = null;
  let lo: YearStat | null = null;
  let sum = 0;
  let c = 0;
  for (const r of stats) {
    const v = statValue(r, kind);
    if (v == null || r.partial) continue;
    const hv = hi ? statValue(hi, kind) : null;
    const lv = lo ? statValue(lo, kind) : null;
    if (hv == null || v > hv) hi = r;
    if (lv == null || v < lv) lo = r;
    sum += v;
    c++;
  }
  return { hi, lo, avg: c ? sum / c : NaN, count: c };
}

/**
 * KPI toàn chuỗi (chế độ Toàn chuỗi của biểu đồ mực nước) — nguyên văn vòng lặp
 * `for k… for i…` trong `kpis()` của `04-mucnuoc-chart.js`.
 * Trả cao nhất/thấp nhất toàn chuỗi (m, kèm năm + chỉ số ngày), số ngày trên MNDBT/dưới MNC,
 * và số ngày thiếu.
 */
export function chainKpis(
  data: WaterLevelData,
  mndbt: number,
  mnc: number,
): { gx: number | null; yx: number; ix: number; gn: number | null; yn: number; inn: number; above: number; below: number; missing: number; total: number } {
  let gx: number | null = null;
  let gn: number | null = null;
  let yx = 0;
  let yn = 0;
  let ix = 0;
  let inn = 0;
  let tot = 0;
  let miss = 0;
  let ab = 0;
  let be = 0;
  for (let k = 0; k < data.d.length; k++) {
    const a = data.d[k] ?? [];
    for (let i = 0; i < a.length; i++) {
      const raw = a[i];
      if (raw == null) {
        miss++;
        continue;
      }
      const v = raw / 100;
      tot++;
      if (gx == null || v > gx) {
        gx = v;
        yx = data.y0 + k;
        ix = i;
      }
      if (gn == null || v < gn) {
        gn = v;
        yn = data.y0 + k;
        inn = i;
      }
      if (v > mndbt) ab++;
      if (v < mnc) be++;
    }
  }
  return { gx, yx, ix, gn, yn, inn, above: ab, below: be, missing: miss, total: tot };
}

export interface SuspectPoint {
  ngay: string;
  truoc_m: number;
  gia_tri_m: number;
  sau_m: number;
}

/**
 * Điểm nghi vấn 1 ngày (D6) — nguyên văn đoạn cuối `extract-source.mjs`:
 * `|v−trước| > 150 && |v−sau| > 150 && |trước−sau| < 30` (đơn vị cm), tính cả ranh giới năm.
 * Dùng để ĐÁNH DẤU, không sửa dữ liệu.
 */
export function suspectPoints(data: WaterLevelData): SuspectPoint[] {
  const flat: Array<{ y: number; i: number; v: number | null }> = [];
  data.d.forEach((a, k) => a.forEach((v, i) => flat.push({ y: data.y0 + k, i, v })));
  const out: SuspectPoint[] = [];
  for (let q = 1; q < flat.length - 1; q++) {
    const p0 = flat[q - 1]?.v;
    const v = flat[q]?.v;
    const n0 = flat[q + 1]?.v;
    if (p0 != null && v != null && n0 != null && Math.abs(v - p0) > 150 && Math.abs(v - n0) > 150 && Math.abs(p0 - n0) < 30) {
      const d = new Date(Date.UTC(flat[q]?.y ?? 0, 0, 1 + (flat[q]?.i ?? 0)));
      out.push({ ngay: d.toISOString().slice(0, 10), truoc_m: p0 / 100, gia_tri_m: v / 100, sau_m: n0 / 100 });
    }
  }
  return out;
}

/**
 * Dải min–max–trung vị theo ngày trên trục 366 — nguyên văn khối `BAND` của `04-mucnuoc-chart.js`.
 * Với mỗi vị trí trục `p`: năm nhuận lấy ngày `p`; năm thường: p=59 → 58, p>59 → p−1.
 */
export function dailyBand(data: WaterLevelData): Array<{ mn: number; mx: number; md: number } | null> {
  const out: Array<{ mn: number; mx: number; md: number } | null> = [];
  for (let p = 0; p < 366; p++) {
    const a: number[] = [];
    for (let k = 0; k < data.d.length; k++) {
      const y = data.y0 + k;
      const i = isLeap(y) ? p : p === 59 ? 58 : p > 59 ? p - 1 : p;
      const v = data.d[k]?.[i];
      if (v != null) a.push(v / 100);
    }
    a.sort((x, z) => x - z);
    out.push(
      a.length ? { mn: a[0] as number, mx: a[a.length - 1] as number, md: a.length % 2 ? (a[(a.length - 1) / 2] as number) : ((a[a.length / 2 - 1] as number) + (a[a.length / 2] as number)) / 2 } : null,
    );
  }
  return out;
}

/** Tổng số ngày có số liệu / thiếu — dùng cho test golden. */
export function totals(data: WaterLevelData): { have: number; missing: number; years: number } {
  let have = 0;
  let miss = 0;
  for (const a of data.d) {
    for (const v of a) {
      if (v == null) miss++;
      else have++;
    }
  }
  return { have, missing: miss, years: data.d.length };
}

/**
 * Tóm tắt các năm thiếu số liệu thành danh sách gọn để đưa vào KPI toàn chuỗi.
 * Chỉ dùng quy tắc `partial` của bản gốc; chuỗi năm liên tiếp từ 3 năm trở lên gộp thành
 * `đầu–cuối` (đúng câu "chủ yếu 2017, 2019–2021, 2025" của bản gốc).
 */
export function tomTatNamThieu(stats: ReadonlyArray<YearStat>): string {
  const ys = stats.filter((r) => r.partial).map((r) => r.y);
  if (!ys.length) return '';
  const nhom: string[] = [];
  let i = 0;
  while (i < ys.length) {
    let j = i + 1;
    while (j < ys.length && (ys[j] as number) === (ys[j - 1] as number) + 1) j++;
    const count = j - i;
    nhom.push(count >= 3 ? `${ys[i]}–${ys[j - 1]}` : ys.slice(i, j).join(', '));
    i = j;
  }
  return nhom.join(', ');
}
