/**
 * vn2000.ts — WGS84 → VN-2000 / TM-3 107°45′ (chiều thuận) + chiều nghịch (giải lặp).
 *
 * Chiều thuận: chép NGUYÊN VĂN `VN2K` của bản gốc (`reference/js/03-app-main.js`, dòng 1664):
 *   7 tham số Bộ TN&MT, ellipsoid WGS84, kinh tuyến trục 107°45′, k0 = 0,9999, FE = 500 000.
 *   Tham số: [-191,90441429, -39,30318279, -111,45032835, -0,00928836″, 0,01975479″,
 *            -0,00427372″, 0,252906278e-6]
 *
 * Chiều nghịch: bản gốc KHÔNG có; bản mới cần cho minimap 3D ↔ bản đồ (CLAUDE.md §6.3
 * "phép nghịch giải lặp, kiểm tra sai số < 0,01 m"). Cài bằng lặp điểm bất động:
 * đoán (lat, lon) → `fwd` → hiệu chỉnh theo Jacobian số (2×2) → lặp tới khi hội tụ.
 * Test khứ hồi bắt buộc sai số < 0,01 m (và < 1e-9 độ khi hội tụ đủ).
 */

const a = 6378137;
const f = 1 / 298.257223563;
const e2 = f * (2 - f);
const ep2 = e2 / (1 - e2);
const L0 = (107.75 * Math.PI) / 180;
const K0 = 0.9999;
const FE = 500000;
const sec = Math.PI / 180 / 3600;

/** 7 tham số Helmert (mét, radian, tỉ lệ) — y bản gốc. */
const P = [-191.90441429, -39.30318279, -111.45032835, -0.00928836 * sec, 0.01975479 * sec, -0.00427372 * sec, 0.252906278e-6];

function mer(l: number): number {
  return (
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * l -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) * Math.sin(2 * l) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) * Math.sin(4 * l) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * l))
  );
}

export interface En {
  /** Easting. */
  E: number;
  /** Northing. */
  N: number;
}

/** WGS84 (độ) → VN-2000 (mét). Chép nguyên văn `VN2K.fwd`. */
export function fwd(lat: number, lon: number): En {
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  let Nn = a / Math.sqrt(1 - e2 * Math.sin(la) * Math.sin(la));
  const X = Nn * Math.cos(la) * Math.cos(lo);
  const Y = Nn * Math.cos(la) * Math.sin(lo);
  const Z = Nn * (1 - e2) * Math.sin(la);
  const tx = -(P[0] as number);
  const ty = -(P[1] as number);
  const tz = -(P[2] as number);
  const rx = -(P[3] as number);
  const ry = -(P[4] as number);
  const rz = -(P[5] as number);
  const s = -(P[6] as number);
  const X2 = tx + (1 + s) * (X - rz * Y + ry * Z);
  const Y2 = ty + (1 + s) * (rz * X + Y - rx * Z);
  const Z2 = tz + (1 + s) * (-ry * X + rx * Y + Z);
  const lo2 = Math.atan2(Y2, X2);
  const p = Math.hypot(X2, Y2);
  let la2 = Math.atan2(Z2, p * (1 - e2));
  for (let k = 0; k < 6; k++) {
    Nn = a / Math.sqrt(1 - e2 * Math.sin(la2) * Math.sin(la2));
    const h = p / Math.cos(la2) - Nn;
    la2 = Math.atan2(Z2, p * (1 - (e2 * Nn) / (Nn + h)));
  }
  const N3 = a / Math.sqrt(1 - e2 * Math.sin(la2) * Math.sin(la2));
  const T = Math.tan(la2) * Math.tan(la2);
  const C = ep2 * Math.cos(la2) * Math.cos(la2);
  const A = (lo2 - L0) * Math.cos(la2);
  return {
    E: K0 * N3 * (A + ((1 - T + C) * A * A * A) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * ep2) * Math.pow(A, 5)) / 120) + FE,
    N: K0 * (mer(la2) + N3 * Math.tan(la2) * ((A * A) / 2 + ((5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4)) / 24 + ((61 - 58 * T + T * T + 600 * C - 330 * ep2) * Math.pow(A, 6)) / 720)),
  };
}

/** Kết quả nghịch: toạ độ WGS84 (độ) + số vòng lặp + sai số ước lượng (mét). */
export interface LatLon {
  lat: number;
  lon: number;
  iterations: number;
  /** Sai số vị trí ước lượng (mét) sau khi lặp = |fwd(lat,lon) − (E,N)|. */
  residual: number;
}

/**
 * VN-2000 (mét) → WGS84 (độ), giải lặp bằng Newton số 2 chiều.
 * Xuất phát từ (16,08°N; 108,05°E) quanh hồ; hội tụ < 10 vòng cho vùng này.
 */
export function inv(E: number, N: number, guess: { lat: number; lon: number } = { lat: 16.08, lon: 108.05 }): LatLon {
  let lat = guess.lat;
  let lon = guess.lon;
  const d = 1e-6;
  for (let iter = 0; iter < 20; iter++) {
    const p0 = fwd(lat, lon);
    const fE = p0.E - E;
    const fN = p0.N - N;
    if (Math.hypot(fE, fN) < 1e-6) {
      return { lat, lon, iterations: iter + 1, residual: Math.hypot(fE, fN) };
    }
    const pl = fwd(lat + d, lon);
    const pn = fwd(lat, lon + d);
    // Jacobian số: d(fE,fN)/d(lat,lon)
    const j11 = (pl.E - p0.E) / d;
    const j21 = (pl.N - p0.N) / d;
    const j12 = (pn.E - p0.E) / d;
    const j22 = (pn.N - p0.N) / d;
    const det = j11 * j22 - j12 * j21;
    if (!det) break;
    const dLat = (fE * j22 - fN * j12) / det;
    const dLon = (fN * j11 - fE * j21) / det;
    lat -= dLat;
    lon -= dLon;
  }
  const p = fwd(lat, lon);
  return { lat, lon, iterations: 20, residual: Math.hypot(p.E - E, p.N - N) };
}

/** Chuyển WGS84 (độ) → cặp {lat,lng} dùng luôn cho Leaflet. */
export function toLeaflet(E: number, N: number, guess?: { lat: number; lon: number }): { lat: number; lng: number; residual: number } {
  const r = inv(E, N, guess);
  return { lat: r.lat, lng: r.lon, residual: r.residual };
}
