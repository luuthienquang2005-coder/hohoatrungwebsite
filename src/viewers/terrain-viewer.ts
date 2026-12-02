/**
 * terrain-viewer.ts — cảnh 3D địa hình (three.js r160), port `terrain3D()` của bản gốc
 * (`reference/js/03-app-main.js` dòng 1060–1268).
 *
 * Giữ nguyên văn phần "nhìn thấy được" của bản gốc:
 *  - khung tham chiếu `RF = TRS[0]` (bộ 2023): `Ec = E0+(nx−1)·dx/2`, `Nc = N0−(ny−1)·dx/2`
 *    — mọi năm đặt trong CÙNG một hệ cục bộ nên đổi năm không nhảy vị trí;
 *  - camera fov 40, near 5, far 40000, `up = (0,0,1)`, `maxPolarAngle = 0,49π`;
 *    khung mặc định tâm lưới `(cx, cy, 40)`, camera `(cx+0,37·DD, cy−1,1·DD, 40+0,72·DD)`;
 *  - đèn: Hemisphere(0xffffff, 0x8a8f80, 1.6) + Directional(0xffffff, 1.4) tại
 *    (−1500, 1200, 2500) — "ánh sáng gốc", mặc định của màn;
 *  - texture màu do `paintTerrain()` dựng (cùng thứ tự tính của `paint()`),
 *    lưới do `buildTerrainMesh()`, mặt nước phẳng `PlaneGeometry(nx·dx, ny·dx)`;
 *  - dò điểm bằng ray-march trên lưới cao độ (`rayMarchTerrain`), KHÔNG raycast mesh;
 *  - điểm ghim, tuyến mặt cắt A→B (drape theo địa hình), điểm rê chuột của biểu đồ.
 *
 * Khác bản gốc (đều là nâng cấp được phép, không đổi số nào):
 *  - render theo yêu cầu (chỉ vẽ khi có thay đổi), DPR ≤ 2;
 *  - đổi bộ địa hình trên CÙNG một renderer (bản gốc tạo lại cả WebGL context mỗi lần đổi năm);
 *  - thời điểm trong ngày lấy preset `content/cong-trinh-3d.json → thoi_diem`;
 *  - góc nhìn đặt sẵn, chụp ảnh 4K;
 *  - gỡ sạch listener/geometry/texture khi rời màn (bản gốc rò rỉ).
 */
import * as THREE from 'three';
import { taiNenVeTinh } from './nen-ve-tinh.ts';
import { fwd } from '../engine/vn2000.ts';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  buildTerrainMesh,
  paintTerrain,
  rayMarchTerrain,
  sampleGridBilinear,
  type ColorStop,
  type WaterStop,
} from '../engine/terrain.ts';
import type { TerrainGrid } from '../engine/types.ts';

/** Khung tham chiếu chung (bộ 2023): dùng để quy đổi E/N ↔ toạ độ cục bộ của cảnh. */
export interface KhungThamChieu {
  E0: number;
  N0: number;
  nx: number;
  ny: number;
  dx: number;
}

/** Một preset thời điểm trong ngày (nguyên văn `cong-trinh-3d.json → thoi_diem`). */
export interface TodPreset {
  khoa: string;
  nhan: string;
  sky: string;
  hs: string;
  hg: string;
  hi: number;
  sc: string;
  si: number;
  sp: readonly [number, number, number];
}

/** Một bộ địa hình nạp vào cảnh (lưới + hillshade + hạt giống do worker trả về). */
export interface BoNhap {
  key: string;
  grid: TerrainGrid;
  /** Bản đồ chiếu sáng nền (`HS`) — worker tính bằng `hillshade()`. */
  hs: Float32Array;
  /** Cao độ hạt giống loang nước `Z[seed]`. */
  seedZ: number;
  zmin: number;
  zmax: number;
  wlBay: number | null;
  /** URL ảnh trực giao (jpg) — `null` thì chỉ dùng thang màu cao độ. */
  rgbUrl: string | null;
}

/** Trạng thái hiển thị khi nạp bộ (giữ nguyên `st` của bản gốc). */
export interface TrangThaiHienThi {
  col: 'anh' | 'cao';
  ctr: number;
  step: number;
  ex: number;
  wl: number;
  water: boolean;
}

/** Điểm đọc được trên địa hình (toạ độ thực VN-2000 + cao độ + nguồn ô). */
export interface DiemDoc {
  E: number;
  N: number;
  z: number;
  /** 0 UAV trên cạn, 1 đo sâu, 2 nội suy, 255 không có số liệu. */
  src: number;
  /** Toạ độ con trỏ trên cửa sổ (để đặt tooltip). */
  clientX: number;
  clientY: number;
}

/** Toạ độ thực của một đầu tuyến mặt cắt. */
export interface DiemEN {
  E: number;
  N: number;
}

export interface TerrainViewerOptions {
  host: HTMLElement;
  khung: KhungThamChieu;
  /** Thang màu cao độ `HY`. */
  hy: ReadonlyArray<ColorStop>;
  /** Thang màu độ sâu nước `WS` (dùng khi tạo texture nước ở nơi khác). */
  waterStops: ReadonlyArray<WaterStop>;
  tod: readonly TodPreset[];
  /** Ánh sáng gốc của `terrain3D()` — dùng khi `thoiDiem = 'goc'`. */
  gocSang: { hs: number; hg: number; hi: number; sc: number; si: number; sp: readonly [number, number, number] };
  /** Rê chuột (đã hãm theo khung hình); `null` = ra khỏi cảnh. */
  onDo: (d: DiemDoc | null) => void;
  /** Nhấp để ghim điểm. */
  onGhim: (d: DiemDoc) => void;
  /** Nhấp khi đang chế độ vẽ mặt cắt. */
  onDiemCat: (p: DiemEN) => void;
  /** Không tạo được WebGL. */
  onLoiWebGL: () => void;
}

const MAU_CAT_A = 0x18a058;
const MAU_CAT_B = 0xd03030;
const MAU_CAT_HOVER = 0x00e5ff;
const MAU_TUYEN_CAT = 0xffd400;
const MAU_DAY_THU = 0xfff4a0;

/** Bước bay camera (ms) — cùng nhịp với chuyển động 150–300 ms của hệ thiết kế, cộng quán tính. */
const BAY_MS = 480;

/** Ô dưới con trỏ: chỉ số + cao độ. */
interface ODo {
  i: number;
  z: number;
}

export class TerrainViewer {
  private host: HTMLElement;
  private opt: TerrainViewerOptions;
  private r: THREE.WebGLRenderer;
  private sc = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private ct: OrbitControls;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private grp = new THREE.Group();
  private on3 = new THREE.Group();
  private rc = new THREE.Raycaster();

  private Ec: number;
  private Nc: number;

  private bo: BoNhap | null = null;
  private mesh: THREE.Mesh | null = null;
  private mat: THREE.MeshLambertMaterial | null = null;
  private tex: THREE.CanvasTexture | null = null;
  private texCv: HTMLCanvasElement | null = null;
  private wm: THREE.Mesh | null = null;
  /** Mặt phẳng nền ảnh vệ tinh (ẩn khi mất mạng hoặc chưa nạp xong). */
  private nen: THREE.Mesh | null = null;
  private mtex: THREE.CanvasTexture | null = null;
  private mcv: HTMLCanvasElement | null = null;

  private rgb: Uint8ClampedArray | null = null;

  private mk: THREE.Mesh;
  private sA: THREE.Mesh;
  private sB: THREE.Mesh;
  private sH: THREE.Mesh;
  private line: THREE.Group | null = null;
  private rub: THREE.Group | null = null;

  private ac = new AbortController();
  private ro: ResizeObserver;
  private raf = 0;
  private rafBay = 0;
  private rafDo = 0;

  private col: 'anh' | 'cao' = 'anh';
  private ctr = 5;
  private step = 2;
  private ex = 1;
  private wl = 0;
  private nuocBat = true;
  private nuocCo = false;
  private _tod = 'goc';

  private cheDoCat = false;
  private catA: DiemEN | null = null;
  private catB: DiemEN | null = null;
  private down: { x: number; y: number } | null = null;
  private hv: { x: number; y: number } | null = null;

  private huy = false;

  constructor(o: TerrainViewerOptions) {
    this.host = o.host;
    this.opt = o;
    const K = o.khung;
    this.Ec = K.E0 + ((K.nx - 1) * K.dx) / 2;
    this.Nc = K.N0 - ((K.ny - 1) * K.dx) / 2;

    const W = Math.max(1, this.host.clientWidth);
    const H = Math.max(1, this.host.clientHeight);
    let r: THREE.WebGLRenderer;
    try {
      r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    } catch {
      o.onLoiWebGL();
      throw new Error('WebGL không khả dụng');
    }
    this.r = r;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.r.setSize(W, H);
    this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.domElement.className = 'dh-cv';
    this.host.insertBefore(this.r.domElement, this.host.firstChild);
    // Nền cảnh gốc (`host.style.background='#93a5b1'`); preset thời điểm thay bằng gradient.
    this.host.style.background = '#93a5b1';

    this.cam = new THREE.PerspectiveCamera(40, W / H, 5, 40000);
    this.cam.up.set(0, 0, 1);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8f80, 1.6);
    this.sun = new THREE.DirectionalLight(0xffffff, 1.4);
    this.sun.position.set(-1500, 1200, 2500);
    this.sc.add(this.hemi, this.sun);
    this.grp.add(this.on3);
    this.sc.add(this.grp);

    this.ct = new OrbitControls(this.cam, this.r.domElement);
    this.ct.maxPolarAngle = Math.PI * 0.49;

    this.ct.addEventListener('change', this.xinVe);
    this.ct.addEventListener('start', this.khiBatDauXoay);

    // Ghim + hai đầu tuyến mặt cắt + chấm rê chuột nằm ngoài `grp` (bản gốc đặt trong `sc`),
    // nên độ cao phải nhân tay với hệ số phóng đại đứng (`wpos`).
    this.mk = new THREE.Mesh(
      new THREE.SphereGeometry(6, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xe53935 }),
    );
    this.mk.visible = false;
    this.sA = this.dauCat(MAU_CAT_A);
    this.sB = this.dauCat(MAU_CAT_B);
    this.sH = this.dauCat(MAU_CAT_HOVER);
    this.sc.add(this.mk, this.sA, this.sB, this.sH);

    this.noiSuKien();
    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(this.host);
  }

  /* ---------------------------------------------------------------- */
  /* Vòng đời                                                          */
  /* ---------------------------------------------------------------- */

  /**
   * Nạp một bộ địa hình: dựng texture màu + lưới + mặt nước phẳng.
   * `giuCamera` = giữ khung nhìn hiện tại (đổi năm CÙNG nhóm), ngược lại đặt lại mặc định.
   */
  napBo(bo: BoNhap, tt: TrangThaiHienThi, giuCamera: boolean): void {
    this.bo = bo;
    this.col = tt.col;
    this.ctr = tt.ctr;
    this.step = tt.step;
    this.ex = tt.ex;
    this.wl = tt.wl;
    this.nuocBat = tt.water;
    this.grp.scale.z = this.ex;

    this.donLuoi();
    this.taoTextureMau();
    this.toMau();
    this.dungLuoi();
    this.taoMatNuoc();
    if (!giuCamera) this.datCameraMacDinh();
    this.xinVe();
  }

  /** Rời màn: gỡ mọi listener, giải phóng geometry/texture/renderer. */
  dispose(): void {
    this.huy = true;
    this.ac.abort();
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.rafBay);
    cancelAnimationFrame(this.rafDo);
    this.ct.removeEventListener('change', this.xinVe);
    this.ct.removeEventListener('start', this.khiBatDauXoay);
    this.ct.dispose();
    this.donLuoi();
    this.donCat();
    this.sc.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      const mt = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
      else mt?.dispose();
    });
    this.r.dispose();
    this.r.domElement.parentNode?.removeChild(this.r.domElement);
    this.host.style.background = '';
  }

  resize = (): void => {
    if (this.huy) return;
    const W = this.host.clientWidth;
    const H = this.host.clientHeight;
    if (!W || !H) return;
    this.cam.aspect = W / H;
    this.cam.updateProjectionMatrix();
    this.r.setSize(W, H);
    this.r.render(this.sc, this.cam);
  };

  /** Vẽ lại ngay (dùng sau khi đổi khung/cột mực nước). */
  veNgay(): void {
    if (this.huy) return;
    this.r.render(this.sc, this.cam);
  }

  /* ---------------------------------------------------------------- */
  /* Camera                                                            */
  /* ---------------------------------------------------------------- */

  /** Khung nhìn mặc định của bản gốc cho bộ đang xem. */
  datCameraMacDinh(): void {
    const g = this.bo?.grid;
    if (!g) return;
    const cx = g.E0 + ((g.nx - 1) * g.dx) / 2 - this.Ec;
    const cy = g.N0 - ((g.ny - 1) * g.dx) / 2 - this.Nc;
    const DD = Math.max(g.nx, g.ny) * g.dx;
    this.ct.target.set(cx, cy, 40);
    this.cam.position.set(cx + 0.37 * DD, cy - 1.1 * DD, 40 + 0.72 * DD);
    this.ct.update();
    this.xinVe();
  }

  /** Khung nhìn ôm hộp bao của một bộ khác (góc nhìn "Vùng đập"). */
  datCameraHopBao(k: KhungThamChieu): void {
    const cx = k.E0 + ((k.nx - 1) * k.dx) / 2 - this.Ec;
    const cy = k.N0 - ((k.ny - 1) * k.dx) / 2 - this.Nc;
    const DD = Math.max(k.nx, k.ny) * k.dx;
    this.bayToi(cx + 0.37 * DD, cy - 1.1 * DD, 40 + 0.72 * DD, cx, cy, 40);
  }

  /** Trạng thái camera để mang sang năm khác cùng nhóm. */
  layCamera(): { cam: [number, number, number]; tgt: [number, number, number] } {
    const c = this.cam.position;
    const t = this.ct.target;
    return { cam: [c.x, c.y, c.z], tgt: [t.x, t.y, t.z] };
  }

  /** Bay tới một điểm mặt bằng (mét cục bộ), giữ độ cao tương đối — cho minimap. */
  /**
   * Ghim một điểm theo toạ độ VN-2000 (từ `?x=&y=` của WebGIS) và bay tới.
   * Trả thông tin điểm để trang cập nhật bảng "Điểm chọn" như khi bấm chuột.
   */
  ghimTheoToaDo(E: number, N: number): DiemDoc | null {
    const g = this.bo?.grid;
    const o = this.oTai(E, N);
    if (!g || !o) return null;
    const z = o.z;
    const zz = z === z ? z : 40;
    this.mk.userData.E = E;
    this.mk.userData.N = N;
    this.mk.userData.z = zz;
    this.mk.position.copy(this.wpos(E, N, zz));
    this.mk.visible = true;
    this.bayToiMatBang(E - this.Ec, N - this.Nc);
    this.xinVe();
    return { E, N, z, src: g.SRC[o.i] ?? 255, clientX: 0, clientY: 0 };
  }

  bayToiMatBang(x: number, y: number): void {
    const dx = this.cam.position.x - this.ct.target.x;
    const dy = this.cam.position.y - this.ct.target.y;
    this.ct.target.set(x, y, this.ct.target.z);
    this.cam.position.set(x + dx, y + dy, this.cam.position.z);
    this.ct.update();
    this.xinVe();
  }

  datCamera(k: { cam: [number, number, number]; tgt: [number, number, number] }): void {
    this.cam.position.set(k.cam[0], k.cam[1], k.cam[2]);
    this.ct.target.set(k.tgt[0], k.tgt[1], k.tgt[2]);
    this.ct.update();
    this.xinVe();
  }

  /* ---------------------------------------------------------------- */
  /* Điều khiển hiển thị                                               */
  /* ---------------------------------------------------------------- */

  get thoiDiemDangDung(): string {
    return this._tod;
  }

  setCol(col: 'anh' | 'cao'): void {
    if (this.col === col) return;
    this.col = col;
    this.toMau();
  }

  setCtr(ctr: number): void {
    if (this.ctr === ctr) return;
    this.ctr = ctr;
    this.toMau();
  }

  setEx(ex: number): void {
    if (this.ex === ex) return;
    this.ex = ex;
    this.grp.scale.z = ex;
    // Điểm ghim và hai đầu tuyến nằm ngoài `grp` — đặt lại độ cao theo hệ số mới.
    this.datCat(this.catA, this.catB);
    if (this.mk.visible) {
      this.mk.position.copy(
        this.wpos(this.mk.userData.E as number, this.mk.userData.N as number, this.mk.userData.z as number),
      );
    }
    this.xinVe();
  }

  setStep(step: number): void {
    if (this.step === step) return;
    this.step = step;
    this.dungLuoi();
    this.xinVe();
  }

  /** Di chuyển mặt phẳng nước (texture do worker dựng lại qua `capNhatNuoc`). */
  setWaterLevel(z: number): void {
    this.wl = z;
    if (this.wm) this.wm.position.z = z;
    this.xinVe();
  }

  setWater(on: boolean): void {
    this.nuocBat = on;
    if (this.wm) this.wm.visible = on && this.nuocCo;
    this.xinVe();
  }

  /** Texture mặt nước do worker loang (RGBA nx·ny) + số ô ngập. */
  capNhatNuoc(tex: Uint8ClampedArray | null, z0: number, cells: number): void {
    this.nuocCo = cells > 0;
    if (tex && this.mcv && this.mtex) {
      const ctx = this.mcv.getContext('2d');
      if (ctx) {
        const img = ctx.createImageData(this.mcv.width, this.mcv.height);
        img.data.set(tex);
        ctx.putImageData(img, 0, 0);
        this.mtex.needsUpdate = true;
      }
    }
    if (this.wm) {
      this.wm.position.z = z0;
      this.wm.visible = this.nuocBat && this.nuocCo;
    }
    this.xinVe();
  }

  /** Thời điểm trong ngày; `'goc'` = ánh sáng gốc của `terrain3D()`. */
  setThoiDiem(khoa: string): void {
    this._tod = khoa;
    if (khoa === 'goc') {
      const g = this.opt.gocSang;
      this.hemi.color.setHex(g.hs);
      this.hemi.groundColor.setHex(g.hg);
      this.hemi.intensity = g.hi;
      this.sun.color.setHex(g.sc);
      this.sun.intensity = g.si;
      this.sun.position.set(g.sp[0], g.sp[1], g.sp[2]);
      this.host.style.background = '#93a5b1';
      this.xinVe();
      return;
    }
    const p = this.opt.tod.find((t) => t.khoa === khoa);
    if (!p) return;
    this.hemi.color.set(p.hs);
    this.hemi.groundColor.set(p.hg);
    this.hemi.intensity = p.hi;
    this.sun.color.set(p.sc);
    this.sun.intensity = p.si;
    this.sun.position.set(p.sp[0], p.sp[1], p.sp[2]);
    this.host.style.background = p.sky;
    this.xinVe();
  }

  /* ---------------------------------------------------------------- */
  /* Ghim điểm + mặt cắt                                               */
  /* ---------------------------------------------------------------- */

  /** Chế độ vẽ mặt cắt: con trỏ chữ thập, rê để xem tuyến dự kiến. */
  setCheDoCat(on: boolean): void {
    this.cheDoCat = on;
    this.r.domElement.style.cursor = on ? 'crosshair' : '';
    if (!on) this.xoaDayThu();
  }

  /** Vẽ lại hai đầu tuyến + tuyến vàng; `null` = không có. */
  datCat(a: DiemEN | null, b: DiemEN | null): void {
    this.catA = a;
    this.catB = b;
    this.donCat();
    if (!a) {
      this.xinVe();
      return;
    }
    const za = this.hAt(a.E - this.Ec, a.N - this.Nc);
    this.sA.position.copy(this.wpos(a.E, a.N, (za === za ? za : 40) + 1));
    this.sA.visible = true;
    if (b) {
      const zb = this.hAt(b.E - this.Ec, b.N - this.Nc);
      this.sB.position.copy(this.wpos(b.E, b.N, (zb === zb ? zb : 40) + 1));
      this.sB.visible = true;
      this.line = this.drape(a, b, MAU_TUYEN_CAT);
      this.on3.add(this.line);
    }
    this.xinVe();
  }

  /** Điểm rê chuột của biểu đồ mặt cắt: chấm xanh trên địa hình. */
  datDiemHover(p: { E: number; N: number; z: number } | null): void {
    if (!p) {
      this.sH.visible = false;
      this.xinVe();
      return;
    }
    this.sH.position.copy(this.wpos(p.E, p.N, p.z + 1));
    this.sH.visible = true;
    this.xinVe();
  }

  /* ---------------------------------------------------------------- */
  /* Chụp ảnh 4K                                                       */
  /* ---------------------------------------------------------------- */

  /** Kết xuất một khung 3840×2160 kèm chú thích ở góc dưới trái. */
  async chup4k(chuThich: string): Promise<Blob | null> {
    const r = this.r;
    const cam = this.cam;
    const W = 3840;
    const H = 2160;
    const pr = r.getPixelRatio();
    const a0 = cam.aspect;
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    cam.aspect = W / H;
    cam.updateProjectionMatrix();
    r.render(this.sc, cam);
    const o = document.createElement('canvas');
    o.width = W;
    o.height = H;
    const x = o.getContext('2d');
    if (!x) return null;
    x.drawImage(r.domElement, 0, 0, W, H);
    x.font = '600 40px "Be Vietnam Pro", system-ui, Segoe UI, sans-serif';
    const tw = x.measureText(chuThich).width;
    x.fillStyle = 'rgba(10,16,24,.55)';
    x.fillRect(36, H - 96, tw + 48, 64);
    x.fillStyle = '#fff';
    x.fillText(chuThich, 60, H - 50);
    r.setPixelRatio(pr);
    cam.aspect = a0;
    cam.updateProjectionMatrix();
    this.resize();
    return await new Promise<Blob | null>((res) => o.toBlob((b) => res(b), 'image/png'));
  }

  /* ---------------------------------------------------------------- */
  /* Nội bộ                                                            */
  /* ---------------------------------------------------------------- */

  private dauCat(mau: number): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(5, 16, 10),
      new THREE.MeshBasicMaterial({ color: mau, depthTest: false }),
    );
    m.renderOrder = 10;
    m.visible = false;
    return m;
  }

  private xinVe = (): void => {
    if (this.raf || this.huy) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (this.huy) return;
      this.r.render(this.sc, this.cam);
    });
  };

  private khiBatDauXoay = (): void => {
    this.huyBay();
    this.opt.onDo(null);
  };

  /** Toạ độ cục bộ (đã nhân phóng đại đứng) của một điểm E/N/z — cho vật thể ngoài `grp`. */
  private wpos(E: number, N: number, z: number): THREE.Vector3 {
    return new THREE.Vector3(E - this.Ec, N - this.Nc, z * this.ex);
  }

  /** Cao độ lưới tại toạ độ cục bộ `x, y` (bản gốc `hAt`). */
  private hAt(x: number, y: number): number {
    const g = this.bo?.grid;
    if (!g) return NaN;
    const c = (x + this.Ec - g.E0) / g.dx;
    const j = (g.N0 - (y + this.Nc)) / g.dx;
    return sampleGridBilinear(g.Z, g.nx, g.ny, c, j);
  }

  /** Ô (chỉ số + cao độ) tại toạ độ thực; dùng cho bảng ghim. */
  private oTai(E: number, N: number): ODo | null {
    const g = this.bo?.grid;
    if (!g) return null;
    const c = Math.round((E - g.E0) / g.dx);
    const j = Math.round((g.N0 - N) / g.dx);
    if (c < 0 || j < 0 || c >= g.nx || j >= g.ny) return null;
    const i = j * g.nx + c;
    return { i, z: g.Z[i] as number };
  }

  /* ---------- texture màu ---------- */

  private taoTextureMau(): void {
    const g = this.bo?.grid;
    if (!g) return;
    const cv = document.createElement('canvas');
    cv.width = g.nx;
    cv.height = g.ny;
    this.texCv = cv;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = this.r.capabilities.getMaxAnisotropy();
    this.mat = new THREE.MeshLambertMaterial({ map: this.tex, side: THREE.DoubleSide });
    const url = this.bo?.rgbUrl ?? '';
    if (url) this.napRgb(url);
  }

  /** Nạp ảnh trực giao rồi tô lại (bản gốc: `img.onload` → `paint()`). */
  private napRgb(url: string): void {
    const my = this.bo?.key ?? '';
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((b) => createImageBitmap(b))
      .then((bmp) => {
        if (this.huy || this.bo?.key !== my) {
          bmp.close();
          return;
        }
        const g = this.bo?.grid;
        if (!g) {
          bmp.close();
          return;
        }
        const cv = document.createElement('canvas');
        cv.width = g.nx;
        cv.height = g.ny;
        const ctx = cv.getContext('2d');
        if (ctx) {
          ctx.drawImage(bmp, 0, 0);
          this.rgb = ctx.getImageData(0, 0, g.nx, g.ny).data;
        }
        bmp.close();
        this.toMau();
      })
      .catch(() => {
        // Không có ảnh trực giao → tô bằng thang màu cao độ (bản gốc không xử lý trường hợp này).
        if (this.huy) return;
        this.rgb = null;
        this.toMau();
      });
  }

  /** Tô lại toàn bộ texture theo lớp màu + đồng mức (bản gốc `paint()`). */
  private toMau(): void {
    const g = this.bo?.grid;
    if (!g || !this.texCv || !this.tex || !this.bo) return;
    const data = paintTerrain(g.Z, g.SRC, g.nx, g.ny, {
      col: this.col,
      ctr: this.ctr,
      hy: this.opt.hy,
      wlBay: this.bo.wlBay,
      waterLevel: this.wl,
      seedZ: this.bo.seedZ,
      HS: this.bo.hs,
      rgb: this.rgb,
    });
    const ctx = this.texCv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(g.nx, g.ny);
    img.data.set(data);
    ctx.putImageData(img, 0, 0);
    this.tex.needsUpdate = true;
    this.xinVe();
  }

  /**
   * Nền ảnh vệ tinh: ghép tile Esri cho khung địa lý của bộ, đặt mặt phẳng ở cao độ
   * thấp hơn `zmin` để không cắt qua địa hình. Lỗi mạng → im lặng, không có nền.
   */
  napNenVeTinh(url: string, bounds: [[number, number], [number, number]]): void {
    void taiNenVeTinh(url, bounds).then((kq) => {
      if (this.huy || !kq) return;
      this.boNen(kq);
    });
  }

  private boNen(kq: { canvas: HTMLCanvasElement; bounds: [[number, number], [number, number]] }): void {
    if (this.nen) {
      this.sc.remove(this.nen);
      this.nen.geometry.dispose();
      const m = this.nen.material as THREE.MeshBasicMaterial;
      m.map?.dispose();
      m.dispose();
      this.nen = null;
    }
    const g = this.bo?.grid;
    if (!g || !this.bo) return;
    /* Bốn góc khung ảnh (WGS84) → VN-2000 → mét cục bộ, để đặt mặt phẳng đúng vị trí. */
    const [namTay, bacDong] = kq.bounds;
    const p = (lat: number, lon: number): [number, number] => {
      const en = fwd(lat, lon);
      return [en.E - this.Ec, en.N - this.Nc];
    };
    const a = p(namTay[0], namTay[1]);
    const b = p(bacDong[0], bacDong[1]);
    const rong = Math.abs(b[0] - a[0]);
    const cao = Math.abs(b[1] - a[1]);
    if (!(rong > 0 && cao > 0)) return;
    const tex = new THREE.CanvasTexture(kq.canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    this.nen = new THREE.Mesh(new THREE.PlaneGeometry(rong, cao), mat);
    this.nen.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, this.bo.zmin - 12);
    this.sc.add(this.nen);
    this.xinVe();
  }

  /** Bật/tắt nền ảnh vệ tinh. */
  setNenVeTinh(bat: boolean): void {
    if (this.nen) this.nen.visible = bat;
    this.xinVe();
  }

  /* ---------- lưới ---------- */

  private dungLuoi(): void {
    const g = this.bo?.grid;
    if (!g || !this.mat || !this.bo) return;
    if (this.mesh) {
      this.grp.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    const m = buildTerrainMesh(g, this.step, this.bo.zmin, this.Ec, this.Nc);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(m.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(m.index, 1));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.grp.add(this.mesh);
  }

  private taoMatNuoc(): void {
    const g = this.bo?.grid;
    if (!g) return;
    if (this.wm) {
      this.grp.remove(this.wm);
      this.wm.geometry.dispose();
      (this.wm.material as THREE.Material).dispose();
      this.wm = null;
    }
    this.mtex?.dispose();
    const cv = document.createElement('canvas');
    cv.width = g.nx;
    cv.height = g.ny;
    this.mcv = cv;
    this.mtex = new THREE.CanvasTexture(cv);
    this.mtex.colorSpace = THREE.SRGBColorSpace;
    const wmat = new THREE.MeshPhongMaterial({
      color: 0xffffff,
      map: this.mtex,
      transparent: true,
      depthWrite: false,
      shininess: 90,
      specular: 0x6f8fa8,
      side: THREE.DoubleSide,
    });
    this.wm = new THREE.Mesh(new THREE.PlaneGeometry(g.nx * g.dx, g.ny * g.dx), wmat);
    this.wm.position.set(
      g.E0 - g.dx / 2 + (g.nx * g.dx) / 2 - this.Ec,
      g.N0 + g.dx / 2 - (g.ny * g.dx) / 2 - this.Nc,
      0,
    );
    this.wm.visible = false;
    this.grp.add(this.wm);
  }

  private donLuoi(): void {
    if (this.mesh) {
      this.grp.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh = null;
    }
    this.mat?.dispose();
    this.mat = null;
    this.tex?.dispose();
    this.tex = null;
    this.texCv = null;
    if (this.wm) {
      this.grp.remove(this.wm);
      this.wm.geometry.dispose();
      (this.wm.material as THREE.Material).dispose();
      this.wm = null;
    }
    this.mtex?.dispose();
    this.mtex = null;
    this.mcv = null;
    this.rgb = null;
    this.nuocCo = false;
  }

  /* ---------- tuyến mặt cắt vẽ theo địa hình ---------- */

  /**
   * Port `drape()`: lấy mẫu mỗi `dx` dọc tuyến, nối các đoạn liên tục (bỏ qua mẫu NaN);
   * mỗi đoạn là một `Line` + một ống nhỏ cho thấy rõ trên nền. Toạ độ z KHÔNG nhân `ex`
   * vì nhóm `on3` nằm trong `grp` (đã bị `scale.z`).
   */
  private drape(a: DiemEN, b: DiemEN, mau: number): THREE.Group {
    const g = this.bo?.grid;
    const gr = new THREE.Group();
    if (!g) return gr;
    const L = Math.hypot(b.E - a.E, b.N - a.N);
    const n = Math.max(2, Math.min(3000, Math.ceil(L / g.dx)));
    const segs: THREE.Vector3[][] = [];
    let cur: THREE.Vector3[] = [];
    for (let k = 0; k <= n; k++) {
      const E = a.E + ((b.E - a.E) * k) / n;
      const N = a.N + ((b.N - a.N) * k) / n;
      const z = this.hAt(E - this.Ec, N - this.Nc);
      if (z === z) cur.push(new THREE.Vector3(E - this.Ec, N - this.Nc, z + 0.6));
      else {
        if (cur.length > 1) segs.push(cur);
        cur = [];
      }
    }
    if (cur.length > 1) segs.push(cur);
    const lineMat = new THREE.LineBasicMaterial({ color: mau, depthTest: false });
    for (const s of segs) {
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(s), lineMat);
      l.renderOrder = 9;
      gr.add(l);
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(s), Math.min(1200, s.length * 2), Math.max(0.6, g.dx * 0.6), 6, false);
      gr.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: mau, depthTest: true })));
    }
    return gr;
  }

  private xoaDayThu(): void {
    if (!this.rub) return;
    this.on3.remove(this.rub);
    this.xoaNhom(this.rub);
    this.rub = null;
  }

  private xoaNhom(gr: THREE.Object3D): void {
    gr.traverse((q) => {
      const m = q as THREE.Mesh;
      m.geometry?.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
  }

  private donCat(): void {
    for (const o of [this.line, this.rub]) {
      if (!o) continue;
      this.on3.remove(o);
      this.xoaNhom(o);
    }
    this.line = null;
    this.rub = null;
    this.sA.visible = false;
    this.sB.visible = false;
    this.sH.visible = false;
  }

  /* ---------- bay camera ---------- */

  private bayToi(px: number, py: number, pz: number, tx: number, ty: number, tz: number): void {
    this.huyBay();
    const giam =
      document.documentElement.getAttribute('data-reduce-motion') === '1' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    const c0 = this.cam.position.clone();
    const t0 = this.ct.target.clone();
    const c1 = new THREE.Vector3(px, py, pz);
    const t1 = new THREE.Vector3(tx, ty, tz);
    if (giam) {
      this.cam.position.copy(c1);
      this.ct.target.copy(t1);
      this.ct.update();
      this.xinVe();
      return;
    }
    const batDau = performance.now();
    const buoc = (now: number) => {
      const k = Math.min(1, (now - batDau) / BAY_MS);
      const e = 1 - Math.pow(1 - k, 3);
      this.cam.position.lerpVectors(c0, c1, e);
      this.ct.target.lerpVectors(t0, t1, e);
      this.ct.update();
      this.xinVe();
      if (k < 1) this.rafBay = requestAnimationFrame(buoc);
      else this.rafBay = 0;
    };
    this.rafBay = requestAnimationFrame(buoc);
  }

  private huyBay(): void {
    if (this.rafBay) cancelAnimationFrame(this.rafBay);
    this.rafBay = 0;
  }

  /* ---------- sự kiện chuột ---------- */

  private noiSuKien(): void {
    const el = this.r.domElement;
    const { signal } = this.ac;

    // Mất context (driver reset, GPU đổi, tab bị treo lâu trên máy yếu) thì ba tự dựng lại tài
    // nguyên khi context trở lại — nhưng vẽ theo yêu cầu nên phải tự xin một khung hình mới,
    // nếu không sân khấu đứng nguyên màu nền. `preventDefault` là điều kiện để trình duyệt
    // cho phép khôi phục context.
    el.addEventListener('webglcontextlost', (e) => e.preventDefault(), { signal });
    el.addEventListener('webglcontextrestored', () => this.xinVe(), { signal });

    el.addEventListener(
      'pointerdown',
      (e) => {
        this.down = { x: e.clientX, y: e.clientY };
      },
      { signal },
    );

    el.addEventListener(
      'pointerup',
      (e) => {
        const d = this.down;
        this.down = null;
        if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
        const p = this.probe(e.clientX, e.clientY);
        if (!p) return;
        const E = p[0] + this.Ec;
        const N = p[1] + this.Nc;
        if (this.cheDoCat) {
          this.opt.onDiemCat({ E, N });
          return;
        }
        const o = this.oTai(E, N);
        const g = this.bo?.grid;
        if (!o || !g) return;
        const z = o.z;
        this.mk.userData.E = E;
        this.mk.userData.N = N;
        this.mk.userData.z = z === z ? z : 40;
        this.mk.position.copy(this.wpos(E, N, this.mk.userData.z as number));
        this.mk.visible = true;
        this.opt.onGhim({ E, N, z, src: g.SRC[o.i] ?? 255, clientX: e.clientX, clientY: e.clientY });
        this.xinVe();
      },
      { signal },
    );

    el.addEventListener(
      'pointermove',
      (e) => {
        if (e.buttons) {
          this.hv = null;
          if (this.rafDo) {
            cancelAnimationFrame(this.rafDo);
            this.rafDo = 0;
          }
          this.opt.onDo(null);
          return;
        }
        this.hv = { x: e.clientX, y: e.clientY };
        if (this.rafDo) return;
        this.rafDo = requestAnimationFrame(() => {
          this.rafDo = 0;
          const hv = this.hv;
          if (!hv || this.huy) return;
          const p = this.probe(hv.x, hv.y);
          if (!p) {
            this.opt.onDo(null);
            return;
          }
          const E = p[0] + this.Ec;
          const N = p[1] + this.Nc;
          const z = this.hAt(p[0], p[1]);
          const g = this.bo?.grid;
          const o = this.oTai(E, N);
          this.opt.onDo({ E, N, z, src: o && g ? (g.SRC[o.i] ?? 255) : 255, clientX: hv.x, clientY: hv.y });
          if (this.cheDoCat && this.catA) {
            this.xoaDayThu();
            this.rub = this.drape(this.catA, { E, N }, MAU_DAY_THU);
            this.on3.add(this.rub);
            this.xinVe();
          }
        });
      },
      { signal },
    );

    el.addEventListener(
      'pointerleave',
      () => {
        this.hv = null;
        this.opt.onDo(null);
      },
      { signal },
    );
  }

  /**
   * Dò cao độ bằng ray-march trên lưới (bản gốc `probe()`): bước 1,5·dx rồi chia đôi 20 lần.
   * Trả toạ độ cục bộ `[x, y]` hoặc `null`.
   */
  private probe(cx: number, cy: number): [number, number] | null {
    const g = this.bo?.grid;
    if (!g || !this.bo) return null;
    const b = this.r.domElement.getBoundingClientRect();
    if (!b.width || !b.height) return null;
    this.rc.setFromCamera(
      new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1),
      this.cam,
    );
    const o = this.rc.ray.origin;
    const dv = this.rc.ray.direction;
    return rayMarchTerrain(g, [o.x, o.y, o.z], [dv.x, dv.y, dv.z], this.Ec, this.Nc, this.ex, this.bo.zmax, this.cam.position.length());
  }
}
