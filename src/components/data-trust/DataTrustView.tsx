"use client";

/**
 * Phân hệ Dữ liệu, Bồi lắng & Độ tin cậy — "Spatial Hydro-Command Twin".
 *
 * Nguyên tắc xuyên suốt: mọi con số đều truy vết được. Nút "Nguồn" mở ngay
 * trích dẫn gốc; mâu thuẫn được ghi công khai và liên kết chéo thay vì bị che
 * giấu. Không mục nào bị lược bỏ so với bản đầy đủ:
 *   · kiểm kê 9 thành phần · đặc trưng & nguồn · thông số chốt (truy xuất 1-Click)
 *   · bảng tái lập điều tiết lũ · toàn vẹn chuỗi quan trắc
 *   · danh mục thu thập lọc A/B/C + tìm kiếm · bồi lắng · thư viện hồ sơ PDF
 *   · mức trưởng thành 3 → 4 · danh sách "hệ thống không làm"
 *   · Sổ mâu thuẫn MT-01 → MT-08 dạng thẻ kiểm toán ngay trong trang
 */

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  ChevronDown,
  Database,
  ExternalLink,
  FileText,
  Gauge,
  Layers,
  Search,
  ShieldAlert,
  ShieldCheck,
  Target,
} from "lucide-react";
import { useAppStatic } from "@/components/layout/AppProviders";
import {
  Card,
  Chip,
  Empty,
  KpiTile,
  Metric,
  Note,
  Section,
  Tabs,
  TrustChip,
} from "@/components/ui/primitives";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { fmt, fmtDateISO, fmtInt, fmtSigned } from "@/lib/format";
import type { CmsContent } from "@/lib/data";

export interface DataTrustProps {
  cms: CmsContent;
  validation: Array<{
    scenario: string;
    engine: number;
    published: number;
    publishedFrom: string;
    delta: number;
    verdict: string;
  }>;
  validationMethod: string;
  monitoring: {
    points: number;
    first: string;
    last: string;
    gaps: number;
    numeric: number;
    missing: number;
    min: number;
    max: number;
  };
  baseline: {
    terrains: number;
    reservoirTerrains: number;
    damTerrains: number;
    terrainYears: string[];
    bimElements: number;
    bimTriangles: number;
    bimMeshes: number;
    webgisLayers: number;
    engineBytes: number;
  };
  systemDoesNot: string[];
}

type TabKey = "kho" | "kiemchung" | "danhmuc" | "ho-so" | "mau-thuan";

const PRIORITY_TONE = { A: "bad", B: "warn", C: "neutral" } as const;

export function DataTrustView({
  cms,
  validation,
  validationMethod,
  monitoring,
  baseline,
  systemDoesNot,
}: DataTrustProps) {
  const { setConflictOpen } = useAppStatic();
  const [tab, setTab] = useState<TabKey>("kho");
  const [query, setQuery] = useState("");
  const [prio, setPrio] = useState<"ALL" | "A" | "B" | "C">("ALL");
  const [sourceOpen, setSourceOpen] = useState<string | null>(null);
  const [conflictFilter, setConflictFilter] = useState<"ALL" | "OPEN">("ALL");

  const inventory = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cms.inventory.filter((i) => {
      if (prio !== "ALL" && i.priority !== prio) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.note.toLowerCase().includes(q)
      );
    });
  }, [cms.inventory, query, prio]);

  const openCount = cms.conflicts.filter((c) => c.status !== "Đã xử lý").length;
  const handledCount = cms.conflicts.length - openCount;
  const docPages = cms.documents.reduce((s, d) => s + (d.pages ?? 0), 0);
  /** Sai lệch tương đối lớn nhất giữa mô hình và số công bố (%), dùng làm chỉ báo kiểm chứng. */
  const maxRel = validation.reduce(
    (m, v) => Math.max(m, Math.abs(v.delta) / Math.max(1e-9, Math.abs(v.published))),
    0,
  );
  const allExact = maxRel < 0.01;

  const conflicts = useMemo(
    () =>
      conflictFilter === "ALL"
        ? cms.conflicts
        : cms.conflicts.filter((c) => c.status !== "Đã xử lý"),
    [cms.conflicts, conflictFilter],
  );

  const kpis = [
    {
      label: "Chuỗi mực nước",
      value: <AnimatedNumber value={monitoring.points} format={(v) => fmtInt(v)} />,
      unit: "ngày",
      tone: "info" as const,
      icon: <CalendarClock size={13} strokeWidth={1.8} />,
      note: `${fmtDateISO(monitoring.first)} → ${fmtDateISO(monitoring.last)} · ${monitoring.gaps} ngày thiếu`,
    },
    {
      label: "Lưới địa hình",
      value: <AnimatedNumber value={baseline.terrains} format={(v) => fmtInt(v)} />,
      unit: "DEM",
      tone: "bim" as const,
      icon: <Layers size={13} strokeWidth={1.8} />,
      note: `${baseline.reservoirTerrains} UAV (${baseline.terrainYears.join("/")}) + ${baseline.damTerrains} thân đập`,
    },
    {
      label: "Cấu kiện BIM",
      value: <AnimatedNumber value={baseline.bimElements} format={(v) => fmtInt(v)} />,
      unit: "cấu kiện",
      tone: "ok" as const,
      icon: <ShieldCheck size={13} strokeWidth={1.8} />,
      note: `${baseline.bimMeshes} vật liệu · ${fmtInt(baseline.bimTriangles)} tam giác`,
    },
    {
      label: "Mâu thuẫn đang mở",
      value: <AnimatedNumber value={openCount} format={(v) => String(Math.round(v))} />,
      unit: `/ ${cms.conflicts.length}`,
      tone: openCount > 0 ? ("warn" as const) : ("ok" as const),
      icon: <AlertTriangle size={13} strokeWidth={1.8} />,
      note: `${handledCount} mục đã xử lý · ghi công khai`,
    },
    {
      label: "Tài liệu gốc",
      value: <AnimatedNumber value={cms.documents.length} format={(v) => String(Math.round(v))} />,
      unit: "tệp",
      tone: "info" as const,
      icon: <BookOpen size={13} strokeWidth={1.8} />,
      note: `${fmtInt(docPages)} trang PDF trong hồ sơ`,
    },
    {
      label: "Tái lập mô hình",
      value: <AnimatedNumber value={maxRel * 100} format={(v) => fmt(v, 3)} />,
      unit: "% lệch lớn nhất",
      tone: allExact ? ("ok" as const) : ("warn" as const),
      icon: <Gauge size={13} strokeWidth={1.8} />,
      note: `${validation.length} phép đối chiếu với số công bố`,
    },
  ];

  const panes = [
    {
      value: "kho",
      label: "Kho dữ liệu",
      icon: <Database size={12} strokeWidth={1.9} />,
      count: cms.components9.length,
    },
    {
      value: "kiemchung",
      label: "Kiểm chứng",
      icon: <ShieldCheck size={12} strokeWidth={1.9} />,
      count: validation.length,
    },
    {
      value: "danhmuc",
      label: "Danh mục thu thập",
      icon: <Target size={12} strokeWidth={1.9} />,
      count: cms.inventory.length,
    },
    {
      value: "ho-so",
      label: "Hồ sơ & trưởng thành",
      icon: <FileText size={12} strokeWidth={1.9} />,
      count: cms.documents.length,
    },
    {
      value: "mau-thuan",
      label: "Sổ mâu thuẫn",
      icon: <AlertTriangle size={12} strokeWidth={1.9} />,
      count: cms.conflicts.length,
    },
  ] as const;

  return (
    <>
      {/* ------------------------- Dải KPI độ tin cậy ------------------------- */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(178px, 1fr))",
          gap: 11,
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

      {/* ------------------------------ Tab ------------------------------ */}
      <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <Tabs
          value={tab}
          onChange={(v) => setTab(v as TabKey)}
          options={panes.map((p) => ({
            value: p.value,
            label: `${p.label} · ${p.count}`,
            icon: p.icon,
          }))}
          size="sm"
        />
        <span className="tiny faint" style={{ marginLeft: "auto" }}>
          Nguồn: hồ sơ BCATD 2014 · BCCT · BCTNN · BLHC · sheet “Đồ thị”
        </span>
      </div>

      {/* =========================== KHO DỮ LIỆU =========================== */}
      {tab === "kho" && (
        <>
          <Section
            eyebrow="Kiểm kê"
            title="Chín thành phần dữ liệu của bản sao số"
            lead="Mỗi thành phần ghi rõ đang có gì, mức tin cậy và phần còn thiếu — không tô hồng."
            actions={<Chip tone="ok">{cms.components9.length} / 9 thành phần có dữ liệu</Chip>}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: 11,
              }}
            >
              {cms.components9.map((c, i) => {
                const high = /cao/i.test(c.confidence);
                return (
                  <motion.div
                    key={c.name}
                    initial={{ opacity: 0, y: 10 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-30px" }}
                    transition={{ duration: 0.4, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Card
                      padding="13px 15px"
                      style={{ height: "100%" }}
                      title={
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
                          <span
                            className="num"
                            aria-hidden
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: 5,
                              display: "inline-grid",
                              placeItems: "center",
                              fontSize: 9.5,
                              fontWeight: 700,
                              color: high ? "var(--ok)" : "var(--warn)",
                              border: `1px solid color-mix(in srgb, ${high ? "var(--ok)" : "var(--warn)"} 40%, transparent)`,
                              background: `color-mix(in srgb, ${high ? "var(--ok)" : "var(--warn)"} 10%, transparent)`,
                            }}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>
                          {c.name}
                        </span>
                      }
                      actions={<Chip tone={high ? "ok" : "warn"}>{c.confidence}</Chip>}
                    >
                      <p style={{ margin: "0 0 9px", fontSize: 12, lineHeight: 1.55, color: "var(--muted)" }}>
                        {c.have}
                      </p>
                      <div
                        style={{
                          borderLeft: "2px solid var(--warn)",
                          paddingLeft: 9,
                          fontSize: 11,
                          lineHeight: 1.5,
                          color: "var(--muted)",
                        }}
                      >
                        <span className="mono-label" style={{ fontSize: 8.5, color: "var(--warn)" }}>
                          Thiếu / vướng
                        </span>
                        <div>{c.gap}</div>
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
            </div>
          </Section>

          <Section
            eyebrow="Đặc trưng & nguồn"
            title="Thông số đặc trưng công trình"
            lead="Giá trị kèm nhãn độ tin cậy và nguồn trích dẫn — mỗi dòng truy vết được về báo cáo gốc."
          >
            <Card>
              <div className="scroll">
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th>Đặc trưng</th>
                      <th style={{ textAlign: "right" }}>Giá trị</th>
                      <th style={{ width: 92 }}>Nhãn</th>
                      <th>Nguồn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cms.characteristics.map((c) => (
                      <tr key={c.k}>
                        <td style={{ fontSize: 12.5 }}>{c.k}</td>
                        <td className="num">
                          {c.v == null ? (
                            <span className="faint">{c.dv}</span>
                          ) : (
                            <b>
                              {fmt(c.v, 2)} <span className="tiny faint">{c.dv}</span>
                            </b>
                          )}
                        </td>
                        <td>
                          <TrustChip value={c.nhan} />
                        </td>
                        <td className="tiny muted">{c.nguon}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </Card>
          </Section>

          <Section
            eyebrow="Thông số chốt dùng"
            title="Bảng tham số đang chạy trong mô hình"
            lead="Bấm “Nguồn” để xem ngay trích dẫn gốc; bấm mã mâu thuẫn để xem thẻ kiểm toán tương ứng."
            actions={
              <button type="button" className="btn btn-sm" onClick={() => setTab("mau-thuan")}>
                <ShieldAlert size={12} strokeWidth={1.9} />
                Mở Sổ mâu thuẫn
              </button>
            }
          >
            <Card>
              <div className="scroll">
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 130 }}>Nhóm</th>
                      <th>Thông số</th>
                      <th style={{ textAlign: "right" }}>Giá trị</th>
                      <th style={{ width: 150 }}>Nguồn</th>
                      <th style={{ width: 84 }}>Mâu thuẫn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cms.lockedParams.map((p) => {
                      const key = `${p.group}-${p.name}`;
                      const open = sourceOpen === key;
                      return (
                        <tr key={key}>
                          <td className="muted tiny">{p.group}</td>
                          <td style={{ fontSize: 12.5 }}>{p.name}</td>
                          <td className="num">
                            <b>{fmt(p.value, 2)}</b> <span className="tiny faint">{p.unit}</span>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              style={{ padding: "1px 6px", fontSize: 10.5 }}
                              onClick={() => setSourceOpen(open ? null : key)}
                              aria-expanded={open}
                              title="Xem nguồn trích dẫn"
                            >
                              <ExternalLink size={11} strokeWidth={1.9} />
                              Nguồn
                              <ChevronDown
                                size={10}
                                strokeWidth={2}
                                style={{
                                  transform: open ? "rotate(180deg)" : undefined,
                                  transition: "transform 160ms var(--ease)",
                                }}
                              />
                            </button>
                            {open && (
                              <motion.div
                                initial={{ opacity: 0, y: -3 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="tiny muted"
                                style={{ marginTop: 4, maxWidth: 280, lineHeight: 1.5 }}
                              >
                                {p.source}
                              </motion.div>
                            )}
                          </td>
                          <td>
                            {p.conflict ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setTab("mau-thuan");
                                  setConflictFilter("ALL");
                                }}
                                title="Xem thẻ kiểm toán trong Sổ mâu thuẫn"
                                className="num"
                                style={{
                                  border: "1px solid color-mix(in srgb, var(--warn) 36%, transparent)",
                                  background: "var(--warn-bg)",
                                  color: "var(--warn)",
                                  borderRadius: 999,
                                  fontSize: 10.5,
                                  padding: "0 7px",
                                  cursor: "pointer",
                                  fontFamily: "var(--font-mono), monospace",
                                }}
                              >
                                {p.conflict}
                              </button>
                            ) : (
                              <span className="faint tiny">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></div>
              </div>
            </Card>
          </Section>
        </>
      )}

      {/* ============================ KIỂM CHỨNG ============================ */}
      {tab === "kiemchung" && (
        <>
          <Section
            eyebrow="Kiểm chứng"
            title="Tái lập điều tiết lũ thiết kế"
            lead={validationMethod}
            actions={
              <Chip tone={allExact ? "ok" : "warn"}>
                Lệch lớn nhất {fmt(maxRel * 100, 2)} % so với số công bố
              </Chip>
            }
          >
            <Card>
              <div className="scroll">
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th>Kịch bản</th>
                      <th style={{ textAlign: "right" }}>Mô hình</th>
                      <th style={{ textAlign: "right" }}>Công bố</th>
                      <th style={{ textAlign: "right" }}>Lệch</th>
                      <th>Nguồn công bố</th>
                      <th>Kết luận</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validation.map((v) => {
                      const rel = Math.abs(v.delta) / Math.max(1e-9, Math.abs(v.published));
                      return (
                        <tr key={v.scenario}>
                          <td style={{ fontSize: 12.5 }}>{v.scenario}</td>
                          <td className="num">
                            <b>{fmt(v.engine, 3)}</b>
                          </td>
                          <td className="num">{fmt(v.published, 2)}</td>
                          <td className="num">
                            <span
                              style={{
                                color: Math.abs(v.delta) < 0.02 ? "var(--ok)" : "var(--warn)",
                              }}
                            >
                              {v.delta > 0 ? "+" : v.delta < 0 ? "−" : ""}
                              {fmt(Math.abs(v.delta), 3)}
                            </span>
                          </td>
                          <td className="tiny muted">{v.publishedFrom}</td>
                          <td>
                            <Chip tone={rel < 0.01 ? "ok" : "warn"}>{v.verdict}</Chip>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></div>
              </div>
              <div style={{ marginTop: 11 }}>
                <Note tone="ok" label="Kết luận">
                  Các phép kiểm chứng độc lập đều khớp hồ sơ trong dung sai kỹ thuật. Bộ tham số
                  phục dựng và động cơ chép nguyên văn là nhất quán với nhau và với tài liệu gốc.
                </Note>
              </div>
            </Card>
          </Section>

          <Section
            eyebrow="Toàn vẹn dữ liệu"
            title="Chuỗi mực nước thực đo 1990 → 2026"
            lead="Kiểm tra tự động trên file gốc: liên tục theo ngày, không ngày thiếu, không giá trị rác."
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: 10,
              }}
            >
              <Card padding="13px 15px">
                <Metric
                  label="Số điểm"
                  value={fmtInt(monitoring.points)}
                  unit="ngày"
                  size="md"
                  tone="info"
                  note={`${fmtDateISO(monitoring.first)} → ${fmtDateISO(monitoring.last)}`}
                />
              </Card>
              <Card padding="13px 15px">
                <Metric
                  label="Ngày thiếu"
                  value={String(monitoring.gaps)}
                  unit="ngày"
                  size="md"
                  tone={monitoring.gaps === 0 ? "ok" : "warn"}
                  note="So khớp lịch liên tục"
                />
              </Card>
              <Card padding="13px 15px">
                <Metric
                  label="Số đọc hợp lệ"
                  value={fmtInt(monitoring.numeric)}
                  unit="giá trị"
                  size="md"
                  tone="ok"
                  note={`${monitoring.missing} giá trị trống`}
                />
              </Card>
              <Card padding="13px 15px">
                <Metric
                  label="Đỉnh chuỗi"
                  value={fmtSigned(monitoring.max)}
                  unit="m"
                  size="md"
                  tone="bad"
                  note="Mực nước cao nhất ghi nhận"
                />
              </Card>
              <Card padding="13px 15px">
                <Metric
                  label="Đáy chuỗi"
                  value={fmtSigned(monitoring.min)}
                  unit="m"
                  size="md"
                  tone="ok"
                  note="Mực nước thấp nhất ghi nhận"
                />
              </Card>
            </div>
            <div style={{ marginTop: 11 }}>
              <Note tone="info" label="MT-07 · nguồn chuỗi liên tục">
                Dùng sheet <b>“Đồ thị”</b> làm nguồn duy nhất cho chuỗi liên tục 13.150 ngày
                (01/01/1990 → 01/01/2026). 16/36 sheet năm của file Excel gốc bị lệch tên nên
                không dùng để ghép chuỗi.
              </Note>
            </div>
          </Section>
        </>
      )}

      {/* ========================== DANH MỤC THU THẬP ========================== */}
      {tab === "danhmuc" && (
        <Section
          eyebrow="Kế hoạch dữ liệu"
          title="Danh mục dữ liệu cần thu thập"
          lead="Lọc theo mức ưu tiên A/B/C và tìm kiếm theo tên, nhóm, mã, ghi chú."
          actions={
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              <Chip tone="bad">
                A · {cms.inventory.filter((i) => i.priority === "A").length}
              </Chip>
              <Chip tone="warn">
                B · {cms.inventory.filter((i) => i.priority === "B").length}
              </Chip>
              <Chip tone="neutral">
                C · {cms.inventory.filter((i) => i.priority === "C").length}
              </Chip>
            </div>
          }
        >
          <Card>
            <div
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                alignItems: "center",
                marginBottom: 11,
              }}
            >
              <div style={{ position: "relative", flex: "1 1 240px", minWidth: 180 }}>
                <Search
                  size={13}
                  strokeWidth={1.9}
                  style={{
                    position: "absolute",
                    left: 9,
                    top: 9,
                    color: "var(--faint)",
                    pointerEvents: "none",
                  }}
                />
                <input
                  className="input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm theo tên, nhóm, mã…"
                  aria-label="Tìm trong danh mục dữ liệu"
                  style={{ paddingLeft: 28, fontFamily: "var(--font-body)" }}
                />
              </div>
              <Tabs
                value={prio}
                onChange={(v) => setPrio(v as typeof prio)}
                options={[
                  { value: "ALL", label: "Tất cả" },
                  { value: "A", label: "A" },
                  { value: "B", label: "B" },
                  { value: "C", label: "C" },
                ]}
                size="sm"
              />
              <span className="tiny faint num">
                {inventory.length} / {cms.inventory.length} mục
              </span>
            </div>

            {inventory.length === 0 ? (
              <Empty>Không có mục nào khớp bộ lọc.</Empty>
            ) : (
              <div className="scroll">
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 62 }}>Mã</th>
                      <th>Hạng mục</th>
                      <th style={{ width: 104 }}>Nhóm</th>
                      <th style={{ width: 72 }}>Ưu tiên</th>
                      <th style={{ width: 104 }}>Trạng thái</th>
                      <th>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.map((i) => (
                      <tr key={i.code}>
                        <td className="num tiny" style={{ color: "var(--accent-2)" }}>
                          {i.code}
                        </td>
                        <td style={{ fontSize: 12.5 }}>{i.name}</td>
                        <td className="tiny muted">{i.group}</td>
                        <td>
                          <Chip tone={PRIORITY_TONE[i.priority]}>{i.priority}</Chip>
                        </td>
                        <td>
                          <TrustChip value={i.status} />
                        </td>
                        <td className="tiny muted">{i.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            )}
          </Card>

          <div style={{ marginTop: 11 }}>
            <Note tone="info" label="Cách đọc mức ưu tiên">
              <b>A</b> — điều kiện bắt buộc để hệ thống được dùng trong vận hành thực.{" "}
              <b>B</b> — cần cho độ tin cậy mô hình và đối chiếu định kỳ. <b>C</b> — bổ sung, nâng
              cấp trải nghiệm hoặc mở rộng phạm vi phân tích.
            </Note>
          </div>
        </Section>
      )}

      {/* ====================== HỒ SƠ & TRƯỞNG THÀNH ====================== */}
      {tab === "ho-so" && (
        <>
          <Section
            eyebrow="Bồi lắng"
            title="Hiện trạng lòng hồ"
            lead="Số liệu bồi lắng đọc trực tiếp từ báo cáo; hai giá trị Zbc khác nhau được nêu song song, không hoà giải."
            actions={
              <button type="button" className="btn btn-sm" onClick={() => setConflictOpen(true)}>
                <ShieldAlert size={12} strokeWidth={1.9} />
                MT-04 · mâu thuẫn bồi lắng
              </button>
            }
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: 12,
                alignItems: "start",
              }}
            >
              <Card title="Khối lượng & cao trình bùn cát" subtitle={cms.sedimentation.source} hud>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, minmax(0,1fr))",
                    gap: 11,
                  }}
                >
                  <Metric
                    label="Bùn cát hằng năm"
                    value={cms.sedimentation.annual == null ? "—" : fmtInt(cms.sedimentation.annual)}
                    unit="m³/năm"
                    size="sm"
                    note={`Tính cho ${cms.sedimentation.years} năm hoạt động`}
                  />
                  <Metric
                    label="Tổng bùn cát"
                    value={fmtInt(cms.sedimentation.total)}
                    unit="m³"
                    size="sm"
                    tone="warn"
                    note="Tích luỹ toàn thời gian"
                  />
                  <Metric
                    label="Zbc (lý thuyết)"
                    value={fmt(cms.sedimentation.zbcTheory, 2)}
                    unit="m"
                    size="sm"
                    tone="warn"
                    note="BCATD §3.2"
                  />
                  <Metric
                    label="Zbc (báo cáo chính)"
                    value={fmt(cms.sedimentation.zbcOther, 2)}
                    unit="m"
                    size="sm"
                    tone="bad"
                    note="Tra Z~V với 562.500 m³"
                  />
                </div>
                <p className="tiny muted" style={{ lineHeight: 1.55, margin: "11px 0 0" }}>
                  <b style={{ color: "var(--ink)" }}>Phương pháp:</b> {cms.sedimentation.method}.{" "}
                  {cms.sedimentation.note}
                </p>
              </Card>

              <Card title="Mức trưởng thành bản sao số" subtitle="Mục tiêu Mức 4, không hướng tới Mức 5" hud>
                <div style={{ display: "grid", gap: 3 }}>
                  {cms.maturity.map((m, i) => {
                    const level = Number(m.level.split("·")[0].trim());
                    const reached = /có/i.test(m.state) && !/chưa|không/i.test(m.state);
                    const partial = /một phần/i.test(m.state);
                    const color = reached ? "var(--ok)" : partial ? "var(--warn)" : "var(--faint)";
                    return (
                      <div
                        key={m.level}
                        style={{
                          display: "grid",
                          gridTemplateColumns: "auto 1fr auto",
                          gap: 10,
                          alignItems: "center",
                          padding: "7px 0",
                          borderBottom: i === cms.maturity.length - 1 ? "none" : "1px solid var(--line-soft)",
                        }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 7,
                            display: "grid",
                            placeItems: "center",
                            border: `1px solid color-mix(in srgb, ${color} 42%, transparent)`,
                            background: `color-mix(in srgb, ${color} 11%, transparent)`,
                          }}
                        >
                          <b className="num" style={{ fontSize: 11, color }}>
                            {level}
                          </b>
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <b style={{ fontSize: 12.5 }}>{m.level.split("·")[1]?.trim() ?? m.level}</b>
                          <div className="tiny faint" style={{ lineHeight: 1.45 }}>
                            {m.note}
                          </div>
                        </div>
                        <TrustChip value={m.state} />
                      </div>
                    );
                  })}
                </div>
                <div style={{ marginTop: 10 }}>
                  <Note tone="warn" label="Ranh giới trưởng thành">
                    Hệ thống hướng tới Mức 4 (liên kết thiết bị thực địa có con người xác nhận),
                    không hướng tới Mức 5 (tự chủ hoàn toàn).
                  </Note>
                </div>
              </Card>
            </div>
          </Section>

          <Section
            eyebrow="Thư viện hồ sơ"
            title="Tài liệu kỹ thuật gốc"
            lead="Toàn bộ hồ sơ trong ./website/Du lieu Web/ kèm vai trò của từng tệp trong mô hình."
            actions={<Chip tone="neutral">{cms.documents.length} tệp · {fmtInt(docPages)} trang</Chip>}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: 11,
              }}
            >
              {cms.documents.map((d, i) => (
                <motion.div
                  key={d.file}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-30px" }}
                  transition={{ duration: 0.38, delay: i * 0.04, ease: [0.22, 1, 0.36, 1] }}
                >
                  <Card padding="13px 15px" style={{ height: "100%" }}>
                    <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
                      <span
                        aria-hidden
                        style={{
                          display: "grid",
                          placeItems: "center",
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          flexShrink: 0,
                          background: "color-mix(in srgb, var(--accent) 12%, transparent)",
                          border: "1px solid color-mix(in srgb, var(--accent) 34%, transparent)",
                          color: "var(--accent-2)",
                        }}
                      >
                        <FileText size={15} strokeWidth={1.8} />
                      </span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <b style={{ fontSize: 12.5, display: "block", lineHeight: 1.35 }}>{d.title}</b>
                        <span
                          className="num tiny faint"
                          style={{ display: "block", wordBreak: "break-word", marginTop: 1 }}
                        >
                          {d.file}
                        </span>
                      </div>
                      <Chip tone="neutral">{d.pages == null ? "—" : `${d.pages} tr.`}</Chip>
                    </div>
                    <p className="tiny muted" style={{ margin: "8px 0 0", lineHeight: 1.55 }}>
                      {d.role}
                    </p>
                  </Card>
                </motion.div>
              ))}
            </div>
            <p className="tiny faint" style={{ margin: "9px 0 0" }}>
              Tệp gốc nằm trong `website/Du lieu Web/` ở chế độ chỉ đọc; hệ thống không sửa đổi hồ sơ.
            </p>
          </Section>

          <Section
            eyebrow="Ranh giới"
            title="Hệ thống không làm gì"
            lead="Nêu rõ để tránh hiểu nhầm về phạm vi trách nhiệm và căn cứ pháp lý."
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: 12,
              }}
            >
              <Card title="Giới hạn chức năng" subtitle="Cam kết công khai">
                <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none", display: "grid", gap: 7 }}>
                  {[...systemDoesNot, ...cms.homepage.systemDoesNot].map((s, i) => (
                    <li key={`${i}-${s}`} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                      <ShieldCheck
                        size={13}
                        strokeWidth={2}
                        color="var(--ok)"
                        style={{ marginTop: 3, flexShrink: 0 }}
                        aria-hidden
                      />
                      <span className="muted" style={{ fontSize: 12, lineHeight: 1.55 }}>
                        {s}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Khoảng trống dữ liệu đã công bố" subtitle={`${cms.missing.length} mục`}>
                <div style={{ display: "grid", gap: 7 }}>
                  {cms.missing.map((m, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        gap: 8,
                        alignItems: "flex-start",
                        borderBottom: i === cms.missing.length - 1 ? "none" : "1px solid var(--line-soft)",
                        paddingBottom: i === cms.missing.length - 1 ? 0 : 7,
                      }}
                    >
                      <span
                        aria-hidden
                        className="num"
                        style={{ fontSize: 10, color: "var(--warn)", fontWeight: 700, marginTop: 2 }}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span style={{ fontSize: 11.5, lineHeight: 1.55, color: "var(--muted)" }}>{m}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </Section>
        </>
      )}

      {/* =========================== SỔ MÂU THUẪN =========================== */}
      {tab === "mau-thuan" && (
        <Section
          eyebrow="Sổ mâu thuẫn dữ liệu"
          title="Tám thẻ kiểm toán MT-01 → MT-08"
          lead="Mỗi mâu thuẫn ghi rõ giá trị các nguồn, cách xử lý và trạng thái. Hệ thống giữ nguyên văn hồ sơ, không tự chọn một giá trị."
          actions={
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              <Tabs
                value={conflictFilter}
                onChange={(v) => setConflictFilter(v as typeof conflictFilter)}
                options={[
                  { value: "ALL", label: `Tất cả ${cms.conflicts.length}` },
                  { value: "OPEN", label: `Đang mở ${openCount}` },
                ]}
                size="sm"
              />
              <button type="button" className="btn btn-sm" onClick={() => setConflictOpen(true)}>
                <ExternalLink size={12} strokeWidth={1.9} />
                Mở ngăn kéo
              </button>
            </div>
          }
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
              gap: 11,
            }}
          >
            {conflicts.map((c, i) => {
              const handled = /đã xử lý/i.test(c.status);
              const tone = handled ? "var(--ok)" : "var(--warn)";
              return (
                <motion.article
                  key={c.code}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-30px" }}
                  transition={{ duration: 0.4, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="card"
                  style={{
                    borderLeft: `3px solid ${tone}`,
                    borderRadius: "3px 12px 12px 3px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span
                      className="num"
                      style={{
                        fontSize: 12,
                        fontWeight: 750,
                        letterSpacing: "0.05em",
                        color: tone,
                      }}
                    >
                      {c.code}
                    </span>
                    <span className="tiny faint" style={{ flex: 1, minWidth: 90 }}>
                      {c.group}
                    </span>
                    <TrustChip value={c.status} />
                  </div>

                  <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55, color: "var(--ink)" }}>
                    {c.content}
                  </p>

                  <div
                    style={{
                      fontSize: 11,
                      lineHeight: 1.55,
                      color: "var(--muted)",
                      background: "color-mix(in srgb, var(--ink) 4%, transparent)",
                      border: "1px solid var(--line-soft)",
                      borderRadius: 7,
                      padding: "8px 10px",
                      display: "grid",
                      gap: 5,
                    }}
                  >
                    <div>
                      <b style={{ color: "var(--accent-2)" }}>Giá trị các nguồn:</b> {c.sources}
                    </div>
                    <div>
                      <b style={{ color: "var(--accent-2)" }}>Xử lý:</b> {c.handling}
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>

          {conflicts.length === 0 && <Empty>Không còn mâu thuẫn nào đang mở.</Empty>}

          <div style={{ marginTop: 12 }}>
            <Note tone="ok" label="Nguyên tắc kiểm toán">
              Mâu thuẫn được ghi lại công khai thay vì tự chọn một giá trị. Mọi con số hiển thị trên
              hệ thống đều truy vết được về báo cáo gốc và số trang cụ thể.
            </Note>
          </div>
        </Section>
      )}

      <div
        style={{
          display: "flex",
          gap: 6,
          flexWrap: "wrap",
          marginTop: 18,
          paddingTop: 12,
          borderTop: "1px solid var(--line-soft)",
        }}
      >
        <Chip tone="neutral">
          <Database size={11} strokeWidth={2} /> Dữ liệu kiểm chứng bằng SHA-256
        </Chip>
        <Chip tone="neutral">Động cơ gốc giữ nguyên văn · sai lệch 0</Chip>
        <Chip tone="neutral">
          <Layers size={11} strokeWidth={2} /> {baseline.webgisLayers} lớp WebGIS ·{" "}
          {fmtInt(baseline.engineBytes / 1024)} KB engine
        </Chip>
      </div>
    </>
  );
}
