/**
 * offline-nhung.mjs — plugin Vite sinh module ảo `virtual:ht-nhung` cho bản offline 1 tệp.
 *
 * Đọc toàn bộ `content/*.json` (14 tài liệu) và `public/data/**` (27 tệp) lúc build, sinh một
 * module JS đăng ký chúng vào `src/content/nhung.ts`. Chỉ bật khi `HT_OFFLINE=1`.
 */
import fs from 'node:fs';
import path from 'node:path';

const MIME = {
  '.json': 'application/json',
  '.gz': 'application/gzip',
  '.bin': 'application/octet-stream',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

export function offlineNhung({ contentDir, dataDir }) {
  const maAo = 'virtual:ht-nhung';
  const maGiai = `\0${maAo}`;
  return {
    name: 'ht-offline-nhung',
    resolveId(id) {
      if (id === maAo) return maGiai;
      return null;
    },
    load(id) {
      if (id !== maGiai) return null;
      const content = {};
      for (const f of fs.readdirSync(contentDir)) {
        if (!f.endsWith('.json')) continue;
        content[f] = fs.readFileSync(path.join(contentDir, f), 'utf8');
      }
      const data = {};
      const mime = {};
      const them = (tep, khoa) => {
        data[khoa] = fs.readFileSync(tep).toString('base64');
        mime[khoa] = MIME[path.extname(tep)] ?? 'application/octet-stream';
      };
      const duyet = (dir, tienTo) => {
        for (const f of fs.readdirSync(dir)) {
          const abs = path.join(dir, f);
          const st = fs.statSync(abs);
          const khoa = `${tienTo}${f}`;
          if (st.isDirectory()) duyet(abs, `${khoa}/`);
          else them(abs, khoa);
        }
      };
      duyet(dataDir, 'data/');
      return `import { datKhoNhung } from '/src/content/nhung.ts';\ndatKhoNhung(${JSON.stringify({ content, data, mime })});\nexport default true;`;
    },
  };
}

export default offlineNhung;
