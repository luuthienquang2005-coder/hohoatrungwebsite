/**
 * map-nho.tsx — bản đồ vị trí hồ ở trang Giới thiệu (Leaflet 1.9.4, gọi imperative).
 *
 * Dựng đúng như bản gốc (`reference/js/03-app-main.js` dòng 1831):
 * nền ảnh vệ tinh Esri World Imagery + lớp địa danh/ranh giới cùng dịch vụ;
 * chấm đỏ "Đập Hòa Trung" có tooltip bên phải; nhãn cố định "Hồ Hòa Trung" (bán kính 0).
 *
 * Không truyền icon ảnh: hai điểm đánh dấu là `circleMarker` (SVG) nên không cần sprite
 * `marker-icon.png` của Leaflet — tránh phải nhúng ảnh và tránh 404 khi chạy offline.
 *
 * Màu chấm đi qua lớp CSS `gt-marker-diem` để dùng token chủ đề, không viết mã màu ở đây.
 */
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LatLngT } from '@shared/primitives.ts';

/** Lớp địa danh + ranh giới của Esri — bản gốc dùng cùng dịch vụ, không có ghi công riêng. */
const LOP_DIA_DANH =
  'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}';

export interface MapNhoProps {
  tam: LatLngT;
  zoom: number;
  /** `diem` = chấm đỏ có tooltip; `nhan` = nhãn cố định không có chấm (như bản gốc). */
  markers: { latlng: LatLngT; nhan: string; kieu: 'diem' | 'nhan' }[];
  /** Lớp nền lấy từ `content/webgis.json` (URL + ghi công) — truyền chuỗi để không tạo đối tượng mới mỗi render. */
  nenUrl: string;
  ghiCong: string;
  /** Tên truy cập cho trình đọc màn hình. */
  nhanTruyCap: string;
  /** Đang là tab hiển thị hay không — Leaflet cần `invalidateSize()` khi phần tử bị ẩn/hiện. */
  dangHien: boolean;
}

/**
 * Bản đồ được dựng khi tab được chọn (Radix `Tabs.Content` không dùng `forceMount`), nên lần
 * đầu mount phần tử đã có kích thước. `invalidateSize()` vẫn cần khi đổi kích thước khung.
 */
export function MapNho({ tam, zoom, markers, nenUrl, ghiCong, nhanTruyCap, dangHien }: MapNhoProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const map = L.map(el, {
      scrollWheelZoom: true,
      zoomControl: true,
      attributionControl: true,
    }).setView(tam, zoom);
    L.tileLayer(nenUrl, { maxZoom: 19, attribution: ghiCong }).addTo(map);
    L.tileLayer(LOP_DIA_DANH, { maxZoom: 19 }).addTo(map);
    for (const m of markers) {
      if (m.kieu === 'diem') {
        L.circleMarker(m.latlng, { radius: 7, weight: 2, fillOpacity: 1, className: 'gt-marker-diem' })
          .addTo(map)
          .bindTooltip(m.nhan, { direction: 'right', offset: [8, 0] });
      } else {
        L.circleMarker(m.latlng, { radius: 0, opacity: 0 })
          .addTo(map)
          .bindTooltip(m.nhan, { permanent: true, direction: 'center', className: 'gt-lbl' });
      }
    }
    mapRef.current = map;
    // Bản gốc: chờ 200 ms rồi đo lại kích thước (khung vừa hiện, CSS chưa áp xong).
    const t = window.setTimeout(() => map.invalidateSize(), 200);
    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
    };
  }, [tam, zoom, markers, nenUrl, ghiCong]);

  useEffect(() => {
    if (!dangHien) return;
    // Bản gốc: đổi tab xong chờ 50 ms rồi `invalidateSize()`.
    const t = window.setTimeout(() => mapRef.current?.invalidateSize(), 50);
    return () => window.clearTimeout(t);
  }, [dangHien]);

  return <div ref={elRef} className="gt-map" role="region" aria-label={nhanTruyCap} />;
}
