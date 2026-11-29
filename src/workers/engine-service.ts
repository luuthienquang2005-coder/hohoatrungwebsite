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
import { decodeTerrain, findSeed, floodFill, sampleAtEN, sampleProfile, type ProfileSeries } from '../engine/terrain.ts';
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

export type EngineResponse =
  | { type: 'loaded'; id: number; stats: TerrainStats }
  | { type: 'flooded'; id: number; key: string; z0: number; cells: number; F_km2: number; W_tr_m3: number; mask?: Uint8Array }
  | { type: 'bim-loaded'; id: number; meshes: number; entities: number; boxes: Float32Array }
  | { type: 'cut'; id: number; cut: CutResult; ter: Array<{ s: number; z: number; wet: boolean }>; env: Float32Array; water: { bot: Float32Array; wet: Uint8Array } | null }
  | { type: 'profile'; id: number; L: number; n: number; series: Array<{ id: string; ten: string; z: Float32Array; cur: boolean; color: string }>; wet: Uint8Array }
  | { type: 'superseded'; id: number }
  | { type: 'error'; id: number; message: string };

/** Lớp giữ trạng thái; mỗi loại yêu cầu có "số mới nhất" để bỏ kết quả cũ. */
export class EngineService {
  private grids = new Map<string, { meta: TerrainMeta; grid: TerrainGrid }>();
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
      const g = this.grids.get(req.key) as { meta: TerrainMeta; grid: TerrainGrid };
      return { type: 'loaded', id: req.id, stats: { key: req.key, nx: g.grid.nx, ny: g.grid.ny, seed: seed.seed, noBathy: seed.noBathy } };
    } catch (e) {
      return { type: 'error', id: req.id, message: String(e) };
    }
  }

  private store(req: LoadTerrainRequest, z: Uint8Array, src: Uint8Array, ho: Uint8Array | null): void {
    const grid = decodeTerrain(req.meta, z, src, ho);
    this.grids.set(req.key, { meta: req.meta, grid });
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
    return { type: 'flooded', id: req.id, key: req.key, z0: req.z0, cells: r.cells, F_km2: r.F_km2, W_tr_m3: r.W_tr_m3, ...(req.wantMask ? { mask: r.mask } : {}) };
  }

  /** Giải mã BIM + hộp bao cấu kiện. */
  loadBim(req: LoadBimRequest): EngineResponse {
    try {
      const v = decodeBimVertices(req.b64, req.q, req.cz);
      const TE = decodeBimEntities(req.eb64);
      const meshes = splitMeshes(v, req.meshes);
      const boxes = entityBoxes(meshes, TE, req.entityCount);
      this.bim = { meshes, TE, boxes };
      return { type: 'bim-loaded', id: req.id, meshes: meshes.length, entities: req.entityCount, boxes };
    } catch (e) {
      return { type: 'error', id: req.id, message: String(e) };
    }
  }

  /** Cắt mặt cắt BIM (kèm địa hình + nước của bộ đang xem nếu có). */
  cut(req: CutRequest, terrainKey = ''): EngineResponse {
    const b = this.bim;
    if (!b) return { type: 'error', id: req.id, message: 'Chưa nạp mô hình BIM' };
    if (!this.markLatest('cut', req.id)) return { type: 'superseded', id: req.id };
    const cut = cutModel(b.meshes, (m) => !req.solo || m.mesh.g === req.solo, req.A, req.B, req.flip);
    if (!cut) return { type: 'error', id: req.id, message: 'A và B quá gần nhau' };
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
    const wl = this.wl.get(terrainKey) ?? 41.1;
    const water = ter.length ? floodSection(ter, env, wl) : null;
    return { type: 'cut', id: req.id, cut, ter, env, water };
  }

  /** Mặt cắt địa hình nhiều năm. */
  profile(req: ProfileRequest): EngineResponse {
    if (!this.markLatest('profile', req.id)) return { type: 'superseded', id: req.id };
    const grids = req.keys
      .map((k) => this.grids.get(k))
      .filter((x): x is { meta: TerrainMeta; grid: TerrainGrid } => !!x)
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
