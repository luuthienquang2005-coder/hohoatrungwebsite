import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

/**
 * Bảo vệ toàn bộ /admin/* (trừ /admin/login).
 * Kiểm tra chữ ký HMAC của cookie phiên; không hợp lệ thì chuyển về trang đăng nhập.
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  if (pathname === "/admin/login") return NextResponse.next();

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const user = await verifySession(token);

  if (!user) {
    const url = req.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    const next = pathname + (search || "");
    if (next && next !== "/admin") url.searchParams.set("next", next);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
