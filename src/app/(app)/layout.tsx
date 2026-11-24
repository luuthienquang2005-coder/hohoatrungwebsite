import type { ReactNode } from "react";
import { getCms, getLatestReading, getRecovered } from "@/lib/data";
import { AppProviders } from "@/components/layout/AppProviders";
import { AppShell } from "@/components/layout/AppShell";

/**
 * Layout của toàn bộ ứng dụng chính (trừ /portal và /admin).
 * Nạp dữ liệu CMS + mốc cao trình ở phía máy chủ rồi truyền xuống provider.
 */
/**
 * Render tại thời điểm request: nội dung CMS do Admin sửa phải hiện ngay,
 * không chờ build lại.
 */
export const dynamic = "force-dynamic";

export default function AppLayout({ children }: { children: ReactNode }) {
  const cms = getCms();
  const R = getRecovered();
  const latest = getLatestReading();
  const L = R.levels.values;

  const levels = {
    MNC: L.MNC.value,
    MNDBT: L.MNDBT.value,
    MNLTK: L.MNLTK.value,
    MNLKT: L.MNLKT.value,
    MNPMF: L.MNPMF.value,
    dinh: L.dinh.value,
    tcs: L.tcs.value,
    dayCong: L.day_cong.value,
  };

  const initialWaterLevel = latest?.mn ?? levels.MNDBT;

  return (
    <AppProviders
      levels={levels}
      latest={latest}
      conflicts={cms.conflicts}
      steps={cms.presentation}
      initialWaterLevel={initialWaterLevel}
    >
      <AppShell
        maturityLevel="Mức 3 · Hồ sơ & Mô phỏng"
        maturityLabel="Mục tiêu Mức 4 (SCADA/IoT); không hướng tới Mức 5"
      >
        {children}
      </AppShell>
    </AppProviders>
  );
}
