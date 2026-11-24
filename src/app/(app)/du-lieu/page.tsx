import type { Metadata } from "next";
import {
  getBaselineSummary,
  getCms,
  getMonitoring,
  getRecovered,
} from "@/lib/data";
import { DataTrustView } from "@/components/data-trust/DataTrustView";

/** Nội dung do CMS cung cấp → render tại thời điểm request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dữ liệu & Độ tin cậy" };

export default function Page() {
  const cms = getCms();
  const R = getRecovered();
  const mon = getMonitoring();
  const base = getBaselineSummary();

  return (
    <DataTrustView
      cms={cms}
      validation={R.validation.results}
      validationMethod={`${R.validation.method} ${R.validation.conclusion}`}
      monitoring={{
        points: mon.integrity.points,
        first: mon.integrity.first_date,
        last: mon.integrity.last_date,
        gaps: mon.integrity.date_gaps,
        numeric: mon.integrity.numeric_values,
        missing: mon.integrity.missing_values,
        min: mon.integrity.min,
        max: mon.integrity.max,
      }}
      baseline={{
        terrains: base.terrains,
        reservoirTerrains: base.reservoirTerrains,
        damTerrains: base.damTerrains,
        terrainYears: base.terrainYears,
        bimElements: base.bimElements,
        bimTriangles: base.bimTriangles,
        bimMeshes: base.bimMeshes,
        webgisLayers: base.webgisLayers,
        engineBytes: base.engineBytes,
      }}
      systemDoesNot={[R.systemBoundaries.dieu_khien]}
    />
  );
}
