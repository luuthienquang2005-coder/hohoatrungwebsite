import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ExternalLink, LogOut, ShieldCheck } from "lucide-react";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Chip, StatusDot } from "@/components/ui/primitives";

/**
 * Khung khu vực quản trị — bề mặt "Spatial Command".
 *
 * Bố cục: lớp nền lưới/khí quyển + thanh lệnh mỏng 56 px (định danh, người dùng
 * đang đăng nhập, lối về trang chính, đổi Dark/Light, đăng xuất). Trang đăng nhập
 * (chưa có phiên) chỉ nhận lớp nền, không có thanh lệnh.
 *
 * Đăng xuất dùng Server Action xoá cookie httpOnly rồi chuyển về /admin/login —
 * không cần JS phía máy khách và cookie không bao giờ lộ ra client.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const jar = await cookies();
  const user = await verifySession(jar.get(SESSION_COOKIE)?.value);

  async function logoutAction() {
    "use server";
    const store = await cookies();
    store.delete(SESSION_COOKIE);
    redirect("/admin/login");
  }

  return (
    <div style={{ minHeight: "100vh", position: "relative", isolation: "isolate" }}>
      {/* Lớp khí quyển + lưới đồng mức rất mảnh cho bề mặt chỉ huy */}
      <div
        aria-hidden
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 0,
          pointerEvents: "none",
          background:
            "radial-gradient(ellipse 70% 46% at 82% -8%, rgba(6,182,212,.14), transparent 60%)," +
            "radial-gradient(ellipse 46% 40% at 0% 104%, rgba(99,102,241,.1), transparent 62%)",
        }}
      />

      <div style={{ position: "relative", zIndex: 1 }}>
        {user && (
          <header
            className="no-print"
            style={{
              height: 56,
              position: "sticky",
              top: 0,
              zIndex: 40,
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "0 14px",
              background: "linear-gradient(180deg, rgba(9,18,32,.92), rgba(6,12,22,.86))",
              borderBottom: "1px solid var(--line)",
              backdropFilter: "blur(22px) saturate(150%)",
              WebkitBackdropFilter: "blur(22px) saturate(150%)",
            }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute",
                inset: "0 0 auto 0",
                height: 2,
                background: "linear-gradient(90deg, transparent, var(--accent), var(--bim), var(--accent-2), transparent)",
                opacity: 0.7,
              }}
            />

            <Link
              href="/admin"
              style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0, textDecoration: "none", color: "inherit" }}
            >
              <span
                style={{
                  display: "grid",
                  placeItems: "center",
                  width: 31,
                  height: 35,
                  borderRadius: 8,
                  border: "1px solid var(--line-strong)",
                  background: "linear-gradient(150deg, rgba(6,182,212,.16), rgba(99,102,241,.1))",
                  flex: "0 0 auto",
                  boxShadow: "0 0 18px -8px var(--accent-glow)",
                }}
              >
                <Image src="/twin-data/brand/tlu-logo.png" alt="Trường Đại học Thủy lợi" width={19} height={24} priority />
              </span>
              <span style={{ minWidth: 0 }}>
                <span
                  className="mono-label topbar-sub"
                  style={{ display: "block", fontSize: 8.5, letterSpacing: ".16em", color: "var(--accent-2)", lineHeight: 1.2 }}
                >
                  ADMIN CMS · HỒ HÒA TRUNG
                </span>
                <b
                  style={{
                    display: "block",
                    fontSize: 13.5,
                    fontWeight: 650,
                    letterSpacing: "-0.015em",
                    lineHeight: 1.3,
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  Quản trị nội dung
                </b>
              </span>
            </Link>

            <div style={{ flex: 1 }} />

            <span className="topbar-status" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <StatusDot tone="ok" pulse size={6} />
              <span className="mono-label" style={{ fontSize: 9 }}>
                PHIÊN 8 GIỜ
              </span>
            </span>

            <Chip tone="info" title="Tài khoản đang đăng nhập">
              <ShieldCheck size={11} strokeWidth={2} />
              {user}
            </Chip>

            <Link href="/" className="btn btn-sm" title="Về trang chính của bản sao số">
              <ExternalLink size={12} strokeWidth={1.9} />
              <span className="hidden sm:inline">Trang chính</span>
            </Link>

            <ThemeToggle />

            <form action={logoutAction}>
              <button type="submit" className="btn btn-sm" title="Đăng xuất khỏi khu vực quản trị">
                <LogOut size={12} strokeWidth={1.9} />
                <span className="hidden md:inline">Đăng xuất</span>
              </button>
            </form>
          </header>
        )}

        {children}
      </div>
    </div>
  );
}
