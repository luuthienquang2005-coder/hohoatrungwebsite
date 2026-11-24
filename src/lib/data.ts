/**
 * Tầng dữ liệu phía máy chủ.
 *
 * Đọc các file JSON trong `data/` MỘT LẦN cho mỗi tiến trình (cache module),
 * kiểm tra hình dạng tối thiểu, rồi cắt gọn thành payload nhẹ gửi xuống client.
 *
 * Nguyên tắc:
 *   - Không bao giờ import JSON nặng (1,3 MB baseline, 13k điểm quan trắc) vào
 *     bundle client; chỉ truyền mảng số đã nén.
 *   - Nếu file thiếu/hỏng → ném lỗi rõ ràng ngay khi build, không im lặng trả rỗng.
 */

import { readFileSync } from "node:fs";
import path from "node:path";

const DATA_DIR = path.join(process.cwd(), "data");

function load<T>(file: string): T {
  const p = path.join(DATA_DIR, file);
  try {
    return JSON.parse(readFileSync(p, "utf8")) as T;
  } catch (e) {
    throw new Error(
      `Không đọc được ${file}. Chạy "node scripts/extract-legacy.mjs" và ` +
        `"node scripts/seed-cms.mjs" trước khi build. Chi tiết: ${(e as Error).message}`,
    );
  }
}

/* ---------------------------------- Kiểu ---------------------------------- */

export interface RecoveredParameters {
  _provenance: { note: string; sources: Record<string, string> };
  identity: {
    ten: string;
    ten_en: string;
    vi_tri: string;
    suoi: string;
    he_toa_do: string;
    cap_cong_trinh: string;
    loai_dieu_tiet: string;
    nam_dua_vao_su_dung: number;
    nguon: string;
  };
  levels: { values: Record<string, { value: number; source: string; note: string }> };
  volumes: Record<string, { value: number; source: string; note: string }>;
  dam: Record<string, { value: number | string; unit?: string; source: string }>;
  spillway: Record<string, { value: number | string; unit?: string; source: string; note?: string }>;
  emergencySpillway: {
    B: { value: number; source: string };
    cao_trinh_nguong: { value: number; source: string };
    hien_trang: string;
    anh_huong_den_mo_hinh: { code: string; detail: string; ket_luan: string; xu_ly: string };
  };
  culvert: Record<string, { value: number | string; unit?: string; source: string }>;
  catchment: Record<string, { value: number | string; source: string }>;
  zfv: { Z: number[]; F: number[]; V: number[]; source: string; integrity: { anomaly: { code: string; at: string; detail: string; handling: string } } };
  floodHydrographs: {
    source: string;
    typical1999: { Qdh: number; Wdh: number };
    series: Record<string, { label: string; T: number[]; Q: number[] }>;
  };
  hydrology: {
    he_so_dong_chay_lu_phi: { value: number; source: string };
    mua_ngay_max_theo_tan_suat: { P_percent: number[]; mm: number[]; source: string };
    mua_tuoi_thang_p85: { thang: number[]; mm: number[]; source: string };
    ton_that_boc_hoi_thang: Record<string, number>;
  };
  waterBalance: {
    thang: number[];
    Wden: number[];
    WNN: number[];
    WSH: number[];
    WCN: number[];
    deltaW: number[];
    capacity: Record<string, { value: number; source: string }>;
    nhan_xet_cua_bao_cao: string;
  };
  sedimentation: Record<string, unknown>;
  monitoring: Record<string, unknown>;
  conflictRegister: Array<{ code: string; nhom: string; noi_dung: string; gia_tri_cac_nguon: string; xu_ly: string; trang_thai: string }>;
  honestGaps: string[];
  terrainProvenance: Record<string, unknown>;
  systemBoundaries: { muc_truong_thanh: string; cap12: { status: string; severity: string; note: string }; dieu_khien: string };
  validation: {
    method: string;
    results: Array<{ scenario: string; engine: number; published: number; publishedFrom: string; delta: number; verdict: string }>;
    conclusion: string;
  };
}

export interface MonitoringFile {
  _provenance: Record<string, unknown>;
  integrity: {
    points: number;
    first_date: string;
    last_date: string;
    span_days: number;
    date_gaps: number;
    complete_daily: boolean;
    numeric_values: number;
    missing_values: number;
    min: number;
    max: number;
  };
  levels_reference: { ref_day: number; MNDBT: number; MNC: number; MNDGC: number };
  continuous: Array<{ date: string; year: number; month: number; day: number; mn: number | null }>;
  summary: Array<{ year: number; count: number; min: number; max: number; mean: number }>;
}

export interface Era5File {
  _provenance: Record<string, unknown>;
  stats: { years: number; units: string; max: [number, number, string]; min: [number, number, string]; mean: number };
  rows: Array<[number, number, string]>;
}

/* --------------------- Nội dung văn bản bóc từ bản gốc --------------------- */

/** Một dòng trong bảng GTI: [nhãn, ký hiệu, giá trị, ghi chú]. */
export type GtiRow = [string, string, string, string?];

export interface LegacyGti {
  tongquan?: { tieu_de: string; rows: GtiRow[] };
  ho?: {
    tieu_de: string;
    muc: Array<[string, string, number, string]>;
    dung_tich: Array<[string, string, string, string, string]>;
    dinh_dap: number;
    tuong: number;
    nguong_cong: number;
  };
  dau_moi?: {
    tieu_de: string;
    cards: Array<{
      g: string;
      ten: string;
      phu: string;
      mau: string;
      rows: GtiRow[];
    }>;
  };
}

export interface LegacyGisLayer {
  type: "header" | "layer";
  label?: string;
  name?: string;
  truth?: string;
  access?: string;
  defaultOn?: boolean;
}

export interface LegacyViewerInventory {
  _provenance: Record<string, unknown>;
  webgisLayers: LegacyGisLayer[];
  presets: {
    cameras: string[];
    lighting: string[];
    sections: string[];
    viewModes: string[];
  };
}

export interface CmsContent {
  _meta: { version: number; seededFrom: string; generator: string; note: string };
  identity: {
    name: string;
    name_en: string;
    ten: string;
    ver: string;
    org: string;
    crs: string;
    location: string;
    stream: string;
    grade: string;
    regulation: string;
    commissioned: number;
    source: string;
  };
  homepage: {
    hero: { kicker: string; title: string; subtitle: string; context: string };
    disclaimer: string;
    systemDoesNot: string[];
  };
  headworks: Array<{
    key: string;
    name: string;
    role: string;
    focus: string;
    specs: Array<{ label: string; value: string; unit: string }>;
    source: string;
    note?: string;
  }>;
  components9: Array<{ name: string; have: string; confidence: string; gap: string }>;
  characteristics: Array<{ k: string; v: number | null; dv: string; nhan: string; nguon: string }>;
  lockedParams: Array<{ group: string; name: string; value: number; unit: string; source: string; conflict: string | null }>;
  inventory: Array<{ code: string; name: string; group: string; priority: "A" | "B" | "C"; status: string; note: string }>;
  decisionQuestions: Array<{ q: string; answer: string; note: string }>;
  conflicts: Array<{ code: string; group: string; content: string; sources: string; handling: string; status: string }>;
  missing: string[];
  sedimentation: {
    annual: number | null;
    years: number;
    total: number;
    zbcTheory: number;
    zbcOther: number;
    method: string;
    source: string;
    note: string;
  };
  documents: Array<{ file: string; title: string; pages: number | null; role: string }>;
  maturity: Array<{ level: string; state: string; note: string }>;
  presentation: Array<{ n: number; title: string; script: string; route: string; action: string }>;
  /** Số đọc nhập tay từ Admin; null = dùng chuỗi quan trắc gốc. */
  manualReading?: { date: string; mn: number; note?: string } | null;
  portal: {
    title: string;
    audience: string;
    message: string;
    legalNote: string;
    hotlines: Array<{ label: string; number: string }>;
    notices: Array<{ title: string; detail: string; tone: string }>;
    disclaimer: string;
  };
  decisionLog: Array<{ at: string; scenario: string; zmax: number; note: string; operator: string }>;
}

/* -------------------------------- Bộ nạp --------------------------------- */

let _recovered: RecoveredParameters | null = null;
let _monitoring: MonitoringFile | null = null;
let _era5: Era5File | null = null;
let _legacyUi: { gti: LegacyGti | null; hdr: unknown } | null = null;
let _viewerInventory: LegacyViewerInventory | null = null;

export function getRecovered(): RecoveredParameters {
  if (!_recovered) _recovered = load<RecoveredParameters>("recovered-parameters.json");
  return _recovered;
}

/** Nội dung văn bản bóc từ JS của bản cập nhật (GTI) — dùng đối chiếu/bổ sung. */
export function getLegacyUi(): { gti: LegacyGti | null; hdr: unknown } {
  if (!_legacyUi) {
    const raw = load<{ gti: LegacyGti | null; hdr: unknown }>("legacy-ui-content.json");
    _legacyUi = { gti: raw.gti ?? null, hdr: raw.hdr ?? null };
  }
  return _legacyUi;
}

/** Danh mục lớp WebGIS + preset trình xem 3D của bản gốc. */
export function getLegacyViewerInventory(): LegacyViewerInventory {
  if (!_viewerInventory) {
    _viewerInventory = load<LegacyViewerInventory>("legacy-viewer-inventory.json");
  }
  return _viewerInventory;
}

export function getMonitoring(): MonitoringFile {
  if (!_monitoring) _monitoring = load<MonitoringFile>("monitoring-levels.json");
  return _monitoring;
}

/**
 * Bộ sinh `fetch-era5.mjs` từng ghi `stats.max/min` dạng object
 * `{ year, mm, endDate }` trong khi hợp đồng giao diện là tuple
 * `[năm, mm, ngày]`. Chuẩn hoá ngay tại ranh giới dữ liệu để mọi phân hệ
 * (Điều hành, So sánh A/B) nhận đúng một dạng.
 */
type EraStatRaw =
  | [number, number, string]
  | { year: number; mm: number; endDate: string };

function normalizeEraStat(v: EraStatRaw): [number, number, string] {
  if (Array.isArray(v)) return [Number(v[0]), Number(v[1]), String(v[2] ?? "")];
  return [Number(v.year), Number(v.mm), String(v.endDate ?? "")];
}

export function getEra5(): Era5File {
  if (!_era5) {
    const raw = load<Era5File & { stats: Omit<Era5File["stats"], "max" | "min"> & { max: EraStatRaw; min: EraStatRaw } }>(
      "era5-rainfall.json",
    );
    _era5 = {
      ...raw,
      stats: {
        ...raw.stats,
        max: normalizeEraStat(raw.stats.max),
        min: normalizeEraStat(raw.stats.min),
      },
    };
  }
  return _era5;
}

/**
 * CMS: đọc bản đang hoạt động; nếu file thiếu thì lùi về bản seed bất biến.
 * Không cache để Admin lưu xong là thấy ngay (đọc lại mỗi request).
 */
export function getCms(): CmsContent {
  return load<CmsContent>("cms-content.json");
}

export function getCmsSeed(): CmsContent {
  return load<CmsContent>("cms-seed.json");
}

/* --------------------------- Payload cho client --------------------------- */

/**
 * Chuỗi mực nước dạng nén: một mốc bắt đầu + mảng giá trị theo ngày liên tiếp.
 * 13.150 số thay vì 13.150 object → giảm ~85 % kích thước JSON.
 */
export interface CompactSeries {
  start: string;
  /** null = ngày không có số đo. */
  values: Array<number | null>;
  min: number;
  max: number;
}

export function getCompactMonitoring(): CompactSeries {
  const m = getMonitoring();
  return {
    start: m.continuous[0].date,
    values: m.continuous.map((p) => p.mn),
    min: m.integrity.min,
    max: m.integrity.max,
  };
}

/**
 * Điểm đo gần nhất có giá trị.
 *
 * Nếu Admin đã nhập số đọc mới hơn chuỗi gốc (`manualReading`), ưu tiên số đó —
 * nhưng chỉ khi ngày của nó không cũ hơn ngày cuối cùng của chuỗi.
 */
export function getLatestReading(): { date: string; mn: number; manual?: boolean } | null {
  const m = getMonitoring();
  let latest: { date: string; mn: number; manual?: boolean } | null = null;
  for (let i = m.continuous.length - 1; i >= 0; i--) {
    const p = m.continuous[i];
    if (p.mn != null) {
      latest = { date: p.date, mn: p.mn };
      break;
    }
  }
  try {
    const manual = getCms().manualReading;
    if (manual && (!latest || manual.date >= latest.date)) {
      return { date: manual.date, mn: manual.mn, manual: true };
    }
  } catch {
    /* CMS chưa đọc được → dùng chuỗi gốc */
  }
  return latest;
}

/** Tóm tắt baseline — KHÔNG bao giờ gửi cả file 1,3 MB xuống client. */
export function getBaselineSummary(): {
  terrains: number;
  reservoirTerrains: number;
  damTerrains: number;
  terrainYears: string[];
  bimElements: number;
  bimTriangles: number;
  bimMeshes: number;
  bimGroups: number;
  webgisLayers: number;
  engineBytes: number;
} {
  const b = load<{
    terrains: Array<{ id: string; nhom: string | null }>;
    bim: { counts: { elements: number; triangles: number; meshes: number } } | null;
    engine: { bytes: number };
  }>("baseline-data.json");
  return {
    terrains: b.terrains.length,
    reservoirTerrains: b.terrains.filter((t) => t.nhom !== "dap").length,
    damTerrains: b.terrains.filter((t) => t.nhom === "dap").length,
    terrainYears: b.terrains.filter((t) => /^20\d\d$/.test(t.id)).map((t) => t.id),
    bimElements: b.bim?.counts.elements ?? 0,
    bimTriangles: b.bim?.counts.triangles ?? 0,
    bimMeshes: b.bim?.counts.meshes ?? 0,
    bimGroups: Object.keys(
      (b as unknown as { bim?: { nhom?: Record<string, string> } }).bim?.nhom ?? {},
    ).length,
    webgisLayers: (() => {
      try {
        return getLegacyViewerInventory().webgisLayers.filter((l) => l.type === "layer").length;
      } catch {
        return 0;
      }
    })(),
    engineBytes: b.engine.bytes,
  };
}

/** Tóm tắt theo năm, chỉ trả các trường cần cho biểu đồ. */
export function getYearlySummary(): Array<{ year: number; count: number; min: number; max: number; mean: number }> {
  return getMonitoring().summary;
}
