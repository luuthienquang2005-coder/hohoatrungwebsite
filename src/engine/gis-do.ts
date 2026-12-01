/**
 * gis-do.ts — phép đo của công cụ WebGIS (thuần, không DOM, không Leaflet).
 *
 * Chép đúng ngữ nghĩa `gAdd()` / `gProfile()` / `gExport()` của bản gốc
 * (`reference/js/03-app-main.js` dòng 277–300):
 *  - mọi phép đo làm trên **toạ độ phẳng VN-2000 (mét)** — bản gốc đổi lat/lng sang
 *    hệ cục bộ bằng affine `g2l()` rồi dùng khoảng cách Euclid; ở đây đổi bằng `fwd()`
 *    (7 tham số) — cùng một hệ mét, chỉ khác cách chuyển đổi đã được kiểm khứ hồi < 0,01 m;
 *  - chiều dài = tổng khoảng cách từng đoạn;
 *  - diện tích = công thức shoelace, lấy trị tuyệt đối / 2, chu vi khép vòng;
 *  - trắc dọc = lấy mẫu mỗi **1 m** dọc tuyến như bản gốc;
 *  - GeoJSON xuất ra **WGS84** (thứ tự `[lon, lat]`) để mở được bằng mọi phần mềm GIS.
 */
import { fwd } from './vn2000.ts';

/** Một điểm đo: toạ độ phẳng VN-2000 (E = Easting, N = Northing). */
export interface DiemDo {
  E: number;
  N: number;
}

/** lat/lng (WGS84) → điểm phẳng VN-2000. */
export function tuLatLng(lat: number, lng: number): DiemDo {
  const p = fwd(lat, lng);
  return { E: p.E, N: p.N };
}

/** Tổng chiều dài chuỗi điểm (mét). */
export function doDai(pts: ReadonlyArray<DiemDo>): number {
  let s = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] as DiemDo;
    const b = pts[i] as DiemDo;
    s += Math.hypot(b.E - a.E, b.N - a.N);
  }
  return s;
}

/** Diện tích đa giác (m²) + chu vi khép vòng (m) — shoelace như bản gốc. */
export function dienTich(pts: ReadonlyArray<DiemDo>): { A_m2: number; chuVi_m: number } {
  if (pts.length < 3) return { A_m2: 0, chuVi_m: doDai(pts) };
  let A = 0;
  for (let j = 0; j < pts.length; j += 1) {
    const p = pts[j] as DiemDo;
    const q = pts[(j + 1) % pts.length] as DiemDo;
    A += p.E * q.N - q.E * p.N;
  }
  const chuVi = doDai(pts) + Math.hypot(
    (pts[0] as DiemDo).E - (pts[pts.length - 1] as DiemDo).E,
    (pts[0] as DiemDo).N - (pts[pts.length - 1] as DiemDo).N,
  );
  return { A_m2: Math.abs(A) / 2, chuVi_m: chuVi };
}

/**
 * Trắc dọc: lấy mẫu tuyến mỗi `buoc` mét (mặc định 1 m như bản gốc).
 * `lay` nhận (E, N) và trả cao độ (NaN khi không có dữ liệu).
 */
export function tracDoc(
  pts: ReadonlyArray<DiemDo>,
  lay: (E: number, N: number) => number,
  buoc = 1,
): { s: number[]; z: number[]; L: number } {
  const s: number[] = [];
  const z: number[] = [];
  let s0 = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1] as DiemDo;
    const b = pts[i] as DiemDo;
    const L = Math.hypot(b.E - a.E, b.N - a.N);
    if (L <= 0) continue;
    /* Bao gồm mốc đầu của đoạn, không lặp mốc cuối của đoạn trước (bản gốc `for(s=0…L)`). */
    for (let d = 0; d <= L; d += buoc) {
      const t = d / L;
      s.push(s0 + d);
      z.push(lay(a.E + (b.E - a.E) * t, a.N + (b.N - a.N) * t));
    }
    s0 += L;
  }
  if (!s.length && pts.length) {
    const p = pts[0] as DiemDo;
    s.push(0);
    z.push(lay(p.E, p.N));
  }
  return { s, z, L: s0 };
}

/** Một phép đo đã hoàn tất (lưu để xuất GeoJSON). */
export interface PhepDo {
  loai: 'do_dai' | 'dien_tich' | 'trac_doc';
  /** Các điểm đo, lat/lng WGS84 theo thứ tự `[lat, lng]`. */
  diem: Array<[number, number]>;
  /** Nhãn lớp trong GeoJSON (lấy từ content, không viết cứng ở đây). */
  ten: string;
}

/** FeatureCollection GeoJSON WGS84 cho các phép đo + các lớp tuyến có sẵn. */
export function xuatGeoJson(
  phep: ReadonlyArray<PhepDo>,
  tuyen: ReadonlyArray<{ loai: 'LineString' | 'Point'; toa: Array<[number, number]>; thuoc: Record<string, string | number> }> = [],
): string {
  const features: Array<Record<string, unknown>> = [];
  for (const p of phep) {
    const coords = p.diem.map(([la, lo]) => [lo, la]);
    if (p.loai === 'dien_tich' && coords.length >= 3) {
      features.push({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[...coords, coords[0] as [number, number]]] }, properties: { lop: p.ten } });
    } else {
      features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { lop: p.ten } });
    }
  }
  for (const t of tuyen) {
    features.push({
      type: 'Feature',
      geometry: { type: t.loai, coordinates: t.loai === 'Point' ? [t.toa[0]?.[1], t.toa[0]?.[0]] : t.toa.map(([la, lo]) => [lo, la]) },
      properties: t.thuoc,
    });
  }
  return JSON.stringify({ type: 'FeatureCollection', name: 'HoaTrung_WebGIS', features });
}
