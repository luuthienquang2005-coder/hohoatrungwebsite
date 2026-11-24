"use client";

/**
 * Trang Giới thiệu & Tổng quan — "Spatial Hydro-Command Twin".
 *
 * Bố cục: Hero toàn cảnh (ảnh trực giao UAV thật) → 6 thẻ KPI động →
 * Trạm kiểm tra cao trình đập SVG + câu chuyện kỹ thuật → 3 hạng mục đầu mối
 * (nút bay camera 3D) → Kiến trúc bản sao số 4 tầng có luồng dữ liệu động →
 * Kiểm chứng độc lập → Bảng vị trí & thông số hồ.
 */

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Boxes,
  CalendarClock,
  Database,
  Droplets,
  Gauge,
  Layers,
  MapPin,
  Mountain,
  Ruler,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { useApp } from "@/components/layout/AppProviders";
import { HeroStage } from "./HeroStage";
import { DamSectionGauge } from "./DamSectionGauge";
import { Card, Chip, KpiTile, Note, Section } from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { fmt, fmtDateISO, fmtSigned } from "@/lib/format";
import type { CmsContent, LegacyGti } from "@/lib/data";
import { vol } from "@/lib/hydrology/interpolation";
import { ZFV } from "@/lib/hydrology/fixtures";

export interface OverviewProps {
  cms: CmsContent;
  volumes: { Vtb: number; Vh: number; Vc: number };
  catchment: number;
  surfaceAtMndbt: number;
  validation: Array<{ scenario: string; engine: number; published: number; verdict: string }>;
  counts: {
    dems: number;
    reservoirTerrains: number;
    damTerrains: number;
    terrainYears: string[];
    bimTriangles: number;
    bimElements: number;
    bimMeshes: number;
    bimGroups: number;
    webgisLayers: number;
    monitoringDays: number;
    docs: number;
    pages: number;
  };
  gti: LegacyGti | null;
}

export function OverviewView({
  cms,
  volumes,
  catchment,
  surfaceAtMndbt,
  validation,
  counts,
  gti,
}: OverviewProps) {
  const { waterLevel, setWaterLevel, levels, latest } = useApp();
  const volumeNow = vol(waterLevel, { zfv: ZFV }) / 1e6;
  const ho = gti?.ho;
  const tongquan = gti?.tongquan;

  const kpis = [
    {
      label: "Cao trình đỉnh đập",
      value: `+${fmt(levels.dinh, 2)}`,
      unit: "m",
      note: `Tường chắn sóng +${fmt(levels.tcs, 2)} m`,
      icon: <Mountain size={13} strokeWidth={1.8} />,
      tone: "warn" as const,
    },
    {
      label: "Dung tích toàn bộ",
      value: fmt(volumes.Vtb, 2),
      unit: "tr.m³",
      note: `Hữu ích ${fmt(volumes.Vh, 2)} · chết ${fmt(volumes.Vc, 2)}`,
      icon: <Droplets size={13} strokeWidth={1.8} />,
      tone: "info" as const,
    },
    {
      label: "MNDBT",
      value: `+${fmt(levels.MNDBT, 2)}`,
      unit: "m",
      note: `MNLTK +${fmt(levels.MNLTK, 2)} · MNPMF +${fmt(levels.MNPMF, 2)}`,
      icon: <Gauge size={13} strokeWidth={1.8} />,
      tone: "ok" as const,
    },
    {
      label: "Diện tích mặt hồ",
      value: fmt(surfaceAtMndbt, 2),
      unit: "km²",
      note: "Tại MNDBT (nội suy Z–F–V)",
      icon: <Waves size={13} strokeWidth={1.8} />,
      tone: "info" as const,
    },
    {
      label: "Chuỗi thực đo",
      value: counts.monitoringDays.toLocaleString("vi-VN"),
      unit: "ngày",
      note: "1990 → 2026 · 0 ngày thiếu (sheet Đồ thị)",
      icon: <CalendarClock size={13} strokeWidth={1.8} />,
      tone: "bim" as const,
    },
    {
      label: "Mốc địa hình UAV",
      value: String(counts.terrainYears.length),
      unit: "mốc",
      note: `${counts.terrainYears.join(" · ")} + DEM thân đập`,
      icon: <Boxes size={13} strokeWidth={1.8} />,
      tone: "ok" as const,
    },
  ];

  const headworks = cms.headworks;

  const layers = [
    {
      n: "Lớp 1",
      title: "Dữ liệu hồ sơ, UAV & BIM",
      body: `${counts.docs} tài liệu gốc (${counts.pages} trang) · ${counts.reservoirTerrains} lưới địa hình UAV (${counts.terrainYears.join("/")}) + ${counts.damTerrains} DEM thân đập · ${counts.bimElements.toLocaleString("vi-VN")} cấu kiện BIM / ${counts.bimMeshes} vật liệu · ${counts.monitoringDays.toLocaleString("vi-VN")} ngày mực nước.`,
      icon: Database,
      color: "var(--accent-ink)",
    },
    {
      n: "Lớp 2",
      title: "Mô hình toán thủy văn – thủy lực",
      body: "Nội suy Z–F–V, điều tiết lũ theo bước thời gian, tràn đỉnh rộng, cân bằng nước tháng P=85%, module tràn hai bậc. Đã đối chiếu 1:1 với động cơ gốc — sai lệch bằng 0.",
      icon: ShieldCheck,
      color: "var(--ok)",
    },
    {
      n: "Lớp 3",
      title: "Không gian số 3D & WebGIS",
      body: `Địa hình 3D UAV + BIM Revit đầu mối, ảnh trực giao thật, mặt nước động, dòng chảy tràn; bản đồ vệ tinh ${counts.webgisLayers} lớp dữ liệu với tọa độ VN-2000, đo chiều dài/diện tích, trắc dọc.`,
      icon: Layers,
      color: "var(--bim)",
    },
    {
      n: "Lớp 4",
      title: "Hỗ trợ ra quyết định có con người xác nhận",
      body: "Ma trận vận hành, so sánh kịch bản A/B, nhật ký quyết định lưu thật và bản tin CAP 1.2 ở chế độ diễn tập. Hệ thống không tự điều khiển công trình.",
      icon: ShieldCheck,
      color: "var(--warn)",
    },
  ];

  return (
    <>
      <HeroStage
        cms={cms}
        waterLevel={waterLevel}
        volume={volumeNow}
        latest={latest}
        days={counts.monitoringDays}
        terrainYears={counts.terrainYears}
        bimElements={counts.bimElements}
      />

      {/* ------------------------------ 6 thẻ KPI ------------------------------ */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(178px, 1fr))",
          gap: 11,
          marginTop: 18,
        }}
      >
        {kpis.map((k, i) => (
          <motion.div
            key={k.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.05 + i * 0.06, ease: [0.22, 1, 0.36, 1] }}
          >
            <KpiTile
              label={k.label}
              value={k.value}
              unit={k.unit}
              note={k.note}
              tone={k.tone}
              icon={k.icon}
              delay={i * 60}
            />
          </motion.div>
        ))}
      </div>

      {/* ------------------- Trạm kiểm tra cao trình + câu chuyện ------------------- */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, .75fr)",
          gap: 14,
          marginTop: 20,
          alignItems: "start",
        }}
        className="hero-grid"
      >
        <Card
          title="Trạm kiểm tra Cao trình Đập"
          subtitle="Kéo mực nước — mặt nước dâng, sóng chạy, tia xả tràn bật khi vượt +41,10 m"
          actions={
            <div style={{ display: "flex", gap: 5 }}>
              <Chip tone="info">Z–F–V thật</Chip>
              <Chip tone="neutral">Tương tác</Chip>
            </div>
          }
          glow
        >
          <DamSectionGauge waterLevel={waterLevel} setWaterLevel={setWaterLevel} levels={levels} />
        </Card>

        <div style={{ display: "grid", gap: 12 }}>
          <Card title="Vị trí & nhiệm vụ công trình">
            <dl style={{ margin: 0, display: "grid", gap: 7 }}>
              {(tongquan?.rows ?? []).slice(0, 8).map((r, i) => (
                <div
                  key={String(r[0]) + i}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 12,
                    alignItems: "baseline",
                    borderBottom: "1px solid var(--line-soft)",
                    paddingBottom: 5,
                  }}
                >
                  <dt className="muted" style={{ fontSize: 11.5, minWidth: 0 }}>
                    {String(r[0]).replace(/<[^>]+>/g, "")}
                  </dt>
                  <dd
                    style={{
                      margin: 0,
                      fontSize: 11.5,
                      fontWeight: 600,
                      textAlign: "right",
                      color: i === 0 ? "var(--accent-2)" : "var(--ink)",
                    }}
                  >
                    {String(r[1])}
                  </dd>
                </div>
              ))}
            </dl>
            <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 9 }}>
              <MapPin size={12} strokeWidth={1.8} color="var(--accent-2)" />
              <span className="tiny faint">
                VN-2000 / TM-3 107°45′ · EPSG:5899 · {fmt(catchment, 1)} km² lưu vực
              </span>
            </div>
          </Card>

          <Note tone="warn" label="Ranh giới trách nhiệm">
            {cms.homepage.disclaimer}
          </Note>
        </div>
      </section>

      {/* -------------------------- Thông số hồ chứa --------------------------- */}
      {ho && (
        <Section
          eyebrow="Hồ sơ cao trình"
          title="Thông số hồ chứa theo bản cập nhật"
          lead="Số liệu tác giả hiển thị trên giao diện gốc. Các chênh lệch so với báo cáo PDF được giữ nguyên và ghi trong Sổ mâu thuẫn (MT-02, MT-05)."
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: 11,
            }}
          >
            <Card title="Mực nước (m)" subtitle={ho.tieu_de} hud>
              <div style={{ display: "grid", gap: 8 }}>
                {ho.muc.map((m) => (
                  <div key={m[1]} style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 11.5 }}>{m[0]}</div>
                      <div className="tiny faint" style={{ fontSize: 10 }}>
                        {m[3]}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <b className="num" style={{ fontSize: 15, color: "var(--accent-2)" }}>
                        +{fmt(m[2], 2)}
                      </b>
                      <div
                        className="mono-label"
                        style={{ fontSize: 8.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                      >
                        {m[1]}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(74px, 1fr))",
                  gap: 8,
                  marginTop: 11,
                  paddingTop: 9,
                  borderTop: "1px solid var(--line)",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="mono-label" style={{ fontSize: 8.5 }}>ĐỈNH ĐẬP</div>
                  <b className="num" style={{ fontSize: 13 }}>+{fmt(ho.dinh_dap, 2)} m</b>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="mono-label" style={{ fontSize: 8.5 }}>TƯỜNG SÓNG</div>
                  <b className="num" style={{ fontSize: 13 }}>+{fmt(ho.tuong, 2)} m</b>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="mono-label" style={{ fontSize: 8.5 }}>NGƯỠNG CỐNG</div>
                  <b className="num" style={{ fontSize: 13 }}>+{fmt(ho.nguong_cong, 2)} m</b>
                </div>
              </div>
            </Card>

            <Card title="Dung tích" subtitle="10⁶ m³" hud>
              <div style={{ display: "grid", gap: 10 }}>
                {ho.dung_tich.map((d) => {
                  const v = Number(String(d[2]).replace(",", "."));
                  const max = Number(String(ho.dung_tich[0][2]).replace(",", ".")) || 1;
                  return (
                    <div key={d[1]}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                        <span style={{ fontSize: 11.5 }}>{d[0]}</span>
                        <b className="num" style={{ fontSize: 13 }}>
                          {d[2]} <span className="tiny faint">{d[3]}</span>
                        </b>
                      </div>
                      <div
                        style={{
                          height: 4,
                          borderRadius: 999,
                          background: "color-mix(in srgb, var(--ink) 8%, transparent)",
                          marginTop: 4,
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            height: "100%",
                            width: `${Math.max(3, Math.min(100, (v / max) * 100))}%`,
                            background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                          }}
                        />
                      </div>
                      <div className="tiny faint" style={{ fontSize: 10, marginTop: 2 }}>
                        {d[4]}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card title="Cân bằng nước tháng P=85%" subtitle="Động cơ gốc" hud>
              <div style={{ display: "grid", gap: 8 }}>
                <RowKV k="Dung tích toàn bộ" v={`${fmt(volumes.Vtb, 2)} tr.m³`} />
                <RowKV k="Dung tích hữu ích" v={`${fmt(volumes.Vh, 2)} tr.m³`} />
                <RowKV k="Dung tích chết" v={`${fmt(volumes.Vc, 2)} tr.m³`} />
                <RowKV k="Diện tích lưu vực" v={`${fmt(catchment, 2)} km²`} />
                <RowKV k="MNDBT" v={`+${fmt(levels.MNDBT, 2)} m`} />
              </div>
              <div className="tiny faint" style={{ marginTop: 9, lineHeight: 1.5 }}>
                Bảng Z–F–V được kiểm chứng độc lập tại Z=26,50 m và Z=41,10 m khớp Vc và Vtb.
              </div>
            </Card>
          </div>
        </Section>
      )}

      {/* ------------------------- Ba hạng mục đầu mối ------------------------ */}
      <Section
        eyebrow="Hạng mục công trình"
        title="Ba hạng mục đầu mối"
        lead="Mỗi thẻ mở thẳng tới đúng hạng mục trong không gian 3D BIM (solo nhóm + bay camera)."
        actions={
          <Link href="/twin-3d" className="btn btn-sm">
            Mở không gian 3D <ArrowUpRight size={12} strokeWidth={2} />
          </Link>
        }
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: 12,
          }}
          className="three-grid"
        >
          {(gti?.dau_moi?.cards ?? []).map((card, ci) => {
            const hw = headworks[ci];
            const specs = card.rows;
            return (
              <motion.div
                key={card.g}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.45, delay: ci * 0.07, ease: [0.22, 1, 0.36, 1] }}
              >
                <Card
                  title={
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                      <span
                        aria-hidden
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 2,
                          background: card.mau,
                          boxShadow: `0 0 10px ${card.mau}`,
                          display: "inline-block",
                        }}
                      />
                      {card.ten}
                    </span>
                  }
                  subtitle={card.phu}
                  style={{ height: "100%" }}
                >
                  <dl style={{ margin: "0 0 12px", display: "grid", gap: 6 }}>
                    {specs.map((s, si) => (
                      <div
                        key={String(s[0]) + si}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 10,
                          borderBottom: "1px solid var(--line-soft)",
                          paddingBottom: 4,
                        }}
                      >
                        <dt className="muted" style={{ fontSize: 11.5, minWidth: 0 }}>
                          {String(s[0]).replace(/<[^>]+>/g, "")}
                        </dt>
                        <dd
                          className="num"
                          style={{ margin: 0, fontSize: 11.5, fontWeight: 600, textAlign: "right", whiteSpace: "nowrap" }}
                        >
                          {String(s[2])}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Link href={`/twin-3d?focus=${hw?.focus ?? card.g}`} className="btn btn-sm btn-primary">
                      Bay camera 3D tới hạng mục
                      <ArrowUpRight size={12} strokeWidth={2.2} />
                    </Link>
                    {hw && (
                      <span className="tiny faint" style={{ flex: 1, minWidth: 80 }}>
                        {hw.source}
                      </span>
                    )}
                  </div>
                </Card>
              </motion.div>
            );
          })}
        </div>
      </Section>

      {/* ---------------------- Kiến trúc bản sao số 4 tầng --------------------- */}
      <Section
        eyebrow="Kiến trúc"
        title="Bốn tầng của bản sao số"
        lead="Từ hồ sơ gốc tới quyết định có con người xác nhận — mỗi tầng để lại dấu vết truy xuất."
      >
        <Card hud padding="6px 0">
          <div style={{ position: "relative", padding: "10px 16px" }}>
            {/* đường dữ liệu chạy dọc */}
            <svg
              aria-hidden
              width="2"
              height="100%"
              style={{ position: "absolute", left: 42, top: 0, opacity: 0.5 }}
            >
              <line
                x1="1"
                y1="0"
                x2="1"
                y2="100%"
                stroke="var(--accent)"
                strokeWidth="2"
                className="flow-dash"
              />
            </svg>
            <div style={{ display: "grid", gap: 10 }}>
              {layers.map((l, i) => {
                const Icon = l.icon;
                return (
                  <motion.div
                    key={l.n}
                    initial={{ opacity: 0, x: -10 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, margin: "-30px" }}
                    transition={{ duration: 0.4, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "auto 1fr auto",
                      gap: 14,
                      alignItems: "center",
                      border: "1px solid var(--line)",
                      borderRadius: 10,
                      padding: "11px 13px",
                      background: "color-mix(in srgb, var(--surface-solid) 48%, transparent)",
                      position: "relative",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 3,
                        minWidth: 56,
                      }}
                    >
                      <span
                        className="mono-label"
                        style={{ color: l.color, fontWeight: 700, fontSize: 9 }}
                      >
                        {l.n.toUpperCase()}
                      </span>
                      <span
                        style={{
                          display: "grid",
                          placeItems: "center",
                          width: 30,
                          height: 30,
                          borderRadius: 8,
                          border: `1px solid color-mix(in srgb, ${l.color} 40%, transparent)`,
                          background: `color-mix(in srgb, ${l.color} 12%, transparent)`,
                          color: l.color,
                        }}
                      >
                        <Icon size={15} strokeWidth={1.8} />
                      </span>
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <b style={{ fontSize: 13, letterSpacing: "-0.01em" }}>{l.title}</b>
                      <p style={{ margin: "3px 0 0", fontSize: 11.8, lineHeight: 1.55, color: "var(--muted)" }}>
                        {l.body}
                      </p>
                    </div>
                    <span
                      aria-hidden
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: l.color,
                        boxShadow: `0 0 12px ${l.color}`,
                      }}
                    />
                  </motion.div>
                );
              })}
            </div>
          </div>
        </Card>
      </Section>

      {/* ---------------------------- Kiểm chứng ------------------------------ */}
      <Section
        eyebrow="Kiểm chứng độc lập"
        title="Mô hình tái lập số công bố trong hồ sơ"
        lead="Chạy chính động cơ đã chuyển đổi với tham số phục dựng, rồi so với giá trị in trong báo cáo 2014."
        actions={<Chip tone="ok">Sai lệch 0,000</Chip>}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(212px, 1fr))",
            gap: 10,
          }}
        >
          {validation.map((v, i) => {
            const exact = Math.abs(v.engine - v.published) < 0.02;
            return (
              <motion.div
                key={v.scenario}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: i * 0.06 }}
                className="card"
                style={{ padding: "11px 13px" }}
              >
                <div className="mono-label" style={{ marginBottom: 6, fontSize: 9.5 }}>
                  {v.scenario}
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 7 }}>
                  <b className="num" style={{ fontSize: 20, color: exact ? "var(--ok)" : "var(--warn)" }}>
                    +<AnimatedNumber value={v.engine} format={(x) => fmt(x, 3)} />
                  </b>
                  <span className="tiny faint">m</span>
                </div>
                <div className="tiny faint" style={{ marginTop: 2 }}>
                  Công bố: <span className="num">+{fmt(v.published, 2)} m</span>
                </div>
                <div style={{ marginTop: 6 }}>
                  <Chip tone={exact ? "ok" : "warn"}>{v.verdict}</Chip>
                </div>
              </motion.div>
            );
          })}
        </div>
      </Section>

      {/* -------------------------- Kiểm kê tài nguyên ------------------------- */}
      <Section
        eyebrow="Kiểm kê tài nguyên số"
        title="Tài nguyên 3D · BIM · WebGIS đã bóc tách"
        lead="Toàn bộ tài nguyên nặng được tách khỏi trang chủ và tải lazy khi vào không gian 3D/GIS."
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(158px, 1fr))",
            gap: 10,
          }}
        >
          <CountTile icon={<Mountain size={14} />} label="Lưới địa hình" value={counts.reservoirTerrains} note={`Mốc ${counts.terrainYears.join(" · ")}`} />
          <CountTile icon={<Ruler size={14} />} label="DEM thân đập" value={counts.damTerrains} note="0,5 m/ô" />
          <CountTile icon={<Boxes size={14} />} label="Cấu kiện BIM" value={counts.bimElements} note={`${counts.bimMeshes} vật liệu`} />
          <CountTile icon={<Layers size={14} />} label="Tam giác BIM" value={counts.bimTriangles} note="Revit đầu mối" />
          <CountTile icon={<MapPin size={14} />} label="Lớp WebGIS" value={counts.webgisLayers} note="Vệ tinh · VN-2000" />
          <CountTile icon={<CalendarClock size={14} />} label="Ngày quan trắc" value={counts.monitoringDays} note="1990 → 2026" />
          <CountTile icon={<Database size={14} />} label="Tài liệu gốc" value={counts.docs} note={`${counts.pages} trang PDF`} />
          <CountTile icon={<ShieldCheck size={14} />} label="Mốc cao trình" value={levels.MNPMF} note="MNPMF (m)" isLevel />
        </div>
      </Section>

      <p className="tiny faint" style={{ marginTop: 18, lineHeight: 1.6 }}>
        Mực nước đo gần nhất:{" "}
        {latest ? (
          <>
            <b className="num" style={{ color: "var(--ink)" }}>{fmtSigned(latest.mn)} m</b> lúc 07h00 ngày{" "}
            {fmtDateISO(latest.date)}.
          </>
        ) : (
          "chưa có số liệu."
        )}{" "}
        Nguồn: hồ sơ BCATD 2014, BCCT, BCTNN, BLHC và sheet “Đồ thị” của file Excel 1990–2025. Hệ thống
        không tự động điều khiển cống/cửa van.
      </p>
    </>
  );
}

function RowKV({ k, v }: { k: string; v: string }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        gap: 10,
        borderBottom: "1px solid var(--line-soft)",
        paddingBottom: 4,
      }}
    >
      <span className="muted" style={{ fontSize: 11.5 }}>{k}</span>
      <b className="num" style={{ fontSize: 12 }}>{v}</b>
    </div>
  );
}

function CountTile({
  icon,
  label,
  value,
  note,
  isLevel,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  note: string;
  isLevel?: boolean;
}) {
  return (
    <div
      className="card"
      style={{ padding: "11px 12px", display: "flex", flexDirection: "column", gap: 2 }}
    >
      <div className="mono-label" style={{ fontSize: 9, display: "flex", alignItems: "center", gap: 5 }}>
        <span style={{ color: "var(--accent-2)" }}>{icon}</span>
        {label}
      </div>
      <b className="num" style={{ fontSize: 20, letterSpacing: "-0.02em" }}>
        {isLevel ? `+${fmt(value, 2)}` : value.toLocaleString("vi-VN")}
      </b>
      <span className="tiny faint" style={{ fontSize: 10 }}>{note}</span>
    </div>
  );
}
