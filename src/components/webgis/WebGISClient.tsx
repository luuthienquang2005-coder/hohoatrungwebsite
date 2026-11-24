"use client";

/** Vỏ bọc client cho bản đồ — Leaflet cần DOM nên không SSR. */

import dynamic from "next/dynamic";

const WebGISView = dynamic(() => import("./WebGISView").then((m) => m.WebGISView), {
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
          Đang nạp bản đồ WebGIS…
        </div>
        <p className="tiny muted" style={{ marginTop: 6 }}>
          Ảnh trực giao UAV · DEM · trục tim BIM · lớp vệ tinh
        </p>
      </div>
    </div>
  ),
});

export function WebGISClient() {
  return <WebGISView />;
}
