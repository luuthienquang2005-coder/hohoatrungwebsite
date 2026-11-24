import type { Metadata } from "next";
import {
  getBaselineSummary,
  getCms,
  getLegacyUi,
  getMonitoring,
  getRecovered,
} from "@/lib/data";
import { OverviewView } from "@/components/overview/OverviewView";
import { area } from "@/lib/hydrology/interpolation";
import { ZFV } from "@/lib/hydrology/fixtures";

/** Nội dung do CMS cung cấp → render tại thời điểm request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Giới thiệu & Hồ sơ" };

export default function Page() {
  const cms = getCms();
  const R = getRecovered();
  const base = getBaselineSummary();
  const mon = getMonitoring();
  const legacy = getLegacyUi();
  const V = R.volumes;
  const docs = cms.documents;
  const pages = docs.reduce((s, d) => s + (d.pages ?? 0), 0);

  return (
    <OverviewView
      cms={cms}
      volumes={{
        Vtb: V.Vtb.value,
        Vh: V.Vh.value,
        Vc: V.Vc.value,
      }}
      catchment={R.catchment.Flv.value as number}
      surfaceAtMndbt={area(R.levels.values.MNDBT.value, { zfv: ZFV }) / 1e6}
      validation={R.validation.results
        .filter((v) => /P=1%|P=0,2%|tại MNDBT|tại MNC/.test(v.scenario))
        .map((v) => ({
          scenario: v.scenario,
          engine: v.engine,
          published: v.published,
          verdict: v.verdict,
        }))}
      counts={{
        dems: base.terrains,
        reservoirTerrains: base.reservoirTerrains,
        damTerrains: base.damTerrains,
        terrainYears: base.terrainYears,
        bimTriangles: base.bimTriangles,
        bimElements: base.bimElements,
        bimMeshes: base.bimMeshes,
        bimGroups: base.bimGroups,
        webgisLayers: base.webgisLayers,
        monitoringDays: mon.integrity.points,
        docs: docs.length,
        pages,
      }}
      gti={legacy.gti}
    />
  );
}
