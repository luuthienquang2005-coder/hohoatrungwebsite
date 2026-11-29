#!/usr/bin/env node
/**
 * run-vitest.mjs — chạy Vitest với `cwd` đã chuẩn hoá chữ hoa/thường trên Windows.
 *
 * Vì sao cần: Vitest 5 + Vite 8 trên Windows tách module qua URL `file:///D:/...` (lấy từ `root`
 * do Vite chuẩn hoá), nhưng Node ESM lại ghi nhớ module theo `cwd` gốc `file:///d:/...`. Khi hai
 * chuỗi khác chữ hoa, file test bị nạp HAI lần (một lần rỗng) → `describe` của vitest là undefined
 * và mọi file có `import` đều báo `Cannot read properties of undefined (reading 'config')`.
 * Chạy `npm test` trực tiếp từ ổ đĩa viết thường là dính lỗi này.
 *
 * Cách sửa: `fs.realpathSync.native()` trả đúng chữ hoa của ổ đĩa trên đĩa, spawn Vitest với cwd
 * đó. Không đổi cấu hình test, không đổi nội dung test. Mọi tham số dòng lệnh được chuyển tiếp.
 *
 * Dùng:
 *   node tools/run-vitest.mjs                    # = vitest run
 *   node tools/run-vitest.mjs tests/golden       # = vitest run tests/golden
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fs.realpathSync.native(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
const vitest = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
if (!fs.existsSync(vitest)) {
  console.error('Không thấy node_modules/vitest — chạy `npm install` trước.');
  process.exit(1);
}
const args = process.argv.slice(2);
const res = spawnSync(process.execPath, [vitest, 'run', ...args], { cwd: ROOT, stdio: 'inherit' });
process.exit(res.status ?? 1);
