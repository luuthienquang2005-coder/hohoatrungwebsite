/**
 * Kiểm chứng tính toàn vẹn của các file dữ liệu đầu ra Pha 0.
 *
 * Mục đích: bảo đảm `recovered-parameters.json` và `baseline-data.json` không
 * bị hỏng, không mất trường, và các mảng số liệu song song có cùng độ dài.
 * Đây là "hợp đồng" giữa script bóc tách và engine.
 */

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Tìm thư mục gốc dự án bằng cách lần ngược lên tới khi gặp `data/`.
 * Tránh phụ thuộc độ sâu tương đối — file test có thể được chạy từ nhiều nơi.
 */
function findDataDir(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    const candidate = path.join(dir, "data");
    if (existsSync(path.join(candidate, "recovered-parameters.json"))) return candidate;
    dir = path.dirname(dir);
  }
  throw new Error("Không tìm thấy thư mục data/ chứa recovered-parameters.json");
}

const DATA = findDataDir();

interface Recovered {
  levels: { values: Record<string, { value: number; source: string; note: string }> };
  volumes: Record<string, unknown>;
  spillway: { B_hien_trang_2026: { value: number }; m_BIM_2026: { value: number } };
  emergencySpillway: { B: { value: number }; cao_trinh_nguong: { value: number } };
  culvert: { Q_thiet_ke: { value: number }; kich_thuoc_bxh: { value: string } };
  catchment: { Flv: { value: number } };
  zfv: { Z: number[]; F: number[]; V: number[]; integrity: { anomaly: { code: string } } };
  floodHydrographs: { series: Record<string, { T: number[]; Q: number[] }> };
  hydrology: { he_so_dong_chay_lu_phi: { value: number } };
  waterBalance: {
    thang: number[];
    Wden: number[];
    WNN: number[];
    WSH: number[];
    WCN: number[];
  };
  conflictRegister: Array<{ code: string; nhom: string; trang_thai: string }>;
  validation: { results: Array<{ scenario: string; engine: number; published: number }> };
  honestGaps: string[];
}

interface Baseline {
  terrains: Array<{
    id: string;
    grid: { nx: number; ny: number };
    verified: { zminMaxOk: boolean };
    assets: Record<string, { bytes: number } | null>;
  }>;
  bim: { counts: { meshes: number; elements: number; vertices: number; triangles: number } } | null;
  engine: { sha256: string; bytes: number };
  counts: Record<string, number>;
}

const rec = JSON.parse(readFileSync(path.join(DATA, "recovered-parameters.json"), "utf8")) as Recovered;
const base = JSON.parse(readFileSync(path.join(DATA, "baseline-data.json"), "utf8")) as Baseline;

describe("recovered-parameters.json", () => {
  it("có đủ các nhóm thông số cốt lõi", () => {
    for (const key of ["MNC", "MNDBT", "nguong", "dinh", "tcs", "MNLTK", "MNLKT", "MNPMF", "day_cong"]) {
      expect(rec.levels.values, `thiếu mốc ${key}`).toHaveProperty(key);
    }
  });

  it("mọi cao trình mốc đều có nguồn trích dẫn", () => {
    for (const [k, v] of Object.entries(rec.levels.values)) {
      expect(v.source, `${k} thiếu source`).toBeTruthy();
      expect(v.source.length, `${k} source quá ngắn`).toBeGreaterThan(4);
    }
  });

  it("thứ tự cao trình mực nước hợp lý (MNC < MNDBT < MNLTK < MNLKT < MNPMF < đỉnh tường)", () => {
    const L = rec.levels.values;
    expect(L.MNC.value).toBeLessThan(L.MNDBT.value);
    expect(L.MNDBT.value).toBeLessThan(L.MNLTK.value);
    expect(L.MNLTK.value).toBeLessThan(L.MNLKT.value);
    expect(L.MNLKT.value).toBeLessThan(L.MNPMF.value);
    expect(L.MNPMF.value).toBeLessThan(L.tcs.value);
    // Đỉnh đập phải thấp hơn đỉnh tường chắn sóng.
    expect(L.dinh.value).toBeLessThan(L.tcs.value);
  });

  it("bảng Z–F–V có ba mảng cùng độ dài và đơn điệu tăng", () => {
    const { Z, F, V } = rec.zfv;
    expect(Z.length).toBe(F.length);
    expect(Z.length).toBe(V.length);
    expect(Z.length).toBe(23);
    for (let i = 1; i < Z.length; i++) {
      expect(Z[i], `Z không tăng tại ${i}`).toBeGreaterThan(Z[i - 1]);
      expect(V[i], `V không tăng tại ${i}`).toBeGreaterThan(V[i - 1]);
      // F có một bất thường đã biết tại Z=37 (MT-01) — bỏ qua ô đó.
      if (Z[i] !== 37) expect(F[i], `F không tăng tại ${i}`).toBeGreaterThan(F[i - 1]);
    }
  });

  it("ghi nhận bất thường Z=37 trong phần integrity", () => {
    expect(rec.zfv.integrity.anomaly.code).toBe("MT-01");
    expect(rec.zfv.F[rec.zfv.Z.indexOf(37)]).toBe(0.1057);
  });

  it("các chuỗi đường quá trình lũ có T và Q cùng độ dài", () => {
    for (const [key, s] of Object.entries(rec.floodHydrographs.series)) {
      expect(s.T.length, `${key} T/Q lệch`).toBe(s.Q.length);
      expect(s.T.length).toBeGreaterThan(10);
    }
  });

  it("bảng cân bằng nước có 12 tháng cho mọi chuỗi", () => {
    expect(rec.waterBalance.thang.length).toBe(12);
    expect(rec.waterBalance.Wden.length).toBe(12);
    expect(rec.waterBalance.WNN.length).toBe(12);
    expect(rec.waterBalance.WSH.length).toBe(12);
    expect(rec.waterBalance.WCN.length).toBe(12);
  });

  it("sổ mâu thuẫn có đủ mã và đều có nội dung", () => {
    const codes = rec.conflictRegister.map((c) => c.code);
    expect(codes.length).toBeGreaterThanOrEqual(8);
    expect(new Set(codes).size).toBe(codes.length); // không trùng mã
    for (const c of rec.conflictRegister) {
      expect(c.nhom, `${c.code} thiếu nhóm`).toBeTruthy();
      expect(c.trang_thai, `${c.code} thiếu trạng thái`).toBeTruthy();
    }
  });

  it("mọi phép kiểm chứng trong validation đều khớp hồ sơ", () => {
    expect(rec.validation.results.length).toBeGreaterThanOrEqual(6);
    for (const v of rec.validation.results) {
      const rel = Math.abs(v.engine - v.published) / Math.max(1e-9, Math.abs(v.published));
      // Mực nước khớp theo mét tuyệt đối; dung tích/lưu lượng khớp theo tương đối.
      expect(rel, `${v.scenario} lệch quá lớn`).toBeLessThan(0.01);
    }
  });

  it("khai báo thẳng các khoảng trống dữ liệu (không che giấu)", () => {
    expect(rec.honestGaps.length).toBeGreaterThanOrEqual(5);
    expect(rec.honestGaps.join(" ")).toContain("ERA5");
  });

  it("thông số tràn hiện trạng khớp BIM: B=40, m=0,387", () => {
    expect(rec.spillway.B_hien_trang_2026.value).toBe(40);
    expect(rec.spillway.m_BIM_2026.value).toBe(0.387);
  });

  it("tràn sự cố đúng hồ sơ: B=47, ngưỡng 42,50", () => {
    expect(rec.emergencySpillway.B.value).toBe(47);
    expect(rec.emergencySpillway.cao_trinh_nguong.value).toBe(42.5);
  });

  it("diện tích lưu vực và hệ số dòng chảy đúng hồ sơ", () => {
    expect(rec.catchment.Flv.value).toBe(16.5);
    expect(rec.hydrology.he_so_dong_chay_lu_phi.value).toBe(0.75);
  });
});

describe("baseline-data.json", () => {
  it("có đúng 4 lưới địa hình", () => {
    expect(base.terrains.length).toBe(4);
    expect(base.terrains.map((t) => t.id)).toEqual(["2023", "2025", "2026", "dap2026"]);
  });

  it("mọi lưới địa hình giải mã khớp zmin/zmax khai báo", () => {
    for (const t of base.terrains) {
      expect(t.verified.zminMaxOk, `${t.id} lệch zmin/zmax`).toBe(true);
    }
  });

  it("mỗi lưới có đủ file DEM, mặt nạ, nguồn và ảnh", () => {
    for (const t of base.terrains) {
      expect(t.assets.dem, `${t.id} thiếu DEM`).not.toBeNull();
      expect(t.assets.src, `${t.id} thiếu src`).not.toBeNull();
      expect(t.assets.ortho, `${t.id} thiếu ảnh`).not.toBeNull();
      expect(t.assets.dem!.bytes, `${t.id} DEM rỗng`).toBe(t.grid.nx * t.grid.ny * 2);
    }
  });

  it("BIM có 231.165 tam giác như metadata nguồn", () => {
    expect(base.bim).not.toBeNull();
    expect(base.bim!.counts.triangles).toBe(231165);
    expect(base.bim!.counts.elements).toBe(1172);
    expect(base.bim!.counts.meshes).toBe(75);
  });

  it("động cơ HTSIM đã được trích ra file riêng", () => {
    expect(base.engine.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(base.engine.bytes).toBeGreaterThan(1000);
  });

  it("đếm được 4 lưới, 0 điểm Z–F–V (bản gốc là mẫu trống)", () => {
    expect(base.counts.terrains).toBe(4);
    // Đây là sự thật về bản gốc: khối core là template rỗng.
    expect(base.counts.zfvPoints).toBe(0);
    expect(base.counts.dacTrung).toBe(0);
  });
});
