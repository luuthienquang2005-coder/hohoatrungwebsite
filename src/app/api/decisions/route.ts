import { NextResponse } from "next/server";
import { appendDecision, readDecisions } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/decisions — nhật ký vận hành, mới nhất trước. */
export async function GET() {
  try {
    const decisions = await readDecisions();
    return NextResponse.json({ ok: true, decisions });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

/**
 * POST /api/decisions — ghi nhận người vận hành đã xác nhận một kịch bản.
 * Đây là "con người xác nhận" trong mô hình DSS; hệ thống không tự ra quyết định.
 */
export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Dữ liệu gửi lên không phải JSON." }, { status: 400 });
  }

  try {
    const decisions = await appendDecision(body);
    return NextResponse.json({ ok: true, decisions });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 422 });
  }
}
