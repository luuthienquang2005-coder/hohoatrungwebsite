import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

import { gunzip, hasDecompressionStream } from '../../src/engine/gunzip.ts';
import { profileToCsv } from '../../src/engine/terrain.ts';

/**
 * Giai đoạn 5 — những chỗ dễ vỡ khi chuyển màn Địa hình 3D sang worker:
 *
 *  1. `gunzip()` nhận diện magic header. Máy chủ tĩnh gắn `Content-Encoding: gzip` cho file
 *     `*.bin.gz`, trình duyệt giải nén sẵn — giải nén lần hai sẽ hỏng dữ liệu (lỗi thật đã gặp).
 *  2. `profileToCsv()` giữ đúng thứ tự cột, BOM, số lẻ và dấu chấm như bản gốc.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');

describe('gunzip — không giải nén hai lần', () => {
  it('dữ liệu đã giải nén (không có magic header) được trả nguyên vẹn', async () => {
    const raw = new Uint8Array([0, 0, 0, 0, 12, 240, 7, 33, 0, 0]);
    const out = await gunzip(raw);
    expect(out).toBe(raw);
  });

  it('mảng rỗng / quá ngắn đi qua không lỗi', async () => {
    for (const n of [0, 1, 2]) {
      const raw = new Uint8Array(n);
      await expect(gunzip(raw)).resolves.toBe(raw);
    }
  });

  it('mảng bắt đầu bằng 1f 8b nhưng byte thứ ba khác 08 thì không coi là gzip', async () => {
    const raw = new Uint8Array([0x1f, 0x8b, 0x00, 1, 2, 3]);
    await expect(gunzip(raw)).resolves.toBe(raw);
  });

  it('luồng gzip thật vẫn giải nén ra đúng byte gốc', async () => {
    const goc = new TextEncoder().encode('Hòa Trung — Z~F~V 2026'.repeat(40));
    const nen = new Uint8Array(zlib.gzipSync(goc));
    expect(nen[0]).toBe(0x1f);
    expect(nen[1]).toBe(0x8b);
    const ra = await gunzip(nen);
    expect(Buffer.from(ra).equals(Buffer.from(goc))).toBe(true);
  });

  it('file .bin.gz của bộ địa hình 2026 giải nén được đúng kích thước siêu dữ liệu', async () => {
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'content', 'dia-hinh.json'), 'utf8')) as {
      bo: Array<{ id: string; nx: number; ny: number }>;
    };
    const b = meta.bo.find((x) => x.id === '2026');
    if (!b) throw new Error('thiếu bộ 2026');
    const nen = new Uint8Array(fs.readFileSync(path.join(ROOT, 'public/data/terrain/2026/z.bin.gz')));
    const ra = await gunzip(nen);
    // Int16 mỗi ô + phần đầu (độ dời) — chỉ cần lớn hơn lưới, phần giải mã chi tiết do golden lo.
    expect(ra.byteLength).toBeGreaterThanOrEqual(b.nx * b.ny * 2);
  });

  it('báo đúng khả năng DecompressionStream của môi trường', () => {
    expect(hasDecompressionStream()).toBe(typeof DecompressionStream === 'function');
  });
});

describe('profileToCsv — định dạng CSV mặt cắt', () => {
  // `A`/`B` là `[Easting, Northing]` như `MatCatDuLieu.A` (engine nhận thứ tự này).
  const A = [500000, 2000000] as const;
  const B = [501000, 2003000] as const;
  const z = new Float32Array([41.1, 40.5, NaN, 38.25, 37.15]);
  const csv = profileToCsv(A, B, 4, 1500, [
    { id: '2026', z },
    { id: '2023', z },
  ]);
  const dong = (csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv).split(/\r?\n/);

  it('có BOM UTF-8 và tiêu đề cột đúng thứ tự', () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(dong[0]).toBe('cu_ly_m,X,Y,Z_2026,Z_2023');
  });

  it('đủ n + 1 dòng dữ liệu', () => {
    expect(dong).toHaveLength(6);
  });

  it('cột X là Northing, Y là Easting, cự ly 2 lẻ, toạ độ/cao độ 3 lẻ, dấu chấm', () => {
    expect(dong[1]).toBe('0.00,2000000.000,500000.000,41.100,41.100');
    expect(dong[4]).toBe('1125.00,2002250.000,500750.000,38.250,38.250');
    const cuoi = (dong[5] as string).split(',');
    expect(cuoi[0]).toBe('1500.00');
    expect(cuoi[1]).toBe('2003000.000');
    expect(cuoi[2]).toBe('501000.000');
  });

  it('ô cao độ thiếu (NaN) để trống chứ không ghi "NaN"', () => {
    expect(dong[3]).toBe('750.00,2001500.000,500500.000,,');
  });
});
