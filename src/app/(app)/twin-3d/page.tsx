import type { Metadata } from "next";
import { Twin3DClient } from "@/components/twin3d/Twin3DClient";

/** Nội dung do CMS cung cấp → render tại thời điểm request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Địa hình 3D & BIM" };

export default function Page() {
  return <Twin3DClient />;
}
