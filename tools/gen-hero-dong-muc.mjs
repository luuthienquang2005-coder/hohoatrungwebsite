#!/usr/bin/env node
/**
 * gen-hero-dong-muc.mjs — sinh hình học trang Giới thiệu từ DEM 2026 (lúc build).
 *
 * Nguồn: `public/data/terrain/2026/{z,src,ho}.bin.gz` + siêu dữ liệu `content/dia-hinh.json`.
 * Thuật toán: giải mã bằng `src/engine/terrain.ts` (đã đối chiếu golden), rồi
 *   - đường đồng mức: marching squares trên lưới DEM, nối đoạn thành tuyến, thu gọn Douglas–Peucker;
 *   - vùng nước: `floodFill()` NGUYÊN VĂN của bản gốc (cùng hàm trang Địa hình 3D dùng), lấy biên ô
 *     ướt bằng marching squares trên mặt nạ — nên vùng ngập vẽ ra trùng đúng F đã tính.
 *
 * Kết quả: `src/assets/dong-muc-2026.json` — SVG path data gọn, nhúng thẳng vào bundle nên bản
 * offline 1 file vẫn có. Đây là HÌNH HỌC suy ra từ DEM, không phải số liệu hiển thị (CLAUDE.md §1.1).
 *
 * Chạy: node tools/gen-hero-dong-muc.mjs [--check]
 *   --check  chỉ so kết quả sinh với file đang có (dùng trong test), không ghi.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'src', 'assets', 'dong-muc-2026.json');
const CHECK = process.argv.includes('--check');

const engine = await import(pathToFileURL(path.join(ROOT, 'src', 'engine', 'terrain.ts')).href);

const diaHinh = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'dia-hinh.json'), 'utf8'));
const meta = diaHinh.bo.find((b) => b.id === '2026');
if (!meta) throw new Error('Không có bộ địa hình 2026 trong content/dia-hinh.json');

/** Cao trình lấy từ sổ đăng ký mốc (`content/cao-trinh.json`) — không gõ lại số ở đây. */
const caoTrinh = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'cao-trinh.json'), 'utf8'));
const moc = (khoa) => {
  const m = caoTrinh.moc.find((x) => x.khoa === khoa);
  if (!m) throw new Error(`Thiếu mốc "${khoa}" trong content/cao-trinh.json`);
  return m.z;
};

const dir = path.join(ROOT, 'public', 'data', 'terrain', '2026');
const gunzip = (name) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(dir, name))));
const grid = engine.decodeTerrain(meta, gunzip('z.bin.gz'), gunzip('src.bin.gz'), gunzip('ho.bin.gz'));

/** Mức đồng mức (m) — bước 2 m từ cao trình đáy trong sổ mốc tới trên MNDGC một nấc. */
const MUC_DONG_MUC = [];
for (let z = moc('day'); z <= moc('mndgc'); z += 2) MUC_DONG_MUC.push(Math.round(z * 100) / 100);

/**
 * Các mức nước của khoảnh khắc nước dâng — CHỈ những mức đã đăng ký trong
 * `content/cao-trinh.json`: MNC 26,50 → mực nước lúc bay 37,15 → MNDBT 41,10.
 * Không chọn mức "cho đẹp": mỗi vùng nước vẽ ra đều là kết quả `floodFill()` của bản gốc.
 */
const NUOC_MOC = ['mnc', 'muc_nuoc_luc_bay', 'mndbt'];

/* ---------------- khung vẽ: hộp bao lòng hồ (vùng nối thông nhau dưới +44 m) ---------------- */
/*
 * Dùng `floodFill()` của bản gốc ở mức 44 m (cao hơn MNDGC 43,26) để lấy đúng lòng hồ nối
 * thông nhau, rồi lồng thêm 6 ô. Việc này chỉ CHỌN KHUNG VẼ — không đổi số liệu hay phép toán:
 * giúp bỏ khối đồi núi ở rìa phải lưới, giữ lại đúng lòng hồ cần thể hiện.
 */
const basin = engine.floodFill(grid, 44, meta.cao_trinh_tran).mask;
let c0 = Infinity;
let c1 = -Infinity;
let r0 = Infinity;
let r1 = -Infinity;
for (let r = 0; r < grid.ny; r++) {
  for (let c = 0; c < grid.nx; c++) {
    if (!basin[r * grid.nx + c]) continue;
    if (c < c0) c0 = c;
    if (c > c1) c1 = c;
    if (r < r0) r0 = r;
    if (r > r1) r1 = r;
  }
}
const PAD = 3;
c0 = Math.max(0, c0 - PAD);
c1 = Math.min(grid.nx - 1, c1 + PAD);
r0 = Math.max(0, r0 - PAD);
r1 = Math.min(grid.ny - 1, r1 + PAD);
const VB_W = 760;
const scale = VB_W / (c1 - c0);
const VB_H = Math.round((r1 - r0) * scale);

/** Toạ độ lưới (cột, hàng) → toạ độ SVG (bắc lên trên). */
const sx = (c) => (c - c0) * scale;
const sy = (r) => (r - r0) * scale;

/* ---------------- marching squares ---------------- */
/**
 * Các đoạn `[ [x1,y1], [x2,y2] ]` (toạ độ lưới) của đường đẳng trị `level`.
 * `inside(v)` cho biết một giá trị ô có thuộc vùng hay không — dùng cho DEM (`v >= level`) lẫn mặt nạ.
 */
function segments(level, inside) {
  const segs = [];
  const interp = (ca, ra, za, cb, rb, zb) => {
    const t = za === zb ? 0.5 : (level - za) / (zb - za);
    return [ca + (cb - ca) * t, ra + (rb - ra) * t];
  };
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      const za = grid.Z[r * grid.nx + c];
      const zb = grid.Z[r * grid.nx + c + 1];
      const zc = grid.Z[(r + 1) * grid.nx + c + 1];
      const zd = grid.Z[(r + 1) * grid.nx + c];
      if (za !== za || zb !== zb || zc !== zc || zd !== zd) continue;
      const ia = inside(za) ? 1 : 0;
      const ib = inside(zb) ? 1 : 0;
      const ic = inside(zc) ? 1 : 0;
      const id = inside(zd) ? 1 : 0;
      const k = ia | (ib << 1) | (ic << 2) | (id << 3);
      if (k === 0 || k === 15) continue;
      const T = () => interp(c, r, za, c + 1, r, zb);
      const R = () => interp(c + 1, r, zb, c + 1, r + 1, zc);
      const B = () => interp(c + 1, r + 1, zc, c, r + 1, zd);
      const L = () => interp(c, r + 1, zd, c, r, za);
      switch (k) {
        case 1:
        case 14:
          segs.push([L(), T()]);
          break;
        case 2:
        case 13:
          segs.push([T(), R()]);
          break;
        case 3:
        case 12:
          segs.push([L(), R()]);
          break;
        case 4:
        case 11:
          segs.push([R(), B()]);
          break;
        case 6:
        case 9:
          segs.push([T(), B()]);
          break;
        case 7:
        case 8:
          segs.push([L(), B()]);
          break;
        case 5:
        case 10: {
          // Ô yên ngựa: chọn theo giá trị trung bình 4 góc (quy ước cố định, tất định).
          const avg = (za + zb + zc + zd) / 4;
          const mid = inside(avg) ? 1 : 0;
          if ((k === 5 && mid) || (k === 10 && !mid)) segs.push([L(), T()], [R(), B()]);
          else segs.push([L(), B()], [T(), R()]);
          break;
        }
        default:
          break;
      }
    }
  }
  return segs;
}

/** Biên mặt nạ nước 0/1 — midpoint của cạnh cắt. */
function maskSegments(mask) {
  const segs = [];
  const P = (i) => mask[i] === 1;
  for (let r = r0; r < r1; r++) {
    for (let c = c0; c < c1; c++) {
      const ia = P(r * grid.nx + c);
      const ib = P(r * grid.nx + c + 1);
      const ic = P((r + 1) * grid.nx + c + 1);
      const id = P((r + 1) * grid.nx + c);
      const k = (ia ? 1 : 0) | (ib ? 2 : 0) | (ic ? 4 : 0) | (id ? 8 : 0);
      if (k === 0 || k === 15) continue;
      const M = (a, b, ca, ra, cb, rb) => (a === b ? [(ca + cb) / 2, (ra + rb) / 2] : a ? [ca, ra] : [cb, rb]);
      const T = M(ia, ib, c, r, c + 1, r);
      const R = M(ib, ic, c + 1, r, c + 1, r + 1);
      const B = M(ic, id, c + 1, r + 1, c, r + 1);
      const L = M(id, ia, c, r + 1, c, r);
      if (k === 1 || k === 14) segs.push([L, T]);
      else if (k === 2 || k === 13) segs.push([T, R]);
      else if (k === 3 || k === 12) segs.push([L, R]);
      else if (k === 4 || k === 11) segs.push([R, B]);
      else if (k === 6 || k === 9) segs.push([T, B]);
      else if (k === 7 || k === 8) segs.push([L, B]);
      else segs.push([L, T], [R, B]);
    }
  }
  return segs;
}

/** Nối các đoạn rời thành tuyến liên tục. */
function chain(segs) {
  const KEY = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const map = new Map();
  segs.forEach((s, i) => {
    for (const p of s) {
      const k = KEY(p);
      const arr = map.get(k);
      if (arr) arr.push(i);
      else map.set(k, [i]);
    }
  });
  const used = new Uint8Array(segs.length);
  const lines = [];
  for (let s = 0; s < segs.length; s++) {
    if (used[s]) continue;
    used[s] = 1;
    const line = [segs[s][0], segs[s][1]];
    for (;;) {
      const end = line[line.length - 1];
      const cand = (map.get(KEY(end)) || []).find((i) => !used[i]);
      if (cand == null) break;
      used[cand] = 1;
      const seg = segs[cand];
      line.push(KEY(seg[0]) === KEY(end) ? seg[1] : seg[0]);
    }
    for (;;) {
      const start = line[0];
      const cand = (map.get(KEY(start)) || []).find((i) => !used[i]);
      if (cand == null) break;
      used[cand] = 1;
      const seg = segs[cand];
      line.unshift(KEY(seg[0]) === KEY(start) ? seg[1] : seg[0]);
    }
    lines.push(line);
  }
  return lines;
}

/** Douglas–Peucker trên toạ độ lưới (đơn vị ô). */
function simplify(pts, tol) {
  if (pts.length <= 2) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = 1;
  keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const A = pts[a];
    const B = pts[b];
    const dx = B[0] - A[0];
    const dy = B[1] - A[1];
    const len = Math.hypot(dx, dy);
    let best = -1;
    let bestD = tol;
    for (let i = a + 1; i < b; i++) {
      const P = pts[i];
      const d = len === 0 ? Math.hypot(P[0] - A[0], P[1] - A[1]) : Math.abs(dy * P[0] - dx * P[1] + B[0] * A[1] - B[1] * A[0]) / len;
      if (d > bestD) {
        bestD = d;
        best = i;
      }
    }
    if (best >= 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/**
 * Tuyến → chuỗi lệnh SVG. Ở pixel, toạ độ làm tròn 1 số lẻ; bỏ tuyến ngắn hơn `minLen` px
 * (vụn nhiễu từ ô NaN ở rìa lưới) để giữ file gọn mà không mất hình dạng.
 */
function toPath(lines, close, { tol = 3, minLen = 12 } = {}) {
  const f = (v) => (Math.round(v * 10) / 10).toString();
  const parts = [];
  for (const line of lines) {
    const pts = simplify(line, tol / scale);
    if (pts.length < 2) continue;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * scale;
    if (len < minLen) continue;
    const d = [`M${f(sx(pts[0][0]))} ${f(sy(pts[0][1]))}`];
    for (let i = 1; i < pts.length; i++) d.push(`L${f(sx(pts[i][0]))} ${f(sy(pts[i][1]))}`);
    if (close) d.push('Z');
    parts.push(d.join(''));
  }
  return parts.join('');
}

/* ---------------- sinh dữ liệu ---------------- */
const dongMuc = MUC_DONG_MUC.map((z) => ({ z, d: toPath(chain(segments(z, (v) => v >= z)), false) })).filter((x) => x.d);

const nuoc = NUOC_MOC.map((khoa) => {
  const m = caoTrinh.moc.find((x) => x.khoa === khoa);
  if (!m) throw new Error(`Thiếu mốc "${khoa}" trong content/cao-trinh.json`);
  const z = m.z;
  const r = engine.floodFill(grid, z, meta.cao_trinh_tran);
  return {
    z,
    // Ký hiệu viết hoa (MNC, MNDBT) dùng làm nhãn ngắn; "wl_bay" thì dùng tên đầy đủ.
    nhan: /^[A-Z]{2,}$/.test(m.ky_hieu) ? m.ky_hieu : m.ten,
    ten: m.ten,
    d: toPath(chain(maskSegments(r.mask)), true),
    F_km2: r.F_km2,
    W_tr_m3: r.W_tr_m3,
  };
}).filter((x) => x.d);

/** Hạt giống loang (điểm sâu nhất có đo sâu) — gốc của hiệu ứng vẽ dần. */
const seed = engine.findSeed(grid.Z, grid.SRC, grid.HO);

const out = {
  _ghi_chu:
    'Sinh bởi tools/gen-hero-dong-muc.mjs từ DEM 2026 (marching squares + Douglas–Peucker; vùng nước do floodFill() của bản gốc). KHÔNG sửa tay. Hình học suy ra từ dữ liệu, không phải số liệu hiển thị.',
  bo: '2026',
  z_bin_sha256: meta.z.sha256,
  viewbox: { w: VB_W, h: VB_H },
  goc: { E: meta.E0 + c0 * meta.dx, N: meta.N0 - r0 * meta.dx },
  ty_le_m_px: meta.dx / scale,
  diem_sau: [Math.round(sx(seed.seed % grid.nx) * 10) / 10, Math.round(sy(Math.floor(seed.seed / grid.nx)) * 10) / 10],
  dong_muc: dongMuc,
  nuoc,
};

const text = JSON.stringify(out) + '\n';
if (CHECK) {
  if (!fs.existsSync(OUT)) throw new Error('Thiếu src/assets/dong-muc-2026.json');
  if (fs.readFileSync(OUT, 'utf8') !== text) throw new Error('src/assets/dong-muc-2026.json lệch so với DEM 2026 — chạy lại `npm run gen:hero`');
  console.log('gen-hero-dong-muc: khớp');
} else {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, text);
  const kb = (Buffer.byteLength(text) / 1024).toFixed(1);
  console.log(`gen-hero-dong-muc: ${dongMuc.length} mức đồng mức, ${nuoc.length} mức nước, ${kb} KB → ${path.relative(ROOT, OUT)}`);
}
