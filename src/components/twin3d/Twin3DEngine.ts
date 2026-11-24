/**
 * Twin3DEngine — động cơ dựng cảnh 3D cho hồ Hòa Trung.
 *
 * Nâng cấp Đợt 1 "Spatial Hydro-Command Twin":
 *   - Ảnh trực giao màu thực tế (Ortho) ↔ tô màu cao độ (Hypsometric)
 *   - Heatmap chênh cao ΔZ giữa hai mốc địa hình (±2 m: xanh = bồi, đỏ = xói)
 *   - Lớp phủ DEM thân đập 0,5 m (dap2026)
 *   - Mặt phẳng cắt đỏ đồng bộ với 5 chế độ mặt cắt + clipping BIM
 *   - Chế độ X-Ray xuyên thấu, mặt nước theo mặt nạ lòng hồ, dòng tràn động
 *
 * HỆ TOẠ ĐỘ CẢNH:
 *   x = Đông (m) theo hệ lưới gốc đang hiển thị
 *   y = Cao độ (m)
 *   z = hàng lưới × dx (tăng về phía Nam, khớp thứ tự hàng của DEM)
 * Nhờ vậy lưới DEM, mặt nạ hồ và mô hình BIM dùng chung một hệ, không cần
 * phép xoay nào.
 *
 * Mọi geometry/material/texture đều được theo dõi để giải phóng khi unmount —
 * không rò rỉ WebGL.
 */

import * as THREE from "three";
import { orthoUrl, safeId, zAt as sampleZ, type BimData, type DecodedTerrain, type TerrainMeta } from "./binary";

export type FlyTarget = "overview" | "dam" | "spillway" | "culvert" | "channel" | "admin";

export type SurfaceMode = "ortho" | "hypso";

/** 5 chế độ mặt cắt của bản gốc. */
export type SectionMode = "tong" | "ngang" | "doc" | "tran" | "cong";

export interface GeoPoint {
  east: number;
  north: number;
}

export interface LightingPreset {
  key: "dawn" | "day" | "sunset" | "night";
  sun: { x: number; y: number; z: number };
  color: number;
  intensity: number;
  ambient: number;
  sky: number;
}

export const LIGHTING: Record<LightingPreset["key"], LightingPreset> = {
  dawn: { key: "dawn", sun: { x: -1800, y: 900, z: 1200 }, color: 0xffd9b0, intensity: 1.15, ambient: 0.55, sky: 0x9fb6c4 },
  day: { key: "day", sun: { x: -900, y: 2200, z: 700 }, color: 0xffffff, intensity: 1.5, ambient: 0.62, sky: 0xc9dbe4 },
  sunset: { key: "sunset", sun: { x: 1900, y: 520, z: -900 }, color: 0xff9a63, intensity: 1.25, ambient: 0.45, sky: 0x8e7f86 },
  night: { key: "night", sun: { x: -1200, y: 1100, z: -1400 }, color: 0x9fb4d8, intensity: 0.5, ambient: 0.3, sky: 0x141c26 },
};

/** Bảng màu cao độ (hypso) — tông bản đồ địa hình, không neon. */
function hypso(t: number): [number, number, number] {
  const stops: Array<[number, [number, number, number]]> = [
    [0.0, [0.24, 0.42, 0.39]],
    [0.16, [0.35, 0.54, 0.4]],
    [0.34, [0.6, 0.66, 0.43]],
    [0.52, [0.76, 0.66, 0.44]],
    [0.7, [0.72, 0.56, 0.42]],
    [0.86, [0.68, 0.58, 0.53]],
    [1.0, [0.9, 0.9, 0.88]],
  ];
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1];
      const [t1, c1] = stops[i];
      const r = (t - t0) / (t1 - t0 || 1);
      return [c0[0] + (c1[0] - c0[0]) * r, c0[1] + (c1[1] - c0[1]) * r, c0[2] + (c1[2] - c0[2]) * r];
    }
  }
  return stops[stops.length - 1][1];
}

/** Bảng màu chênh cao: xanh lá = bồi (+), đỏ = xói (−), xám = không đổi. */
export function deltaColor(dz: number, range = 2): [number, number, number] {
  const grey: [number, number, number] = [0.48, 0.56, 0.62];
  if (!Number.isFinite(dz) || Math.abs(dz) < 0.04) return grey;
  const t = Math.min(1, Math.abs(dz) / range);
  const target: [number, number, number] = dz > 0 ? [0.13, 0.82, 0.5] : [0.93, 0.3, 0.24];
  return [grey[0] + (target[0] - grey[0]) * t, grey[1] + (target[1] - grey[1]) * t, grey[2] + (target[2] - grey[2]) * t];
}

interface OrbitState {
  theta: number;
  phi: number;
  dist: number;
  target: THREE.Vector3;
}

export interface PickInfo {
  east: number;
  north: number;
  z: number | null;
  kind?: string;
  group?: string;
  material?: string;
}

export interface EngineOptions {
  onStats?: (s: { fps: number; triangles: number }) => void;
  onPick?: (p: PickInfo | null) => void;
  /** Rê chuột qua mô hình — phục vụ tooltip thông số BIM trong Studio. */
  onHover?: (p: PickInfo | null) => void;
  /** Vị trí + phương vị camera (4 Hz) — đồng bộ nón quét FOV sang WebGIS. */
  onCamera?: (c: { bearing: number; east: number; north: number }) => void;
}

export class Twin3DEngine {
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private opts: EngineOptions;

  private terrainGroup = new THREE.Group();
  private bimGroup = new THREE.Group();
  private waterGroup = new THREE.Group();
  private contourGroup = new THREE.Group();
  private overlayGroup = new THREE.Group();
  private sectionGroup = new THREE.Group();
  private flowGroup = new THREE.Group();
  private baseGroup = new THREE.Group();
  private clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6);
  private clipEnabled = false;

  private orbit: OrbitState = { theta: -0.9, phi: 0.95, dist: 3400, target: new THREE.Vector3(0, 0, 0) };
  private targetOrbit: OrbitState = { ...this.orbit, target: new THREE.Vector3(0, 0, 0) };

  private disposables: Array<{ dispose: () => void }> = [];
  private raf = 0;
  private clock = new THREE.Clock();
  private waterLevel = 41.1;
  private ex = 1;
  private terrainOpacity = 1;
  private contourInterval = 0;
  private gridMode: 1 | 4 | 9 = 1;
  private soloGroup: string | null = null;
  private slowSpin = false;
  private animating = false;
  private terrain: DecodedTerrain | null = null;
  private bim: { data: BimData; positions: Int16Array } | null = null;
  private bimMaterials: THREE.MeshLambertMaterial[] = [];
  private bimMeshes: THREE.Mesh[] = [];
  private spillwayFlow: THREE.Mesh | null = null;
  private flowTexture: THREE.Texture | null = null;
  private frames = 0;
  private lastFpsAt = 0;

  /* Bề mặt & so sánh */
  private surfaceMode: SurfaceMode = "hypso";
  private terrainMesh: THREE.Mesh | null = null;
  private terrainMat: THREE.MeshLambertMaterial | null = null;
  private terrainGeom: THREE.BufferGeometry | null = null;
  private baseColors: Float32Array | null = null;
  private overlayMesh: THREE.Mesh | null = null;
  private overlayMat: THREE.MeshLambertMaterial | null = null;
  private overlayTexture: THREE.Texture | null = null;
  private overlayTerrain: DecodedTerrain | null = null;
  private overlayVisible = true;
  private diffActive = false;
  private diffOther: DecodedTerrain | null = null;
  private diffRange = 2;
  private xray = false;

  /* Mặt cắt */
  private sectionMode: SectionMode | null = null;
  private sectionFraction = 0.5;
  private sectionPlaneMesh: THREE.Mesh | null = null;
  private sectionPlaneEdge: THREE.LineSegments | null = null;

  /* Ảnh trực giao đã tải (theo id) */
  private orthoCache = new Map<string, Promise<THREE.Texture | null>>();
  private currentTexture: THREE.Texture | null = null;

  /* Nước */
  private waterMesh: THREE.Mesh | null = null;
  private waterMat: THREE.MeshLambertMaterial | null = null;
  private waterTexture: THREE.Texture | null = null;

  /* Nền bản đồ vệ tinh mở rộng quanh vùng UAV */
  private baseMesh: THREE.Mesh | null = null;
  private baseTexture: THREE.Texture | null = null;
  private baseVisible = true;

  /* Studio BIM & clipping */
  private studio = false;
  private clipUserEnabled = true;
  private hiddenMaterials = new Set<string>();
  private hiddenGroups = new Set<string>();
  private lastHoverAt = 0;
  private lastCamEmitAt = 0;
  private hoverX = 0;
  private hoverY = 0;

  constructor(canvas: HTMLCanvasElement, opts: EngineOptions = {}) {
    this.canvas = canvas;
    this.opts = opts;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(LIGHTING.day.sky, 1);
    this.renderer.localClippingEnabled = true;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(LIGHTING.day.sky, 2600, 9000);

    this.camera = new THREE.PerspectiveCamera(45, 1, 1, 40000);

    this.scene.add(
      this.baseGroup,
      this.terrainGroup,
      this.overlayGroup,
      this.bimGroup,
      this.waterGroup,
      this.contourGroup,
      this.flowGroup,
      this.sectionGroup,
    );
    this.flowGroup.visible = false;
    this.sectionGroup.renderOrder = 10;
    this.applyLighting("day");

    this.bindControls();
    this.handleResize();
    this.start();
  }

  /* ------------------------------- Ánh sáng ------------------------------- */

  private sun: THREE.DirectionalLight | null = null;
  private ambient: THREE.AmbientLight | null = null;

  applyLighting(key: LightingPreset["key"]) {
    const L = LIGHTING[key];
    if (!this.sun) {
      this.sun = new THREE.DirectionalLight(L.color, L.intensity);
      this.sun.castShadow = false;
      this.scene.add(this.sun);
      this.ambient = new THREE.AmbientLight(0xffffff, L.ambient);
      this.scene.add(this.ambient);
    }
    this.sun.color.setHex(L.color);
    this.sun.intensity = L.intensity;
    this.sun.position.set(L.sun.x, L.sun.y, L.sun.z);
    if (this.ambient) this.ambient.intensity = L.ambient;
    this.renderer.setClearColor(L.sky, 1);
    if (this.scene.fog) this.scene.fog.color.setHex(L.sky);
  }

  /* -------------------------------- Địa hình ------------------------------ */

  private clearGroup(group: THREE.Group) {
    for (const m of group.children.slice()) {
      group.remove(m);
      const anyM = m as THREE.Mesh;
      anyM.geometry?.dispose();
      const mat = anyM.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    }
  }

  clearTerrain() {
    this.clearGroup(this.terrainGroup);
    this.clearGroup(this.waterGroup);
    this.clearGroup(this.contourGroup);
    this.terrainMesh = null;
    this.terrainMat = null;
    this.terrainGeom = null;
    this.baseColors = null;
    this.waterMesh = null;
    this.waterMat = null;
    if (this.waterTexture) {
      try {
        this.waterTexture.dispose();
      } catch {
        /* bỏ qua */
      }
    }
    this.waterTexture = null;
  }

  /**
   * Nền bản đồ mở rộng quanh vùng UAV — tấm phẳng phủ ảnh vệ tinh (nếu tải
   * được) hoặc lưới toạ độ kỹ thuật, để địa hình không lơ lửng trong khoảng không.
   */
  private buildBasePlate(t: DecodedTerrain) {
    this.clearGroup(this.baseGroup);
    this.baseMesh = null;
    const { meta } = t;
    const w = Math.max(600, (meta.nx - 1) * meta.dx) * 2.8;
    const h = Math.max(600, (meta.ny - 1) * meta.dx) * 2.8;
    const geo = new THREE.PlaneGeometry(w, h, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: this.baseTexture ? 0xffffff : 0x0d2033,
      map: this.baseTexture,
      transparent: true,
      opacity: this.baseTexture ? 0.92 : 1,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = (meta.zmin - 6) / Math.max(0.2, this.ex);
    mesh.renderOrder = -10;
    mesh.userData.pickable = "base";
    this.baseGroup.add(mesh);
    this.baseMesh = mesh;
    this.baseGroup.position.copy(this.terrainGroup.position);
    this.baseGroup.scale.y = this.ex;
    this.baseGroup.visible = this.baseVisible && !this.studio;
  }

  /** Gắn ảnh vệ tinh mở rộng (URL) lên nền bản đồ — lỗi tải thì giữ nền lưới. */
  setBackdrop(url: string | null) {
    if (!url) return;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        this.baseTexture = tex;
        this.disposables.push(tex);
        const mat = this.baseMesh?.material as THREE.MeshBasicMaterial | undefined;
        if (mat) {
          mat.map = tex;
          mat.color.setHex(0xffffff);
          mat.opacity = 0.92;
          mat.needsUpdate = true;
        }
      },
      undefined,
      () => {
        /* mất mạng → giữ nền lưới toạ độ */
      },
    );
  }

  setBackdropVisible(on: boolean) {
    this.baseVisible = on;
    if (this.baseGroup) this.baseGroup.visible = on && !this.studio;
  }

  /** Kích thước lưới gốc đang hiển thị (m) — dùng cho HUD. */
  getTerrainMeta(): TerrainMeta | null {
    return this.terrain?.meta ?? null;
  }

  /**
   * Dựng lưới địa hình. `step` là bước lấy mẫu (ô): 1 = chi tiết nhất.
   * Địa hình luôn dựng trong hệ lưới của chính nó; mọi lưới khác (overlay)
   * được quy đổi về cùng gốc toạ độ.
   */
  buildTerrain(t: DecodedTerrain, step = 2) {
    this.clearTerrain();
    this.terrain = t;
    const { meta } = t;
    const cx = ((meta.nx - 1) * meta.dx) / 2;
    const cz = ((meta.ny - 1) * meta.dx) / 2;

    const built = this.buildGridMesh(t, step, meta);
    const mat = this.makeTerrainMaterial();
    const mesh = new THREE.Mesh(built.geo, mat);
    mesh.name = "terrain";
    mesh.userData.pickable = "terrain";
    this.terrainGroup.add(mesh);
    this.terrainMesh = mesh;
    this.terrainMat = mat;
    this.terrainGeom = built.geo;
    this.baseColors = built.colors;
    // Ảnh trực giao thuộc về lưới trước → phải nạp lại cho lưới mới.
    this.currentTexture = null;

    for (const g of [this.baseGroup, this.terrainGroup, this.bimGroup, this.waterGroup, this.contourGroup, this.overlayGroup, this.flowGroup, this.sectionGroup]) {
      g.position.set(-cx, 0, -cz);
      g.scale.y = this.ex;
    }
    this.buildBasePlate(t);

    this.orbit.target.set(0, meta.zmax * 0.35, 0);
    this.targetOrbit.target.copy(this.orbit.target);

    this.buildWater(t);
    if (this.contourInterval > 0) this.buildContours(t, this.contourInterval);
    if (this.overlayTerrain) this.buildOverlay(this.overlayTerrain);
    if (this.bim) this.buildSpillwayFlow();
    if (this.sectionMode) this.setSection(this.sectionMode, this.sectionFraction);
    if (this.diffActive && this.diffOther) this.applyDiffColors(this.diffOther, this.diffRange);
    this.applySurface();
    // Lưới thay đổi → nạp lại ảnh trực giao của mốc mới (nếu đang ở chế độ Ortho).
    if (this.surfaceMode === "ortho") void this.setSurface("ortho");
  }

  /** Dựng một lưới DEM thành BufferGeometry, quy về gốc của lưới gốc. */
  private buildGridMesh(
    t: DecodedTerrain,
    step: number,
    base: TerrainMeta,
  ): { geo: THREE.BufferGeometry; colors: Float32Array; sampledZ: Float32Array } {
    const { meta, z } = t;
    const nx = Math.floor((meta.nx - 1) / step) + 1;
    const ny = Math.floor((meta.ny - 1) / step) + 1;
    const dx = meta.dx * step;

    const pos = new Float32Array(nx * ny * 3);
    const col = new Float32Array(nx * ny * 3);
    const uv = new Float32Array(nx * ny * 2);
    const sampledZ = new Float32Array(nx * ny);
    const zSpan = Math.max(1e-6, meta.zmax - meta.zmin);

    let k = 0;
    for (let r = 0; r < ny; r++) {
      const rr = Math.min(meta.ny - 1, r * step);
      for (let c = 0; c < nx; c++) {
        const cc = Math.min(meta.nx - 1, c * step);
        const i = rr * meta.nx + cc;
        const zz = z[i];
        const y = Number.isNaN(zz) ? meta.zmin : zz;
        sampledZ[k] = zz;
        // Toạ độ cảnh quy về gốc lưới gốc: x = Đông − E0_base, z = N0_base − Bắc.
        pos[k * 3] = meta.E0 + cc * meta.dx - base.E0;
        pos[k * 3 + 1] = y;
        pos[k * 3 + 2] = base.N0 - (meta.N0 - rr * meta.dx);
        const c3 = hypso((y - meta.zmin) / zSpan);
        col[k * 3] = c3[0];
        col[k * 3 + 1] = c3[1];
        col[k * 3 + 2] = c3[2];
        uv[k * 2] = cc / (meta.nx - 1);
        uv[k * 2 + 1] = 1 - rr / (meta.ny - 1);
        k++;
      }
    }

    const idx: number[] = [];
    for (let r = 0; r < ny - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const a = r * nx + c;
        const b = a + 1;
        const d = a + nx;
        const e = d + 1;
        const rr = Math.min(meta.ny - 1, r * step);
        const cc = Math.min(meta.nx - 1, c * step);
        if (Number.isNaN(z[rr * meta.nx + cc])) continue;
        idx.push(a, d, b, b, d, e);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    geo.userData.sampledZ = sampledZ;
    geo.userData.nx = nx;
    geo.userData.ny = ny;
    geo.userData.dx = dx;
    return { geo, colors: col, sampledZ };
  }

  private makeTerrainMaterial(): THREE.MeshLambertMaterial {
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: this.effectiveOpacity() < 1,
      opacity: this.effectiveOpacity(),
      side: THREE.DoubleSide,
      depthWrite: this.effectiveOpacity() >= 1,
    });
    mat.clippingPlanes = this.clipEnabled && this.clipUserEnabled ? [this.clipPlane] : [];
    return mat;
  }

  private effectiveOpacity(): number {
    if (this.xray) return 0.16;
    return this.terrainOpacity;
  }

  /** Áp lại trạng thái bề mặt (ortho / hypso / heatmap) cho vật liệu địa hình. */
  private applySurface() {
    const mat = this.terrainMat;
    if (!mat) return;
    const useOrtho = this.surfaceMode === "ortho" && !this.diffActive && this.currentTexture != null;
    mat.map = useOrtho ? this.currentTexture : null;
    mat.vertexColors = !useOrtho;
    mat.color.setHex(useOrtho ? 0xffffff : 0xffffff);
    mat.needsUpdate = true;

    if (this.overlayMat) {
      const useOrthoOverlay = this.surfaceMode === "ortho" && this.overlayTexture != null;
      this.overlayMat.map = useOrthoOverlay ? this.overlayTexture : null;
      this.overlayMat.vertexColors = !useOrthoOverlay;
      this.overlayMat.needsUpdate = true;
    }
  }

  /** Tải ảnh trực giao màu thực tế của một mốc, có cache. */
  private loadOrtho(id: string): Promise<THREE.Texture | null> {
    const key = safeId(id);
    const hit = this.orthoCache.get(key);
    if (hit) return hit;
    const job = new Promise<THREE.Texture | null>((resolve) => {
      const loader = new THREE.TextureLoader();
      loader.load(
        orthoUrl({ id: key }),
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
          tex.needsUpdate = true;
          this.disposables.push(tex);
          resolve(tex);
        },
        undefined,
        () => resolve(null),
      );
    });
    this.orthoCache.set(key, job);
    return job;
  }

  /**
   * Chuyển chế độ bề mặt. Trả về `false` nếu ảnh trực giao không tải được —
   * khi đó động cơ tự lùi về tô màu cao độ để không bao giờ hiện lưới trắng.
   */
  async setSurface(mode: SurfaceMode): Promise<boolean> {
    this.surfaceMode = mode;
    if (mode === "hypso" || !this.terrain) {
      this.applySurface();
      return true;
    }
    const tex = await this.loadOrtho(this.terrain.meta.id);
    if (!tex) {
      this.surfaceMode = "hypso";
      this.applySurface();
      return false;
    }
    this.currentTexture = tex;
    this.applySurface();
    return true;
  }

  /** Báo cho động cơ biết ảnh trực giao của lưới hiện tại (sau khi đổi năm). */
  async refreshOrtho(): Promise<boolean> {
    return this.setSurface(this.surfaceMode);
  }

  /* ---------------- Heatmap chênh cao ΔZ (so sánh hai mốc) ---------------- */

  /** Bật/tắt tô màu theo chênh cao giữa lưới đang hiển thị và `other`. */
  setDeltaZ(other: DecodedTerrain | null, range = 2) {
    this.diffOther = other;
    this.diffRange = range;
    if (!other) {
      this.diffActive = false;
      this.restoreBaseColors();
      this.overlayGroup.visible = this.overlayVisible && this.overlayMesh != null;
      this.applySurface();
      return;
    }
    // Ảnh trực giao / lớp phủ thân đập che mất heatmap → tạm ẩn.
    this.diffActive = true;
    this.overlayGroup.visible = false;
    this.applyDiffColors(other, range);
    this.applySurface();
  }

  isDiffActive(): boolean {
    return this.diffActive;
  }

  private restoreBaseColors() {
    const geo = this.terrainGeom;
    const base = this.baseColors;
    if (!geo || !base) return;
    const attr = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    if (!attr) return;
    (attr.array as Float32Array).set(base);
    attr.needsUpdate = true;
  }

  /** Tính ΔZ tại từng đỉnh bằng lấy mẫu lưới đối chứng (láng giềng gần nhất). */
  private applyDiffColors(other: DecodedTerrain, range = 2) {
    const geo = this.terrainGeom;
    const cur = this.terrain;
    if (!geo || !cur) return;
    const attr = geo.getAttribute("color") as THREE.BufferAttribute | undefined;
    const posAttr = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!attr || !posAttr) return;
    const col = attr.array as Float32Array;
    const p = posAttr.array as Float32Array;
    const n = posAttr.count;
    const base = cur.meta;

    for (let i = 0; i < n; i++) {
      const east = base.E0 + p[i * 3];
      const north = base.N0 - p[i * 3 + 2];
      const zc = p[i * 3 + 1];
      const zo = sampleZ(other.meta, other.z, east, north);
      const dz = zo == null ? Number.NaN : zc - zo;
      const c = deltaColor(dz, range);
      col[i * 3] = c[0];
      col[i * 3 + 1] = c[1];
      col[i * 3 + 2] = c[2];
    }
    attr.needsUpdate = true;
  }

  /* -------------------- Lớp phủ DEM thân đập (dap2026) -------------------- */

  buildOverlay(t: DecodedTerrain) {
    this.overlayTerrain = t;
    this.clearGroup(this.overlayGroup);
    this.overlayMesh = null;
    this.overlayMat = null;
    this.overlayTexture = null;
    if (!this.terrain) return;

    const built = this.buildGridMesh(t, 2, this.terrain.meta);
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      side: THREE.DoubleSide,
      depthWrite: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    mat.clippingPlanes = this.clipEnabled && this.clipUserEnabled ? [this.clipPlane] : [];
    const mesh = new THREE.Mesh(built.geo, mat);
    mesh.name = "dam-overlay";
    mesh.userData.pickable = "overlay";
    this.overlayGroup.add(mesh);
    this.overlayMesh = mesh;
    this.overlayMat = mat;
    this.overlayGroup.position.copy(this.terrainGroup.position);
    this.overlayGroup.scale.y = this.ex;
    this.overlayGroup.visible = !this.diffActive;

    // Ảnh trực giao riêng của lưới thân đập (nếu có) — cùng cơ chế lùi an toàn.
    this.loadOrtho(t.meta.id).then((tex) => {
      if (!tex || this.overlayTerrain !== t) return;
      this.overlayTexture = tex;
      this.applySurface();
    });
    this.applySurface();
  }

  setOverlayVisible(on: boolean) {
    this.overlayVisible = on;
    this.overlayGroup.visible = on && this.overlayMesh != null && !this.diffActive && !this.studio;
  }

  hasOverlay(): boolean {
    return this.overlayMesh != null;
  }

  /* ------------------------------- Đồng mức ------------------------------- */

  /**
   * Đường đồng mức dựng bằng marching-squares trên chính lưới DEM, hạ bước
   * lấy mẫu cho 1 m để giữ số đoạn trong giới hạn bộ nhớ.
   */
  buildContours(t: DecodedTerrain, interval: number) {
    this.clearGroup(this.contourGroup);
    this.contourInterval = interval;
    if (interval <= 0) return;

    const { meta, z } = t;
    const step = interval <= 1 ? 4 : 2;
    const nx = Math.floor((meta.nx - 1) / step) + 1;
    const ny = Math.floor((meta.ny - 1) / step) + 1;
    const dx = meta.dx * step;
    const pts: number[] = [];
    const MAX_SEG = 900000;

    /** Nội suy giao điểm đường đồng mức trên một cạnh: trả [x, y(cao độ), z]. */
    const lerp = (
      x1: number,
      zc1: number,
      h1: number,
      x2: number,
      zc2: number,
      h2: number,
      lv: number,
    ): [number, number, number] => {
      const d = h2 - h1;
      const t = Math.abs(d) < 1e-9 ? 0.5 : (lv - h1) / d;
      return [x1 + (x2 - x1) * t, lv + 0.35, zc1 + (zc2 - zc1) * t];
    };

    outer: for (let r = 0; r < ny - 1; r++) {
      for (let c = 0; c < nx - 1; c++) {
        const i00 = Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, c * step);
        const i10 = Math.min(meta.ny - 1, r * step) * meta.nx + Math.min(meta.nx - 1, (c + 1) * step);
        const i01 = Math.min(meta.ny - 1, (r + 1) * step) * meta.nx + Math.min(meta.nx - 1, c * step);
        const i11 = Math.min(meta.ny - 1, (r + 1) * step) * meta.nx + Math.min(meta.nx - 1, (c + 1) * step);
        const a = z[i00];
        const b = z[i10];
        const cc = z[i01];
        const d = z[i11];
        if (Number.isNaN(a) || Number.isNaN(b) || Number.isNaN(cc) || Number.isNaN(d)) continue;
        const lo = Math.min(a, b, cc, d);
        const hi = Math.max(a, b, cc, d);
        const x0 = c * dx;
        const z0 = r * dx;
        for (let lv = Math.ceil(lo / interval) * interval; lv <= hi; lv += interval) {
          const e: Array<[number, number, number]> = [];
          if (a < lv !== b < lv) e.push(lerp(x0, z0, a, x0 + dx, z0, b, lv));
          if (b < lv !== d < lv) e.push(lerp(x0 + dx, z0, b, x0 + dx, z0 + dx, d, lv));
          if (d < lv !== cc < lv) e.push(lerp(x0 + dx, z0 + dx, d, x0, z0 + dx, cc, lv));
          if (cc < lv !== a < lv) e.push(lerp(x0, z0 + dx, cc, x0, z0, a, lv));
          if (e.length === 2) {
            pts.push(e[0][0], e[0][1], e[0][2], e[1][0], e[1][1], e[1][2]);
            if (pts.length > MAX_SEG * 6) break outer;
          }
        }
      }
    }

    if (!pts.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pts), 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x7fd8ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.userData.pickable = "contour";
    this.contourGroup.add(lines);
  }

  setContours(interval: number) {
    if (!this.terrain) return;
    this.buildContours(this.terrain, interval);
  }

  isContourBuilt(): boolean {
    return this.contourGroup.children.length > 0;
  }

  /* ------------------------ Mặt nước theo mặt nạ hồ ----------------------- */

  private buildWater(t: DecodedTerrain) {
    this.clearGroup(this.waterGroup);
    const { meta, mask } = t;
    // Bước lấy mẫu vừa phải để lưới nước không quá nặng.
    const step = Math.max(2, Math.ceil(Math.max(meta.nx, meta.ny) / 360));
    const nx = Math.floor((meta.nx - 1) / step) + 1;
    const ny = Math.floor((meta.ny - 1) / step) + 1;
    const dx = meta.dx * step;

    const pos: number[] = [];
    const idx: number[] = [];
    const vmap = new Map<number, number>();
    const vid = (c: number, r: number) => {
      const key = r * (nx + 1) + c;
      const hit = vmap.get(key);
      if (hit != null) return hit;
      const n = pos.length / 3;
      pos.push(c * dx, 0, r * dx);
      vmap.set(key, n);
      return n;
    };

    let cells = 0;
    for (let r = 0; r < ny - 1; r++) {
      const rr = Math.min(meta.ny - 1, r * step);
      for (let c = 0; c < nx - 1; c++) {
        const cc = Math.min(meta.nx - 1, c * step);
        if (!mask[rr * meta.nx + cc]) continue;
        const a = vid(c, r);
        const b = vid(c + 1, r);
        const d = vid(c, r + 1);
        const e = vid(c + 1, r + 1);
        idx.push(a, d, b, b, d, e);
        cells++;
      }
    }
    if (!cells) return;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({
      color: 0x2f8fd0,
      transparent: true,
      opacity: this.xray ? 0.3 : 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
      emissive: 0x0b2942,
    });
    // Gợn nước chạy chậm — mặt nước "động" mà không tốn vertex animation.
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    if (ctx) {
      // Nền sáng để map nhân với màu nước giữ nguyên tông xanh; gợn chỉ làm sáng/tối nhẹ.
      ctx.fillStyle = "#e8f6ff";
      ctx.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 26; i++) {
        const y = (i * 23) % 128;
        ctx.strokeStyle = i % 3 === 0 ? "rgba(255,255,255,0.95)" : "rgba(176,214,238,0.75)";
        ctx.lineWidth = i % 4 === 0 ? 1.3 : 0.9;
        ctx.beginPath();
        ctx.moveTo(0, y);
        for (let x = 0; x <= 128; x += 8) {
          ctx.lineTo(x, y + Math.sin((x + i * 19) / 14) * 2.2);
        }
        ctx.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(14, 14);
    mat.map = tex;
    this.waterTexture = tex;
    this.disposables.push(tex);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = 0;
    mesh.position.y = this.waterLevel;
    mesh.userData.pickable = "water";
    this.waterGroup.add(mesh);
    this.waterMesh = mesh;
    this.waterMat = mat;
    this.waterGroup.position.copy(this.terrainGroup.position);
    this.waterGroup.scale.y = this.ex;
  }

  /* -------------------------------- Mô hình BIM ---------------------------- */

  buildBim(data: BimData, positions: Int16Array) {
    this.bim = { data, positions };
    this.clearGroup(this.bimGroup);
    this.bimMeshes = [];
    this.bimMaterials = [];

    if (!this.terrain) return;
    const { meta } = this.terrain;
    const [C0, C1] = data.C;
    const q = data.q;

    for (const m of data.meshes) {
      const n = m.n;
      if (!n) continue;
      const pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const gi = (m.o + i) * 3;
        const ex = C0 + positions[gi] * q;
        const ny = C1 + positions[gi + 1] * q;
        const zz = positions[gi + 2] * q;
        pos[i * 3] = ex - meta.E0;
        pos[i * 3 + 1] = zz;
        pos[i * 3 + 2] = meta.N0 - ny;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.computeVertexNormals();
      const mat = new THREE.MeshLambertMaterial({
        color: new THREE.Color(m.c[0] / 255, m.c[1] / 255, m.c[2] / 255),
        transparent: m.t > 0,
        opacity: m.t > 0 ? 1 - m.t / 100 : 1,
        side: THREE.DoubleSide,
        clippingPlanes: this.clipEnabled && this.clipUserEnabled ? [this.clipPlane] : [],
        clipShadows: false,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.name = `${m.g}:${m.m}`;
      mesh.userData.pickable = "bim";
      mesh.userData.group = m.g;
      mesh.userData.material = m.m;
      mesh.userData.color = m.c;
      this.bimGroup.add(mesh);
      this.bimMeshes.push(mesh);
      this.bimMaterials.push(mat);
    }
    // Nền địa hình BIM (nhóm "nen") luôn hiện — nó là lớp đất dưới công trình.
    this.applySolo();
    this.buildSpillwayFlow();
    this.bimGroup.position.copy(this.terrainGroup.position);
    this.bimGroup.scale.y = this.ex;
  }

  private applySolo() {
    for (const m of this.bimMeshes) {
      const g = m.userData.group as string;
      const mat = m.userData.material as string;
      // "nen" là lớp đất nền của mô hình Revit: giữ khi xem từng hạng mục.
      m.visible =
        (!this.soloGroup || g === this.soloGroup || g === "nen") &&
        !this.hiddenMaterials.has(mat) &&
        !this.hiddenGroups.has(g);
    }
  }

  /** Bật/tắt cả một hạng mục BIM (cây hạng mục trong Studio). */
  setGroupVisible(group: string, visible: boolean) {
    if (visible) this.hiddenGroups.delete(group);
    else this.hiddenGroups.add(group);
    this.applySolo();
  }

  setBimGroupVisible(group: string, visible: boolean) {
    for (const m of this.bimMeshes) {
      if (m.userData.group !== group) continue;
      m.visible = visible && !this.hiddenMaterials.has(m.userData.material as string);
    }
  }

  setSolo(group: string | null) {
    this.soloGroup = group;
    this.applySolo();
  }

  /** Bật/tắt xoay chậm quanh mục tiêu. */
  setSlowSpin(on: boolean) {
    this.slowSpin = on;
  }

  /** X-Ray: địa hình gần như trong suốt để nhìn xuyên vào BIM ngầm. */
  setXRay(on: boolean) {
    this.xray = on;
    this.applyOpacity();
  }

  /* --------------------------- Studio Công trình 3D ------------------------ */

  /**
   * Chế độ Studio BIM (`v-ct3d`): ẩn toàn hồ/nền bản đồ/đồng mức, giữ BIM +
   * mặt phẳng cắt, đưa camera vào sát cụm công trình và bật xoay chậm.
   */
  setStudio(on: boolean) {
    this.studio = on;
    if (!on) this.opts.onHover?.(null);
    this.terrainGroup.visible = !on;
    this.waterGroup.visible = !on;
    this.contourGroup.visible = !on;
    this.overlayGroup.visible = !on && this.overlayVisible && this.overlayMesh != null && !this.diffActive;
    this.flowGroup.visible = !on && this.flowGroup.visible;
    this.baseGroup.visible = !on && this.baseVisible;
    if (on) {
      this.applyLighting("day");
      const bb = this.bimBounds();
      if (bb) {
        // Khung bao ở hệ THẾ GIỚI — orbit cũng làm việc trong hệ thế giới.
        const c = new THREE.Vector3(
          (bb.min.x + bb.max.x) / 2,
          (bb.min.y + bb.max.y) / 2,
          (bb.min.z + bb.max.z) / 2,
        );
        const sizeLen = bb.max.clone().sub(bb.min).length();
        this.targetOrbit = {
          theta: -1.1,
          phi: 0.78,
          dist: Math.max(460, sizeLen * 2.2),
          target: c,
        };
      } else {
        this.targetOrbit = { theta: -1.1, phi: 0.72, dist: 420, target: new THREE.Vector3(0, 38, 0) };
      }
    } else {
      this.flowGroup.visible = true;
      this.updateFlowOpacity();
    }
  }

  isStudio(): boolean {
    return this.studio;
  }

  /** Ẩn/hiện một vật liệu BIM theo tên (cây vật liệu trong Studio). */
  setMaterialVisible(material: string, visible: boolean) {
    if (visible) this.hiddenMaterials.delete(material);
    else this.hiddenMaterials.add(material);
    for (const m of this.bimMeshes) {
      if (m.userData.material !== material) continue;
      const g = m.userData.group as string;
      const groupOk =
        (!this.soloGroup || g === this.soloGroup || g === "nen") && !this.hiddenGroups.has(g);
      m.visible = groupOk && !this.hiddenMaterials.has(material);
    }
  }

  hiddenMaterialList(): string[] {
    return [...this.hiddenMaterials];
  }

  /** Khung bao BIM trong hệ cảnh (dùng cho HUD "cận cảnh hạng mục"). */
  bimBounds(): { min: THREE.Vector3; max: THREE.Vector3 } | null {
    if (!this.bimMeshes.length) return null;
    // Cập nhật ma trận thế giới (nhóm BIM bị dời tâm) trước khi lấy khung bao.
    this.bimGroup.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const m of this.bimMeshes) {
      if (!m.visible) continue;
      box.expandByObject(m);
    }
    if (box.isEmpty()) return null;
    return { min: box.min, max: box.max };
  }

  /* -------------------------- Dòng chảy qua tràn --------------------------- */

  private buildSpillwayFlow() {
    this.clearGroup(this.flowGroup);
    this.spillwayFlow = null;
    const flow = this.bim?.data.flow;
    const t = this.terrain;
    if (!flow || !flow.st?.length || !t) return;
    const [C0, C1] = this.bim!.data.C;
    const { meta } = t;
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    const rows = flow.st;
    for (let i = 0; i < rows.length; i++) {
      const [x1, y1, x2, y2, zz] = rows[i];
      pos.push(C0 + x1 - meta.E0, zz + 0.12, meta.N0 - (C1 + y1));
      pos.push(C0 + x2 - meta.E0, zz + 0.12, meta.N0 - (C1 + y2));
      uv.push(0, i / Math.max(1, rows.length - 1));
      uv.push(1, i / Math.max(1, rows.length - 1));
      if (i > 0) {
        const b = i * 2;
        idx.push(b - 2, b, b - 1, b - 1, b, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();

    // Vạch sóng chạy dọc máng tràn, tạo cảm giác nước đang xả.
    const cv = document.createElement("canvas");
    cv.width = 32;
    cv.height = 96;
    const ctx = cv.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, 32, 96);
      for (let y = 0; y < 96; y += 14) {
        const grad = ctx.createLinearGradient(0, y, 0, y + 9);
        grad.addColorStop(0, "rgba(255,255,255,0)");
        grad.addColorStop(0.45, "rgba(226,248,255,0.85)");
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, y, 32, 9);
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1.6, 3);
    this.flowTexture = tex;
    this.disposables.push(tex);

    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.pickable = "flow";
    this.flowGroup.add(mesh);
    this.flowGroup.position.copy(this.terrainGroup.position);
    this.flowGroup.scale.y = this.ex;
    this.spillwayFlow = mesh;
    this.updateFlowOpacity();
  }

  private updateFlowOpacity() {
    const flow = this.bim?.data.flow;
    const mesh = this.spillwayFlow;
    if (!flow || !mesh) return;
    const z = flow.z_nguong ?? flow.nguong;
    const over = this.waterLevel - z;
    const o = over <= 0 ? 0 : Math.min(0.92, 0.25 + over * 0.35);
    (mesh.material as THREE.MeshBasicMaterial).opacity = o;
    this.flowGroup.visible = o > 0.02;
  }

  /* ------------------------------ Tham số cảnh ----------------------------- */

  setWaterLevel(z: number) {
    this.waterLevel = z;
    if (this.waterMesh) this.waterMesh.position.y = z;
    this.updateFlowOpacity();
  }

  setExaggeration(ex: number) {
    this.ex = ex;
    for (const g of [this.baseGroup, this.terrainGroup, this.bimGroup, this.waterGroup, this.contourGroup, this.overlayGroup, this.flowGroup, this.sectionGroup]) {
      g.scale.y = ex;
    }
    if (this.baseMesh) {
      const meta = this.terrain?.meta;
      if (meta) this.baseMesh.position.y = (meta.zmin - 6) / Math.max(0.2, ex);
    }
  }

  setTerrainOpacity(o: number) {
    this.terrainOpacity = Math.max(0.02, Math.min(1, o));
    this.applyOpacity();
  }

  private applyOpacity() {
    const mat = this.terrainMat;
    if (mat) {
      const op = this.effectiveOpacity();
      mat.transparent = op < 1;
      mat.opacity = op;
      mat.depthWrite = op >= 1;
      mat.needsUpdate = true;
    }
    if (this.waterMat) this.waterMat.opacity = this.xray ? 0.28 : 0.8;
  }

  setGridMode(mode: 1 | 4 | 9) {
    this.gridMode = mode;
  }

  /* -------------------------------- Mặt cắt -------------------------------- */

  /** Đường cắt của một chế độ mặt cắt (toạ độ VN-2000). */
  sectionLine(mode: SectionMode, fraction: number): { a: GeoPoint; b: GeoPoint } | null {
    if (mode === "tong") {
      // Tuyến cắt ngang hồ qua vùng lòng hồ (nằm trong cả 3 lưới UAV).
      return { a: { east: 531300, north: 1778400 }, b: { east: 532900, north: 1778400 } };
    }
    if (mode === "tran") {
      const axis = this.spillwayAxis();
      if (axis.length < 2) return null;
      const k = axis[axis.length - 1].k * fraction;
      const c = this.centerAt(axis, k);
      if (!c) return null;
      const d = this.dirAt(axis, k);
      return perpendicular(c, d, 90);
    }
    if (mode === "cong") {
      const axis = this.axisFor("cong", 20);
      if (axis.length < 2) return null;
      const k = axis[axis.length - 1].k * fraction;
      const c = this.centerAt(axis, k);
      if (!c) return null;
      const d = this.dirAt(axis, k);
      return perpendicular(c, d, 70);
    }
    const axis = this.axisFor("dap", 32);
    if (axis.length < 2) return null;
    if (mode === "doc") {
      return {
        a: { east: axis[0].east, north: axis[0].north },
        b: { east: axis[axis.length - 1].east, north: axis[axis.length - 1].north },
      };
    }
    const k = axis[axis.length - 1].k * fraction;
    const c = this.centerAt(axis, k);
    if (!c) return null;
    const d = this.dirAt(axis, k);
    return perpendicular(c, d, 130);
  }

  private centerAt(axis: Array<{ east: number; north: number; k: number }>, k: number) {
    let i = 1;
    while (i < axis.length - 1 && axis[i].k < k) i++;
    const a = axis[i - 1];
    const b = axis[i];
    const dk = b.k - a.k || 1;
    const t = Math.max(0, Math.min(1, (k - a.k) / dk));
    return { east: a.east + (b.east - a.east) * t, north: a.north + (b.north - a.north) * t };
  }

  private dirAt(axis: Array<{ east: number; north: number; k: number }>, k: number) {
    let i = 1;
    while (i < axis.length - 1 && axis[i].k < k) i++;
    const a = axis[i - 1];
    const b = axis[i];
    const L = Math.hypot(b.east - a.east, b.north - a.north) || 1;
    return { east: (b.east - a.east) / L, north: (b.north - a.north) / L };
  }

  /** Đặt mặt phẳng cắt đỏ + clipping BIM theo chế độ mặt cắt hiện tại. */
  setSection(mode: SectionMode | null, fraction: number) {
    this.sectionMode = mode;
    this.sectionFraction = fraction;
    this.clearGroup(this.sectionGroup);
    this.sectionPlaneMesh = null;
    this.sectionPlaneEdge = null;

    const line = mode ? this.sectionLine(mode, fraction) : null;
    if (!line || !this.terrain) {
      this.clipEnabled = false;
      this.clipPlane.set(new THREE.Vector3(0, 0, -1), 1e6);
      this.applyClipToMaterials();
      return;
    }

    const base = this.terrain.meta;
    // Toạ độ thế giới (world) — mặt phẳng clipping của three.js nằm trong hệ world.
    const gx = this.terrainGroup.position.x;
    const gz = this.terrainGroup.position.z;
    const wa = { x: line.a.east - base.E0 + gx, z: base.N0 - line.a.north + gz };
    const wb = { x: line.b.east - base.E0 + gx, z: base.N0 - line.b.north + gz };
    const midW = { x: (wa.x + wb.x) / 2, z: (wa.z + wb.z) / 2 };
    const len = Math.hypot(wb.x - wa.x, wb.z - wa.z) || 1;
    const dirX = (wb.x - wa.x) / len;
    const dirZ = (wb.z - wa.z) / len;
    const span = Math.max(60, base.zmax - base.zmin + 20);
    const midY = (base.zmax + base.zmin) / 2;

    // Mặt phẳng đỏ bán trong suốt (không ghi độ sâu để luôn nhìn thấy).
    const geo = new THREE.PlaneGeometry(len, span, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xff3b52,
      transparent: true,
      opacity: mode === "tong" ? 0.08 : 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
    });
    const plane = new THREE.Mesh(geo, mat);
    // Nhóm sectionGroup dời tâm (−cx, −cz) và kéo cao độ ×ex → đặt ở toạ độ cục bộ.
    plane.position.set(midW.x - gx, midY, midW.z - gz);
    plane.rotation.y = Math.atan2(-dirZ, dirX);
    plane.renderOrder = 20;
    this.sectionGroup.add(plane);
    this.sectionPlaneMesh = plane;

    const edgeGeo = new THREE.EdgesGeometry(geo);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xff5f73, transparent: true, opacity: 0.9, depthTest: true });
    const edge = new THREE.LineSegments(edgeGeo, edgeMat);
    edge.position.copy(plane.position);
    edge.rotation.copy(plane.rotation);
    edge.renderOrder = 21;
    this.sectionGroup.add(edge);
    this.sectionPlaneEdge = edge;

    // Clipping: mặt phẳng thẳng đứng chứa tuyến cắt, giữ nửa phía hạ lưu.
    // Riêng "Tổng thể" chỉ hiện mặt phẳng đỏ, không cắt mô hình (giữ toàn cảnh).
    const nrm = new THREE.Vector3(-dirZ, 0, dirX);
    const point = new THREE.Vector3(midW.x, 0, midW.z);
    this.clipPlane.setFromNormalAndCoplanarPoint(nrm, point);
    this.clipEnabled = mode !== "tong";
    this.applyClipToMaterials();
  }

  /** Bật/tắt clipping do người dùng (Studio BIM) mà không đổi tuyến mặt cắt. */
  setClipEnabled(on: boolean) {
    this.clipUserEnabled = on;
    this.applyClipToMaterials();
  }

  private applyClipToMaterials() {
    const planes = this.clipEnabled && this.clipUserEnabled ? [this.clipPlane] : [];
    for (const m of this.bimMaterials) {
      m.clippingPlanes = planes;
      m.needsUpdate = true;
    }
    if (this.terrainMat) {
      this.terrainMat.clippingPlanes = planes;
      this.terrainMat.needsUpdate = true;
    }
    if (this.overlayMat) {
      this.overlayMat.clippingPlanes = planes;
      this.overlayMat.needsUpdate = true;
    }
  }

  /** Mặt cắt địa hình của chế độ hiện tại. */
  sectionProfile(mode: SectionMode, fraction: number, samples = 220): Array<{ s: number; z: number }> {
    if (mode === "doc") {
      const axis = this.axisFor("dap", 32);
      return axis.map((p) => {
        const q = this.profile(p.east, p.north, p.east, p.north, 0);
        return { s: p.k, z: q.length ? q[0].z : Number.NaN };
      });
    }
    const line = this.sectionLine(mode, fraction);
    if (!line) return [];
    return this.profile(line.a.east, line.a.north, line.b.east, line.b.north, samples);
  }

  /* --------------------------------- Camera -------------------------------- */

  flyTo(target: FlyTarget) {
    const t = this.terrain;
    const baseY = t ? t.meta.zmax * 0.3 : 0;
    const presets: Record<FlyTarget, { theta: number; phi: number; dist: number; y: number }> = {
      overview: { theta: -0.9, phi: 0.95, dist: 3400, y: baseY },
      dam: { theta: -1.25, phi: 1.02, dist: 900, y: 42 },
      spillway: { theta: -0.35, phi: 0.9, dist: 520, y: 41 },
      culvert: { theta: 1.35, phi: 1.05, dist: 320, y: 30 },
      channel: { theta: -0.2, phi: 1.15, dist: 700, y: 34 },
      admin: { theta: 1.9, phi: 1.0, dist: 420, y: 38 },
    };
    const p = presets[target];
    this.targetOrbit = {
      theta: p.theta,
      phi: p.phi,
      dist: p.dist,
      target: new THREE.Vector3(0, p.y, 0),
    };
  }

  /** Góc phương vị camera hiện tại (độ) — dùng cho chế độ ghép bản đồ. */
  getBearing(): number {
    return ((this.orbit.theta * 180) / Math.PI + 360) % 360;
  }

  /** Đặt phương vị camera (độ, 0 = Bắc) — điều khiển từ thanh trượt WebGIS. */
  setBearing(deg: number) {
    this.targetOrbit.theta = (deg * Math.PI) / 180;
  }

  /* -------------------------------- Vòng lặp ------------------------------- */

  private start() {
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, this.clock.getDelta());

      this.orbit.theta += (this.targetOrbit.theta - this.orbit.theta) * Math.min(1, dt * 7);
      this.orbit.phi += (this.targetOrbit.phi - this.orbit.phi) * Math.min(1, dt * 7);
      this.orbit.dist += (this.targetOrbit.dist - this.orbit.dist) * Math.min(1, dt * 7);
      this.orbit.target.lerp(this.targetOrbit.target, Math.min(1, dt * 7));
      if (this.slowSpin && !this.dragging) this.targetOrbit.theta += dt * 0.1;

      if (this.flowTexture && this.flowGroup.visible) {
        this.flowTexture.offset.y = (this.flowTexture.offset.y - dt * 0.55) % 1;
      }
      if (this.waterTexture && this.waterGroup.visible) {
        this.waterTexture.offset.x = (this.waterTexture.offset.x + dt * 0.012) % 1;
        this.waterTexture.offset.y = (this.waterTexture.offset.y + dt * 0.006) % 1;
      }

      // Đồng bộ nón quét camera FOV sang WebGIS (4 Hz).
      const camNow = performance.now();
      if (this.opts.onCamera && this.terrain && camNow - this.lastCamEmitAt > 250) {
        this.lastCamEmitAt = camNow;
        const meta = this.terrain.meta;
        const gx = this.terrainGroup.position.x;
        const gz = this.terrainGroup.position.z;
        this.opts.onCamera({
          bearing: this.getBearing(),
          east: this.orbit.target.x - gx + meta.E0,
          north: meta.N0 - (this.orbit.target.z - gz),
        });
      }

      this.updateCamera();
      this.render();

      this.frames++;
      const now = performance.now();
      if (now - this.lastFpsAt > 900) {
        const fps = Math.round((this.frames * 1000) / (now - this.lastFpsAt));
        this.frames = 0;
        this.lastFpsAt = now;
        this.opts.onStats?.({
          fps,
          triangles: this.renderer.info.render.triangles,
        });
      }
    };
    this.animating = true;
    this.raf = requestAnimationFrame(loop);
  }

  private updateCamera() {
    const { theta, phi, dist, target } = this.orbit;
    const y = target.y + Math.sin(phi) * dist * 0.55;
    const r = Math.cos(phi) * dist * 0.55;
    this.camera.position.set(target.x + Math.cos(theta) * r, y, target.z + Math.sin(theta) * r);
    this.camera.lookAt(target);
  }

  private render() {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    if (this.gridMode === 1) {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const n = this.gridMode === 4 ? 2 : 3;
    this.renderer.setScissorTest(true);
    const cellW = Math.floor(w / n);
    const cellH = Math.floor(h / n);
    const base = { ...this.orbit };
    for (let i = 0; i < n * n; i++) {
      const gx = i % n;
      const gy = Math.floor(i / n);
      const px = gx * cellW;
      const py = h - (gy + 1) * cellH;
      this.renderer.setViewport(px, py, cellW, cellH);
      this.renderer.setScissor(px, py, cellW, cellH);
      this.camera.aspect = cellW / cellH;
      this.camera.updateProjectionMatrix();
      const ang = (i / (n * n)) * Math.PI * 2;
      this.orbit = {
        ...base,
        theta: base.theta + Math.cos(ang) * 0.7,
        phi: Math.min(1.35, Math.max(0.5, base.phi + Math.sin(ang) * 0.25)),
      };
      this.updateCamera();
      this.renderer.render(this.scene, this.camera);
    }
    this.orbit = base;
    this.renderer.setScissorTest(false);
  }

  /* ----------------------------- Điều khiển chuột --------------------------- */

  private dragging = false;
  private dragMode: "rotate" | "pan" = "rotate";
  private lastX = 0;
  private lastY = 0;
  private onDown = (e: PointerEvent) => {
    this.canvas.setPointerCapture?.(e.pointerId);
    this.dragging = true;
    this.dragMode = e.button === 2 || e.shiftKey ? "pan" : "rotate";
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };
  private onMove = (e: PointerEvent) => {
    if (!this.dragging) return;
    const dx = e.clientX - this.lastX;
    const dy = e.clientY - this.lastY;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
    if (this.dragMode === "rotate") {
      this.targetOrbit.theta -= dx * 0.0045;
      this.targetOrbit.phi = Math.min(1.45, Math.max(0.12, this.targetOrbit.phi - dy * 0.0035));
    } else {
      const scale = this.orbit.dist * 0.0016;
      this.targetOrbit.target.x -= Math.cos(this.orbit.theta) * dx * scale;
      this.targetOrbit.target.z -= Math.sin(this.orbit.theta) * dx * scale;
      this.targetOrbit.target.y += dy * scale;
    }
  };
  private onUp = () => {
    this.dragging = false;
  };
  private onWheel = (e: WheelEvent) => {
    e.preventDefault();
    this.targetOrbit.dist = Math.min(12000, Math.max(120, this.targetOrbit.dist * (1 + Math.sign(e.deltaY) * 0.12)));
  };
  private onCtx = (e: Event) => e.preventDefault();
  private onHoverMove = (e: PointerEvent) => {
    if (this.dragging || !this.studio) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 120) return;
    this.lastHoverAt = now;
    this.hover(e.clientX, e.clientY);
  };
  private onHoverLeave = () => {
    this.opts.onHover?.(null);
  };
  private onClick = (e: MouseEvent) => {
    // Phân biệt click với kéo xoay.
    if (Math.abs(e.clientX - this.lastX) + Math.abs(e.clientY - this.lastY) > 6) return;
    this.pick(e.clientX, e.clientY);
  };

  private bindControls() {
    this.canvas.addEventListener("pointerdown", this.onDown);
    window.addEventListener("pointermove", this.onMove);
    window.addEventListener("pointerup", this.onUp);
    this.canvas.addEventListener("pointermove", this.onHoverMove);
    this.canvas.addEventListener("pointerleave", this.onHoverLeave);
    this.canvas.addEventListener("wheel", this.onWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.onCtx);
    this.canvas.addEventListener("click", this.onClick);
    window.addEventListener("resize", this.handleResize);
  }

  private handleResize = () => {
    const w = this.canvas.clientWidth || 1;
    const h = this.canvas.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  /* ------------------------------ Chọn điểm ------------------------------- */

  private raycaster = new THREE.Raycaster();

  pick(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = [
      ...this.bimGroup.children,
      ...this.terrainGroup.children,
      ...this.overlayGroup.children,
      ...this.waterGroup.children,
    ];
    const hits = this.raycaster.intersectObjects(targets, false);
    if (!hits.length) {
      this.opts.onPick?.(null);
      return null;
    }
    const hit = hits[0];
    const t = this.terrain;
    if (!t) return null;
    // Nhóm địa hình bị dời tâm (−cx, −cz) khi render → cộng ngược lại để ra VN-2000.
    const gx = this.terrainGroup.position.x;
    const gz = this.terrainGroup.position.z;
    const east = hit.point.x - gx + t.meta.E0;
    const north = t.meta.N0 - (hit.point.z - gz);
    const z = hit.point.y / this.ex;
    const kind = (hit.object.userData.pickable as string | undefined) ?? "scene";
    const out: PickInfo = {
      east,
      north,
      z,
      kind,
      group: hit.object.userData.group as string | undefined,
      material: hit.object.userData.material as string | undefined,
    };
    this.opts.onPick?.(out);
    return out;
  }

  /** Raycast nhẹ khi rê chuột — trả thông tin cấu kiện BIM cho tooltip Studio. */
  hover(clientX: number, clientY: number) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const targets = [
      ...this.bimGroup.children.filter((o) => o.visible),
      ...this.terrainGroup.children.filter((o) => o.visible),
      ...this.overlayGroup.children.filter((o) => o.visible),
      ...this.waterGroup.children.filter((o) => o.visible),
    ];
    this.hoverX = clientX;
    this.hoverY = clientY;
    const hits = targets.length ? this.raycaster.intersectObjects(targets, false) : [];
    const hit = hits[0];
    if (!hit) {
      this.opts.onHover?.(null);
      return null;
    }
    const t = this.terrain;
    if (!t) return null;
    const gx = this.terrainGroup.position.x;
    const gz = this.terrainGroup.position.z;
    const out: PickInfo = {
      east: hit.point.x - gx + t.meta.E0,
      north: t.meta.N0 - (hit.point.z - gz),
      z: hit.point.y / this.ex,
      kind: (hit.object.userData.pickable as string | undefined) ?? "scene",
      group: hit.object.userData.group as string | undefined,
      material: hit.object.userData.material as string | undefined,
    };
    this.opts.onHover?.(out);
    return out;
  }

  /** Toạ độ màn hình của lần hover gần nhất (cho tooltip HTML). */
  lastHoverPosition(): { x: number; y: number } {
    return { x: this.hoverX, y: this.hoverY };
  }

  /* ------------------------------ Trắc dọc -------------------------------- */

  /**
   * Suy tuyến tim của một nhóm BIM (đập / cống / tràn) từ chính lưới tam giác bằng
   * chiếu đỉnh lên trục chính (PCA trong mặt bằng), rồi lấy trung bình theo khoảng.
   * Kết quả là polyline tim công trình DẪN XUẤT từ hình học thật (không phải số
   * liệu khảo sát tim tuyến). Trả về hệ VN-2000.
   */
  axisFor(group: string, bins = 28): Array<{ east: number; north: number; k: number }> {
    if (!this.bim || !this.terrain) return [];
    const { data, positions } = this.bim;
    const [C0, C1] = data.C;
    const q = data.q;

    const pts: Array<[number, number]> = [];
    for (const m of data.meshes) {
      if (m.g !== group) continue;
      const stride = Math.max(1, Math.floor(m.n / 400));
      for (let i = 0; i < m.n; i += stride) {
        const gi = (m.o + i) * 3;
        pts.push([C0 + positions[gi] * q, C1 + positions[gi + 1] * q]);
      }
    }
    if (pts.length < 4) return [];

    const meanX = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const meanY = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const [x, y] of pts) {
      const dx = x - meanX;
      const dy = y - meanY;
      sxx += dx * dx;
      syy += dy * dy;
      sxy += dx * dy;
    }
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const ux = Math.cos(ang);
    const uy = Math.sin(ang);

    let tMin = Infinity;
    let tMax = -Infinity;
    for (const [x, y] of pts) {
      const t = (x - meanX) * ux + (y - meanY) * uy;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    const span = tMax - tMin;
    if (span < 1) return [];

    const acc: Array<{ sx: number; sy: number; n: number }> = Array.from({ length: bins }, () => ({
      sx: 0,
      sy: 0,
      n: 0,
    }));
    for (const [x, y] of pts) {
      const t = (x - meanX) * ux + (y - meanY) * uy;
      const b = Math.min(bins - 1, Math.max(0, Math.floor(((t - tMin) / span) * bins)));
      acc[b].sx += x;
      acc[b].sy += y;
      acc[b].n++;
    }

    const line: Array<{ east: number; north: number; k: number }> = [];
    let k = 0;
    for (let i = 0; i < bins; i++) {
      if (!acc[i].n) continue;
      const east = acc[i].sx / acc[i].n;
      const north = acc[i].sy / acc[i].n;
      if (line.length) {
        const p = line[line.length - 1];
        k += Math.hypot(east - p.east, north - p.north);
      }
      line.push({ east, north, k });
    }
    return line;
  }

  /** Mặt cắt ngang tại lý trình `k` trên một tuyến tim (dùng cho Section Inspector). */
  sectionAt(
    axis: Array<{ east: number; north: number; k: number }>,
    k: number,
    halfWidth = 130,
  ): { profile: Array<{ s: number; z: number }>; center: { east: number; north: number } } | null {
    if (axis.length < 2) return null;
    let i = 1;
    while (i < axis.length - 1 && axis[i].k < k) i++;
    const a = axis[i - 1];
    const b = axis[i];
    const dk = b.k - a.k || 1;
    const t = Math.max(0, Math.min(1, (k - a.k) / dk));
    const east = a.east + (b.east - a.east) * t;
    const north = a.north + (b.north - a.north) * t;
    const dx = b.east - a.east;
    const dy = b.north - a.north;
    const L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L;
    const ny = dx / L;
    return {
      profile: this.profile(east - nx * halfWidth, north - ny * halfWidth, east + nx * halfWidth, north + ny * halfWidth, 200),
      center: { east, north },
    };
  }

  /** Đường tim tràn, lấy trực tiếp từ dữ liệu BIM (`flow.st`). */
  spillwayAxis(): Array<{ east: number; north: number; k: number }> {
    const st = this.bim?.data.flow?.st;
    if (!st || !this.bim) return [];
    const [C0, C1] = this.bim.data.C;
    const out: Array<{ east: number; north: number; k: number }> = [];
    let k = 0;
    for (const row of st) {
      const x = (row[0] + row[2]) / 2;
      const y = (row[1] + row[3]) / 2;
      const east = C0 + x;
      const north = C1 + y;
      if (out.length) {
        const p = out[out.length - 1];
        k += Math.hypot(east - p.east, north - p.north);
      }
      out.push({ east, north, k });
    }
    return out;
  }

  /** Lấy mặt cắt địa hình dọc theo đường thẳng trong hệ VN-2000. */
  profile(
    eastA: number,
    northA: number,
    eastB: number,
    northB: number,
    samples = 220,
  ): Array<{ s: number; z: number }> {
    const t = this.terrain;
    if (!t) return [];
    const { meta, z } = t;
    const len = Math.hypot(eastB - eastA, northB - northA);
    const out: Array<{ s: number; z: number }> = [];
    for (let i = 0; i <= samples; i++) {
      const r = i / samples;
      const east = eastA + (eastB - eastA) * r;
      const north = northA + (northB - northA) * r;
      const col = Math.round((east - meta.E0) / meta.dx);
      const row = Math.round((meta.N0 - north) / meta.dx);
      let zz = Number.NaN;
      if (col >= 0 && col < meta.nx && row >= 0 && row < meta.ny) zz = z[row * meta.nx + col];
      out.push({ s: r * len, z: zz });
    }
    return out;
  }

  /* ------------------------------- Chụp ảnh ------------------------------- */

  /** Xuất ảnh PNG ở độ phân giải chỉ định (mặc định 3840×2160). */
  screenshot(width = 3840, height = 2160): string {
    const prevW = this.canvas.clientWidth || 1;
    const prevH = this.canvas.clientHeight || 1;
    const prevRatio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setScissorTest(false);
    this.renderer.setViewport(0, 0, width, height);
    this.renderer.render(this.scene, this.camera);
    const url = this.canvas.toDataURL("image/png");
    this.renderer.setPixelRatio(prevRatio);
    this.renderer.setSize(prevW, prevH, false);
    this.camera.aspect = prevW / prevH;
    this.camera.updateProjectionMatrix();
    return url;
  }

  /* ------------------------------- Dọn dẹp -------------------------------- */

  dispose() {
    this.animating = false;
    cancelAnimationFrame(this.raf);
    this.canvas.removeEventListener("pointerdown", this.onDown);
    window.removeEventListener("pointermove", this.onMove);
    window.removeEventListener("pointerup", this.onUp);
    this.canvas.removeEventListener("pointermove", this.onHoverMove);
    this.canvas.removeEventListener("pointerleave", this.onHoverLeave);
    this.canvas.removeEventListener("wheel", this.onWheel);
    this.canvas.removeEventListener("contextmenu", this.onCtx);
    this.canvas.removeEventListener("click", this.onClick);
    window.removeEventListener("resize", this.handleResize);

    for (const d of this.disposables) {
      try {
        d.dispose();
      } catch {
        /* bỏ qua */
      }
    }
    this.disposables = [];
    this.scene.traverse((o) => {
      const any = o as THREE.Mesh;
      any.geometry?.dispose?.();
      const mat = any.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose?.();
    });
    this.scene.clear();
    this.renderer.dispose();
    const ext = this.renderer.getContext()?.getExtension("WEBGL_lose_context");
    ext?.loseContext();
  }
}

/* ------------------------------ Tiện ích hình học -------------------------- */

function perpendicular(c: GeoPoint, d: { east: number; north: number }, half: number) {
  return {
    a: { east: c.east + d.north * half, north: c.north - d.east * half },
    b: { east: c.east - d.north * half, north: c.north + d.east * half },
  };
}
