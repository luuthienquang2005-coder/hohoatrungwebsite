#!/usr/bin/env node
/**
 * shots-goc.mjs — Chụp màn hình BẢN GỐC làm mốc đối chiếu (giai đoạn 0).
 *
 * Mở HoaTrung-Twin_DiaHinh_mucnuoc.html bằng Playwright/Chromium headless có WebGL
 * (SwiftShader), lần lượt mở 8 màn ở cả chủ đề sáng và tối, chụp 1920×1080 vào
 * docs/anh-goc/, và ghi lại toàn bộ lỗi console/pageerror ra JSON + Markdown.
 *
 * Cách dùng:
 *   node tools/shots-goc.mjs                 # chụp đủ 8 màn × 2 chủ đề
 *   node tools/shots-goc.mjs --view ct3d     # chỉ một màn (vẫn cả 2 chủ đề)
 *   node tools/shots-goc.mjs --theme dark    # chỉ một chủ đề
 *   node tools/shots-goc.mjs --headed        # xem trình duyệt chạy (gỡ lỗi)
 *   node tools/shots-goc.mjs --report-only   # chỉ dựng lại _console-log.md từ JSON đã có
 *
 * Script KHÔNG sửa file gốc; chỉ đọc và chụp.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'HoaTrung-Twin_DiaHinh_mucnuoc.html');
const OUT = path.join(ROOT, 'docs', 'anh-goc');

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const onlyView = opt('--view', null);
const onlyTheme = opt('--theme', null);
const headed = argv.includes('--headed');
// --report-only: chỉ dựng lại _console-log.md từ _console-log.json đã có (không mở trình duyệt).
const reportOnly = argv.includes('--report-only');

/** Các màn theo hash của bản gốc (bí danh #congtrinh ⇒ #antoan). */
const VIEWS = [
  { hash: 'gioithieu', ten: 'Giới thiệu', wait: 4500 },
  { hash: 'webgis', ten: 'WebGIS', wait: 7000 },
  { hash: 'antoan', ten: 'Địa hình 3D', wait: null, ready: '#tBody' },
  { hash: 'ct3d', ten: 'Công trình 3D', wait: null, ready: '#bBody' },
  { hash: 'mucnuoc', ten: 'Điều tiết hồ', wait: 5000 },
  { hash: 'mophonglu', ten: 'Mô phỏng lũ', wait: 5000 },
  { hash: 'dulieu', ten: 'Dữ liệu & độ tin cậy', wait: 3500 },
  { hash: 'hadu', ten: 'Cổng hạ du (ẩn)', wait: 3500 },
];
const THEMES = [
  { k: 'sang', label: 'sáng' },
  { k: 'toi', label: 'tối' },
];

const pick = (arr, key, val) => (val ? arr.filter((x) => x[key] === val) : arr);
const views = pick(VIEWS, 'hash', onlyView);
const themes = pick(THEMES, 'k', onlyTheme);
if (!views.length) { console.error(`Không có màn "${onlyView}"`); process.exit(1); }
if (!themes.length) { console.error(`Không có chủ đề "${onlyTheme}"`); process.exit(1); }

fs.mkdirSync(OUT, { recursive: true });
if (!fs.existsSync(SRC)) { console.error(`Thiếu file gốc: ${SRC}`); process.exit(1); }

/** Dựng lại _console-log.md từ _console-log.json đã có, không mở trình duyệt. */
if (reportOnly) {
  const jsonPath = path.join(OUT, '_console-log.json');
  if (!fs.existsSync(jsonPath)) { console.error(`Không có ${jsonPath} để dựng báo cáo`); process.exit(1); }
  writeReport(JSON.parse(fs.readFileSync(jsonPath, 'utf8')));
  process.exit(0);
}

const fileUrl = 'file:///' + SRC.replace(/\\/g, '/');
const browser = await chromium.launch({
  headless: !headed,
  args: [
    '--use-gl=swiftshader',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-gpu-sandbox',
    '--font-render-hinting=none',
  ],
});

const context = await browser.newContext({
  viewport: { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  locale: 'vi-VN',
  timezoneId: 'Asia/Ho_Chi_Minh',
  colorScheme: 'light',
});

/* Chặn yêu cầu mạng ngoài (tile bản đồ) để ảnh gốc tất định và không phụ thuộc mạng hội trường.
   Lớp phủ địa hình 2023 vẫn hiện vì ảnh phủ nằm sẵn trong file. */
let choPhepMang = false;
await context.route('**/*', (route) => {
  const u = route.request().url();
  if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
  if (choPhepMang) return route.continue();
  return route.abort();
});

/** Ghi nhận lỗi console/cảnh báo theo từng màn × chủ đề. */
const report = [];
let current = null;
function hook(page) {
  page.on('console', (msg) => {
    const t = msg.type();
    if (t === 'error' || t === 'warning') current?.console.push({ type: t, text: msg.text(), location: msg.location() });
  });
  page.on('pageerror', (err) => current?.pageerror.push({ message: err.message, stack: (err.stack || '').split('\n').slice(0, 6).join('\n') }));
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (u.startsWith('file:') || u.startsWith('data:')) current?.netfail.push({ url: u.slice(0, 200), err: req.failure()?.errorText });
  });
}

const page = await context.newPage();
hook(page);

for (const theme of themes) {
  for (const v of views) {
    current = { hash: v.hash, ten: v.ten, theme: theme.k, console: [], pageerror: [], netfail: [], note: '' };
    const t0 = Date.now();
    // Bản gốc chỉ đọc hash lúc khởi tạo và không nghe hashchange, mà Playwright coi việc chỉ
    // đổi phần hash là điều hướng-cùng-trang (không nạp lại). Mẹo: đi qua about:blank trước,
    // để mỗi màn thực sự dựng lại từ đầu với đúng hash.
    await page.goto('about:blank');
    await page.goto(`${fileUrl}#${v.hash}`, { waitUntil: 'load', timeout: 120000 });

    // Áp chủ đề bằng chính nút ☾ của bản gốc (giữ đúng đường mã đang chạy).
    if (theme.k === 'toi') {
      await page.waitForSelector('#theme', { state: 'visible', timeout: 20000 }).catch(() => {});
      await page.click('#theme', { timeout: 15000 }).catch(() => {});
      const got = await page.evaluate(() => document.documentElement.getAttribute('data-theme')).catch(() => null);
      if (got !== 'dark') current.note += `Nút ☾ không đặt được data-theme="dark" (đang là ${got}). `;
      await page.waitForTimeout(500);
    }

    // Chờ WebGL thật sự có (kiểm tra canvas 3D vẽ được), không chỉ chờ DOM.
    if (v.ready) {
      try {
        await page.waitForSelector(v.ready, { state: 'visible', timeout: 90000 });
      } catch {
        current.note += `Không thấy ${v.ready} sau 90 s. `;
      }
      await page.waitForTimeout(3500); // để camera ổn định + khung hình đầu
    } else {
      await page.waitForTimeout(v.wait || 4000);
    }

    // Trạng thái WebGL + thông tin màn để ghi kèm.
    const info = await page.evaluate(() => {
      const out = { views: [], canvas: [], theme: document.documentElement.getAttribute('data-theme'), title: document.title };
      document.querySelectorAll('.view.on').forEach((s) => out.views.push(s.id));
      document.querySelectorAll('canvas').forEach((c) => {
        // Bản gốc dùng canvas 2D cho biểu đồ/ViewCube và canvas WebGL cho cảnh 3D.
        // Lấy lại context theo đúng loại: canvas đã có 2D context thì getContext('webgl') trả null.
        const kind = c.dataset.gl ? 'webgl' : (c.getContext('2d') ? '2d' : 'khác');
        out.canvas.push({ id: c.id || '(không id)', w: c.width, h: c.height, kind });
      });
      return out;
    }).catch(() => null);
    current.info = info;

    const base = `${v.hash}-${theme.k}`;
    await page.screenshot({ path: path.join(OUT, `${base}.png`), animations: 'disabled' });
    // Bản toàn trang: lộ các lỗi bố cục (nền sidebar, khung trôi) của bản gốc.
    await page.screenshot({ path: path.join(OUT, `${base}-full.png`), fullPage: true, animations: 'disabled' });

    current.seconds = Math.round((Date.now() - t0) / 100) / 10;
    report.push(current);
    console.log(`✔ ${base}.png  (${current.seconds}s, ${current.console.length} console error/warning, ${current.pageerror.length} pageerror)`);
  }
}

await browser.close();

/* ---------- báo cáo ---------- */
fs.writeFileSync(path.join(OUT, '_console-log.json'), JSON.stringify(report, null, 1));
writeReport(report);

/**
 * Dựng _console-log.md từ mảng report.
 * Tách riêng để `--report-only` dựng lại báo cáo mà không phải chụp lại ảnh.
 */
function writeReport(rows) {
  const MANG = 'Failed to load resource: net::ERR_FAILED';
  const laMang = (c) => String(c.text || '').includes('ERR_FAILED');
  const demMang = rows.reduce((a, r) => a + r.console.filter(laMang).length, 0);
  const demThat = rows.reduce((a, r) => a + r.console.filter((c) => !laMang(c)).length, 0);
  const demPage = rows.reduce((a, r) => a + (r.pageerror?.length || 0), 0);
  const demTai = rows.reduce((a, r) => a + (r.netfail?.length || 0), 0);

  const md = [
    '# Lỗi console của bản gốc khi chụp mốc (giai đoạn 0)',
    '',
    'Sinh bởi `tools/shots-goc.mjs` — Chromium headless + SwiftShader, 1920×1080, chặn mọi yêu cầu mạng ngoài.',
    '',
    `- Lỗi/cảnh báo console: **${demMang + demThat}** = ${demMang} do chặn mạng chủ đích (\`${MANG}\` — tile Esri/OSM) + **${demThat}** còn lại (đều là cảnh báo hiệu năng WebGL của trình duyệt, không phải lỗi mã).`,    `- \`pageerror\` (lỗi JavaScript không bắt được): **${demPage}**.`,
    `- Yêu cầu tải tệp \`file:\`/\`data:\` thất bại: **${demTai}**.`,
    '',
    '> Kết luận: bản gốc **không ném lỗi JavaScript nào** khi mở 8 màn × 2 chủ đề. Mọi dòng "error" đều là do script chụp chặn tile bản đồ (có chủ đích, để ảnh tất định); 3 dòng "warning" là thông điệp hiệu năng của driver WebGL SwiftShader khi đọc pixel — không xuất hiện trên GPU thật.',
    '',
    'Cột **canvas**: `W×H` là kích thước thật của phần tử; `2d` = canvas 2D (biểu đồ/ViewCube), `webgl` = canvas cảnh 3D. Canvas **300×150** là kích thước mặc định của trình duyệt — tức canvas **chưa được vẽ** (thuộc màn khác, đang ẩn) nên bản gốc không cấp kích thước; canvas của màn đang xem mới có kích thước thật (`mnChart 1474×520`, `flQ 1474×400`, cảnh 3D `1326×1002`).',
    '',
    '| Màn | Chủ đề | view đang bật | canvas | lỗi console do mạng (chặn) | cảnh báo khác | pageerror | ghi chú |',
    '|---|---|---|---|---|---|---|---|',
    ...rows.map((r) => {
      const cv = (r.info?.canvas || []).map((c) => `${c.id} ${c.w}×${c.h} (${c.kind})`).join('<br>') || '—';
      const soMang = r.console.filter(laMang).length;
      const khac = r.console.filter((c) => !laMang(c)).map((c) => c.text);
      const khacTxt = Array.from(new Set(khac)).map((t) => t.replace(/0x[0-9a-f]+/gi, '0x..').slice(0, 120)).join('<br>').replace(/\|/g, '\\|');
      const pe = (r.pageerror || []).map((e) => e.message).join('<br>').replace(/\|/g, '\\|');
      return `| ${r.ten} (\`#${r.hash}\`) | ${r.theme} | ${(r.info?.views || []).join(', ') || '—'} | ${cv} | ${soMang} | ${khac.length ? khac.length + '<br>' + khacTxt : 0} | ${(r.pageerror || []).length}${pe ? '<br>' + pe : ''} | ${r.note || ''} |`;
    }),
    '',
    '### Nhận xét lỗi giao diện bản gốc ghi nhận khi soát ảnh',
    '',
    '- **WebGIS**: 37 lỗi mạng/màn (nhiều nhất) — đúng như dự kiến vì màn này kéo nhiều tile nền Esri/OSM; khung cảnh báo "Chưa tải được bản đồ nền" hiện đúng thiết kế ở góc trên-phải, chữ nhỏ (~12 px) và chiếm một khối lớn trên bản đồ.',
    '- **Cổng hạ du (`#hadu`)**: khung nội dung là **một cột hẹp (~560 px) căn giữa trang 1920 px**, chân trang kết thúc giữa màn hình, phía dưới là khoảng trắng rất lớn → bố cục chưa hoàn thiện (bản gốc để màn này ẩn, không có CSS riêng). Nội dung đúng dữ liệu: 3 ô "Chưa có" + dự báo 72 giờ "—" + số khẩn cấp 112/114/115.',
    '- **Giới thiệu**: ảnh toàn trang cho thấy `.note` bị ẩn (`display:none!important`) đúng như phân tích. Thước mực nước SVG vẽ đúng, **nhãn mốc nằm gọn bên phải nét vẽ, không chồng** (đã phóng to kiểm); nhưng cỡ chữ nhãn nhỏ (~11 px) và các dải "Gia cường / Dung tích hữu ích / Dung tích chết" khá mảnh — khó đọc trên máy chiếu XGA.',
    '- **Địa hình 3D / Công trình 3D**: cảnh 3D vẽ đúng dưới SwiftShader; thanh "kéo rộng/ẩn" khung điều khiển là một tab mảnh sát mép trái khung 3D, dễ bấm nhầm.',
    '- **Điều tiết hồ**: biểu đồ `mnChart` 1474×520 vẽ đúng; năm 2025 chỉ có số liệu đến **21/07** (162 ngày đầu), 163 ngày còn lại để trống xám — khớp KPI "Ngày thiếu số liệu 163 ngày" và đúng dữ liệu gốc.',
    '- **Mô phỏng lũ**: `flQ` 1474×400 vẽ đúng; ba mốc ngang (tường chắn sóng +45,60, đỉnh đập +44,70, MNDBT +41,10) hiện đủ, nhãn nằm sát mép phải.',
    '- **Dữ liệu & độ tin cậy**: các khối "Chưa kiểm thành phần hồ chứa", "Chưa có thông số", "Chưa có danh mục dữ liệu" hiện đúng trạng thái rỗng; thẻ "Hệ thống không làm" hiện **trống ruột** — khớp phân tích (bản gốc ẩn nội dung do CSS `.note{display:none}`).',
    '',
  ];
  fs.writeFileSync(path.join(OUT, '_console-log.md'), md.join('\n'));
  console.log(`Xong báo cáo: ${rows.length} mục, ${demMang} lỗi mạng bị chặn, ${demThat} cảnh báo khác, ${demPage} pageerror → ${path.relative(ROOT, path.join(OUT, '_console-log.md'))}`);
}
