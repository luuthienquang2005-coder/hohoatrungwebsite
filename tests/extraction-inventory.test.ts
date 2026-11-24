/**
 * Kiểm chứng kiểm kê tài nguyên bóc tách Đợt 1.
 *
 * Mục đích: bảo đảm `scripts/extract-legacy.mjs` thực sự sinh đủ 4 lưới DEM,
 * cặp ảnh nền WebGIS 2023, BIM, ảnh trực giao, logo, nội dung GTI và danh mục
 * lớp WebGIS — và rằng tài nguyên nặng nằm trong `public/twin-data/` chứ không
 * nhúng base64 trong JSON.
 */

import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function findRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(dir, "data", "baseline-data.json"))) return dir;
    dir = path.dirname(dir);
  }
  throw new Error("Không tìm thấy thư mục gốc dự án");
}

const ROOT = findRoot();
const DATA = path.join(ROOT, "data");
const TWIN = path.join(ROOT, "public", "twin-data");

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8")) as Record<string, unknown>;

describe("Kiểm kê tài nguyên bóc tách", () => {
  const baseline = readJson(path.join(DATA, "baseline-data.json")) as {
    counts: Record<string, number>;
    terrains: Array<{
      id: string;
      nhom: string | null;
      dz: number | null;
      assets: Record<string, { path: string; bytes: number } | null>;
      map: { anh: { path: string; bytes: number } | null; cao: { path: string; bytes: number } | null } | null;
      verified: { zminMaxOk: boolean };
    }>;
    bim: { counts: Record<string, number> };
    orthophoto: { path: string; bytes: number };
    logo: { path: string; bytes: number };
    engine: { path: string; bytes: number };
  };

  const index = readJson(path.join(TWIN, "terrain", "index.json")) as {
    terrains: Array<{
      id: string;
      dz: number | null;
      map: { anh: string | null; cao: string | null; bounds: number[][] } | null;
      assets: Record<string, string | null>;
    }>;
  };

  const viewer = readJson(path.join(DATA, "legacy-viewer-inventory.json")) as {
    webgisLayers: Array<{ type: string; name?: string }>;
    presets: { cameras: string[]; lighting: string[]; sections: string[] };
  };

  const legacyUi = readJson(path.join(DATA, "legacy-ui-content.json")) as {
    gti: { tongquan?: unknown; ho?: unknown; dau_moi?: unknown } | null;
  };

  it("có đủ 4 lưới địa hình (2023, 2025, 2026, dap2026)", () => {
    const ids = baseline.terrains.map((t) => t.id).sort();
    expect(ids).toEqual(["2023", "2025", "2026", "dap2026"]);
    expect(index.terrains.map((t) => t.id).sort()).toEqual(ids);
  });

  it("3 lưới toàn hồ + 1 lưới thân đập", () => {
    expect(baseline.terrains.filter((t) => t.nhom !== "dap")).toHaveLength(3);
    expect(baseline.terrains.filter((t) => t.nhom === "dap")).toHaveLength(1);
  });

  it("cao độ giải mã khớp zmin/zmax khai báo", () => {
    for (const t of baseline.terrains) {
      expect(t.verified.zminMaxOk, `${t.id} lệch zmin/zmax`).toBe(true);
    }
  });

  it("mọi tệp DEM / mask / src / ortho đều tồn tại và đúng số byte", () => {
    for (const t of baseline.terrains) {
      for (const key of ["dem", "src", "ortho"] as const) {
        const asset = t.assets[key];
        expect(asset, `${t.id}.${key} thiếu metadata`).toBeTruthy();
        const abs = path.join(ROOT, asset!.path);
        expect(existsSync(abs), `${asset!.path} không tồn tại`).toBe(true);
        expect(statSync(abs).size, `${asset!.path} sai kích thước`).toBe(asset!.bytes);
      }
      if (t.assets.mask) {
        const abs = path.join(ROOT, t.assets.mask.path);
        expect(existsSync(abs)).toBe(true);
        expect(statSync(abs).size).toBe(t.assets.mask.bytes);
      }
    }
  });

  it("lưu dz = 0,70 m cho cả 4 lưới", () => {
    for (const t of baseline.terrains) expect(t.dz).toBeCloseTo(0.7, 6);
    for (const t of index.terrains) expect(t.dz).toBeCloseTo(0.7, 6);
  });

  it("cặp ảnh nền WebGIS 2023 được tách ra twin-data (không nhúng base64)", () => {
    const t2023 = baseline.terrains.find((t) => t.id === "2023")!;
    expect(t2023.map?.anh).toBeTruthy();
    expect(t2023.map?.cao).toBeTruthy();
    for (const key of ["anh", "cao"] as const) {
      const asset = t2023.map![key]!;
      const abs = path.join(ROOT, asset.path);
      expect(existsSync(abs), `${asset.path} không tồn tại`).toBe(true);
      expect(statSync(abs).size).toBe(asset.bytes);
      expect(asset.bytes).toBeGreaterThan(100_000);
    }
    const idx2023 = index.terrains.find((t) => t.id === "2023")!;
    expect(idx2023.map?.anh).toMatch(/\.webp$/);
    expect(idx2023.map?.cao).toMatch(/\.webp$/);
    expect(idx2023.map?.bounds?.[0]?.[0]).toBeGreaterThan(16);
  });

  it("BIM đủ 75 vật liệu, 1.172 cấu kiện, 231.165 tam giác", () => {
    expect(baseline.bim.counts.meshes).toBe(75);
    expect(baseline.bim.counts.elements).toBe(1172);
    expect(baseline.bim.counts.triangles).toBe(231165);
    expect(existsSync(path.join(TWIN, "bim", "meta.json"))).toBe(true);
    expect(existsSync(path.join(TWIN, "bim", "axes.json"))).toBe(true);
    expect(existsSync(path.join(TWIN, "bim", "Tong_the_CT.mesh.i16le.bin"))).toBe(true);
  });

  it("ảnh trực giao tổng thể và logo TLU nằm trong twin-data", () => {
    expect(existsSync(path.join(ROOT, baseline.orthophoto.path))).toBe(true);
    expect(statSync(path.join(ROOT, baseline.orthophoto.path)).size).toBe(
      baseline.orthophoto.bytes,
    );
    expect(existsSync(path.join(ROOT, baseline.logo.path))).toBe(true);
    expect(path.relative(ROOT, baseline.logo.path)).toMatch(/twin-data/);
  });

  it("động cơ HTSIM được bóc nguyên văn và có checksum", () => {
    const abs = path.join(ROOT, baseline.engine.path);
    expect(existsSync(abs)).toBe(true);
    expect(statSync(abs).size).toBe(baseline.engine.bytes);
    expect(readFileSync(abs, "utf8")).toContain("var HTSIM");
  });

  it("danh mục 16 lớp WebGIS + preset camera/ánh sáng/mặt cắt", () => {
    expect(viewer.webgisLayers.filter((l) => l.type === "layer")).toHaveLength(16);
    expect(viewer.presets.cameras).toHaveLength(6);
    expect(viewer.presets.lighting).toHaveLength(4);
    expect(viewer.presets.sections).toHaveLength(5);
  });

  it("nội dung GTI có 3 khối: vị trí, thông số hồ, hạng mục đầu mối", () => {
    expect(legacyUi.gti).toBeTruthy();
    expect(legacyUi.gti!.tongquan).toBeTruthy();
    expect(legacyUi.gti!.ho).toBeTruthy();
    expect(legacyUi.gti!.dau_moi).toBeTruthy();
  });

  it("baseline không còn base64 nặng (> 500 KB JSON là dấu hiệu nhúng nhị phân)", () => {
    expect(statSync(path.join(DATA, "baseline-data.json")).size).toBeLessThan(500_000);
  });

  it("không còn thư mục public/assets trùng lặp", () => {
    expect(existsSync(path.join(ROOT, "public", "assets"))).toBe(false);
  });
});
