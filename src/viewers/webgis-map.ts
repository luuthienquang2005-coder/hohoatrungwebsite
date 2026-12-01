/**
 * webgis-map.ts — bản đồ WebGIS (Leaflet 1.9.4, gọi imperative) cho màn `#/webgis`.
 *
 * Giữ phần nhìn thấy được của bản gốc (`mapTerrain()` — `reference/js/03-app-main.js` dòng 1673):
 * nền ảnh vệ tinh Esri (mặc định) hoặc OpenStreetMap có ghi công, hai lớp phủ địa hình 2023
 * (ảnh màu + cao độ/đồng mức 5 m) có thanh độ đục, thước tỉ lệ, ô đọc X/Y/Z theo VN-2000
 * (X = Northing, Y = Easting) khi rê chuột, popup khi bấm, và thông báo mất mạng của bản gốc.
 *
 * Cao độ đọc bằng nội suy song tuyến tính trên lưới DEM của bộ địa hình đang có (`grid`),
 * đúng `zAt()` trong `mapTerrain()` — không tính lại bằng thuật toán khác.
 */
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fwd } from '../engine/vn2000.ts';
import type { TerrainGrid } from '../engine/types.ts';
import { toaDoVN2000 } from '../engine/format.ts';

export interface LopNen {
  khoa: string;
  nhan: string;
  url: string;
  max_zoom: number;
  ghi_cong: string;
}

export interface LopPhu {
  khoa: string;
  nhan: string;
  url: string;
  bounds: [[number, number], [number, number]];
  do_duc: number;
  bat: boolean;
}

export interface WebGisOptions {
  /** Toạ độ tâm mặc định (WGS84). */
  tam: [number, number];
  zoom: number;
  lopNen: LopNen[];
  nenMacDinh: string;
  lopPhu: LopPhu[];
  ghiCong: string;
  /** Câu thông báo mất kết nối của bản gốc. */
  matMang: string;
  /** Lưới cao độ để đọc Z; `null` khi chưa nạp xong. */
  grid: TerrainGrid | null;
  /** Nhãn ô đọc khi chưa có cao độ. */
  nhanKhongRo: string;
  /** Gọi khi đổi kết quả đọc toạ độ (để trang dựng phần hiển thị). */
  onDoc: (s: string) => void;
  /** Gọi khi trạng thái nền đổi: `true` = mất mạng/không tải được nền. */
  onMatMang: (mat: boolean) => void;
}

/** Khung bản đồ: dựng một lần; các hàm set* cập nhật theo trạng thái trang. */
export class WebGisMap {
  private map: L.Map;
  private nen: L.TileLayer;
  private phu: L.ImageOverlay[] = [];
  private opt: WebGisOptions;
  private matMang = false;
  private hoatDong = true;

  constructor(el: HTMLElement, opt: WebGisOptions) {
    this.opt = opt;
    this.map = L.map(el, { zoomControl: true, attributionControl: true, preferCanvas: true }).setView(opt.tam, opt.zoom);
    const n = opt.lopNen.find((x) => x.khoa === opt.nenMacDinh) ?? opt.lopNen[0];
    this.nen = L.tileLayer(n?.url ?? '', { maxZoom: n?.max_zoom ?? 19, attribution: opt.ghiCong }).addTo(this.map);

    /* Thông báo mất mạng như bản gốc: 3 lỗi tải liên tiếp mà chưa có tile nào thành công. */
    let ok = false;
    let err = 0;
    this.nen.on('tileload', () => {
      ok = true;
      this.datMatMang(false);
    });
    this.nen.on('tileerror', () => {
      err += 1;
      if (!ok && err > 3) this.datMatMang(true);
    });
    this.hen = window.setTimeout(() => {
      if (!ok) this.datMatMang(true);
    }, 6000);

    L.control.scale({ imperial: false }).addTo(this.map);

    for (const p of opt.lopPhu) {
      const o = L.imageOverlay(p.url, p.bounds, { opacity: p.do_duc / 100, interactive: false });
      this.phu.push(o);
      if (p.bat) o.addTo(this.map);
    }

    this.map.on('mousemove', (e: L.LeafletMouseEvent) => this.doc(e.latlng));
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      const s = this.chuoi(e.latlng);
      L.popup()
        .setLatLng(e.latlng)
        .setContent(`<div class="wg-popup">${s}</div>`)
        .openOn(this.map);
    });
  }

  private hen = 0;

  /** Đổi lớp nền đang xem. */
  setNen(khoa: string): void {
    const n = this.opt.lopNen.find((x) => x.khoa === khoa);
    if (!n) return;
    this.nen.remove();
    let ok = false;
    let err = 0;
    this.nen = L.tileLayer(n.url, { maxZoom: n.max_zoom, attribution: this.opt.ghiCong }).addTo(this.map);
    this.nen.on('tileload', () => {
      ok = true;
      this.datMatMang(false);
    });
    this.nen.on('tileerror', () => {
      err += 1;
      if (!ok && err > 3) this.datMatMang(true);
    });
    window.clearTimeout(this.hen);
    this.hen = window.setTimeout(() => {
      if (!ok) this.datMatMang(true);
    }, 6000);
  }

  /** Bật/tắt một lớp phủ theo khoá. */
  setLopPhu(khoa: string, bat: boolean): void {
    const i = this.opt.lopPhu.findIndex((p) => p.khoa === khoa);
    const o = this.phu[i];
    if (!o) return;
    if (bat) o.addTo(this.map);
    else o.remove();
  }

  /** Đổi độ đục một lớp phủ (0–100). */
  setDoDuc(khoa: string, phanTram: number): void {
    const i = this.opt.lopPhu.findIndex((p) => p.khoa === khoa);
    this.phu[i]?.setOpacity(Math.max(0, Math.min(100, phanTram)) / 100);
  }

  /** Cập nhật lưới cao độ (dùng khi worker nạp xong DEM). */
  setGrid(g: TerrainGrid | null): void {
    this.opt.grid = g;
  }

  private datMatMang(mat: boolean): void {
    if (mat === this.matMang) return;
    this.matMang = mat;
    this.opt.onMatMang(mat);
  }

  /** Cao độ tại (E, N) — nội suy song tuyến tính như `zAt()` của bản gốc. */
  private zAt(E: number, N: number): number {
    const g = this.opt.grid;
    if (!g) return NaN;
    const c = (E - g.E0) / g.dx;
    const j = (g.N0 - N) / g.dx;
    const c0 = Math.floor(c);
    const j0 = Math.floor(j);
    if (c0 < 0 || j0 < 0 || c0 >= g.nx - 1 || j0 >= g.ny - 1) return NaN;
    const i = j0 * g.nx + c0;
    const Z = g.Z;
    const a = Z[i] as number;
    const b = Z[i + 1] as number;
    const d = Z[i + g.nx] as number;
    const e = Z[i + g.nx + 1] as number;
    const u = c - c0;
    const v = j - j0;
    if (a !== a || b !== b || d !== d || e !== e) return Z[Math.round(j) * g.nx + Math.round(c)] as number;
    return a * (1 - u) * (1 - v) + b * u * (1 - v) + d * (1 - u) * v + e * u * v;
  }

  private chuoi(ll: L.LatLng): string {
    const p = fwd(ll.lat, ll.lng);
    const z = this.zAt(p.E, p.N);
    const xyz = toaDoVN2000(p.N, p.E);
    const zt = z === z ? `<b>${z.toFixed(2).replace('.', ',')} m</b>` : this.opt.nhanKhongRo;
    return `X = ${xyz.X}<br>Y = ${xyz.Y}<br>Z = ${zt}`;
  }

  private doc(ll: L.LatLng): void {
    if (!this.hoatDong) return;
    this.opt.onDoc(this.chuoi(ll));
  }

  /** Tạm dừng đọc toạ độ (khi trang ẩn). */
  setHoatDong(b: boolean): void {
    this.hoatDong = b;
  }

  /** Đo lại kích thước khung (khi hiện tab / đổi kích thước khung nhìn). */
  invalidate(): void {
    this.map.invalidateSize();
  }

  dispose(): void {
    window.clearTimeout(this.hen);
    this.map.remove();
  }
}
