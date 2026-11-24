"use client";

/**
 * Khung 3D trực tiếp cho chế độ Ghép bản đồ (Split-Screen).
 *
 * Cùng một nguồn dữ liệu với /twin-3d (DEM thật + BIM Revit + mặt nước), nhưng
 * không HUD để dành chỗ cho bản đồ. Camera xoay bằng chuột; mỗi 250 ms phát
 * phương vị + tâm nhìn về WebGISView để vẽ lại nón quét FOV trên bản đồ 2D.
 * Mọi geometry/texture được dispose khi rời trang — không rò rỉ WebGL.
 */

import { useEffect, useRef, useState } from "react";
import type { Twin3DEngine as Engine } from "../twin3d/Twin3DEngine";
import { loadTerrainById } from "../twin3d/binary";

export interface SplitCamera {
  bearing: number;
  east: number;
  north: number;
}

export function SplitTwin3D({
  year,
  waterLevel,
  bearing,
  sectionK = null,
  onCamera,
  height = 300,
}: {
  year: string;
  waterLevel: number;
  /** Phương vị do thanh trượt bên ngoài đặt (đồng bộ 2 chiều). */
  bearing: number;
  /** Lý trình mặt cắt ngang đang mở ở WebGIS (K0+…), null = không cắt. */
  sectionK?: number | null;
  onCamera: (c: SplitCamera) => void;
  height?: number;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<Engine | null>(null);
  const camRef = useRef(onCamera);
  camRef.current = onCamera;
  const bearingRef = useRef(bearing);
  const lastBearingRef = useRef(-1);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);

  /* Thanh trượt bên ngoài → camera 3D. */
  useEffect(() => {
    bearingRef.current = bearing;
    const eng = engineRef.current;
    if (!eng) return;
    if (Math.abs(((eng.getBearing() - bearing + 540) % 360) - 180) > 1.5) {
      eng.setBearing(bearing);
    }
  }, [bearing]);

  /* Mực nước toàn cục → mặt nước 3D (đồng bộ với lớp ngập trên bản đồ). */
  useEffect(() => {
    engineRef.current?.setWaterLevel(waterLevel);
  }, [waterLevel]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    (async () => {
      try {
        const terrain = await loadTerrainById(year);
        if (cancelled) return;
        const metaRes = await fetch("/twin-data/bim/meta.json", { cache: "force-cache" });
        if (!metaRes.ok) throw new Error("Không tải được BIM");
        const bimMeta = await metaRes.json();
        const meshRes = await fetch("/twin-data/bim/Tong_the_CT.mesh.i16le.bin", { cache: "force-cache" });
        if (!meshRes.ok) throw new Error("Không tải được lưới BIM");
        const meshArr = await meshRes.arrayBuffer();
        if (cancelled) return;

        const { Twin3DEngine } = await import("../twin3d/Twin3DEngine");
        const eng = new Twin3DEngine(canvas, {
          onCamera: (c) => {
            // Chỉ phát khi phương vị thực sự đổi — tránh re-render bản đồ vô ích.
            if (Math.abs(c.bearing - lastBearingRef.current) < 0.8) return;
            lastBearingRef.current = c.bearing;
            camRef.current(c);
          },
        });
        engineRef.current = eng;
        eng.setBackdrop("/twin-data/terrain/2023.map.anh.webp");
        eng.setWaterLevel(waterLevel);
        eng.buildTerrain(terrain, 2);
        eng.buildBim(bimMeta, new Int16Array(meshArr));
        eng.setSurface("ortho");
        eng.flyTo("overview");
        eng.setBearing(bearingRef.current);
        if (sectionK != null) {
          const axis = eng.axisFor("dap", 32);
          const total = axis.length ? axis[axis.length - 1].k : 0;
          if (total > 0) {
            const station = Math.max(0.05, Math.min(0.95, sectionK / total));
            eng.setSection("ngang", station);
          }
        }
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
      const eng = engineRef.current;
      engineRef.current = null;
      try {
        eng?.dispose();
      } catch {
        /* bỏ qua */
      }
    };
    // Khởi tạo một lần; đổi mốc địa hình / mực nước xử lý bằng effect riêng.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Đồng bộ mặt cắt ngang đang mở bên bản đồ. */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    if (sectionK == null) {
      eng.setSection(null, 0.5);
      return;
    }
    const axis = eng.axisFor("dap", 32);
    const total = axis.length ? axis[axis.length - 1].k : 0;
    if (total > 0) eng.setSection("ngang", Math.max(0.05, Math.min(0.95, sectionK / total)));
  }, [sectionK, status, year]);

  /* Đổi mốc UAV → dựng lại lưới tại chỗ (không tạo thêm WebGL context). */
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng || status !== "ready") return;
    let cancelled = false;
    (async () => {
      try {
        const terrain = await loadTerrainById(year);
        if (cancelled) return;
        eng.buildTerrain(terrain, 2);
        eng.setWaterLevel(waterLevel);
        void eng.setSurface("ortho");
      } catch {
        /* giữ lưới cũ */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, status]);

  return (
    <div
      ref={hostRef}
      className="card glow-edge"
      style={{
        position: "relative",
        overflow: "hidden",
        padding: 0,
        flex: "1 1 0",
        minHeight: height,
        background: "var(--canvas-deep)",
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Khung 3D trực tiếp hồ Hòa Trung, mốc ${year}`}
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", touchAction: "none" }}
      />
      <div
        className="no-print"
        style={{
          position: "absolute",
          top: 9,
          left: 10,
          display: "flex",
          gap: 4,
          flexWrap: "wrap",
          pointerEvents: "none",
        }}
      >
        <span className="chip chip-info">3D TRỰC TIẾP</span>
        <span className="chip chip-neutral">UAV {year}</span>
        <span className="chip chip-neutral">BIM Revit</span>
      </div>
      <div
        className="no-print"
        style={{
          position: "absolute",
          left: 10,
          bottom: 9,
          right: 10,
          display: "flex",
          alignItems: "flex-end",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <div>
          <div className="mono-label" style={{ fontSize: 9, color: "rgba(241,245,249,.86)" }}>
            MẶT NƯỚC · ĐỒNG BỘ BẢN ĐỒ
          </div>
          <b className="num" style={{ fontSize: 24, color: "#e8f2f9", letterSpacing: "-0.02em" }}>
            {waterLevel.toFixed(2)} m
          </b>
        </div>
        <span style={{ flex: 1 }} />
        <span className="num tiny" style={{ color: "rgba(241,245,249,.86)" }}>
          kéo chuột để xoay · lăn để thu phóng
        </span>
      </div>
      {status !== "ready" && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            background: "color-mix(in srgb, var(--canvas-deep) 80%, transparent)",
          }}
        >
          <div className="mono-label" style={{ color: status === "error" ? "var(--bad)" : "var(--accent-2)" }}>
            {status === "error" ? `Không mở được 3D: ${error}` : "Đang dựng khung 3D trực tiếp…"}
          </div>
        </div>
      )}
    </div>
  );
}
