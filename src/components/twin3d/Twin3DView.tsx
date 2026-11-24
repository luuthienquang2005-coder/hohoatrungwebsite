"use client";

/**
 * Phân hệ Địa hình 3D & BIM — "Spatial Hydro-Command Twin".
 *
 * Bố cục full-bleed: canvas Three.js phủ toàn bộ không gian làm việc; điều khiển
 * là các Floating Glass HUD Dock thu/mở độc lập (Tầng dữ liệu · Mực nước & Lũ ·
 * Camera & Ánh sáng · Mặt cắt) thay vì một cột thẻ dài.
 *
 * Mọi thay đổi mực nước đồng bộ với thanh telemetry và các phân hệ khác qua
 * `useApp()`. Mốc địa hình (2023/2025/2026) lấy từ context để giữ trạng thái
 * khi chuyển trang.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Boxes,
  Camera,
  Crosshair,
  Eye,
  EyeOff,
  GitCompare,
  Grid3X3,
  Layers,
  Map as MapIcon,
  Maximize2,
  Palette,
  Pause,
  Play,
  RotateCw,
  Scissors,
  Sun,
  Waves,
  X,
} from "lucide-react";
import { useApp, type TerrainYear } from "@/components/layout/AppProviders";
import { Chip, HudDock, Note } from "@/components/ui/primitives";
import { LineChart } from "@/components/charts/LineChart";
import { fmt, fmtSigned } from "@/lib/format";
import { simulate } from "@/lib/simulation";
import type { BimData } from "./binary";
import type { FlyTarget, LightingPreset, PickInfo, SectionMode, SurfaceMode } from "./Twin3DEngine";
import { loadTerrainById, loadTerrainIndex, type TerrainIndexEntry } from "./binary";

const SECTION_TABS: Array<{ key: SectionMode; label: string; short: string }> = [
  { key: "tong", label: "Tổng thể", short: "Tổng" },
  { key: "ngang", label: "Ngang đập", short: "Ngang" },
  { key: "doc", label: "Dọc tim đập", short: "Dọc" },
  { key: "tran", label: "Dọc tràn", short: "Tràn" },
  { key: "cong", label: "Dọc cống", short: "Cống" },
];

const CAMERA_PRESETS: Array<{ t: FlyTarget; label: string }> = [
  { t: "overview", label: "Toàn hồ" },
  { t: "dam", label: "Đập đất" },
  { t: "spillway", label: "Tràn xả lũ" },
  { t: "culvert", label: "Cống + tháp" },
  { t: "channel", label: "Kênh hạ lưu" },
  { t: "admin", label: "Nhà QL" },
];

const LIGHTINGS: Array<{ k: LightingPreset["key"]; label: string }> = [
  { k: "dawn", label: "Sáng sớm" },
  { k: "day", label: "Ban ngày" },
  { k: "sunset", label: "Hoàng hôn" },
  { k: "night", label: "Ban đêm" },
];

const SOLO_GROUPS = [
  { g: "dap", label: "Đập đất", color: "#c48a5f" },
  { g: "tran", label: "Tràn xả lũ", color: "#8b5cf6" },
  { g: "cong", label: "Cống + tháp", color: "#64748b" },
  { g: "nql", label: "Nhà quản lý", color: "#3b82f6" },
];

const YEAR_OPTIONS: TerrainYear[] = ["2023", "2025", "2026"];

/** 4 lưới DEM có thể tua bằng Time-Slider (3 mốc UAV + thân đập 0,5 m). */
type GridId = TerrainYear | "dap2026";
const GRID_STOPS: Array<{ id: GridId; label: string; hint: string }> = [
  { id: "2023", label: "2023", hint: "UAV 2023" },
  { id: "2025", label: "2025", hint: "UAV 2025" },
  { id: "2026", label: "2026", hint: "UAV 31/10/2026" },
  { id: "dap2026", label: "Đập 2026", hint: "Thân đập 0,5 m/ô" },
];

const DELTA_RANGE = 2; // ±2 m theo yêu cầu biểu diễn chênh cao

export function Twin3DView() {
  const { waterLevel, setWaterLevel, levels, terrainYear, setTerrainYear, showToast } = useApp();
  const router = useRouter();
  const searchParams = useSearchParams();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<import("./Twin3DEngine").Twin3DEngine | null>(null);
  const loadedYearRef = useRef<string | null>(null);

  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [switching, setSwitching] = useState(false);
  const [index, setIndex] = useState<TerrainIndexEntry[]>([]);
  const [stats, setStats] = useState({ fps: 0, triangles: 0 });
  const [pick, setPick] = useState<PickInfo | null>(null);
  const [hover, setHover] = useState<PickInfo | null>(null);
  const [hoverPos, setHoverPos] = useState({ x: 24, y: 64 });
  const [bim, setBim] = useState<BimData | null>(null);
  const [loadedId, setLoadedId] = useState<GridId>("2026");

  const [lighting, setLighting] = useState<LightingPreset["key"]>("day");
  const [surface, setSurface] = useState<SurfaceMode>("ortho");
  const [surfaceFallback, setSurfaceFallback] = useState(false);
  const [ex, setEx] = useState(1);
  const [transparency, setTransparency] = useState(0); // % trong suốt 0–85
  const [contour, setContour] = useState(0);
  const [grid, setGrid] = useState<1 | 4 | 9>(1);
  const [solo, setSolo] = useState<string | null>(null);
  const [spin, setSpin] = useState(false);
  const [xray, setXray] = useState(false);
  const [overlayOn, setOverlayOn] = useState(false);
  const [compareOn, setCompareOn] = useState(false);
  const [compareYear, setCompareYear] = useState<TerrainYear>("2023");
  const [section, setSection] = useState<SectionMode>("tong");
  const [station, setStation] = useState(0.5);
  const [sectionProfile, setSectionProfile] = useState<Array<{ s: number; z: number }>>([]);
  const [axisLen, setAxisLen] = useState(0);
  const [sectionK, setSectionK] = useState<number | null>(null);
  const [studio, setStudio] = useState(false);
  const [backdropOn, setBackdropOn] = useState(true);
  const [clip, setClip] = useState(true);
  const [hiddenMats, setHiddenMats] = useState<string[]>([]);
  const [groupOff, setGroupOff] = useState<string[]>([]);
  const [matQuery, setMatQuery] = useState("");
  const [playing, setPlaying] = useState(false);
  const [flood, setFlood] = useState<{ t: number[]; Z: number[]; now: number; label: string } | null>(null);
  const floodRef = useRef<number | null>(null);

  /** Mốc dữ liệu của lưới đang hiển thị (dùng cho chú giải cao độ). */
  const activeMeta = useMemo(() => index.find((t) => t.id === loadedId) ?? null, [index, loadedId]);

  /** Danh sách nhóm hạng mục BIM (kèm số vật liệu) cho cây Studio. */
  const bimGroups = useMemo(() => {
    if (!bim) return [] as Array<{ g: string; nhan: string; mats: Array<{ m: string; c: number[]; n: number }> }>;
    const map = new Map<string, Array<{ m: string; c: number[]; n: number }>>();
    for (const mesh of bim.meshes) {
      if (!mesh.n) continue;
      const arr = map.get(mesh.g) ?? [];
      if (!arr.some((x) => x.m === mesh.m)) arr.push({ m: mesh.m, c: mesh.c, n: mesh.n });
      map.set(mesh.g, arr);
    }
    return [...map.entries()].map(([g, mats]) => ({
      g,
      nhan: bim.nhom?.[g] ?? (SOLO_GROUPS.find((b) => b.g === g)?.label ?? g),
      mats,
    }));
  }, [bim]);

  /* --------------------- Giữ tham số điều khiển mới nhất ------------------- */
  const ctlRef = useRef({
    surface,
    ex,
    transparency,
    contour,
    solo,
    spin,
    xray,
    grid,
    lighting,
    overlayOn,
    compareOn,
    compareYear,
    section,
    station,
    studio,
    clip,
    hiddenMats,
    groupOff,
  });
  ctlRef.current = {
    surface,
    ex,
    transparency,
    contour,
    solo,
    spin,
    xray,
    grid,
    lighting,
    overlayOn,
    compareOn,
    compareYear,
    section,
    station,
    studio,
    clip,
    hiddenMats,
    groupOff,
  };

  /** Áp toàn bộ tham số điều khiển hiện tại lên động cơ (sau khi dựng lại lưới). */
  const applyControls = useCallback(async (eng: import("./Twin3DEngine").Twin3DEngine) => {
    const c = ctlRef.current;
    eng.applyLighting(c.lighting);
    eng.setExaggeration(c.ex);
    eng.setTerrainOpacity(1 - c.transparency / 100);
    eng.setXRay(c.xray);
    eng.setSolo(c.solo);
    for (const g of c.groupOff) eng.setGroupVisible(g, false);
    eng.setSlowSpin(c.spin);
    eng.setGridMode(c.grid);
    eng.setStudio(c.studio);
    eng.setClipEnabled(c.clip);
    for (const name of c.hiddenMats) eng.setMaterialVisible(name, false);
    if (c.contour > 0) eng.setContours(c.contour);
    else eng.setContours(0);

    // Ảnh trực giao / tô cao độ (lùi an toàn sang Hypsometric nếu thiếu ảnh).
    if (c.compareOn) {
      eng.setSurface("hypso");
      try {
        const other = await loadTerrainById(c.compareYear);
        eng.setDeltaZ(other, DELTA_RANGE);
      } catch {
        eng.setDeltaZ(null);
      }
    } else {
      eng.setDeltaZ(null);
      const ok = await eng.setSurface(c.surface);
      if (!ok) {
        setSurface("hypso");
        setSurfaceFallback(true);
      }
    }

    if (c.overlayOn) {
      try {
        const dap = await loadTerrainById("dap2026");
        eng.buildOverlay(dap);
        eng.setOverlayVisible(true);
      } catch {
        setOverlayOn(false);
      }
    }

    const line = eng.sectionLine(c.section, c.station);
    eng.setSection(line ? c.section : null, c.station);
  }, []);

  /* ------------------------------- Khởi tạo ------------------------------- */
  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        const idx = await loadTerrainIndex();
        if (cancelled) return;
        setIndex(idx.terrains);

        // Tham số chuyển thẳng vào 3D (nút "Bay camera" / Trình diễn Hội đồng).
        const yearParam = searchParams.get("year");
        const year: TerrainYear =
          yearParam === "2023" || yearParam === "2025" || yearParam === "2026" ? yearParam : terrainYear;
        const gridParam = searchParams.get("grid");
        const tourYears = searchParams.get("tour") === "years";
        if (tourYears) tourRef.current = true;
        const startId: GridId =
          gridParam === "dap2026" ? "dap2026" : tourYears ? "2023" : year;
        if (tourYears) setTerrainYear("2023");
        else if (year !== terrainYear) setTerrainYear(year);

        const cmpParam = searchParams.get("compare");
        const startCompare: TerrainYear | null =
          cmpParam === "2023" || cmpParam === "2025" || cmpParam === "2026" ? cmpParam : null;
        const xrayParam = searchParams.get("xray") === "1";
        const studioParam = searchParams.get("studio") === "1";

        const meta = idx.terrains.find((t) => t.id === startId) ?? idx.terrains.find((t) => t.id === year);
        if (!meta) throw new Error("Không có lưới địa hình");

        const terrain = await loadTerrainById(meta.id);
        if (cancelled) return;

        const bimMetaRes = await fetch("/twin-data/bim/meta.json", { cache: "force-cache" });
        if (!bimMetaRes.ok) throw new Error("Không tải được mô hình BIM");
        const bimMeta = (await bimMetaRes.json()) as BimData;
        const meshBuf = await fetch("/twin-data/bim/Tong_the_CT.mesh.i16le.bin", { cache: "force-cache" });
        if (!meshBuf.ok) throw new Error("Không tải được lưới BIM");
        const meshArr = await meshBuf.arrayBuffer();
        if (cancelled) return;
        setBim(bimMeta);

        // Cờ điều khiển đặt TRƯỚC khi dựng cảnh để applyControls áp đúng một lượt.
        if (startCompare && !tourYears) {
          setCompareYear(startCompare);
          setCompareOn(true);
        }
        if (xrayParam) setXray(true);
        if (studioParam) {
          setStudio(true);
          setContour(0);
          if (!searchParams.get("section")) setSection("ngang");
        }

        const { Twin3DEngine } = await import("./Twin3DEngine");
        const engine = new Twin3DEngine(canvas, {
          onStats: (s) => setStats(s),
          onPick: (p) => setPick(p),
          onHover: (p) => setHover(p),
        });
        engineRef.current = engine;
        engine.setBackdrop("/twin-data/terrain/2023.map.anh.webp");

        engine.setWaterLevel(waterLevel);
        engine.buildTerrain(terrain, 2);
        engine.buildBim(bimMeta, new Int16Array(meshArr));
        loadedYearRef.current = meta.id;
        setLoadedId(meta.id as GridId);

        // Góc nhìn ưu tiên từ ?focus= (nút "Bay camera 3D" / Trình diễn Hội đồng).
        const focusParam = searchParams.get("focus");
        const allowed: FlyTarget[] = ["overview", "dam", "spillway", "culvert", "channel", "admin"];
        const initialView: FlyTarget =
          focusParam && (allowed as string[]).includes(focusParam) ? (focusParam as FlyTarget) : "overview";
        engine.flyTo(initialView);

        // Mở thẳng mặt cắt khi đến từ WebGIS (?section=ngang&k=520).
        const secParam = searchParams.get("section") as SectionMode | null;
        const kParam = Number(searchParams.get("k"));
        if (secParam && SECTION_TABS.some((t) => t.key === secParam)) {
          if (secParam === "ngang" && Number.isFinite(kParam) && kParam > 0) {
            const axis = engine.axisFor("dap", 32);
            const total = axis.length ? axis[axis.length - 1].k : 0;
            if (total > 0) setStation(Math.max(0.05, Math.min(0.95, kParam / total)));
          }
          setSection(secParam);
        }

        // Đặt cờ vào ctlRef trước lượt áp đầu tiên.
        ctlRef.current = {
          ...ctlRef.current,
          ...(startCompare && !tourYears ? { compareOn: true, compareYear: startCompare } : {}),
          ...(xrayParam ? { xray: true } : {}),
          ...(studioParam ? { studio: true, contour: 0 } : {}),
        };

        await applyControls(engine);
        setStatus("ready");
      } catch (e) {
        if (!cancelled) {
          setError((e as Error).message);
          setStatus("error");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (floodRef.current) cancelAnimationFrame(floodRef.current);
      const eng = engineRef.current;
      engineRef.current = null;
      try {
        eng?.dispose();
      } catch {
        /* bỏ qua */
      }
    };
    // Chỉ chạy một lần khi mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* -------------- Time-Slider: chuyển mượt 4 lưới DEM -------------- */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    // Lưới đang hiển thị đúng mốc rồi (vừa dựng trong khởi tạo) → không dựng lại.
    if (loadedYearRef.current === loadedId) return;
    let cancelled = false;
    setSwitching(true);
    (async () => {
      try {
        const t = await loadTerrainById(loadedId);
        if (cancelled || !engineRef.current) return;
        engineRef.current.buildTerrain(t, 2);
        engineRef.current.setWaterLevel(waterLevel);
        loadedYearRef.current = loadedId;
        await applyControls(engineRef.current);
      } catch {
        if (!cancelled) showToast("Không tải được lưới địa hình " + loadedId);
      } finally {
        if (!cancelled) setSwitching(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedId, status]);

  /* Mốc chọn ở Topbar (2023/2025/2026) → đưa Time-Slider về đúng mốc.
     Chỉ phản ứng khi mốc THỰC SỰ đổi, để không đè lên lưới thân đập (dap2026). */
  const prevYearRef = useRef(terrainYear);
  const tourRef = useRef(false);
  useEffect(() => {
    if (prevYearRef.current === terrainYear) return;
    prevYearRef.current = terrainYear;
    setLoadedId(terrainYear);
  }, [terrainYear]);

  /* Giữ mốc đối chứng khác mốc đang hiển thị để heatmap không rỗng. */
  useEffect(() => {
    if (compareYear === loadedId) {
      const other = YEAR_OPTIONS.find((y) => y !== loadedId);
      if (other) setCompareYear(other);
    }
  }, [loadedId, compareYear]);

  /* -------------------------- Đồng bộ điều khiển -------------------------- */
  useEffect(() => {
    engineRef.current?.setWaterLevel(waterLevel);
  }, [waterLevel]);

  useEffect(() => {
    engineRef.current?.applyLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    engineRef.current?.setExaggeration(ex);
  }, [ex]);

  useEffect(() => {
    engineRef.current?.setTerrainOpacity(1 - transparency / 100);
  }, [transparency]);

  useEffect(() => {
    engineRef.current?.setXRay(xray);
  }, [xray]);

  useEffect(() => {
    if (status === "ready") engineRef.current?.setContours(contour);
  }, [contour, status]);

  useEffect(() => {
    engineRef.current?.setGridMode(grid);
  }, [grid]);

  useEffect(() => {
    engineRef.current?.setSolo(solo);
  }, [solo]);

  useEffect(() => {
    engineRef.current?.setSlowSpin(spin);
  }, [spin]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.setStudio(studio);
    if (studio) {
      setContour(0);
      eng.setContours(0);
    }
  }, [studio]);

  useEffect(() => {
    engineRef.current?.setClipEnabled(clip);
  }, [clip]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !bim) return;
    for (const g of bimGroups) eng.setGroupVisible(g.g, !groupOff.includes(g.g));
  }, [groupOff, bim, bimGroups]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || !bim) return;
    const hidden = new Set(hiddenMats);
    for (const mesh of bim.meshes) {
      if (mesh.n) eng.setMaterialVisible(mesh.m, !hidden.has(mesh.m));
    }
  }, [hiddenMats, bim]);

  useEffect(() => {
    engineRef.current?.setBackdropVisible(backdropOn);
  }, [backdropOn]);

  /* Nền ảnh vệ tinh mở rộng quanh vùng UAV — tải bất đồng bộ, lỗi thì giữ nền lưới. */
  useEffect(() => {
    if (status !== "ready" || !activeMeta) return;
    const url = backdropUrl(activeMeta);
    if (url) engineRef.current?.setBackdrop(url);
  }, [status, activeMeta]);

  /* Bề mặt: Ortho ↔ Hypsometric (lùi an toàn khi thiếu ảnh). */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    if (compareOn) return;
    let cancelled = false;
    (async () => {
      const ok = await eng.setSurface(surface);
      if (cancelled) return;
      if (!ok) {
        setSurface("hypso");
        setSurfaceFallback(true);
        showToast("Không tải được ảnh trực giao — đã chuyển sang tô màu cao độ");
      } else if (surface === "ortho") {
        setSurfaceFallback(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface, loadedId, status]);

  /* So sánh ΔZ giữa hai mốc. */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    let cancelled = false;
    (async () => {
      if (!compareOn) {
        eng.setDeltaZ(null);
        const ok = await eng.setSurface(surface);
        if (!cancelled && !ok) setSurfaceFallback(true);
        return;
      }
      try {
        const other = await loadTerrainById(compareYear);
        if (!cancelled) eng.setDeltaZ(other, DELTA_RANGE);
      } catch {
        if (!cancelled) showToast("Không tải được lưới " + compareYear + " để so sánh");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compareOn, compareYear, loadedId, status]);

  /* Lớp phủ DEM thân đập 2026 (0,5 m). */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    let cancelled = false;
    (async () => {
      if (!overlayOn) {
        eng.setOverlayVisible(false);
        return;
      }
      try {
        const dap = await loadTerrainById("dap2026");
        if (cancelled) return;
        eng.buildOverlay(dap);
        eng.setOverlayVisible(true);
      } catch {
        if (!cancelled) {
          setOverlayOn(false);
          showToast("Không tải được DEM thân đập 2026");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayOn, status]);

  /* ------------------------------ Mặt cắt --------------------------------- */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    const line = eng.sectionLine(section, station);
    eng.setSection(line ? section : null, station);

    let kDap = 0;
    if (section === "ngang" || section === "doc") {
      const axis = eng.axisFor("dap", 32);
      kDap = axis.length ? axis[axis.length - 1].k : 0;
    } else if (section === "tran") {
      const axis = eng.spillwayAxis();
      kDap = axis.length ? axis[axis.length - 1].k : 0;
    } else if (section === "cong") {
      const axis = eng.axisFor("cong", 20);
      kDap = axis.length ? axis[axis.length - 1].k : 0;
    }
    setAxisLen(kDap);
    setSectionK(section === "ngang" && kDap > 0 ? kDap * station : null);
    setSectionProfile(eng.sectionProfile(section, station));
  }, [section, station, status, loadedId]);

  /* Trình diễn: tua mốc UAV 2023 → 2025 → 2026 rồi bật ΔZ 2026−2023. */
  useEffect(() => {
    if (status !== "ready" || !tourRef.current) return;
    tourRef.current = false;
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setTerrainYear("2025"), 1500));
    timers.push(window.setTimeout(() => setTerrainYear("2026"), 3000));
    timers.push(
      window.setTimeout(() => {
        setCompareYear("2023");
        setCompareOn(true);
        showToast("Đã tua 2023 → 2026 · đang so sánh biến động ΔZ");
      }, 4600),
    );
    return () => {
      for (const t of timers) window.clearTimeout(t);
    };
  }, [status, setTerrainYear, showToast]);

  /* Vị trí con trỏ cho tooltip BIM. */
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      setHoverPos({ x: e.clientX - r.left + 14, y: e.clientY - r.top + 14 });
    };
    canvas.addEventListener("pointermove", onMove);
    return () => canvas.removeEventListener("pointermove", onMove);
  }, []);

  /* Tự động phát lũ khi Trình diễn Hội đồng mở ?flood=PMF. */
  const autoFloodRef = useRef(false);

  /* --------------------------- Hoạt ảnh diễn biến lũ ----------------------- */
  const playFlood = useCallback(
    (kind: "P1" | "P02" | "PMF") => {
      const eng = engineRef.current;
      if (!eng) return;
      if (floodRef.current) cancelAnimationFrame(floodRef.current);
      setPlaying(true);
      setSolo(null);

      const cfg = { src: kind, kq: 1, P: 300, Zi: levels.MNDBT, cong: false } as const;
      const out = simulate(cfg, { eraRows: [] });
      const t = out.result.t;
      const Z = out.result.Z;
      const label = kind === "P1" ? "P=1%" : kind === "P02" ? "P=0,2%" : "PMF";
      setFlood({ t, Z, now: 0, label });

      const t0 = performance.now();
      const DURATION = 12000;
      const tick = () => {
        const r = Math.min(1, (performance.now() - t0) / DURATION);
        const idx = Math.min(Z.length - 1, Math.floor(r * (Z.length - 1)));
        eng.setWaterLevel(Z[idx]);
        setFlood((f) => (f ? { ...f, now: t[idx] } : f));
        if (r < 1) {
          floodRef.current = requestAnimationFrame(tick);
        } else {
          setPlaying(false);
          setWaterLevel(Z[Z.length - 1]);
        }
      };
      floodRef.current = requestAnimationFrame(tick);
    },
    [levels.MNDBT, setWaterLevel],
  );

  useEffect(() => {
    if (status !== "ready" || autoFloodRef.current) return;
    const f = searchParams.get("flood");
    if (f === "P1" || f === "P02" || f === "PMF") {
      autoFloodRef.current = true;
      playFlood(f);
    }
  }, [status, searchParams, playFlood]);

  const stopFlood = () => {
    if (floodRef.current) cancelAnimationFrame(floodRef.current);
    setPlaying(false);
    setFlood(null);
    engineRef.current?.setWaterLevel(waterLevel);
  };

  const snap = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const url = eng.screenshot(3840, 2160);
    const a = document.createElement("a");
    a.href = url;
    a.download = `HT-HydroTwin-3D-${loadedId}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`;
    a.click();
    showToast("Đã chụp ảnh 4K (3840×2160)");
  };

  const secData = useMemo(() => {
    const xs = sectionProfile.map((p) => p.s);
    const ys = sectionProfile.map((p) => (Number.isNaN(p.z) ? null : p.z));
    return { xs, ys };
  }, [sectionProfile]);

  const sectionStats = useMemo(() => {
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of sectionProfile) {
      if (Number.isNaN(p.z)) continue;
      if (p.z < lo) lo = p.z;
      if (p.z > hi) hi = p.z;
    }
    return { lo, hi };
  }, [sectionProfile]);

  const mapHref = sectionK != null ? `/webgis?k=${Math.round(sectionK)}` : "/webgis";

  const zSpan = activeMeta ? `${fmt(activeMeta.zmin, 1)}–${fmt(activeMeta.zmax, 1)} m` : "—";

  return (
    <div
      style={{
        position: "relative",
        height: "100%",
        minHeight: 480,
        overflow: "hidden",
        background: "var(--canvas-deep)",
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ position: "absolute", inset: 0, display: "block", width: "100%", height: "100%", touchAction: "none" }}
        aria-label="Không gian 3D địa hình và công trình hồ Hòa Trung"
      />

      <style>{`
        .twin3d-docks {
          position: absolute;
          inset: 52px 10px 12px;
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 8px;
          pointer-events: none;
          overflow-y: auto;
          overflow-x: hidden;
          z-index: 5;
          scrollbar-width: thin;
        }
        .twin3d-docks > div { pointer-events: auto; }
        @media (max-width: 900px) {
          .twin3d-docks { flex-direction: column; align-items: stretch; }
          .twin3d-docks > div { width: 100% !important; }
          .twin3d-docks > div details { width: 100% !important; }
        }
      `}</style>

      {/* ------------------------------- Trạng thái ------------------------------ */}
      {status !== "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            background: "color-mix(in srgb, var(--canvas-deep) 88%, transparent)",
            padding: 20,
          }}
        >
          {status === "loading" ? (
            <div style={{ textAlign: "center", maxWidth: 380 }}>
              <div className="mono-label" style={{ color: "var(--accent-2)" }}>
                Đang nạp không gian 3D…
              </div>
              <p className="tiny muted" style={{ marginTop: 6 }}>
                4 lưới DEM · mô hình BIM Revit đầu mối · ảnh trực giao màu thực tế
              </p>
              <div
                aria-hidden
                style={{
                  height: 3,
                  width: 220,
                  margin: "12px auto 0",
                  borderRadius: 999,
                  background: "color-mix(in srgb, var(--accent) 18%, transparent)",
                  overflow: "hidden",
                }}
              >
                <div style={{ height: "100%", width: "38%", background: "linear-gradient(90deg, var(--accent), var(--accent-2))" }} className="scan-line" />
              </div>
            </div>
          ) : (
            <div style={{ maxWidth: 460, textAlign: "left" }}>
              <b style={{ color: "var(--bad)" }}>Không khởi tạo được không gian 3D</b>
              <p className="tiny muted" style={{ lineHeight: 1.6 }}>
                {error}
              </p>
              <p className="tiny faint" style={{ lineHeight: 1.6 }}>
                Nguyên nhân thường gặp: trình duyệt tắt WebGL, hoặc tệp tài nguyên chưa được tạo
                (chạy <code>npm run extract</code>). Các phân hệ khác vẫn hoạt động bình thường.
              </p>
            </div>
          )}
        </div>
      )}

      {/* -------------------------- Thanh trạng thái trên ------------------------ */}
      {status === "ready" && (
        <div
          className="hud no-print"
          style={{
            position: "absolute",
            top: 10,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "5px 10px",
            maxWidth: "calc(100% - 24px)",
            flexWrap: "wrap",
            justifyContent: "center",
            zIndex: 6,
          }}
        >
          <span className="mono-label" style={{ color: "var(--accent-2)" }}>
            {loadedId === "dap2026" ? "ĐẬP 2026" : `UAV ${loadedId}`}
          </span>
          <span style={{ width: 1, height: 14, background: "var(--line)" }} />
          <span className="tiny muted">
            Cao độ {zSpan}
          </span>
          <span style={{ width: 1, height: 14, background: "var(--line)" }} />
          <span className="num tiny" style={{ color: "var(--muted)" }}>
            {stats.fps} fps · {stats.triangles.toLocaleString("vi-VN")} tam giác
          </span>
          <span style={{ width: 1, height: 14, background: "var(--line)" }} />
          <button
            type="button"
            className="btn btn-sm btn-command"
            onClick={() => {
              const bearing = Math.round(engineRef.current?.getBearing() ?? 0);
              const k = sectionK != null ? `&k=${Math.round(sectionK)}` : "";
              router.push(`/webgis?split=1&bearing=${bearing}${k}`);
            }}
            title="Chia đôi màn hình 3D và bản đồ vệ tinh, đồng bộ mực nước, mặt cắt và góc nhìn"
          >
            <MapIcon size={11} strokeWidth={2.2} />
            Chế độ Ghép bản đồ
          </button>
          {switching && (
            <span className="tiny" style={{ color: "var(--warn)" }}>
              đang chuyển lưới…
            </span>
          )}
        </div>
      )}

      {/* ------------------- HUD Dock: Tầng dữ liệu + Camera --------------------- */}
      {status === "ready" && (
        <div className="twin3d-docks no-print" aria-label="Cụm công cụ không gian 3D">
        <div
          className="scroll no-print"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            overflowY: "visible",
            paddingRight: 2,
            width: "min(272px, calc(100vw - 32px))",
            maxHeight: "100%",
          }}
        >
          <HudDock title="Tầng dữ liệu" icon={<Layers size={13} strokeWidth={1.9} />} defaultOpen width={268}>
            <Group label="Time-Slider · 4 lưới DEM">
              <input
                type="range"
                min={0}
                max={GRID_STOPS.length - 1}
                step={1}
                value={Math.max(0, GRID_STOPS.findIndex((g) => g.id === loadedId))}
                onChange={(e) => {
                  const stop = GRID_STOPS[Number(e.target.value)];
                  if (!stop) return;
                  setLoadedId(stop.id);
                  if (stop.id !== "dap2026") setTerrainYear(stop.id);
                }}
                aria-label="Time-Slider chọn lưới địa hình 2023 · 2025 · 2026 · thân đập 2026"
                style={{ width: "100%" }}
              />
              <div role="tablist" style={{ display: "flex", gap: 3, width: "100%" }}>
                {GRID_STOPS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    role="tab"
                    aria-selected={loadedId === g.id}
                    className={`btn btn-sm ${loadedId === g.id ? "btn-primary" : ""}`}
                    onClick={() => {
                      setLoadedId(g.id);
                      if (g.id !== "dap2026") setTerrainYear(g.id);
                    }}
                    title={g.hint}
                    style={{ flex: 1, padding: "2px 3px", fontSize: 10 }}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
              <p className="tiny faint" style={{ margin: "5px 0 0", lineHeight: 1.45 }}>
                {GRID_STOPS.find((g) => g.id === loadedId)?.hint ?? "—"}
                {loadedId === "dap2026" ? " · lưới chi tiết thân đập, không phải mốc toàn hồ" : ""}
              </p>
              {loadedId !== "dap2026" && (
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    marginTop: 6,
                    color: overlayOn ? "var(--ink)" : "var(--muted)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={overlayOn}
                    onChange={(e) => setOverlayOn(e.target.checked)}
                    style={{ width: 13, height: 13, accentColor: "var(--accent)" }}
                  />
                  Phủ DEM thân đập 2026 (0,5 m/ô)
                </label>
              )}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11,
                  marginTop: 4,
                  color: backdropOn ? "var(--ink)" : "var(--muted)",
                }}
              >
                <input
                  type="checkbox"
                  checked={backdropOn}
                  onChange={(e) => setBackdropOn(e.target.checked)}
                  style={{ width: 13, height: 13, accentColor: "var(--accent)" }}
                />
                Nền bản đồ vệ tinh mở rộng quanh UAV
              </label>
            </Group>

            <Group label="Chế độ bề mặt">
              <div style={{ display: "flex", gap: 3, width: "100%" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${surface === "ortho" && !compareOn ? "btn-primary" : ""}`}
                  onClick={() => {
                    setCompareOn(false);
                    setSurface("ortho");
                  }}
                  disabled={compareOn}
                  style={{ flex: 1 }}
                >
                  <Camera size={10} strokeWidth={2.2} /> Ảnh màu
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${surface === "hypso" && !compareOn ? "btn-primary" : ""}`}
                  onClick={() => {
                    setCompareOn(false);
                    setSurface("hypso");
                  }}
                  disabled={compareOn}
                  style={{ flex: 1 }}
                >
                  <Palette size={10} strokeWidth={2.2} /> Cao độ
                </button>
              </div>
              {compareOn ? (
                <LegendDelta range={DELTA_RANGE} compareYear={compareYear} baseYear={loadedId} />
              ) : surface === "hypso" ? (
                <LegendHypso zmin={activeMeta?.zmin ?? 0} zmax={activeMeta?.zmax ?? 1} />
              ) : (
                <p className="tiny faint" style={{ margin: "5px 0 0", lineHeight: 1.45 }}>
                  Ảnh trực giao UAV màu thực tế của mốc {loadedId}
                  {surfaceFallback ? " · đang dùng tô màu cao độ (thiếu ảnh)" : ""}.
                </p>
              )}
            </Group>

            <Group label="So sánh biến động ΔZ">
              <button
                type="button"
                className={`btn btn-sm ${compareOn ? "btn-primary" : ""}`}
                onClick={() => setCompareOn((v) => !v)}
                style={{ width: "100%" }}
                aria-pressed={compareOn}
              >
                <GitCompare size={11} strokeWidth={2.2} />
                {compareOn ? "Đang so sánh" : "Bật heatmap chênh cao"}
              </button>
              <div style={{ display: "flex", gap: 4, width: "100%", marginTop: 4 }}>
                <select
                  className="select"
                  value={compareYear}
                  onChange={(e) => {
                    setCompareYear(e.target.value as TerrainYear);
                    setCompareOn(true);
                  }}
                  aria-label="Mốc địa hình đối chứng"
                  style={{ flex: 1, fontSize: 11, padding: "3px 6px" }}
                >
                  {YEAR_OPTIONS.filter((y) => y !== loadedId).map((y) => (
                    <option key={y} value={y}>
                      So với {y}
                    </option>
                  ))}
                </select>
              </div>
            </Group>

            <Group label="Đường đồng mức">
              {[0, 1, 5].map((v) => (
                <button
                  key={v}
                  type="button"
                  className={`btn btn-sm ${contour === v ? "btn-primary" : ""}`}
                  onClick={() => setContour(v)}
                  style={{ flex: 1 }}
                >
                  {v === 0 ? "Tắt" : `${v} m`}
                </button>
              ))}
            </Group>

            <Slider label="Phóng đại đứng" value={`×${fmt(ex, 1)}`}>
              <input
                type="range"
                min={1}
                max={4}
                step={0.5}
                value={ex}
                onChange={(e) => setEx(Number(e.target.value))}
                aria-label="Phóng đại đứng"
              />
            </Slider>

            <Slider label="Độ trong suốt địa hình" value={`${transparency} %`}>
              <input
                type="range"
                min={0}
                max={85}
                step={1}
                value={transparency}
                onChange={(e) => setTransparency(Number(e.target.value))}
                aria-label="Độ trong suốt địa hình"
              />
            </Slider>

            <Group label="Xuyên thấu & hạng mục">
              <button
                type="button"
                className={`btn btn-sm ${xray ? "btn-primary" : ""}`}
                onClick={() => setXray((v) => !v)}
                style={{ width: "100%" }}
                aria-pressed={xray}
              >
                {xray ? <Eye size={11} /> : <EyeOff size={11} />}
                X-Ray 1-Click {xray ? "đang bật" : "xuyên thấu"}
              </button>
              <div style={{ display: "flex", gap: 3, width: "100%", marginTop: 4, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${solo === null ? "btn-primary" : ""}`}
                  onClick={() => setSolo(null)}
                  style={{ flex: "1 1 46%" }}
                >
                  Toàn bộ
                </button>
                {SOLO_GROUPS.map((b) => (
                  <button
                    key={b.g}
                    type="button"
                    className={`btn btn-sm ${solo === b.g ? "btn-primary" : ""}`}
                    onClick={() => setSolo(solo === b.g ? null : b.g)}
                    style={{ flex: "1 1 46%" }}
                  >
                    <span aria-hidden style={{ width: 6, height: 6, borderRadius: 2, background: b.color, display: "inline-block" }} />
                    {b.label}
                  </button>
                ))}
              </div>
            </Group>
          </HudDock>

          <HudDock title="Camera & Ánh sáng" icon={<Sun size={13} strokeWidth={1.9} />} defaultOpen={false} width={268}>
            <Group label="6 góc camera nhanh">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3, width: "100%" }}>
                {CAMERA_PRESETS.map((b) => (
                  <button
                    key={b.t}
                    type="button"
                    className="btn btn-sm"
                    onClick={() => engineRef.current?.flyTo(b.t)}
                    style={{ fontSize: 10.5, padding: "3px 4px" }}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </Group>

            <Group label="Ánh sáng">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 3, width: "100%" }}>
                {LIGHTINGS.map((l) => (
                  <button
                    key={l.k}
                    type="button"
                    className={`btn btn-sm ${lighting === l.k ? "btn-primary" : ""}`}
                    onClick={() => setLighting(l.k)}
                    style={{ fontSize: 10.5, padding: "3px 4px" }}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </Group>

            <Group label="Lưới camera giám sát">
              <div style={{ display: "flex", gap: 3, width: "100%" }}>
                {(
                  [
                    { m: 1 as const, label: "1 khung", icon: <Maximize2 size={10} /> },
                    { m: 4 as const, label: "2×2", icon: <Grid3X3 size={10} /> },
                    { m: 9 as const, label: "3×3", icon: <Grid3X3 size={10} /> },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.m}
                    type="button"
                    className={`btn btn-sm ${grid === b.m ? "btn-primary" : ""}`}
                    onClick={() => setGrid(b.m)}
                    title={`Lưới ${b.label}`}
                    aria-label={`Lưới camera ${b.label}`}
                    style={{ flex: 1 }}
                  >
                    {b.icon}
                  </button>
                ))}
              </div>
            </Group>

            <Group label="Trình chiếu">
              <div style={{ display: "flex", gap: 3, width: "100%", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${spin ? "btn-primary" : ""}`}
                  onClick={() => setSpin((v) => !v)}
                  style={{ flex: 1 }}
                  aria-pressed={spin}
                >
                  <RotateCw size={10} className={spin ? "spin" : undefined} /> Xoay chậm
                </button>
                <button type="button" className="btn btn-sm" onClick={snap} style={{ flex: 1 }} title="Chụp ảnh 4K 3840×2160">
                  <Camera size={10} /> Chụp 4K
                </button>
              </div>
            </Group>
          </HudDock>
        </div>
        <div
          className="scroll no-print"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            overflowY: "visible",
            paddingRight: 2,
            width: "min(300px, calc(100vw - 32px))",
            maxHeight: "100%",
          }}
        >
          <HudDock title="Mực nước & Lũ" icon={<Waves size={13} strokeWidth={1.9} />} defaultOpen width={296}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              <b className="num" style={{ fontSize: 24, letterSpacing: "-0.02em", color: "var(--hydro)" }}>
                {fmtSigned(waterLevel)}
              </b>
              <span className="tiny faint">m</span>
              <span style={{ flex: 1 }} />
              <Chip tone={waterLevel >= levels.dinh ? "bad" : waterLevel >= levels.MNLTK ? "bad" : waterLevel >= levels.MNDBT ? "warn" : waterLevel <= levels.MNC ? "warn" : "ok"}>
                {waterLevel >= levels.dinh
                  ? "Vượt đỉnh đập"
                  : waterLevel >= levels.MNLTK
                    ? "Trên MNLTK"
                    : waterLevel >= levels.MNDBT
                      ? "Tràn xả"
                      : waterLevel <= levels.MNC
                        ? "Dưới MNC"
                        : "Bình thường"}
              </Chip>
            </div>
            <input
              type="range"
              min={levels.MNC - 2}
              max={levels.tcs}
              step={0.05}
              value={waterLevel}
              onChange={(e) => setWaterLevel(Number(e.target.value))}
              aria-label="Mực nước hồ trong không gian 3D"
              style={{ marginTop: 4 }}
            />
            <div style={{ display: "flex", gap: 3, marginTop: 4, flexWrap: "wrap" }}>
              {[
                { l: "MNC", v: levels.MNC },
                { l: "MNDBT", v: levels.MNDBT },
                { l: "MNLTK", v: levels.MNLTK },
                { l: "MNLKT", v: levels.MNLKT },
                { l: "PMF", v: levels.MNPMF },
              ].map((b) => (
                <button
                  key={b.l}
                  type="button"
                  className="btn btn-sm"
                  style={{ padding: "1px 6px", fontSize: 10 }}
                  onClick={() => setWaterLevel(b.v)}
                  title={`Đặt mực nước +${fmt(b.v, 2)} m`}
                >
                  {b.l}
                </button>
              ))}
            </div>

            <hr className="hairline" style={{ margin: "10px 0" }} />

            <div className="mono-label" style={{ marginBottom: 4, display: "flex", alignItems: "center", gap: 5 }}>
              Diễn biến lũ 36 giờ
              <span className="chip chip-info" style={{ fontSize: 9 }}>mô phỏng</span>
            </div>
            <div style={{ display: "flex", gap: 3 }}>
              {(
                [
                  { k: "P1", l: "P=1%" },
                  { k: "P02", l: "P=0,2%" },
                  { k: "PMF", l: "PMF" },
                ] as const
              ).map((b) => (
                <button
                  key={b.k}
                  type="button"
                  className="btn btn-sm"
                  style={{ flex: 1, padding: "2px 4px", fontSize: 10.5 }}
                  onClick={() => playFlood(b.k)}
                  disabled={playing}
                >
                  <Play size={9} strokeWidth={2.4} />
                  {b.l}
                </button>
              ))}
            </div>

            {flood && (
              <div style={{ marginTop: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5 }}>
                  <span className="muted">{flood.label} · cao trình lũ</span>
                  <span className="num">t = {fmt(flood.now, 1)} h</span>
                </div>
                <MiniHydrograph flood={flood} />
                {playing ? (
                  <button type="button" className="btn btn-sm" onClick={stopFlood} style={{ width: "100%", marginTop: 4 }}>
                    <Pause size={10} strokeWidth={2.4} />
                    Dừng hoạt ảnh
                  </button>
                ) : (
                  <button type="button" className="btn btn-sm" onClick={stopFlood} style={{ width: "100%", marginTop: 4 }}>
                    <X size={10} strokeWidth={2.4} />
                    Đóng đồ thị
                  </button>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 8, marginTop: 9, fontSize: 10, color: "var(--muted)" }} className="num">
              <span>MNDBT +{fmt(levels.MNDBT, 2)}</span>
              <span>Đỉnh +{fmt(levels.dinh, 2)}</span>
            </div>
          </HudDock>

          <HudDock title="Studio BIM (v-ct3d)" icon={<Boxes size={13} strokeWidth={1.9} />} defaultOpen={false} width={296}>
            <button
              type="button"
              className={`btn btn-sm ${studio ? "btn-primary" : ""}`}
              onClick={() => {
                const next = !studio;
                setStudio(next);
                if (next && section === "tong") setSection("ngang");
              }}
              style={{ width: "100%" }}
              aria-pressed={studio}
            >
              <Boxes size={11} strokeWidth={2.2} />
              {studio ? "Đang ở Studio công trình" : "Mở Studio công trình 3D"}
            </button>
            {studio && (
              <>
                <label
                  style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, marginTop: 7 }}
                >
                  <input
                    type="checkbox"
                    checked={clip}
                    onChange={(e) => setClip(e.target.checked)}
                    style={{ width: 13, height: 13, accentColor: "var(--accent)" }}
                  />
                  Mặt phẳng cắt clipping theo tuyến mặt cắt
                </label>
                <div style={{ display: "flex", gap: 3, marginTop: 6 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${spin ? "btn-primary" : ""}`}
                    onClick={() => setSpin((v) => !v)}
                    style={{ flex: 1 }}
                  >
                    <RotateCw size={10} className={spin ? "spin" : undefined} /> Xoay chậm
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => engineRef.current?.flyTo("culvert")}
                    style={{ flex: 1 }}
                  >
                    Cận cống
                  </button>
                </div>

                <input
                  className="input"
                  value={matQuery}
                  onChange={(e) => setMatQuery(e.target.value)}
                  placeholder="Lọc vật liệu…"
                  aria-label="Lọc vật liệu BIM"
                  style={{ width: "100%", marginTop: 8, fontSize: 11, padding: "4px 7px" }}
                />
                <p className="tiny faint" style={{ margin: "5px 0 4px" }}>
                  {bim
                    ? `${(bim.counts?.elements ?? bim.meshes.length).toLocaleString("vi-VN")} cấu kiện ·
                  ${bimGroups.length} hạng mục · ${bimGroups.reduce((n, g) => n + g.mats.length, 0)} vật liệu`
                    : "Đang nạp mô hình…"}
                </p>
                <div style={{ display: "flex", gap: 3, marginBottom: 5 }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      setHiddenMats([]);
                      setGroupOff([]);
                    }}
                    style={{ flex: 1, fontSize: 9.5, padding: "1px 4px" }}
                  >
                    Hiện hết
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setGroupOff(bimGroups.filter((g) => g.g !== "dap").map((g) => g.g))}
                    style={{ flex: 1, fontSize: 9.5, padding: "1px 4px" }}
                  >
                    Chỉ thân đập
                  </button>
                </div>
                <div className="scroll" style={{ maxHeight: 250, overflowY: "auto", paddingRight: 3 }}>
                  {bimGroups.map((g) => {
                    const on = !groupOff.includes(g.g);
                    const q = matQuery.trim().toLowerCase();
                    const mats = g.mats.filter((m) => !q || m.m.toLowerCase().includes(q));
                    return (
                      <details key={g.g} open={!q ? true : undefined} style={{ marginBottom: 4 }}>
                        <summary style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontSize: 11 }}>
                          <input
                            type="checkbox"
                            checked={on}
                            onChange={(e) =>
                              setGroupOff((s) => (e.target.checked ? s.filter((x) => x !== g.g) : [...s, g.g]))
                            }
                            onClick={(e) => e.stopPropagation()}
                            style={{ width: 12, height: 12, accentColor: "var(--accent)" }}
                          />
                          <b style={{ fontSize: 11 }}>{g.nhan}</b>
                          <span className="tiny faint">({g.mats.length})</span>
                        </summary>
                        <div style={{ paddingLeft: 17, marginTop: 2 }}>
                          {mats.slice(0, 30).map((m) => {
                            const shown = !hiddenMats.includes(m.m);
                            return (
                              <label
                                key={m.m}
                                title={`${m.n.toLocaleString("vi-VN")} đỉnh`}
                                style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 10, lineHeight: 1.7 }}
                              >
                                <input
                                  type="checkbox"
                                  checked={shown}
                                  onChange={(e) =>
                                    setHiddenMats((s) =>
                                      e.target.checked ? s.filter((x) => x !== m.m) : [...s, m.m],
                                    )
                                  }
                                  style={{ width: 11, height: 11, accentColor: "var(--accent)" }}
                                />
                                <span
                                  aria-hidden
                                  style={{
                                    width: 7,
                                    height: 7,
                                    borderRadius: 2,
                                    background: `rgb(${m.c[0]},${m.c[1]},${m.c[2]})`,
                                    flexShrink: 0,
                                    border: "1px solid rgba(255,255,255,.18)",
                                  }}
                                />
                                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.m}</span>
                              </label>
                            );
                          })}
                          {mats.length > 30 && (
                            <span className="tiny faint">… {(mats.length - 30)} vật liệu nữa</span>
                          )}
                        </div>
                      </details>
                    );
                  })}
                </div>
                <Note tone="info">
                  Mô hình Revit đầu mối dựng từ lưới tam giác thật (69 vạn đỉnh). Vật liệu giữ đúng
                  màu khai báo trong BIM. Mặt phẳng cắt đồng bộ với tuyến ở khung Mặt cắt.
                </Note>
              </>
            )}
          </HudDock>

          <HudDock title="Mặt cắt" icon={<Scissors size={13} strokeWidth={1.9} />} defaultOpen width={296}>
            <div role="tablist" style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
              {SECTION_TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={section === t.key}
                  className={`btn btn-sm ${section === t.key ? "btn-primary" : ""}`}
                  onClick={() => setSection(t.key)}
                  style={{ fontSize: 10, padding: "2px 6px" }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {section !== "tong" && section !== "doc" && (
              <label style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>
                <span className="tiny faint" style={{ whiteSpace: "nowrap" }}>
                  K0+{fmt(station * axisLen, 1)}
                </span>
                <input
                  type="range"
                  min={0.02}
                  max={0.98}
                  step={0.01}
                  value={station}
                  onChange={(e) => setStation(Number(e.target.value))}
                  style={{ flex: 1 }}
                  aria-label="Lý trình mặt cắt"
                />
              </label>
            )}

            <div style={{ marginTop: 5 }}>
              {secData.xs.length > 3 ? (
                <LineChart
                  x={secData.xs}
                  series={[
                    {
                      key: "sec",
                      label: "Cao độ địa hình",
                      color: "var(--accent)",
                      axis: "left",
                      points: secData.ys,
                      width: 1.4,
                      area: true,
                    },
                  ]}
                  thresholds={[
                    { value: levels.MNDBT, label: "MNDBT", tone: "ok" },
                    { value: levels.dinh, label: "Đỉnh đập", tone: "bad" },
                  ]}
                  height={112}
                  leftUnit="m"
                  xTickFormat={(v) => `${Math.round(v)} m`}
                  padding={{ top: 8, bottom: 18, left: 40, right: 10 }}
                />
              ) : (
                <div className="tiny faint" style={{ padding: "14px 4px" }}>
                  Chưa có số liệu cho mặt cắt này.
                </div>
              )}
              {sectionProfile.length > 3 && (
                <div style={{ display: "flex", gap: 10, fontSize: 9.5, color: "var(--muted)", marginTop: 2 }} className="num">
                  <span>Thấp {fmt(sectionStats.lo, 2)} m</span>
                  <span>Cao {fmt(sectionStats.hi, 2)} m</span>
                </div>
              )}
              <p className="tiny faint" style={{ margin: "4px 0 0", lineHeight: 1.45 }}>
                Mặt phẳng cắt đỏ trên cảnh 3D ứng với tuyến đang chọn; mặt cắt dọc tuyến suy từ hình
                học BIM + DEM {loadedId}.
              </p>
              <Link
                href={mapHref}
                className="btn btn-sm"
                style={{ width: "100%", marginTop: 6, justifyContent: "center" }}
              >
                <MapIcon size={11} strokeWidth={2.2} />
                Xem trên bản đồ {sectionK != null ? `· K0+${Math.round(sectionK)}` : ""}
              </Link>
            </div>
          </HudDock>
        </div>
        </div>
      )}

      {/* Nhãn lưới camera */}
      {grid > 1 && status === "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            gridTemplateColumns: `repeat(${grid === 4 ? 2 : 3}, 1fr)`,
            gridTemplateRows: `repeat(${grid === 4 ? 2 : 3}, 1fr)`,
            pointerEvents: "none",
            zIndex: 3,
          }}
          aria-hidden
        >
          {Array.from({ length: grid }).map((_, idx) => (
            <div
              key={idx}
              style={{
                border: "1px solid rgba(125, 216, 255, .18)",
                padding: 4,
                display: "flex",
                alignItems: "flex-start",
              }}
            >
              <span
                className="num"
                style={{
                  fontSize: 9,
                  color: "rgba(232, 242, 249,.78)",
                  background: "rgba(6,12,20,.55)",
                  padding: "1px 4px",
                  borderRadius: 3,
                }}
              >
                CAM-{String(idx + 1).padStart(2, "0")} · mô phỏng
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Tooltip rê chuột (Studio BIM) */}
      {hover && hover.kind === "bim" && status === "ready" && (
        <div
          className="hud no-print"
          style={{
            position: "absolute",
            left: Math.min(hoverPos.x, Math.max(12, window.innerWidth - 280)),
            top: Math.max(56, Math.min(hoverPos.y, window.innerHeight - 120)),
            padding: "7px 10px",
            fontSize: 10.5,
            maxWidth: 250,
            zIndex: 7,
            pointerEvents: "none",
          }}
        >
          <div className="mono-label" style={{ fontSize: 9, color: "var(--accent-2)" }}>
            {SOLO_GROUPS.find((b) => b.g === hover.group)?.label ?? hover.group ?? "BIM"}
          </div>
          <b style={{ display: "block", fontSize: 11.5, marginTop: 1 }}>{hover.material ?? "Cấu kiện"}</b>
          <div className="num tiny muted" style={{ marginTop: 2 }}>
            Z {hover.z == null ? "—" : fmt(hover.z, 2)} m · X {fmt(hover.north, 1)} · Y {fmt(hover.east, 1)}
          </div>
        </div>
      )}

      {/* Điểm chọn raycast */}
      {pick && (
        <div
          className="hud no-print"
          style={{
            position: "absolute",
            left: 10,
            bottom: 12,
            padding: "8px 10px",
            fontSize: 11,
            maxWidth: 300,
            zIndex: 6,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 3 }}>
            <Crosshair size={11} strokeWidth={2} color="var(--accent-2)" />
            <b style={{ fontSize: 11 }}>Điểm chọn 3D</b>
            <span className="chip chip-neutral" style={{ fontSize: 9 }}>
              {pick.kind === "bim" ? "BIM" : pick.kind === "water" ? "mặt nước" : pick.kind === "overlay" ? "thân đập" : "địa hình"}
            </span>
            <span style={{ flex: 1 }} />
            <button
              type="button"
              className="btn btn-sm btn-ghost"
              style={{ padding: "0 4px" }}
              onClick={() => setPick(null)}
              aria-label="Đóng điểm chọn"
            >
              <X size={10} />
            </button>
          </div>
          <div className="num" style={{ lineHeight: 1.6 }}>
            VN-2000 X <b>{fmt(pick.north, 2)}</b> · Y <b>{fmt(pick.east, 2)}</b>
            <br />
            Z <b>{pick.z == null ? "—" : fmt(pick.z, 2)} m</b>
          </div>
          <div className="tiny faint" style={{ marginTop: 3, lineHeight: 1.4 }}>
            Bấm lên địa hình, thân đập hoặc mô hình BIM để đọc toạ độ & cao độ.
          </div>
        </div>
      )}

      {/* Ghi chú nguồn */}
      <div
        style={{
          position: "absolute",
          right: 10,
          bottom: 12,
          maxWidth: 300,
          fontSize: 9.5,
          lineHeight: 1.45,
          color: "var(--faint)",
          background: "color-mix(in srgb, var(--canvas-deep) 62%, transparent)",
          border: "1px solid var(--line-soft)",
          borderRadius: 6,
          padding: "5px 7px",
          pointerEvents: "none",
          zIndex: 4,
        }}
        className="no-print"
      >
        <b style={{ color: "var(--muted)" }}>Nguồn:</b> địa hình {loadedId === "dap2026" ? "thân đập 2026 (DEM 0,5 m)" : `UAV ${loadedId} (DEM 2 m)`}{overlayOn ? " + thân đập 0,5 m" : ""} · BIM Revit 1.172 cấu kiện. Tuyến tim
        đập/cống/tràn suy từ hình học BIM, không phải toạ độ khảo sát.
      </div>

      {/* Nút thu gọn nhanh (mobile) */}
      <span className="sr-only">
        Dùng chuột trái để xoay, chuột phải hoặc Shift+kéo để dịch chuyển, lăn chuột để thu phóng.
      </span>
    </div>
  );
}

/* ------------------------------ Thành phần phụ ---------------------------- */

/**
 * Ảnh vệ tinh Esri cho khung mở rộng quanh vùng UAV (≈2,8× diện tích lưới).
 * Tải hỏng (offline) → engine giữ nền lưới toạ độ kỹ thuật.
 */
function backdropUrl(meta: TerrainIndexEntry): string | null {
  const b = meta.bounds;
  if (!b || b.length < 2) return null;
  const [[latS, lonW], [latN, lonE]] = b;
  const dLat = Math.max(0.004, (latN - latS) * 0.9);
  const dLon = Math.max(0.004, (lonE - lonW) * 0.9);
  const s = (latS - dLat).toFixed(5);
  const n = (latN + dLat).toFixed(5);
  const w = (lonW - dLon).toFixed(5);
  const e = (lonE + dLon).toFixed(5);
  return (
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export" +
    `?bbox=${w},${s},${e},${n}&bboxSR=4326&imageSR=4326&size=2048,2048&format=jpg&f=image`
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 9 }}>
      <div className="mono-label" style={{ fontSize: 9.5, marginBottom: 3 }}>
        {label}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 3, alignItems: "center" }}>{children}</div>
    </div>
  );
}

function Slider({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <div style={{ marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10 }}>
        <span className="muted">{label}</span>
        <span className="num">{value}</span>
      </div>
      {children}
    </div>
  );
}

function LegendHypso({ zmin, zmax }: { zmin: number; zmax: number }) {
  return (
    <div style={{ marginTop: 6 }}>
      <div
        aria-hidden
        style={{
          height: 8,
          borderRadius: 4,
          background:
            "linear-gradient(90deg, #3d6b63, #598a66, #9aa86e, #c2a870, #b8906b, #ad9487, #e6e5e0)",
          border: "1px solid var(--line)",
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5 }} className="num muted">
        <span>{fmt(zmin, 1)} m</span>
        <span className="faint">cao độ</span>
        <span>{fmt(zmax, 1)} m</span>
      </div>
    </div>
  );
}

function LegendDelta({ range, compareYear, baseYear }: { range: number; compareYear: string; baseYear: string }) {
  return (
    <div style={{ marginTop: 6 }}>
      <div
        aria-hidden
        style={{
          height: 8,
          borderRadius: 4,
          background: "linear-gradient(90deg, #ed4d3d, #9a6a72, #7a8f9e, #4d9a7e, #21d17f)",
          border: "1px solid var(--line)",
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5 }} className="num muted">
        <span style={{ color: "var(--bad)" }}>−{fmt(range, 0)} m xói</span>
        <span className="faint">0</span>
        <span style={{ color: "var(--ok)" }}>+{fmt(range, 0)} m bồi</span>
      </div>
      <p className="tiny faint" style={{ margin: "3px 0 0" }}>
        ΔZ = {baseYear} − {compareYear}
      </p>
    </div>
  );
}

function MiniHydrograph({ flood }: { flood: { t: number[]; Z: number[]; now: number; label: string } }) {
  const { Z, t, now } = flood;
  let lo = Infinity;
  let hi = -Infinity;
  for (const v of Z) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const dy = hi - lo || 1;
  const d = Z.map((v, i) => `${i === 0 ? "M" : "L"}${((i / Math.max(1, Z.length - 1)) * 200).toFixed(2)},${(40 - ((v - lo) / dy) * 36).toFixed(2)}`).join(" ");
  const tmax = t[t.length - 1] || 1;
  const px = Math.min(200, (now / tmax) * 200);
  const pz = (() => {
    const r = Math.min(1, now / tmax);
    const vi = Math.min(Z.length - 1, Math.floor(r * (Z.length - 1)));
    return 40 - ((Z[vi] - lo) / dy) * 36;
  })();
  return (
    <svg width="100%" height="46" viewBox="0 0 200 46" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id="ht-fld" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--hydro)" stopOpacity="0.35" />
          <stop offset="100%" stopColor="var(--hydro)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={`${d} L200,44 L0,44 Z`} fill="url(#ht-fld)" />
      <path d={d} fill="none" stroke="var(--hydro)" strokeWidth={1.3} />
      <line x1={px} x2={px} y1={2} y2={44} stroke="var(--ink)" strokeWidth={1} opacity={0.45} />
      <circle cx={px} cy={pz} r={2.6} fill="var(--accent-2)" stroke="var(--canvas-deep)" strokeWidth={1} />
      <text x={4} y={44} fontSize={7.5} fill="var(--faint)" className="num">
        {fmt(lo, 1)} m
      </text>
      <text x={4} y={9} fontSize={7.5} fill="var(--faint)" className="num">
        {fmt(hi, 1)} m
      </text>
    </svg>
  );
}
