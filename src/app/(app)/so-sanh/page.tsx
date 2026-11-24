import type { Metadata } from "next";
import { getEra5, getRecovered } from "@/lib/data";
import { CompareView } from "@/components/compare/CompareView";

/** Nội dung do CMS cung cấp → render tại thời điểm request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "So sánh Kịch bản A/B" };

export default function Page() {
  const era = getEra5();
  getRecovered(); // giữ nhịp nạp dữ liệu chung (ném lỗi sớm nếu hỏng)
  const prov = era._provenance as Record<string, unknown>;
  const point = (prov.point ?? {}) as Record<string, unknown>;

  return (
    <CompareView
      era={{
        rows: era.rows,
        stats: era.stats,
        fetchedAt: String(prov.fetchedAt ?? ""),
        point: {
          lat: Number(point.lat ?? 16.0807),
          lon: Number(point.lon ?? 108.0469),
          gridElevationM: point.gridElevationM == null ? null : Number(point.gridElevationM),
        },
      }}
    />
  );
}
