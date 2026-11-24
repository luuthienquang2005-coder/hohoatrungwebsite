"use client";

/**
 * Câu hỏi quyết định & Nhật ký vận hành.
 *
 * Nhật ký được ghi THẬT xuống `data/decision-log.json` qua `/api/decisions`.
 * Đây là bước "con người xác nhận" — hệ thống không tự ra quyết định.
 */

import { useCallback, useEffect, useState, memo } from "react";
import { Check, CircleHelp, Loader2, NotebookPen, ShieldAlert } from "lucide-react";
import { Card, Chip, Note } from "@/components/ui/primitives";
import { fmt, fmtDateTimeISO, fmtSigned } from "@/lib/format";

export interface DecisionEntry {
  at: string;
  scenario: string;
  zmax: number;
  note: string;
  operator: string;
}

function DecisionPanelInner({
  questions,
  current,
  initial = [],
  onLogged,
}: {
  questions: Array<{ q: string; answer: string; note: string }>;
  current: { scenario: string; zmax: number; level: number } | null;
  /** Nhật ký nạp sẵn từ máy chủ (tránh nháy trống khi mới mở trang). */
  initial?: DecisionEntry[];
  onLogged: (list: DecisionEntry[]) => void;
}) {
  const [log, setLog] = useState<DecisionEntry[]>(initial);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [operator, setOperator] = useState("Người vận hành (demo)");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/decisions", { cache: "no-store" });
      const json = (await res.json()) as { ok: boolean; decisions?: DecisionEntry[] };
      if (json.ok && json.decisions) {
        setLog(json.decisions);
        onLogged(json.decisions);
      }
    } catch {
      setError("Không đọc được nhật ký.");
    } finally {
      setLoading(false);
    }
  }, [onLogged]);

  useEffect(() => {
    // Đã có dữ liệu từ server thì không cần gọi lại ngay.
    if (initial.length > 0) {
      setLoading(false);
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = async () => {
    if (!current) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/decisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          at: new Date().toISOString(),
          scenario: current.scenario,
          zmax: Math.round(current.zmax * 100) / 100,
          note: note || "Xác nhận theo dõi kịch bản, chưa có hành động điều khiển.",
          operator: operator.trim() || "Người vận hành",
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        decisions?: DecisionEntry[];
        error?: string;
      };
      if (!json.ok) throw new Error(json.error ?? "Ghi nhật ký thất bại");
      if (json.decisions) {
        setLog(json.decisions);
        onLogged(json.decisions);
      }
      setNote("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toneOf = (answer: string) =>
    /^Có$/.test(answer) ? "info" : /một phần/i.test(answer) ? "warn" : "neutral";

  const yesCount = questions.filter((q) => /^Có$/.test(q.answer)).length;

  return (
    <Card
      title="Câu hỏi quyết định & Nhật ký vận hành"
      subtitle="Hệ thống trả lời được câu nào, chưa được câu nào"
      actions={
        <Chip tone="info">
          {yesCount}/{questions.length} đạt
        </Chip>
      }
    >
      <div style={{ display: "grid", gap: 6, marginBottom: 14 }}>
        {questions.map((q) => (
          <div
            key={q.q}
            style={{
              display: "grid",
              gridTemplateColumns: "1fr auto",
              gap: 10,
              alignItems: "start",
              paddingBottom: 6,
              borderBottom: "1px solid var(--line)",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, display: "flex", gap: 6, alignItems: "flex-start" }}>
                <CircleHelp
                  size={13}
                  strokeWidth={1.7}
                  color="var(--faint)"
                  style={{ marginTop: 3, flex: "0 0 auto" }}
                />
                <span>{q.q}</span>
              </div>
              <div className="tiny faint" style={{ marginLeft: 19, lineHeight: 1.45 }}>
                {q.note}
              </div>
            </div>
            <Chip tone={toneOf(q.answer)}>{q.answer}</Chip>
          </div>
        ))}
      </div>

      <div
        style={{
          border: "1px solid var(--line-strong)",
          borderRadius: 9,
          padding: 12,
          background: "var(--surface-2)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div
          className="mono-label"
          style={{ marginBottom: 7, display: "flex", alignItems: "center", gap: 5 }}
        >
          <NotebookPen size={11} strokeWidth={1.9} color="var(--accent-2)" />
          Xác nhận của người vận hành
        </div>

        {current ? (
          <>
            <div className="tiny muted" style={{ marginBottom: 8, lineHeight: 1.55 }}>
              Kịch bản: <b style={{ color: "var(--ink)" }}>{current.scenario}</b>
              <br />
              Mực nước đỉnh <b className="num" style={{ color: "var(--accent-2)" }}>{fmtSigned(current.zmax)} m</b>
              {" · "}Z₀ <b className="num">{fmtSigned(current.level)} m</b>
            </div>
            <div style={{ display: "grid", gap: 6, marginBottom: 9 }}>
              <input
                className="input"
                value={operator}
                onChange={(e) => setOperator(e.target.value)}
                placeholder="Tên người xác nhận"
                aria-label="Tên người xác nhận"
                style={{ fontFamily: "var(--font-body)", fontSize: 12 }}
              />
              <input
                className="input"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú (không bắt buộc)"
                aria-label="Ghi chú"
                style={{ fontFamily: "var(--font-body)", fontSize: 12 }}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={submit}
              disabled={saving}
              style={{ width: "100%" }}
            >
              {saving ? <Loader2 size={13} className="spin" /> : <Check size={13} strokeWidth={2.2} />}
              Ghi nhận đã xem xét kịch bản
            </button>
            <div style={{ marginTop: 8 }}>
              <Note tone="info" label="Lưu ý">
                Thao tác này chỉ ghi nhật ký hỗ trợ ra quyết định. Hệ thống không gửi lệnh tới
                cống hay cửa van.
              </Note>
            </div>
          </>
        ) : (
          <p className="tiny muted" style={{ margin: 0 }}>
            Chọn một kịch bản ở trên để có thể ghi nhận.
          </p>
        )}

        {error && (
          <p className="tiny" style={{ color: "var(--bad)", marginTop: 6, marginBottom: 0 }}>
            {error}
          </p>
        )}
      </div>

      <div style={{ marginTop: 12 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 6,
          }}
        >
          <span className="mono-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <ShieldAlert size={10} strokeWidth={1.9} color="var(--accent-2)" />
            Nhật ký ({log.length})
          </span>
          {loading && <Loader2 size={12} className="spin" />}
        </div>
        {log.length === 0 && !loading ? (
          <p className="tiny faint" style={{ margin: 0 }}>
            Chưa có bản ghi nào.
          </p>
        ) : (
          <div
            className="scroll"
            style={{ maxHeight: 190, overflowY: "auto", display: "grid", gap: 7 }}
          >
            {log.map((d, i) => (
              <div
                key={`${d.at}-${i}`}
                style={{
                  borderLeft: "2px solid var(--accent)",
                  background: "color-mix(in srgb, var(--accent) 5%, transparent)",
                  borderRadius: "0 6px 6px 0",
                  padding: "5px 8px",
                  fontSize: 11.5,
                  lineHeight: 1.5,
                }}
              >
                <div style={{ display: "flex", gap: 6, alignItems: "baseline", flexWrap: "wrap" }}>
                  <b className="num" style={{ fontSize: 11 }}>
                    {fmtDateTimeISO(d.at)}
                  </b>
                  <span className="faint">·</span>
                  <span>{d.operator}</span>
                  <span className="faint">·</span>
                  <span className="num">Zmax {fmt(d.zmax, 2)} m</span>
                </div>
                <div className="muted">{d.scenario}</div>
                {d.note && <div className="faint tiny">{d.note}</div>}
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

/** Memo hoá: chỉ vẽ lại khi props thực sự đổi. */
export const DecisionPanel = memo(DecisionPanelInner);
