"use client";

/**
 * Phân hệ Bản đồ WebGIS — "Spatial Hydro-Command Twin".
 *
 * Bản đồ nền dùng ảnh trực giao UAV đã bóc từ tệp gốc (chạy được offline) chồng
 * lên nền vệ tinh Esri (khi có mạng). Toạ độ hiển thị theo VN-2000 và WGS84;
 * cao độ đọc từ lưới DEM của mốc đang chọn.
 *
 * Các lớp (mỗi lớp có công tắc + thanh độ mờ riêng):
 *   ảnh trực giao UAV · địa hình tô màu cao độ + đồng mức · vùng ngập theo mực
 *   nước · mặt bằng công trình đầu mối · tim đập + cọc lý trình · tim tràn/trục
 *   cống · thiết bị quan trắc (thiết kế 2026) · nhãn công trình.
 *
 * Chế độ Ghép bản đồ (?split=1): cột trái là thẻ xem trước 3D + nón quét camera
 * (FOV) vẽ trên bản đồ, xoay theo thanh trượt phương vị; cột phải là bản đồ.
 *
 * LƯU Ý VỀ TOẠ ĐỘ: vùng phủ ảnh lấy theo vùng bao lưới DEM (đúng hệ VN-2000).
 * Tuyến tim đập/tràn/cống là DẪN XUẤT từ hình học BIM (axes.json), không phải
 * toạ độ khảo sát — điều này được ghi rõ trên bản đồ.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import "leaflet/dist/leaflet.css";
import {
  ArrowLeftRight,
  Compass,
  Download,
  ExternalLink,
  Layers as LayersIcon,
  Mountain,
  Ruler,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/layout/AppProviders";
import { SplitTwin3D } from "./SplitTwin3D";
import { Chip, HudDock, Note } from "@/components/ui/primitives";
import { LineChart } from "@/components/charts/LineChart";
import { fmt, fmtSigned } from "@/lib/format";
import { simulate } from "@/lib/simulation";
import { projectOnAxis, vn2000ToWgs84, type AxisPoint } from "@/lib/hydrology/vn2000";
import {
  BIM_BASE,
  TWIN_BASE,
  decodeDem,
  decodeMask,
  terrainMeta,
  type BimData,
  type TerrainIndexEntry,
} from "@/components/twin3d/binary";

/* --------------------------------- Kiểu ---------------------------------- */

interface AxisPointK {
  east: number;
  north: number;
  k: number;
}

type Tool = "none" | "length" | "area" | "profile";

interface Pt {
  east: number;
  north: number;
}

type LayerKey =
  | "ortho"
  | "terrain"
  | "contour"
  | "terrain2023"
  | "contour2023"
  | "delta"
  | "flood"
  | "footprint"
  | "dam"
  | "axes"
  | "section"
  | "devices"
  | "labels"
  | "rain"
  | "lakeSat"
  | "downstream";

interface LayerState {
  on: boolean;
  opacity: number;
}

interface LayerMeta {
  key: LayerKey;
  label: string;
  hint: string;
  truth: string;
  disabled?: boolean;
}

/** Đủ 16 lớp / 6 nhóm theo danh mục bản gốc (legacy-viewer-inventory). */
const LAYER_GROUPS: Array<{ title: string; layers: LayerMeta[] }> = [
  {
    title: "Ảnh và địa hình UAV",
    layers: [
      { key: "ortho", label: "Ảnh trực giao UAV", hint: "Màu thực tế theo mốc đang chọn", truth: "Thật" },
      { key: "terrain", label: "Địa hình: bóng đổ + màu cao độ", hint: "Tô màu cao độ, bóng đổ", truth: "Thật" },
      {
        key: "contour",
        label: "Đường đồng mức 1 m (đậm mỗi 5 m)",
        hint: "Bóc từ lưới DEM đang chọn",
        truth: "Thật",
      },
    ],
  },
  {
    title: "Địa hình 2023",
    layers: [
      { key: "terrain2023", label: "Ảnh nền 2023: màu thực tế (WGS84)", hint: "Ảnh nắn từ VN-2000 bằng 7 tham số", truth: "Thật" },
      { key: "contour2023", label: "Đường đồng mức 2023", hint: "1 m, đậm mỗi 5 m", truth: "Thật" },
    ],
  },
  {
    title: "Mặt nước",
    layers: [
      { key: "delta", label: "Chênh cao 2026 − 2023 (thân đập)", hint: "Xanh = bồi, đỏ = xói (±2 m)", truth: "Thật" },
    ],
  },
  {
    title: "Mực nước và vùng ngập lòng hồ",
    layers: [{ key: "flood", label: "Vùng ngập theo mực nước đang chọn", hint: "Theo mặt nạ lòng hồ", truth: "Mô phỏng" }],
  },
  {
    title: "Công trình đầu mối",
    layers: [
      { key: "footprint", label: "Mặt bằng công trình", hint: "Dẫn xuất từ mô hình BIM Revit", truth: "Thật" },
      { key: "dam", label: "Tim đập và cọc lý trình", hint: "Dẫn xuất từ hình học BIM", truth: "Thật" },
      { key: "axes", label: "Tim tràn và trục cống", hint: "Dẫn xuất từ hình học BIM", truth: "Thật" },
      { key: "section", label: "Mặt cắt ngang đang chọn (màn 3D)", hint: "Mở từ /twin-3d kèm lý trình K", truth: "Thật" },
      { key: "devices", label: "Thiết bị quan trắc (thiết kế 2026)", hint: "Vị trí minh họa theo tim đập", truth: "Thật" },
      { key: "labels", label: "Nhãn công trình (bản vẽ)", hint: "Chữ mặt bằng theo bản vẽ", truth: "Thật" },
    ],
  },
  {
    title: "Tham khảo",
    layers: [
      { key: "rain", label: "Điểm lấy dự báo mưa", hint: "Lưới ERA5 ~25 km của Open-Meteo", truth: "Thật" },
      { key: "lakeSat", label: "Mặt nước hồ giải đoán ảnh vệ tinh (v0.1)", hint: "Viền mặt nạ lòng hồ", truth: "Minh họa" },
      { key: "downstream", label: "Vùng hạ du, bản đồ ngập", hint: "Chưa có dữ liệu số hóa", truth: "Chưa có", disabled: true },
    ],
  },
];

const LAYER_META: LayerMeta[] = LAYER_GROUPS.flatMap((g) => g.layers);

const DEFAULT_LAYERS: Record<LayerKey, LayerState> = {
  ortho: { on: true, opacity: 0.95 },
  terrain: { on: false, opacity: 0.7 },
  contour: { on: true, opacity: 0.85 },
  terrain2023: { on: false, opacity: 0.8 },
  contour2023: { on: false, opacity: 0.85 },
  delta: { on: false, opacity: 0.85 },
  flood: { on: true, opacity: 0.45 },
  footprint: { on: true, opacity: 0.55 },
  dam: { on: true, opacity: 1 },
  axes: { on: true, opacity: 0.95 },
  section: { on: true, opacity: 1 },
  devices: { on: false, opacity: 1 },
  labels: { on: true, opacity: 1 },
  rain: { on: false, opacity: 1 },
  lakeSat: { on: false, opacity: 0.8 },
  downstream: { on: false, opacity: 0 },
};

/** 4 nền bản đồ (chọn trong HUD "Nền bản đồ"). */
const BASEMAPS: Record<
  "sat" | "topo" | "dark" | "osm",
  { label: string; url: string; opacity: number; attribution: string; subdomains?: string }
> = {
  sat: {
    label: "Vệ tinh Esri",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    opacity: 0.55,
    attribution: "Ảnh nền © Esri",
  },
  topo: {
    label: "Địa hình",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    opacity: 0.7,
    attribution: "© OpenTopoMap (CC-BY-SA)",
    subdomains: "abc",
  },
  dark: {
    label: "Nền tối",
    url: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png",
    opacity: 0.9,
    attribution: "© OpenStreetMap © CARTO",
    subdomains: "abcd",
  },
  osm: {
    label: "Đường phố",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    opacity: 0.85,
    attribution: "© OpenStreetMap",
  },
};

const CLAY = "#b3261e";
const VIOLET = "#8b5cf6";
const WRENCH = "#c62828";
const BLUE = "#1f75b5";

/* --------------------------- Tiện ích hình ảnh ---------------------------- */

/** Bảng màu cao độ dạng CSS (khớp engine 3D). */
function hypsoRGB(t: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [61, 107, 99]],
    [0.16, [89, 138, 102]],
    [0.34, [154, 168, 110]],
    [0.52, [194, 168, 112]],
    [0.7, [184, 144, 107]],
    [0.86, [173, 148, 135]],
    [1.0, [230, 229, 224]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const r = (t - t0) / (t1 - t0 || 1);
      return [
        Math.round(c0[0] + (c1[0] - c0[0]) * r),
        Math.round(c0[1] + (c1[1] - c0[1]) * r),
        Math.round(c0[2] + (c1[2] - c0[2]) * r),
      ];
    }
  }
  return stops[stops.length - 1][1];
}

/**
 * Vẽ lớp "địa hình tô cao độ + bóng đổ + đồng mức" thành canvas.
 * Trả về ảnh dataURL để dùng làm ImageOverlay — nhanh hơn hàng nghìn polyline.
 */
function renderTerrainCanvas(
  meta: TerrainIndexEntry,
  z: Float32Array,
  contourInterval: number,
): { url: string; width: number; height: number } | null {
  if (typeof document === "undefined") return null;
  // Bước lấy mẫu để bề rộng canvas khoảng 720 px (đủ sắc, vẫn nhanh).
  const step = Math.max(1, Math.ceil(meta.nx / 720));
  const nx = Math.floor((meta.nx - 1) / step) + 1;
  const ny = Math.floor((meta.ny - 1) / step) + 1;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;

  const img = ctx.createImageData(nx, ny);
  const span = Math.max(1e-6, meta.zmax - meta.zmin);
  const at = (c: number, r: number) => z[Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, c * step)];

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const v = at(c, r);
      const idx = (r * nx + c) * 4;
      if (Number.isNaN(v)) {
        img.data[idx + 3] = 0;
        continue;
      }
      const t = (v - meta.zmin) / span;
      const [R, G, B] = hypsoRGB(t);
      // Bóng đổ: đạo hàm theo hướng Tây Bắc.
      const l = c > 0 ? at(c - 1, r) : v;
      const u = r > 0 ? at(c, r - 1) : v;
      const dzx = Number.isNaN(l) ? 0 : v - l;
      const dzy = Number.isNaN(u) ? 0 : v - u;
      const shade = Math.max(-0.32, Math.min(0.32, (dzx + dzy) * 0.32));
      const k = 1 + shade;
      img.data[idx] = Math.max(0, Math.min(255, R * k));
      img.data[idx + 1] = Math.max(0, Math.min(255, G * k));
      img.data[idx + 2] = Math.max(0, Math.min(255, B * k));
      img.data[idx + 3] = 235;
    }
  }
  ctx.putImageData(img, 0, 0);

  // Đường đồng mức vẽ đè (5 m đậm, 1 m mảnh).
  if (contourInterval > 0) {
    const drawAt = (interval: number, style: string, width: number) => {
      ctx.strokeStyle = style;
      ctx.lineWidth = width;
      ctx.beginPath();
      for (let r = 0; r < ny - 1; r++) {
        for (let c = 0; c < nx - 1; c++) {
          const a = at(c, r);
          const b = at(c + 1, r);
          const cc = at(c, r + 1);
          const d = at(c + 1, r + 1);
          if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(cc) || Number.isNaN(d)) continue;
          const lo = Math.min(a, b, cc, d);
          const hi = Math.max(a, b, cc, d);
          for (let lv = Math.ceil(lo / interval) * interval; lv <= hi; lv += interval) {
            const e: Array<[number, number]> = [];
            if (a < lv !== b < lv) e.push([c + (lv - a) / (b - a || 1), r]);
            if (b < lv !== d < lv) e.push([c + 1, r + (lv - b) / (d - b || 1)]);
            if (d < lv !== cc < lv) e.push([c + (lv - d) / (cc - d || 1), r + 1]);
            if (cc < lv !== a < lv) e.push([c, r + (lv - cc) / (a - cc || 1)]);
            if (e.length === 2) {
              ctx.moveTo(e[0][0], e[0][1]);
              ctx.lineTo(e[1][0], e[1][1]);
            }
          }
        }
      }
      ctx.stroke();
    };
    if (contourInterval <= 1) drawAt(1, "rgba(10,24,32,0.22)", 0.6);
    drawAt(5, "rgba(8,20,28,0.55)", 1);
  }

  return { url: cv.toDataURL("image/png"), width: nx, height: ny };
}

/** Đường đồng mức tách riêng (nền trong suốt) — lớp bật/tắt độc lập. */
function renderContourCanvas(
  meta: TerrainIndexEntry,
  z: Float32Array,
  interval: number,
): { url: string; width: number; height: number } | null {
  if (typeof document === "undefined" || interval <= 0) return null;
  const step = Math.max(1, Math.ceil(meta.nx / 760));
  const nx = Math.floor((meta.nx - 1) / step) + 1;
  const ny = Math.floor((meta.ny - 1) / step) + 1;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const at = (c: number, r: number) => z[Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, c * step)];
  const drawAt = (iv: number, style: string, width: number) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let r = 0; r < ny - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const a = at(c, r);
        const b = at(c + 1, r);
        const cc = at(c, r + 1);
        const d = at(c + 1, r + 1);
        if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(cc) || Number.isNaN(d)) continue;
        const lo = Math.min(a, b, cc, d);
        const hi = Math.max(a, b, cc, d);
        for (let lv = Math.ceil(lo / iv) * iv; lv <= hi; lv += iv) {
          const e: Array<[number, number]> = [];
          if (a < lv !== b < lv) e.push([c + (lv - a) / (b - a || 1), r]);
          if (b < lv !== d < lv) e.push([c + 1, r + (lv - b) / (d - b || 1)]);
          if (d < lv !== cc < lv) e.push([c + (lv - d) / (cc - d || 1), r + 1]);
          if (cc < lv !== a < lv) e.push([c, r + (lv - cc) / (a - cc || 1)]);
          if (e.length === 2) {
            ctx.moveTo(e[0][0], e[0][1]);
            ctx.lineTo(e[1][0], e[1][1]);
          }
        }
      }
    }
    ctx.stroke();
  };
  if (interval <= 1) drawAt(1, "rgba(10,24,32,0.30)", 0.6);
  drawAt(5, "rgba(8,20,28,0.65)", 1);
  return { url: cv.toDataURL("image/png"), width: nx, height: ny };
}

/** Vẽ vùng ngập (ô thuộc lòng hồ có z ≤ mực nước) thành canvas trong suốt. */
function renderFloodCanvas(
  meta: TerrainIndexEntry,
  z: Float32Array,
  mask: Uint8Array | null,
  waterLevel: number,
): { url: string; width: number; height: number } | null {
  if (typeof document === "undefined") return null;
  const step = Math.max(1, Math.ceil(meta.nx / 520));
  const nx = Math.floor((meta.nx - 1) / step) + 1;
  const ny = Math.floor((meta.ny - 1) / step) + 1;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(nx, ny);
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const i = Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, c * step);
      const v = z[i];
      const idx = (r * nx + c) * 4;
      const inLake = mask ? mask[i] === 1 : true;
      if (Number.isNaN(v) || v > waterLevel || !inLake) {
        img.data[idx + 3] = 0;
        continue;
      }
      const depth = Math.min(6, waterLevel - v);
      img.data[idx] = 34;
      img.data[idx + 1] = Math.round(150 + depth * 12);
      img.data[idx + 2] = Math.round(214 + depth * 5);
      img.data[idx + 3] = 172;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { url: cv.toDataURL("image/png"), width: nx, height: ny };
}

/** Bảng màu chênh cao: xanh = bồi (+), đỏ = xói (−), xám = không đổi. */
function deltaRGB(dz: number, range = 2): [number, number, number] {
  if (!Number.isFinite(dz) || Math.abs(dz) < 0.04) return [128, 148, 162];
  const t = Math.min(1, Math.abs(dz) / range);
  const target: [number, number, number] = dz > 0 ? [26, 205, 128] : [232, 74, 62];
  return [
    Math.round(128 + (target[0] - 128) * t),
    Math.round(148 + (target[1] - 148) * t),
    Math.round(162 + (target[2] - 162) * t),
  ];
}

/**
 * Vẽ chênh cao giữa hai lưới (mốc đang xem − mốc đối chứng) thành canvas.
 * Lấy mẫu hai lưới trên lưới đang hiển thị; ô ngoài vùng phủ của lưới kia → trong suốt.
 */
function renderDeltaCanvas(
  meta: TerrainIndexEntry,
  z: Float32Array,
  other: { meta: TerrainIndexEntry; z: Float32Array },
  range = 2,
): { url: string; width: number; height: number } | null {
  if (typeof document === "undefined") return null;
  const step = Math.max(1, Math.ceil(meta.nx / 720));
  const nx = Math.floor((meta.nx - 1) / step) + 1;
  const ny = Math.floor((meta.ny - 1) / step) + 1;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(nx, ny);
  const at = (c: number, r: number) => z[Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, c * step)];
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = (r * nx + c) * 4;
      const v = at(c, r);
      const east = meta.E0 + Math.min(meta.nx - 1, c * step) * meta.dx;
      const north = meta.N0 - Math.min(meta.ny - 1, r * step) * meta.dx;
      const oc = Math.round((east - other.meta.E0) / other.meta.dx);
      const orow = Math.round((other.meta.N0 - north) / other.meta.dx);
      if (Number.isNaN(v) || oc < 0 || oc >= other.meta.nx || orow < 0 || orow >= other.meta.ny) {
        img.data[idx + 3] = 0;
        continue;
      }
      const ov = other.z[orow * other.meta.nx + oc];
      if (Number.isNaN(ov)) {
        img.data[idx + 3] = 0;
        continue;
      }
      const [R, G, B] = deltaRGB(v - ov, range);
      img.data[idx] = R;
      img.data[idx + 1] = G;
      img.data[idx + 2] = B;
      img.data[idx + 3] = 205;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { url: cv.toDataURL("image/png"), width: nx, height: ny };
}

/** Đường viền mặt nạ lòng hồ (lớp "mặt nước giải đoán vệ tinh v0.1"). */
function renderLakeOutline(meta: TerrainIndexEntry, mask: Uint8Array | null): string | null {
  if (typeof document === "undefined" || !mask) return null;
  const step = Math.max(1, Math.ceil(meta.nx / 640));
  const nx = Math.floor((meta.nx - 1) / step) + 1;
  const ny = Math.floor((meta.ny - 1) / step) + 1;
  const cv = document.createElement("canvas");
  cv.width = nx;
  cv.height = ny;
  const ctx = cv.getContext("2d");
  if (!ctx) return null;
  const inMask = (c: number, r: number) => {
    const cc = Math.min(meta.nx - 1, c * step);
    const rr = Math.min(meta.ny - 1, r * step);
    return mask[rr * meta.nx + cc] === 1;
  };
  ctx.strokeStyle = "rgba(56,189,248,0.85)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const cur = inMask(c, r);
      const right = c + 1 < nx ? inMask(c + 1, r) : false;
      const down = r + 1 < ny ? inMask(c, r + 1) : false;
      if (cur !== right) {
        ctx.moveTo(c + 1, r);
        ctx.lineTo(c + 1, r + 1);
      }
      if (cur !== down) {
        ctx.moveTo(c, r + 1);
        ctx.lineTo(c + 1, r + 1);
      }
    }
  }
  ctx.stroke();
  return cv.toDataURL("image/png");
}

/** Bao lồi (monotone chain) của tập điểm VN-2000. */
function convexHull(pts: Array<[number, number]>): Array<[number, number]> {
  if (pts.length < 3) return pts;
  const p = [...pts].sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Array<[number, number]> = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

/* ------------------------------ Thành phần ------------------------------- */

export function WebGISView() {
  const { waterLevel, setWaterLevel, levels, terrainYear } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const split = searchParams.get("split") === "1";
  /** Lý trình mặt cắt 3D đang mở (nếu đến từ nút "Xem trên bản đồ"). */
  const kParam = searchParams.get("k");
  /** Điều hướng mềm; ref giữ router mới nhất để effect khởi tạo một lần đọc được. */
  const routerRef = useRef(router);
  routerRef.current = router;

  const mapEl = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const LRef = useRef<typeof import("leaflet") | null>(null);
  const layersRef = useRef<Record<string, unknown>>({});

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [cursor, setCursor] = useState<{ east: number; north: number; z: number | null } | null>(null);
  const [tool, setTool] = useState<Tool>("none");
  const [points, setPoints] = useState<Pt[]>([]);
  const [profile, setProfile] = useState<Array<{ s: number; z: number }>>([]);
  const [layers, setLayers] = useState<Record<LayerKey, LayerState>>(DEFAULT_LAYERS);
  const [contourInterval, setContourInterval] = useState<0 | 1 | 5>(5);
  const [cam3d, setCam3d] = useState<{ bearing: number; east: number; north: number } | null>(null);
  const [basemap, setBasemap] = useState<"sat" | "topo" | "dark" | "osm">("sat");
  const [playing, setPlaying] = useState(false);
  const playRef = useRef<number | null>(null);
  const bearingParam = Number(searchParams.get("bearing"));
  const [bearing, setBearing] = useState(
    Number.isFinite(bearingParam) && searchParams.get("bearing") != null
      ? ((Math.round(bearingParam) % 360) + 360) % 360
      : 215,
  );
  const [meta, setMeta] = useState<TerrainIndexEntry | null>(null);
  const [renderTick, setRenderTick] = useState(0);
  const [busy, setBusy] = useState(false);

  const demRef = useRef<{ meta: TerrainIndexEntry; z: Float32Array; mask: Uint8Array | null } | null>(null);
  const dem2023Ref = useRef<{ meta: TerrainIndexEntry; z: Float32Array; mask: Uint8Array | null } | null>(null);
  const deltaRef = useRef<{ meta: TerrainIndexEntry; z: Float32Array } | null>(null);
  const axesRef = useRef<Record<string, AxisPointK[]>>({});
  const bimRef = useRef<BimData | null>(null);
  const bimPositionsRef = useRef<Int16Array | null>(null);
  const metaRef = useRef<TerrainIndexEntry | null>(null);
  const affineRef = useRef<{ lat: number; lon: number; dLat: number; dLon: number } | null>(null);

  const measure = useMemo(() => {
    if (points.length < 2) return { length: 0, area: 0 };
    let len = 0;
    for (let i = 1; i < points.length; i++) {
      len += Math.hypot(points[i].east - points[i - 1].east, points[i].north - points[i - 1].north);
    }
    let area = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      area += a.east * b.north - b.east * a.north;
    }
    return { length: len, area: Math.abs(area) / 2 };
  }, [points]);

  /** Đọc cao độ DEM tại toạ độ VN-2000. */
  const zAtPoint = useCallback((east: number, north: number): number | null => {
    const dem = demRef.current;
    if (!dem) return null;
    const { meta: m, z } = dem;
    const col = Math.round((east - m.E0) / m.dx);
    const row = Math.round((m.N0 - north) / m.dx);
    if (col < 0 || col >= m.nx || row < 0 || row >= m.ny) return null;
    const v = z[row * m.nx + col];
    return Number.isNaN(v) ? null : v;
  }, []);

  /** Chuyển WGS84 → VN-2000 bằng tìm ngược Newton quanh tâm lưới. */
  const wgsToVn = useCallback((lat: number, lon: number): Pt | null => {
    const aff = affineRef.current;
    if (!aff) return null;
    let east = 0;
    let north = 0;
    const dem = demRef.current;
    if (dem) {
      east = dem.meta.E0;
      north = dem.meta.N0;
      const c = vn2000ToWgs84(north, east);
      east += (lon - c.lon) / aff.dLon;
      north += (lat - c.lat) / aff.dLat;
    } else {
      east = (lon - aff.lon) / aff.dLon + 500000;
      north = (lat - aff.lat) / aff.dLat;
    }
    for (let it = 0; it < 4; it++) {
      const g = vn2000ToWgs84(north, east);
      const dLat = g.lat - lat;
      const dLon = g.lon - lon;
      north -= dLat / aff.dLat;
      east -= dLon / aff.dLon;
    }
    return { east, north };
  }, []);

  /* -------- Phát diễn biến lũ 36 h ngay trong chế độ ghép (3D ↔ map) ------ */
  const stopFlood = useCallback(() => {
    if (playRef.current) cancelAnimationFrame(playRef.current);
    playRef.current = null;
    setPlaying(false);
  }, []);

  const playFlood = useCallback(
    (kind: "P1" | "P02" | "PMF") => {
      stopFlood();
      const cfg = { src: kind, kq: 1, P: 300, Zi: levels.MNDBT, cong: false } as const;
      const out = simulate(cfg, { eraRows: [] });
      const Z = out.result.Z;
      if (!Z.length) return;
      setPlaying(true);
      const t0 = performance.now();
      const DURATION = 12000;
      let lastUpdate = 0;
      const tick = () => {
        const now = performance.now();
        const r = Math.min(1, (now - t0) / DURATION);
        const i = Math.min(Z.length - 1, Math.floor(r * (Z.length - 1)));
        if (now - lastUpdate > 120) {
          lastUpdate = now;
          setWaterLevel(Z[i]);
        }
        if (r < 1) {
          playRef.current = requestAnimationFrame(tick);
        } else {
          playRef.current = null;
          setPlaying(false);
          setWaterLevel(Z[Z.length - 1]);
        }
      };
      playRef.current = requestAnimationFrame(tick);
    },
    [levels.MNDBT, setWaterLevel, stopFlood],
  );

  useEffect(() => () => stopFlood(), [stopFlood]);

  /* ------------------------------- Khởi tạo ------------------------------- */
  useEffect(() => {
    let cancelled = false;
    const el = mapEl.current;
    if (!el) return;

    (async () => {
      try {
        const [m, meta23, metaDap, axesRes, bimRes, meshRes, L] = await Promise.all([
          terrainMeta(terrainYear),
          terrainMeta("2023"),
          terrainMeta("dap2026"),
          fetch(`${BIM_BASE}/axes.json`, { cache: "force-cache" }),
          fetch(`${BIM_BASE}/meta.json`, { cache: "force-cache" }),
          fetch(`${BIM_BASE}/Tong_the_CT.mesh.i16le.bin`, { cache: "force-cache" }),
          import("leaflet"),
        ]); 
        if (cancelled) return;
        metaRef.current = m;
        setMeta(m);
        if (axesRes.ok) {
          const ax = await axesRes.json();
          axesRef.current = ax.axes ?? {};
        }
        if (bimRes.ok) {
          bimRef.current = (await bimRes.json()) as BimData;
        }
        if (meshRes.ok) {
          bimPositionsRef.current = new Int16Array(await meshRes.arrayBuffer());
        }

        const demBuf = await fetch(`${TWIN_BASE}/terrain/${m.id}.z.i16le.bin`, { cache: "force-cache" });
        if (!demBuf.ok) throw new Error("Không tải được DEM");
        const demArr = await demBuf.arrayBuffer();
        if (cancelled) return;
        const mask = await loadLakeMask(m.id, m.nx * m.ny);
        if (cancelled) return;
        demRef.current = { meta: m, z: decodeDem(demArr, m.nx, m.ny), mask };

        // Hệ số affine cục bộ tại tâm vùng bao (để đổi WGS84 → VN-2000).
        const b = m.bounds && m.bounds.length >= 2 ? m.bounds : null;
        const E1 = m.E0 + (m.nx - 1) * m.dx;
        const N1 = m.N0 - (m.ny - 1) * m.dx;
        const Ec = (m.E0 + E1) / 2;
        const Nc = (m.N0 + N1) / 2;
        const g0 = vn2000ToWgs84(Nc, Ec);
        const gN = vn2000ToWgs84(Nc + 100, Ec);
        const gE = vn2000ToWgs84(Nc, Ec + 100);
        affineRef.current = {
          lat: g0.lat,
          lon: g0.lon,
          dLat: (gN.lat - g0.lat) / 100,
          dLon: (gE.lon - g0.lon) / 100,
        };

        LRef.current = L;
        const boundsLL: [[number, number], [number, number]] = b
          ? [
              [b[0][0], b[0][1]],
              [b[1][0], b[1][1]],
            ]
          : [
              (() => {
                const g = vn2000ToWgs84(N1, m.E0);
                return [g.lat, g.lon] as [number, number];
              })(),
              (() => {
                const g = vn2000ToWgs84(m.N0, E1);
                return [g.lat, g.lon] as [number, number];
              })(),
            ];

        const map = L.map(el, {
          zoomControl: true,
          attributionControl: true,
          preferCanvas: true,
        }).fitBounds(boundsLL, { padding: [12, 12] });
        mapRef.current = map;

        // Nền vệ tinh Esri (tự lùi về nền tối khi mất mạng — ảnh UAV vẫn hiện).
        const base = L.tileLayer(BASEMAPS.sat.url, {
          maxZoom: 19,
          opacity: BASEMAPS.sat.opacity,
          attribution: BASEMAPS.sat.attribution,
        }).addTo(map);

        const bounds = L.latLngBounds(boundsLL[0], boundsLL[1]);

        const ortho = L.imageOverlay(`/twin-data/terrain/${m.id}.rgb.jpg`, bounds, {
          opacity: DEFAULT_LAYERS.ortho.opacity,
          interactive: false,
        }).addTo(map);

        const terrainLayer = L.imageOverlay(canvasUrl("empty"), bounds, {
          opacity: DEFAULT_LAYERS.terrain.opacity,
          interactive: false,
        });
        const contourLayer = L.imageOverlay(canvasUrl("empty"), bounds, {
          opacity: DEFAULT_LAYERS.contour.opacity,
          interactive: false,
        }).addTo(map);
        const floodLayer = L.imageOverlay(canvasUrl("empty"), bounds, {
          opacity: DEFAULT_LAYERS.flood.opacity,
          interactive: false,
        }).addTo(map);

        // Lưới 2023 (nếu khác mốc đang xem) — ảnh màu + đồng mức riêng.
        const bounds23Dem = (() => {
          const b = meta23.bounds;
          if (b && b.length >= 2) {
            return L.latLngBounds([b[0][0], b[0][1]], [b[1][0], b[1][1]]);
          }
          const E1 = meta23.E0 + (meta23.nx - 1) * meta23.dx;
          const N1 = meta23.N0 - (meta23.ny - 1) * meta23.dx;
          const g = vn2000ToWgs84(N1, meta23.E0);
          const h = vn2000ToWgs84(meta23.N0, E1);
          return L.latLngBounds([g.lat, g.lon], [h.lat, h.lon]);
        })();
        const bounds23Map = (() => {
          const b = meta23.map?.bounds;
          if (b && b.length >= 2) return L.latLngBounds([b[0][0], b[0][1]], [b[1][0], b[1][1]]);
          return bounds23Dem;
        })();
        const terrain2023Layer = L.imageOverlay("/twin-data/terrain/2023.map.anh.webp", bounds23Map, {
          opacity: DEFAULT_LAYERS.terrain2023.opacity,
          interactive: false,
        });
        const contour2023Layer = L.imageOverlay(canvasUrl("empty"), bounds23Dem, {
          opacity: DEFAULT_LAYERS.contour2023.opacity,
          interactive: false,
        });

        // Chênh cao 2026 − 2023 trên dải thân đập 0,5 m.
        const boundsDap = (() => {
          const b = metaDap.bounds;
          if (b && b.length >= 2) return L.latLngBounds([b[0][0], b[0][1]], [b[1][0], b[1][1]]);
          return bounds;
        })();
        const deltaLayer = L.imageOverlay(canvasUrl("empty"), boundsDap, {
          opacity: DEFAULT_LAYERS.delta.opacity,
          interactive: false,
        });

        // Mặt nước hồ giải đoán ảnh vệ tinh (viền mặt nạ lòng hồ).
        const lakeSatLayer = L.imageOverlay(canvasUrl("empty"), bounds, {
          opacity: DEFAULT_LAYERS.lakeSat.opacity,
          interactive: false,
        });

        // Nhóm hình học vector.
        const group = (on: boolean) => {
          const g = L.layerGroup();
          if (on) g.addTo(map);
          return g;
        };
        const damGroup = group(DEFAULT_LAYERS.dam.on);
        const axesGroup = group(DEFAULT_LAYERS.axes.on);
        const deviceGroup = group(DEFAULT_LAYERS.devices.on);
        const footprintGroup = group(DEFAULT_LAYERS.footprint.on);
        const labelGroup = group(DEFAULT_LAYERS.labels.on);
        const coneGroup = L.layerGroup();
        const measureGroup = L.layerGroup().addTo(map);
        const sectionGroup = L.layerGroup().addTo(map);
        const rainGroup = group(DEFAULT_LAYERS.rain.on);
        {
          // Điểm lấy dự báo mưa ERA5 (Open-Meteo, lưới ~25 km) — toạ độ tâm vùng hồ.
          const g = { lat: 16.0807, lon: 108.0469 };
          L.circleMarker([g.lat, g.lon], {
            radius: 6,
            color: "#fff",
            weight: 2,
            fillColor: "#38bdf8",
            fillOpacity: 1,
          })
            .bindTooltip("Điểm lấy dự báo mưa ERA5 (Open-Meteo, ~25 km) · dùng cho xu thế, không thay trạm đo")
            .addTo(rainGroup);
        }

        const styleByKey: Record<string, { color: string; dash?: string; label: string }> = {
          dap: { color: CLAY, label: "Tim đập" },
          tran: { color: VIOLET, label: "Tim tràn" },
          cong: { color: WRENCH, dash: "6 4", label: "Trục cống" },
          nql: { color: BLUE, label: "Nhà quản lý" },
          nen: { color: "#8d6e63", dash: "3 5", label: "Nền công trình" },
        };
        const toLL = (p: { east: number; north: number }) => {
          const g = vn2000ToWgs84(p.north, p.east);
          return [g.lat, g.lon] as [number, number];
        };

        const damAxis = axesRef.current.dap ?? [];
        const axisVN: AxisPoint[] = damAxis.map((p) => [p.north, p.east, p.k] as const);

        for (const [key, pts] of Object.entries(axesRef.current)) {
          if (pts.length < 2) continue;
          const style = styleByKey[key] ?? { color: "#53625e", label: key };
          const latlngs = pts.map(toLL);
          const isMain = key === "dap" || key === "tran" || key === "cong";
          const line = L.polyline(latlngs, {
            color: style.color,
            weight: key === "dap" ? 3.4 : key === "nen" ? 1.2 : 2.2,
            dashArray: style.dash,
            opacity: 0.95,
          })
            .bindTooltip(`${style.label} · dài ${Math.round(pts[pts.length - 1].k)} m`, { sticky: true })
            .addTo(isMain ? (key === "dap" ? damGroup : axesGroup) : footprintGroup);

          if (isMain) {
            line.on("click", (ev: import("leaflet").LeafletMouseEvent) => {
              const p = wgsToVn(ev.latlng.lat, ev.latlng.lng);
              if (!p || !axisVN.length) return;
              const pr = projectOnAxis(p.north, p.east, axisVN);
              routerRef.current.push(`/twin-3d?section=ngang&k=${Math.round(pr.k)}`);
            });
          }

          // Cọc lý trình mỗi 100 m trên tim đập.
          if (key === "dap") {
            for (let k = 0; k <= pts[pts.length - 1].k; k += 100) {
              let i = 1;
              while (i < pts.length - 1 && pts[i].k < k) i++;
              const a = pts[i - 1];
              const b = pts[i];
              const r = (k - a.k) / (b.k - a.k || 1);
              const east = a.east + (b.east - a.east) * r;
              const north = a.north + (b.north - a.north) * r;
              const g = vn2000ToWgs84(north, east);
              L.circleMarker([g.lat, g.lon], {
                radius: 2.6,
                color: CLAY,
                fillColor: "#fff",
                fillOpacity: 1,
                weight: 1.5,
              })
                .bindTooltip(`K0+${k}`, { permanent: false })
                .addTo(damGroup);
            }
          }
        }

        // Mặt bằng công trình đầu mối: bao lồi đỉnh BIM theo từng nhóm.
        const bim = bimRef.current;
        if (bim && bimPositionsRef.current) {
          const [C0, C1] = bim.C;
          const q = bim.q;
          const stride = 40;
          const byGroup = new Map<string, Array<[number, number]>>();
          for (const mesh of bim.meshes) {
            if (mesh.g === "nen") continue;
            const arr = byGroup.get(mesh.g) ?? [];
            for (let i = 0; i < mesh.n; i += Math.max(stride, Math.floor(mesh.n / 220))) {
              const gi = (mesh.o + i) * 3;
              const east = C0 + (bimPositionsRef.current?.[gi] ?? 0) * q;
              const north = C1 + (bimPositionsRef.current?.[gi + 1] ?? 0) * q;
              arr.push([east, north]);
            }
            byGroup.set(mesh.g, arr);
          }
          const groupColor: Record<string, string> = {
            dap: "#c48a5f",
            tran: VIOLET,
            cong: "#7b8794",
            nql: BLUE,
          };
          for (const [g, pts] of byGroup) {
            const hull = convexHull(pts);
            if (hull.length < 3) continue;
            const latlngs = hull.map(([e, n]) => toLL({ east: e, north: n }));
            L.polygon(latlngs, {
              color: groupColor[g] ?? "#94a3b8",
              weight: 1.6,
              fillColor: groupColor[g] ?? "#94a3b8",
              fillOpacity: 0.24,
            })
              .bindTooltip(
                `${bim.nhom[g] ?? g} · mặt bằng dẫn xuất từ ${Math.round(pts.length)} đỉnh BIM`,
                { sticky: true },
              )
              .on("click", () => {
                const f = g === "dap" ? "dam" : g === "tran" ? "spillway" : g === "cong" ? "culvert" : "admin";
                routerRef.current.push(`/twin-3d?focus=${f}`);
              })
              .addTo(footprintGroup);
          }
        }

        // Thiết bị quan trắc (thiết kế 2026) — vị trí minh họa theo tim đập.
        if (damAxis.length > 2) {
          const total = damAxis[damAxis.length - 1].k;
          const atK = (k: number) => {
            let i = 1;
            while (i < damAxis.length - 1 && damAxis[i].k < k) i++;
            const a = damAxis[i - 1];
            const b = damAxis[i];
            const r = (k - a.k) / (b.k - a.k || 1);
            return { east: a.east + (b.east - a.east) * r, north: a.north + (b.north - a.north) * r };
          };
          const wells = Array.from({ length: 10 }, (_, i) => ({
            code: `QT${String(i + 1).padStart(2, "0")}`,
            p: atK(((i + 0.5) / 10) * total),
            kind: "Giếng thấm",
          }));
          const extra = [
            { code: "MN-M", p: atK(total * 0.28), kind: "Trạm mực nước + mưa" },
            { code: "TR-C", p: atK(total * 0.62), kind: "Trạm cống" },
            { code: "CAM-1", p: atK(total * 0.2), kind: "Camera" },
            { code: "CAM-2", p: atK(total * 0.5), kind: "Camera" },
            { code: "CAM-3", p: atK(total * 0.82), kind: "Camera" },
          ];
          for (const d of [...wells, ...extra]) {
            const ll = toLL(d.p);
            const isWell = d.kind === "Giếng thấm";
            const isCam = d.kind === "Camera";
            L.circleMarker(ll, {
              radius: isCam ? 5 : isWell ? 4.5 : 6,
              color: "#fff",
              weight: 2,
              fillColor: isWell ? VIOLET : isCam ? "#0e7490" : "#0f6e74",
              fillOpacity: 1,
            })
              .bindTooltip(`${d.code} · ${d.kind} · vị trí minh họa (thiết kế 2026)`)
              .addTo(deviceGroup);
          }
        }

        // Nhãn công trình — dùng divIcon với style nội tuyến (không phụ thuộc CSS toàn cục).
        ensureLabelStyle();
        const labelAt = (p: { east: number; north: number }, text: string) => {
          const ll = toLL(p);
          const icon = L.divIcon({
            className: "ht-map-label",
            html:
              `<span style="display:inline-block;transform:translate(-50%,-50%);white-space:nowrap;` +
              `font:600 10.5px var(--font-body,Inter),sans-serif;letter-spacing:.01em;color:#f0f9ff;` +
              `background:rgba(6,12,20,.72);border:1px solid rgba(56,189,248,.42);border-radius:6px;` +
              `padding:1px 6px;backdrop-filter:blur(6px);box-shadow:0 4px 14px -6px rgba(0,0,0,.7)">${text}</span>`,
            iconSize: undefined,
          });
          L.marker(ll, { icon, interactive: false, keyboard: false }).addTo(labelGroup);
        };
        const mid = (key: string) => {
          const pts = axesRef.current[key];
          if (!pts || pts.length < 2) return null;
          return pts[Math.floor(pts.length / 2)];
        };
        const dapMid = mid("dap");
        const tranMid = mid("tran");
        const congMid = mid("cong");
        const nqlMid = mid("nql");
        if (dapMid) labelAt(dapMid, "Đập đất");
        if (tranMid) labelAt(tranMid, "Tràn xả lũ");
        if (congMid) labelAt(congMid, "Cống lấy nước");
        if (nqlMid) labelAt(nqlMid, "Nhà quản lý");

        map.on("mousemove", (e: import("leaflet").LeafletMouseEvent) => {
          const p = wgsToVn(e.latlng.lat, e.latlng.lng);
          if (!p) return;
          setCursor({ east: p.east, north: p.north, z: zAtPoint(p.east, p.north) });
        });
        map.on("mouseout", () => setCursor(null));

        layersRef.current = {
          map,
          bounds,
          bounds23: bounds23Dem,
          boundsDap,
          ortho,
          terrain: terrainLayer,
          contour: contourLayer,
          terrain2023: terrain2023Layer,
          contour2023: contour2023Layer,
          delta: deltaLayer,
          lakeSat: lakeSatLayer,
          flood: floodLayer,
          damGroup,
          axesGroup,
          sectionGroup,
          deviceGroup,
          footprintGroup,
          labelGroup,
          rainGroup,
          coneGroup,
          measureGroup,
          base,
        };

        if (cancelled) {
          map.remove();
          return;
        }
        setStatus("ready");
        setRenderTick((t) => t + 1);
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message);
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      const map = mapRef.current;
      try {
        map?.remove();
      } catch {
        /* bỏ qua */
      }
      mapRef.current = null;
      layersRef.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* --------------------------- Đổi mốc địa hình ---------------------------- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = LRef.current;
      const cur = layersRef.current as { map?: import("leaflet").Map; ortho?: import("leaflet").ImageOverlay; bounds?: import("leaflet").LatLngBounds };
      if (!L || !cur.map || status !== "ready") return;
      try {
        const m = await terrainMeta(terrainYear);
        if (cancelled) return;
        const buf = await fetch(`${TWIN_BASE}/terrain/${m.id}.z.i16le.bin`, { cache: "force-cache" });
        if (!buf.ok) throw new Error("Không tải được DEM " + m.id);
        const arr = await buf.arrayBuffer();
        if (cancelled) return;
        const mask = await loadLakeMask(m.id, m.nx * m.ny);
        if (cancelled) return;
        demRef.current = { meta: m, z: decodeDem(arr, m.nx, m.ny), mask };
        metaRef.current = m;
        setMeta(m);
        cur.ortho?.setUrl(`/twin-data/terrain/${m.id}.rgb.jpg`);
        setRenderTick((t) => t + 1);
      } catch {
        /* giữ lưới cũ */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [terrainYear]);

  /* ------------- Dựng lại lớp địa hình + đồng mức (nặng, ít đổi) ----------- */
  useEffect(() => {
    if (status !== "ready") return;
    const dem = demRef.current;
    const cur = layersRef.current as {
      map?: import("leaflet").Map;
      terrain?: import("leaflet").ImageOverlay;
      contour?: import("leaflet").ImageOverlay;
      lakeSat?: import("leaflet").ImageOverlay;
    };
    if (!dem || !cur.terrain) return;
    setBusy(true);
    // Hoãn một nhịp để UI kịp vẽ trạng thái "đang dựng lớp".
    const id = window.setTimeout(() => {
      const shade = renderTerrainCanvas(dem.meta, dem.z, 0);
      if (shade) cur.terrain?.setUrl(shade.url);
      const cont = renderContourCanvas(dem.meta, dem.z, contourInterval);
      if (cont) cur.contour?.setUrl(cont.url);
      const lake = renderLakeOutline(dem.meta, dem.mask);
      if (lake) cur.lakeSat?.setUrl(lake);
      setBusy(false);
    }, 30);
    return () => {
      window.clearTimeout(id);
      setBusy(false);
    };
  }, [status, renderTick, contourInterval]);

  /* ------------- Lớp 2023: địa hình + đồng mức (tải lười theo nhu cầu) ------ */
  useEffect(() => {
    if (status !== "ready") return;
    if (!layers.terrain2023.on && !layers.contour2023.on) return;
    let cancelled = false;
    (async () => {
      try {
        if (!dem2023Ref.current) {
          const m = await terrainMeta("2023");
          const buf = await fetch(`${TWIN_BASE}/terrain/2023.z.i16le.bin`, { cache: "force-cache" });
          if (!buf.ok) throw new Error("Không tải được DEM 2023");
          const arr = await buf.arrayBuffer();
          const mask = await loadLakeMask("2023", m.nx * m.ny);
          if (cancelled) return;
          dem2023Ref.current = { meta: m, z: decodeDem(arr, m.nx, m.ny), mask };
        }
        if (cancelled) return;
        const dem23 = dem2023Ref.current;
        if (!dem23) return;
        const cur = layersRef.current as {
          terrain2023?: import("leaflet").ImageOverlay;
          contour2023?: import("leaflet").ImageOverlay;
        };
        if (layers.contour2023.on) {
          const cont = renderContourCanvas(dem23.meta, dem23.z, contourInterval || 5);
          if (cont) cur.contour2023?.setUrl(cont.url);
        }
      } catch {
        /* mất dữ liệu → giữ lớp trống */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, layers.terrain2023.on, layers.contour2023.on, contourInterval]);

  /* ------------- Chênh cao 2026 − 2023 trên thân đập (ΔZ layer) ------------- */
  useEffect(() => {
    if (status !== "ready" || !layers.delta.on) return;
    let cancelled = false;
    (async () => {
      try {
        const [dap, y23] = await Promise.all([terrainMeta("dap2026"), terrainMeta("2023")]);
        const [bufD, buf23] = await Promise.all([
          fetch(`${TWIN_BASE}/terrain/dap2026.z.i16le.bin`, { cache: "force-cache" }),
          fetch(`${TWIN_BASE}/terrain/2023.z.i16le.bin`, { cache: "force-cache" }),
        ]);
        if (!bufD.ok || !buf23.ok) throw new Error("Không tải được DEM chênh cao");
        const [arrD, arr23] = await Promise.all([bufD.arrayBuffer(), buf23.arrayBuffer()]);
        if (cancelled) return;
        const zd = decodeDem(arrD, dap.nx, dap.ny);
        const z23 = dem2023Ref.current?.z ?? decodeDem(arr23, y23.nx, y23.ny);
        deltaRef.current = { meta: dap, z: zd };
        const cv = renderDeltaCanvas(dap, zd, { meta: y23, z: z23 }, 2);
        const cur = layersRef.current as { delta?: import("leaflet").ImageOverlay };
        if (cv) cur.delta?.setUrl(cv.url);
      } catch {
        /* bỏ qua */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [status, layers.delta.on]);

  /* ----------------------- Đổi nền bản đồ (4 kiểu) ------------------------- */
  useEffect(() => {
    const L = LRef.current;
    const cur = layersRef.current as { map?: import("leaflet").Map; base?: import("leaflet").TileLayer };
    if (!L || !cur.map || status !== "ready") return;
    const cfg = BASEMAPS[basemap];
    cur.base?.remove();
    const base = L.tileLayer(cfg.url, {
      maxZoom: 19,
      opacity: cfg.opacity,
      attribution: cfg.attribution,
      subdomains: cfg.subdomains ?? "abc",
    });
    base.addTo(cur.map);
    cur.base = base;
  }, [basemap, status]);

  /* ---------------- Dựng lại vùng ngập khi kéo mực nước (nhẹ) --------------- */
  useEffect(() => {
    if (status !== "ready") return;
    const dem = demRef.current;
    const cur = layersRef.current as { flood?: import("leaflet").ImageOverlay };
    if (!dem || !cur.flood) return;
    const id = window.setTimeout(() => {
      const flood = renderFloodCanvas(dem.meta, dem.z, dem.mask, waterLevel);
      if (flood) cur.flood?.setUrl(flood.url);
    }, 60);
    return () => window.clearTimeout(id);
  }, [status, renderTick, waterLevel]);

  /* ------------------------------ Công cụ đo ------------------------------- */
  const onMapClick = useCallback(
    (e: { latlng: { lat: number; lng: number } }) => {
      if (tool === "none") return;
      const p = wgsToVn(e.latlng.lat, e.latlng.lng);
      if (!p) return;
      setPoints((prev) => [...prev, p]);
    },
    [tool, wgsToVn],
  );

  useEffect(() => {
    const map = layersRef.current.map as import("leaflet").Map | undefined;
    if (!map) return;
    map.on("click", onMapClick);
    return () => {
      map.off("click", onMapClick);
    };
  }, [onMapClick, status]);

  /* Vẽ lại lớp đo. */
  useEffect(() => {
    const L = LRef.current;
    const map = layersRef.current.map as import("leaflet").Map | undefined;
    if (!L || !map || status !== "ready") return;
    const g = L.layerGroup().addTo(map);
    if (points.length) {
      const latlngs = points.map((p) => {
        const gg = vn2000ToWgs84(p.north, p.east);
        return [gg.lat, gg.lon] as [number, number];
      });
      if (tool === "area" && points.length > 2) {
        L.polygon(latlngs, { color: "#22d3ee", weight: 2, fillOpacity: 0.13 }).addTo(g);
      } else {
        L.polyline(latlngs, { color: "#22d3ee", weight: 2.5 }).addTo(g);
      }
      points.forEach((p, i) => {
        const gg = vn2000ToWgs84(p.north, p.east);
        L.circleMarker([gg.lat, gg.lon], {
          radius: 3.6,
          color: "#22d3ee",
          fillColor: "#04121c",
          fillOpacity: 1,
          weight: 2,
        })
          .bindTooltip(`${i + 1}: ${fmt(p.east, 1)}, ${fmt(p.north, 1)}`)
          .addTo(g);
      });
    }
    return () => {
      g.remove();
    };
  }, [points, tool, status]);

  /* Trắc dọc khi đủ 2 điểm. */
  useEffect(() => {
    if (tool !== "profile" || points.length < 2) {
      setProfile([]);
      return;
    }
    const a = points[0];
    const b = points[points.length - 1];
    const len = Math.hypot(b.east - a.east, b.north - a.north);
    const out: Array<{ s: number; z: number }> = [];
    const n = 160;
    for (let i = 0; i <= n; i++) {
      const r = i / n;
      const east = a.east + (b.east - a.east) * r;
      const north = a.north + (b.north - a.north) * r;
      const z = zAtPoint(east, north);
      out.push({ s: r * len, z: z == null ? Number.NaN : z });
    }
    setProfile(out);
  }, [tool, points, zAtPoint]);

  /* Cập nhật độ mờ các lớp. */
  useEffect(() => {
    const cur = layersRef.current as {
      ortho?: import("leaflet").ImageOverlay;
      terrain?: import("leaflet").ImageOverlay;
      contour?: import("leaflet").ImageOverlay;
      terrain2023?: import("leaflet").ImageOverlay;
      contour2023?: import("leaflet").ImageOverlay;
      delta?: import("leaflet").ImageOverlay;
      flood?: import("leaflet").ImageOverlay;
      lakeSat?: import("leaflet").ImageOverlay;
      damGroup?: import("leaflet").LayerGroup;
      axesGroup?: import("leaflet").LayerGroup;
      sectionGroup?: import("leaflet").LayerGroup;
      footprintGroup?: import("leaflet").LayerGroup;
      deviceGroup?: import("leaflet").LayerGroup;
      labelGroup?: import("leaflet").LayerGroup;
      rainGroup?: import("leaflet").LayerGroup;
    };
    cur.ortho?.setOpacity(layers.ortho.on ? layers.ortho.opacity : 0);
    cur.terrain?.setOpacity(layers.terrain.on ? layers.terrain.opacity : 0);
    cur.contour?.setOpacity(layers.contour.on ? layers.contour.opacity : 0);
    cur.terrain2023?.setOpacity(layers.terrain2023.on ? layers.terrain2023.opacity : 0);
    cur.contour2023?.setOpacity(layers.contour2023.on ? layers.contour2023.opacity : 0);
    cur.delta?.setOpacity(layers.delta.on ? layers.delta.opacity : 0);
    cur.flood?.setOpacity(layers.flood.on ? layers.flood.opacity : 0);
    cur.lakeSat?.setOpacity(layers.lakeSat.on ? layers.lakeSat.opacity : 0);
    const fade = (g?: import("leaflet").LayerGroup, opacity = 1) => {
      g?.eachLayer((ly) => {
        const any = ly as { setStyle?: (s: object) => void; setOpacity?: (o: number) => void };
        any.setStyle?.({ opacity, fillOpacity: Math.min(0.75, opacity * 0.55) });
        any.setOpacity?.(opacity);
      });
    };
    fade(cur.damGroup, layers.dam.on ? layers.dam.opacity : 0);
    fade(cur.axesGroup, layers.axes.on ? layers.axes.opacity : 0);
    fade(cur.sectionGroup, layers.section.on ? layers.section.opacity : 0);
    fade(cur.footprintGroup, layers.footprint.on ? layers.footprint.opacity : 0);
    fade(cur.deviceGroup, layers.devices.on ? layers.devices.opacity : 0);
    fade(cur.labelGroup, layers.labels.on ? layers.labels.opacity : 0);
    fade(cur.rainGroup, layers.rain.on ? layers.rain.opacity : 0);
  }, [layers, status]);

  /* Bật/tắt lớp (thêm/bớt khỏi bản đồ). */
  useEffect(() => {
    const cur = layersRef.current as Record<string, import("leaflet").Layer | undefined>;
    const map = cur.map as import("leaflet").Map | undefined;
    if (!map) return;
    const sync = (layer: import("leaflet").Layer | undefined, on: boolean) => {
      if (!layer) return;
      if (on && !map.hasLayer(layer)) layer.addTo(map);
      if (!on && map.hasLayer(layer)) map.removeLayer(layer);
    };
    sync(cur.ortho, layers.ortho.on);
    sync(cur.terrain, layers.terrain.on);
    sync(cur.contour, layers.contour.on);
    sync(cur.terrain2023, layers.terrain2023.on);
    sync(cur.contour2023, layers.contour2023.on);
    sync(cur.delta, layers.delta.on);
    sync(cur.flood, layers.flood.on);
    sync(cur.lakeSat, layers.lakeSat.on);
    sync(cur.damGroup, layers.dam.on);
    sync(cur.axesGroup, layers.axes.on);
    sync(cur.sectionGroup, layers.section.on);
    sync(cur.deviceGroup, layers.devices.on);
    sync(cur.footprintGroup, layers.footprint.on);
    sync(cur.labelGroup, layers.labels.on);
    sync(cur.rainGroup, layers.rain.on);
  }, [layers, status]);

  /* ------------- Đánh dấu mặt cắt 3D đang chọn khi đến từ /twin-3d ----------- */
  useEffect(() => {
    const L = LRef.current;
    const map = layersRef.current.map as import("leaflet").Map | undefined;
    if (!L || !map || status !== "ready" || !kParam) return;
    const k = Number(kParam);
    if (!Number.isFinite(k)) return;
    const pts = axesRef.current.dap;
    if (!pts || pts.length < 2) return;
    let i = 1;
    while (i < pts.length - 1 && pts[i].k < k) i++;
    const a = pts[i - 1];
    const b = pts[i];
    const r = Math.max(0, Math.min(1, (k - a.k) / (b.k - a.k || 1)));
    const east = a.east + (b.east - a.east) * r;
    const north = a.north + (b.north - a.north) * r;
    const dx = b.east - a.east;
    const dy = b.north - a.north;
    const Ln = Math.hypot(dx, dy) || 1;
    const nx = -dy / Ln;
    const ny = dx / Ln;
    const half = 165;
    const gA = vn2000ToWgs84(north + ny * half, east + nx * half);
    const gB = vn2000ToWgs84(north - ny * half, east - nx * half);
    const gC = vn2000ToWgs84(north, east);
    const grp = (layersRef.current as { sectionGroup?: import("leaflet").LayerGroup }).sectionGroup;
    if (!grp) return;
    grp.clearLayers();
    L.polyline(
      [
        [gA.lat, gA.lon],
        [gB.lat, gB.lon],
      ],
      { color: "#ff3b52", weight: 3, dashArray: "7 4", opacity: 0.95 },
    )
      .bindTooltip(`Mặt cắt ngang 3D · K0+${Math.round(k)}`, { sticky: true })
      .addTo(grp);
    L.circleMarker([gC.lat, gC.lon], {
      radius: 5,
      color: "#fff",
      weight: 2,
      fillColor: "#ff3b52",
      fillOpacity: 1,
    })
      .bindTooltip(`Đang mở mặt cắt K0+${Math.round(k)} trong 3D`)
      .addTo(grp);
    map.setView([gC.lat, gC.lon], Math.max(map.getZoom(), 16));
    return () => {
      grp.clearLayers();
    };
  }, [status, kParam]);

  /* ------------------------- Nón quét camera (split) ----------------------- */
  useEffect(() => {
    const L = LRef.current;
    const cur = layersRef.current as {
      map?: import("leaflet").Map;
      coneGroup?: import("leaflet").LayerGroup;
    };
    if (!L || !cur.map || !cur.coneGroup) return;
    cur.coneGroup.clearLayers();
    const axis = axesRef.current.dap;
    const fallback = axis && axis.length >= 2 ? axis[Math.floor(axis.length / 2)] : null;
    const coneCenter = cam3d ? { east: cam3d.east, north: cam3d.north } : fallback;
    if (!split || !coneCenter) return;
    const coneBearing = cam3d ? cam3d.bearing : bearing;

    const radius = 620;
    const half = 22; // nửa góc mở FOV (độ)
    const ring: Array<[number, number]> = [];
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const ang = ((coneBearing - half + (2 * half * i) / steps) * Math.PI) / 180;
      // Phương vị cảnh: 0° = Bắc, tăng theo chiều kim đồng hồ.
      const east = coneCenter.east + Math.sin(ang) * radius;
      const north = coneCenter.north + Math.cos(ang) * radius;
      ring.push([north, east]);
    }
    const centerLL = (() => {
      const g = vn2000ToWgs84(coneCenter.north, coneCenter.east);
      return [g.lat, g.lon] as [number, number];
    })();
    const poly = ring.map(([n, e]) => {
      const g = vn2000ToWgs84(n, e);
      return [g.lat, g.lon] as [number, number];
    });
    L.polygon([centerLL, ...poly], {
      color: "#38bdf8",
      weight: 1.6,
      fillColor: "#38bdf8",
      fillOpacity: 0.16,
      dashArray: "5 4",
    })
      .bindTooltip(
        `Nón quét camera 3D · phương vị ${Math.round(coneBearing)}° · bán kính ${radius} m${cam3d ? " (theo camera thật)" : " (mô phỏng)"}`,
      )
      .addTo(cur.coneGroup);
    L.polyline([centerLL, poly[Math.floor(poly.length / 2)]], { color: "#38bdf8", weight: 1.2, opacity: 0.8 }).addTo(
      cur.coneGroup,
    );
    cur.coneGroup.addTo(cur.map);
    // status/meta/renderTick: dựng lại nón sau khi bản đồ nạp xong hoặc đổi mốc địa hình.
  }, [split, bearing, cam3d, status, meta, renderTick]);

  /* Resize bản đồ khi đổi bố cục. */
  useEffect(() => {
    const map = layersRef.current.map as import("leaflet").Map | undefined;
    if (!map) return;
    const id = window.setTimeout(() => map.invalidateSize(), 120);
    return () => window.clearTimeout(id);
  }, [split, status]);

  /* ------------------------------ Xuất GeoJSON ----------------------------- */
  const exportGeoJSON = () => {
    const features: unknown[] = [];
    for (const [key, pts] of Object.entries(axesRef.current)) {
      if (pts.length < 2) continue;
      features.push({
        type: "Feature",
        properties: { lop: "tim-cong-trinh", nhom: key, nguon: "suy từ hình học BIM (PCA)" },
        geometry: { type: "LineString", coordinates: pts.map((p) => [p.east, p.north]) },
      });
    }
    if (points.length > 1) {
      features.push({
        type: "Feature",
        properties: { lop: tool === "area" ? "da-giac-do" : "duong-do", soDiem: points.length },
        geometry:
          tool === "area" && points.length > 2
            ? {
                type: "Polygon",
                coordinates: [[...points.map((p) => [p.east, p.north]), [points[0].east, points[0].north]]],
              }
            : { type: "LineString", coordinates: points.map((p) => [p.east, p.north]) },
      });
    }
    const fc = {
      type: "FeatureCollection",
      name: "HoaTrung_WebGIS",
      crs: { type: "name", properties: { name: "urn:ogc:def:crs:EPSG::5899" } },
      features,
    };
    const blob = new Blob([JSON.stringify(fc, null, 2)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hoa-trung-webgis-${terrainYear}.geojson`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeCount = (Object.keys(layers) as LayerKey[]).filter(
    (k) => layers[k].on && !LAYER_META.find((m) => m.key === k)?.disabled,
  ).length;
  const allLayerKeys = Object.keys(layers) as LayerKey[];

  // Bản đồ
  const mapBlock = (
      <div
        style={{
          position: "relative",
          height: "100%",
          width: "100%",
          flex: "1 1 auto",
          minHeight: 420,
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid var(--line-strong)",
          background: "var(--canvas-deep)",
          boxShadow: "var(--shadow-lift)",
        }}
      >
        <div ref={mapEl} style={{ position: "absolute", inset: 0 }} aria-label="Bản đồ WebGIS hồ Hòa Trung" />

        {status === "loading" && (
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "grid",
              placeItems: "center",
              background: "color-mix(in srgb, var(--canvas-deep) 86%, transparent)",
            }}
          >
            <div style={{ textAlign: "center" }}>
              <div className="mono-label" style={{ color: "var(--accent-2)" }}>
                Đang nạp bản đồ…
              </div>
              <p className="tiny muted" style={{ marginTop: 5 }}>
                Ảnh trực giao UAV {terrainYear} · DEM · trục tim BIM
              </p>
            </div>
          </div>
        )}

        {status === "error" && (
          <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", padding: 20 }}>
            <Note tone="bad" label="Không mở được bản đồ">
              {error}. Kiểm tra tài nguyên trong <code>public/twin-data/</code> (chạy{" "}
              <code>npm run extract</code>).
            </Note>
          </div>
        )}

        {/* Thanh công cụ đo */}
        {status === "ready" && (
          <div
            className="hud no-print"
            style={{
              position: "absolute",
              top: 10,
              left: 10,
              zIndex: 500,
              display: "flex",
              gap: 3,
              padding: 4,
              flexWrap: "wrap",
              maxWidth: "calc(100% - 20px)",
            }}
          >
            {(
              [
                { t: "none" as Tool, label: "Xem", icon: <X size={11} /> },
                { t: "length" as Tool, label: "Dài", icon: <Ruler size={11} /> },
                { t: "area" as Tool, label: "Diện tích", icon: <Square size={11} /> },
                { t: "profile" as Tool, label: "Trắc dọc", icon: <LayersIcon size={11} /> },
              ] as const
            ).map((b) => (
              <button
                key={b.t}
                type="button"
                className={`btn btn-sm ${tool === b.t ? "btn-primary" : ""}`}
                onClick={() => {
                  setTool(b.t);
                  setPoints([]);
                  setProfile([]);
                }}
                style={{ fontSize: 10.5 }}
              >
                {b.icon}
                {b.label}
              </button>
            ))}
            <span style={{ width: 1, background: "var(--line)", margin: "3px 2px" }} />
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPoints([]);
                setProfile([]);
              }}
              title="Xoá điểm đo"
              aria-label="Xoá điểm đo"
              style={{ padding: "3px 6px" }}
            >
              <Trash2 size={11} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={exportGeoJSON}
              title="Xuất GeoJSON (EPSG:5899)"
              aria-label="Xuất GeoJSON"
              style={{ padding: "3px 6px" }}
            >
              <Download size={11} />
            </button>
            <Link
              href={split ? "/webgis" : "/webgis?split=1"}
              className="btn btn-sm"
              title={split ? "Thoát chế độ ghép" : "Chế độ ghép bản đồ (3D ↔ bản đồ)"}
              style={{ padding: "3px 7px", fontSize: 10.5 }}
            >
              <ArrowLeftRight size={11} />
              {split ? "Tách" : "Ghép"}
            </Link>
          </div>
        )}

        {/* Kết quả đo */}
        {tool !== "none" && points.length > 0 && status === "ready" && (
          <div
            className="hud no-print"
            style={{
              position: "absolute",
              right: 10,
              top: 10,
              zIndex: 500,
              padding: "7px 9px",
              fontSize: 11,
              minWidth: 158,
            }}
          >
            <div className="mono-label" style={{ marginBottom: 3 }}>
              {tool === "area" ? "Diện tích đo" : tool === "profile" ? "Trắc dọc" : "Chiều dài đo"}
            </div>
            <div className="num">
              {tool === "area" ? (
                <>
                  <b>{fmt(measure.area, 0)}</b> m²
                  <div className="tiny muted">= {fmt(measure.area / 10000, 2)} ha</div>
                </>
              ) : (
                <>
                  <b>{fmt(measure.length, 1)}</b> m
                  <div className="tiny muted">{points.length} điểm</div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Đọc toạ độ trực tiếp */}
        {status === "ready" && (
          <div
            className="hud no-print"
            style={{
              position: "absolute",
              left: 10,
              bottom: 10,
              zIndex: 500,
              padding: "6px 9px",
              fontSize: 10.5,
            }}
          >
            {cursor ? (
              <div className="num" style={{ display: "grid", gap: 1 }}>
                <span>
                  VN-2000 X <b>{fmt(cursor.north, 2)}</b> · Y <b>{fmt(cursor.east, 2)}</b>
                </span>
                <span className="muted">
                  WGS84 {fmt(vn2000ToWgs84(cursor.north, cursor.east).lat, 6)}°,{" "}
                  {fmt(vn2000ToWgs84(cursor.north, cursor.east).lon, 6)}°
                </span>
                <span>
                  Z <b>{cursor.z == null ? "—" : fmt(cursor.z, 2)} m</b>
                </span>
              </div>
            ) : (
              <span className="faint">Di chuyển chuột để đọc toạ độ · VN-2000 / WGS84</span>
            )}
          </div>
        )}

        {/* Nhắc bấm đập */}
        {status === "ready" && (
          <div
            className="no-print"
            style={{
              position: "absolute",
              left: "50%",
              bottom: 10,
              transform: "translateX(-50%)",
              fontSize: 10,
              color: "var(--muted)",
              background: "color-mix(in srgb, var(--canvas-deep) 70%, transparent)",
              border: "1px solid var(--line-soft)",
              borderRadius: 999,
              padding: "3px 10px",
              pointerEvents: "none",
              whiteSpace: "nowrap",
              maxWidth: "calc(100% - 200px)",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            Bấm lên thân đập hoặc mặt bằng công trình để mở mặt cắt 3D
          </div>
        )}

        {busy && (
          <div
            className="chip chip-info no-print"
            style={{ position: "absolute", right: 10, bottom: 10, zIndex: 500 }}
          >
            Đang dựng lớp đồng mức…
          </div>
        )}
      </div>
  );

  const controlsBlock = (
    <>
      <HudDock title="Lớp dữ liệu" icon={<LayersIcon size={13} strokeWidth={1.9} />} defaultOpen width={306}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span className="mono-label">{activeCount}/16 lớp đang bật</span>
            <div style={{ display: "flex", gap: 4 }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  setLayers((s) => {
                    const next = { ...s };
                    for (const k of allLayerKeys) {
                      if (LAYER_META.find((m) => m.key === k)?.disabled) continue;
                      next[k] = { ...next[k], on: true };
                    }
                    return next;
                  })
                }
                style={{ padding: "1px 6px", fontSize: 10 }}
              >
                Bật hết
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setLayers(DEFAULT_LAYERS)}
                style={{ padding: "1px 6px", fontSize: 10 }}
              >
                Mặc định
              </button>
            </div>
          </div>

          {LAYER_GROUPS.map((g) => (
            <div key={g.title} style={{ marginBottom: 9 }}>
              <div className="mono-label" style={{ fontSize: 9, marginBottom: 4, color: "var(--accent-2)" }}>
                {g.title}
              </div>
              {g.layers.map((l) => (
                <div key={l.key} style={{ marginBottom: 6, opacity: l.disabled ? 0.5 : 1 }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 11.5,
                      cursor: l.disabled ? "not-allowed" : "pointer",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={layers[l.key].on}
                      disabled={l.disabled}
                      onChange={(e) => setLayers((s) => ({ ...s, [l.key]: { ...s[l.key], on: e.target.checked } }))}
                      style={{ width: 13, height: 13, accentColor: "var(--accent)" }}
                    />
                    <span style={{ flex: 1 }}>
                      {l.label}
                      {l.truth === "Mô phỏng" ? " · mô phỏng" : ""}
                      {l.disabled ? " · chưa có dữ liệu" : ""}
                    </span>
                    <span className="num tiny faint">{Math.round(layers[l.key].opacity * 100)}%</span>
                  </label>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={layers[l.key].opacity}
                    onChange={(e) =>
                      setLayers((s) => ({ ...s, [l.key]: { ...s[l.key], opacity: Number(e.target.value) } }))
                    }
                    aria-label={`Độ mờ ${l.label}`}
                    disabled={!layers[l.key].on || l.disabled}
                  />
                  <div className="tiny faint" style={{ fontSize: 9.5, marginTop: -2 }}>
                    {l.hint}
                  </div>
                </div>
              ))}
            </div>
          ))}

          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
            <span className="mono-label" style={{ fontSize: 9 }}>
              Đồng mức
            </span>
            <div style={{ display: "flex", gap: 3 }}>
              {([0, 1, 5] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`btn btn-sm ${contourInterval === v ? "btn-primary" : ""}`}
                  onClick={() => {
                    setContourInterval(v);
                    setLayers((s) => ({
                      ...s,
                      contour: { ...s.contour, on: v > 0 },
                      contour2023: { ...s.contour2023, on: v > 0 && s.contour2023.on },
                    }));
                  }}
                  style={{ padding: "1px 7px", fontSize: 10 }}
                >
                  {v === 0 ? "Tắt" : `${v} m`}
                </button>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: 4, marginTop: 7, flexWrap: "wrap" }}>
            <Chip tone="neutral">Nền: {BASEMAPS[basemap].label}</Chip>
            <Chip tone="info">UAV {terrainYear}</Chip>
            <Chip tone="neutral">16 lớp · 6 nhóm</Chip>
          </div>
        </HudDock>

        <HudDock title="Nền bản đồ" icon={<LayersIcon size={13} strokeWidth={1.9} />} defaultOpen={false} width={306}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3 }}>
            {(Object.keys(BASEMAPS) as Array<keyof typeof BASEMAPS>).map((k) => (
              <button
                key={k}
                type="button"
                className={`btn btn-sm ${basemap === k ? "btn-primary" : ""}`}
                onClick={() => setBasemap(k)}
                style={{ fontSize: 10.5, padding: "3px 5px" }}
              >
                {BASEMAPS[k].label}
              </button>
            ))}
          </div>
          <p className="tiny faint" style={{ margin: "6px 0 0", lineHeight: 1.45 }}>
            Nền ngoài chỉ là ảnh tham chiếu trực tuyến; mọi lớp dữ liệu UAV/BIM vẫn hiển thị đầy đủ
            khi mất mạng.
          </p>
        </HudDock>

        <HudDock title="Mực nước hồ" icon={<Mountain size={13} strokeWidth={1.9} />} defaultOpen width={306}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <b className="num" style={{ fontSize: 20, color: "var(--hydro)" }}>
              {fmtSigned(waterLevel)}
            </b>
            <span className="tiny faint">m</span>
            <span style={{ flex: 1 }} />
            <Chip tone={waterLevel >= levels.MNDBT ? "warn" : "ok"}>
              {waterLevel >= levels.MNDBT ? "Tràn xả" : "Bình thường"}
            </Chip>
          </div>
          <input
            type="range"
            min={levels.MNC - 2}
            max={levels.tcs}
            step={0.05}
            value={waterLevel}
            onChange={(e) => setWaterLevel(Number(e.target.value))}
            aria-label="Mực nước hồ trên bản đồ"
            style={{ marginTop: 4 }}
          />
          <div className="tiny muted" style={{ marginTop: 3, lineHeight: 1.5 }}>
            MNDBT +{fmt(levels.MNDBT, 2)} m · MNC +{fmt(levels.MNC, 2)} m · Đỉnh đập +{fmt(levels.dinh, 2)} m
          </div>
          <div style={{ display: "flex", gap: 3, marginTop: 6, flexWrap: "wrap" }}>
            {[
              { l: "MNC", v: levels.MNC },
              { l: "MNDBT", v: levels.MNDBT },
              { l: "MNLTK", v: levels.MNLTK },
              { l: "PMF", v: levels.MNPMF },
            ].map((b) => (
              <button
                key={b.l}
                type="button"
                className="btn btn-sm"
                style={{ padding: "1px 6px", fontSize: 10 }}
                onClick={() => setWaterLevel(b.v)}
              >
                {b.l}
              </button>
            ))}
          </div>
        </HudDock>

        {profile.length > 3 && (
          <HudDock title="Trắc dọc địa hình" icon={<Mountain size={13} strokeWidth={1.9} />} defaultOpen width={306}>
            <LineChart
              x={profile.map((p) => p.s)}
              series={[
                {
                  key: "prof",
                  label: "Cao độ",
                  color: "var(--accent)",
                  axis: "left",
                  points: profile.map((p) => (Number.isNaN(p.z) ? null : p.z)),
                  width: 1.5,
                  area: true,
                },
              ]}
              thresholds={[
                { value: levels.MNDBT, label: "MNDBT", tone: "ok" },
                { value: levels.dinh, label: "Đỉnh", tone: "bad" },
              ]}
              height={150}
              leftUnit="m"
              xTickFormat={(v) => `${Math.round(v)}`}
              padding={{ top: 8, bottom: 20, left: 40, right: 8 }}
            />
            <p className="tiny faint" style={{ margin: "4px 0 0" }}>
              Trục ngang: mét dọc tuyến. Khoảng trống = ngoài vùng DEM.
            </p>
          </HudDock>
        )}

        {split && (
          <HudDock title="Nón quét camera 3D" icon={<Compass size={13} strokeWidth={1.9} />} defaultOpen width={306}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
              <span className="muted">Phương vị camera</span>
              <span className="num">{Math.round(bearing)}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              step={1}
              value={bearing}
              onChange={(e) => setBearing(Number(e.target.value))}
              aria-label="Phương vị camera 3D"
            />
            <div style={{ display: "flex", gap: 4, marginTop: 4, flexWrap: "wrap" }}>
              {[
                { l: "Bắc", v: 0 },
                { l: "Đông", v: 90 },
                { l: "Nam", v: 180 },
                { l: "Tây", v: 270 },
              ].map((d) => (
                <button
                  key={d.l}
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setBearing(d.v)}
                  style={{ flex: 1, padding: "1px 4px", fontSize: 10 }}
                >
                  {d.l}
                </button>
              ))}
            </div>
            <p className="tiny faint" style={{ margin: "6px 0 0", lineHeight: 1.45 }}>
              Nón xanh trên bản đồ phản chiếu hướng nhìn camera ở khung 3D bên trái (FOV 44°, bán kính
              620 m — mô phỏng trực quan, không phải trường nhìn quang học).
            </p>
            <Link href="/twin-3d" className="btn btn-sm" style={{ width: "100%", marginTop: 6, justifyContent: "center" }}>
              <ExternalLink size={11} /> Mở không gian 3D đầy đủ
            </Link>
          </HudDock>
        )}

        <div className="card" style={{ padding: "10px 12px" }}>
          <div className="mono-label" style={{ marginBottom: 4, fontSize: 9.5 }}>
            Về tuyến tim &amp; dữ liệu
          </div>
          <p className="tiny" style={{ margin: 0, lineHeight: 1.55, color: "var(--muted)" }}>
            Tim đập/tràn/cống suy từ hình học mô hình BIM bằng phân tích trục chính, không phải toạ độ
            khảo sát tim tuyến. Chiều dài tim đập suy ra 916 m, xấp xỉ 870 m (BCATD) và 896,64 m (BCCT).
            Thiết bị quan trắc hiển thị theo bản vẽ 2.1 (2026) ở mức minh họa vị trí.
          </p>
        </div>
    </>
  );

  return (
    <div
      className="webgis-root"
      style={{
        display: "grid",
        gridTemplateColumns: split ? "minmax(0, 1fr) minmax(0, 1fr)" : "minmax(0, 1fr) 312px",
        gridTemplateRows: split ? "minmax(0, 1.15fr) minmax(0, .85fr)" : "minmax(0, 1fr)",
        gridTemplateAreas: split ? '"prev map" "ctl map"' : '"map ctl"',
        gap: 10,
        padding: 10,
        height: "100%",
        alignItems: "stretch",
        minHeight: 0,
      }}
    >
      <style>{`
        @media (max-width: 980px) {
          .webgis-root {
            grid-template-columns: minmax(0, 1fr) !important;
            grid-template-rows: auto minmax(420px, 62vh) auto !important;
            grid-template-areas: "prev" "map" "ctl" !important;
            height: auto !important;
          }
          .webgis-root [data-gis="ctl"] { max-height: 60vh; }
        }
      `}</style>
      <div
        data-gis="prev"
        style={{
          gridArea: "prev",
          display: split ? "flex" : "none",
          flexDirection: "column",
          minHeight: 0,
          minWidth: 0,
        }}
      >
        <SplitTwin3D
          year={terrainYear}
          waterLevel={waterLevel}
          bearing={bearing}
          sectionK={kParam != null && Number.isFinite(Number(kParam)) ? Number(kParam) : null}
          onCamera={(c) => {
            setCam3d(c);
            setBearing(Math.round(c.bearing) % 360);
          }}
        />
        <div className="hud no-print" style={{ padding: "7px 9px", marginTop: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10.5 }}>
            <span className="muted">Phương vị camera 3D</span>
            <span className="num" style={{ marginLeft: "auto" }}>{Math.round(bearing)}°</span>
            <Link href="/twin-3d" className="btn btn-sm" style={{ padding: "1px 6px", fontSize: 9.5 }}>
              <ExternalLink size={10} /> Mở 3D
            </Link>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            step={1}
            value={bearing}
            onChange={(e) => setBearing(Number(e.target.value))}
            aria-label="Phương vị camera 3D trong chế độ ghép"
          />
          <div style={{ display: "flex", gap: 3, marginTop: 5, flexWrap: "wrap" }}>
            <span className="mono-label" style={{ fontSize: 9, alignSelf: "center" }}>
              Lũ 36 h
            </span>
            {(
              [
                { k: "P1" as const, l: "P=1%" },
                { k: "P02" as const, l: "P=0,2%" },
                { k: "PMF" as const, l: "PMF" },
              ] as const
            ).map((b) => (
              <button
                key={b.k}
                type="button"
                className="btn btn-sm"
                onClick={() => playFlood(b.k)}
                disabled={playing}
                style={{ padding: "1px 6px", fontSize: 9.5 }}
              >
                {b.l}
              </button>
            ))}
            {playing && (
              <button type="button" className="btn btn-sm" onClick={stopFlood} style={{ padding: "1px 6px", fontSize: 9.5 }}>
                Dừng
              </button>
            )}
            <span className="tiny faint" style={{ alignSelf: "center" }}>
              đồng bộ nước dâng 3D ↔ vùng ngập bản đồ
            </span>
          </div>
          <p className="tiny faint" style={{ margin: 0, lineHeight: 1.45 }}>
            Khung 3D trực tiếp (DEM + BIM + mặt nước). Nón xanh trên bản đồ bám theo camera thật
            (FOV 44°, bán kính 620 m). Mực nước, diễn biến lũ và mặt cắt đồng bộ hai bên.
          </p>
        </div>
      </div>
      <div data-gis="map" style={{ gridArea: "map", minWidth: 0, minHeight: 0, display: "flex" }}>
        {mapBlock}
      </div>
      <div
        data-gis="ctl"
        className="scroll no-print"
        style={{
          gridArea: "ctl",
          display: "flex",
          flexDirection: "column",
          gap: 8,
          overflowY: "auto",
          maxHeight: "100%",
          minHeight: 0,
          paddingRight: 2,
        }}
      >
        {controlsBlock}
      </div>
    </div>
  );
}

/* ------------------------------- Tiện ích ------------------------------- */

/** Nhãn bản đồ: định vị theo tâm điểm, không chiếm khung layout của Leaflet. */
const labelStyleId = "ht-webgis-label-style";
function ensureLabelStyle() {
  if (typeof document === "undefined") return;
  if (document.getElementById(labelStyleId)) return;
  const el = document.createElement("style");
  el.id = labelStyleId;
  el.textContent =
    ".ht-map-label{background:transparent!important;border:0!important;pointer-events:none}" +
    ".ht-map-label span{white-space:nowrap}";
  document.head.appendChild(el);
}

const _maskCache = new Map<string, Uint8Array | null>();

/** Tải mặt nạ lòng hồ (1 bit/ô). Lỗi → null (vùng ngập dùng toàn lưới). */
async function loadLakeMask(id: string, N: number): Promise<Uint8Array | null> {
  const hit = _maskCache.get(id);
  if (hit !== undefined) return hit;
  try {
    const res = await fetch(`${TWIN_BASE}/terrain/${id}.ho.bin`, { cache: "force-cache" });
    if (!res.ok) {
      _maskCache.set(id, null);
      return null;
    }
    const m = decodeMask(await res.arrayBuffer(), N);
    _maskCache.set(id, m);
    return m;
  } catch {
    _maskCache.set(id, null);
    return null;
  }
}

/** Ảnh 1×1 trong suốt — chỗ giữ chỗ cho ImageOverlay trước khi dựng canvas. */
function canvasUrl(_kind: "empty"): string {
  return "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
}
