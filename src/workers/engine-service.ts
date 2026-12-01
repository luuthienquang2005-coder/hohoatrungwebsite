/**
 * engine-service.ts — lõi xử lý nền dùng CHUNG engine, tách khỏi `self` để test được trong Node.
 *
 * Trách nhiệm:
 *  - giữ lưới địa hình / mô hình BIM đã giải mã trong bộ nhớ (đổi năm không giải nén lại);
 *  - loang nước, lấy mẫu mặt cắt, cắt mặt cắt BIM;
 *  - "hủy tác vụ cũ": mỗi loại việc giữ số yêu cầu mới nhất; kết quả của yêu cầu cũ bị bỏ
 *    (kéo thanh trượt liên tục chỉ ra kết quả cuối cùng).
 *
 * Web Worker (`terrain.worker.ts`) chỉ là lớp mỏng nối `postMessage` với lớp này.
 */
import { gunzip } from '../engine/gunzip.ts';
import { decodeTerrain, findSeed, floodFill, hillshade, sampleAtEN, sampleProfile, waterColor, type WaterStop, type ProfileSeries } from '../engine/terrain.ts';
import { cutModel, sampleSectionTerrain, upperEnvelope, floodSection, type CutResult } from '../engine/section.ts';
import { decodeBimVertices, decodeBimEntities, splitMeshes, entityBoxes, type BimMeshData } from '../engine/bim.ts';
import type { BimMesh, FloodResult, TerrainGrid, TerrainMeta } from '../engine/types.ts';

/** Yêu cầu giải mã một bộ địa hình (buffer gzip, có thể transfer). */
export interface LoadTerrainRequest {
  type: 'load-terrain';
  id: number;
  /** Khoá phiên (vd '2026') — dùng cho lời gọi sau. */
  key: string;
  meta: TerrainMeta;
  z: Uint8Array;
  src: Uint8Array;
  ho: Uint8Array | null;
  /** Góc chiếu sáng nền theo `content/dia-hinh.json → thang_mau.hillshade`. */
  hsAz?: number;
  hsAlt?: number;
  /**
   * Có trả lưới đã giải mã về luồng chính không (mặc định có).
   * `false` khi chỉ cần worker giữ lưới cho mặt cắt nhiều năm — tránh chép 10–20 MB mỗi bộ;
   * khi đó `payload.z/src/ho/hs` là mảng rỗng, các trường còn lại vẫn đúng.
   */
  wantPayload?: boolean;
}

/** Yêu cầu loang nước. */
export interface FloodRequest {
  type: 'flood';
  id: number;
  key: string;
  z0: number;
  caoTrinhTran: number;
  /** Có trả mask về không (mask nặng 2,3 MB với bộ 2023). */
  wantMask: boolean;
  /** Có vẽ lại texture mặt nước (RGBA nx·ny) không — bản 3D cần; mặt cắt chỉ cần mask. */
  wantTex?: boolean;
  /** Thang màu độ sâu (WS) — thiếu thì texture nước không được dựng. */
  stops?: ReadonlyArray<WaterStop>;
}

/** Yêu cầu giải mã BIM. */
export interface LoadBimRequest {
  type: 'load-bim';
  id: number;
  q: number;
  cz: number;
  meshes: BimMesh[];
  b64: Uint8Array;
  eb64: Uint8Array;
  entityCount: number;
}

/** Yêu cầu cắt mặt cắt BIM. */
export interface CutRequest {
  type: 'cut';
  id: number;
  A: [number, number, number];
  B: [number, number, number];
  flip: boolean;
  /** Hạng mục đang tách lẻ; rỗng = toàn bộ. */
  solo: string;
  /** Khoá bộ địa hình lấy đường mặt đất (rỗng = không có). */
  terrainKey?: string;
  /** Mực nước hồ đang xem để tô nước trong mặt cắt (D10: đúng mực nước đặt, không hạ). */
  wl?: number;
}

/** Yêu cầu mặt cắt địa hình nhiều bộ. */
export interface ProfileRequest {
  type: 'profile';
  id: number;
  keys: string[];
  current: string;
  A: [number, number];
  B: [number, number];
  colors: Record<string, string>;
}

export type EngineRequest = LoadTerrainRequest | FloodRequest | LoadBimRequest | CutRequest | ProfileRequest;

export interface TerrainStats {
  key: string;
  nx: number;
  ny: number;
  seed: number;
  noBathy: boolean;
}

/**
 * Lưới đã giải mã gửi sang luồng chính để dựng texture/lưới/rê chuột.
 * Là BẢN SAO: worker vẫn giữ lưới gốc cho loang nước và mặt cắt (khôngtransfer mất).
 */
export interface TerrainPayload extends TerrainStats {
  dx: number;
  E0: number;
  N0: number;
  z: Float32Array;
  src: Uint8Array;
  ho: Uint8Array;
  hs: Float32Array;
  seedZ: number;
  zmin: number;
  zmax: number;
}

export type EngineResponse =
  | { type: 'loaded'; id: number; stats: TerrainStats; payload: TerrainPayload }
  | { type: 'flooded'; id: number; key: string; z0: number; cells: number; F_km2: number; W_tr_m3: number; mask?: Uint8Array; tex?: Uint8ClampedArray }
  | {
      type: 'bim-loaded';
      id: number;
      meshes: number;
      entities: number;
      boxes: Float32Array;
      /** Toạ độ đỉnh đã giải mã (mảng phẳng xyz, mỗi mesh là một đoạn `o·3 … (o+n)·3`). */
      vertices: Float32Array;
      /** Chỉ số cấu kiện cho từng tam giác. */
      TE: Uint16Array;
    }
  | { type: 'cut'; id: number; cut: CutResult; ter: Array<{ s: number; z: number; wet: boolean }>; env: Float32Array; water: { bot: Float32Array; wet: Uint8Array } | null }
  | { type: 'profile'; id: number; L: number; n: number; series: Array<{ id: string; ten: string; z: Float32Array; cur: boolean; color: string }>; wet: Uint8Array }
  | { type: 'superseded'; id: number }
  | { type: 'error'; id: number; message: string };

/** Lớp giữ trạng thái; mỗi loại yêu cầu có "số mới nhất" để bỏ kết quả cũ. */
export class EngineService {
  private grids = new Map<string, { meta: TerrainMeta; grid: TerrainGrid; hs: Float32Array }>();
  private seeds = new Map<string, { seed: number; noBathy: boolean }>();
  private bim: { meshes: BimMeshData[]; TE: Uint16Array; boxes: Float32Array } | null = null;
  private latest = new Map<string, number>();
  private reuse = new Map<string, { mask: Uint8Array; queue: Int32Array }>();
  /** Mực nước hiện tại của bộ đang xem (để cắt mặt cắt có nước). */
  private wl = new Map<string, number>();

  /** Đánh dấu yêu cầu mới nhất theo loại; trả false nếu đã có yêu cầu mới hơn. */
  markLatest(kind: string, id: number): boolean {
    const cur = this.latest.get(kind) ?? -1;
    if (id < cur) return false;
    this.latest.set(kind, id);
    return true;
  }

  isStale(kind: string, id: number): boolean {
    return (this.latest.get(kind) ?? -1) !== id;
  }

  setWaterLevel(key: string, z: number): void {
    this.wl.set(key, z);
  }

  async loadTerrain(req: LoadTerrainRequest): Promise<EngineResponse> {
    try {
      if (req.ho) {
        const [z, src, ho] = await Promise.all([gunzip(req.z), gunzip(req.src), gunzip(req.ho)]);
        this.store(req, z, src, ho);
      } else {
        const [z, src] = await Promise.all([gunzip(req.z), gunzip(req.src)]);
        this.store(req, z, src, null);
      }
      const seed = this.seeds.get(req.key) as { seed: number; noBathy: boolean };
      const g = this.grids.get(req.key) as { meta: TerrainMeta; grid: TerrainGrid; hs: Float32Array };
      const stats: TerrainStats = { key: req.key, nx: g.grid.nx, ny: g.grid.ny, seed: seed.seed, noBathy: seed.noBathy };
      const coPayload = req.wantPayload !== false;
      const payload: TerrainPayload = {
        ...stats,
        dx: g.grid.dx,
        E0: g.grid.E0,
        N0: g.grid.N0,
        // Bản sao: worker giữ lưới gốc, luồng chính dựng lưới/texture/probe.
        // `wantPayload:false` → mảng rỗng (xem ghi chú trong LoadTerrainRequest).
        z: coPayload ? g.grid.Z.slice() : new Float32Array(0),
        src: coPayload ? g.grid.SRC.slice() : new Uint8Array(0),
        ho: coPayload ? g.grid.HO.slice() : new Uint8Array(0),
        hs: coPayload ? g.hs.slice() : new Float32Array(0),
        seedZ: g.grid.Z[seed.seed] as number,
        zmin: req.meta.zmin,
        zmax: req.meta.zmax,
      };
      return { type: 'loaded', id: req.id, stats, payload };
    } catch (e) {
      return { type: 'error', id: req.id, message: String(e) };
    }
  }

  private store(req: LoadTerrainRequest, z: Uint8Array, src: Uint8Array, ho: Uint8Array | null): void {
    const grid = decodeTerrain(req.meta, z, src, ho);
    const hs = hillshade(grid.Z, grid.nx, grid.ny, grid.dx, req.hsAz ?? 315, req.hsAlt ?? 45);
    this.grids.set(req.key, { meta: req.meta, grid, hs });
    this.seeds.set(req.key, findSeed(grid.Z, grid.SRC, grid.HO));
    this.reuse.set(req.key, { mask: new Uint8Array(grid.nx * grid.ny), queue: new Int32Array(grid.nx * grid.ny) });
  }

  /** Loang nước đồng bộ (đã giải mã). */
  flood(req: FloodRequest): EngineResponse {
    const g = this.grids.get(req.key);
    const seed = this.seeds.get(req.key);
    const reuse = this.reuse.get(req.key);
    if (!g || !seed || !reuse) return { type: 'error', id: req.id, message: `Chưa nạp địa hình ${req.key}` };
    if (!this.markLatest('flood', req.id)) return { type: 'superseded', id: req.id };
    const r: FloodResult = floodFill(g.grid, req.z0, req.caoTrinhTran, seed, reuse);
    this.setWaterLevel(req.key, req.z0);
    let tex: Uint8ClampedArray | undefined;
    if (req.wantTex && req.stops) {
      const Z = g.grid.Z;
      const N = g.grid.nx * g.grid.ny;
      tex = new Uint8ClampedArray(N * 4);
      for (let i = 0; i < N; i++) {
        const o = i * 4;
        if (!r.mask[i]) {
          tex[o + 3] = 0;
          continue;
        }
        const k = waterColor(req.z0 - (Z[i] as number), req.stops);
        tex[o] = k[0];
        tex[o + 1] = k[1];
        tex[o + 2] = k[2];
        tex[o + 3] = k[3];
      }
    }
    return {
      type: 'flooded',
      id: req.id,
      key: req.key,
      z0: req.z0,
      cells: r.cells,
      F_km2: r.F_km2,
      W_tr_m3: r.W_tr_m3,
      // `mask` là mảng tái dùng của service (mặt cắt đọc nó) — phải gửi BẢN SAO, không transfer gốc.
      ...(req.wantMask ? { mask: r.mask.slice() } : {}),
      ...(tex ? { tex } : {}),
    };
  }

  /**
   * Giải nén + giải mã BIM, dựng hộp bao cấu kiện.
   * `gunzip` nhận diện magic header nên ăn được cả file `.bin.gz` lẫn byte đã giải nén
   * (như trong test Node, nơi `zlib` đã giải nén trước).
   */
  async loadBim(req: LoadBimRequest): Promise<EngineResponse> {
    try {
      const [b64, eb64] = await Promise.all([gunzip(req.b64), gunzip(req.eb64)]);
      const v = decodeBimVertices(b64, req.q, req.cz);
      const TE = decodeBimEntities(eb64);
      const meshes = splitMeshes(v, req.meshes);
      const boxes = entityBoxes(meshes, TE, req.entityCount);
      this.bim = { meshes, TE, boxes };
      // `v` (đỉnh đã giải mã) và một BẢN SAO của `TE` (cấu kiện mỗi tam giác) được gửi kèm để
      // luồng chính dựng BufferGeometry và tô cấu kiện mà không phải giải mã lại lần hai.
      // `splitMeshes` đã `slice()` từng khối nên service vẫn giữ bản gốc sau khi transfer.
      return { type: 'bim-loaded', id: req.id, meshes: meshes.length, entities: req.entityCount, boxes, vertices: v, TE: TE.slice() };
    } catch (e) {
      return { type: 'error', id: req.id, message: String(e) };
    }
  }

  /** Cắt mặt cắt BIM (kèm địa hình + nước của bộ đang xem nếu có). */
  cut(req: CutRequest): EngineResponse {
    const b = this.bim;
    if (!b) return { type: 'error', id: req.id, message: 'Chưa nạp mô hình BIM' };
    if (!this.markLatest('cut', req.id)) return { type: 'superseded', id: req.id };
    const cut = cutModel(b.meshes, (m) => !req.solo || m.mesh.g === req.solo, req.A, req.B, req.flip);
    if (!cut) return { type: 'error', id: req.id, message: 'A và B quá gần nhau' };
    const terrainKey = req.terrainKey ?? '';
    const g = this.grids.get(terrainKey);
    let ter: Array<{ s: number; z: number; wet: boolean }> = [];
    if (g) {
      const { meta, grid } = g;
      const Ec = meta.E0 + ((meta.nx - 1) * meta.dx) / 2;
      const Nc = meta.N0 - ((meta.ny - 1) * meta.dx) / 2;
      const zAt = (x: number, y: number): number => sampleAtEN(grid, x + Ec, y + Nc);
      const mask = this.reuse.get(terrainKey)?.mask;
      const wetAt = (x: number, y: number): boolean => {
        if (!mask) return false;
        const c = Math.round((x + Ec - grid.E0) / grid.dx);
        const r = Math.round((grid.N0 - (y + Nc)) / grid.dx);
        if (c < 0 || r < 0 || c >= grid.nx || r >= grid.ny) return false;
        return mask[r * grid.nx + c] === 1;
      };
      ter = sampleSectionTerrain(cut.A, cut.ux, cut.uy, cut.t0, cut.t1, zAt, wetAt);
    }
    const env = upperEnvelope(cut.polys, cut.t0, cut.t1, ter.length || 2);
    const wl = req.wl ?? this.wl.get(terrainKey) ?? 41.1;
    const water = ter.length ? floodSection(ter, env, wl) : null;
    return { type: 'cut', id: req.id, cut, ter, env, water };
  }

  /** Mặt cắt địa hình nhiều năm. */
  profile(req: ProfileRequest): EngineResponse {
    if (!this.markLatest('profile', req.id)) return { type: 'superseded', id: req.id };
    const grids = req.keys
      .map((k) => this.grids.get(k))
      .filter((x): x is { meta: TerrainMeta; grid: TerrainGrid; hs: Float32Array } => !!x)
      .map((x) => ({ id: x.meta.id, ten: x.meta.ten, grid: x.grid }));
    if (!grids.length) return { type: 'error', id: req.id, message: 'Chưa nạp địa hình nào' };
    const cur = this.grids.get(req.current);
    const mask = cur ? this.reuse.get(req.current)?.mask ?? null : null;
    const pf = sampleProfile(req.A, req.B, grids, req.current, req.colors, mask);
    return {
      type: 'profile',
      id: req.id,
      L: pf.L,
      n: pf.n,
      series: pf.series.map((s: ProfileSeries) => ({ id: s.id, ten: s.ten, z: s.z, cur: s.cur, color: s.color })),
      wet: pf.wet,
    };
  }
}
