#!/usr/bin/env node
/**
 * extract-legacy.mjs — Bóc tách 100% dữ liệu nhúng từ bản cập nhật mới nhất.
 *
 * Nguồn chân lý (theo CLAUDE.md v2 §2):
 *   1. website/HoaTrung-Twin_DiaHinh_update.html  → BẢN CHÍNH (đầy đủ nhất)
 *   2. website/HoaTrung-Twin_DiaHinh.html         → BẢN ĐỐI CHIẾU (sơ bộ)
 *
 * Trích xuất:
 *   - Khối JSON `<script id="core">`: địa hình UAV 2023/2025/2026 + DEM thân đập,
 *     BIM Revit 75 vật liệu / 1.172 cấu kiện / 693.495 đỉnh, ảnh trực giao, tim tràn.
 *   - Toàn bộ asset nhị phân nặng → public/twin-data/ (fetch lazy khi vào 3D/GIS).
 *   - Khối nội dung văn bản nhúng trong JS (GTI: vị trí, thông số hồ, hạng mục
 *     đầu mối) → data/legacy-ui-content.json.
 *   - Danh mục lớp WebGIS + preset trình xem 3D → data/legacy-viewer-inventory.json.
 *   - Nguyên văn động cơ HTSIM → src/lib/hydrology/legacy-engine.cjs (mốc đối chiếu).
 *   - data/baseline-data.json (bản sao nguyên trạng core, bỏ khoá nhị phân nặng).
 *
 * Nguyên tắc:
 *   - KHÔNG sửa, KHÔNG làm tròn, KHÔNG "sửa lỗi" bất kỳ số liệu nào của bản gốc.
 *   - Ghi checksum từng đầu ra để truy vết.
 *   - cms-content.json là bản đang hoạt động: chỉ tạo nếu chưa tồn tại.
 *
 * Chạy: node scripts/extract-legacy.mjs
 */

import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const WEBSITE = path.join(ROOT, "website");
const DATA_DIR = path.join(ROOT, "data");
/** Tài nguyên nặng — tải lazy khi vào 3D/GIS, không nhúng vào bundle trang chủ. */
const TWIN_DIR = path.join(ROOT, "public", "twin-data");

/** Bản cập nhật mới nhất là nguồn chân lý; bản sơ bộ chỉ để đối chiếu. */
const SOURCES = [
  { key: "update", file: "HoaTrung-Twin_DiaHinh_update.html", primary: true },
  { key: "prelim", file: "HoaTrung-Twin_DiaHinh.html", primary: false },
];

const sha = (buf) => createHash("sha256").update(buf).digest("hex");

function log(...a) {
  process.stdout.write(a.join(" ") + "\n");
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

/** Ghi file, trả về {path, bytes, sha256}. */
async function writeOut(file, data) {
  await ensureDir(path.dirname(file));
  await fs.writeFile(file, data);
  return {
    path: path.relative(ROOT, file).split(path.sep).join("/"),
    bytes: Buffer.byteLength(data),
    sha256: sha(Buffer.isBuffer(data) ? data : Buffer.from(data)),
  };
}

/** Trích khối `<script id="core" type="application/json">…</script>`. */
function extractCoreJson(html) {
  const re = /<script\s+id="core"\s+type="application\/json"\s*>([\s\S]*?)<\/script>/;
  const m = html.match(re);
  if (!m) throw new Error('Không tìm thấy khối <script id="core" type="application/json">');
  return m[1];
}

/**
 * Trích nguyên văn động cơ HTSIM.
 * Khối bắt đầu bằng comment "Digital Twin hồ chứa – động cơ điều tiết hồ".
 */
function extractEngine(html) {
  const re =
    /<script>(?:\/\* Digital Twin hồ chứa[\s\S]*?)var HTSIM=\(function\(\)\{[\s\S]*?\}\)\(\);\s*(?:if\s*\(typeof module!=='undefined'\)\s*module\.exports=HTSIM;\s*)?<\/script>/;
  const m = html.match(re);
  if (!m) throw new Error("Không tìm thấy động cơ HTSIM nguyên văn");
  return m[0];
}

function engineBody(scriptTag) {
  return scriptTag.replace(/^<script>/, "").replace(/<\/script>\s*$/, "");
}

function gunzipB64(b64) {
  return zlib.gunzipSync(Buffer.from(b64, "base64"));
}

/**
 * Cắt một biểu thức object literal cân bằng ngoặc, tôn trọng chuỗi.
 * Dùng để lấy `var GTI={…}` ra khỏi JS mà không cần parse cả file.
 */
function sliceBalanced(src, startIdx) {
  let depth = 0;
  let quote = null;
  let esc = false;
  let started = false;
  for (let i = startIdx; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      quote = c;
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      const nl = src.indexOf("\n", i);
      i = nl < 0 ? src.length : nl;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 1;
      continue;
    }
    if (c === "{") {
      depth++;
      started = true;
      continue;
    }
    if (c === "}") {
      depth--;
      if (started && depth === 0) return src.slice(startIdx, i + 1);
    }
  }
  return null;
}

/** Lấy `var NAME={...}` từ JS rồi evaluate an toàn trong sandbox tối giản. */
function extractJsObject(js, name) {
  const re = new RegExp(`var\\s+${name}\\s*=\\s*\\{`);
  const m = re.exec(js);
  if (!m) return null;
  const start = js.indexOf("{", m.index);
  const literal = sliceBalanced(js, start);
  if (!literal) return null;
  try {
    // Nội dung do tác giả dự án viết; không chứa lời gọi hàm trong GTI.
    const value = new Function(`"use strict"; return (${literal});`)();
    return { literal, value };
  } catch (e) {
    return { literal, value: null, error: String(e) };
  }
}

/**
 * Bóc danh mục lớp WebGIS từ mảng `LY=[ … ]` trong JS.
 * Chỉ lấy metadata tĩnh (tên, độ tin cậy, công khai, mặc định bật) — hình học
 * được dựng từ DEM lúc chạy nên không có trong mảng.
 */
function extractGisLayers(js) {
  const i = js.search(/(?:var\s+)?LY\s*=\s*\[/);
  if (i < 0) return [];
  const arrStart = js.indexOf("[", i);
  // Quét tới dấu ] cân bằng.
  let depth = 0;
  let quote = null;
  let esc = false;
  let end = -1;
  for (let k = arrStart; k < js.length; k++) {
    const c = js[k];
    if (quote) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"' || c === "`") {
      quote = c;
      continue;
    }
    if (c === "[") depth++;
    else if (c === "]") {
      depth--;
      if (depth === 0) {
        end = k;
        break;
      }
    }
  }
  if (end < 0) return [];
  const body = js.slice(arrStart + 1, end);

  /**
   * Mỗi mục có thứ tự khoá cố định trong bản gốc:
   *   {h:'…'} hoặc {n:'…',s:'…',c:'…',on:bool,l:…,t:'…'} (l có thể chứa hàm lồng).
   * Bám theo trường đầu để không bị lạc trong code lồng nhau.
   */
  const entries = [];
  const re = /\{\s*(?:h\s*:\s*(['"])((?:(?!\1).)*)\1|n\s*:\s*(['"])((?:(?!\3).)*)\3\s*,\s*s\s*:\s*(['"])((?:(?!\5).)*)\5\s*,\s*c\s*:\s*(['"])((?:(?!\7).)*)\7((?:\s*,\s*on\s*:\s*(?:true|false))?))/g;
  let m;
  while ((m = re.exec(body))) {
    if (m[2] !== undefined) {
      entries.push({ type: "header", label: m[2] });
    } else {
      entries.push({
        type: "layer",
        name: m[4],
        truth: m[6],
        access: m[8],
        defaultOn: /on\s*:\s*true/.test(m[9] || ""),
      });
    }
  }
  return entries;
}

/** Bóc các preset camera / ánh sáng / chế độ mặt cắt được đặt tên trong JS. */
/** Bóc các preset camera / ánh sáng / chế độ mặt cắt được đặt tên trong HTML + JS. */
function extractViewerPresets(js, html) {
  const presets = { cameras: [], lighting: [], sections: [], viewModes: [], cameraGrid: [], flood: [] };
  // Nhãn điều khiển nằm trong DOM (nút/option), không chỉ trong JS.
  const text = html
    .slice(html.indexOf("<body"))
    .replace(/<script[\s\S]*?<\/script>/g, " ")
    .replace(/<[^>]+>/g, "|")
    .replace(/\s+/g, " ");

  const between = (startMarker, endMarker) => {
    const a = text.indexOf(startMarker);
    if (a < 0) return "";
    const b = text.indexOf(endMarker, a + startMarker.length);
    return b < 0 ? text.slice(a, a + 400) : text.slice(a + startMarker.length, b);
  };
  const split = (s) =>
    s
      .split("|")
      .map((x) => x.trim())
      .filter((x) => x && x.length < 60);

  // "Đến nhanh: Toàn hồ Đập đất Cống + tháp van Tràn xả lũ Kênh hạ lưu Nhà quản lý"
  presets.cameras = split(between("Đến nhanh", "Mặt cắt ngang đập"))
    .filter((x) => x.length > 2 && !/^[:✂▸▶■]+$/.test(x))
    .slice(0, 8);
  // "Trình chiếu Sáng sớm Ban ngày Hoàng hôn Đêm"
  presets.lighting = split(between("Trình chiếu", "Chụp ảnh")).slice(0, 6);
  // Năm chế độ mặt cắt
  const secBlock = between("Tổng thể công trình", "Lý trình");
  presets.sections = ["Tổng thể", ...split(secBlock)].filter(
    (x, i, a) => x.length > 2 && a.indexOf(x) === i,
  );
  // Lưới camera
  presets.cameraGrid = ["2×2", "3×3"].filter((g) => text.includes(g.replace("×", "×")) || html.includes(g));
  // Diễn biến lũ
  presets.flood = ["P=1%", "P=0,2%", "PMF"].filter((f) => text.includes(f));
  // Chế độ đa chiều
  for (const key of ["X-Ray", "Xray", "Song song", "Ghép bản đồ", "Đa chiều", "chia đôi", "xuyên thấu"]) {
    if (html.includes(key)) presets.viewModes.push(key);
  }
  return presets;
}

function decodeDem(buf, nx, ny) {
  const N = nx * ny;
  if (buf.length !== N * 2) {
    throw new Error(`Kích thước DEM không khớp: ${buf.length} ≠ ${N * 2} (nx=${nx}, ny=${ny})`);
  }
  const Z = new Float32Array(N);
  for (let r = 0; r < ny; r++) {
    let acc = 0;
    const base = r * nx;
    for (let c = 0; c < nx; c++) {
      const i = base + c;
      let d = buf[i] | (buf[N + i] << 8);
      if (d > 32767) d -= 65536;
      acc = (acc + d) & 65535;
      Z[i] = acc ? (acc - 1) / 100 + 10 : Number.NaN;
    }
  }
  return Z;
}

function zStats(Z) {
  let min = Infinity;
  let max = -Infinity;
  let n = 0;
  for (let i = 0; i < Z.length; i++) {
    const z = Z[i];
    if (z !== z) continue;
    n++;
    if (z < min) min = z;
    if (z > max) max = z;
  }
  return { n, zmin: min, zmax: max };
}

function countMaskBits(mask, N) {
  let on = 0;
  for (let i = 0; i < N; i++) {
    if ((mask[i >> 3] >> (7 - (i & 7))) & 1) on++;
  }
  return on;
}

function diffKeys(a, b) {
  const keys = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]);
  const diff = [];
  for (const k of keys) {
    if (JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])) diff.push(k);
  }
  return diff;
}

async function main() {
  log("=== HT-HydroTwin · Bóc tách dữ liệu gốc (Đợt 1) ===");
  log(`  Nguồn chân lý: website/${SOURCES[0].file}`);

  await ensureDir(DATA_DIR);
  await ensureDir(TWIN_DIR);

  // ---------- 1. Đọc và phân tích các bản ----------
  const parsed = [];
  for (const src of SOURCES) {
    const abs = path.join(WEBSITE, src.file);
    let html;
    try {
      html = await fs.readFile(abs, "utf8");
    } catch {
      log(`  ! Không thấy ${src.file} — bỏ qua bản này`);
      continue;
    }
    const coreRaw = extractCoreJson(html);
    const core = JSON.parse(coreRaw);
    const engineTag = extractEngine(html);
    /**
     * Khối JS ứng dụng: bản cập nhật có 5–6 thẻ <script> (Leaflet, three.js,
     * khối core JSON, động cơ HTSIM, ứng dụng). Chọn đúng khối ứng dụng bằng
     * dấu hiệu nội dung, KHÔNG theo độ dài (khối core JSON dài nhất ~8,6 MB).
     */
    const scriptBodies = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)]
      .filter((m) => !/type\s*=\s*["']application\/json["']/.test(m[1] || ""))
      .map((m) => m[2]);
    const appJs =
      scriptBodies.find((b) => b.includes("var GTI=") || b.includes("var LY=")) ??
      scriptBodies.reduce((a, b) => (b.length > a.length ? b : a), "");
    parsed.push({
      ...src,
      abs,
      html,
      coreRaw,
      core,
      engineTag,
      appJs,
      htmlSha: sha(Buffer.from(html, "utf8")),
      coreSha: sha(Buffer.from(coreRaw, "utf8")),
      engineSha: sha(Buffer.from(engineTag, "utf8")),
      size: Buffer.byteLength(html, "utf8"),
    });
    log(`  · ${src.file}  (${(parsed.at(-1).size / 1e6).toFixed(2)} MB)`);
  }

  if (!parsed.length || parsed[0].key !== "update") {
    throw new Error(
      `Thiếu nguồn chân lý website/${SOURCES[0].file}. Hãy kiểm tra lại thư mục website/.`,
    );
  }

  const primary = parsed[0];
  const secondary = parsed[1] ?? null;
  const C = primary.core;
  log(`\n  → Bản chính: ${primary.file} (${Object.keys(C).length} khoá)`);
  if (secondary) {
    log(`  → Bản phụ  : ${secondary.file} (${Object.keys(secondary.core).length} khoá)`);
  }

  // ---------- 2. Động cơ HTSIM ----------
  const engineBodyText = engineBody(primary.engineTag);
  const engineOut = await writeOut(
    path.join(ROOT, "src", "lib", "hydrology", "legacy-engine.cjs"),
    `/* NGUYÊN VĂN động cơ điều tiết hồ bóc từ ${primary.file} — KHÔNG SỬA.\n` +
      ` * Dùng làm mốc đối chiếu 1:1 cho hydrology.test.ts.\n` +
      ` * sha256(file gốc) = ${primary.htmlSha}\n * sha256(khối script) = ${primary.engineSha} */\n` +
      engineBodyText +
      "\n",
  );
  log(`\n  ✓ Động cơ HTSIM → ${engineOut.path} (${engineOut.bytes} B)`);

  // ---------- 3. Địa hình (4 lưới: 2023, 2025, 2026, dap2026) ----------
  const terrainsOut = [];
  const terrainDir = path.join(TWIN_DIR, "terrain");

  for (const t of C.terrains ?? []) {
    const nx = t.nx;
    const ny = t.ny;
    const N = nx * ny;

    const zBuf = gunzipB64(t.z);
    const srcBuf = gunzipB64(t.src);
    const hoBuf = t.ho ? gunzipB64(t.ho) : null;
    const rgbBuf = Buffer.from(t.rgb, "base64");

    const Z = decodeDem(zBuf, nx, ny);
    const st = zStats(Z);
    const statsOk = Math.abs(st.zmin - t.zmin) < 0.02 && Math.abs(st.zmax - t.zmax) < 0.02;

    if (zBuf.length !== N * 2) throw new Error(`DEM ${t.id}: kích thước lệch`);
    if (srcBuf.length !== N) throw new Error(`src ${t.id}: kích thước lệch`);
    if (hoBuf && hoBuf.length !== Math.ceil(N / 8))
      throw new Error(`ho ${t.id}: kích thước lệch (${hoBuf.length} ≠ ${Math.ceil(N / 8)})`);

    const isJpeg = rgbBuf[0] === 0xff && rgbBuf[1] === 0xd8;
    const isPng = rgbBuf[0] === 0x89 && rgbBuf[1] === 0x50;
    const imgExt = isJpeg ? "jpg" : isPng ? "png" : "bin";

    const idSafe = String(t.id).replace(/[^A-Za-z0-9_-]/g, "_");
    const files = {
      dem: await writeOut(path.join(terrainDir, `${idSafe}.z.i16le.bin`), zBuf),
      mask: hoBuf ? await writeOut(path.join(terrainDir, `${idSafe}.ho.bin`), hoBuf) : null,
      src: await writeOut(path.join(terrainDir, `${idSafe}.src.u8.bin`), srcBuf),
      ortho: await writeOut(path.join(terrainDir, `${idSafe}.rgb.${imgExt}`), rgbBuf),
    };

    /**
     * Bản đồ nền WebGIS riêng (chỉ lưới 2023 có `t.map`): ảnh `anh` (màu) và
     * `cao` (bóng đổ/địa hình) đã nắn sang WGS84, kèm bounds riêng. Đây là cặp
     * ảnh phủ nền duy nhất của bản gốc → phải tách ra twin-data, không để base64
     * nằm trong baseline JSON.
     */
    let mapOut = null;
    if (t.map) {
      const m = t.map;
      const dec = (b64) => Buffer.from(b64, "base64");
      const isWebp = (buf) => buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF";
      const anhBuf = m.anh ? dec(m.anh) : null;
      const caoBuf = m.cao ? dec(m.cao) : null;
      const ext = (buf) => (isWebp(buf) ? "webp" : buf[0] === 0xff && buf[1] === 0xd8 ? "jpg" : "png");
      mapOut = {
        bounds: m.bounds ?? null,
        ghi: m.ghi ?? "",
        anh: anhBuf
          ? await writeOut(path.join(terrainDir, `${idSafe}.map.anh.${ext(anhBuf)}`), anhBuf)
          : null,
        cao: caoBuf
          ? await writeOut(path.join(terrainDir, `${idSafe}.map.cao.${ext(caoBuf)}`), caoBuf)
          : null,
      };
      log(
        `  ✓ Bản đồ nền WebGIS ${t.id}: anh ${mapOut.anh?.bytes ?? 0} B · cao ${mapOut.cao?.bytes ?? 0} B`,
      );
    }

    const maskOn = hoBuf ? countMaskBits(hoBuf, N) : N;
    log(
      `  ✓ Địa hình ${t.id} (${t.ten}) ${nx}×${ny} · Z ${st.zmin.toFixed(2)}…${st.zmax.toFixed(2)} m` +
        ` ${statsOk ? "[khớp zmin/zmax]" : "[LỆCH zmin/zmax!]"} · mặt hồ ${maskOn} ô`,
    );

    terrainsOut.push({
      id: t.id,
      ten: t.ten,
      nhom: t.nhom ?? null,
      crs: t.crs,
      grid: { nx, ny, dx: t.dx, E0: t.E0, N0: t.N0 },
      bounds: t.bounds,
      zmin: t.zmin,
      zmax: t.zmax,
      wl_bay: t.wl_bay ?? null,
      cao_trinh_tran: t.cao_trinh_tran,
      dz: t.dz ?? null,
      nguon: t.nguon,
      map: mapOut,
      verified: { n: st.n, zmin: st.zmin, zmax: st.zmax, zminMaxOk: statsOk, maskOn },
      encoding: {
        dem: "int16le-delta-rowacc /100 +10, 0=NaN",
        mask: hoBuf ? "1 bit/ô, MSB trước" : null,
        src: "uint8/ô",
        ortho: imgExt,
      },
      assets: files,
    });
  }

  // Index cho client — fetch lazy.
  await writeOut(
    path.join(terrainDir, "index.json"),
    JSON.stringify(
      {
        _note:
          "Chỉ số lưới địa hình (public/twin-data/terrain). File .bin giải mã theo docs trong src/components/twin3d/binary.ts",
        terrains: terrainsOut.map((t) => ({
          id: t.id,
          ten: t.ten,
          nhom: t.nhom,
          nx: t.grid.nx,
          ny: t.grid.ny,
          dx: t.grid.dx,
          E0: t.grid.E0,
          N0: t.grid.N0,
          zmin: t.zmin,
          zmax: t.zmax,
          cao_trinh_tran: t.cao_trinh_tran,
          wl_bay: t.wl_bay,
          dz: t.dz,
          crs: t.crs,
          bounds: t.bounds,
          map: t.map
            ? {
                bounds: t.map.bounds,
                ghi: t.map.ghi,
                anh: t.map.anh ? t.map.anh.path.split("/").pop() : null,
                cao: t.map.cao ? t.map.cao.path.split("/").pop() : null,
              }
            : null,
          assets: {
            dem: t.assets.dem.path.split("/").pop(),
            mask: t.assets.mask ? t.assets.mask.path.split("/").pop() : null,
            src: t.assets.src.path.split("/").pop(),
            ortho: t.assets.ortho.path.split("/").pop(),
          },
        })),
      },
      null,
      1,
    ),
  );

  // ---------- 4. BIM Revit ----------
  let bimOut = null;
  if (C.bim) {
    const b = C.bim;
    const meshBuf = gunzipB64(b.b64);
    const elBuf = gunzipB64(b.eb64);
    const bimDir = path.join(TWIN_DIR, "bim");
    const files = {
      mesh: await writeOut(path.join(bimDir, "Tong_the_CT.mesh.i16le.bin"), meshBuf),
      elements: await writeOut(path.join(bimDir, "Tong_the_CT.elements.u32.bin"), elBuf),
    };

    await writeOut(
      path.join(bimDir, "meta.json"),
      JSON.stringify(
        {
          _note: "Toạ độ thật = giá trị int16 × q. Vị trí trong VN-2000 = C + (vx, vy).",
          C: b.C,
          q: b.q,
          nv: b.nv,
          meshes: b.meshes,
          els: b.els,
          nhom: b.nhom,
          nguon: b.nguon,
          flow: b.flow,
          counts: {
            meshes: b.meshes?.length ?? 0,
            elements: b.els?.length ?? 0,
            vertices: b.nv,
            triangles: Math.round(meshBuf.length / 2 / 9),
          },
        },
        null,
        1,
      ),
    );

    const vertexCount = meshBuf.length / 2 / 3;
    const triCount = vertexCount / 3;
    if (vertexCount !== b.nv) {
      throw new Error(`BIM: số đỉnh giải mã ${vertexCount} ≠ nv ${b.nv}`);
    }
    log(
      `  ✓ BIM Revit: ${b.meshes?.length ?? 0} vật liệu · ${b.els?.length ?? 0} cấu kiện · ` +
        `${b.nv} đỉnh · ${triCount.toFixed(0)} tam giác (int16 × q=${b.q})`,
    );

    const axes = buildAxes(b, meshBuf);
    const axesOut = await writeOut(
      path.join(bimDir, "axes.json"),
      JSON.stringify(
        {
          _note:
            "Toạ độ VN-2000 (east, north, lý trình m). Suy từ hình học BIM bằng PCA + " +
            "trung bình theo khoảng — KHÔNG phải số liệu khảo sát tim tuyến.",
          axes,
        },
        null,
        1,
      ),
    );
    log(
      `  ✓ Trục tim suy từ BIM → ${axesOut.path}: ` +
        Object.entries(axes)
          .filter(([, v]) => v.length > 1)
          .map(([k, v]) => `${k}=${v.length} điểm/${v[v.length - 1].k.toFixed(0)} m`)
          .join(" · "),
    );

    bimOut = {
      center: b.C,
      q: b.q,
      nv: b.nv,
      nhom: b.nhom,
      dinh_vi: b.dinh_vi,
      nguon: b.nguon,
      flow: b.flow,
      meshes: b.meshes,
      els: b.els,
      counts: {
        meshes: b.meshes?.length ?? 0,
        elements: b.els?.length ?? 0,
        vertices: b.nv,
        triangles: Math.round(triCount),
      },
      encoding: {
        mesh: `int16le quantized, toạ độ thật = value × q (q=${b.q})`,
        elements: "uint16le, chỉ số cấu kiện theo tam giác",
      },
      assets: files,
    };
  } else {
    log("  ! Bản chính không có khoá `bim` — bỏ qua mô hình Revit");
  }

  // ---------- 5. Ảnh trực giao tổng thể ----------
  let orthoOut = null;
  if (C.gt_anh) {
    const buf = Buffer.from(C.gt_anh, "base64");
    const ext =
      C.gt_anh_mime === "image/webp" ? "webp" : C.gt_anh_mime === "image/png" ? "png" : "jpg";
    const f = await writeOut(path.join(TWIN_DIR, "orthophoto", `toan_canh.${ext}`), buf);
    log(`  ✓ Ảnh trực giao tổng thể (${C.gt_anh_mime}) → ${f.path}`);
    orthoOut = { mime: C.gt_anh_mime, path: f.path, bytes: f.bytes, sha256: f.sha256 };
  }

  // ---------- 6. Logo Đại học Thủy lợi (base64 PNG nhúng trong HTML) ----------
  let logoOut = null;
  const logo = primary.html.match(/data:(image\/png);base64,([A-Za-z0-9+/=]{500,})/);
  if (logo) {
    const buf = Buffer.from(logo[2], "base64");
    const f = await writeOut(path.join(TWIN_DIR, "brand", "tlu-logo.png"), buf);
    log(`  ✓ Logo ĐH Thủy lợi → ${f.path} (${f.bytes} B)`);
    logoOut = { path: f.path, bytes: f.bytes, sha256: f.sha256 };
  }

  // ---------- 7. Khối nội dung văn bản nhúng trong JS ----------
  const gti = extractJsObject(primary.appJs, "GTI");
  const gisLayers = extractGisLayers(primary.appJs);
  const presets = extractViewerPresets(primary.appJs, primary.html);
  const hdr = extractJsObject(primary.appJs, "HDR");

  const legacyUi = {
    _provenance: {
      generator: "scripts/extract-legacy.mjs",
      source: primary.file,
      note:
        "Nội dung văn bản nhúng trong JS của bản cập nhật (var GTI). " +
        "Đây là số liệu tác giả hiển thị trên giao diện gốc — KHÔNG ghi đè " +
        "data/recovered-parameters.json (đã truy xuất trang PDF). Các chênh lệch " +
        "được ghi trong Sổ mâu thuẫn MT-01…MT-08.",
      sha256: primary.htmlSha,
    },
    gti: gti?.value ?? (gti?.literal ? { _raw: gti.literal } : null),
    hdr: hdr?.value ?? (hdr?.literal ? { _raw: hdr.literal } : null),
  };
  const legacyUiOut = await writeOut(
    path.join(DATA_DIR, "legacy-ui-content.json"),
    JSON.stringify(legacyUi, null, 2),
  );
  log(
    `  ✓ Nội dung GTI (vị trí · thông số hồ · hạng mục đầu mối) → ${legacyUiOut.path}`,
  );

  const viewerInventory = {
    _provenance: {
      generator: "scripts/extract-legacy.mjs",
      source: primary.file,
      note: "Danh mục lớp WebGIS và preset trình xem 3D bóc từ mã JS của bản cập nhật.",
    },
    webgisLayers: gisLayers,
    presets,
  };
  const viewerOut = await writeOut(
    path.join(DATA_DIR, "legacy-viewer-inventory.json"),
    JSON.stringify(viewerInventory, null, 2),
  );
  log(`  ✓ Danh mục lớp WebGIS + preset 3D → ${viewerOut.path}`);

  // ---------- 8. baseline-data.json ----------
  const baseline = {
    _provenance: {
      generator: "scripts/extract-legacy.mjs",
      note:
        "Bản sao nguyên trạng dữ liệu nhúng từ HTML gốc. KHÔNG chỉnh sửa tay. " +
        "Các trường lv/dac_trung/zfv/lu/mn/p85/gis trong bản gốc là null — " +
        "đây là bản mẫu (template) trống; thông số kỹ thuật thật được phục dựng " +
        "từ ./website/Du lieu Web/ xem data/recovered-parameters.json.",
      sources: parsed.map((p) => ({
        key: p.key,
        file: p.file,
        role: p.primary ? "primary" : "reference",
        bytes: p.size,
        sha256: p.htmlSha,
        coreSha256: p.coreSha,
        engineSha256: p.engineSha,
        coreKeys: Object.keys(p.core).length,
      })),
      primary: primary.file,
      extractedAt: new Date().toISOString(),
    },
    core: stripHeavyKeys(C),
    counts: {
      terrains: (C.terrains ?? []).length,
      reservoirTerrains: (C.terrains ?? []).filter((t) => t.nhom !== "dap").length,
      damTerrains: (C.terrains ?? []).filter((t) => t.nhom === "dap").length,
      dacTrung: (C.dac_trung ?? []).length,
      zfvPoints: C.v02?.zfv?.Z?.length ?? 0,
      floodScenarios: Object.keys(C.v02?.lu ?? {}).length,
      conflicts: (C.MT ?? []).length,
      components: (C.TP ?? []).length,
      bimMeshes: C.bim?.meshes?.length ?? 0,
      bimElements: C.bim?.els?.length ?? 0,
      bimVertices: C.bim?.nv ?? 0,
      bimGroups: C.bim ? Object.keys(C.bim.nhom ?? {}).length : 0,
      orthophotoBytes: C.gt_anh ? Buffer.from(C.gt_anh, "base64").length : 0,
      legacyGtiBlocks: gti?.value ? Object.keys(gti.value).length : 0,
      webgisLayers: gisLayers.filter((l) => l.type === "layer").length,
    },
    terrains: terrainsOut,
    bim: bimOut,
    orthophoto: orthoOut,
    logo: logoOut,
    legacyUi: { path: legacyUiOut.path, bytes: legacyUiOut.bytes },
    viewerInventory: { path: viewerOut.path, bytes: viewerOut.bytes },
    engine: {
      path: engineOut.path,
      bytes: engineOut.bytes,
      sha256: engineOut.sha256,
      sourceSha256: primary.engineSha,
    },
    sourceDiff: secondary
      ? {
          compared: [primary.file, secondary.file],
          onlyInPrimary: Object.keys(primary.core).filter((k) => !(k in secondary.core)),
          onlyInSecondary: Object.keys(secondary.core).filter((k) => !(k in primary.core)),
          differingKeys: diffKeys(primary.core, secondary.core),
        }
      : null,
  };

  const baselineOut = await writeOut(
    path.join(DATA_DIR, "baseline-data.json"),
    JSON.stringify(baseline, null, 2),
  );
  log(`\n  ✓ baseline-data.json → ${baselineOut.path} (${(baselineOut.bytes / 1e6).toFixed(2)} MB)`);

  // ---------- 9. CMS ----------
  // Việc sinh cms-content.json thuộc về scripts/seed-cms.mjs (zod schema đầy đủ).
  // Bóc tách KHÔNG được ghi file CMS nửa vời — nếu ghi sai schema, readCms() sẽ ném lỗi.
  const cmsPath = path.join(DATA_DIR, "cms-content.json");
  let cmsExists = true;
  try {
    await fs.access(cmsPath);
  } catch {
    cmsExists = false;
  }
  if (!cmsExists) {
    log("  ! Chưa có cms-content.json — chạy `npm run seed:cms` để sinh bản CMS đầy đủ.");
  } else {
    log("  · cms-content.json đã tồn tại — giữ nguyên (không ghi đè)");
  }

  // ---------- 10. Tóm tắt ----------
  const terrainBytes = terrainsOut.reduce(
    (s, t) =>
      s + t.assets.dem.bytes + t.assets.src.bytes + (t.assets.mask?.bytes ?? 0) + t.assets.ortho.bytes,
    0,
  );
  log("\n=== TỔNG KẾT BÓC TÁCH ===");
  log(`  Địa hình bóc được : ${terrainsOut.length} lưới (${terrainsOut.map((t) => t.id).join(", ")})`);
  log(`  Tổng asset địa hình: ${(terrainBytes / 1e6).toFixed(2)} MB`);
  log(
    `  BIM               : ${
      bimOut
        ? `${bimOut.counts.meshes} vật liệu · ${bimOut.counts.elements} cấu kiện · ${bimOut.counts.triangles} tam giác`
        : "không"
    }`,
  );
  log(`  Ảnh trực giao      : ${orthoOut ? `${orthoOut.path} (${orthoOut.bytes} B)` : "không"}`);
  log(`  Logo TLU          : ${logoOut ? logoOut.path : "không"}`);
  log(`  Lớp WebGIS        : ${gisLayers.filter((l) => l.type === "layer").length}`);
  log(`  Động cơ HTSIM      : ${engineOut.path}`);
  log(`  CMS                : ${cmsExists ? "giữ nguyên (seed bằng npm run seed:cms)" : "CHƯA CÓ — chạy npm run seed:cms"}`);
  log(`  Tài nguyên nặng   : public/twin-data/ (fetch lazy khi vào 3D/GIS)`);
  log("\nHoàn tất bóc tách Đợt 1.");
}

/**
 * Suy trục tim của từng nhóm BIM (dap / cong / tran / nql) từ lưới tam giác:
 *  1. Thu thập đỉnh của nhóm (lấy mẫu thưa).
 *  2. PCA trong mặt bằng → trục chính.
 *  3. Chia trục chính thành các khoảng, lấy trung bình toạ độ mỗi khoảng.
 * Trả về mảng {east, north, k} trong VN-2000. Đây là DẪN XUẤT hình học,
 * không phải toạ độ khảo sát tim tuyến.
 */
function buildAxes(bim, meshBuf) {
  const q = bim.q;
  const [C0, C1] = bim.C;
  const int16 = new Int16Array(meshBuf.buffer, meshBuf.byteOffset, meshBuf.length / 2);
  const groups = new Map();

  for (const m of bim.meshes ?? []) {
    if (!m?.n) continue;
    const stride = Math.max(1, Math.floor(m.n / 700));
    let g = groups.get(m.g);
    if (!g) {
      g = [];
      groups.set(m.g, g);
    }
    for (let i = 0; i < m.n; i += stride) {
      const gi = (m.o + i) * 3;
      g.push([C0 + int16[gi] * q, C1 + int16[gi + 1] * q]);
    }
  }

  const out = {};
  for (const [key, pts] of groups) {
    if (pts.length < 4) {
      out[key] = [];
      continue;
    }
    const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    let sxx = 0;
    let syy = 0;
    let sxy = 0;
    for (const [x, y] of pts) {
      const dx = x - mx;
      const dy = y - my;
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
      const t = (x - mx) * ux + (y - my) * uy;
      if (t < tMin) tMin = t;
      if (t > tMax) tMax = t;
    }
    const span = tMax - tMin;
    if (span < 1) {
      out[key] = [];
      continue;
    }

    const bins = 26;
    const acc = Array.from({ length: bins }, () => ({ sx: 0, sy: 0, n: 0 }));
    for (const [x, y] of pts) {
      const t = (x - mx) * ux + (y - my) * uy;
      const bIdx = Math.min(bins - 1, Math.max(0, Math.floor(((t - tMin) / span) * bins)));
      acc[bIdx].sx += x;
      acc[bIdx].sy += y;
      acc[bIdx].n++;
    }

    const line = [];
    let k = 0;
    for (const a of acc) {
      if (!a.n) continue;
      const east = a.sx / a.n;
      const north = a.sy / a.n;
      if (line.length) {
        const p = line[line.length - 1];
        k += Math.hypot(east - p.east, north - p.north);
      }
      line.push({
        east: Math.round(east * 100) / 100,
        north: Math.round(north * 100) / 100,
        k: Math.round(k * 10) / 10,
      });
    }
    out[key] = line;
  }
  return out;
}

function stripHeavyKeys(core) {
  const clone = structuredClone(core);
  if (Array.isArray(clone.terrains)) {
    clone.terrains = clone.terrains.map((t) => {
      const { z: _z, src: _src, ho: _ho, rgb: _rgb, map: _map, ...rest } = t;
      return {
        ...rest,
        _assets: {
          z: t.id,
          src: t.id,
          ho: Boolean(_ho),
          rgb: t.id,
          // Cặp ảnh nền WebGIS (chỉ 2023 có) đã tách ra public/twin-data/terrain.
          map: _map
            ? { anh: `${t.id}.map.anh.*`, cao: `${t.id}.map.cao.*`, bounds: _map.bounds, ghi: _map.ghi }
            : null,
        },
      };
    });
  }
  if (clone.bim) {
    const { b64: _b64, eb64: _eb64, ...rest } = clone.bim;
    // `els` trùng hoàn toàn với bimOut.els ở cấp ngoài → bỏ khỏi baseline để
    // không phình JSON (1.172 cấu kiện × 7 trường). Chi tiết nằm ở twin-data/bim/meta.json.
    const { els: _els, ...bimRest } = rest;
    clone.bim = {
      ...bimRest,
      _assets: { mesh: true, elements: true, els: "public/twin-data/bim/meta.json" },
    };
  }
  if (clone.gt_anh) {
    delete clone.gt_anh;
    clone._gt_anh_tach_ra = "public/twin-data/orthophoto/";
  }
  return clone;
}

main().catch((err) => {
  process.stderr.write("\nLỖI: " + (err?.stack || err) + "\n");
  process.exit(1);
});
