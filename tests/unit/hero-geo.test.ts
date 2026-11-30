import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/**
 * Hình học phần đầu trang Giới thiệu phải khớp đúng DEM 2026.
 * Chạy lại generator ở chế độ `--check` (chỉ so, không ghi) — bắt lỗi "sửa tay file asset"
 * hoặc "quên sinh lại sau khi đổi dữ liệu địa hình" (CLAUDE.md §1.4 — không sửa tay dữ liệu sinh ra).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');

describe('hình học đầu trang Giới thiệu', () => {
  it('src/assets/dong-muc-2026.json khớp DEM 2026 đang có', () => {
    const res = spawnSync(process.execPath, [path.join(ROOT, 'tools', 'gen-hero-dong-muc.mjs'), '--check'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(res.stderr.trim()).toBe('');
    expect(res.status, res.stdout + res.stderr).toBe(0);
    expect(res.stdout).toContain('khớp');
  });

  it('khung vẽ có đủ các mức nước đã đăng ký và đường đồng mức', () => {
    const geo = JSON.parse(fs.readFileSync(path.join(ROOT, 'src', 'assets', 'dong-muc-2026.json'), 'utf8')) as {
      viewbox: { w: number; h: number };
      diem_sau: number[];
      dong_muc: { z: number; d: string }[];
      nuoc: { z: number; nhan: string; ten: string; d: string }[];
    };
    expect(geo.viewbox.w).toBe(760);
    expect(geo.viewbox.h).toBeGreaterThan(100);
    expect(geo.diem_sau).toHaveLength(2);
    expect(geo.dong_muc.length).toBeGreaterThan(5);
    expect(geo.dong_muc.every((l) => l.d.startsWith('M'))).toBe(true);

    // Ba mức nước = ba mốc đã đăng ký: MNC, mực nước lúc bay, MNDBT.
    expect(geo.nuoc.map((n) => n.z)).toEqual([26.5, 37.15, 41.1]);
    expect(geo.nuoc.map((n) => n.nhan)).toEqual(['MNC', 'Mực nước lúc bay', 'MNDBT']);
    expect(geo.nuoc.every((n) => n.d.length > 0)).toBe(true);
  });
});
