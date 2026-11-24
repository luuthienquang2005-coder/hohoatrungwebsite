import type { Metadata } from "next";
import { WebGISClient } from "@/components/webgis/WebGISClient";

/** Nội dung do CMS cung cấp → render tại thời điểm request. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Bản đồ WebGIS" };

export default function Page() {
  return <WebGISClient />;
}
