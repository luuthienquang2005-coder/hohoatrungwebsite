import { NextResponse } from "next/server";
import { readCms, resetCmsToSeed, writeCms } from "@/lib/store";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Đọc phiên từ cookie (route handler tự cắt chuỗi cookie). */
async function requireUser(req: Request): Promise<string | null> {
  const cookie = req.headers.get("cookie") ?? "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`));
  return verifySession(m ? decodeURIComponent(m[1]) : null);
}

/** GET /api/cms — nội dung hiện hành (công khai, giống bản site đang hiển thị). */
export async function GET() {
  try {
    const cms = await readCms();
    return NextResponse.json({ ok: true, cms });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

/** PUT /api/cms — ghi toàn bộ nội dung (yêu cầu đăng nhập). */
export async function PUT(req: Request) {
  const user = await requireUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hạn." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu gửi lên không phải JSON." }, { status: 400 });
  }

  try {
    const saved = await writeCms(body);
    return NextResponse.json({ ok: true, cms: saved, by: user });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 422 });
  }
}

/** POST /api/cms — thao tác đặc biệt: reset về bản chuẩn gốc. */
export async function POST(req: Request) {
  const user = await requireUser(req);
  if (!user) {
    return NextResponse.json({ ok: false, error: "Chưa đăng nhập hoặc phiên đã hết hạn." }, { status: 401 });
  }

  let body: { action?: string } = {};
  try {
    body = (await req.json()) as { action?: string };
  } catch {
    /* cho phép body rỗng */
  }

  if (body.action !== "reset") {
    return NextResponse.json({ ok: false, error: "Hành động không hỗ trợ." }, { status: 400 });
  }

  try {
    const cms = await resetCmsToSeed();
    return NextResponse.json({ ok: true, cms, by: user });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}
