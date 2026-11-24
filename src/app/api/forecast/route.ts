import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * GET /api/forecast — mưa dự báo 72 giờ tới từ Open-Meteo.
 *
 * Vì sao là API riêng: dự báo là dữ liệu ĐỘNG, không thể nhúng vào bản tĩnh.
 * Nếu phòng thi không có mạng, route trả 503 kèm thông báo rõ ràng — giao diện
 * sẽ hiển thị trạng thái "không có kết nối" thay vì bịa số.
 */
export async function GET() {
  const lat = 16.0807;
  const lon = 108.0469;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=precipitation&forecast_days=4&timezone=Asia%2FBangkok`;

  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(9000),
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);

    const raw = (await res.json()) as {
      hourly?: { time?: string[]; precipitation?: Array<number | null> };
      elevation?: number;
    };
    const time = raw.hourly?.time;
    const precip = raw.hourly?.precipitation;
    if (!Array.isArray(time) || !Array.isArray(precip)) throw new Error("Phản hồi thiếu hourly");

    // Gộp 3 giờ một bước để nhẹ payload và khớp thang thời gian mô hình.
    const step = 3;
    const outT: string[] = [];
    const outP: number[] = [];
    for (let i = 0; i + step <= precip.length; i += step) {
      let s = 0;
      for (let j = 0; j < step; j++) s += precip[i + j] ?? 0;
      outT.push(time[i]);
      outP.push(Math.round(s * 10) / 10);
    }

    return NextResponse.json({
      ok: true,
      source: "Open-Meteo (dự báo)",
      lat,
      lon,
      gridElevationM: raw.elevation ?? null,
      fetchedAt: new Date().toISOString(),
      stepHours: step,
      time: outT,
      precipMm: outP,
    });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Không lấy được dự báo (có thể không có kết nối mạng). " +
          "Kịch bản dự báo tạm thời không dùng được; các kịch bản lũ thiết kế và ERA5 vẫn hoạt động.",
        detail: (e as Error).message,
      },
      { status: 503 },
    );
  }
}
