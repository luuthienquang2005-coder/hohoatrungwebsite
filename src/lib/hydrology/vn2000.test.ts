/**
 * Kiểm chứng quy đổi VN-2000 ↔ WGS84 bằng chính vùng bao DEM khai báo trong bản gốc.
 *
 * Đây là phép kiểm chứng ĐỘC LẬP: `core.terrains[0].bounds` là giá trị WGS84
 * đã có sẵn trong dữ liệu; nếu phép chiếu + Helmert đúng thì bốn góc lưới
 * VN-2000 phải rơi vào đúng vùng đó.
 */

import { describe, expect, it } from "vitest";
import { projectOnAxis, tmInverse, vn2000ToWgs84 } from "./vn2000";

/** Vùng bao WGS84 khai báo trong core.terrains[0].bounds (DEM 2023). */
const DECLARED: [[number, number], [number, number]] = [
  [16.067183288115185, 108.03242702811758],
  [16.094210101637522, 108.06135077982997],
];

/** Lưới DEM 2023. */
const GRID = { E0: 530023.0, N0: 1780023.0, nx: 1545, ny: 1493, dx: 2.0 };

describe("VN-2000 → WGS84", () => {
  it("bốn góc lưới DEM khớp vùng bao khai báo trong sai số 10 m", () => {
    const { E0, N0, nx, ny, dx } = GRID;
    const corners: Array<[string, number, number]> = [
      ["NW", E0, N0],
      ["NE", E0 + (nx - 1) * dx, N0],
      ["SW", E0, N0 - (ny - 1) * dx],
      ["SE", E0 + (nx - 1) * dx, N0 - (ny - 1) * dx],
    ];

    const mPerDegLat = 111320;
    const mPerDegLon = 111320 * Math.cos((16.08 * Math.PI) / 180);

    for (const [name, E, N] of corners) {
      const { lat, lon } = vn2000ToWgs84(N, E);
      // Mọi góc phải nằm trong hộp bao mở rộng 10 m.
      const latOk =
        lat > DECLARED[0][0] - 10 / mPerDegLat && lat < DECLARED[1][0] + 10 / mPerDegLat;
      const lonOk =
        lon > DECLARED[0][1] - 10 / mPerDegLon && lon < DECLARED[1][1] + 10 / mPerDegLon;
      expect(latOk, `${name} lat=${lat}`).toBe(true);
      expect(lonOk, `${name} lon=${lon}`).toBe(true);
    }
  });

  it("góc Tây–Nam khớp vùng bao trong sai số 6 m", () => {
    const { E0, N0, ny, dx } = GRID;
    const { lat, lon } = vn2000ToWgs84(N0 - (ny - 1) * dx, E0);
    const mPerDegLat = 111320;
    const mPerDegLon = 111320 * Math.cos((16.08 * Math.PI) / 180);
    const dN = Math.abs(lat - DECLARED[0][0]) * mPerDegLat;
    const dE = Math.abs(lon - DECLARED[0][1]) * mPerDegLon;
    expect(dN).toBeLessThan(6);
    expect(dE).toBeLessThan(2);
  });

  it("góc Đông–Bắc khớp vùng bao trong sai số 6 m", () => {
    const { E0, N0, nx, dx } = GRID;
    const { lat, lon } = vn2000ToWgs84(N0, E0 + (nx - 1) * dx);
    const mPerDegLat = 111320;
    const mPerDegLon = 111320 * Math.cos((16.08 * Math.PI) / 180);
    expect(Math.abs(lat - DECLARED[1][0]) * mPerDegLat).toBeLessThan(6);
    expect(Math.abs(lon - DECLARED[1][1]) * mPerDegLon).toBeLessThan(2);
  });

  it("chiếu ngược TM: gốc kinh tuyến trục cho lat hợp lý, E=FE cho lon=107,75°", () => {
    // Tại x = 0 (E = 500 000), kinh độ phải bằng kinh tuyến trục.
    const r = tmInverse(500000, 1780023);
    expect(Math.abs((r.lon * 180) / Math.PI - 107.75)).toBeLessThan(1e-9);
    // Vĩ độ phải nằm trong khoảng của Đà Nẵng.
    const lat = (r.lat * 180) / Math.PI;
    expect(lat).toBeGreaterThan(15.9);
    expect(lat).toBeLessThan(16.2);
  });

  it("đơn điệu: tăng X (Bắc) làm tăng vĩ độ, tăng Y (Đông) làm tăng kinh độ", () => {
    const a = vn2000ToWgs84(1779000, 532000);
    const b = vn2000ToWgs84(1779100, 532000);
    const c = vn2000ToWgs84(1779000, 532100);
    expect(b.lat).toBeGreaterThan(a.lat);
    expect(c.lon).toBeGreaterThan(a.lon);
  });
});

describe("Chiếu điểm lên tim đập", () => {
  // Tuyến đập thẳng theo trục Bắc, lý trình 0 → 870 m.
  const axis = [
    [532000, 1779000, 0],
    [532000, 1779870, 870],
  ] as const;

  it("điểm trên tim cho khoảng cách 0 và đúng lý trình", () => {
    const r = projectOnAxis(532000, 1779350, axis);
    expect(r.d).toBeCloseTo(0, 9);
    expect(r.k).toBeCloseTo(350, 9);
  });

  it("điểm lệch ngang cho khoảng cách đúng và dấu thượng/hạ lưu", () => {
    const left = projectOnAxis(532000 - 50, 1779350, axis);
    const right = projectOnAxis(532000 + 50, 1779350, axis);
    expect(left.d).toBeCloseTo(50, 9);
    expect(right.d).toBeCloseTo(50, 9);
    // Hai phía phải ngược dấu.
    expect(Math.sign(left.o)).toBe(-Math.sign(right.o));
  });

  it("điểm ngoài hai đầu tuyến bị kẹp về đầu gần nhất", () => {
    const before = projectOnAxis(532000, 1778000, axis);
    const after = projectOnAxis(532000, 1781000, axis);
    expect(before.k).toBeCloseTo(0, 9);
    expect(after.k).toBeCloseTo(870, 9);
  });
});
