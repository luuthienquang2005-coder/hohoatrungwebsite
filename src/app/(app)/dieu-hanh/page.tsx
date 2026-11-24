import type { Metadata } from "next";
import {
  getCompactMonitoring,
  getCms,
  getEra5,
  getMonitoring,
  getRecovered,
} from "@/lib/data";
import { readDecisions } from "@/lib/store";
import { OperationsView } from "@/components/operations/OperationsView";

export const metadata: Metadata = { title: "Điều hành & Kịch bản lũ" };
export const dynamic = "force-dynamic";

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"] as const;

export default async function Page() {
  const cms = getCms();
  const R = getRecovered();
  const era = getEra5();
  const mon = getMonitoring();
  const series = getCompactMonitoring();
  const decisions = await readDecisions();

  const evap = R.hydrology.ton_that_boc_hoi_thang as unknown as Record<string, number>;
  const BH = ROMAN.map((r) => evap[r] ?? 0);

  const wb = {
    thang: R.waterBalance.thang,
    Wden: R.waterBalance.Wden,
    WNN: R.waterBalance.WNN,
    WSH: R.waterBalance.WSH,
    WCN: R.waterBalance.WCN,
    BH,
    capacity: {
      SH_m3s: (R.waterBalance.capacity?.Q_sinh_hoat_m3s?.value as number) ?? 0.015,
      CN_m3s:
        ((R.waterBalance.capacity?.Q_cong_nghiep_m3ngay?.value as number) ?? 8500) / 86400,
    },
    reportNote: R.waterBalance.nhan_xet_cua_bao_cao,
  };

  const years = mon.summary.map((s) => s.year);

  return (
    <OperationsView
      series={series}
      years={years}
      yearly={mon.summary.map((s) => ({
        year: s.year,
        count: s.count,
        min: s.min,
        max: s.max,
        mean: s.mean,
      }))}
      era={{
        rows: era.rows,
        stats: era.stats,
        fetchedAt: String((era._provenance as Record<string, unknown>).fetchedAt ?? ""),
        point: {
          lat: Number(((era._provenance as Record<string, unknown>).point as Record<string, unknown>)?.lat ?? 16.0807),
          lon: Number(((era._provenance as Record<string, unknown>).point as Record<string, unknown>)?.lon ?? 108.0469),
          gridElevationM: Number(
            ((era._provenance as Record<string, unknown>).point as Record<string, unknown>)?.gridElevationM ?? 0,
          ) || null,
        },
      }}
      wb={wb}
      questions={cms.decisionQuestions}
      initialDecisionLog={decisions}
      monitoringMeta={{
        points: mon.integrity.points,
        first: mon.integrity.first_date,
        last: mon.integrity.last_date,
        min: mon.integrity.min,
        max: mon.integrity.max,
      }}
    />
  );
}
