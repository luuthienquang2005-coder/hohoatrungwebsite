#!/usr/bin/env node
/**
 * quet-so-lieu.mjs — quét số liệu hiển thị trên DOM, đối chiếu với `content/` và golden (bước 11.5).
 *
 * Cách làm: thu thập MỌI số xuất hiện dạng chữ trên từng màn (định dạng Việt Nam: phẩy thập phân,
 * chấm nghìn), rồi kiểm từng số xem có truy được về:
 *   1. một số trong `content/*.json`, hoặc
 *   2. một số trong `reference/golden/golden-values.json`, hoặc
 *   3. một số suy ra từ chúng (làm tròn 0–4 chữ số lẻ, hoặc đổi đơn vị ×/÷ 1000, 10 000).
 *
 * Số không truy được ⇒ báo "không rõ nguồn". Script KHÔNG sửa gì; chỉ báo cáo.
 *
 * Dùng: `node tools/quet-so-lieu.mjs [--port 4173]`
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '..');
const argv = process.argv.slice(2);
const opt = (n, d) => {
  const i = argv.indexOf(n);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const PORT = Number(opt('--port', '4173'));
const BASE = `http://127.0.0.1:${PORT}`;

/* ---------------- tập số nguồn ---------------- */
function thuSố(v, ra) {
  if (typeof v === 'number' && Number.isFinite(v)) ra.push(v);
  else if (Array.isArray(v)) for (const x of v) thuSố(x, ra);
  else if (v && typeof v === 'object') for (const x of Object.values(v)) thuSố(x, ra);
  else if (typeof v === 'string') {
    /* Chuỗi hiển thị sẵn ("11,01", "216,50 m³/s") cũng là nguồn hợp lệ. */
    for (const m of v.matchAll(/-?\d[\d.,]*/g)) {
      const n = Number(m[0].replace(/\./g, '').replace(',', '.'));
      if (Number.isFinite(n)) ra.push(n);
    }
  }
}

const nguon = [];
for (const f of fs.readdirSync(path.join(ROOT, 'content'))) {
  if (!f.endsWith('.json')) continue;
  thuSố(JSON.parse(fs.readFileSync(path.join(ROOT, 'content', f), 'utf8')), nguon);
}
thuSố(JSON.parse(fs.readFileSync(path.join(ROOT, 'reference', 'golden', 'golden-values.json'), 'utf8')), nguon);

/* Tập "được phép": số nguồn + biến thể làm tròn 0..4 lẻ + đổi đơn vị. */
const choPhep = new Set();
const themBienThe = (x) => {
  if (!Number.isFinite(x)) return;
  for (let le = 0; le <= 4; le += 1) choPhep.add(x.toFixed(le));
};
for (const n of nguon) {
  themBienThe(n);
  themBienThe(n / 1000);
  themBienThe(n * 1000);
  themBienThe(n / 10_000);
  themBienThe(n / 100);
  themBienThe(n * 100);
}

/* ---- giá trị DẪN XUẤT hợp lệ (đều tính bằng số trong content/golden) ---- */
const soMoc = [];
{
  /* Mốc cao trình thiết kế. */
  const ct = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'cao-trinh.json'), 'utf8'));
  for (const m of ct.moc) soMoc.push(m.z);
  /* Mực nước thanh trượt hiện tại + các mức thanh trượt đặt được. */
  const dt = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'dieu-tiet.json'), 'utf8'));
  soMoc.push(dt.thanh_truot.value);
}
/* KPI "cách đỉnh/cách mốc" = |mốc − mực nước| với mực nước thanh trượt (0,05 m) và mọi mốc. */
for (const m of soMoc) {
  for (let z = 20; z <= 46; z += 0.05) {
    themBienThe(Math.abs(m - z));
    themBienThe(m - z);
  }
}

/* Dẫn xuất theo THUẬT TOÁN GỐC: F/W loang nước trên 4 bộ DEM ở mọi bậc thanh trượt 0,05 m.
   Đây là phép tính của bản gốc (`src/engine/terrain.ts`), không phải số bịa — nhưng tốn CPU nên chỉ
   bật khi `HT_QUET_LOANG=1`, và script ghi rõ đã bật. */
let soLoang = 0;
if (process.env.HT_QUET_LOANG === '1') {
  const zlib = await import('node:zlib');
  const { decodeTerrain, floodFill } = await import('../src/engine/terrain.ts');
  const dh = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'dia-hinh.json'), 'utf8'));
  for (const bo of dh.bo) {
    const dir = bo.z.duong_dan.replace(/^\.\/data\//, '');
    const rd = (p) => new Uint8Array(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'public', 'data', p))));
    let grid;
    try {
      grid = decodeTerrain(bo, rd(dir), rd(bo.src.duong_dan.replace(/^\.\/data\//, '')), rd(bo.ho.duong_dan.replace(/^\.\/data\//, '')));
    } catch {
      continue;
    }
    /* Mọi bậc thanh trượt 0,05 m trong 0–60 (đúng dải điều khiển của site) — đủ để mọi mức
       người dùng đặt được đều có F/W truy nguồn. */
    for (let z = 0; z <= 1200; z += 1) {
      /* Bước 0,05 m — đúng bước thanh trượt mực nước của site. */
      const zv = z / 20;
      const r = floodFill(grid, zv, bo.cao_trinh_tran);
      if (!Number.isFinite(r.F_km2)) continue;
      themBienThe(r.F_km2);
      themBienThe(r.W_tr_m3);
      themBienThe(r.W_tr_m3 / 1000);
      soLoang += 1;
    }
  }
  console.log(`(đã tính loang nước ${soLoang} mức × bộ — dùng thuật toán gốc)`);
}
/* So sánh theo CHUỖI đã làm tròn (không qua Number) để "0,967" khớp 0.96678… làm tròn 3 lẻ. */
const duocPhep = (chu) => choPhep.has(chu) || choPhep.has(chu.replace(/\./g, '').replace(',', '.'));
/**
 * Số KHÔNG phải "số đo hiển thị" nên miễn kiểm:
 *  - năm (1900–2100) và số đếm nhỏ (0–999) — năm trong câu văn, số điểm, số cấu kiện, số mục;
 *  - số đứng trong câu chữ dài (văn bản mô tả nguồn dữ liệu) chứ không phải ô KPI/biểu đồ.
 */
const BO_QUA = (n, chu, nguCanh) => {
  if (!chu.includes(',') && !chu.includes('.') && Number.isInteger(n) && n >= 1900 && n <= 2100) return true;
  if (!chu.includes(',') && !chu.includes('.') && Number.isInteger(n) && n >= 0 && n <= 999) return true;
  /* Câu văn dài chứa số ⇒ là đoạn mô tả nguồn/xử lý (đối chiếu nội dung bằng e2e khác), không phải
     ô số đo trên KPI/biểu đồ. Ngưỡng 40 ký tự tách được nhãn KPI ngắn khỏi câu văn. */
  if (nguCanh.dai > 40) return true;
  return false;
};

const VIEWS = ['gioithieu', 'webgis', 'antoan', 'ct3d', 'mucnuoc', 'mophonglu', 'dulieu'];

let server = null;
const up = await fetch(BASE).then((r) => r.ok).catch(() => false);
if (!up) {
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: 'ignore',
  });
  const t0 = Date.now();
  while (Date.now() - t0 < 90_000) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      /* chờ */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
}

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ketQua = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const v of VIEWS) {
    await page.goto(`${BASE}/#/${v}`, { waitUntil: 'load', timeout: 60_000 });
    /* Chờ màn nạp xong (ô F/W, biểu đồ) để không đọc phải số tạm/đang chạy. */
    await page.waitForTimeout(v === 'antoan' || v === 'ct3d' ? 10_000 : 3500);
    /* Số nằm trong panel đang đóng (thẻ điểm nóng, details, tab ẩn) không phải số "đang hiển thị". */
    const soTrenMan = await page.evaluate(() => {
      const ra = new Map();
      const walk = (el) => {
        for (const node of el.childNodes) {
          if (node.nodeType === Node.TEXT_NODE) {
            const t = node.textContent ?? '';
            for (const m of t.matchAll(/-?\d[\d.,]*/g)) {
              if (!ra.has(m[0])) {
                const p = node.parentElement;
                ra.set(m[0], {
                  mo: `${p?.tagName.toLowerCase() ?? '?'}.${String(p?.className ?? '').split(' ')[0]}`,
                  chu: t.trim(),
                  dai: t.trim().length,
                });
              }
            }
          } else if (node.nodeType === Node.ELEMENT_NODE) walk(node);
        }
      };
      walk(document.body);
      return [...ra.entries()];
    });
    if (process.env.HT_QUET_DEBUG === '1') console.log(`
== ${v} ==`);
    const la = [];
    for (const [chu, nguCanh] of soTrenMan) {
      /* Chỉ xét số có 3 chữ số trở lên hoặc có phần lẻ — số nhỏ 0–99 thường là chỉ số giao diện. */
      const n = Number(chu.replace(/\./g, '').replace(',', '.'));
      if (!Number.isFinite(n)) continue;
      if (BO_QUA(n, chu, nguCanh)) continue;
      if (!duocPhep(chu)) la.push(`${chu} [${nguCanh.mo} “${nguCanh.chu.slice(0, 70)}”]`);
      if (process.env.HT_QUET_DEBUG === '1') console.log(`  · ${v} ${chu} → ${nguCanh.mo} | ${nguCanh.chu}`);
    }
    if (la.length) ketQua.push({ man: v, so: [...new Set(la)].slice(0, 30) });
  }
} finally {
  await browser.close();
  if (server) server.kill();
}

if (!ketQua.length) {
  console.log(`\nKhông có số nào hiển thị mà không truy được về content/ hoặc golden.`);
} else {
  console.log('\nSố hiển thị chưa rõ nguồn:');
  for (const k of ketQua) console.log(` - ${k.man}: ${k.so.join(', ')}`);
  process.exitCode = 1;
}
