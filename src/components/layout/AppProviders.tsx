"use client";

/**
 * Trạng thái dùng chung toàn ứng dụng.
 *
 * - Mực nước toàn cục: đồng bộ giữa Tổng quan ↔ 3D ↔ WebGIS ↔ Điều hành.
 *   Lưu localStorage để giữ khi chuyển trang, nhưng KHÔNG đọc trong lúc render
 *   đầu tiên (tránh hydration mismatch), chỉ nạp trong useEffect.
 * - Sổ mâu thuẫn: mở được từ mọi trang.
 * - Chế độ Trình diễn Hội đồng: 5 bước, điều hướng bằng phím.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";

export interface Levels {
  MNC: number;
  MNDBT: number;
  MNLTK: number;
  MNLKT: number;
  MNPMF: number;
  dinh: number;
  tcs: number;
  dayCong: number;
}

export interface ConflictItem {
  code: string;
  group: string;
  content: string;
  sources: string;
  handling: string;
  status: string;
}

export interface PresentationStep {
  n: number;
  title: string;
  script: string;
  route: string;
  action: string;
}

interface AppState {
  /* Mực nước toàn cục */
  waterLevel: number;
  setWaterLevel: (v: number) => void;
  levels: Levels;
  latest: { date: string; mn: number } | null;

  /* Mốc địa hình UAV đang chọn (2023 / 2025 / 2026) — đồng bộ toàn ứng dụng */
  terrainYear: TerrainYear;
  setTerrainYear: (y: TerrainYear) => void;

  /* Sổ mâu thuẫn */
  conflicts: ConflictItem[];
  conflictOpen: boolean;
  setConflictOpen: (v: boolean) => void;

  /* Trình diễn */
  steps: PresentationStep[];
  presenting: boolean;
  step: number;
  startPresentation: () => void;
  exitPresentation: () => void;
  goStep: (n: number) => void;

  /* Toast nhẹ */
  toast: string | null;
  showToast: (msg: string) => void;
}

export type TerrainYear = "2023" | "2025" | "2026";
export const TERRAIN_YEARS: TerrainYear[] = ["2023", "2025", "2026"];

/** Ánh xạ đích flyTo của kịch bản trình diễn → tham số `?focus=`. */
const FLY_ALIAS: Record<string, string> = {
  dam: "dam",
  cong: "culvert",
  culvert: "culvert",
  spillway: "spillway",
  channel: "channel",
  admin: "admin",
  overview: "overview",
};

/**
 * Dựng URL cho một bước Trình diễn Hội đồng, kèm tham số điều khiển thật:
 *   flyto-dam   → 3D mốc 2026 + bật ΔZ so với 2023
 *   flyto-cong  → 3D cống + X-Ray + mặt cắt ngang
 *   overview @/webgis → chế độ ghép 3D ↔ bản đồ (split=1)
 *   flood-pmf   → trang Điều hành nạp sẵn kịch bản PMF
 * Hậu tố tuỳ chọn trong action: `…|split=1|xray=1|year=2023`.
 */
export function presentationHref(step: PresentationStep): string {
  const [beforeHash, hash = ""] = step.route.split("#");
  const [path, query = ""] = beforeHash.split("?");
  const params = new URLSearchParams(query);
  const action = step.action || "";
  const [verb] = action.split("|");

  if (verb.startsWith("flyto-")) {
    const key = verb.slice("flyto-".length);
    params.set("focus", FLY_ALIAS[key] ?? key);
    if (key === "dam") {
      params.set("year", "2026");
      params.set("compare", "2023");
    } else if (key === "cong") {
      params.set("xray", "1");
      params.set("section", "ngang");
    }
  } else if (verb === "flood-pmf") {
    params.set("src", "PMF");
  } else if (verb === "overview" && path === "/webgis") {
    params.set("split", "1");
  }

  for (const token of action.split("|").slice(1)) {
    const [k, v] = token.split("=");
    if (k && v) params.set(k, v);
  }

  const qs = params.toString();
  return `${path}${qs ? `?${qs}` : ""}${hash ? `#${hash}` : ""}`;
}

/**
 * Tách hai context:
 *   · StaticCtx — dữ liệu/bộ điều khiển gần như bất biến (levels, mâu thuẫn, hàm
 *     điều hướng, trình diễn). Trang nặng (Điều hành, So sánh A/B, Dữ liệu) chỉ
 *     cần phần này → kéo thanh mực nước KHÔNG làm chúng re-render.
 *   · LiveCtx — mực nước đang theo dõi (đổi liên tục khi kéo/mô phỏng lũ).
 */
type StaticState = Omit<AppState, "waterLevel" | "setWaterLevel">;
const StaticCtx = createContext<StaticState | null>(null);
const LiveCtx = createContext<{ waterLevel: number; setWaterLevel: (v: number) => void } | null>(null);
const Ctx = createContext<AppState | null>(null);

/** Trạng thái mực nước theo ngưỡng công trình. */
export function waterStatus(z: number, lv: Levels): { label: string; tone: "ok" | "warn" | "bad" } {
  if (z >= lv.dinh) return { label: "Vượt đỉnh đập", tone: "bad" };
  if (z >= lv.MNLTK) return { label: "Trên MNLTK", tone: "bad" };
  if (z >= lv.MNDBT) return { label: "Tràn xả", tone: "warn" };
  if (z <= lv.MNC) return { label: "Dưới MNC", tone: "warn" };
  return { label: "Bình thường", tone: "ok" };
}

export function AppProviders({
  children,
  levels,
  latest,
  conflicts,
  steps,
  initialWaterLevel,
}: {
  children: ReactNode;
  levels: Levels;
  latest: { date: string; mn: number } | null;
  conflicts: ConflictItem[];
  steps: PresentationStep[];
  initialWaterLevel: number;
}) {
  const router = useRouter();
  const [waterLevel, setWaterLevelRaw] = useState(initialWaterLevel);
  const [terrainYear, setTerrainYearRaw] = useState<TerrainYear>("2026");
  const [conflictOpen, setConflictOpen] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [step, setStep] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  /* Nạp lại mực nước + mốc địa hình đã lưu — chỉ sau khi mount để không lệch hydration. */
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("ht-wz");
      if (raw) {
        const v = Number(raw);
        if (Number.isFinite(v) && v >= levels.MNC - 5 && v <= levels.tcs + 1) {
          setWaterLevelRaw(v);
        }
      }
    } catch {
      /* localStorage bị chặn → dùng giá trị mặc định */
    }
    try {
      const y = window.localStorage.getItem("ht-year");
      if (y === "2023" || y === "2025" || y === "2026") setTerrainYearRaw(y);
    } catch {
      /* bỏ qua */
    }
  }, [levels.MNC, levels.tcs]);

  const setTerrainYear = useCallback((y: TerrainYear) => {
    setTerrainYearRaw(y);
    try {
      window.localStorage.setItem("ht-year", y);
    } catch {
      /* bỏ qua */
    }
  }, []);

  const setWaterLevel = useCallback((v: number) => {
    const clamped = Math.max(levels.MNC - 5, Math.min(levels.tcs + 1, v));
    setWaterLevelRaw(clamped);
    try {
      window.localStorage.setItem("ht-wz", String(clamped));
    } catch {
      /* bỏ qua */
    }
  }, [levels.MNC, levels.tcs]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  }, []);

  const goStep = useCallback(
    (n: number) => {
      const idx = Math.max(0, Math.min(steps.length - 1, n));
      setStep(idx);
      const target = steps[idx];
      if (!target) return;
      const href = presentationHref(target);
      if (target.action === "conflicts") setConflictOpen(true);
      router.push(href);
      if (target.action === "matrix") {
        window.setTimeout(() => {
          document.getElementById("matrix")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 500);
      }
    },
    [router, steps],
  );

  const startPresentation = useCallback(() => {
    setPresenting(true);
    setStep(0);
    const first = steps[0];
    if (!first) return;
    router.push(presentationHref(first));
  }, [router, steps]);

  const exitPresentation = useCallback(() => setPresenting(false), []);

  /* Điều khiển bằng bàn phím khi đang trình diễn. */
  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") {
        e.preventDefault();
        goStep(step + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goStep(step - 1);
      } else if (e.key === "Escape") {
        e.preventDefault();
        exitPresentation();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [presenting, step, goStep, exitPresentation]);

  const staticValue = useMemo<StaticState>(
    () => ({
      levels,
      latest,
      terrainYear,
      setTerrainYear,
      conflicts,
      conflictOpen,
      setConflictOpen,
      steps,
      presenting,
      step,
      startPresentation,
      exitPresentation,
      goStep,
      toast,
      showToast,
    }),
    [
      levels,
      latest,
      terrainYear,
      setTerrainYear,
      conflicts,
      conflictOpen,
      steps,
      presenting,
      step,
      startPresentation,
      exitPresentation,
      goStep,
      toast,
      showToast,
    ],
  );

  const liveValue = useMemo(
    () => ({ waterLevel, setWaterLevel }),
    [waterLevel, setWaterLevel],
  );

  const value = useMemo<AppState>(
    () => ({
      waterLevel,
      setWaterLevel,
      levels,
      latest,
      terrainYear,
      setTerrainYear,
      conflicts,
      conflictOpen,
      setConflictOpen,
      steps,
      presenting,
      step,
      startPresentation,
      exitPresentation,
      goStep,
      toast,
      showToast,
    }),
    [
      waterLevel,
      setWaterLevel,
      levels,
      latest,
      terrainYear,
      setTerrainYear,
      conflicts,
      conflictOpen,
      steps,
      presenting,
      step,
      startPresentation,
      exitPresentation,
      goStep,
      toast,
      showToast,
    ],
  );

  return (
    <StaticCtx.Provider value={staticValue}>
      <LiveCtx.Provider value={liveValue}>
        <Ctx.Provider value={value}>{children}</Ctx.Provider>
      </LiveCtx.Provider>
    </StaticCtx.Provider>
  );
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp phải dùng bên trong <AppProviders>");
  return v;
}

/**
 * Chỉ đăng ký phần trạng thái ổn định — dành cho trang nặng không phụ thuộc
 * mực nước tức thời (Điều hành, So sánh A/B, Dữ liệu, Sidebar…).
 */
export function useAppStatic(): StaticState {
  const v = useContext(StaticCtx);
  if (!v) throw new Error("useAppStatic phải dùng bên trong <AppProviders>");
  return v;
}
