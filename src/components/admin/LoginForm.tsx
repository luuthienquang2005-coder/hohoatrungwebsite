"use client";

/**
 * Đăng nhập quản trị — thẻ kính tối "Spatial Command".
 *
 * Gửi POST /api/auth/login; thành công thì máy chủ đặt cookie phiên httpOnly
 * (HMAC-SHA256, 8 giờ) và chuyển tới `next` (chỉ trong phạm vi /admin).
 *
 * Thẻ trình bày: logo Trường Đại học Thủy lợi, gợi ý tài khoản demo (chỉ hiện khi
 * máy chủ còn dùng mật khẩu mặc định), trạng thái lỗi rõ ràng ngay trong thẻ.
 */

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Chip, Note } from "@/components/ui/primitives";

export function LoginForm({
  demoUser = "admin",
  defaultCredentials = true,
}: {
  /** Tên đăng nhập mặc định do máy chủ cấu hình (ADMIN_USER). */
  demoUser?: string;
  /** TRUE khi máy chủ vẫn dùng ADMIN_PASSWORD mặc định → hiện gợi ý demo. */
  defaultCredentials?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const reduce = useReducedMotion();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, password }),
      });
      const json = (await res.json()) as { ok: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error ?? "Đăng nhập thất bại.");
        return;
      }
      const next = params?.get("next") ?? "/admin";
      router.replace(next.startsWith("/admin") ? next : "/admin");
      router.refresh();
    } catch {
      setError("Không kết nối được máy chủ. Kiểm tra kết nối rồi thử lại.");
    } finally {
      setBusy(false);
    }
  };

  const fillDemo = () => {
    setUser(demoUser);
    setPassword("HoaTrung@2026");
    setError(null);
  };

  const fieldStyle: React.CSSProperties = {
    fontFamily: "var(--font-body)",
    paddingLeft: 34,
    height: 38,
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "40px 16px",
        position: "relative",
      }}
    >
      {/* Quầng sáng + lưới đồng mức trang trí */}
      <div
        aria-hidden
        className="grid-lines"
        style={{
          position: "absolute",
          inset: 0,
          opacity: 0.5,
          maskImage: "radial-gradient(ellipse 62% 58% at 50% 34%, #000 20%, transparent 76%)",
          WebkitMaskImage: "radial-gradient(ellipse 62% 58% at 50% 34%, #000 20%, transparent 76%)",
          pointerEvents: "none",
        }}
      />

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        style={{ width: "100%", maxWidth: 430, position: "relative" }}
      >
        {/* Thương hiệu */}
        <div style={{ display: "flex", alignItems: "center", gap: 11, marginBottom: 15 }}>
          <span
            style={{
              display: "grid",
              placeItems: "center",
              width: 42,
              height: 48,
              borderRadius: 10,
              border: "1px solid var(--line-strong)",
              background: "linear-gradient(150deg, rgba(6,182,212,.18), rgba(99,102,241,.12))",
              boxShadow: "0 0 26px -10px var(--accent-glow)",
              flex: "0 0 auto",
            }}
          >
            <Image src="/twin-data/brand/tlu-logo.png" alt="Trường Đại học Thủy lợi" width={26} height={32} priority />
          </span>
          <div style={{ minWidth: 0 }}>
            <div
              className="mono-label"
              style={{ fontSize: 8.5, letterSpacing: ".17em", color: "var(--accent-2)", lineHeight: 1.3 }}
            >
              ADMIN CMS · HỒ HÒA TRUNG
            </div>
            <b style={{ fontSize: 15, letterSpacing: "-0.02em", fontFamily: "var(--font-display)", lineHeight: 1.3 }}>
              HT-HydroTwin
            </b>
          </div>
          <div style={{ flex: 1 }} />
          <Chip tone="ok" title="Phiên mã hoá HMAC-SHA256, cookie httpOnly">
            <ShieldCheck size={11} strokeWidth={2} />
            Bảo mật
          </Chip>
        </div>

        <div
          className="glass-strong glow-edge"
          style={{ padding: "22px 22px 19px", borderRadius: 16, position: "relative", overflow: "hidden" }}
        >
          <span
            aria-hidden
            style={{
              position: "absolute",
              inset: "0 0 auto 0",
              height: 2,
              background: "linear-gradient(90deg, transparent, var(--accent), var(--accent-2), transparent)",
              opacity: 0.85,
            }}
          />

          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
            <span
              style={{
                display: "grid",
                placeItems: "center",
                width: 27,
                height: 27,
                borderRadius: 8,
                border: "1px solid var(--line-strong)",
                background: "var(--accent-soft)",
                color: "var(--accent-2)",
                flex: "0 0 auto",
              }}
            >
              <LockKeyhole size={14} strokeWidth={1.8} />
            </span>
            <h1 style={{ fontSize: 17.5, margin: 0, letterSpacing: "-0.025em" }}>Đăng nhập Quản trị</h1>
          </div>
          <p className="tiny muted" style={{ margin: "0 0 16px", lineHeight: 1.6 }}>
            Khu vực dành cho đơn vị quản lý biên tập nội dung công bố của bản sao số.
          </p>

          <form onSubmit={submit} style={{ display: "grid", gap: 11 }}>
            <label className="field">
              <span>Tên đăng nhập</span>
              <div style={{ position: "relative" }}>
                <ShieldCheck
                  size={14}
                  strokeWidth={1.8}
                  color="var(--faint)"
                  style={{ position: "absolute", left: 11, top: 12, pointerEvents: "none" }}
                />
                <input
                  className="input"
                  value={user}
                  onChange={(e) => setUser(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  required
                  aria-invalid={error ? true : undefined}
                  aria-label="Tên đăng nhập"
                  style={{ ...fieldStyle, borderColor: error ? "var(--bad)" : undefined }}
                />
              </div>
            </label>

            <label className="field">
              <span>Mật khẩu</span>
              <div style={{ position: "relative" }}>
                <KeyRound
                  size={14}
                  strokeWidth={1.8}
                  color="var(--faint)"
                  style={{ position: "absolute", left: 11, top: 12, pointerEvents: "none" }}
                />
                <input
                  className="input"
                  type={showPass ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                  aria-invalid={error ? true : undefined}
                  aria-label="Mật khẩu"
                  style={{ ...fieldStyle, paddingRight: 38, borderColor: error ? "var(--bad)" : undefined }}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  aria-pressed={showPass}
                  style={{
                    position: "absolute",
                    right: 4,
                    top: 4,
                    width: 30,
                    height: 30,
                    display: "grid",
                    placeItems: "center",
                    border: 0,
                    borderRadius: 6,
                    background: "transparent",
                    color: "var(--muted)",
                    cursor: "pointer",
                  }}
                >
                  {showPass ? <EyeOff size={14} strokeWidth={1.8} /> : <Eye size={14} strokeWidth={1.8} />}
                </button>
              </div>
            </label>

            {error && (
              <motion.div
                role="alert"
                initial={reduce ? false : { opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
              >
                <Note tone="bad" label="Đăng nhập thất bại">
                  {error}
                </Note>
              </motion.div>
            )}

            <button type="submit" className="btn btn-primary" disabled={busy} style={{ marginTop: 2, padding: "9px 14px" }}>
              {busy ? <Loader2 size={14} className="spin" /> : <LockKeyhole size={14} strokeWidth={2} />}
              {busy ? "Đang xác thực…" : "Đăng nhập"}
            </button>
          </form>

          {defaultCredentials && (
            <div
              style={{
                marginTop: 14,
                padding: "9px 11px",
                borderRadius: 9,
                border: "1px solid var(--line)",
                background: "color-mix(in srgb, var(--surface-solid) 44%, transparent)",
              }}
            >
              <div className="mono-label" style={{ fontSize: 9, marginBottom: 5, display: "flex", alignItems: "center", gap: 5 }}>
                <KeyRound size={10} strokeWidth={2} />
                Tài khoản demo
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="tiny muted">Tên:</span>
                <code className="num" style={{ fontSize: 11.5, color: "var(--accent-2)" }}>{demoUser}</code>
                <span className="tiny faint">/</span>
                <span className="tiny muted">Mật khẩu:</span>
                <code className="num" style={{ fontSize: 11.5, color: "var(--accent-2)" }}>HoaTrung@2026</code>
                <div style={{ flex: 1 }} />
                <button type="button" className="btn btn-sm btn-ghost" onClick={fillDemo}>
                  Điền nhanh
                </button>
              </div>
            </div>
          )}

          <div
            className="tiny faint"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              marginTop: 13,
              paddingTop: 11,
              borderTop: "1px solid var(--line-soft)",
              lineHeight: 1.5,
            }}
          >
            <ShieldCheck size={11} strokeWidth={1.9} color="var(--ok)" style={{ flex: "0 0 auto" }} />
            Phiên 8 giờ · HMAC-SHA256 · cookie httpOnly. Đổi ADMIN_PASSWORD và SESSION_SECRET trong
            <code style={{ marginLeft: 3 }}>.env.local</code> trước khi triển khai.
          </div>
        </div>

        <p style={{ marginTop: 14, marginBottom: 0, textAlign: "center" }}>
          <Link
            href="/"
            className="tiny"
            style={{ color: "var(--accent-2)", display: "inline-flex", alignItems: "center", gap: 5, textDecoration: "none" }}
          >
            <ArrowLeft size={12} strokeWidth={1.9} />
            Về trang chính của bản sao số
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
