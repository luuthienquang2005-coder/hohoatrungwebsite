/**
 * minimap-3d.tsx — bản đồ nhỏ góc cảnh 3D (CLAUDE.md §6.3).
 *
 * Hiển thị tâm nhìn của camera (đổi cục bộ 3D → VN-2000 → WGS84 bằng `inv()`) và
 * hình quạt hướng nhìn; nhấp lên bản đồ thì camera bay tới điểm đó (giữ nguyên
 * khoảng cách và độ cao tương đối như bản gốc `fly()`).
 *
 * Dùng Leaflet 1.9.4 imperative như `map-nho.tsx`. Toạ độ 3D là mét cục bộ quanh
 * tâm khung tham chiếu, nên cần `tam: { Ec, Nc }` để cộng về VN-2000 trước khi đổi WGS84.
 */
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fwd, inv } from '../engine/vn2000.ts';

export interface MinimapTam {
  /** Toạ độ VN-2000 của tâm khung tham chiếu (mét cục bộ 0,0). */
  Ec: number;
  Nc: number;
}

export interface MinimapProps {
  /** Tâm nhìn hiện tại của camera theo mét cục bộ. */
  tgt: [number, number, number];
  /** Vị trí camera theo mét cục bộ. */
  cam: [number, number, number];
  tam: MinimapTam;
  /** URL nền (Esri) + ghi công từ content. */
  nenUrl: string;
  ghiCong: string;
  nhanTruyCap: string;
  /** Gọi khi người dùng nhấp bản đồ để bay tới (mét cục bộ). */
  onBayToi: (x: number, y: number) => void;
}

/** Mét cục bộ → lat/lng WGS84. */
function toiWgs(x: number, y: number, tam: MinimapTam): L.LatLng {
  const p = inv(tam.Ec + x, tam.Nc + y);
  return L.latLng(p.lat, p.lon);
}

/** Bán kính hình quạt (mét) ước theo khoảng cách camera—tâm, không phải số liệu địa hình. */
const BAN_KINH = 260;

export function Minimap3D({ tgt, cam, tam, nenUrl, ghiCong, nhanTruyCap, onBayToi }: MinimapProps) {
  const elRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tamRef = useRef<L.CircleMarker | null>(null);
  const quatRef = useRef<L.Polygon | null>(null);
  const bayRef = useRef(onBayToi);
  const tamPt = useRef(tam);
  /* Ghi ref trong effect, không ghi lúc render (react-hooks/refs). */
  useEffect(() => {
    bayRef.current = onBayToi;
    tamPt.current = tam;
  }, [onBayToi, tam]);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;
    const c = toiWgs(tgt[0], tgt[1], tam);
    const map = L.map(el, {
      zoomControl: false,
      attributionControl: false,
      dragging: true,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      keyboard: false,
    }).setView(c, 15);
    L.tileLayer(nenUrl, { maxZoom: 19, attribution: ghiCong }).addTo(map);
    const tamMk = L.circleMarker(c, { radius: 4, weight: 2, color: '#c62828', fillOpacity: 1, className: 'mm-tam' }).addTo(map);
    const quat = L.polygon(
      [
        [c.lat, c.lng],
        [c.lat, c.lng],
        [c.lat, c.lng],
      ] as unknown as L.LatLngExpression[],
      { color: '#1a5f9f', weight: 1, fillOpacity: 0.22, interactive: false },
    ).addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => {
      const t = tamPt.current;
      /* Nhấp cho lat/lon WGS84 → về VN-2000 (mét) → trừ tâm khung để ra mét cục bộ 3D. */
      const p = fwd(e.latlng.lat, e.latlng.lng);
      bayRef.current(p.E - t.Ec, p.N - t.Nc);
    });
    mapRef.current = map;
    tamRef.current = tamMk;
    quatRef.current = quat;
    const t = window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
    };
    // Chỉ dựng một lần; thay đổi vị trí đi qua effect bên dưới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nenUrl, ghiCong]);

  /* Cập nhật tâm + hình quạt theo camera. */
  useEffect(() => {
    const map = mapRef.current;
    const mk = tamRef.current;
    const q = quatRef.current;
    if (!map || !mk || !q) return;
    const c = toiWgs(tgt[0], tgt[1], tam);
    mk.setLatLng(c);
    const dx = cam[0] - tgt[0];
    const dy = cam[1] - tgt[1];
    const huong = Math.atan2(dy, dx);
    /* Mỗi bên 22° (±44° tổng) — đủ thấy "hướng nhìn" mà không che bản đồ. */
    const rong = Math.PI / 4;
    const ps: L.LatLng[] = [c];
    for (let i = 0; i <= 8; i += 1) {
      const a = huong - rong + (2 * rong * i) / 8;
      ps.push(toiWgs(tgt[0] + Math.cos(a) * BAN_KINH, tgt[1] + Math.sin(a) * BAN_KINH, tam));
    }
    q.setLatLngs(ps);
    /* Giữ tâm trong khung nhưng không giật khi xoay: chỉ dời khi tâm ra ngoài 40 % khung. */
    const b = map.getBounds().pad(-0.2);
    if (!b.contains(c)) map.panTo(c, { animate: false });
  }, [tgt, cam, tam]);

  return <div ref={elRef} className="mm-map" role="region" aria-label={nhanTruyCap} />;
}
