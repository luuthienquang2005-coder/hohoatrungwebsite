"use client";

/**
 * Vỏ bọc client cho trình xem 3D.
 *
 * Next 15 không cho `dynamic(..., { ssr: false })` trong Server Component,
 * nên tách ra một client component. Nhờ vậy Three.js chỉ được tải ở trình duyệt.
 */

import dynamic from "next/dynamic";

const Twin3DView = dynamic(() => import("./Twin3DView").then((m) => m.Twin3DView), {
  ssr: false,
  loading: () => (
    <div
      style={{
        height: "100%",
        minHeight: 480,
        display: "grid",
        placeItems: "center",
        background: "var(--canvas-deep)",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <div className="mono-label" style={{ color: "var(--accent-2)" }}>
          Đang nạp không gian 3D…
        </div>
        <p className="tiny muted" style={{ marginTop: 6 }}>
          Địa hình UAV 2023 · 2025 · 2026 · DEM thân đập · BIM Revit đầu mối
        </p>
      </div>
    </div>
  ),
});

export function Twin3DClient() {
  return <Twin3DView />;
}
