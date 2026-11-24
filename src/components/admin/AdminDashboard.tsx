"use client";

/**
 * Bảng điều khiển quản trị nội dung — bề mặt "Spatial Command".
 *
 * Toàn bộ nội dung công bố trên website được sửa ở đây. `data/baseline-data.json`
 * là bất biến; chỉ `data/cms-content.json` bị ghi (atomic + validate zod ở máy chủ).
 *
 * Cấu trúc: thanh tab dính (Tabs) → các thẻ Card theo nhóm → bảng `.tbl` trong
 * `.scroll` → thông báo lỗi/kiểm tra hiện ngay cạnh trường nhập.
 *
 * Sao lưu: Xuất JSON (tải xuống), Nhập JSON (đọc, hiển thị lỗi cấu trúc, ghi thật
 * bằng PUT /api/cms), Khôi phục chuẩn gốc (POST /api/cms action=reset) có hộp
 * thoại xác nhận. Mọi thao tác đều báo thành công/thất bại rõ ràng.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  Download,
  FileJson,
  Globe2,
  History,
  Loader2,
  Presentation,
  RotateCcw,
  Ruler,
  Save,
  Settings2,
  Upload,
  UploadCloud,
  X,
} from "lucide-react";
import { Card, Chip, Metric, Note, Tabs } from "@/components/ui/primitives";
import { fmt, fmtDateTimeISO, fmtInt } from "@/lib/format";
import type { Cms } from "@/lib/store";

type TabKey = "general" | "params" | "monitoring" | "data" | "presentation" | "portal" | "backup";

const TABS: Array<{ key: TabKey; label: string; short: string; icon: React.ReactNode }> = [
  { key: "general", label: "(a) Thông tin chung & Giới thiệu", short: "Chung", icon: <Settings2 size={12} strokeWidth={1.9} /> },
  { key: "params", label: "(b) Thông số kỹ thuật & mốc cao trình", short: "Thông số", icon: <Ruler size={12} strokeWidth={1.9} /> },
  { key: "monitoring", label: "(c) Mực nước thực đo & dự báo", short: "Mực nước", icon: <Database size={12} strokeWidth={1.9} /> },
  { key: "data", label: "(d) Kiểm kê, đặc trưng, mâu thuẫn, danh mục", short: "Dữ liệu", icon: <Archive size={12} strokeWidth={1.9} /> },
  { key: "presentation", label: "(e) Các bước Trình diễn Hội đồng", short: "Trình diễn", icon: <Presentation size={12} strokeWidth={1.9} /> },
  { key: "portal", label: "(f) Cổng hạ du & nhật ký", short: "Cổng hạ du", icon: <Globe2 size={12} strokeWidth={1.9} /> },
  { key: "backup", label: "(g) Sao lưu & Khôi phục", short: "Sao lưu", icon: <Archive size={12} strokeWidth={1.9} /> },
];

export interface MonitoringSummary {
  points: number;
  first: string;
  last: string;
  latest: { date: string; mn: number } | null;
  numeric: number;
  missing: number;
}

type Feedback = { tone: "ok" | "bad" | "warn"; title: string; text: string } | null;

export function AdminDashboard({
  initial,
  monitoring,
  user: _user,
  defaultCredentials,
}: {
  initial: Cms;
  monitoring: MonitoringSummary;
  user: string;
  defaultCredentials: boolean;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [draft, setDraft] = useState<Cms>(initial);
  const [tab, setTab] = useState<TabKey>("general");
  const [saving, setSaving] = useState(false);
  const [busyBackup, setBusyBackup] = useState<null | "export" | "import" | "reset">(null);
  const [msg, setMsg] = useState<Feedback>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importedName, setImportedName] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!msg) return;
    const t = window.setTimeout(() => setMsg(null), 6500);
    return () => window.clearTimeout(t);
  }, [msg]);

  /* Đóng hộp xác nhận khôi phục bằng phím Esc. */
  useEffect(() => {
    if (!confirmReset) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmReset(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmReset]);

  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(initial), [draft, initial]);

  const patch = useCallback((fn: (d: Cms) => void) => {
    setDraft((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
  }, []);

  /* ----------------------------- Validate cục bộ ---------------------------- */

  const validationErrors = useMemo(() => {
    const errs: Array<{ path: string; tab: TabKey; message: string }> = [];
    const push = (path: string, t: TabKey, message: string) => errs.push({ path, tab: t, message });

    const req = (v: string) => typeof v === "string" && v.trim().length > 0;

    if (!req(draft.identity.name)) push("identity.name", "general", "Tên hệ thống không được để trống.");
    if (!req(draft.identity.ten)) push("identity.ten", "general", "Tên hồ không được để trống.");
    if (!req(draft.homepage.hero.title)) push("homepage.hero.title", "general", "Tiêu đề Hero không được để trống.");

    draft.conflicts.forEach((c) => {
      if (!req(c.code)) push(`conflicts.${c.code || "?"}.code`, "data", "Mã mâu thuẫn không được để trống.");
    });
    draft.inventory.forEach((it) => {
      if (!req(it.name)) push(`inventory.${it.code || "?"}.name`, "data", `Hạng mục ${it.code} thiếu tên.`);
      if (!req(it.code)) push("inventory.code", "data", "Mã danh mục không được để trống.");
    });
    draft.presentation.forEach((p) => {
      if (!req(p.title)) push(`presentation.${p.n}.title`, "presentation", `Bước ${p.n} thiếu tiêu đề.`);
    });
    draft.portal.hotlines.forEach((h, i) => {
      if (!req(h.number)) push(`portal.hotlines.${i}.number`, "portal", `Đường dây ${i + 1} thiếu số.`);
    });
    if (draft.manualReading) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.manualReading.date))
        push("manualReading.date", "monitoring", "Ngày phải theo định dạng YYYY-MM-DD.");
      if (!Number.isFinite(draft.manualReading.mn))
        push("manualReading.mn", "monitoring", "Mực nước nhập tay phải là số.");
    }
    draft.lockedParams.forEach((p) => {
      if (!Number.isFinite(p.value)) push(`lockedParams.${p.name}`, "params", `“${p.name}” phải là số hữu hạn.`);
    });
    return errs;
  }, [draft]);

  const errorsByTab = useMemo(() => {
    const map: Partial<Record<TabKey, number>> = {};
    for (const e of validationErrors) map[e.tab] = (map[e.tab] ?? 0) + 1;
    return map;
  }, [validationErrors]);

  /* --------------------------------- Lưu ----------------------------------- */

  const save = async () => {
    if (validationErrors.length > 0) {
      setMsg({
        tone: "bad",
        title: "Chưa thể lưu — còn lỗi kiểm tra",
        text: `Có ${validationErrors.length} trường chưa hợp lệ. Xem chi tiết ở thanh cảnh báo phía trên.`,
      });
      return;
    }
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; cms?: Cms };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Lưu thất bại");
      if (json.cms) setDraft(json.cms);
      setMsg({ tone: "ok", title: "Đã lưu nội dung", text: "Trang công khai cập nhật ngay khi tải lại (force-dynamic)." });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "bad", title: "Lưu thất bại", text: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  /* ------------------------------- Sao lưu --------------------------------- */

  const exportJson = () => {
    setBusyBackup("export");
    try {
      const blob = new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ht-hydrotwin-cms-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setMsg({ tone: "ok", title: "Đã xuất tệp", text: "Tệp JSON tải xuống chứa đúng bản nháp đang chỉnh sửa." });
    } catch (e) {
      setMsg({ tone: "bad", title: "Xuất thất bại", text: (e as Error).message });
    } finally {
      setBusyBackup(null);
    }
  };

  const importJson = async (file: File) => {
    setBusyBackup("import");
    setImportError(null);
    setImportedName(null);
    setMsg(null);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        throw new Error("Tệp không phải JSON hợp lệ: " + (e as Error).message);
      }
      const obj = parsed as Partial<Cms>;
      if (!obj || typeof obj !== "object" || !("identity" in obj) || !("homepage" in obj)) {
        throw new Error("Cấu trúc không giống tệp CMS (thiếu “identity” hoặc “homepage”).");
      }

      // Ghi thật qua máy chủ để dùng đúng schema zod. Nếu validate thất bại, giữ nguyên bản cũ.
      const res = await fetch("/api/cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; cms?: Cms };
      if (!res.ok || !json.ok || !json.cms) {
        throw new Error(json.error ?? "Máy chủ từ chối tệp (không qua validate).");
      }
      setDraft(json.cms);
      setImportedName(file.name);
      setMsg({
        tone: "ok",
        title: "Đã nhập và ghi nội dung",
        text: `Tệp “${file.name}” đã qua validate zod và được ghi vào cms-content.json.`,
      });
      router.refresh();
    } catch (e) {
      const message = (e as Error).message;
      setImportError(message);
      setMsg({ tone: "bad", title: "Nhập thất bại", text: message });
    } finally {
      setBusyBackup(null);
    }
  };

  const resetToBaseline = async () => {
    setConfirmReset(false);
    setBusyBackup("reset");
    setMsg(null);
    try {
      const res = await fetch("/api/cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset" }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string; cms?: Cms };
      if (!res.ok || !json.ok) throw new Error(json.error ?? "Khôi phục thất bại");
      if (json.cms) setDraft(json.cms);
      setMsg({
        tone: "ok",
        title: "Đã khôi phục bản chuẩn gốc",
        text: "cms-content.json được thay bằng cms-seed.json. baseline-data.json không bị đụng tới.",
      });
      router.refresh();
    } catch (e) {
      setMsg({ tone: "bad", title: "Khôi phục thất bại", text: (e as Error).message });
    } finally {
      setBusyBackup(null);
    }
  };

  const paramsWarning = useMemo(() => {
    const orig = initial.lockedParams;
    return draft.lockedParams.filter((p, i) => {
      const o = orig[i];
      return !o || o.value !== p.value;
    }).length;
  }, [draft.lockedParams, initial.lockedParams]);

  const curTab = TABS.find((t) => t.key === tab);

  return (
    <div style={{ maxWidth: 1340, margin: "0 auto", padding: "18px 18px 110px" }}>
      {/* ------------------------- Tiêu đề + KPI trạng thái ------------------------ */}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 240 }}>
          <div
            className="mono-label"
            style={{ display: "flex", alignItems: "center", gap: 7, color: "var(--accent-2)", marginBottom: 4 }}
          >
            <span aria-hidden style={{ width: 14, height: 1, background: "var(--accent)", display: "inline-block" }} />
            ADMIN CMS · BẢN SAO SỐ HỒ HÒA TRUNG
          </div>
          <h1 style={{ fontSize: 22, margin: 0, letterSpacing: "-0.03em" }}>Quản trị nội dung công bố</h1>
          <p className="muted tiny" style={{ margin: "5px 0 0", maxWidth: "78ch" }}>
            Chỉnh sửa toàn bộ nội dung hiển thị trên website. Mọi thay đổi được validate bằng zod
            và ghi atomic vào <code>data/cms-content.json</code>.
          </p>
        </div>
        <Chip tone={dirty ? "warn" : "ok"}>
          {dirty ? `Có ${validationErrors.length ? validationErrors.length + " lỗi · " : ""}thay đổi chưa lưu` : "Đã đồng bộ bản gốc"}
        </Chip>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: 10,
          marginBottom: 14,
        }}
      >
        <div className="card" style={{ padding: "12px 14px" }}>
          <Metric label="Ngày quan trắc" value={fmtInt(monitoring.points)} unit="ngày" size="md" tone="info" note={`${monitoring.first} → ${monitoring.last}`} />
        </div>
        <div className="card" style={{ padding: "12px 14px" }}>
          <Metric label="Mốc cao trình" value={String(draft.lockedParams.length)} unit="tham số" size="md" tone="bim" note={`${paramsWarning} đã bị sửa`} />
        </div>
        <div className="card" style={{ padding: "12px 14px" }}>
          <Metric label="Sổ mâu thuẫn" value={String(draft.conflicts.length)} unit="mục" size="md" tone="warn" note={`${draft.conflicts.filter((c) => c.status !== "Đã xử lý").length} đang mở`} />
        </div>
        <div className="card" style={{ padding: "12px 14px" }}>
          <Metric label="Bước trình diễn" value={String(draft.presentation.length)} unit="bước" size="md" tone="ok" note="Điều khiển bằng ← → Space" />
        </div>
      </div>

      {defaultCredentials && (
        <div style={{ marginBottom: 12 }}>
          <Note tone="warn" label="Đang dùng mật khẩu mặc định">
            Hãy đặt <code>ADMIN_PASSWORD</code> và <code>SESSION_SECRET</code> trong{" "}
            <code>.env.local</code> trước khi triển khai thật.
          </Note>
        </div>
      )}

      {/* -------------------------- Thanh tab dính -------------------------- */}
      <div
        style={{
          position: "sticky",
          top: 56,
          zIndex: 20,
          marginBottom: 14,
          padding: "9px 0",
          background: "linear-gradient(180deg, color-mix(in srgb, var(--canvas) 88%, transparent), color-mix(in srgb, var(--canvas) 46%, transparent))",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(14px)",
          borderBottom: "1px solid var(--line)",
        }}
      >
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <Tabs
            value={tab}
            onChange={(v) => setTab(v as TabKey)}
            size="sm"
            options={TABS.map((t) => ({
              value: t.key,
              label: `${t.short}${errorsByTab[t.key] ? ` · ${errorsByTab[t.key]}` : ""}`,
              icon: t.icon,
            }))}
          />
          <div style={{ flex: 1 }} />
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={save}
            disabled={saving || !dirty || validationErrors.length > 0}
            title={validationErrors.length > 0 ? "Còn lỗi kiểm tra, chưa thể lưu" : dirty ? "Ghi vào cms-content.json" : "Không có thay đổi"}
          >
            {saving ? <Loader2 size={13} className="spin" /> : <Save size={13} strokeWidth={2} />}
            {dirty ? "Lưu thay đổi" : "Đã lưu"}
          </button>
        </div>
        <div className="mono-label" style={{ fontSize: 9, marginTop: 7, color: "var(--faint)" }}>
          {curTab?.label ?? ""}
        </div>
      </div>

      {/* --------------------------- Thông báo ---------------------------- */}
      <AnimatePresence initial={false}>
        {msg && (
          <motion.div
            key={msg.title + msg.text}
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            style={{ marginBottom: 12 }}
          >
            <div style={{ position: "relative" }}>
              <Note tone={msg.tone} label={msg.title}>
                {msg.text}
              </Note>
              <button
                type="button"
                onClick={() => setMsg(null)}
                aria-label="Đóng thông báo"
                className="btn btn-sm btn-ghost"
                style={{ position: "absolute", right: 4, top: 4, padding: "2px 5px" }}
              >
                <X size={12} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {validationErrors.length > 0 && (
        <div style={{ marginBottom: 12 }}>
          <Note tone="bad" label={`${validationErrors.length} trường cần sửa trước khi lưu`}>
            <ul style={{ margin: "3px 0 0", paddingLeft: 16, lineHeight: 1.6 }}>
              {validationErrors.slice(0, 6).map((e, i) => (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => setTab(e.tab)}
                    style={{ background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer", textAlign: "left", font: "inherit" }}
                  >
                    <span style={{ textDecoration: "underline dotted" }}>{e.message}</span>
                    <span className="faint tiny"> · {TABS.find((t) => t.key === e.tab)?.short}</span>
                  </button>
                </li>
              ))}
              {validationErrors.length > 6 && <li className="faint">… và {validationErrors.length - 6} mục khác.</li>}
            </ul>
          </Note>
        </div>
      )}

      {/* ------------------------------ Nội dung ------------------------------ */}
      <div className="admin-grid" style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12 }}>
        {tab === "general" && (
          <>
            <Card title="Thông tin định danh" subtitle="Hiển thị ở đầu trang, chân trang và thẻ hồ sơ">
              <Grid2>
                <Field label="Tên hệ thống" value={draft.identity.name} onChange={(v) => patch((d) => { d.identity.name = v; })} />
                <Field label="Tên hồ" value={draft.identity.ten} onChange={(v) => patch((d) => { d.identity.ten = v; })} />
                <Field label="Đơn vị" value={draft.identity.org} onChange={(v) => patch((d) => { d.identity.org = v; })} />
                <Field label="Vị trí" value={draft.identity.location} onChange={(v) => patch((d) => { d.identity.location = v; })} />
                <Field label="Hệ toạ độ" value={draft.identity.crs} onChange={(v) => patch((d) => { d.identity.crs = v; })} />
                <Field label="Cấp công trình" value={draft.identity.grade} onChange={(v) => patch((d) => { d.identity.grade = v; })} />
                <Field label="Dòng suối" value={draft.identity.stream} onChange={(v) => patch((d) => { d.identity.stream = v; })} />
                <Field label="Quy mô điều tiết" value={draft.identity.regulation} onChange={(v) => patch((d) => { d.identity.regulation = v; })} />
              </Grid2>
            </Card>

            <Card title="Khối giới thiệu (Hero)" subtitle="Trang Giới thiệu & Hồ sơ">
              <div style={{ display: "grid", gap: 9 }}>
                <Field label="Dòng nhãn nhỏ" value={draft.homepage.hero.kicker} onChange={(v) => patch((d) => { d.homepage.hero.kicker = v; })} />
                <Field label="Tiêu đề lớn" value={draft.homepage.hero.title} onChange={(v) => patch((d) => { d.homepage.hero.title = v; })} />
                <Area label="Mô tả ngắn" value={draft.homepage.hero.subtitle} onChange={(v) => patch((d) => { d.homepage.hero.subtitle = v; })} />
                <Area label="Bối cảnh công trình" value={draft.homepage.hero.context} onChange={(v) => patch((d) => { d.homepage.hero.context = v; })} />
                <Area label="Miễn trừ trách nhiệm" value={draft.homepage.disclaimer} onChange={(v) => patch((d) => { d.homepage.disclaimer = v; })} />
              </div>
            </Card>

            <Card title="Ranh giới hệ thống không làm" subtitle="Hiển thị ở trang Dữ liệu — mỗi dòng một ý">
              <div style={{ display: "grid", gap: 6 }}>
                {draft.homepage.systemDoesNot.map((s, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                    <span className="num tiny faint" style={{ paddingTop: 8, width: 18, flex: "0 0 auto" }}>{i + 1}.</span>
                    <input
                      className="input"
                      value={s}
                      onChange={(e) => patch((d) => { d.homepage.systemDoesNot[i] = e.target.value; })}
                      style={{ fontFamily: "var(--font-body)" }}
                    />
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

        {tab === "params" && (
          <>
            {paramsWarning > 0 && (
              <Note tone="warn" label={`${paramsWarning} thông số đã bị sửa`}>
                Các thông số này trực tiếp tham gia tính toán thuỷ lực. Sau khi lưu, kết quả mô
                hình ở trang Điều hành và 3D sẽ thay đổi. Hãy chắc chắn có căn cứ hồ sơ.
              </Note>
            )}
            <Card title="Thông số chốt dùng" subtitle="Giá trị số đang chạy trong mô hình">
              <div className="tbl-wrap" style={{ maxHeight: 560 }}>
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th>Nhóm</th>
                      <th>Thông số</th>
                      <th style={{ width: 128 }}>Giá trị</th>
                      <th>Đơn vị</th>
                      <th>Nguồn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.lockedParams.map((p, i) => {
                      const bad = !Number.isFinite(p.value);
                      return (
                        <tr key={`${p.group}-${p.name}-${i}`}>
                          <td className="tiny muted">{p.group}</td>
                          <td>{p.name}</td>
                          <td>
                            <input
                              className="input num"
                              type="number"
                              step="any"
                              value={Number.isFinite(p.value) ? String(p.value) : ""}
                              aria-invalid={bad || undefined}
                              onChange={(e) => patch((d) => { d.lockedParams[i].value = e.target.value === "" ? NaN : Number(e.target.value); })}
                              style={{ padding: "3px 6px", fontSize: 11.5, textAlign: "right", borderColor: bad ? "var(--bad)" : undefined }}
                            />
                          </td>
                          <td className="tiny">{p.unit}</td>
                          <td className="tiny muted">{p.source}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table></div>
              </div>
            </Card>

            <Card title="Đặc trưng & nguồn" subtitle="Bảng hiển thị ở trang Dữ liệu">
              <div className="tbl-wrap" style={{ maxHeight: 520 }}>
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th>Đặc trưng</th>
                      <th style={{ width: 110 }}>Giá trị</th>
                      <th style={{ width: 80 }}>Đơn vị</th>
                      <th>Nguồn</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.characteristics.map((c, i) => (
                      <tr key={`${c.k}-${i}`}>
                        <td className="tiny">{c.k}</td>
                        <td>
                          <input
                            className="input num"
                            type="number"
                            step="any"
                            value={c.v ?? ""}
                            placeholder="—"
                            onChange={(e) => patch((d) => { d.characteristics[i].v = e.target.value === "" ? null : Number(e.target.value); })}
                            style={{ padding: "3px 6px", fontSize: 11.5, textAlign: "right" }}
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            value={c.dv}
                            onChange={(e) => patch((d) => { d.characteristics[i].dv = e.target.value; })}
                            style={{ padding: "3px 6px", fontSize: 11.5 }}
                          />
                        </td>
                        <td>
                          <input
                            className="input"
                            value={c.nguon}
                            onChange={(e) => patch((d) => { d.characteristics[i].nguon = e.target.value; })}
                            style={{ padding: "3px 6px", fontSize: 11.5, fontFamily: "var(--font-body)" }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </Card>
          </>
        )}

        {tab === "monitoring" && (
          <>
            <Card title="Chuỗi mực nước thực đo" subtitle="Đọc từ sổ quan trắc, không sửa tại đây">
              <Grid2>
                <ReadOnly label="Số ngày liên tục" value={fmtInt(monitoring.points)} />
                <ReadOnly label="Khoảng thời gian" value={`${monitoring.first} → ${monitoring.last}`} />
                <ReadOnly label="Số ô có giá trị" value={fmtInt(monitoring.numeric)} />
                <ReadOnly label="Số ô trống" value={fmtInt(monitoring.missing)} />
              </Grid2>
              <p className="tiny muted" style={{ marginTop: 10, marginBottom: 0, lineHeight: 1.6 }}>
                Chuỗi gốc là dữ liệu đã kiểm chứng (13.150 ngày, 0 lỗ hổng). Để bảo toàn khả
                năng đối chiếu, Admin không sửa trực tiếp tệp này. Muốn cập nhật số đọc mới
                nhất, dùng ô bên dưới.
              </p>
            </Card>

            <Card title="Số đọc mới nhất (nhập tay)" subtitle="Ưu tiên hiển thị nếu mới hơn chuỗi gốc">
              <div style={{ display: "grid", gap: 9 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={draft.manualReading != null}
                    onChange={(e) =>
                      patch((d) => {
                        d.manualReading = e.target.checked
                          ? { date: monitoring.latest?.date ?? new Date().toISOString().slice(0, 10), mn: monitoring.latest?.mn ?? 41, note: "" }
                          : null;
                      })
                    }
                    style={{ width: 15, height: 15, accentColor: "var(--accent)" }}
                  />
                  Bật số đọc nhập tay
                </label>
                {draft.manualReading && (
                  <Grid2>
                    <Field
                      label="Ngày (YYYY-MM-DD)"
                      value={draft.manualReading.date}
                      onChange={(v) => patch((d) => { if (d.manualReading) d.manualReading.date = v; })}
                      invalid={!/^\d{4}-\d{2}-\d{2}$/.test(draft.manualReading.date)}
                    />
                    <Field
                      label="Mực nước (m)"
                      type="number"
                      value={Number.isFinite(draft.manualReading.mn) ? String(draft.manualReading.mn) : ""}
                      onChange={(v) => patch((d) => { if (d.manualReading) d.manualReading.mn = Number(v); })}
                      invalid={!Number.isFinite(draft.manualReading.mn)}
                    />
                    <Field
                      label="Ghi chú"
                      value={draft.manualReading.note}
                      onChange={(v) => patch((d) => { if (d.manualReading) d.manualReading.note = v; })}
                    />
                  </Grid2>
                )}
                <p className="tiny faint" style={{ margin: 0 }}>
                  Số gốc gần nhất:{" "}
                  {monitoring.latest ? `${monitoring.latest.date} · ${fmt(monitoring.latest.mn, 2)} m` : "—"}
                </p>
              </div>
            </Card>
          </>
        )}

        {tab === "data" && (
          <>
            <Card title="Chín thành phần dữ liệu" subtitle="Bảng kiểm kê ở trang Dữ liệu">
              <div style={{ display: "grid", gap: 10 }}>
                {draft.components9.map((c, i) => (
                  <div
                    key={`${c.name}-${i}`}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 9,
                      padding: 10,
                      background: "color-mix(in srgb, var(--surface-solid) 34%, transparent)",
                    }}
                  >
                    <Field label={`Thành phần ${i + 1}`} value={c.name} onChange={(v) => patch((d) => { d.components9[i].name = v; })} invalid={!c.name.trim()} />
                    <div style={{ height: 7 }} />
                    <Area label="Đang có gì" value={c.have} rows={2} onChange={(v) => patch((d) => { d.components9[i].have = v; })} />
                    <div style={{ height: 7 }} />
                    <Grid2>
                      <Field label="Mức tin cậy" value={c.confidence} onChange={(v) => patch((d) => { d.components9[i].confidence = v; })} />
                      <Field label="Thiếu / vướng" value={c.gap} onChange={(v) => patch((d) => { d.components9[i].gap = v; })} />
                    </Grid2>
                  </div>
                ))}
              </div>
            </Card>

            <Card
              title="Sổ mâu thuẫn"
              subtitle="Giữ nguyên vẹn — chỉ sửa nội dung/cách xử lý/trạng thái"
              actions={<Chip tone="warn">{draft.conflicts.length} mục</Chip>}
            >
              <div style={{ display: "grid", gap: 10 }}>
                {draft.conflicts.map((c, i) => (
                  <div
                    key={c.code}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 9,
                      padding: 10,
                      background: "color-mix(in srgb, var(--surface-solid) 34%, transparent)",
                    }}
                  >
                    <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 7, flexWrap: "wrap" }}>
                      <b className="num" style={{ fontSize: 12, color: "var(--accent-2)" }}>{c.code || "—"}</b>
                      <Chip tone="neutral">{c.group}</Chip>
                      <Chip tone={c.status === "Đã xử lý" ? "ok" : "warn"}>{c.status}</Chip>
                    </div>
                    <Area label="Nội dung" value={c.content} rows={2} onChange={(v) => patch((d) => { d.conflicts[i].content = v; })} />
                    <div style={{ height: 7 }} />
                    <Area label="Giá trị các nguồn" value={c.sources} rows={2} onChange={(v) => patch((d) => { d.conflicts[i].sources = v; })} />
                    <div style={{ height: 7 }} />
                    <Grid2>
                      <Area label="Xử lý" value={c.handling} rows={2} onChange={(v) => patch((d) => { d.conflicts[i].handling = v; })} />
                      <div style={{ display: "grid", gap: 7 }}>
                        <Field label="Trạng thái" value={c.status} onChange={(v) => patch((d) => { d.conflicts[i].status = v; })} />
                        <Field label="Nhóm" value={c.group} onChange={(v) => patch((d) => { d.conflicts[i].group = v; })} />
                      </div>
                    </Grid2>
                  </div>
                ))}
              </div>
            </Card>

            <Card title="Danh mục dữ liệu cần thu thập" subtitle="Lọc A/B/C ở trang Dữ liệu">
              <div className="tbl-wrap" style={{ maxHeight: 480 }}>
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 60 }}>Mã</th>
                      <th>Hạng mục</th>
                      <th style={{ width: 70 }}>Ưu tiên</th>
                      <th style={{ width: 130 }}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {draft.inventory.map((it, i) => (
                      <tr key={it.code}>
                        <td className="num tiny">{it.code}</td>
                        <td>
                          <input
                            className="input"
                            value={it.name}
                            aria-invalid={!it.name.trim() || undefined}
                            onChange={(e) => patch((d) => { d.inventory[i].name = e.target.value; })}
                            style={{
                              padding: "3px 6px",
                              fontSize: 11.5,
                              fontFamily: "var(--font-body)",
                              borderColor: !it.name.trim() ? "var(--bad)" : undefined,
                            }}
                          />
                        </td>
                        <td>
                          <select
                            className="select"
                            value={it.priority}
                            onChange={(e) => patch((d) => { d.inventory[i].priority = e.target.value as "A" | "B" | "C"; })}
                            style={{ padding: "3px 6px", fontSize: 11.5 }}
                          >
                            <option value="A">A</option>
                            <option value="B">B</option>
                            <option value="C">C</option>
                          </select>
                        </td>
                        <td>
                          <input
                            className="input"
                            value={it.status}
                            onChange={(e) => patch((d) => { d.inventory[i].status = e.target.value; })}
                            style={{ padding: "3px 6px", fontSize: 11.5, fontFamily: "var(--font-body)" }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
            </Card>
          </>
        )}

        {tab === "presentation" && (
          <Card
            title={`${draft.presentation.length} bước trình diễn`}
            subtitle="Lời thuyết minh hiển thị ở thanh dưới màn hình; điều hướng bằng ← → Space, thoát bằng Esc"
            actions={<Chip tone="info">{draft.presentation.length} bước</Chip>}
          >
            <div style={{ display: "grid", gap: 10 }}>
              {draft.presentation.map((p, i) => (
                <div
                  key={p.n}
                  style={{
                    border: "1px solid var(--line)",
                    borderRadius: 9,
                    padding: 10,
                    background: "color-mix(in srgb, var(--surface-solid) 34%, transparent)",
                    position: "relative",
                    paddingLeft: 46,
                  }}
                >
                  <span
                    aria-hidden
                    className="num"
                    style={{
                      position: "absolute",
                      left: 10,
                      top: 10,
                      width: 24,
                      height: 24,
                      borderRadius: 7,
                      display: "grid",
                      placeItems: "center",
                      fontSize: 11,
                      fontWeight: 700,
                      color: "var(--accent-2)",
                      border: "1px solid var(--line-strong)",
                      background: "var(--accent-soft)",
                    }}
                  >
                    {p.n}
                  </span>
                  <div style={{ display: "flex", gap: 8, alignItems: "flex-start", marginBottom: 7, flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <Field label="Tiêu đề" value={p.title} onChange={(v) => patch((d) => { d.presentation[i].title = v; })} invalid={!p.title.trim()} />
                    </div>
                  </div>
                  <Area label="Lời thuyết minh" value={p.script} rows={3} onChange={(v) => patch((d) => { d.presentation[i].script = v; })} />
                  <div style={{ height: 7 }} />
                  <Grid2>
                    <Field label="Route" value={p.route} onChange={(v) => patch((d) => { d.presentation[i].route = v; })} />
                    <Field label="Hành động" value={p.action} onChange={(v) => patch((d) => { d.presentation[i].action = v; })} />
                  </Grid2>
                </div>
              ))}
            </div>
          </Card>
        )}

        {tab === "portal" && (
          <>
            <Card title="Cổng thông tin hạ du" subtitle="Trang công khai /portal">
              <div style={{ display: "grid", gap: 9 }}>
                <Field label="Tiêu đề" value={draft.portal.title} onChange={(v) => patch((d) => { d.portal.title = v; })} />
                <Field label="Đối tượng" value={draft.portal.audience} onChange={(v) => patch((d) => { d.portal.audience = v; })} />
                <Area label="Thông điệp chung" value={draft.portal.message} rows={2} onChange={(v) => patch((d) => { d.portal.message = v; })} />
                <Area label="Ghi chú pháp lý" value={draft.portal.legalNote} rows={2} onChange={(v) => patch((d) => { d.portal.legalNote = v; })} />
                <Area label="Miễn trừ trách nhiệm" value={draft.portal.disclaimer} rows={2} onChange={(v) => patch((d) => { d.portal.disclaimer = v; })} />
              </div>
            </Card>

            <Card title="Số điện thoại khẩn cấp">
              <div style={{ display: "grid", gap: 6 }}>
                {draft.portal.hotlines.map((h, i) => (
                  <Grid2 key={`${h.number}-${i}`}>
                    <Field label="Nhãn" value={h.label} onChange={(v) => patch((d) => { d.portal.hotlines[i].label = v; })} />
                    <Field label="Số" value={h.number} onChange={(v) => patch((d) => { d.portal.hotlines[i].number = v; })} invalid={!h.number.trim()} />
                  </Grid2>
                ))}
              </div>
            </Card>

            <Card title="Thông báo hiển thị" subtitle="Hiện ở cổng hạ du">
              <div style={{ display: "grid", gap: 8 }}>
                {draft.portal.notices.map((n, i) => (
                  <div
                    key={`${n.title}-${i}`}
                    style={{
                      border: "1px solid var(--line)",
                      borderRadius: 9,
                      padding: 10,
                      background: "color-mix(in srgb, var(--surface-solid) 34%, transparent)",
                    }}
                  >
                    <Grid2>
                      <Field label="Tiêu đề" value={n.title} onChange={(v) => patch((d) => { d.portal.notices[i].title = v; })} />
                      <label className="field">
                        <span>Sắc thái</span>
                        <select
                          className="select"
                          value={n.tone}
                          onChange={(e) => patch((d) => { d.portal.notices[i].tone = e.target.value; })}
                        >
                          <option value="ok">ok — an toàn</option>
                          <option value="warn">warn — lưu ý</option>
                          <option value="bad">bad — nguy hiểm</option>
                          <option value="info">info — thông tin</option>
                        </select>
                      </label>
                    </Grid2>
                    <div style={{ height: 7 }} />
                    <Area label="Chi tiết" value={n.detail} rows={2} onChange={(v) => patch((d) => { d.portal.notices[i].detail = v; })} />
                  </div>
                ))}
              </div>
            </Card>

            <DecisionLogView />
          </>
        )}

        {tab === "backup" && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
                gap: 12,
              }}
            >
              <Card title="Xuất dữ liệu" subtitle="Tải toàn bộ nội dung CMS về máy" hud>
                <button type="button" className="btn" onClick={exportJson} disabled={busyBackup !== null}>
                  {busyBackup === "export" ? <Loader2 size={13} className="spin" /> : <Download size={13} strokeWidth={1.9} />}
                  Xuất JSON
                </button>
                <p className="tiny faint" style={{ marginTop: 8, marginBottom: 0, lineHeight: 1.55 }}>
                  Tệp chứa <b>đúng bản nháp đang chỉnh sửa</b> (kể cả thay đổi chưa lưu) và có
                  thể nhập lại sau.
                </p>
              </Card>

              <Card title="Nhập dữ liệu" subtitle="Nạp tệp JSON và ghi thật ngay" hud>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void importJson(f);
                    e.target.value = "";
                  }}
                  style={{ display: "none" }}
                />
                <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={busyBackup !== null}>
                  {busyBackup === "import" ? <Loader2 size={13} className="spin" /> : <Upload size={13} strokeWidth={1.9} />}
                  {busyBackup === "import" ? "Đang kiểm tra…" : "Chọn tệp JSON"}
                </button>
                <p className="tiny faint" style={{ marginTop: 8, marginBottom: 0, lineHeight: 1.55 }}>
                  Tệp được gửi lên máy chủ để <b>validate zod</b> rồi ghi atomic. Nếu sai cấu trúc,
                  dữ liệu cũ được giữ nguyên.
                </p>
                {importedName && !importError && (
                  <div style={{ marginTop: 8 }}>
                    <Chip tone="ok">
                      <CheckCircle2 size={11} strokeWidth={2} /> {importedName}
                    </Chip>
                  </div>
                )}
                {importError && (
                  <div style={{ marginTop: 8 }}>
                    <Note tone="bad" label="Tệp bị từ chối">
                      {importError}
                    </Note>
                  </div>
                )}
              </Card>

              <Card title="Khôi phục dữ liệu chuẩn gốc" subtitle="Ghi đè bằng cms-seed.json" hud>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setConfirmReset(true)}
                  disabled={busyBackup !== null}
                  style={{ borderColor: "color-mix(in srgb, var(--bad) 40%, var(--line-strong))" }}
                >
                  {busyBackup === "reset" ? <Loader2 size={13} className="spin" /> : <RotateCcw size={13} strokeWidth={1.9} />}
                  Khôi phục về bản gốc
                </button>
                <div style={{ marginTop: 9 }}>
                  <Note tone="warn" label="Dữ liệu nào bị ảnh hưởng">
                    Chỉ <code>data/cms-content.json</code> bị ghi đè. <code>data/baseline-data.json</code>{" "}
                    và <code>data/cms-seed.json</code> là bất biến, không bao giờ bị sửa.
                  </Note>
                </div>
              </Card>
            </div>

            <Card title="Tệp dữ liệu của dự án">
              <div className="tbl-wrap">
                <div className="tbl-wrap"><table className="tbl">
                  <thead>
                    <tr>
                      <th style={{ width: 260 }}>Tệp</th>
                      <th>Vai trò</th>
                      <th style={{ width: 120 }}>Tính chất</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["data/baseline-data.json", "Dữ liệu bóc từ HTML gốc", "Bất biến", "ok"],
                      ["data/recovered-parameters.json", "Thông số phục dựng từ hồ sơ PDF", "Bất biến", "ok"],
                      ["data/monitoring-levels.json", "13.150 ngày mực nước", "Bất biến", "ok"],
                      ["data/era5-rainfall.json", "Mưa ERA5 36 năm", "Bất biến", "ok"],
                      ["data/cms-content.json", "Nội dung đang hoạt động (Admin sửa)", "Ghi được", "warn"],
                      ["data/cms-seed.json", "Bản chuẩn để khôi phục", "Bất biến", "ok"],
                      ["data/decision-log.json", "Nhật ký vận hành", "Nối thêm", "neutral"],
                    ].map(([file, role, kind, tone]) => (
                      <tr key={file}>
                        <td><code className="num tiny">{file}</code></td>
                        <td className="tiny">{role}</td>
                        <td><Chip tone={tone as "ok" | "warn" | "neutral"}>{kind}</Chip></td>
                      </tr>
                    ))}
                  </tbody>
                </table></div>
              </div>
              <div style={{ marginTop: 9, display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Chip tone="neutral">
                  <FileJson size={11} strokeWidth={2} /> Ghi atomic + validate zod
                </Chip>
                <Chip tone="info">
                  <History size={11} strokeWidth={2} /> PUT /api/cms · POST /api/cms
                </Chip>
              </div>
            </Card>
          </>
        )}
      </div>

      {/* -------------------------- Hộp xác nhận reset -------------------------- */}
      <AnimatePresence>
        {confirmReset && (
          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduce ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-title"
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 90,
              display: "grid",
              placeItems: "center",
              padding: 16,
              background: "rgba(2,6,12,.62)",
              backdropFilter: "blur(6px)",
              WebkitBackdropFilter: "blur(6px)",
            }}
            onClick={() => setConfirmReset(false)}
          >
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="glass-strong glow-edge"
              onClick={(e) => e.stopPropagation()}
              style={{ width: "100%", maxWidth: 430, padding: "20px 20px 17px", borderRadius: 14 }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 8 }}>
                <span
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: 30,
                    height: 30,
                    borderRadius: 8,
                    background: "var(--bad-bg)",
                    border: "1px solid color-mix(in srgb, var(--bad) 34%, transparent)",
                    color: "var(--bad)",
                    flex: "0 0 auto",
                  }}
                >
                  <AlertTriangle size={15} strokeWidth={1.9} />
                </span>
                <h2 id="reset-title" style={{ fontSize: 16, margin: 0, letterSpacing: "-0.02em" }}>
                  Khôi phục bản chuẩn gốc?
                </h2>
              </div>
              <p className="muted tiny" style={{ margin: "0 0 12px", lineHeight: 1.6 }}>
                Thao tác này thay toàn bộ <code>cms-content.json</code> bằng{" "}
                <code>cms-seed.json</code>. Mọi chỉnh sửa chưa xuất sẽ bị mất. Không thể hoàn tác
                ngoài việc nhập lại tệp đã xuất.
              </p>
              <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
                <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(false)}>
                  <X size={12} strokeWidth={2} /> Huỷ
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={resetToBaseline}
                  style={{
                    background: "linear-gradient(135deg, var(--bad), color-mix(in srgb, var(--bad) 72%, #000))",
                    borderColor: "transparent",
                    color: "#ffffff",
                    fontWeight: 650,
                  }}
                >
                  <RotateCcw size={12} strokeWidth={2} /> Xác nhận khôi phục
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ---------------------- Thanh hành động dính đáy ---------------------- */}
      <div
        className="no-print"
        style={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 30,
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "9px 16px",
          background: "var(--bg-elevated)",
          boxShadow: "0 -10px 30px -22px rgba(0,0,0,.5)",
          borderTop: "1px solid var(--line)",
          flexWrap: "wrap",
        }}
      >
        <span className="mono-label" style={{ fontSize: 9 }}>
          {dirty ? "BẢN NHÁP CHƯA LƯU" : "ĐÃ ĐỒNG BỘ"}
        </span>
        <Chip tone={validationErrors.length ? "bad" : dirty ? "warn" : "ok"}>
          {validationErrors.length ? `${validationErrors.length} lỗi` : dirty ? "Có thay đổi" : "Sạch"}
        </Chip>
        <div style={{ flex: 1 }} />
        <button type="button" className="btn btn-sm" onClick={exportJson} disabled={busyBackup !== null} title="Tải bản nháp về máy">
          <Download size={12} strokeWidth={1.9} />
          Xuất
        </button>
        <button type="button" className="btn btn-sm" onClick={() => setConfirmReset(true)} disabled={busyBackup !== null} title="Khôi phục bản chuẩn">
          <RotateCcw size={12} strokeWidth={1.9} />
          Khôi phục
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={save} disabled={saving || !dirty || validationErrors.length > 0}>
          {saving ? <Loader2 size={13} className="spin" /> : <UploadCloud size={13} strokeWidth={2} />}
          Lưu thay đổi
        </button>
      </div>
    </div>
  );
}

/* ------------------------------ Thành phần phụ ---------------------------- */

function Grid2({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 8 }}>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  invalid = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  invalid?: boolean;
}) {
  return (
    <label className="field">
      <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
        {label}
        {invalid && (
          <span className="tiny" style={{ color: "var(--bad)", fontWeight: 600 }}>
            • bắt buộc
          </span>
        )}
      </span>
      <input
        className={`input${type === "number" ? " num" : ""}`}
        type={type}
        value={value}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(e.target.value)}
        style={{
          fontFamily: type === "number" ? undefined : "var(--font-body)",
          borderColor: invalid ? "var(--bad)" : undefined,
        }}
      />
    </label>
  );
}

function Area({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <textarea
        className="input"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ fontFamily: "var(--font-body)", resize: "vertical", lineHeight: 1.55 }}
      />
    </label>
  );
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        border: "1px solid var(--line-soft)",
        borderRadius: 8,
        padding: "7px 9px",
        background: "color-mix(in srgb, var(--surface-solid) 32%, transparent)",
      }}
    >
      <div className="mono-label" style={{ fontSize: 9.5, marginBottom: 2 }}>{label}</div>
      <b className="num" style={{ fontSize: 13 }}>{value}</b>
    </div>
  );
}

function DecisionLogView() {
  const [log, setLog] = useState<Array<{ at: string; scenario: string; zmax: number; note: string; operator: string }> | null>(null);
  useEffect(() => {
    fetch("/api/decisions", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setLog(j.decisions ?? []))
      .catch(() => setLog([]));
  }, []);

  return (
    <Card title="Nhật ký quyết định" subtitle="Ghi từ trang Điều hành (chỉ xem)" actions={<Chip tone="neutral">{log ? `${log.length} bản ghi` : "…"}</Chip>}>
      {log == null ? (
        <p className="tiny faint" style={{ margin: 0 }}>Đang tải…</p>
      ) : log.length === 0 ? (
        <p className="tiny faint" style={{ margin: 0 }}>Chưa có bản ghi.</p>
      ) : (
        <div className="tbl-wrap" style={{ maxHeight: 260 }}>
          <div className="tbl-wrap"><table className="tbl">
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Người xác nhận</th>
                <th className="num">Zmax (m)</th>
                <th>Kịch bản</th>
              </tr>
            </thead>
            <tbody>
              {log.map((d, i) => (
                <tr key={`${d.at}-${i}`}>
                  <td className="num tiny">{fmtDateTimeISO(d.at)}</td>
                  <td className="tiny">{d.operator}</td>
                  <td className="num">{fmt(d.zmax, 2)}</td>
                  <td className="tiny muted">{d.scenario}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        <Chip tone="neutral">
          <AlertTriangle size={11} strokeWidth={2} /> Nhật ký không thay thế hồ sơ vận hành pháp lý
        </Chip>
      </div>
    </Card>
  );
}
