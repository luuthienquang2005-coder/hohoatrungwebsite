#!/usr/bin/env node
/**
 * build-offline.mjs — dựng bản offline 1 tệp (`npm run build:offline`).
 *
 * 1. `vite build` với HT_OFFLINE=1 và outDir `dist-offline` (nội dung + dữ liệu nhúng base64,
 *    JS/CSS gộp vào HTML bằng vite-plugin-singlefile).
 * 2. Ghi `release/HoaTrung-Twin_TrinhChieu.html`.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const r = spawnSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--outDir", "dist-offline", "--emptyOutDir"], {
  cwd: ROOT,
  stdio: "inherit",
  env: { ...process.env, HT_OFFLINE: "1" },
});
if (r.status !== 0) process.exit(r.status ?? 1);
const r2 = spawnSync(process.execPath, ["tools/offline-inline.mjs"], { cwd: ROOT, stdio: "inherit" });
process.exit(r2.status ?? 0);
