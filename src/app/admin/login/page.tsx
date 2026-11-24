import type { Metadata } from "next";
import { Suspense } from "react";
import { adminUser, usingDefaultCredentials } from "@/lib/auth";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Đăng nhập quản trị" };

export default function Page() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div
            className="glass-strong"
            style={{ width: "100%", maxWidth: 360, padding: "22px 20px", borderRadius: 16 }}
          >
            <div className="mono-label" style={{ fontSize: 9, color: "var(--accent-2)", marginBottom: 8 }}>
              ADMIN CMS · HỒ HÒA TRUNG
            </div>
            <div
              style={{
                height: 10,
                width: "62%",
                borderRadius: 6,
                background: "color-mix(in srgb, var(--ink) 10%, transparent)",
                marginBottom: 9,
              }}
            />
            <div
              style={{
                height: 10,
                width: "86%",
                borderRadius: 6,
                background: "color-mix(in srgb, var(--ink) 7%, transparent)",
                marginBottom: 18,
              }}
            />
            <div className="tiny faint">Đang tải biểu mẫu đăng nhập…</div>
          </div>
        </div>
      }
    >
      <LoginForm demoUser={adminUser()} defaultCredentials={usingDefaultCredentials()} />
    </Suspense>
  );
}
