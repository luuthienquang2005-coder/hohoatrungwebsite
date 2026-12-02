#!/usr/bin/env node
/**
 * offline-inline.ts — gộp bản build offline 1 tệp.
 *
 * Chạy: `npm run build:offline`. Sau khi `vite build` (với `HT_OFFLINE=1`) sinh `dist-offline/`,
 * script này:
 *  1. đọc `index.html` đã có toàn bộ JS/CSS nhúng;
 *  2. chèn favicon nếu có;
 *  3. ghi ra `release/HoaTrung-Twin_TrinhChieu.html` (mở bằng file:// là chạy).
 *
 * KHÔNG dùng thư viện ngoài.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIST = path.join(ROOT, "dist-offline");
const OUT = path.join(ROOT, "release", "HoaTrung-Twin_TrinhChieu.html");

const html = path.join(DIST, "index.html");
if (!fs.existsSync(html)) {
  console.error("Thiếu dist-offline/index.html — chạy `vite build` với HT_OFFLINE=1 trước.");
  process.exit(1);
}
let noiDung = fs.readFileSync(html, "utf8");

/* Favicon: nhúng thẳng thành data URI (link trong <head> không đi qua bộ nạp dữ liệu). */
noiDung = noiDung.replace(/<link rel="icon"[^>]*href="([^"]+)"[^>]*\/?>/g, (ca, href) => {
  const rel = href.replace(/^\.\//, '');
  const tep = rel.startsWith('data/') ? path.join(DIST, rel) : null;
  if (!tep || !fs.existsSync(tep)) return ca;
  const mime = rel.endsWith('.png') ? 'image/png' : rel.endsWith('.webp') ? 'image/webp' : 'image/x-icon';
  const b64 = fs.readFileSync(tep).toString('base64');
  return `<link rel="icon" type="${mime}" href="data:${mime};base64,${b64}" />`;
});

/* Dọn mọi tham chiếu tới tệp ngoài còn sót (font, ảnh trong public/) — bản 1 tệp phải tự chạy. */
const conNgoai = [...noiDung.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((m) => m[1]);
if (conNgoai.length) {
  console.warn("Còn tham chiếu tệp ngoài:", [...new Set(conNgoai)].join(", "));
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, noiDung, "utf8");
const kb = Math.round(fs.statSync(OUT).size / 1024);
console.log(`Đã ghi ${path.relative(ROOT, OUT)} (${kb} KB)${conNgoai.length ? " — CHÚ Ý: còn tệp ngoài" : ""}`);
