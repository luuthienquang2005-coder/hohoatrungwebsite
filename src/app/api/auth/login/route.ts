import { NextResponse } from "next/server";
import { z } from "zod";
import {
  SESSION_COOKIE,
  checkCredentials,
  createSession,
  sessionCookieOptions,
  usingDefaultCredentials,
  verifySession,
} from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LoginBody = z.object({
  user: z.string().min(1),
  password: z.string().min(1),
});

/** POST /api/auth/login */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu gửi lên không phải JSON." }, { status: 400 });
  }

  const parsed = LoginBody.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Thiếu tên đăng nhập hoặc mật khẩu." }, { status: 400 });
  }

  if (!checkCredentials(parsed.data.user, parsed.data.password)) {
    // Không tiết lộ phần nào sai.
    return NextResponse.json(
      { ok: false, error: "Tên đăng nhập hoặc mật khẩu không đúng." },
      { status: 401 },
    );
  }

  const token = await createSession(parsed.data.user);
  const res = NextResponse.json({
    ok: true,
    user: parsed.data.user,
    defaultCredentials: usingDefaultCredentials(),
  });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return res;
}

/** DELETE /api/auth/login — đăng xuất. */
export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(), maxAge: 0 });
  return res;
}

/** GET /api/auth/login — kiểm tra phiên hiện tại. */
export async function GET(req: Request) {
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  const user = await verifySession(m ? decodeURIComponent(m[1]) : null);
  return NextResponse.json({ ok: Boolean(user), user });
}
