import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Cấu hình Vite cho HT-HydroTwin.
 * - `base: './'` để bản build tĩnh chạy được cả ở gốc tên miền lẫn trong thư mục con / mở bằng file://.
 * - HashRouter do ứng dụng tự quản; dev server không cần fallback lịch sử.
 * - Chunk tách theo màn (3D, bản đồ, quản trị) — các màn chưa làm sẽ tách tự động theo import động.
 */

const ROOT = import.meta.dirname;
const CONTENT_DIR = path.join(ROOT, 'content');

/**
 * `content/` là nguồn nội dung đã xuất bản, nằm ở gốc dự án (không phải `public/`).
 * Plugin này: (1) phục vụ `/content/*` khi dev; (2) chép nguyên thư mục vào `dist/content`
 * khi build — kể cả khi trang quản trị ghi lại file lúc chạy, lần build sau vẫn lấy bản mới.
 */
function contentPlugin(): Plugin {
  return {
    name: 'ht-content',
    configureServer(server) {
      server.middlewares.use('/content', (req, res, next) => {
        const rel = decodeURIComponent((req.url || '/').split('?')[0] || '/');
        const abs = path.join(CONTENT_DIR, rel);
        if (!abs.startsWith(CONTENT_DIR) || !fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(abs).pipe(res);
      });
    },
    closeBundle() {
      const outDir = path.join(ROOT, 'dist', 'content');
      fs.mkdirSync(outDir, { recursive: true });
      for (const name of fs.readdirSync(CONTENT_DIR)) {
        if (!name.endsWith('.json')) continue;
        fs.copyFileSync(path.join(CONTENT_DIR, name), path.join(outDir, name));
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), contentPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(ROOT, 'src'),
      '@shared': path.resolve(ROOT, 'shared'),
    },
  },
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('three')) return 'three';
          if (id.includes('leaflet')) return 'leaflet';
          if (id.includes('@radix-ui')) return 'radix';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('motion') || id.includes('framer-motion')) return 'motion';
          return undefined;
        },
      },
    },
  },
});
