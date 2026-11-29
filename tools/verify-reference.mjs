#!/usr/bin/env node
/**
 * verify-reference.mjs — Kiểm tra reference/ không bị sửa tay và vẫn khớp file gốc.
 *   node tools/verify-reference.mjs
 * Thoát mã 0 nếu mọi sha256 khớp manifest.json và file gốc còn nguyên; ngược lại in danh sách lệch, thoát mã 1.
 * Dùng trong CI và trước mỗi lần build (npm run verify:ref).
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = path.join(ROOT, 'reference');
const sha = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
if (!fs.existsSync(path.join(REF, 'manifest.json'))) { console.error('Chưa có reference/manifest.json — chạy: node tools/extract-source.mjs'); process.exit(1); }
const m = JSON.parse(fs.readFileSync(path.join(REF, 'manifest.json'), 'utf8'));
const bad = [];
const src = path.join(ROOT, m.source.file);
if (!fs.existsSync(src)) bad.push(`Thiếu file gốc ${m.source.file}`);
else if (sha(src) !== m.source.sha256) bad.push(`File gốc ${m.source.file} đã thay đổi so với lúc tách (cần chạy lại extract với --force và rà soát)`);
for (const f of m.files) {
  const p = path.join(REF, f.path);
  if (!fs.existsSync(p)) bad.push(`Thiếu ${f.path}`);
  else if (sha(p) !== f.sha256) bad.push(`Đã bị sửa: ${f.path}`);
}
if (bad.length) { console.error('reference/ KHÔNG hợp lệ:\n - ' + bad.join('\n - ')); process.exit(1); }
console.log(`reference/ hợp lệ: ${m.files.length} file khớp sha256, file gốc nguyên vẹn.`);
