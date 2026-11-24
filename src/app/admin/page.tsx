import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession, usingDefaultCredentials } from "@/lib/auth";
import { readCms } from "@/lib/store";
import { getLatestReading, getMonitoring } from "@/lib/data";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata: Metadata = { title: "Quản trị nội dung" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  const user = await verifySession(token);
  // Middleware đã chặn; kiểm tra lại để chắc chắn trang không lộ nội dung.
  if (!user) redirect("/admin/login");

  const cms = await readCms();
  const mon = getMonitoring();
  const latest = getLatestReading();

  return (
    <AdminDashboard
      initial={cms}
      monitoring={{
        points: mon.integrity.points,
        first: mon.integrity.first_date,
        last: mon.integrity.last_date,
        latest,
        numeric: mon.integrity.numeric_values,
        missing: mon.integrity.missing_values,
      }}
      user={user}
      defaultCredentials={usingDefaultCredentials()}
    />
  );
}
