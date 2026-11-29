import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CONTENT_DOCS } from '../../src/content/content-registry.ts';

/**
 * Mọi file trong content/ phải khớp schema zod tương ứng (CLAUDE.md §4.2).
 * Đây là "hợp đồng" giữa trang quản trị và site: schema sai ⇒ build/test đỏ.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const CONTENT = path.join(ROOT, 'content');

describe('schema nội dung — mọi tài liệu trong content/ hợp lệ', () => {
  for (const [key, def] of Object.entries(CONTENT_DOCS)) {
    it(`${key} (${def.file}) hợp lệ theo zod`, () => {
      const abs = path.join(CONTENT, def.file);
      expect(fs.existsSync(abs), `thiếu ${def.file}`).toBe(true);
      const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
      const parsed = def.schema.safeParse(raw);
      if (!parsed.success) {
        const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');
        expect.fail(`Schema ${key} lỗi:\n${msg}`);
      }
      expect(parsed.success).toBe(true);
    });
  }

  it('không có file lạ trong content/ (ngoài danh sách đã khai)', () => {
    const known = new Set<string>(Object.values(CONTENT_DOCS).map((d) => d.file));
    const extra = fs.readdirSync(CONTENT).filter((f) => f.endsWith('.json') && !known.has(f));
    expect(extra, `file chưa khai schema: ${extra.join(', ')}`).toEqual([]);
  });

  it('mỗi tài liệu là JSON đọc được, xuống dòng LF, kết thúc bằng newline', () => {
    for (const def of Object.values(CONTENT_DOCS)) {
      const buf = fs.readFileSync(path.join(CONTENT, def.file));
      expect(buf.includes(13), `${def.file} có CR`).toBe(false);
      expect(buf[buf.length - 1], `${def.file} không kết thúc bằng \\n`).toBe(10);
    }
  });
});
