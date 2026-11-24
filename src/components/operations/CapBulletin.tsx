"use client";

/**
 * Bản tin CAP 1.2 — HAI TAB CẠNH NHAU.
 *
 * Tab 1: mô phỏng thông báo trên điện thoại người dân (khung máy thật, dải cảnh
 *        báo, nội dung rút gọn, số gọi khẩn cấp).
 * Tab 2: mã XML CAP 1.2 chuẩn OASIS + nút tải tệp .xml.
 *
 * RÀNG BUỘC BẢO TOÀN: status = Exercise, severity = Unknown luôn cố định vì
 * chưa có văn bản pháp lý cấp báo động hạ du. Hàm sinh XML khoá cứng hai trường
 * này; giao diện chỉ hiển thị lại.
 */

import { useEffect, useMemo, useState, memo } from "react";
import { Copy, Check, Download, Smartphone, Code2, Radio } from "lucide-react";
import { buildCap12, capIdentifier, capTimestamp } from "@/lib/hydrology/cap12";
import { Card, Chip, Note } from "@/components/ui/primitives";
import { fmt, fmtSigned } from "@/lib/format";

function CapBulletinInner({
  zmax,
  qtmax,
  mndbt,
  scenarioLabel,
}: {
  zmax: number;
  qtmax: number;
  mndbt: number;
  scenarioLabel: string;
}) {
  const [copied, setCopied] = useState(false);

  /*
   * Mốc thời gian chỉ sinh SAU khi mount: máy chủ và máy khách có đồng hồ khác
   * nhau, sinh trong lúc render sẽ gây lệch hydration. Trước khi mount khung XML
   * hiển thị trạng thái chờ — nội dung điện thoại vẫn vẽ bình thường.
   */
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
  }, []);

  const xml = useMemo(
    () =>
      now
        ? buildCap12({
            qtmax,
            zmax,
            mndbt,
            scenarioLabel,
            polygon: [], // Chưa có vùng hạ du chính thức — không bịa toạ độ.
            sent: capTimestamp(now),
            identifier: capIdentifier(now),
          })
        : "",
    [qtmax, zmax, mndbt, scenarioLabel, now],
  );

  const download = () => {
    if (!now) return;
    const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${capIdentifier(now)}.xml`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copy = async () => {
    if (!xml) return;
    try {
      await navigator.clipboard.writeText(xml);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard bị chặn → người dùng vẫn tải được tệp */
    }
  };

  const overMndbt = zmax > mndbt;
  const identifier = now ? capIdentifier(now) : "đang tạo…";

  const panelHead = (icon: React.ReactNode, index: string, label: string, hint: string) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "0 0 9px",
        marginBottom: 9,
        borderBottom: "1px solid var(--line)",
      }}
    >
      <span
        aria-hidden
        style={{
          display: "grid",
          placeItems: "center",
          width: 24,
          height: 24,
          borderRadius: 6,
          border: "1px solid var(--line-strong)",
          background: "color-mix(in srgb, var(--accent) 12%, transparent)",
          color: "var(--accent-2)",
          flex: "0 0 auto",
        }}
      >
        {icon}
      </span>
      <div style={{ minWidth: 0 }}>
        <div className="mono-label" style={{ fontSize: 8.5, color: "var(--accent-2)" }}>
          {index}
        </div>
        <b style={{ fontSize: 12.5, letterSpacing: "-0.01em" }}>{label}</b>
      </div>
      <span className="tiny faint" style={{ marginLeft: "auto", textAlign: "right", lineHeight: 1.3 }}>
        {hint}
      </span>
    </div>
  );

  return (
    <Card
      title="Bản tin CAP 1.2 · diễn tập"
      subtitle="Chuẩn OASIS Common Alerting Protocol 1.2 — hai chế độ xem cạnh nhau"
      glow
      actions={
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          <Chip tone="warn">status = Exercise</Chip>
          <Chip tone="neutral">severity = Unknown</Chip>
          <Chip tone="info">scope = Restricted</Chip>
        </div>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0, 0.85fr) minmax(0, 1.15fr)",
          gap: 14,
          alignItems: "start",
        }}
        className="two-grid"
      >
        {/* ------------------------- Tab 1 — Điện thoại ------------------------- */}
        <section aria-label="Mô phỏng thông báo trên điện thoại người dân">
          {panelHead(
            <Smartphone size={13} strokeWidth={1.9} />,
            "TAB 1",
            "Điện thoại người dân",
            "Mô phỏng giao diện",
          )}

          <div style={{ display: "flex", justifyContent: "center", padding: "4px 0 2px" }}>
            <div
              style={{
                width: 264,
                maxWidth: "100%",
                border: "8px solid var(--bg-elevated)",
                borderRadius: 28,
                background: "var(--surface-solid)",
                overflow: "hidden",
                boxShadow: "var(--shadow-lift), 0 0 30px -12px var(--accent-glow)",
                position: "relative",
              }}
            >
              {/* Tai thỏ + thanh trạng thái */}
              <div
                aria-hidden
                style={{
                  height: 22,
                  background: "var(--bg-elevated)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    width: 56,
                    height: 8,
                    borderRadius: 999,
                    background: "var(--canvas-deep)",
                    display: "block",
                  }}
                />
                <span
                  className="num"
                  style={{
                    position: "absolute",
                    right: 10,
                    top: 3,
                    fontSize: 8,
                    color: "var(--faint)",
                  }}
                >
                  07:00
                </span>
              </div>

              {/* Dải cảnh báo */}
              <div
                style={{
                  background: overMndbt
                    ? "linear-gradient(135deg, rgba(239,68,68,.2), rgba(245,158,11,.12))"
                    : "linear-gradient(135deg, rgba(56,189,248,.16), rgba(6,182,212,.1))",
                  borderBottom: "1px solid var(--line)",
                  padding: "10px 12px",
                }}
              >
                <div
                  className="mono-label"
                  style={{
                    color: "var(--bad)",
                    fontSize: 8.5,
                    letterSpacing: ".12em",
                    display: "flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Radio size={10} strokeWidth={2.4} className="glow-breathe" />
                  TIN DIỄN TẬP · KHÔNG PHẢI CẢNH BÁO THẬT
                </div>
                <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3, lineHeight: 1.3 }}>
                  Dự kiến tràn xả, Q đỉnh khoảng{" "}
                  <span className="num">{fmt(qtmax, 0)}</span> m³/s
                </div>
              </div>

              {/* Thân thông báo */}
              <div style={{ padding: "10px 12px 12px", fontSize: 11.5, lineHeight: 1.6 }}>
                <div className="mono-label" style={{ fontSize: 8.5, marginBottom: 5 }}>
                  HỒ HÒA TRUNG · ĐÀ NẴNG
                </div>
                <p style={{ margin: "0 0 6px", color: "var(--muted)" }}>{scenarioLabel}</p>
                <p style={{ margin: "0 0 8px" }}>
                  Mực nước đỉnh <b className="num">{fmt(zmax, 2)} m</b> so với MNDBT{" "}
                  <b className="num">{fmt(mndbt, 2)} m</b>.
                </p>
                <div
                  style={{
                    background: "var(--warn-bg)",
                    color: "var(--warn)",
                    borderRadius: 6,
                    padding: "6px 8px",
                    fontSize: 10.5,
                    lineHeight: 1.5,
                    border: "1px solid color-mix(in srgb, var(--warn) 26%, transparent)",
                  }}
                >
                  Cấp báo động: chưa có văn bản pháp lý. Kết quả mô hình nghiên cứu.
                </div>
                <div
                  style={{
                    marginTop: 10,
                    paddingTop: 8,
                    borderTop: "1px solid var(--line)",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: 6,
                    fontSize: 10,
                    color: "var(--muted)",
                  }}
                >
                  <span>
                    Cứu hộ <b className="num" style={{ color: "var(--ink)" }}>112</b>
                  </span>
                  <span>
                    Cứu hỏa <b className="num" style={{ color: "var(--ink)" }}>114</b>
                  </span>
                  <span>
                    Cấp cứu <b className="num" style={{ color: "var(--ink)" }}>115</b>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* --------------------------- Tab 2 — XML --------------------------- */}
        <section aria-label="Mã XML chuẩn CAP 1.2">
          {panelHead(
            <Code2 size={13} strokeWidth={1.9} />,
            "TAB 2",
            "Mã XML CAP 1.2 chuẩn",
            identifier,
          )}

          <div style={{ position: "relative" }}>
            {xml ? (
              <pre
                className="num"
                style={{
                  margin: 0,
                  background: "color-mix(in srgb, var(--canvas-deep) 82%, transparent)",
                  border: "1px solid var(--line)",
                  color: "var(--ink)",
                  borderRadius: 9,
                  padding: "12px 14px",
                  fontSize: 10.5,
                  lineHeight: 1.62,
                  maxHeight: 326,
                  overflow: "auto",
                  whiteSpace: "pre",
                  backdropFilter: "blur(8px)",
                }}
              >
                {xml}
              </pre>
            ) : (
              <div
                style={{
                  height: 326,
                  border: "1px dashed var(--line-strong)",
                  borderRadius: 9,
                  display: "grid",
                  placeItems: "center",
                  color: "var(--muted)",
                  fontSize: 11.5,
                  background: "color-mix(in srgb, var(--canvas-deep) 60%, transparent)",
                }}
              >
                Đang dựng mã CAP 1.2…
              </div>
            )}
          </div>

          <div style={{ display: "flex", gap: 6, marginTop: 9, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={download}
              disabled={!xml}
            >
              <Download size={12} strokeWidth={2} />
              Tải tệp .xml
            </button>
            <button type="button" className="btn btn-sm" onClick={copy} disabled={!xml}>
              {copied ? <Check size={12} strokeWidth={2.4} /> : <Copy size={12} strokeWidth={1.9} />}
              {copied ? "Đã sao chép" : "Sao chép XML"}
            </button>
            <span className="tiny faint" style={{ alignSelf: "center", marginLeft: "auto" }}>
              <span className="num">{xml ? xml.split("\n").length : 0}</span> dòng · UTF-8
            </span>
          </div>

          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 9 }}>
            <Chip tone="warn">
              <span className="num">&lt;status&gt;</span>Exercise
            </Chip>
            <Chip tone="neutral">
              <span className="num">&lt;severity&gt;</span>Unknown
            </Chip>
            <Chip tone="info">msgType = Alert</Chip>
          </div>
        </section>
      </div>

      <div style={{ marginTop: 12, display: "grid", gap: 8 }}>
        <Note tone="warn" label="Vì sao luôn là diễn tập">
          Chưa có quy trình vận hành được phê duyệt và phương án ứng phó lũ hạ du. Khi chưa có
          văn bản pháp lý cấp báo động, hệ thống giữ <code>status=Exercise</code> và{" "}
          <code>severity=Unknown</code> — không được phép phát cảnh báo thật.
        </Note>
        <p className="tiny faint" style={{ margin: 0, lineHeight: 1.55 }}>
          Đa giác vùng hạ du để trống vì hồ sơ chưa xác định vùng hạ du chính thức. Hiện trạng mực
          nước đỉnh <b className="num">{fmtSigned(zmax)} m</b>. Mã định danh bản tin{" "}
          <b className="num">{identifier}</b>.
        </p>
      </div>
    </Card>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const CapBulletin = memo(CapBulletinInner);
