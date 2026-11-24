/**
 * Bộ giải mã tài nguyên nhị phân phía client (không phụ thuộc thư viện).
 *
 * Ba định dạng, khớp đúng cách bản gốc mã hoá:
 *   DEM  : int16 little-endian, hai mặt phẳng byte (thấp N byte, rồi cao N byte),
 *          cộng dồn 16-bit theo từng HÀNG; Z = acc ? (acc−1)/100 + 10 : NaN
 *   Mặt nạ hồ : 1 bit/ô, bit cao trước
 *   BIM  : int16 lượng tử hoá, toạ độ thật = giá trị × q
 *
 * Tài nguyên nằm trong `public/twin-data/` và chỉ được tải lazy khi người dùng
 * thực sự vào không gian 3D / WebGIS — trang chủ không tải byte nào.
 */

export interface TerrainMeta {
  id: string;
  ten: string;
  nx: number;
  ny: number;
  dx: number;
  E0: number;
  N0: number;
  zmin: number;
  zmax: number;
  cao_trinh_tran: number;
  wl_bay: number | null;
}

/** Một dòng trong `index.json` — kèm nhóm (toàn hồ / thân đập) và danh sách tệp. */
export interface TerrainIndexEntry extends TerrainMeta {
  nhom?: string;
  crs?: string;
  bounds?: Array<[number, number]>;
  assets?: Record<string, string>;
  /** Cặp ảnh nền WebGIS đã nắn sang WGS84 (chỉ lưới 2023). */
  map?: {
    bounds: Array<[number, number]>;
    ghi?: string;
    anh?: string;
    cao?: string;
  } | null;
}

export interface TerrainIndex {
  terrains: TerrainIndexEntry[];
}

export interface DecodedTerrain {
  meta: TerrainMeta;
  /** Cao độ (m), NaN = không có số. */
  z: Float32Array;
  /** Mặt nạ lòng hồ: 1 = thuộc hồ. */
  mask: Uint8Array;
  /** Lớp phủ (0..255) — nguồn gốc ô. */
  src: Uint8Array | null;
}

export const TWIN_BASE = "/twin-data";
export const TERRAIN_BASE = `${TWIN_BASE}/terrain`;
export const BIM_BASE = `${TWIN_BASE}/bim`;

async function fetchBuf(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url, { cache: "force-cache" });
  if (!res.ok) throw new Error(`Không tải được ${url} (HTTP ${res.status})`);
  return res.arrayBuffer();
}

/** Chuẩn hoá id để an toàn trên hệ tệp. */
export function safeId(id: string): string {
  return id.replace(/[^A-Za-z0-9_-]/g, "_");
}

/** URL ảnh trực giao (màu thực tế) của một lưới địa hình. */
export function orthoUrl(meta: Pick<TerrainMeta, "id">): string {
  return `${TERRAIN_BASE}/${safeId(meta.id)}.rgb.jpg`;
}

/* ---------------------------------- DEM ---------------------------------- */

/** Giải mã DEM theo đúng thuật toán `decodeTerrain` của bản gốc. */
export function decodeDem(buf: ArrayBuffer, nx: number, ny: number): Float32Array {
  const N = nx * ny;
  const b = new Uint8Array(buf);
  if (b.length !== N * 2) throw new Error(`DEM sai kích thước: ${b.length} ≠ ${N * 2}`);
  const Z = new Float32Array(N);
  for (let r = 0; r < ny; r++) {
    let acc = 0;
    const base = r * nx;
    for (let c = 0; c < nx; c++) {
      const i = base + c;
      let d = b[i] | (b[N + i] << 8);
      if (d > 32767) d -= 65536;
      acc = (acc + d) & 65535;
      Z[i] = acc ? (acc - 1) / 100 + 10 : Number.NaN;
    }
  }
  return Z;
}

/** Giải mã mặt nạ 1 bit/ô. */
export function decodeMask(buf: ArrayBuffer, N: number): Uint8Array {
  const b = new Uint8Array(buf);
  const out = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    out[i] = (b[i >> 3] >> (7 - (i & 7))) & 1;
  }
  return out;
}

/* ------------------------------- Danh mục -------------------------------- */

let _index: TerrainIndex | null = null;
let _indexPromise: Promise<TerrainIndex> | null = null;

/** Tải danh mục 4 lưới địa hình (một lần cho mỗi tiến trình trình duyệt). */
export async function loadTerrainIndex(): Promise<TerrainIndex> {
  if (_index) return _index;
  if (!_indexPromise) {
    _indexPromise = fetch(`${TERRAIN_BASE}/index.json`, { cache: "force-cache" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Không tải được danh mục địa hình");
        const idx = (await res.json()) as TerrainIndex;
        _index = idx;
        return idx;
      })
      .finally(() => {
        _indexPromise = null;
      });
  }
  return _indexPromise;
}

/** Tìm một lưới theo id (mặc định trả lưới đầu tiên). */
export async function terrainMeta(id: string): Promise<TerrainIndexEntry> {
  const idx = await loadTerrainIndex();
  const found = idx.terrains.find((t) => t.id === id);
  if (found) return found;
  const first = idx.terrains[0];
  if (!first) throw new Error("Danh mục địa hình rỗng");
  return first;
}

/* -------------------------------- Tải lưới ------------------------------- */

const _cache = new Map<string, Promise<DecodedTerrain>>();

/** Tải và giải mã một lưới địa hình (có cache theo id). */
export async function loadTerrain(meta: TerrainMeta): Promise<DecodedTerrain> {
  const id = safeId(meta.id);
  const hit = _cache.get(id);
  if (hit) return hit;
  const job = (async () => {
    const [zBuf, hoBuf, srcBuf] = await Promise.all([
      fetchBuf(`${TERRAIN_BASE}/${id}.z.i16le.bin`),
      fetchBuf(`${TERRAIN_BASE}/${id}.ho.bin`),
      fetchBuf(`${TERRAIN_BASE}/${id}.src.u8.bin`),
    ]);
    return {
      meta,
      z: decodeDem(zBuf, meta.nx, meta.ny),
      mask: decodeMask(hoBuf, meta.nx * meta.ny),
      src: new Uint8Array(srcBuf),
    };
  })();
  _cache.set(id, job);
  // Nếu tải lỗi thì bỏ khỏi cache để lần sau có thể thử lại.
  job.catch(() => _cache.delete(id));
  return job;
}

/** Tải lưới theo id của danh mục. */
export async function loadTerrainById(id: string): Promise<DecodedTerrain> {
  return loadTerrain(await terrainMeta(id));
}

/* --------------------------------- Hình học ------------------------------ */

/** Đọc cao độ tại toạ độ VN-2000 (null nếu ngoài lưới / không có số). */
export function zAt(meta: TerrainMeta, z: Float32Array, east: number, north: number): number | null {
  const col = Math.round((east - meta.E0) / meta.dx);
  const row = Math.round((meta.N0 - north) / meta.dx);
  if (col < 0 || col >= meta.nx || row < 0 || row >= meta.ny) return null;
  const v = z[row * meta.nx + col];
  return Number.isNaN(v) ? null : v;
}

/** Bốn góc lưới trong hệ VN-2000 (thứ tự: TN, ĐN, ĐB, TB). */
export function terrainCorners(meta: TerrainMeta): Array<{ east: number; north: number }> {
  const E1 = meta.E0 + (meta.nx - 1) * meta.dx;
  const N1 = meta.N0 - (meta.ny - 1) * meta.dx;
  return [
    { east: meta.E0, north: meta.N0 },
    { east: E1, north: meta.N0 },
    { east: E1, north: N1 },
    { east: meta.E0, north: N1 },
  ];
}

/* ---------------------------------- BIM ---------------------------------- */

export interface BimMeshMeta {
  g: string;
  m: string;
  c: [number, number, number];
  t: number;
  /** Offset đỉnh trong mảng chung. */
  o: number;
  /** Số đỉnh. */
  n: number;
}

export interface BimData {
  /** Toạ độ gốc trong VN-2000 (E, N, Z). */
  C: [number, number, number];
  q: number;
  nv: number;
  meshes: BimMeshMeta[];
  nhom: Record<string, string>;
  nguon: string;
  /** Số liệu kiểm kê của mô hình Revit. */
  counts?: { meshes?: number; elements?: number; vertices?: number; triangles?: number };
  /** Danh sách cấu kiện gốc (nhóm, họ, tên, …). */
  els?: unknown[];
  /** Tim tràn: mỗi bộ 4 số (x1,y1,x2,y2) + cao độ ở phần tử thứ 5. */
  flow?: { st: number[][]; nguong: number; B: number; m: number; z_nguong: number };
}

export async function loadBim(): Promise<{ data: BimData; positions: Int16Array }> {
  const meta = await fetch(`${BIM_BASE}/meta.json`, { cache: "force-cache" });
  if (!meta.ok) throw new Error("Không tải được metadata BIM");
  const data = (await meta.json()) as BimData;
  const buf = await fetchBuf(`${BIM_BASE}/Tong_the_CT.mesh.i16le.bin`);
  return { data, positions: new Int16Array(buf) };
}
