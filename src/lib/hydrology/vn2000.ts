/**
 * Quy đổi tọa độ VN-2000 ↔ WGS84 và hình học tuyến đập.
 *
 * HỆ TỌA ĐỘ GỐC: VN-2000 / TM-3 kinh tuyến trục 107°45′ (EPSG:5899),
 * ellipsoid WGS84, k₀ = 0,9999, X hướng Bắc, Y hướng Đông (quy ước VN-2000:
 * cặp (X, Y) tương ứng (N, E) của UTM).
 *
 * PHÉP BIẾN ĐỔI ĐẠT ĐỘ (7 tham số Helmert) — kiểm chứng thực nghiệm:
 * Áp bộ tham số dưới đây cho bốn góc lưới DEM 2023 (E0=530023, N0=1780023,
 * nx=1545, ny=1493, dx=2 m) cho kết quả trùng vùng bao WGS84 khai báo trong
 * `core.terrains[0].bounds` với sai số 5,6 m (Bắc) × 1,7 m (Đông).
 * Đây là bộ tham số VN-2000 → WGS84 đã dùng trong bản gốc; KHÔNG dùng bộ
 * "chiều thuận" thông dụng vì nó lệch 233 m — xem test `vn2000.test.ts`.
 *
 * GHI CHÚ: bản gốc HTML dùng một phép affine cục bộ (`V.gis.aff`) cho bản đồ,
 * nhưng trường đó là null trong dữ liệu mẫu. Module này cài đặt phép chiếu
 * chuẩn, đúng với EPSG:5899, thay vì affine nội suy không kiểm chứng được.
 */

const A = 6378137.0;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);

/** Kinh tuyến trục 107°45′ → radian. */
const LON0 = (107.75 * Math.PI) / 180;
/** Hệ số tỉ lệ kinh tuyến TM-3. */
const K0 = 0.9999;
/** False easting. */
const FE = 500000.0;
/** False northing (VN-2000 dùng 0). */
const FN = 0.0;

/**
 * 7 tham số Helmert VN-2000 → WGS84, quy ước position-vector.
 * [dX, dY, dZ (m), rX, rY, rZ (giây cung), s (ppm)]
 * Đã kiểm chứng với vùng bao DEM khai báo — xem đầu file.
 */
export const HELMERT_VN2000_TO_WGS84: readonly [number, number, number, number, number, number, number] =
  [-191.90441429, -39.30318279, -111.45032835, 0.00928836, -0.01975479, 0.00427372, -0.252906278];

/**
 * Chiếu ngược Transverse Mercator: (E, N) → (lat, lon) theo radian.
 * Dùng chuỗi Krakiwsky (độ chính xác dưới mm trong phạm vi một múi 3°).
 */
export function tmInverse(E: number, N: number): { lat: number; lon: number } {
  const x = E - FE;
  const y = N - FN;

  const M = y / K0;
  const mu =
    M / (A * (1 - E2 / 4 - (3 * E2 * E2) / 64 - (5 * E2 * E2 * E2) / 256));
  const e1 = (1 - Math.sqrt(1 - E2)) / (1 + Math.sqrt(1 - E2));

  // Vĩ độ chân (footpoint latitude).
  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 ** 2) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);
  const C1 = EP2 * cos1 * cos1;
  const T1 = tan1 * tan1;
  const N1 = A / Math.sqrt(1 - E2 * sin1 * sin1);
  const R1 = (A * (1 - E2)) / Math.pow(1 - E2 * sin1 * sin1, 1.5);
  const D = x / (N1 * K0);

  const lat =
    phi1 -
    ((N1 * tan1) / R1) *
      (D ** 2 / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * EP2) * D ** 4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * EP2 - 3 * C1 * C1) * D ** 6) / 720);

  const lon =
    LON0 +
    (D -
      ((1 + 2 * T1 + C1) * D ** 3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * EP2 + 24 * T1 * T1) * D ** 5) / 120) /
      cos1;

  return { lat, lon };
}

/** (lat, lon) → ECEF (m). */
function geodeticToEcef(lat: number, lon: number, h = 0): [number, number, number] {
  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const N = A / Math.sqrt(1 - E2 * sinLat * sinLat);
  return [
    (N + h) * cosLat * Math.cos(lon),
    (N + h) * cosLat * Math.sin(lon),
    (N * (1 - E2) + h) * sinLat,
  ];
}

/** ECEF → (lat, lon) bằng lặp Newton. */
function ecefToGeodetic(X: number, Y: number, Z: number): { lat: number; lon: number } {
  const lon = Math.atan2(Y, X);
  const p = Math.hypot(X, Y);
  let lat = Math.atan2(Z, p * (1 - E2));
  for (let i = 0; i < 8; i++) {
    const sinLat = Math.sin(lat);
    const N = A / Math.sqrt(1 - E2 * sinLat * sinLat);
    const h = p / Math.cos(lat) - N;
    lat = Math.atan2(Z, p * (1 - (E2 * N) / (N + h)));
  }
  return { lat, lon };
}

/** Áp phép biến đổi Helmert 7 tham số (position-vector). */
function helmert(
  X: number,
  Y: number,
  Z: number,
  params: readonly [number, number, number, number, number, number, number],
): [number, number, number] {
  const [dX, dY, dZ, rXs, rYs, rZs, s] = params;
  const arcsec = Math.PI / (180 * 3600);
  const rx = rXs * arcsec;
  const ry = rYs * arcsec;
  const rz = rZs * arcsec;
  const m = 1 + s * 1e-6;
  const x = X + dX;
  const y = Y + dY;
  const z = Z + dZ;
  return [m * (x - rz * y + ry * z), m * (rz * x + y - rx * z), m * (-ry * x + rx * y + z)];
}

/**
 * VN-2000 (X = Bắc, Y = Đông) → WGS84 (lat, lon) theo độ thập phân.
 */
export function vn2000ToWgs84(X: number, Y: number): { lat: number; lon: number } {
  // Trong quy ước VN-2000: Y là Đông (easting), X là Bắc (northing).
  const { lat, lon } = tmInverse(Y, X);
  const [e, n, u] = geodeticToEcef(lat, lon);
  const [e2, n2, u2] = helmert(e, n, u, HELMERT_VN2000_TO_WGS84);
  const out = ecefToGeodetic(e2, n2, u2);
  return { lat: (out.lat * 180) / Math.PI, lon: (out.lon * 180) / Math.PI };
}

/**
 * Số liệu điểm trên tuyến đập: lý trình, khoảng cách tới tim, phía thượng/hạ lưu.
 */
export interface AxisProjection {
  /** Khoảng cách tới tim đập (m). */
  d: number;
  /** Lý trình K0+ (m). */
  k: number;
  /** Độ lệch có dấu: âm = thượng lưu, dương = hạ lưu (m). */
  o: number;
}

/** Một đỉnh của tuyến tim đập: [X, Y, lý trình]. */
export type AxisPoint = readonly [number, number, number];

/**
 * Chiếu một điểm lên tuyến tim đập (polyline), trả lý trình và độ lệch.
 * Chép nguyên thuật toán `projAxis` của bản gốc.
 */
export function projectOnAxis(x: number, y: number, axis: readonly AxisPoint[]): AxisProjection {
  let best: AxisProjection = { d: Number.POSITIVE_INFINITY, k: 0, o: 0 };
  for (let i = 1; i < axis.length; i++) {
    const [ax, ay] = axis[i - 1];
    const [bx, by] = axis[i];
    const dx = bx - ax;
    const dy = by - ay;
    const L2 = dx * dx + dy * dy;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2));
    const qx = ax + dx * t;
    const qy = ay + dy * t;
    const d = Math.hypot(x - qx, y - qy);
    if (d < best.d) {
      const Ls = Math.sqrt(L2);
      // Tích có dấu → xác định thượng/hạ lưu.
      const o = ((x - ax) * dy - (y - ay) * dx) / Ls;
      best = { d, k: axis[i - 1][2] + (axis[i][2] - axis[i - 1][2]) * t, o };
    }
  }
  return best;
}
