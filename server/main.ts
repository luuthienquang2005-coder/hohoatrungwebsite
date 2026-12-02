/**
 * main.ts — chạy máy chủ thật (`npm start`): phục vụ `dist/` + API quản trị.
 *
 * Biến môi trường (không bắt buộc trừ khi HTTPS):
 *   HT_PORT      cổng (mặc định 3000)
 *   HT_HOST      địa chỉ lắng nghe (mặc định 0.0.0.0)
 *   HT_HTTPS=1   bật cookie Secure (đặt sau proxy HTTPS)
 *   HT_MAP_*     thêm nguồn tile vào CSP
 */
import path from 'node:path';
import { taoServer } from './api.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.HT_PORT ?? 3000);
const host = process.env.HT_HOST ?? '0.0.0.0';
const secure = process.env.HT_HTTPS === '1';

const app = await taoServer({
  contentDir: path.join(ROOT, 'content'),
  distDir: path.join(ROOT, 'dist'),
  dbFile: path.join(ROOT, 'server', 'data.db'),
  secure,
  logger: true,
});

await app.listen({ port, host });
console.info(`HT-HydroTwin: http://${host === '0.0.0.0' ? 'localhost' : host}:${port}`);
