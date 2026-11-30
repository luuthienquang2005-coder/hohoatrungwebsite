#!/usr/bin/env node
/**
 * check-contrast.mjs — kiểm mọi cặp chữ/nền ở cả hai chủ đề và chế độ máy chiếu (CLAUDE.md §7, §11):
 *   - chữ thường ≥ 4,5:1
 *   - thành phần UI (viền, đường kẻ) ≥ 3:1
 *
 * Đọc token trực tiếp từ `src/styles/tokens.css` để khi đổi màu, script tự kiểm đúng giá trị mới.
 * Không phụ thuộc thư viện ngoài. Thoát mã 1 nếu có cặp không đạt.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CSS = fs.readFileSync(path.join(ROOT, 'src', 'styles', 'tokens.css'), 'utf8');

/* ---------- tách token theo khối chủ đề ---------- */
function blockAfter(selector) {
  const idx = CSS.indexOf(selector);
  if (idx < 0) throw new Error(`Không thấy khối ${selector} trong tokens.css`);
  const open = CSS.indexOf('{', idx);
  let depth = 0;
  for (let i = open; i < CSS.length; i++) {
    if (CSS[i] === '{') depth++;
    else if (CSS[i] === '}') {
      depth--;
      if (depth === 0) return CSS.slice(open + 1, i);
    }
  }
  throw new Error(`Khối ${selector} không đóng`);
}

function parseVars(block) {
  const vars = {};
  for (const m of block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
  return vars;
}

const base = parseVars(blockAfter(':root {'));
const dark = { ...base, ...parseVars(blockAfter(":root[data-theme='dark'] {")) };
// Chế độ máy chiếu cộng dồn như trình duyệt: khối [data-projector] rồi khối
// [data-projector][data-theme=dark] (độ đặc hiệu cao hơn nên thắng ở chủ đề tối).
const projLight = parseVars(blockAfter(":root[data-projector='1'] {"));
const projDark = parseVars(blockAfter(":root[data-projector='1'][data-theme='dark'] {"));
const projectorLight = { ...base, ...projLight };
const projectorDark = { ...dark, ...projLight, ...projDark };

/* ---------- màu ---------- */
function parseColor(v, vars, seen = 0) {
  if (!v || seen > 12) return null;
  v = v.trim();
  let m = v.match(/^var\(--([\w-]+)\)$/);
  if (m) return parseColor(vars[m[1]], vars, seen + 1);
  m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  m = v.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*\)$/);
  if (m) return [+m[1], +m[2], +m[3]];
  return null;
}

const lum = ([r, g, b]) => {
  const f = (c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

function contrast(a, b) {
  const la = lum(a);
  const lb = lum(b);
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/* ---------- các cặp cần kiểm ---------- */
/** [chữ, nền, ngưỡng, mô tả] */
const TEXT_PAIRS = [
  ['ink', 'bg', 1, 'chữ chính / nền trang'],
  ['ink', 'surface', 1, 'chữ chính / bề mặt'],
  ['ink', 'surface-2', 1, 'chữ chính / bề mặt 2'],
  ['ink-2', 'bg', 1, 'chữ phụ / nền trang'],
  ['ink-2', 'surface', 1, 'chữ phụ / bề mặt'],
  ['ink-3', 'surface', 1, 'chữ mờ / bề mặt'],
  ['ink-3', 'bg', 1, 'chữ mờ / nền trang'],
  ['ink-3', 'surface-2', 1, 'chữ mờ / bề mặt 2'],
  ['accent', 'bg', 1, 'liên kết / nền trang'],
  ['accent', 'surface', 1, 'liên kết / bề mặt'],
  ['accent-ink', 'accent', 1, 'chữ trên nút nhấn'],
  ['ok', 'surface', 1, 'trạng thái OK / bề mặt'],
  ['warn', 'surface', 1, 'trạng thái cảnh báo / bề mặt'],
  ['bad', 'surface', 1, 'trạng thái lỗi / bề mặt'],
  ['c-tuong', 'surface', 1, 'tường chắn sóng / bề mặt'],
  ['c-dinh', 'surface', 1, 'đỉnh đập / bề mặt'],
  ['c-mndgc', 'surface', 1, 'MNDGC / bề mặt'],
  ['c-mndbt', 'surface', 1, 'MNDBT / bề mặt'],
  ['c-mnc', 'surface', 1, 'MNC / bề mặt'],
  ['c-qden', 'surface', 1, 'Q đến / bề mặt'],
  ['c-qxa', 'surface', 1, 'Q xả / bề mặt'],
  ['c-zho', 'surface', 1, 'Z hồ / bề mặt'],
  ['c-mndgc', 'bg', 1, 'MNDGC / nền trang'],
  ['c-mndbt', 'bg', 1, 'MNDBT / nền trang'],
  ['c-mnc', 'bg', 1, 'MNC / nền trang'],
  ['c-qden', 'bg', 1, 'Q đến / nền trang'],
  ['c-qxa', 'bg', 1, 'Q xả / nền trang'],
  ['c-zho', 'bg', 1, 'Z hồ / nền trang'],
  ['earth', 'surface', 1, 'đất/công trình / bề mặt'],
  // bí danh của module vẽ biểu đồ (tên biến giữ theo bản gốc)
  ['mute', 'panel', 1, 'nhãn biểu đồ mờ / panel'],
  ['mnLine', 'panel', 1, 'đường mực nước / panel'],
  ['mcWaterTop', 'surface', 1, 'mực nước mặt cắt / bề mặt'],
  ['stBar', 'surface', 1, 'cột thống kê / bề mặt'],
  ['stHi', 'surface', 1, 'cột cao nhất / bề mặt'],
  ['stLo', 'surface', 1, 'cột thấp nhất / bề mặt'],
];

/** Thành phần UI ≥ 3:1 */
const UI_PAIRS = [
  ['line-strong', 'surface', 3, 'viền mạnh / bề mặt'],
  ['line-strong', 'bg', 3, 'viền mạnh / nền trang'],
  ['accent', 'surface', 3, 'nhấn (viền/thanh) / bề mặt'],
];

const TEXT_MIN = 4.5;

const MODES = [
  ['sáng', base],
  ['tối', dark],
  ['máy chiếu · sáng', projectorLight],
  ['máy chiếu · tối', projectorDark],
];

let fails = 0;
const rows = [];

for (const [modeName, vars] of MODES) {
  for (const [fg, bg, , label] of TEXT_PAIRS) {
    const a = parseColor(vars[fg], vars);
    const b = parseColor(vars[bg], vars);
    if (!a || !b) {
      fails++;
      rows.push(['✗', modeName, label, `không phân giải được ${fg} hoặc ${bg}`]);
      continue;
    }
    const r = contrast(a, b);
    const ok = r >= TEXT_MIN;
    if (!ok) fails++;
    rows.push([ok ? '✓' : '✗', modeName, label, r.toFixed(2) + ':1']);
  }
  for (const [fg, bg, min, label] of UI_PAIRS) {
    const a = parseColor(vars[fg], vars);
    const b = parseColor(vars[bg], vars);
    if (!a || !b) {
      fails++;
      rows.push(['✗', modeName, label, 'không phân giải được màu']);
      continue;
    }
    const r = contrast(a, b);
    const ok = r >= min;
    if (!ok) fails++;
    rows.push([ok ? '✓' : '✗', modeName, label, r.toFixed(2) + ':1 (cần ≥ ' + min + ')']);
  }
}

/* ---------- in báo cáo ---------- */
const w = (s, n) => String(s).padEnd(n);
console.log(`${w('', 2)}${w('chế độ', 18)}${w('cặp', 34)}tương phản`);
for (const [m, mode, label, val] of rows) console.log(`${w(m, 2)}${w(mode, 18)}${w(label, 34)}${val}`);

if (fails) {
  console.error(`\n✗ ${fails} cặp KHÔNG đạt WCAG AA.`);
  process.exit(1);
}
console.log(`\n✓ Tất cả ${rows.length} cặp đạt WCAG AA (chữ ≥ ${TEXT_MIN}:1, UI ≥ 3:1) ở 4 chế độ.`);
