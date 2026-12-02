/**
 * bim-viewer.ts — cảnh 3D mô hình BIM (three.js r160), port `bim3D()` của bản gốc
 * (`reference/js/03-app-main.js` dòng 1270–1661).
 *
 * Giữ nguyên văn phần nhìn thấy được của bản gốc:
 *  - vật liệu mỗi khối: màu `c/255`, `transparent: t>0`, `opacity: 1−t/100`, `depthWrite: t<50`,
 *    `DoubleSide`, đèn phát sáng `(1, 0.85, 0.5)` cường độ 0,15 ban ngày / 1,6 ban đêm;
 *  - lưới nền `GridHelper(2400, 48)` ở `bb.min.z − 0,5`, độ đục 0,45;
 *  - tách hạng mục + bay camera `fly()` (hướng riêng từng hạng mục, hệ số độ cao 0,62 / 0,75);
 *  - ViewCube kiểu Revit: 6 mặt, 4 mũi tên lật, hệ trục PCA từng hạng mục (FRONT hướng hồ),
 *    vòng la bàn chữ "B", nút "3D"; 7 hướng nhìn Top/Bottom/Front/Back/Left/Right;
 *  - Sáng/Trưa/Chiều/Đêm: gradient trời + bộ đèn của bản gốc;
 *  - mặt cắt công trình A→B: cắt tam giác (worker), tô chẵn–lẻ theo cột điểm ảnh, thứ tự vật
 *    liệu, địa hình 2023 + nước lan, mốc tường chắn sóng/đỉnh đập, zoom (Shift/Ctrl), kéo dịch,
 *    nhấp đúp về toàn tuyến, "Cắt 3D" (clipping plane), "Đổi chiều", "Xuất PNG", khung kéo thả;
 *  - dòng chảy qua tràn động + tia mũi phun + vân nước cuộn;
 *  - chọn cấu kiện (tô vàng) + "Phóng tới"; tooltip cấu kiện khi rê chuột;
 *  - Tham quan, Xoay tự động, Chụp ảnh 4K.
 *
 * Nâng cấp (không đổi số nào): render theo yêu cầu, DPR ≤ 2, nhãn điểm nóng CSS2D cho 4 hạng
 * mục, gỡ sạch listener/geometry/texture khi rời màn (bản gốc rò rỉ).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import {
  entityCenter,
  entityCountByGroup,
  entityInfo,
  flyTarget,
  groupBox,
  materialRows,
  pcaAngle,
  rotateByAngle,
  splitMeshes,
  summaryText,
  triangleCountByGroup,
  type BimMeshData,
  type MaterialRow,
} from '../engine/bim.ts';
import { buildSpillPath, buildSpillWater, createJetParticles, stepJet, type SpillPath, type SpillWater } from '../engine/spillway.ts';
import type { WaterStop } from '../engine/terrain.ts';
import type { BimEntity, BimFlowParams, BimMesh, TerrainGrid } from '../engine/types.ts';

/** Preset thời điểm trong ngày (nguyên văn `content/cong-trinh-3d.json → thoi_diem`). */
export interface TodBim {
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

/** Bối cảnh địa hình 2023 cho nền cảnh + mặt cắt. */
export interface BoiCanhDiaHinh {
  grid: TerrainGrid;
  /** URL ảnh màu (jpg); `null` thì dùng màu đất trung tính. */
  rgbUrl: string | null;
  zmin: number;
  /** Mực nước đang xem. */
  wl: number;
  /** Bitmask ô ngập (nx·ny) của lần loang gần nhất. */
  mask: Uint8Array | null;
  /** Có ô ngập nào không (để khỏi duyệt mask 2,3 triệu ô mỗi lần vẽ). */
  coNuoc: boolean;
}

/** Nhãn mà khung vẽ mặt cắt cần (phần còn lại do trang dựng). */
export interface NhanMatCat {
  tieu_de: string;
  dai: string;
  tu_a: string;
  tu_b: string;
  mat_ground: string;
  muc_nuoc: string;
  huong_tc: string;
  huong_dd: string;
  truc_ngang: string;
  truc_dung: string;
  cu_ly: string;
  con_tro: string;
  dinh_a: string;
  dinh_b: string;
  khong_co: string;
}

/** Một đoạn cắt của mặt cắt, đủ để vẽ lại. */
export interface DuLieuMatCat {
  L: number;
  t0: number;
  t1: number;
  A: readonly [number, number, number];
  B: readonly [number, number, number];
  ux: number;
  uy: number;
  polys: Array<{ g: string; name: string; color: readonly [number, number, number]; transparency: number; s: Float32Array }>;
  ter: Array<{ s: number; z: number; wet: boolean }>;
  env: Float32Array;
  water: { bot: Float32Array; wet: Uint8Array } | null;
  hasDam: boolean;
  zmin: number;
  zmax: number;
  /** Mực nước dùng để tô nước trong mặt cắt. */
  wl: number;
  /** Có vẽ đường mặt đất 2023 hay không (theo công tắc lớp địa hình). */
  showT: boolean;
}

/** Kết quả chọn điểm A/B trên mô hình (toạ độ cục bộ). */
export type DiemCat = readonly [number, number, number];

/** Thông tin cấu kiện dưới con trỏ (để trang dựng tooltip). */
export interface CauKienHover {
  e: number;
  p: readonly [number, number, number];
  /** Hạng mục của khối bị trúng (`dap` | `tran` | …). */
  g: string;
  /** Tên vật liệu Revit của khối bị trúng. */
  mat: string;
  /** Toạ độ trong sân khấu để đặt tooltip (px). */
  x: number;
  y: number;
}

export interface BimViewerOptions {
  host: HTMLElement;
  meshes: readonly BimMesh[];
  els: readonly BimEntity[];
  C: readonly [number, number, number];
  fov: number;
  near: number;
  far: number;
  maxPolar: number;
  tod: readonly TodBim[];
  flow: BimFlowParams;
  tenNhom: Record<string, string>;
  /** Hướng bay + hệ số độ cao từng hạng mục (nguyên văn `content/cong-trinh-3d.json → bim.hang_muc`). */
  hangMuc: ReadonlyArray<{ g: string; ten: string; huong: readonly [number, number]; z: number }>;
  /** Nhãn điểm nóng CSS2D cho 4 hạng mục. */
  diemNong: ReadonlyArray<{ g: string; ten: string }>;
  /** Nhãn "Toàn bộ công trình" cho dòng tổng kết. */
  toanBo: string;
  /** Mẫu câu `tour.n_cau_kien` ({n}) cho nhãn điểm nóng. */
  nCauKien: string;
  waterStops: readonly WaterStop[];
  /** Mốc thiết kế: tường chắn sóng, đỉnh đập. */
  moc: { tuong: number; dinh: number };
  /** Chữ "B" của la bàn ViewCube + gợi ý mũi tên. */
  viewCube: { bac: string; hint: string; lat: Record<'up' | 'down' | 'left' | 'right', string> };
  /** Nhãn cho khung vẽ mặt cắt. */
  nhanCat: NhanMatCat;
  onHover: (h: CauKienHover | null) => void;
  onChon: (e: number) => void;
  /** Bấm nhãn điểm nóng: trang mở thẻ thông số (GTI) của hạng mục. */
  onDiemNong?: (g: string) => void;
  /** Đang chọn A/B; `coA` cho biết đã có điểm A. */
  onCheDoCat: (bat: boolean, coA: boolean) => void;
  onLoiWebGL: () => void;
}

const MAU_CAT_A = 0x18a058;
const MAU_CAT_B = 0xd03030;
const MAU_CAT_HOVER = 0x00e5ff;
const MAU_RIBBON = 0xfff4a0;
const MAU_DUONG_CAT = 0xd32f2f;
const MAU_CHON = 0xffc400;

const BAY_MS = 1100;
const LOOK_MS = 800;
const PHONG_TOI_MS = 900;
const TOUR_BAY_MS = 1200;
const TOUR_DUNG_MS = 6500;

const DIRS = {
  top: [0, 0, 1],
  bottom: [0, 0, -1],
  front: [0, -1, 0],
  back: [0, 1, 0],
  left: [-1, 0, 0],
  right: [1, 0, 0],
} as const;

const FACES = [
  { k: 'top', t: 'TOP', n: [0, 0, 1], u: [1, 0, 0], v: [0, -1, 0] },
  { k: 'bottom', t: 'BOTTOM', n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
  { k: 'front', t: 'FRONT', n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, -1] },
  { k: 'back', t: 'BACK', n: [0, 1, 0], u: [-1, 0, 0], v: [0, 0, -1] },
  { k: 'left', t: 'LEFT', n: [-1, 0, 0], u: [0, -1, 0], v: [0, 0, -1] },
  { k: 'right', t: 'RIGHT', n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, -1] },
] as const;

const ARW = [
  { k: 'up', p: [70, 7], d: [0, -1] },
  { k: 'down', p: [70, 133], d: [0, 1] },
  { k: 'left', p: [7, 70], d: [-1, 0] },
  { k: 'right', p: [133, 70], d: [1, 0] },
] as const;

interface Canh {
  mesh: BimMeshData;
  obj: THREE.Mesh;
  lamp: boolean;
}

interface KhungVe {
  s0: number;
  k: number;
  z0: number;
  kz: number;
}

interface KhungToaDo {
  X: (s: number) => number;
  Y: (z: number) => number;
  ml: number;
  mt: number;
  pw: number;
  ph: number;
}

interface KetQuaViewCube {
  arrow?: 'up' | 'down' | 'left' | 'right';
  f?: (typeof FACES)[number];
  zone?: [number, number] | null;
}

function ease(u: number): number {
  return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
}

function reducedMotion(): boolean {
  if (typeof document === 'undefined') return false;
  if (document.documentElement.getAttribute('data-reduce-motion') === '1') return true;
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Định dạng số kiểu Việt Nam cho khung vẽ (giống `vnf` của bản gốc). */
function vnf(x: number, n: number): string {
  return x.toFixed(n).replace('.', ',');
}

export class BimViewer {
  private host: HTMLElement;
  private opt: BimViewerOptions;
  private r: THREE.WebGLRenderer;
  private lbl: CSS2DRenderer;
  private sc = new THREE.Scene();
  private cam: THREE.PerspectiveCamera;
  private ct: OrbitControls;
  private hemi: THREE.HemisphereLight;
  private sun: THREE.DirectionalLight;
  private bim = new THREE.Group();
  private catGrp = new THREE.Group();
  private rc = new THREE.Raycaster();

  canh: Canh[] = [];
  private TE: Uint16Array = new Uint16Array(0);
  private EB: Float32Array = new Float32Array(0);
  private bbAll = new THREE.Box3();
  private grid: THREE.GridHelper | null = null;
  private lamps: THREE.Mesh[] = [];

  private solo = '';
  private mvis: Record<string, boolean> = {};
  private tod: string;
  private spin = false;
  /** Xem 360° quanh tâm hộp bao (CLAUDE.md §6.2) — vòng lặp riêng, tốc độ bậc/giây. */
  private quay360 = false;
  private qTocDo = 0;
  private qLuc = 0;
  private tour: { t: number; i: number; seq: string[] } | null = null;
  private selMesh: THREE.Mesh | null = null;

  /* bối cảnh địa hình 2023 */
  private dia: BoiCanhDiaHinh | null = null;
  private tm: THREE.Mesh | null = null;
  private wm: THREE.Mesh | null = null;
  private wtex: THREE.CanvasTexture | null = null;
  private diaBat = true;
  private nuocBat = true;

  /* dòng chảy qua tràn */
  private path: SpillPath | null = null;
  private flGrp = new THREE.Group();
  private flSheet: THREE.Mesh | null = null;
  private flTex: THREE.CanvasTexture | null = null;
  private flWater: SpillWater | null = null;
  private flParts = createJetParticles(900, Math.random);
  private flPoints: THREE.Points | null = null;
  private flRaf = 0;
  private flLast = 0;

  /* mặt cắt */
  private cat = {
    mode: false,
    A: null as THREE.Vector3 | null,
    B: null as THREE.Vector3 | null,
    flip: false,
    clip: false,
    data: null as DuLieuMatCat | null,
    view: null as KhungVe | null,
    tf: null as KhungToaDo | null,
    hov: null as [number, number] | null,
    cv: null as HTMLCanvasElement | null,
    tip: null as HTMLElement | null,
    pn: null as HTMLElement | null,
    pd: null as null | [number, number, number, number],
  };
  private clipPlane = new THREE.Plane();
  private mA: THREE.Mesh;
  private mB: THREE.Mesh;
  private mH: THREE.Mesh;
  private ribbon: THREE.Line;
  private ribbonGeo = new THREE.BufferGeometry();
  private catLine: THREE.LineSegments | null = null;

  /* ViewCube */
  private vcCv: HTMLCanvasElement | null = null;
  private vcHov: KetQuaViewCube | null = null;
  private vcFr: Record<string, number> = {};
  private below = false;

  /* điểm nóng */
  private nong: CSS2DObject[] = [];
  private nongBat = true;

  private ac = new AbortController();
  private ro: ResizeObserver;
  private raf = 0;
  private rafBay = 0;
  private rafHover = 0;

  private down: { x: number; y: number } | null = null;
  private hv: { x: number; y: number } | null = null;
  private huy = false;

  constructor(o: BimViewerOptions) {
    this.host = o.host;
    this.opt = o;
    this.tod = o.tod[0]?.khoa ?? 'ngay';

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
    this.r.domElement.className = 'ct-cv';
    this.host.insertBefore(this.r.domElement, this.host.firstChild);

    // Nhãn điểm nóng (CSS2D) — không bắt sự kiện chuột để không chắn cảnh.
    this.lbl = new CSS2DRenderer();
    this.lbl.setSize(W, H);
    this.lbl.domElement.className = 'ct-lbl';
    this.host.insertBefore(this.lbl.domElement, this.host.firstChild);

    this.cam = new THREE.PerspectiveCamera(o.fov, W / H, o.near, o.far);
    this.cam.up.set(0, 0, 1);

    this.hemi = new THREE.HemisphereLight(0xe6f0fa, 0x6b5f4c, 1.05);
    this.sun = new THREE.DirectionalLight(0xfff4e2, 1.45);
    this.sc.add(this.hemi, this.sun);

    this.ct = new OrbitControls(this.cam, this.r.domElement);
    this.ct.maxPolarAngle = Math.PI * o.maxPolar;

    this.mA = this.diemCat(MAU_CAT_A);
    this.mB = this.diemCat(MAU_CAT_B);
    this.mH = this.diemCat(MAU_CAT_HOVER);
    this.ribbon = new THREE.Line(this.ribbonGeo, new THREE.LineBasicMaterial({ color: MAU_RIBBON, depthTest: false }));
    this.ribbon.renderOrder = 9;
    this.ribbon.visible = false;
    this.catGrp.add(this.mA, this.mB, this.mH, this.ribbon);
    this.catGrp.visible = false;
    this.sc.add(this.bim, this.catGrp, this.flGrp);

    this.setTod(this.tod);
    this.noiSuKien();
    this.ro = new ResizeObserver(this.resize);
    this.ro.observe(this.host);
  }

  /* ---------------------------------------------------------------- */
  /* Nạp mô hình                                                       */
  /* ---------------------------------------------------------------- */

  /** Dựng hình học từ đỉnh đã giải mã trong worker rồi đặt khung nhìn mặc định. */
  napMoHinh(vertices: Float32Array, TE: Uint16Array, boxes: Float32Array): void {
    this.TE = TE;
    this.EB = boxes;
    const meshes = splitMeshes(vertices, this.opt.meshes);
    const mats = new Map<string, THREE.MeshLambertMaterial>();
    for (const m of meshes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.position, 3));
      g.computeVertexNormals();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      const lamp = /phat sang/i.test(m.mesh.m);
      const key = `${m.mesh.c.join(',')}/${m.mesh.t}${lamp ? 'L' : ''}`;
      let mat = mats.get(key);
      if (!mat) {
        const c = m.mesh.c;
        mat = new THREE.MeshLambertMaterial({
          color: new THREE.Color(c[0] / 255, c[1] / 255, c[2] / 255),
          transparent: m.mesh.t > 0,
          opacity: 1 - m.mesh.t / 100,
          side: THREE.DoubleSide,
          emissive: lamp ? new THREE.Color(1, 0.85, 0.5) : new THREE.Color(0, 0, 0),
          emissiveIntensity: lamp ? 0.15 : 0,
          depthWrite: m.mesh.t < 50,
        });
        mats.set(key, mat);
      }
      const obj = new THREE.Mesh(g, mat);
      obj.userData.mesh = m.mesh;
      this.bim.add(obj);
      this.canh.push({ mesh: m, obj, lamp });
      if (lamp) this.lamps.push(obj);
    }
    this.bbAll = new THREE.Box3().setFromObject(this.bim);

    const gr = new THREE.GridHelper(2400, 48, 0x9aa7ad, 0xc4ccd0);
    gr.rotation.x = Math.PI / 2;
    gr.position.set(
      (this.bbAll.min.x + this.bbAll.max.x) / 2,
      (this.bbAll.min.y + this.bbAll.max.y) / 2,
      this.bbAll.min.z - 0.5,
    );
    const gm = gr.material as THREE.LineBasicMaterial;
    gm.transparent = true;
    gm.opacity = 0.45;
    this.sc.add(gr);
    this.grid = gr;

    this.dungDiemNong();
    this.vis();
    this.bay('');
    this.setTod(this.tod);
    this.veViewCube();
    this.xinVe();
  }

  /** Rời màn: gỡ listener, giải phóng geometry/texture/renderer. */
  dispose(): void {
    this.huy = true;
    this.ac.abort();
    this.ro.disconnect();
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.rafBay);
    cancelAnimationFrame(this.rafHover);
    cancelAnimationFrame(this.flRaf);
    if (this.tour) {
      window.clearTimeout(this.tour.t);
      this.tour = null;
    }
    this.sc.traverse((obj) => {
      const m = obj as THREE.Mesh;
      m.geometry?.dispose();
      const mt = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mt)) mt.forEach((x) => x.dispose());
      else mt?.dispose();
    });
    this.r.dispose();
    this.r.domElement.parentNode?.removeChild(this.r.domElement);
    this.lbl.domElement.parentNode?.removeChild(this.lbl.domElement);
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
    this.lbl.setSize(W, H);
    this.veNgay();
  };

  /** Vẽ lại ngay cả hai lớp. */
  veNgay(): void {
    if (this.huy) return;
    this.r.render(this.sc, this.cam);
    this.chongLanNhan();
    this.lbl.render(this.sc, this.cam);
  }

  /**
   * Ẩn nhãn điểm nóng bị nhãn khác che, ưu tiên nhãn gần camera (bản gốc để chồng nhau;
   * đây là sửa lỗi trình bày, không đổi số liệu — nhãn ẩn vẫn bấm được qua nút hạng mục).
   */
  private chongLanNhan(): void {
    if (!this.nong.length) return;
    const hop: Array<{ el: HTMLElement; x: number; y: number; w: number; h: number; s: number }> = [];
    const v = new THREE.Vector3();
    for (const o of this.nong) {
      const el = o.element as HTMLElement;
      if (!o.visible) continue;
      const b = el.getBoundingClientRect();
      if (!b.width) continue;
      o.getWorldPosition(v);
      hop.push({ el, x: b.left, y: b.top, w: b.width, h: b.height, s: v.distanceTo(this.cam.position) });
    }
    hop.sort((a, b) => a.s - b.s);
    const daDat: typeof hop = [];
    for (const n of hop) {
      const chong = daDat.some((d) => n.x < d.x + d.w && n.x + n.w > d.x && n.y < d.y + d.h && n.y + n.h > d.y);
      n.el.style.visibility = chong ? 'hidden' : '';
      if (!chong) daDat.push(n);
    }
  }

  /* ---------------------------------------------------------------- */
  /* Thời điểm / hiển thị                                              */
  /* ---------------------------------------------------------------- */

  /** Sáng/Trưa/Chiều/Đêm — nguyên văn `setTod()`. */
  setTod(khoa: string): void {
    const p = this.opt.tod.find((t) => t.khoa === khoa);
    if (!p) return;
    this.tod = khoa;
    this.host.style.background = p.sky;
    this.hemi.color.set(p.hs);
    this.hemi.groundColor.set(p.hg);
    this.hemi.intensity = p.hi;
    this.sun.color.set(p.sc);
    this.sun.intensity = p.si;
    this.sun.position.set(p.sp[0], p.sp[1], p.sp[2]);
    const em = khoa === 'dem' ? 1.6 : 0.15;
    for (const m of this.lamps) (m.material as THREE.MeshLambertMaterial).emissiveIntensity = em;
    this.xinVe();
  }

  get thoiDiem(): string {
    return this.tod;
  }

  get dangTach(): string {
    return this.solo;
  }

  /** Tách lẻ một hạng mục (`''` = toàn bộ) — nguyên văn `setSolo()`. */
  setSolo(g: string): void {
    /* Đổi hạng mục thì tâm quay đổi theo: dừng 360° để không quay quanh tâm cũ. */
    if (this.quay360) this.setQuay360(false);
    this.solo = g;
    this.vis();
    this.bay(g);
    this.veViewCube();
  }

  /** Bật/tắt nhãn điểm nóng. */
  setDiemNong(bat: boolean): void {
    this.nongBat = bat;
    for (const o of this.nong) o.visible = bat;
    this.xinVe();
  }

  /** Danh sách vật liệu đang hiện (theo hạng mục đang tách). */
  danhSachVatLieu(): MaterialRow[] {
    return materialRows(
      this.canh.map((c) => c.mesh),
      this.solo,
    );
  }

  /** Bật/tắt một vật liệu (`g|m`). */
  setVatLieu(key: string, bat: boolean): void {
    this.mvis[key] = bat;
    this.vis();
  }

  /** Dòng tổng kết "…: N cấu kiện · M tam giác". */
  tongKet(): string {
    if (this.solo) {
      const cnt = entityCountByGroup(this.opt.els)[this.solo] ?? 0;
      const tri = triangleCountByGroup(this.canh.map((c) => c.mesh))[this.solo] ?? 0;
      return summaryText(cnt, tri, this.opt.tenNhom[this.solo] ?? this.solo);
    }
    const tong = this.canh.reduce((s, c) => s + c.mesh.mesh.n / 3, 0);
    return summaryText(this.opt.els.length, tong, this.opt.toanBo);
  }

  /* ---------------------------------------------------------------- */
  /* Hướng nhìn                                                        */
  /* ---------------------------------------------------------------- */

  /** Nút 3D/Top/Bottom/Front/Back/Left/Right. */
  nhinTheo(khoa: string): void {
    if (khoa === '3d') {
      this.veMacDinh();
      return;
    }
    const d = DIRS[khoa as keyof typeof DIRS];
    if (!d) return;
    this.look(new THREE.Vector3(d[0], d[1], d[2]), khoa);
  }

  /** Về hướng nhìn 3D mặc định — nguyên văn `home()`. */
  veMacDinh(): void {
    this.below = false;
    this.ct.maxPolarAngle = this.solo ? Math.PI : Math.PI * this.opt.maxPolar;
    if (this.grid) this.grid.visible = true;
    this.vis();
    this.bay(this.solo);
    this.veViewCube();
  }

  /** Gắn canvas ViewCube do trang dựng (140×140 CSS px). */
  ganViewCube(cv: HTMLCanvasElement): void {
    this.vcCv = cv;
    const { signal } = this.ac;
    cv.addEventListener('pointermove', (e) => {
      const h = this.hitViewCube(e);
      cv.title = h?.arrow ? this.opt.viewCube.lat[h.arrow] : this.opt.viewCube.hint;
      const same =
        h?.arrow === this.vcHov?.arrow &&
        h?.f === this.vcHov?.f &&
        JSON.stringify(h?.zone ?? null) === JSON.stringify(this.vcHov?.zone ?? null);
      if (!same) {
        this.vcHov = h;
        this.veViewCube();
      }
    }, { signal });
    cv.addEventListener('pointerleave', () => {
      this.vcHov = null;
      this.veViewCube();
    }, { signal });
    cv.addEventListener('click', (e) => {
      const h = this.hitViewCube(e);
      if (!h) return;
      if (h.arrow) {
        this.roll(h.arrow);
        return;
      }
      const f = h.f;
      if (!f) return;
      const d = new THREE.Vector3(...this.rot(f.n));
      if (h.zone) {
        const u = this.rot(f.u);
        const v = this.rot(f.v);
        d.add(new THREE.Vector3(u[0], u[1], u[2]).multiplyScalar(h.zone[0]));
        d.add(new THREE.Vector3(v[0], v[1], v[2]).multiplyScalar(-h.zone[1]));
      }
      this.look(d.normalize(), h.zone ? null : f.k);
    }, { signal });
    this.veViewCube();
  }

  /* ---------------------------------------------------------------- */
  /* Chụp ảnh 4K                                                       */
  /* ---------------------------------------------------------------- */

  /** Kết xuất 3840×N kèm gradient trời — nguyên văn `$('bShot')`. */
  async chup4k(): Promise<Blob | null> {
    const W0 = this.host.clientWidth;
    const H0 = this.host.clientHeight;
    if (!W0 || !H0) return null;
    const pr = this.r.getPixelRatio();
    const k2 = 3840 / W0;
    this.r.setPixelRatio(k2);
    this.r.setSize(W0, H0);
    const cv = document.createElement('canvas');
    cv.width = 3840;
    cv.height = Math.round(H0 * k2);
    const g = cv.getContext('2d');
    if (!g) {
      this.r.setPixelRatio(pr);
      this.r.setSize(W0, H0);
      this.veNgay();
      return null;
    }
    const preset = this.opt.tod.find((t) => t.khoa === this.tod);
    const grd = g.createLinearGradient(0, 0, 0, cv.height);
    const mau = preset ? preset.sky.match(/#[0-9a-f]{6}/gi) : null;
    if (mau && mau.length >= 3) {
      grd.addColorStop(0, mau[0] as string);
      grd.addColorStop(0.7, mau[1] as string);
      grd.addColorStop(1, mau[2] as string);
    } else {
      grd.addColorStop(0, '#8fb5d9');
      grd.addColorStop(1, '#eef2f4');
    }
    g.fillStyle = grd;
    g.fillRect(0, 0, cv.width, cv.height);
    this.r.render(this.sc, this.cam);
    g.drawImage(this.r.domElement, 0, 0, cv.width, cv.height);
    this.r.setPixelRatio(pr);
    this.r.setSize(W0, H0);
    this.veNgay();
    return await new Promise<Blob | null>((res) => cv.toBlob((b) => res(b), 'image/png'));
  }

  /* ---------------------------------------------------------------- */
  /* Xoay tự động / tham quan                                          */
  /* ---------------------------------------------------------------- */

  setXoay(bat: boolean): void {
    this.spin = bat;
    this.ct.autoRotate = bat;
    this.ct.autoRotateSpeed = 0.9;
    if (bat) this.vongXoay();
    else this.xinVe();
  }

  get dangXoay(): boolean {
    return this.spin;
  }

  /**
   * Xem 360° (CLAUDE.md §6.2): quay vòng quanh TÂM HỘP BAO của hạng mục đang tách lẻ
   * (hoặc toàn bộ), giữ nguyên góc nâng. Tự cộng góc phương vị mỗi khung hình (không dùng
   * `OrbitControls.autoRotate` để tốc độ không phụ thuộc FPS và để dừng lại được ngay
   * khi người dùng chạm). `tocDo` = số bậc/giây.
   */
  setQuay360(bat: boolean, tocDo = 12): void {
    this.quay360 = bat;
    this.qTocDo = tocDo * (Math.PI / 180); // rad/giây
    if (!bat) {
      cancelAnimationFrame(this.raf);
      this.xinVe();
      return;
    }
    this.setXoay(false);
    const box = this.hopBao(this.solo);
    if (box) {
      /* Giữ khoảng cách & góc nâng hiện tại, chỉ dời tâm quay về tâm hộp bao. */
      const off = this.cam.position.clone().sub(this.ct.target);
      this.ct.target.copy(box.center);
      this.cam.position.copy(box.center).add(off);
      this.ct.update();
    }
    this.qLuc = performance.now();
    this.vongXoay();
  }

  get dangQuay360(): boolean {
    return this.quay360;
  }

  /** Đổi tốc độ quay khi đang chạy (bậc/giây). */
  setTocDoQuay(tocDo: number): void {
    this.qTocDo = Math.max(0, tocDo) * (Math.PI / 180);
  }

  /** Góc phương vị / độ cao hiện tại của camera quanh tâm (độ). */
  gocQuay(): { phuongVi: number; doCao: number } {
    const off = this.cam.position.clone().sub(this.ct.target);
    const phuongVi = ((Math.atan2(off.x, -off.y) * 180) / Math.PI + 360) % 360;
    const doCao = (Math.asin(Math.max(-1, Math.min(1, off.z / Math.max(1e-6, off.length())))) * 180) / Math.PI;
    return { phuongVi, doCao };
  }

  /**
   * Đặt góc nhìn quanh tâm bằng thanh kéo phương vị/độ cao.
   * Không bay từng bước — camera nhảy theo ngón tay, mượt như cam kéo thủ công.
   */
  datGocQuay(phuongVi: number, doCao: number): void {
    const off = this.cam.position.clone().sub(this.ct.target);
    const r = off.length();
    const pv = (phuongVi * Math.PI) / 180;
    const dc = (Math.max(-89, Math.min(89, doCao)) * Math.PI) / 180;
    this.cam.position.set(
      this.ct.target.x + r * Math.cos(dc) * Math.sin(pv),
      this.ct.target.y - r * Math.cos(dc) * Math.cos(pv),
      this.ct.target.z + r * Math.sin(dc),
    );
    this.ct.update();
    this.xinVe();
  }

  /** Tham quan: toàn cảnh → 4 hạng mục → toàn cảnh (bản gốc `$('bTour')`). */
  batDauThamQuan(): void {
    if (this.tour) {
      this.dungThamQuan();
      return;
    }
    const cnt = entityCountByGroup(this.opt.els);
    const seq = ['', ...['dap', 'tran', 'cong', 'nql'].filter((g) => cnt[g]), ''];
    this.tour = { t: 0, i: 0, seq };
    this.buocThamQuan();
  }

  dungThamQuan(): void {
    if (!this.tour) return;
    window.clearTimeout(this.tour.t);
    this.tour = null;
    this.setXoay(false);
  }

  get dangThamQuan(): boolean {
    return !!this.tour;
  }

  private buocThamQuan(): void {
    const t = this.tour;
    if (!t) return;
    if (t.i >= t.seq.length) {
      this.dungThamQuan();
      this.setSolo('');
      return;
    }
    const g = t.seq[t.i] as string;
    t.i++;
    this.setSolo(g);
    t.t = window.setTimeout(() => {
      if (!this.tour) return;
      this.setXoay(true);
      this.tour.t = window.setTimeout(() => {
        if (!this.tour) return;
        this.setXoay(false);
        this.buocThamQuan();
      }, TOUR_DUNG_MS);
    }, TOUR_BAY_MS);
  }

  /* ---------------------------------------------------------------- */
  /* Chọn cấu kiện                                                     */
  /* ---------------------------------------------------------------- */

  /** Tô vàng cấu kiện `e`; `e < 0` = bỏ chọn. */
  chonCauKien(e: number): void {
    if (this.selMesh) {
      this.bim.remove(this.selMesh);
      this.selMesh.geometry.dispose();
      (this.selMesh.material as THREE.Material).dispose();
      this.selMesh = null;
    }
    if (e < 0) {
      this.xinVe();
      return;
    }
    const parts: number[] = [];
    for (const c of this.canh) {
      const p = c.mesh.position;
      const t0 = c.mesh.mesh.o / 3;
      for (let t = 0; t < p.length / 9; t++) {
        if (this.TE[t0 + t] === e) {
          for (let j = 0; j < 9; j++) parts.push(p[t * 9 + j] as number);
        }
      }
    }
    if (!parts.length) {
      this.xinVe();
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(parts, 3));
    g.computeVertexNormals();
    this.selMesh = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        color: MAU_CHON,
        transparent: true,
        opacity: 0.55,
        depthTest: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      }),
    );
    this.bim.add(this.selMesh);
    this.xinVe();
  }

  /** Bay tới tâm cấu kiện — nguyên văn `$('bSelF')`. */
  phongToi(e: number): void {
    if (e < 0) return;
    const c = entityCenter(this.EB, e);
    const o = e * 6;
    const dx = (this.EB[o + 3] as number) - (this.EB[o] as number);
    const dy = (this.EB[o + 4] as number) - (this.EB[o + 1] as number);
    const dz = (this.EB[o + 5] as number) - (this.EB[o + 2] as number);
    const d = Math.max(12, Math.hypot(dx, dy, dz) * 2.2);
    const dir = this.cam.position.clone().sub(this.ct.target).normalize();
    const P1 = new THREE.Vector3(c[0], c[1], c[2]).add(dir.multiplyScalar(d));
    this.bayToi(P1, new THREE.Vector3(c[0], c[1], c[2]), PHONG_TOI_MS);
  }

  /** Hồ sơ cấu kiện (bảng thuộc tính Revit). */
  thongTinCauKien(e: number) {
    return entityInfo(this.opt.els, this.EB, e, this.opt.C);
  }

  /* ---------------------------------------------------------------- */
  /* Địa hình 2023 (bối cảnh)                                          */
  /* ---------------------------------------------------------------- */

  /** Nạp bối cảnh địa hình 2023: lưới bước 2 + ảnh màu + mặt nước phẳng. */
  napBoiCanh(d: BoiCanhDiaHinh): void {
    this.dia = d;
    if (this.tm && this.wm) {
      this.capNhatBoiCanh(d);
      return;
    }
    const g = d.grid;
    const { nx, ny, dx, Z, HO } = g;
    const Cx = this.opt.C[0];
    const Cy = this.opt.C[1];
    const s = 2;
    const mx = Math.floor((nx - 1) / s) + 1;
    const my = Math.floor((ny - 1) / s) + 1;
    const M = mx * my;
    const pos = new Float32Array(M * 3);
    const uv = new Float32Array(M * 2);
    const ok = new Uint8Array(M);
    for (let j = 0; j < my; j++) {
      for (let c = 0; c < mx; c++) {
        const k = j * mx + c;
        const i = j * s * nx + c * s;
        const z = Z[i] as number;
        ok[k] = z === z && !HO[i] ? 1 : 0;
        pos[k * 3] = g.E0 + c * s * dx - Cx;
        pos[k * 3 + 1] = g.N0 - j * s * dx - Cy;
        pos[k * 3 + 2] = z === z ? z : d.zmin;
        uv[k * 2] = (c * s + 0.5) / nx;
        uv[k * 2 + 1] = 1 - (j * s + 0.5) / ny;
      }
    }
    const idx: number[] = [];
    for (let j = 0; j < my - 1; j++) {
      for (let c = 0; c < mx - 1; c++) {
        const a = j * mx + c;
        const b = a + 1;
        const dd = a + mx;
        const e = dd + 1;
        if (ok[a] && ok[dd] && ok[b]) idx.push(a, dd, b);
        if (ok[b] && ok[dd] && ok[e]) idx.push(b, dd, e);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
    geo.computeVertexNormals();
    const mat = d.rgbUrl
      ? new THREE.MeshLambertMaterial({ map: new THREE.TextureLoader().load(d.rgbUrl, () => this.xinVe()), color: 0xffffff })
      : new THREE.MeshLambertMaterial({ color: 0x8b9a7d });
    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
    const tm = new THREE.Mesh(geo, mat);

    const mcv = document.createElement('canvas');
    mcv.width = nx;
    mcv.height = ny;
    const mtex = new THREE.CanvasTexture(mcv);
    mtex.colorSpace = THREE.SRGBColorSpace;
    const wm = new THREE.Mesh(
      new THREE.PlaneGeometry(nx * dx, ny * dx),
      new THREE.MeshPhongMaterial({
        color: 0xffffff,
        map: mtex,
        transparent: true,
        depthWrite: false,
        shininess: 90,
        specular: 0x6f8fa8,
        side: THREE.DoubleSide,
      }),
    );
    wm.position.set(g.E0 - dx / 2 + (nx * dx) / 2 - Cx, g.N0 + dx / 2 - (ny * dx) / 2 - Cy, d.wl);
    this.sc.add(tm, wm);
    this.tm = tm;
    this.wm = wm;
    this.wtex = mtex;
    this.capNhatBoiCanh(d);
  }

  /** Mực nước/mask mới cho bối cảnh (mask do worker loang). */
  capNhatBoiCanh(d: BoiCanhDiaHinh): void {
    this.dia = d;
    if (!this.wm || !this.wtex) return;
    const nx = d.grid.nx;
    const ny = d.grid.ny;
    const Z = d.grid.Z;
    const cv = this.wtex.image as HTMLCanvasElement;
    const c2 = cv.getContext('2d');
    if (c2) {
      const img = c2.createImageData(nx, ny);
      const P = img.data;
      const stops = this.opt.waterStops;
      for (let i = 0; i < nx * ny; i++) {
        const o = i * 4;
        if (!d.mask || d.mask[i] !== 1) {
          P[o + 3] = 0;
          continue;
        }
        const k = mauNuoc(d.wl - (Z[i] as number), stops);
        P[o] = k[0];
        P[o + 1] = k[1];
        P[o + 2] = k[2];
        P[o + 3] = k[3];
      }
      c2.putImageData(img, 0, 0);
      this.wtex.needsUpdate = true;
    }
    this.wm.position.z = d.wl;
    this.capNhatDongChay();
    this.apDungBoiCanh();
  }

  /** Bật/tắt lớp địa hình 2023 (`bTer`). */
  /** Camera hiện tại (mét cục bộ, cùng hệ với toạ độ đỉnh BIM) — cho minimap. */
  layCamera(): { cam: [number, number, number]; tgt: [number, number, number] } {
    const c = this.cam.position;
    const t = this.ct.target;
    return { cam: [c.x, c.y, c.z], tgt: [t.x, t.y, t.z] };
  }

  /** Bay tới một điểm mặt bằng (mét cục bộ), giữ độ cao tương đối hiện tại. */
  bayToiMatBang(x: number, y: number): void {
    const c = this.cam.position.clone().sub(this.ct.target);
    this.ct.target.x = x;
    this.ct.target.y = y;
    this.cam.position.set(x + c.x, y + c.y, this.cam.position.z);
    this.ct.update();
    this.xinVe();
  }

  setDiaHinh(bat: boolean): void {
    this.diaBat = bat;
    this.apDungBoiCanh();
  }

  /** Bật/tắt mặt nước (`bWat`). */
  setMatNuoc(bat: boolean): void {
    this.nuocBat = bat;
    this.apDungBoiCanh();
  }

  private apDungBoiCanh(): void {
    const solo = !!this.solo;
    if (this.tm) this.tm.visible = this.diaBat && !solo && !this.below;
    if (this.wm) this.wm.visible = this.nuocBat && !solo && !this.below && (this.dia?.coNuoc ?? false);
    if (this.grid) this.grid.visible = !(this.diaBat && !solo) && !this.below;
    this.xinVe();
  }

  /* ---------------------------------------------------------------- */
  /* Dòng chảy qua tràn                                                */
  /* ---------------------------------------------------------------- */

  /** Dựng/ cập nhật mặt nước dọc tràn + tia mũi phun tại mực nước đang xem. */
  capNhatDongChay(): void {
    if (!this.path) this.path = buildSpillPath(this.opt.flow);
    const path = this.path;
    const w = buildSpillWater(path, this.opt.flow, this.dia?.wl ?? this.opt.flow.nguong);
    this.flWater = w;
    if (!this.flSheet) this.dungDongChay(path);
    const sheet = this.flSheet;
    if (sheet) {
      const geo = sheet.geometry as THREE.BufferGeometry;
      const pa = geo.getAttribute('position') as THREE.BufferAttribute;
      (pa.array as Float32Array).set(w.position);
      pa.needsUpdate = true;
      /* UV theo chiều dài tràn: thiếu bước này cả dải lấy một điểm ảnh duy nhất → mất vân nước. */
      const ua = geo.getAttribute('uv') as THREE.BufferAttribute;
      (ua.array as Float32Array).set(w.uv);
      ua.needsUpdate = true;
      geo.computeVertexNormals();
      geo.computeBoundingSphere();
    }
    this.capNhatHienDongChay();
    if (this.flGrp.visible) this.khoiDongDongChay();
    else this.dungVongDongChay();
    this.xinVe();
  }

  /** Q hiện tại (m³/s) — 0 khi dưới ngưỡng. */
  get luuLuongTran(): number {
    return this.flWater?.Q ?? 0;
  }

  /** Có dòng chảy qua tràn hay không (H > 0,005 m). */
  get tranCoNuoc(): boolean {
    return !!this.flWater?.on;
  }

  private capNhatHienDongChay(): void {
    const on = !!this.flWater?.on && this.nuocBat && (!this.solo || this.solo === 'tran');
    this.flGrp.visible = on;
    if (this.flPoints) this.flPoints.visible = on;
  }

  private dungDongChay(path: SpillPath): void {
    const n = path.sections.length;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2 * 2), 2));
    const idx: number[] = [];
    for (let i = 0; i < n - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(idx);

    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 256;
    const x = cv.getContext('2d');
    if (x) {
      x.fillStyle = '#4a9bcf';
      x.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 220; i++) {
        const a = Math.random() * 0.55 + 0.2;
        x.strokeStyle = `rgba(230,245,255,${a})`;
        x.lineWidth = Math.random() * 1.6 + 0.4;
        const px = Math.random() * 64;
        const py = Math.random() * 256;
        const L = Math.random() * 40 + 12;
        x.beginPath();
        x.moveTo(px, py);
        x.lineTo(px + (Math.random() - 0.5) * 3, py + L);
        x.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    this.flTex = tex;
    const sheet = new THREE.Mesh(
      geo,
      new THREE.MeshPhongMaterial({
        map: tex,
        color: 0xd8ecff,
        transparent: true,
        opacity: 0.88,
        shininess: 80,
        specular: 0x9fc4e0,
        side: THREE.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    );
    sheet.renderOrder = 3;
    this.flSheet = sheet;
    this.flGrp.add(sheet);

    const jg = new THREE.BufferGeometry();
    jg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(900 * 3), 3));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const dx2 = dot.getContext('2d');
    if (dx2) {
      const gr = dx2.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      dx2.fillStyle = gr;
      dx2.fillRect(0, 0, 32, 32);
    }
    this.flPoints = new THREE.Points(
      jg,
      new THREE.PointsMaterial({
        size: 1.6,
        map: new THREE.CanvasTexture(dot),
        color: 0xe8f4ff,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    );
    this.flGrp.add(this.flPoints);
  }

  private khoiDongDongChay(): void {
    if (this.flRaf || this.huy) return;
    this.flLast = 0;
    this.flRaf = requestAnimationFrame(this.vongDongChay);
  }

  private dungVongDongChay(): void {
    if (this.flRaf) cancelAnimationFrame(this.flRaf);
    this.flRaf = 0;
  }

  private vongDongChay = (ts: number): void => {
    this.flRaf = 0;
    if (this.huy || !this.flGrp.visible || document.hidden) return;
    const dt = this.flLast ? Math.min(0.05, (ts - this.flLast) / 1000) : 0.016;
    this.flLast = ts;
    if (this.flTex && this.flWater) this.flTex.offset.y -= dt * Math.min(2.2, 0.25 + this.flWater.v0 / 8);
    if (this.flPoints && this.path && this.flWater) {
      const pts = stepJet(this.path, this.flParts, this.flWater, dt);
      const pa = this.flPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      (pa.array as Float32Array).set(pts);
      pa.needsUpdate = true;
      this.flPoints.geometry.computeBoundingSphere();
    }
    this.veNgay();
    this.flRaf = requestAnimationFrame(this.vongDongChay);
  };

  /* ---------------------------------------------------------------- */
  /* Mặt cắt công trình                                                */
  /* ---------------------------------------------------------------- */

  /** Bật/tắt chế độ chọn A→B trên mô hình. */
  setCheDoCat(bat: boolean): void {
    this.cat.mode = bat;
    this.r.domElement.style.cursor = bat ? 'crosshair' : '';
    this.opt.onCheDoCat(bat, !!this.cat.A);
    if (!bat) {
      this.ribbon.visible = false;
      if (!this.cat.B) this.xoaDiemCat();
      this.xinVe();
    }
  }

  get dangChonCat(): boolean {
    return this.cat.mode;
  }

  /** Gắn canvas khung vẽ mặt cắt (trang dựng khung, viewer vẽ + xử lý tương tác). */
  ganMatCat(cv: HTMLCanvasElement, pn: HTMLElement, tip: HTMLElement): void {
    this.cat.cv = cv;
    this.cat.pn = pn;
    this.cat.tip = tip;
    const { signal } = this.ac;
    // Khung bị kéo to/nhỏ hay thu gọn thì vẽ lại đúng kích thước mới.
    const ro = new ResizeObserver(() => this.veMatCat());
    ro.observe(cv);
    signal.addEventListener('abort', () => ro.disconnect());
    cv.addEventListener('wheel', (e) => {
      const V = this.cat.view;
      const T = this.cat.tf;
      if (!V || !T) return;
      e.preventDefault();
      const b = cv.getBoundingClientRect();
      const mx = e.clientX - b.left;
      const my = e.clientY - b.top;
      const f = Math.exp(-e.deltaY * 0.0015);
      const s = V.s0 + (mx - T.ml) / V.k;
      const z = V.z0 + (T.mt + T.ph - my) / V.kz;
      if (e.shiftKey) {
        V.kz *= f;
      } else if (e.ctrlKey || e.altKey) {
        V.k *= f;
      } else {
        V.k *= f;
        V.kz *= f;
      }
      V.s0 = s - (mx - T.ml) / V.k;
      V.z0 = z - (T.mt + T.ph - my) / V.kz;
      this.veMatCat();
    }, { signal, passive: false });
    cv.addEventListener('pointerdown', (e) => {
      const V = this.cat.view;
      if (!V) return;
      this.cat.pd = [e.clientX, e.clientY, V.s0, V.z0];
      cv.setPointerCapture(e.pointerId);
      cv.style.cursor = 'grabbing';
    }, { signal });
    cv.addEventListener('pointermove', (e) => {
      const b = cv.getBoundingClientRect();
      const pd = this.cat.pd;
      if (pd) {
        const V = this.cat.view;
        if (!V) return;
        V.s0 = pd[2] - (e.clientX - pd[0]) / V.k;
        V.z0 = pd[3] + (e.clientY - pd[1]) / V.kz;
        this.veMatCat();
        return;
      }
      this.hoverMatCat(e.clientX - b.left, e.clientY - b.top, b.width);
    }, { signal });
    cv.addEventListener('pointerup', () => {
      this.cat.pd = null;
      cv.style.cursor = 'crosshair';
    }, { signal });
    cv.addEventListener('pointerleave', () => this.hoverMatCatOff(), { signal });
    cv.addEventListener('dblclick', () => {
      this.cat.view = null;
      this.veMatCat();
    }, { signal });
  }

  /** Vẽ lại khung mặt cắt (gọi khi dữ liệu/mực nước/kích thước đổi). */
  veMatCat(): void {
    const d = this.cat.data;
    const cv = this.cat.cv;
    const pn = this.cat.pn;
    if (!d || !cv || !pn || pn.hidden) return;
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    if (!W || !H) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    const x = cv.getContext('2d');
    if (!x) return;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    const ml = 58;
    const mr = 14;
    const mt = 10;
    const mb = 26;
    const pw = W - ml - mr;
    const ph = H - mt - mb;
    if (pw < 20 || ph < 20) return;
    const n = this.opt.nhanCat;

    if (!this.cat.view) {
      const zr = Math.max(2, d.zmax - d.zmin);
      const pad = zr * 0.06;
      const z0 = d.zmin - pad;
      const z1 = d.zmax + Math.max(pad, 2);
      const span = d.t1 - d.t0 + d.L * 0.04;
      const sx = pw / Math.max(1, span);
      const sz = ph / (z1 - z0);
      this.cat.view = { s0: d.t0 - d.L * 0.02, k: sx, z0, kz: Math.max(sx, sz) };
      if (sz < sx) this.cat.view.kz = sz;
    }
    const V = this.cat.view;
    const X = (s: number): number => ml + (s - V.s0) * V.k;
    const Y = (z: number): number => mt + ph - (z - V.z0) * V.kz;

    x.save();
    x.beginPath();
    x.rect(ml, mt, pw, ph);
    x.clip();

    // lưới
    const st = (r: number): number => {
      const p = Math.pow(10, Math.floor(Math.log10(r)));
      const c = [1, 2, 5, 10];
      for (let i = 0; i < 4; i++) if (r / ((c[i] as number) * p) <= 8) return (c[i] as number) * p;
      return 10 * p;
    };
    const zs = st(ph / V.kz);
    const ss = st(pw / V.k);
    x.strokeStyle = 'rgba(120,135,150,.18)';
    x.lineWidth = 1;
    x.font = '11px system-ui,sans-serif';
    for (let z = Math.ceil(V.z0 / zs) * zs; z < V.z0 + ph / V.kz; z += zs) {
      x.beginPath();
      x.moveTo(ml, Y(z));
      x.lineTo(ml + pw, Y(z));
      x.stroke();
    }
    for (let s = Math.ceil(V.s0 / ss) * ss; s < V.s0 + pw / V.k; s += ss) {
      x.beginPath();
      x.moveTo(X(s), mt);
      x.lineTo(X(s), mt + ph);
      x.stroke();
    }

    // nước hồ: lan từ ô ngập sang hai bên tới khi gặp mái/mặt đất cao hơn mực nước
    if (this.nuocBat && d.water && d.ter.length) {
      const wl = d.wl;
      const bot = d.water.bot;
      const wet = d.water.wet;
      x.strokeStyle = '#2a74a8';
      x.lineWidth = 1.4;
      let i = 0;
      while (i < d.ter.length) {
        if (!wet[i]) {
          i++;
          continue;
        }
        let j = i;
        while (j + 1 < d.ter.length && wet[j + 1]) j++;
        const s0 = i > 0 ? ((d.ter[i - 1] as { s: number }).s + (d.ter[i] as { s: number }).s) / 2 : d.t0;
        const s1 = j < d.ter.length - 1 ? ((d.ter[j] as { s: number }).s + (d.ter[j + 1] as { s: number }).s) / 2 : d.t1;
        x.fillStyle = 'rgba(42,116,168,.30)';
        x.beginPath();
        x.moveTo(X(s0), Y(wl));
        for (let q = i; q <= j; q++) {
          const z = bot[q] as number;
          x.lineTo(X((d.ter[q] as { s: number }).s), Y(z === z ? Math.min(z, wl) : V.z0 - 100));
        }
        x.lineTo(X(s1), Y(wl));
        x.closePath();
        x.fill();
        x.setLineDash([6, 4]);
        x.beginPath();
        x.moveTo(X(s0), Y(wl));
        x.lineTo(X(s1), Y(wl));
        x.stroke();
        x.setLineDash([]);
        if (X(s1) - X(s0) > 70) {
          x.fillStyle = '#2a74a8';
          x.font = '11px system-ui,sans-serif';
          x.textAlign = 'left';
          x.textBaseline = 'bottom';
          x.fillText(n.muc_nuoc.replace('{z}', vnf(wl, 2)), Math.max(X(s0), ml) + 4, Y(wl) - 3);
        }
        i = j + 1;
      }
    }

    // đất
    if (d.ter.length && d.showT) {
      x.fillStyle = 'rgba(161,136,127,.28)';
      x.beginPath();
      let st0 = false;
      for (let i = 0; i < d.ter.length; i++) {
        const q = d.ter[i] as { s: number; z: number };
        if (q.z !== q.z) continue;
        if (!st0) {
          x.moveTo(X(q.s), Y(V.z0 - 50));
          st0 = true;
        }
        x.lineTo(X(q.s), Y(q.z));
      }
      const last = d.ter[d.ter.length - 1] as { s: number };
      x.lineTo(X(last.s), Y(V.z0 - 50));
      x.closePath();
      x.fill();
      x.strokeStyle = '#6d4c41';
      x.lineWidth = 1.6;
      x.beginPath();
      let pen = false;
      for (const q of d.ter) {
        if (q.z !== q.z) {
          pen = false;
          continue;
        }
        if (!pen) {
          x.moveTo(X(q.s), Y(q.z));
          pen = true;
        } else x.lineTo(X(q.s), Y(q.z));
      }
      x.stroke();
    }

    // công trình: tô theo cột điểm ảnh (chẵn–lẻ)
    const c0 = Math.floor(ml);
    const c1 = Math.ceil(ml + pw);
    const nc = c1 - c0 + 1;
    for (const P of d.polys) {
      const g = P.s;
      const bk: number[][] = Array.from({ length: nc }, () => []);
      for (let i = 0; i < g.length; i += 4) {
        const xa = X(g[i] as number);
        const xb = X(g[i + 2] as number);
        if (xa === xb) continue;
        const lo = Math.max(c0, Math.ceil(Math.min(xa, xb) - 0.5));
        const hi = Math.min(c1, Math.floor(Math.max(xa, xb) - 0.5));
        for (let k = lo; k <= hi; k++) (bk[k - c0] as number[]).push(i);
      }
      x.fillStyle = `rgba(${P.color[0]},${P.color[1]},${P.color[2]},${P.transparency > 0 ? 0.45 : 1})`;
      for (let b = 0; b < nc; b++) {
        const Lb = bk[b];
        if (!Lb || Lb.length < 2) continue;
        const pxc = c0 + b + 0.5;
        const zs2: number[] = [];
        for (const i2 of Lb) {
          const xa = X(g[i2] as number);
          const xb = X(g[i2 + 2] as number);
          const t = (pxc - xa) / (xb - xa);
          zs2.push(Y((g[i2 + 1] as number) + ((g[i2 + 3] as number) - (g[i2 + 1] as number)) * t));
        }
        zs2.sort((p, q) => p - q);
        for (let j = 0; j + 1 < zs2.length; j += 2) {
          x.fillRect(c0 + b, zs2[j] as number, 1.02, (zs2[j + 1] as number) - (zs2[j] as number) + 0.3);
        }
      }
      x.strokeStyle = 'rgba(20,20,20,.5)';
      x.lineWidth = 0.6;
      x.beginPath();
      for (let i = 0; i < g.length; i += 4) {
        x.moveTo(X(g[i] as number), Y(g[i + 1] as number));
        x.lineTo(X(g[i + 2] as number), Y(g[i + 3] as number));
      }
      x.stroke();
    }

    // cao trình thiết kế
    if (d.hasDam) {
      const lv = (z: number, t: string, al: 'left' | 'right'): void => {
        if (!(z > 0)) return;
        x.strokeStyle = 'rgba(110,120,130,.9)';
        x.setLineDash([5, 4]);
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(ml, Y(z));
        x.lineTo(ml + pw, Y(z));
        x.stroke();
        x.setLineDash([]);
        x.fillStyle = 'rgba(90,100,110,1)';
        x.font = '10.5px system-ui,sans-serif';
        x.textAlign = al;
        x.textBaseline = 'bottom';
        x.fillText(t, al === 'left' ? ml + pw * 0.55 : ml + pw - 4, Y(z) - 2);
      };
      lv(this.opt.moc.tuong, `${n.huong_tc} +${vnf(this.opt.moc.tuong, 2)}`, 'left');
      lv(this.opt.moc.dinh, `${n.huong_dd} +${vnf(this.opt.moc.dinh, 2)}`, 'right');
    }
    x.restore();

    // trục
    x.fillStyle = 'rgba(90,105,120,1)';
    x.textAlign = 'right';
    x.textBaseline = 'middle';
    for (let z = Math.ceil(V.z0 / zs) * zs; z < V.z0 + ph / V.kz; z += zs) {
      x.fillText(`${vnf(z, zs < 1 ? 1 : 0)} m`, ml - 6, Y(z));
    }
    x.textAlign = 'center';
    x.textBaseline = 'top';
    for (let s = Math.ceil(V.s0 / ss) * ss; s < V.s0 + pw / V.k; s += ss) {
      x.fillText(`${vnf(s, ss < 1 ? 1 : 0)} m`, X(s), mt + ph + 5);
    }
    x.save();
    x.translate(12, mt + ph / 2);
    x.rotate(-Math.PI / 2);
    x.textBaseline = 'middle';
    x.fillText(n.truc_dung, 0, 0);
    x.restore();
    x.textAlign = 'center';
    x.textBaseline = 'top';
    x.fillText(n.truc_ngang, ml + pw / 2, mt + ph + 15);

    x.font = 'bold 12px system-ui,sans-serif';
    x.fillStyle = '#18a058';
    x.textAlign = 'left';
    x.textBaseline = 'bottom';
    x.fillText(n.dinh_a, X(0) + 3, mt + ph - 3);
    x.fillStyle = '#d03030';
    x.textAlign = 'right';
    x.fillText(n.dinh_b, X(d.L) - 3, mt + ph - 3);
    x.strokeStyle = 'rgba(120,135,150,.5)';
    x.strokeRect(ml + 0.5, mt + 0.5, pw, ph);

    const hov = this.cat.hov;
    if (hov) {
      const hx = X(hov[0]);
      const hy = Y(hov[1]);
      x.strokeStyle = '#00b8d4';
      x.setLineDash([4, 3]);
      x.beginPath();
      x.moveTo(hx, mt);
      x.lineTo(hx, mt + ph);
      x.stroke();
      x.setLineDash([]);
      x.fillStyle = '#00b8d4';
      x.beginPath();
      x.arc(hx, hy, 3.5, 0, 7);
      x.fill();
    }
    this.cat.tf = { X, Y, ml, mt, pw, ph };
  }

  /** Gắn dữ liệu mặt cắt mới (điểm A/B đã áp `flip`). */
  datMatCat(d: DuLieuMatCat | null): void {
    this.cat.data = d;
    if (this.catLine) {
      this.catGrp.remove(this.catLine);
      this.catLine.geometry.dispose();
      (this.catLine.material as THREE.Material).dispose();
      this.catLine = null;
    }
    if (!d) {
      if (this.cat.pn) this.cat.pn.hidden = true;
      this.apDungClip();
      this.xinVe();
      return;
    }
    // đường cắt đỏ trong cảnh 3D
    const tv: number[] = [];
    for (const P of d.polys) {
      const g = P.s;
      for (let i = 0; i < g.length; i += 4) {
        tv.push(
          d.A[0] + d.ux * (g[i] as number),
          d.A[1] + d.uy * (g[i] as number),
          g[i + 1] as number,
          d.A[0] + d.ux * (g[i + 2] as number),
          d.A[1] + d.uy * (g[i + 2] as number),
          g[i + 3] as number,
        );
      }
    }
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tv, 3));
    this.catLine = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: MAU_DUONG_CAT, depthTest: false }));
    this.catLine.renderOrder = 8;
    this.catGrp.add(this.catLine);
    if (this.cat.pn) this.cat.pn.hidden = false;
    this.apDungClip();
    this.veMatCat();
    this.xinVe();
  }

  /** Xoá toàn bộ mặt cắt (điểm, đường, khung, clipping). */
  xoaMatCat(): void {
    this.cat.A = null;
    this.cat.B = null;
    this.cat.flip = false;
    this.cat.clip = false;
    this.cat.hov = null;
    this.cat.view = null;
    this.mH.visible = false;
    this.ribbon.visible = false;
    this.veDiemCat();
    this.datMatCat(null);
  }

  /** Đổi chiều A ↔ B — nguyên văn `$('bCutFlip')` (trang tính lại qua worker). */
  doiChieuCat(): void {
    if (!this.cat.A || !this.cat.B) return;
    this.cat.flip = !this.cat.flip;
    this.onDiemCat();
  }

  /** Bật/tắt "Cắt 3D" (clipping plane) — `$('bCutClip')`. */
  setCat3d(bat: boolean): void {
    this.cat.clip = bat;
    this.apDungClip();
  }

  get dangCat3d(): boolean {
    return this.cat.clip;
  }

  /** Ảnh PNG của khung mặt cắt (data URL). */
  xuatPngMatCat(): string | null {
    const cv = this.cat.cv;
    return cv ? cv.toDataURL('image/png') : null;
  }

  /** Điểm A/B hiện tại (đã áp flip). */
  get capDiemCat(): { A: DiemCat | null; B: DiemCat | null; flip: boolean } {
    return {
      A: this.cat.A ? [this.cat.A.x, this.cat.A.y, this.cat.A.z] : null,
      B: this.cat.B ? [this.cat.B.x, this.cat.B.y, this.cat.B.z] : null,
      flip: this.cat.flip,
    };
  }

  /** Xoá hai đầu A/B nhưng giữ khung (dùng khi đổi hạng mục). */
  datDiemCat(a: THREE.Vector3 | null, b: THREE.Vector3 | null): void {
    this.cat.A = a;
    this.cat.B = b;
    this.veDiemCat();
  }

  /* ---------------------------------------------------------------- */
  /* Nội bộ                                                            */
  /* ---------------------------------------------------------------- */

  private diemCat(mau: number): THREE.Mesh {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: mau, depthTest: false }),
    );
    m.renderOrder = 9;
    m.visible = false;
    return m;
  }

  private xoaDiemCat(): void {
    this.cat.A = null;
    this.cat.B = null;
    this.veDiemCat();
  }

  private veDiemCat(): void {
    const s = Math.max(0.6, this.cam.position.distanceTo(this.ct.target) / 180);
    for (const m of [this.mA, this.mB]) m.scale.setScalar(s);
    this.mH.scale.setScalar(s * 0.8);
    this.mA.visible = !!this.cat.A;
    this.mB.visible = !!this.cat.B;
    if (this.cat.A) this.mA.position.copy(this.cat.A);
    if (this.cat.B) this.mB.position.copy(this.cat.B);
    if (this.cat.A && this.cat.B) {
      this.ribbonGeo.setFromPoints([this.cat.A, this.cat.B]);
      this.ribbon.visible = true;
    } else this.ribbon.visible = false;
    this.catGrp.visible = !!this.cat.A;
    this.xinVe();
  }

  private xinVe = (): void => {
    if (this.raf || this.huy) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      if (this.huy) return;
      this.r.render(this.sc, this.cam);
      this.chongLanNhan();
      this.lbl.render(this.sc, this.cam);
    });
  };

  /** Hộp bao hạng mục đang hiện (`''` = toàn bộ). */
  private hopBao(g: string): { min: THREE.Vector3; max: THREE.Vector3; center: THREE.Vector3; size: THREE.Vector3 } | null {
    const list = this.canh.filter((c) => !g || c.mesh.mesh.g === g);
    if (!list.length) return null;
    const bx = new THREE.Box3();
    for (const c of list) {
      const b = c.mesh.bounds;
      bx.expandByPoint(new THREE.Vector3(b.min[0], b.min[1], b.min[2]));
      bx.expandByPoint(new THREE.Vector3(b.max[0], b.max[1], b.max[2]));
    }
    if (bx.isEmpty()) return null;
    return { min: bx.min.clone(), max: bx.max.clone(), center: bx.getCenter(new THREE.Vector3()), size: bx.getSize(new THREE.Vector3()) };
  }

  /** Bay camera tới hạng mục — nguyên văn `fly()`; hướng/độ cao lấy từ `bim.hang_muc`. */
  private bay(g: string, now = false): void {
    const box = this.hopBao(g);
    if (!box) return;
    const hm = this.opt.hangMuc.find((h) => h.g === g);
    const huong = hm?.huong ?? ([0.75, -0.65] as const);
    const zf = hm?.z ?? 0.75;
    const t = flyTarget(
      { center: [box.center.x, box.center.y, box.center.z], size: [box.size.x, box.size.y, box.size.z] },
      huong,
      zf,
      this.cam.fov,
      this.cam.aspect,
    );
    const P1 = new THREE.Vector3(t.position[0], t.position[1], t.position[2]);
    const T1 = new THREE.Vector3(t.target[0], t.target[1], t.target[2]);
    if (now || reducedMotion()) {
      this.cam.position.copy(P1);
      this.ct.target.copy(T1);
      this.ct.update();
      this.xinVe();
      return;
    }
    this.bayToi(P1, T1, BAY_MS);
  }

  private bayToi(P1: THREE.Vector3, T1: THREE.Vector3, ms: number): void {
    cancelAnimationFrame(this.rafBay);
    if (reducedMotion()) {
      this.cam.position.copy(P1);
      this.ct.target.copy(T1);
      this.ct.update();
      this.xinVe();
      return;
    }
    const P0 = this.cam.position.clone();
    const T0 = this.ct.target.clone();
    const t0 = performance.now();
    const step = (t: number): void => {
      if (this.huy) return;
      const u = Math.min(1, (t - t0) / ms);
      const e = ease(u);
      this.cam.position.lerpVectors(P0, P1, e);
      this.ct.target.lerpVectors(T0, T1, e);
      this.ct.update();
      this.xinVe();
      if (u < 1) this.rafBay = requestAnimationFrame(step);
    };
    this.rafBay = requestAnimationFrame(step);
  }

  /* ---------- ViewCube ---------- */

  private phi(): number {
    const g = this.solo;
    if (!g) return 0;
    const daCo = this.vcFr[g];
    if (daCo != null) return daCo;
    const f = pcaAngle(
      this.canh.map((c) => c.mesh),
      g,
      [0, 0],
    );
    this.vcFr[g] = f;
    return f;
  }

  private rot(a: readonly [number, number, number]): [number, number, number] {
    return rotateByAngle(a, this.phi());
  }

  private P(v: readonly [number, number, number]): THREE.Vector3 {
    const m = this.cam.matrixWorldInverse;
    return new THREE.Vector3(v[0], v[1], v[2]).transformDirection(m);
  }

  private hinhViewCube() {
    const out: Array<{ f: (typeof FACES)[number]; z: number; a: number; b: number; c: number; d: number; e: number; g: number }> = [];
    for (const f of FACES) {
      const n = this.P(this.rot(f.n));
      if (n.z <= 0.02) continue;
      const U = this.P(this.rot(f.u));
      const V = this.P(this.rot(f.v));
      out.push({ f, z: n.z, a: 30 * U.x, b: -30 * U.y, c: 30 * V.x, d: -30 * V.y, e: 70 + 30 * n.x, g: 70 - 30 * n.y });
    }
    return out.sort((p, q) => p.z - q.z);
  }

  private veViewCube(): void {
    const cv = this.vcCv;
    if (!cv) return;
    this.cam.updateMatrixWorld();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(140 * dpr);
    cv.height = Math.round(140 * dpr);
    const cx = cv.getContext('2d');
    if (!cx) return;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, 140, 140);
    const nd = this.P([0, 1, 0]);
    const ry = 50 * Math.abs(this.P([0, 0, 1]).y) + 6;
    cx.strokeStyle = 'rgba(120,135,150,.55)';
    cx.lineWidth = 1;
    cx.beginPath();
    cx.ellipse(70, 70, 50, ry, 0, 0, 7);
    cx.stroke();
    const nl = Math.hypot(nd.x, nd.y);
    if (nl > 0.15) {
      cx.fillStyle = '#c62828';
      cx.font = 'bold 11px system-ui,sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(this.opt.viewCube.bac, 70 + (50 * nd.x) / nl, 70 - (ry * nd.y) / nl);
    }
    for (const o of this.hinhViewCube()) {
      cx.setTransform(dpr * (o.a / 30), dpr * (o.b / 30), dpr * (o.c / 30), dpr * (o.d / 30), dpr * o.e, dpr * o.g);
      const h = this.vcHov?.f === o.f;
      cx.fillStyle = h ? '#cfe6f7' : '#eef2f5';
      cx.strokeStyle = '#7d8a96';
      cx.lineWidth = (1.2 * 30) / Math.max(8, Math.hypot(o.a, o.b));
      cx.beginPath();
      cx.rect(-30, -30, 60, 60);
      cx.fill();
      cx.stroke();
      if (h && this.vcHov?.zone) {
        const zu = this.vcHov.zone[0];
        const zv = this.vcHov.zone[1];
        cx.fillStyle = 'rgba(30,136,229,.35)';
        const x0 = zu < 0 ? -30 : zu > 0 ? 18 : -18;
        const x1 = zu < 0 ? -18 : zu > 0 ? 30 : 18;
        const y0 = zv < 0 ? -30 : zv > 0 ? 18 : -18;
        const y1 = zv < 0 ? -18 : zv > 0 ? 30 : 18;
        cx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      cx.fillStyle = '#34424f';
      cx.font = 'bold 11px system-ui,sans-serif';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillText(o.f.t, 0, 1);
    }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const a of ARW) {
      const h = this.vcHov?.arrow === a.k;
      const x0 = a.p[0];
      const y0 = a.p[1];
      const dx = a.d[0];
      const dy = a.d[1];
      cx.fillStyle = h ? '#1e88e5' : 'rgba(70,85,100,.75)';
      cx.beginPath();
      cx.moveTo(x0 + dx * 7, y0 + dy * 7);
      cx.lineTo(x0 - dy * 7 - dx * 3, y0 + dx * 7 - dy * 3);
      cx.lineTo(x0 + dy * 7 - dx * 3, y0 - dx * 7 - dy * 3);
      cx.closePath();
      cx.fill();
    }
  }

  private hitViewCube(e: MouseEvent): KetQuaViewCube | null {
    const cv = this.vcCv;
    if (!cv) return null;
    this.cam.updateMatrixWorld();
    const b0 = cv.getBoundingClientRect();
    const ax = e.clientX - b0.left;
    const ay = e.clientY - b0.top;
    for (const a of ARW) {
      if (Math.hypot(ax - a.p[0], ay - a.p[1]) < 11) return { arrow: a.k };
    }
    const L = this.hinhViewCube();
    for (let i = L.length - 1; i >= 0; i--) {
      const o = L[i];
      if (!o) continue;
      const det = o.a * o.d - o.b * o.c;
      if (Math.abs(det) < 1e-6) continue;
      const px = ax - o.e;
      const py = ay - o.g;
      const u = ((o.d * px - o.c * py) / det) * 30;
      const v = ((-o.b * px + o.a * py) / det) * 30;
      if (Math.abs(u) <= 30 && Math.abs(v) <= 30) {
        const zu = u > 18 ? 1 : u < -18 ? -1 : 0;
        const zv = v > 18 ? 1 : v < -18 ? -1 : 0;
        return { f: o.f, zone: zu || zv ? [zu, zv] : null };
      }
    }
    return null;
  }

  /** Đưa camera nhìn theo hướng `d` — nguyên văn `look()`. */
  private look(d: THREE.Vector3, key: string | null): void {
    const box = this.hopBao(this.solo);
    if (!box) return;
    this.dungThamQuan();
    const c = box.center.clone();
    const dir = d.clone();
    if (Math.abs(dir.z) > 0.999) {
      const e0 = this.rot([0, -0.0015, 0]);
      dir.set(e0[0], e0[1], Math.sign(dir.z));
      dir.normalize();
    }
    this.below = dir.z < -0.05;
    this.ct.maxPolarAngle = this.below || this.solo ? Math.PI : Math.PI * this.opt.maxPolar;
    this.ct.minPolarAngle = 0;
    this.apDungBoiCanh();
    this.vis();
    const up =
      Math.abs(dir.z) > 0.99
        ? new THREE.Vector3(...this.rot([0, dir.z > 0 ? 1 : -1, 0]))
        : new THREE.Vector3(0, 0, 1);
    const rr = new THREE.Vector3().crossVectors(up, dir).normalize();
    const uu = new THREE.Vector3().crossVectors(dir, rr).normalize();
    let hw = 0;
    let hh = 0;
    let hd = 0;
    const mn = box.min;
    const mx = box.max;
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Vector3(i & 1 ? mx.x : mn.x, i & 2 ? mx.y : mn.y, i & 4 ? mx.z : mn.z).sub(c);
      hw = Math.max(hw, Math.abs(p.dot(rr)));
      hh = Math.max(hh, Math.abs(p.dot(uu)));
      hd = Math.max(hd, Math.abs(p.dot(dir)));
    }
    const th = Math.tan((this.cam.fov * Math.PI) / 360);
    const dist = Math.max(hw / (th * this.cam.aspect), hh / th) * 1.12 + hd;
    const P1 = c.clone().add(dir.clone().multiplyScalar(dist));
    const T1 = c.clone();
    const P0 = this.cam.position.clone();
    const T0 = this.ct.target.clone();
    if (reducedMotion()) {
      this.cam.position.copy(P1);
      this.ct.target.copy(T1);
      this.ct.update();
      this.xinVe();
      this.onHuongDoi(key);
      return;
    }
    // Nội suy trên mặt cầu quanh tâm: không xuyên qua tâm khi lật 180°.
    const r0 = P0.sub(T0).length();
    const d0 = P0.clone().sub(T0).normalize();
    const t0 = performance.now();
    cancelAnimationFrame(this.rafBay);
    const step = (t: number): void => {
      if (this.huy) return;
      const u = Math.min(1, (t - t0) / LOOK_MS);
      const e = ease(u);
      this.ct.target.lerpVectors(T0, T1, e);
      const dd = d0.clone().lerp(dir, e);
      if (dd.lengthSq() < 1e-8) dd.copy(dir);
      dd.normalize();
      this.cam.position.copy(this.ct.target).add(dd.multiplyScalar(r0 + (dist - r0) * e));
      this.ct.update();
      this.xinVe();
      if (u < 1) this.rafBay = requestAnimationFrame(step);
      else this.onHuongDoi(key);
    };
    this.rafBay = requestAnimationFrame(step);
  }

  private onHuongDoi: (k: string | null) => void = () => undefined;
  private onQuay360Dung: (() => void) | null = null;

  /** Đăng ký khi hướng nhìn đổi (để trang tô nút đang chọn). */
  datOnHuongDoi(f: (k: string | null) => void): void {
    this.onHuongDoi = f;
  }

  /** Đăng ký khi 360° tự dừng vì người dùng chạm cảnh (để trang tắt nút). */
  datOnQuay360Dung(f: () => void): void {
    this.onQuay360Dung = f;
  }

  /** Mũi tên lật 90° — nguyên văn `roll()`. */
  private roll(k: 'up' | 'down' | 'left' | 'right'): void {
    this.cam.updateMatrixWorld();
    const m = this.cam.matrixWorld.elements;
    const rx = new THREE.Vector3(m[0] as number, m[1] as number, m[2] as number);
    const uy = new THREE.Vector3(m[4] as number, m[5] as number, m[6] as number);
    const fw = this.cam.position.clone().sub(this.ct.target).normalize();
    const nd = (k === 'up' ? uy : k === 'down' ? uy.clone().negate() : k === 'left' ? rx.clone().negate() : rx).clone();
    const keys = Object.keys(DIRS) as Array<keyof typeof DIRS>;
    let best: THREE.Vector3 | null = null;
    let bd = -2;
    let bk: string | null = null;
    for (const key of keys) {
      const v = new THREE.Vector3(...this.rot(DIRS[key]));
      const dd = v.dot(nd);
      if (dd > bd) {
        bd = dd;
        best = v;
        bk = key;
      }
    }
    let cd = -2;
    for (const key of keys) {
      const v = new THREE.Vector3(...this.rot(DIRS[key]));
      const dd = v.dot(fw);
      if (dd > cd) cd = dd;
    }
    if (cd > 0.97 && best) this.look(best, bk);
    else {
      const ax =
        k === 'up' || k === 'down'
          ? rx.clone().multiplyScalar(k === 'up' ? -1 : 1)
          : uy.clone().multiplyScalar(k === 'left' ? -1 : 1);
      this.look(fw.clone().applyAxisAngle(ax, Math.PI / 2).normalize(), null);
    }
  }

  /* ---------- điểm nóng ---------- */

  private dungDiemNong(): void {
    for (const o of this.nong) o.removeFromParent();
    this.nong = [];
    const cnt = entityCountByGroup(this.opt.els);
    const meshes = this.canh.map((c) => c.mesh);
    for (const d of this.opt.diemNong) {
      const box = groupBox(meshes, d.g);
      if (!Number.isFinite(box.min[2])) continue;
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'ct-nong';
      el.dataset.g = d.g;
      const b = document.createElement('b');
      b.textContent = d.ten;
      const s = document.createElement('span');
      s.textContent = this.opt.nCauKien.replace('{n}', String(cnt[d.g] ?? 0));
      el.append(b, s);
      el.addEventListener(
        'click',
        () => {
          this.setSolo(d.g);
          this.opt.onDiemNong?.(d.g);
        },
        { signal: this.ac.signal },
      );
      const obj = new CSS2DObject(el);
      obj.position.set(box.center[0], box.center[1], box.max[2] + 6);
      obj.visible = this.nongBat;
      this.bim.add(obj);
      this.nong.push(obj);
    }
  }

  /** Chữa nhãn điểm nóng theo hạng mục đang tách (ẩn nhãn của hạng mục khác). */
  private capNhatNhanNong(): void {
    for (const o of this.nong) {
      const el = o.element as HTMLElement;
      o.visible = this.nongBat && (!this.solo || el.dataset.g === this.solo);
    }
  }

  private vis(): void {
    for (const c of this.canh) {
      const m = c.mesh.mesh;
      c.obj.visible = this.mvis[`${m.g}|${m.m}`] !== false && (!this.solo || m.g === this.solo);
    }
    if (this.selMesh) this.selMesh.visible = true;
    this.apDungBoiCanh();
    this.capNhatHienDongChay();
    if (this.flGrp.visible) this.khoiDongDongChay();
    else this.dungVongDongChay();
    this.capNhatNhanNong();
    this.xinVe();
  }

  private vongXoay = (): void => {
    if (this.huy) {
      this.xinVe();
      return;
    }
    if (this.quay360) {
      /* 360°: cộng phương vị theo thời gian thực (rad/giây) — không phụ thuộc FPS. */
      const luc = performance.now();
      const dt = Math.min(0.1, Math.max(0, (luc - this.qLuc) / 1000));
      this.qLuc = luc;
      if (dt > 0) {
        const g = this.gocQuay();
        this.datGocQuay(g.phuongVi + (this.qTocDo * dt * 180) / Math.PI, g.doCao);
      }
      this.raf = requestAnimationFrame(this.vongXoay);
      return;
    }
    if (!this.spin) {
      this.xinVe();
      return;
    }
    this.ct.update();
    this.veNgay();
    this.raf = requestAnimationFrame(this.vongXoay);
  };

  /* ---------- sự kiện ---------- */

  private noiSuKien(): void {
    const { signal } = this.ac;
    const el = this.r.domElement;
    this.ct.addEventListener('change', this.xinVe);
    this.ct.addEventListener('change', this.veViewCube);
    this.ct.addEventListener('start', () => {
      cancelAnimationFrame(this.rafBay);
      this.dungThamQuan();
      this.setXoay(false);
      /* Chạm/kéo chuột là dừng hẳn 360° (CLAUDE.md §6.2) — cờ phải tắt ở viewer để trang nút
         cập nhật đúng trạng thái qua `dangQuay360`. */
      if (this.quay360) {
        this.quay360 = false;
        cancelAnimationFrame(this.raf);
        this.onQuay360Dung?.();
      }
      this.opt.onHover(null);
    });
    el.addEventListener('webglcontextlost', (e) => e.preventDefault(), { signal });
    el.addEventListener('webglcontextrestored', this.xinVe, { signal });

    el.addEventListener('pointerdown', (e) => {
      this.down = { x: e.clientX, y: e.clientY };
    }, { signal });

    el.addEventListener('pointerup', (e) => {
      const dn = this.down;
      if (!dn || Math.hypot(e.clientX - dn.x, e.clientY - dn.y) > 4) return;
      if (this.cat.mode) {
        const p = this.pick(e.clientX, e.clientY);
        if (!p) return;
        if (!this.cat.A || this.cat.B) {
          this.cat.A = p;
          this.cat.B = null;
          this.cat.flip = false;
          this.veDiemCat();
          this.setCheDoCat(true);
          this.onDiemCat();
        } else {
          this.cat.B = p;
          this.setCheDoCat(false);
          this.veDiemCat();
          this.onDiemCat();
        }
        return;
      }
      const h = this.hit(e.clientX, e.clientY);
      this.chonCauKien(h ? h.e : -1);
      this.opt.onChon(h ? h.e : -1);
    }, { signal });

    el.addEventListener('pointermove', (e) => {
      if (this.huy) return;
      if (this.cat.mode && this.cat.A && !this.cat.B && !e.buttons) {
        this.hv = { x: e.clientX, y: e.clientY };
        if (this.rafHover) return;
        this.rafHover = requestAnimationFrame(() => {
          this.rafHover = 0;
          const p = this.hv ? this.pick(this.hv.x, this.hv.y) : null;
          if (p && this.cat.A) {
            this.ribbonGeo.setFromPoints([this.cat.A, p]);
            this.ribbon.visible = true;
            this.xinVe();
          }
        });
        return;
      }
      if (e.buttons) {
        this.opt.onHover(null);
        return;
      }
      this.hv = { x: e.clientX, y: e.clientY };
      if (this.rafHover) return;
      this.rafHover = requestAnimationFrame(() => {
        this.rafHover = 0;
        const hv = this.hv;
        if (!hv) return;
        const h = this.hit(hv.x, hv.y);
        if (!h) {
          this.opt.onHover(null);
          return;
        }
        const r = this.host.getBoundingClientRect();
        this.opt.onHover({ e: h.e, p: h.p, g: h.g, mat: h.mat, x: hv.x - r.left + 14, y: hv.y - r.top + 14 });
      });
    }, { signal });

    el.addEventListener('pointerleave', () => {
      this.hv = null;
      this.opt.onHover(null);
    }, { signal });

    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (this.cat.mode) {
        this.setCheDoCat(false);
        if (!this.cat.B) this.xoaDiemCat();
      }
      this.dungThamQuan();
    }, { signal });
  }

  private onDiemCat: () => void = () => undefined;

  /** Đăng ký khi chọn xong một điểm A/B (trang gửi worker tính mặt cắt). */
  datOnDiemCat(f: () => void): void {
    this.onDiemCat = f;
  }

  /* ---------- picking ---------- */

  private pick(cx: number, cy: number): THREE.Vector3 | null {
    const b = this.r.domElement.getBoundingClientRect();
    this.rc.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam);
    const objs: THREE.Object3D[] = this.canh.filter((c) => c.obj.visible).map((c) => c.obj);
    if (this.tm && this.tm.visible) objs.push(this.tm);
    const h = this.rc.intersectObjects(objs, false)[0];
    if (h) return h.point.clone();
    const z = this.bbAll.isEmpty() ? 0 : this.bbAll.min.z;
    const pl = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z);
    const p = new THREE.Vector3();
    return this.rc.ray.intersectPlane(pl, p) ? p : null;
  }

  private hit(cx: number, cy: number): { e: number; p: [number, number, number]; g: string; mat: string } | null {
    const b = this.r.domElement.getBoundingClientRect();
    this.rc.setFromCamera(new THREE.Vector2(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1), this.cam);
    const objs = this.canh.filter((c) => c.obj.visible).map((c) => c.obj);
    const h = this.rc.intersectObjects(objs, false)[0];
    if (!h) return null;
    const obj = h.object as THREE.Mesh;
    const mesh = obj.userData.mesh as BimMesh | undefined;
    if (!mesh) return null;
    const e = this.TE[mesh.o / 3 + (h.faceIndex ?? 0)];
    if (e == null) return null;
    return { e, p: [h.point.x, h.point.y, h.point.z], g: mesh.g, mat: mesh.m };
  }

  private apDungClip(): void {
    const d = this.cat.data;
    const on = this.cat.clip && d;
    this.r.localClippingEnabled = !!on;
    if (on && d) {
      const A = d.A;
      const ux = d.B[0] - A[0];
      const uy = d.B[1] - A[1];
      const L = Math.hypot(ux, uy);
      const n = new THREE.Vector3(-uy / L, ux / L, 0);
      const side =
        Math.sign((this.cam.position.x - A[0]) * n.x + (this.cam.position.y - A[1]) * n.y) || 1;
      this.clipPlane.normal.copy(n).multiplyScalar(-side);
      this.clipPlane.constant = side * (n.x * A[0] + n.y * A[1]);
    }
    const planes = on ? [this.clipPlane] : null;
    this.canh.forEach((c) => {
      const mt = c.obj.material as THREE.MeshLambertMaterial;
      mt.clippingPlanes = planes;
      mt.clipShadows = false;
      mt.needsUpdate = true;
    });
    if (this.tm) {
      const mt = this.tm.material as THREE.MeshLambertMaterial;
      mt.clippingPlanes = planes;
      mt.needsUpdate = true;
    }
    if (this.wm) {
      const mt = this.wm.material as THREE.MeshPhongMaterial;
      mt.clippingPlanes = planes;
      mt.needsUpdate = true;
    }
    this.xinVe();
  }

  /** Rê chuột trên khung mặt cắt: tooltip + chấm xanh. */
  private hoverMatCat(mx: number, my: number, width: number): void {
    const T = this.cat.tf;
    const d = this.cat.data;
    const tip = this.cat.tip;
    const V = this.cat.view;
    if (!T || !d || !tip || !V) return;
    if (mx < T.ml || mx > T.ml + T.pw || my < T.mt || my > T.mt + T.ph) {
      this.hoverMatCatOff();
      return;
    }
    const s = V.s0 + (mx - T.ml) / V.k;
    const z = V.z0 + (T.mt + T.ph - my) / V.kz;
    const n = this.opt.nhanCat;
    const Cx = this.opt.C[0];
    const Cy = this.opt.C[1];
    const ux = (d.B[0] - d.A[0]) / d.L;
    const uy = (d.B[1] - d.A[1]) / d.L;
    const px = d.A[0] + ux * s;
    const py = d.A[1] + uy * s;
    const dong: string[] = [
      n.cu_ly.replace('{d}', vnf(s, 1)),
      `X = ${vnf(py + Cy, 2)}`,
      `Y = ${vnf(px + Cx, 2)}`,
      n.con_tro.replace('{z}', vnf(z, 2)),
    ];
    if (d.ter.length && d.showT) {
      const i = Math.round(((s - d.t0) / (d.t1 - d.t0)) * (d.ter.length - 1));
      const zg = i >= 0 && i < d.ter.length ? (d.ter[i] as { z: number }).z : NaN;
      if (zg === zg) dong.push(n.mat_ground.replace('{z}', vnf(zg, 2)));
    }
    const manh: Node[] = [];
    dong.forEach((t, k) => {
      if (k) manh.push(document.createElement('br'));
      manh.push(document.createTextNode(t));
    });
    tip.replaceChildren(...manh);
    tip.hidden = false;
    let x = mx + 14;
    if (x + tip.offsetWidth > width) x = mx - tip.offsetWidth - 10;
    tip.style.left = `${x}px`;
    tip.style.top = '8px';
    this.cat.hov = [s, z];
    if (s >= 0 && s <= d.L) {
      this.mH.position.set(px, py, z);
      this.mH.visible = true;
    } else this.mH.visible = false;
    this.veMatCat();
    this.xinVe();
  }

  private hoverMatCatOff(): void {
    const tip = this.cat.tip;
    if (tip) tip.hidden = true;
    if (this.cat.hov || this.mH.visible) {
      this.cat.hov = null;
      this.mH.visible = false;
      this.veMatCat();
      this.xinVe();
    }
  }
}

/** Màu độ sâu nước theo thang `WS` của bản gốc. */
function mauNuoc(depth: number, stops: readonly WaterStop[]): readonly [number, number, number, number] {
  if (!stops.length) return [95, 185, 205, 160];
  if (depth <= 0) return (stops[0] as WaterStop)[1];
  for (let k = 1; k < stops.length; k++) {
    const hi = stops[k] as WaterStop;
    if (depth <= hi[0]) {
      const lo = stops[k - 1] as WaterStop;
      const t = (depth - lo[0]) / (hi[0] - lo[0]);
      const A = lo[1];
      const B = hi[1];
      return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, A[3] + (B[3] - A[3]) * t];
    }
  }
  return (stops[stops.length - 1] as WaterStop)[1];
}
