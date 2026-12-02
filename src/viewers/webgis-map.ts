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
import { dienTich, doDai, tuLatLng, type DiemDo } from '../engine/gis-do.ts';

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
  onDoc: (s: string, en: { E: number; N: number }) => void;
  /** Gọi khi trạng thái nền đổi: `true` = mất mạng/không tải được nền. */
  onMatMang: (mat: boolean) => void;
  /** Báo kết quả đo sau mỗi điểm bấm (null = chưa có điểm nào). */
  onDo: (r: KetQuaDo | null) => void;
  /** Báo khi một phép đo hoàn tất (bấm đúp) để trang lưu vào danh sách xuất GeoJSON. */
  onXongPhepDo: (loai: LoaiCongCu, diem: Array<[number, number]>) => void;
}

/** Công cụ đo đang bật. */
export type LoaiCongCu = 'do_dai' | 'do_dien_tich' | 'trac_doc';

/** Kết quả tạm của phép đo đang vẽ. */
export interface KetQuaDo {
  loai: LoaiCongCu;
  /** Số điểm đã bấm. */
  n: number;
  /** Chiều dài (m) — có với mọi công cụ. */
  dai: number;
  /** Diện tích (m²) và chu vi (m) — chỉ công cụ đo diện tích. */
  A_m2?: number;
  chuVi_m?: number;
  /** Tuyến trắc dọc (chỉ công cụ trắc dọc). */
  s?: number[];
  z?: number[];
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

    /* Công cụ đo: bấm thêm điểm, bấm đúp kết thúc (giống `gAdd`/`gFinish` bản gốc). */
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (!this.congCu) return;
      L.DomEvent.stop(e);
      this.themDiem(e.latlng);
    });
    this.map.on('dblclick', (e: L.LeafletMouseEvent) => {
      if (!this.congCu) return;
      L.DomEvent.stop(e);
      this.ketThuc();
    });

    this.map.on('mousemove', (e: L.LeafletMouseEvent) => this.doc(e.latlng));
    this.map.on('click', (e: L.LeafletMouseEvent) => {
      if (this.congCu) return;
      const s = this.chuoi(e.latlng);
      L.popup()
        .setLatLng(e.latlng)
        .setContent(`<div class="wg-popup">${s}</div>`)
        .openOn(this.map);
    });
  }

  private hen = 0;

  /* ---------- công cụ đo ---------- */
  private congCu: LoaiCongCu | null = null;
  private pts: L.LatLng[] = [];
  private lopVe: L.Layer | null = null;

  /** Bật/tắt công cụ đo (`null` = tắt). */
  setCongCu(t: LoaiCongCu | null): void {
    this.xoaVe();
    this.congCu = t;
    if (t) this.map.doubleClickZoom.disable();
    else this.map.doubleClickZoom.enable();
    this.opt.onDo(null);
  }

  /** Xoá hình vẽ tạm và danh sách điểm. */
  xoaVe(): void {
    if (this.lopVe) this.map.removeLayer(this.lopVe);
    this.lopVe = null;
    this.pts = [];
  }

  private themDiem(ll: L.LatLng): void {
    const t = this.congCu;
    if (!t) return;
    this.pts.push(ll);
    if (this.lopVe) this.map.removeLayer(this.lopVe);
    this.lopVe =
      t === 'do_dien_tich'
        ? L.polygon(this.pts, { color: '#ff6f00', weight: 2, fillOpacity: 0.15 })
        : L.polyline(this.pts, { color: t === 'trac_doc' ? '#e53935' : '#ff6f00', weight: 2.5, dashArray: '6 4' });
    this.lopVe.addTo(this.map);
    this.opt.onDo(this.tinh());
  }

  /** Tính kết quả tạm của chuỗi điểm hiện có. */
  private tinh(): KetQuaDo | null {
    const t = this.congCu;
    if (!t || !this.pts.length) return null;
    const phang: DiemDo[] = this.pts.map((p) => tuLatLng(p.lat, p.lng));
    const dai = doDai(phang);
    if (t === 'do_dien_tich' && phang.length >= 3) {
      const { A_m2, chuVi_m } = dienTich(phang);
      return { loai: t, n: phang.length, dai, A_m2, chuVi_m };
    }
    if (t === 'trac_doc' && phang.length >= 2) {
      /* Trắc dọc lấy mẫu 1 m như bản gốc; cao độ đọc trên lưới DEM đang có. */
      const s: number[] = [];
      const z: number[] = [];
      let s0 = 0;
      for (let i = 1; i < phang.length; i += 1) {
        const a = phang[i - 1] as DiemDo;
        const b = phang[i] as DiemDo;
        const L = Math.hypot(b.E - a.E, b.N - a.N);
        if (L <= 0) continue;
        for (let d = 0; d <= L; d += 1) {
          const u = d / L;
          s.push(s0 + d);
          z.push(this.zAt(a.E + (b.E - a.E) * u, a.N + (b.N - a.N) * u));
        }
        s0 += L;
      }
      return { loai: t, n: phang.length, dai, s, z };
    }
    return { loai: t, n: phang.length, dai };
  }

  private ketThuc(): void {
    const t = this.congCu;
    if (!t) return;
    const diem = this.pts.map((p) => [p.lat, p.lng] as [number, number]);
    const du = diem.length >= (t === 'do_dien_tich' ? 3 : 2);
    this.congCu = null;
    this.map.doubleClickZoom.enable();
    if (du) this.opt.onXongPhepDo(t, diem);
    /* Giữ hình vẽ lại để người xem thấy kết quả, chỉ bỏ trạng thái đang vẽ. */
    this.pts = [];
    this.lopVe = null;
  }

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
    const p = fwd(ll.lat, ll.lng);
    this.opt.onDoc(this.chuoi(ll), { E: p.E, N: p.N });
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
