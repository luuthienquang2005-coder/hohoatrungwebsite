#!/usr/bin/env node
/**
 * extract-source.mjs — Tách file web gốc HoaTrung-Twin_DiaHinh_mucnuoc.html thành các phần
 * độc lập trong thư mục reference/ để đối chiếu và nạp dữ liệu. KHÔNG sửa file gốc.
 *
 * Cách dùng (Node >= 18, không cần cài gói nào):
 *   node tools/extract-source.mjs                      # tự tìm file gốc ở thư mục dự án
 *   node tools/extract-source.mjs path/to/file.html    # chỉ định file gốc
 *   node tools/extract-source.mjs --out reference --force
 *   node tools/extract-source.mjs --no-golden          # bỏ qua bước tính giá trị đối chiếu
 *
 * Kết quả (reference/):
 *   manifest.json        sha256 + kích thước + vị trí dòng của từng phần đã tách
 *   html/                markup <body> (bản gốc và bản dễ đọc đã rút gọn base64)
 *   css/                 CSS Leaflet + CSS ứng dụng
 *   js/                  từng khối <script> theo chức năng (đặt tên theo chữ ký nội dung)
 *   data/                các khối JSON (mnData, mcData, zfvData, flData) + core.slim.json
 *   binary/, assets/     các chuỗi base64 lớn trong lõi dữ liệu, ghi ra file nhị phân/ảnh
 *   golden/              giá trị đối chiếu tính bằng chính thuật toán của file gốc (chép nguyên văn)
 *
 * Tính toàn vẹn: sau khi tách, script dựng lại lõi dữ liệu từ core.slim.json + các file nhị phân
 * và so sánh với bản gốc; sai lệch 1 byte cũng báo lỗi và dừng.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DEFAULT_NAME = 'HoaTrung-Twin_DiaHinh_mucnuoc.html';

/* ---------------- tham số dòng lệnh ---------------- */
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1] === '--out'));
let SRC = positional[0];
if (!SRC) {
  const cands = [path.join(ROOT, DEFAULT_NAME), path.join(process.cwd(), DEFAULT_NAME)];
  SRC = cands.find((p) => fs.existsSync(p));
}
if (!SRC || !fs.existsSync(SRC)) {
  console.error(`Không tìm thấy file gốc. Đặt "${DEFAULT_NAME}" ở thư mục dự án hoặc truyền đường dẫn.`);
  process.exit(1);
}
const OUT = path.resolve(ROOT, opt('--out', 'reference'));
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length && !flag('--force')) {
  console.error(`Thư mục ${OUT} đã có dữ liệu. Thêm --force để ghi đè (reference/ chỉ được sinh lại bằng tool này).`);
  process.exit(1);
}
if (flag('--force') && fs.existsSync(OUT)) fs.rmSync(OUT, { recursive: true, force: true });

/* ---------------- tiện ích ---------------- */
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const manifest = { tool: 'tools/extract-source.mjs', generatedAt: new Date().toISOString(), source: {}, files: [] };
function write(rel, data, meta = {}) {
  const abs = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  const buf = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8');
  fs.writeFileSync(abs, buf);
  manifest.files.push({ path: rel.replace(/\\/g, '/'), bytes: buf.length, sha256: sha256(buf), ...meta });
  return rel.replace(/\\/g, '/');
}
const lineOf = (text, idx) => { let n = 1; for (let i = 0; i < idx; i++) if (text.charCodeAt(i) === 10) n++; return n; };
function sniff(buf) {
  if (buf[0] === 0x1f && buf[1] === 0x8b) return 'gz';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'jpg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'png';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return 'webp';
  return 'bin';
}

/* ---------------- đọc file gốc ---------------- */
const rawBuf = fs.readFileSync(SRC);
const html = rawBuf.toString('utf8');
manifest.source = { file: path.basename(SRC), bytes: rawBuf.length, sha256: sha256(rawBuf), lines: html.split('\n').length };
console.log(`Nguồn: ${SRC} (${(rawBuf.length / 1048576).toFixed(2)} MB, ${manifest.source.lines} dòng)`);

/* ---------------- CSS ---------------- */
const styles = [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)];
styles.forEach((m, i) => {
  const body = m[1];
  const name = /leaflet/i.test(body.slice(0, 400)) ? 'css/leaflet-1.9.4.css' : `css/app${i > 1 ? '-' + i : ''}.css`;
  write(name, body, { origin: `<style> #${i + 1}, dòng ${lineOf(html, m.index)}–${lineOf(html, m.index + m[0].length)}` });
});

/* ---------------- markup <body> ---------------- */
const bStart = html.indexOf('<body>');
const firstScript = html.indexOf('<script', bStart);
const bodyMarkup = html.slice(bStart + 6, firstScript);
write('html/body.original.html', bodyMarkup, { origin: `dòng ${lineOf(html, bStart)}–${lineOf(html, firstScript)}` });
write('html/body.readable.html', bodyMarkup.replace(/base64,[A-Za-z0-9+/=]{200,}/g, (s) => `base64,<…${s.length - 7} ký tự…>`),
  { note: 'Bản dễ đọc: chuỗi base64 đã rút gọn' });
const head = html.slice(0, html.indexOf('<style>'));
write('html/head.html', head);

/* ---------------- các khối <script> ---------------- */
const SIGS = [
  { re: /Leaflet 1\.9\.4/, name: 'js/00-leaflet-1.9.4.js', role: 'Thư viện Leaflet 1.9.4 (nguyên bản)' },
  { re: /window\.THREE=/, name: 'js/01-three-r160-orbitcontrols.bundle.js', role: 'Three.js r160 + OrbitControls (gán window.THREE, window.OrbitControls)' },
  { re: /var HTSIM=/, name: 'js/02-htsim-engine.DORMANT.js', role: 'Động cơ điều tiết hồ HTSIM — chỉ dùng trong nhánh start() (đang không chạy)' },
  { re: /function blank\(C\)/, name: 'js/03-app-main.js', role: 'Ứng dụng chính: start() (DORMANT) + địa hình 3D, BIM 3D, VN-2000, WebGIS, blank() (ĐANG CHẠY)' },
  { re: /var REF=\[/, name: 'js/04-mucnuoc-chart.js', role: 'Biểu đồ mực nước thực đo (theo năm / toàn chuỗi)' },
  { re: /window\.stRender=/, name: 'js/05-mucnuoc-stats.js', role: 'So sánh thông số mực nước theo năm (lớn nhất/nhỏ nhất/trung bình)' },
  { re: /mcData/, name: 'js/06-zfv-cross-section.js', role: 'Quan hệ Z~F~V + mặt cắt ngang đập (SVG từ DXF)' },
  { re: /flData/, name: 'js/07-flood-routing-sim.js', role: 'Mô phỏng lũ: điều tiết qua tràn tự do' },
];
let unk = 0;
for (const m of html.matchAll(/<script(?:\s+id="(\w+)")?(?:\s+type="([^"]+)")?>([\s\S]*?)<\/script>/g)) {
  const [, id, type, body] = m;
  const origin = `dòng ${lineOf(html, m.index)}–${lineOf(html, m.index + m[0].length)}`;
  if (type === 'application/json') {
    if (id === 'core') continue; // xử lý riêng bên dưới
    JSON.parse(body); // phải parse được
    write(`data/${id}.json`, body, { origin, role: `Khối JSON <script id="${id}">` });
    continue;
  }
  const sig = SIGS.find((s) => s.re.test(body));
  const name = sig ? sig.name : `js/99-unknown-${++unk}.js`;
  write(name, body, { origin, role: sig ? sig.role : 'Chưa nhận diện' });
}

/* ---------------- lõi dữ liệu <script id="core"> ---------------- */
const coreM = html.match(/<script id="core" type="application\/json">([\s\S]*?)<\/script>/);
if (!coreM) { console.error('Không thấy <script id="core">'); process.exit(1); }
const coreText = coreM[1];
const core = JSON.parse(coreText);
const BIG = 1024; // chuỗi base64 dài hơn ngưỡng này được ghi ra file
const isB64 = (s) => typeof s === 'string' && s.length > BIG && /^[A-Za-z0-9+/]+={0,2}$/.test(s);
const fields = [];
function seg(parent, key) {
  const v = parent[key];
  if (v && typeof v === 'object' && !Array.isArray(v) && typeof v.id === 'string') return v.id;
  return String(key);
}
function walk(node, trail) {
  if (Array.isArray(node)) { node.forEach((v, i) => { if (isB64(v)) out(node, i, trail.concat(String(i))); else if (v && typeof v === 'object') walk(v, trail.concat(seg(node, i))); }); return; }
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (isB64(v)) out(node, k, trail.concat(k));
    else if (v && typeof v === 'object') walk(v, trail.concat(seg(node, k)));
  }
}
function out(parent, key, trail) {
  const b64 = parent[key];
  const buf = Buffer.from(b64, 'base64');
  if (buf.toString('base64') !== b64) throw new Error(`Base64 không chuẩn tắc ở ${trail.join('.')}`);
  const ext = sniff(buf);
  const dir = ext === 'gz' || ext === 'bin' ? 'binary' : 'assets';
  const rel = `${dir}/${trail.join('/')}.${ext}`;
  write(rel, buf, { jsonPath: trail.join('.'), kind: ext, base64Chars: b64.length });
  fields.push(trail.join('.'));
  parent[key] = { $file: rel, sha256: sha256(buf), bytes: buf.length, kind: ext };
}
walk(core, []);
write('data/core.slim.json', JSON.stringify(core, null, 1), { origin: `<script id="core"> dòng ${lineOf(html, coreM.index)}`, role: 'Lõi dữ liệu; chuỗi base64 lớn thay bằng {$file, sha256}' });

/* kiểm tra dựng lại lõi dữ liệu: phải khớp tuyệt đối */
const rebuilt = JSON.parse(fs.readFileSync(path.join(OUT, 'data/core.slim.json'), 'utf8'));
(function restore(node) {
  if (Array.isArray(node)) { node.forEach((v, i) => { if (v && v.$file) node[i] = fs.readFileSync(path.join(OUT, v.$file)).toString('base64'); else if (v && typeof v === 'object') restore(v); }); return; }
  for (const k of Object.keys(node)) { const v = node[k]; if (v && v.$file) node[k] = fs.readFileSync(path.join(OUT, v.$file)).toString('base64'); else if (v && typeof v === 'object') restore(v); }
})(rebuilt);
if (JSON.stringify(rebuilt) !== JSON.stringify(JSON.parse(coreText))) { console.error('LỖI: dựng lại lõi dữ liệu không khớp bản gốc'); process.exit(2); }
console.log(`Lõi dữ liệu: tách ${fields.length} trường base64, dựng lại khớp 100%.`);

/* logo nhúng trong markup */
const logo = bodyMarkup.match(/id="logo"[\s\S]*?src="data:image\/(\w+);base64,([A-Za-z0-9+/=]+)"/);
if (logo) write(`assets/logo-tlu.${logo[1] === 'jpeg' ? 'jpg' : logo[1]}`, Buffer.from(logo[2], 'base64'), { role: 'Logo Trường Đại học Thủy lợi (thẻ #logo)' });


/* ---------------- hằng số viết cứng trong mã gốc → JSON ---------------- */
/* Nhiều số liệu hiển thị KHÔNG nằm trong khối JSON mà viết cứng trong mã (GTI ở trang Giới thiệu, các mốc
   mực nước của từng biểu đồ, danh sách lũ...). Bước này cắt đúng đoạn mã gốc và đánh giá trong vm cô lập
   để lấy giá trị NGUYÊN VĂN, tránh chép tay sai. Đoạn nào không tìm thấy thì ghi vào "_missing". */
{
  const R = (f) => fs.readFileSync(path.join(OUT, 'js', f), 'utf8');
  const missing = [];
  const cut = (src, a, b) => { const i = src.indexOf(a); if (i < 0) throw new Error('thiếu mốc: ' + a); const j = src.indexOf(b, i + a.length); if (j < 0) throw new Error('thiếu mốc cuối: ' + b); return src.slice(i, j); };
  const ev = (code, ret) => vm.runInNewContext(code + ';(' + ret + ')', {}, { timeout: 1000 });
  const C = { _note: 'Sinh tự động từ reference/js/*. Giá trị nguyên văn của mã gốc. KHÔNG SỬA TAY.', _missing: missing };
  const tryDo = (key, fn) => { try { C[key] = fn(); } catch (e) { missing.push(key + ': ' + e.message); } };
  let app = '', mn = '', st = '', zf = '', fl = '';
  try { app = R('03-app-main.js'); mn = R('04-mucnuoc-chart.js'); st = R('05-mucnuoc-stats.js'); zf = R('06-zfv-cross-section.js'); fl = R('07-flood-routing-sim.js'); } catch (e) { missing.push('đọc js: ' + e.message); }
  tryDo('gioi_thieu.GTI', () => ev(cut(app, 'var GTI=', 'var f2=function(x){return (x>=0?'), 'GTI'));
  tryDo('gioi_thieu.text', () => {
    const gt = cut(app, `g.innerHTML='<div class="card gt">`, '/* ===== Thông số hồ');
    const strip = (h) => h.replace(/<[^>]+>/g, '').trim();
    const li = (h3) => [...gt.match(new RegExp('<h3>' + h3 + '</h3><ul>(.*?)</ul>'))[1].matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1]);
    return { kicker: strip(gt.match(/<div class="gt-k">(.*?)<\/div>/)[1]), title: strip(gt.match(/<h1>(.*?)<\/h1>/)[1]),
      lead_heading: strip(gt.match(/<h3>(.*?)<\/h3>/)[1]), lead: strip(gt.match(/<\/h3><p>(.*?)<\/p>/)[1]),
      nhiem_vu: li('Nhiệm vụ'), cum_cong_trinh: li('Cụm công trình đầu mối'),
      google_earth_url: gt.match(/href="(https:\/\/earth\.google\.com[^"]+)"/)[1] };
  });
  tryDo('gioi_thieu.ban_do_nho', () => {
    const m = cut(app, "document.getElementById('gtMap')", 'window._gtMap=m');
    const view = m.match(/setView\(\[([\d.]+),([\d.]+)\],(\d+)\)/), mk = [...m.matchAll(/circleMarker\(\[([\d.]+),([\d.]+)\][\s\S]*?bindTooltip\('([^']+)'/g)];
    return { center: [+view[1], +view[2]], zoom: +view[3], markers: mk.map((x) => ({ latlng: [+x[1], +x[2]], label: x[3] })) };
  });
  tryDo('mucnuoc_chart', () => ev(cut(mn, 'var REF=[', 'var refs=') + cut(mn, 'var ZMIN=', 'var TH=') + cut(mn, 'var STOPS=', 'function hx('), '{REF:REF,ZMIN:ZMIN,ZMAX:ZMAX,MNDBT:MNDBT,MNC:MNC,STOPS_heatmap:STOPS}'));
  tryDo('mucnuoc_stats', () => ({ partial_rule: 'năm thiếu: r.n < r.len*0.9 (không tính vào lớn nhất/nhỏ nhất/trung bình)', KIND: ev(cut(st, 'var KIND=', 'var S='), 'KIND') }));
  tryDo('zfv_section', () => ev(cut(zf, 'var LV=[', 'var S=') + cut(zf, 'var X0=', 'var W=') + cut(zf, 'var CREST=', ',XC='), '{LV:LV,X0:X0,X1:X1,ZB:ZB,ZT:ZT,K_px_per_m_ngang:K,KZ_px_per_m_dung:KZ,AX:AX,CREST:CREST}'));
  tryDo('zfv_section.mac_dinh', () => { const sv = ev(cut(zf, 'var S={', ';try{'), 'S'); const mk = fs.readFileSync(path.join(OUT, 'html/body.original.html'), 'utf8').match(/id="mcR" min="([\d.]+)" max="([\d.]+)" step="([\d.]+)" value="([\d.]+)"/); return { S: sv, slider: { min: +mk[1], max: +mk[2], step: +mk[3], value: +mk[4] } }; });
  tryDo('flood_sim', () => ev(cut(fl, 'var LIST=', 'var S=') + cut(fl, 'var S=', 'function lin('), '{LIST:LIST,REP_thiet_ke:REP,ZBT:ZBT,B:B,M:M,LV:LV,S_default:S,_ghi_chu:"dt = 30 s (trong sim()); cả trận lũ phát trong 12 giây ở tốc độ 1× (S.tp += dt·spd·tend/12)"}'));
  tryDo('bim.mau_hang_muc', () => ev('var GC=' + app.match(/GC=(\{dap:[^}]*\})/)[1], 'GC'));
  tryDo('bim.TOD', () => ev('var TOD=' + cut(app, "var TOD={sang:{sky:'linear-gradient(#7fa3cc", '  function setTod(k)').replace(/^var TOD=/, '').replace(/;\s*$/, ''), 'TOD'));
  tryDo('dia_hinh.thang_mau', () => {
    const t = cut(app, 'function terrain3D(TR,host,panel,opt)', 'function bim3D(C,host,panel)');
    return { HY_cao_do: ev('var HY=' + cut(t, '[[-1e9,[70,92,96]]', ';\n').replace(/;$/, ''), 'HY'),
      WS_do_sau_nuoc: ev('var WS=' + cut(t, 'var WS=', ';').slice(7), 'WS'),
      hillshade: { azimuth_deg: 315, altitude_deg: 45 }, contour_major_every: '5 × bước đồng mức' };
  });
  write('data/hardcoded-constants.json', JSON.stringify(C, null, 1), { role: 'Hằng số/nội dung viết cứng trong mã gốc, lấy nguyên văn bằng vm' });
  if (missing.length) console.warn('Cảnh báo — chưa lấy được:', missing);
  else console.log('Đã ghi data/hardcoded-constants.json');
}

/* ---------------- giá trị đối chiếu (golden) ---------------- */
if (!flag('--no-golden')) {
  const J = (n) => JSON.parse(fs.readFileSync(path.join(OUT, 'data', n), 'utf8'));
  const golden = {};
  /* (a) Mô phỏng lũ — chép nguyên văn hàm lin() và sim() của khối flData (07-flood-routing-sim.js) */
  const FD = J('flData.json'), ZFV = J('zfvData.json');
  function lin(xs, ys, x) { if (x <= xs[0]) return ys[0]; for (var i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]); var n = xs.length; return ys[n - 1] + (ys[n - 1] - ys[n - 2]) * (x - xs[n - 1]) / (xs[n - 1] - xs[n - 2]); }
  const ZBT = 41.10, B = 40, M = 0.385;
  function sim(f, src) {
    var h = FD[f], tab = ZFV[src], zs = tab.map(function (r) { return r[0]; }), vs = tab.map(function (r) { return r[2] * 1e6; });
    var T = h.map(function (p) { return p[0]; }), Q = h.map(function (p) { return p[1]; }), tend = T[T.length - 1], dt = 30, n = Math.round(tend * 3600 / dt);
    var qo = function (z) { return z > ZBT ? M * B * Math.sqrt(2 * 9.81) * Math.pow(z - ZBT, 1.5) : 0; };
    var v = lin(zs, vs, ZBT), o = { t: [], qi: [], qo: [], z: [] };
    for (var k = 0; k <= n; k++) { var t = k * dt / 3600, z = lin(vs, zs, v), qi = lin(T, Q, t), q = qo(z); o.t.push(t); o.qi.push(qi); o.qo.push(q); o.z.push(z);
      var z2 = lin(vs, zs, v + (qi - q) * dt / 2), qi2 = lin(T, Q, t + dt / 7200); v += (qi2 - qo(z2)) * dt; }
    var im = function (a) { var b = 0; for (var i = 1; i < a.length; i++) if (a[i] > a[b]) b = i; return b; }; o.iQi = im(o.qi); o.iQo = im(o.qo); o.iZ = im(o.z); o.tend = tend; return o;
  }
  golden.flood = {};
  for (const src of ['z14', 'z23']) for (const f of Object.keys(FD)) {
    const o = sim(f, src);
    golden.flood[`${src}.${f}`] = { steps: o.t.length, tend_h: o.tend, Qin_max: o.qi[o.iQi], t_Qin_max_h: o.t[o.iQi], Qout_max: o.qo[o.iQo], Z_max: o.z[o.iZ], t_Zmax_h: o.t[o.iZ], Z_end: o.z[o.z.length - 1],
      sample_every_100: o.z.filter((_, i) => i % 100 === 0) };
  }
  /* (b) Tra Z~F~V — chép nguyên văn interp() của 06-zfv-cross-section.js */
  function interp(tab, z, col) { if (z <= tab[0][0]) return tab[0][col]; for (var i = 1; i < tab.length; i++) if (z <= tab[i][0]) { var a = tab[i - 1], b = tab[i], t = (z - a[0]) / (b[0] - a[0]); return a[col] + (b[col] - a[col]) * t; } var n = tab.length, a2 = tab[n - 2], b2 = tab[n - 1]; return b2[col] + (b2[col] - a2[col]) * (z - b2[0]) / (b2[0] - a2[0]); }
  golden.zfv = {};
  for (const src of ['z14', 'z23']) for (const z of [22, 26.5, 37.15, 41.1, 43.26, 43.62, 44.7, 45.6]) golden.zfv[`${src}@${z}`] = { F_1e6m2: interp(ZFV[src], z, 1), V_1e6m3: interp(ZFV[src], z, 2) };
  /* (c) Địa hình — chép nguyên văn decodeTerrain() và phần loang mặt nước flood() của terrain3D() */
  golden.terrain = {};
  const rd = (ref) => zlib.gunzipSync(typeof ref === 'string' ? Buffer.from(ref, 'base64') : fs.readFileSync(path.join(OUT, ref.$file)));
  for (const TR of core.terrains) {
    const b = rd(TR.z), S = rd(TR.src), HB = TR.ho ? rd(TR.ho) : null;
    var nx = TR.nx, ny = TR.ny, N = nx * ny, Z = new Float32Array(N);
    for (var r = 0; r < ny; r++) { var acc = 0; for (var c = 0; c < nx; c++) { var i = r * nx + c, d = b[i] | (b[N + i] << 8); if (d > 32767) d -= 65536; acc = (acc + d) & 65535; Z[i] = acc ? (acc - 1) / 100 + 10 : NaN; } }
    var HO = new Uint8Array(N); for (var i = 0; i < N; i++) HO[i] = HB ? (HB[i >> 3] >> (7 - (i & 7))) & 1 : 1;
    let valid = 0, zmin = Infinity, zmax = -Infinity, sum = 0; const srcCount = { 0: 0, 1: 0, 2: 0, 255: 0, other: 0 }; /* 0 UAV trên cạn · 1 đo sâu · 2 nội suy · 255 không có số liệu */ let lake = 0;
    for (let i2 = 0; i2 < N; i2++) { const z = Z[i2]; if (z === z) { valid++; if (z < zmin) zmin = z; if (z > zmax) zmax = z; sum += z; } const s = S[i2]; if (s in srcCount) srcCount[s]++; else srcCount.other++; if (HO[i2]) lake++; }
    var seed = -1; for (i = 0; i < N; i++) if (S[i] === 1 && (seed < 0 || Z[i] < Z[seed])) seed = i; var noB = seed < 0; if (noB) for (i = 0; i < N; i++) if (HO[i] && Z[i] === Z[i] && (seed < 0 || Z[i] < Z[seed])) seed = i;
    const mask = new Uint8Array(N), qq = new Int32Array(N), dx = TR.dx;
    function flood(z0) { mask.fill(0); var h = 0, t = 0, F = 0, V = 0;
      if (noB) { for (var i0 = 0; i0 < N; i0++) { var zz = Z[i0]; if (zz === zz && zz < z0 && (HO[i0] || z0 > TR.cao_trinh_tran)) { mask[i0] = 1; qq[t++] = i0; } } } else if (Z[seed] < z0) { qq[t++] = seed; mask[seed] = 1; }
      while (h < t) { var i = qq[h++], c = i % nx; F++; V += z0 - Z[i]; var nb = [c > 0 ? i - 1 : -1, c < nx - 1 ? i + 1 : -1, i - nx, i + nx]; for (var k = 0; k < 4; k++) { var q = nb[k]; if (q < 0 || q >= N || mask[q]) continue; var zq = Z[q]; if (zq === zq && zq < z0 && (HO[q] || z0 > TR.cao_trinh_tran)) { mask[q] = 1; qq[t++] = q; } } }
      return { cells: t, F_km2: F * dx * dx / 1e6, W_tr_m3: V * dx * dx / 1e6 }; }
    const levels = [TR.wl_bay, 26.5, 41.1, 43.26].filter((x) => typeof x === 'number');
    golden.terrain[TR.id] = { nx, ny, dx, valid, zmin, zmax, zsum: sum, src: srcCount, lakeMaskCells: lake, seedIndex: seed, seedZ: Z[seed], seedFromBathy: !noB,
      Z_sha256: sha256(Buffer.from(Z.buffer)), flood: Object.fromEntries(levels.map((z) => [String(z), flood(z)])) };
  }
  /* (d) Lưu lượng qua tràn trong cảnh BIM: Q = m·B·√(2g)·H^1,5 với tham số trong core.bim.flow */
  const FLp = core.bim && core.bim.flow;
  if (FLp) { golden.bimFlow = {}; for (const z of [41.1, 42, 43.26, 43.62, 44.7]) { const H = z - FLp.nguong; golden.bimFlow[String(z)] = H > 0.005 ? (FLp.m || 0.36) * Math.sqrt(2 * 9.81) * Math.pow(H, 1.5) * (FLp.B || 40) : 0; } }
  /* (e) Mực nước thực đo — chép nguyên văn cách tính R[] của 05-mucnuoc-stats.js (đơn vị dữ liệu: cm) */
  const MN = J('mnData.json'), Y0 = MN.y0, D = MN.d, NY = D.length, Rr = [];
  for (var k = 0; k < NY; k++) { var a = D[k], mx = null, mn = null, im = 0, in_ = 0, s2 = 0, n2 = 0; for (var i3 = 0; i3 < a.length; i3++) { var v3 = a[i3]; if (v3 == null) continue; v3 /= 100; n2++; s2 += v3; if (mx == null || v3 > mx) { mx = v3; im = i3; } if (mn == null || v3 < mn) { mn = v3; in_ = i3; } }
    Rr.push({ y: Y0 + k, max: mx, min: mn, avg: n2 ? s2 / n2 : null, im: im, in_: in_, n: n2, len: a.length, partial: n2 < a.length * 0.9 }); }
  golden.mucnuoc = { y0: Y0, years: NY, perYear: Rr };
  /* Điểm nghi vấn (CHỈ để chủ dự án kiểm tra, không tự sửa dữ liệu): giá trị lệch > 1,5 m so với cả ngày trước và ngày sau,
     trong khi hai ngày kề nhau chênh < 0,3 m. Tính cả ranh giới năm. */
  const flat = []; D.forEach((a, k2) => a.forEach((v, i4) => flat.push({ y: Y0 + k2, i: i4, v })));
  golden.mucnuoc.nghi_van_1_ngay = [];
  for (let q = 1; q < flat.length - 1; q++) { const p0 = flat[q - 1].v, v = flat[q].v, n0 = flat[q + 1].v;
    if (p0 != null && v != null && n0 != null && Math.abs(v - p0) > 150 && Math.abs(v - n0) > 150 && Math.abs(p0 - n0) < 30) {
      const d = new Date(Date.UTC(flat[q].y, 0, 1 + flat[q].i)); golden.mucnuoc.nghi_van_1_ngay.push({ ngay: d.toISOString().slice(0, 10), truoc_m: p0 / 100, gia_tri_m: v / 100, sau_m: n0 / 100 }); } }
  write('golden/golden-values.json', JSON.stringify(golden, null, 1), { role: 'Giá trị đối chiếu tính bằng thuật toán gốc (chép nguyên văn). Dùng cho test của bản mới.' });
  console.log('Đã ghi golden/golden-values.json');
}

/* ---------------- README + manifest ---------------- */
write('README.md', `# reference/ — SINH TỰ ĐỘNG, KHÔNG SỬA TAY

Sinh bởi \`node tools/extract-source.mjs\` từ \`${manifest.source.file}\` (sha256 \`${manifest.source.sha256}\`).
Muốn cập nhật: thay file gốc rồi chạy lại tool với \`--force\`.

- \`js/\` : mã gốc tách theo chức năng (đọc để port, không import trực tiếp vào bản mới trừ khi CLAUDE.md cho phép).
- \`data/\`: dữ liệu JSON gốc; \`core.slim.json\` là lõi dữ liệu với các chuỗi base64 lớn đã thay bằng tham chiếu \`{$file, sha256}\`.
- \`binary/\`, \`assets/\`: nội dung nhị phân của các chuỗi base64 (gzip/ảnh), giữ nguyên byte.
- \`data/hardcoded-constants.json\`: số liệu/nội dung VIẾT CỨNG trong mã gốc (GTI trang Giới thiệu, mốc mực nước từng biểu đồ, danh sách lũ, màu...) lấy nguyên văn.
- \`golden/golden-values.json\`: kết quả chạy thuật toán gốc — mọi bản port phải tái lập đúng các giá trị này.
- \`manifest.json\`: sha256 từng file để kiểm tra không ai sửa.
`);
fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`Xong: ${manifest.files.length} file trong ${path.relative(ROOT, OUT) || OUT}`);
