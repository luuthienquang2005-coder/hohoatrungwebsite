import fs from 'node:fs';
import path from 'node:path';
import { gzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { kiemAnh, kiemTepBim, kiemTepDiaHinh, moZip } from '../../server/files.ts';
import { TAI_LIEU } from '../../server/content-store.ts';

/**
 * Bước 10.5 — kiểm tệp tải lên. Mọi ca dùng kích thước THẬT lấy từ `content/` (không bịa số):
 * địa hình 2026 là 1036×1098 → z dài 1036·1098·2 byte sau giải nén.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

const dh = read<{ bo: Array<{ id: string; nx: number; ny: number; z: { bytes: number }; src: { bytes: number }; ho: { bytes: number } }> }>(
  'content/dia-hinh.json',
);
const ct = read<{ bim: { nv: number; so_cau_kien: number } }>('content/cong-trinh-3d.json');
const meta2026 = dh.bo.find((b) => b.id === '2026')!;

const bos = (n: number, v = 0) => gzipSync(new Uint8Array(n).fill(v));

describe('địa hình — kiểm giải nén và kích thước', () => {
  it('bộ đúng (z đủ nx·ny·2, src đủ nx·ny, ho không rỗng) không có lỗi', () => {
    const tep = [
      { ten: 'z.bin.gz', data: bos(meta2026.nx * meta2026.ny * 2) },
      { ten: 'src.bin.gz', data: bos(meta2026.nx * meta2026.ny) },
      { ten: 'ho.bin.gz', data: bos(64, 1) },
    ];
    expect(kiemTepDiaHinh(tep, meta2026)).toEqual([]);
  });

  it('z sai kích thước bị từ chối kèm con số cần', () => {
    const loi = kiemTepDiaHinh(
      [
        { ten: 'z.bin.gz', data: bos(1000) },
        { ten: 'src.bin.gz', data: bos(meta2026.nx * meta2026.ny) },
        { ten: 'ho.bin.gz', data: bos(64, 1) },
      ],
      meta2026,
    );
    expect(loi.join(' ')).toContain('z: dài 1000 byte');
    expect(loi.join(' ')).toContain(String(meta2026.nx * meta2026.ny * 2));
  });

  it('tệp không phải gzip và sai kích thước bị từ chối; thiếu tệp cũng báo', () => {
    const loi = kiemTepDiaHinh([{ ten: 'z.bin.gz', data: new Uint8Array([1, 2, 3]) }], meta2026);
    /* Không có magic gzip ⇒ dùng nguyên byte (tầng vận chuyển có thể đã giải nén) ⇒ sai kích thước. */
    expect(loi.join(' ')).toContain('z: dài 3 byte');
    expect(loi.join(' ')).toContain('Thiếu tệp src');
    expect(loi.join(' ')).toContain('Thiếu tệp ho');
  });
});

describe('BIM — kiểm giải nén và kích thước', () => {
  it('b64 đúng nv·3·2 byte và eb64 không rỗng thì đạt', () => {
    const tep = [
      { ten: 'b64.bin.gz', data: bos(ct.bim.nv * 3 * 2) },
      { ten: 'eb64.bin.gz', data: bos(16, 1) },
    ];
    expect(kiemTepBim(tep, ct.bim)).toEqual([]);
  });

  it('b64 thiếu byte bị từ chối', () => {
    const loi = kiemTepBim([{ ten: 'b64.bin.gz', data: bos(100) }, { ten: 'eb64.bin.gz', data: bos(16, 1) }], ct.bim);
    expect(loi.join(' ')).toContain(`cần ${ct.bim.nv * 3 * 2}`);
  });

  it('eb64 rỗng bị từ chối', () => {
    const loi = kiemTepBim(
      [
        { ten: 'b64.bin.gz', data: bos(ct.bim.nv * 3 * 2) },
        { ten: 'eb64.bin.gz', data: gzipSync(new Uint8Array(0)) },
      ],
      ct.bim,
    );
    expect(loi.join(' ')).toContain('eb64');
  });
});

describe('ảnh', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
  const webp = new Uint8Array([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')]);
  const txt = new Uint8Array(Buffer.from('khong phai anh'));

  it('nhận PNG/JPEG/WebP', () => {
    expect(kiemAnh(png).loai).toBe('png');
    expect(kiemAnh(jpeg).loai).toBe('jpeg');
    expect(kiemAnh(webp).loai).toBe('webp');
    expect(kiemAnh(png).loi).toEqual([]);
  });

  it('từ chối văn bản thường, tệp rỗng, tệp quá lớn', () => {
    expect(kiemAnh(txt).loi.join(' ')).toContain('Không phải ảnh');
    expect(kiemAnh(new Uint8Array()).loi).toEqual(['Tệp rỗng']);
    expect(kiemAnh(png, 4).loi.join(' ')).toContain('lớn hơn');
  });
});

describe('zip khôi phục', () => {
  it('mở zip 14 tài liệu, đủ khoá', () => {
    const files: Record<string, Uint8Array> = {};
    for (const k of TAI_LIEU) files[`content/${k}.json`] = new TextEncoder().encode(`{"a":1}`);
    const zip = zipSync(files);
    const { tep, loi } = moZip(zip, TAI_LIEU);
    expect(loi).toEqual([]);
    expect([...tep.keys()].sort()).toEqual([...TAI_LIEU].sort());
  });

  it('bỏ qua tệp lạ và không phải .json', () => {
    const zip = zipSync({
      'content/site.json': new TextEncoder().encode('{}'),
      'content/khong-co.json': new TextEncoder().encode('{}'),
      'README.md': new TextEncoder().encode('x'),
    });
    const { tep, loi } = moZip(zip, TAI_LIEU);
    expect([...tep.keys()]).toEqual(['site']);
    expect(loi.join(' ')).toContain('không phải tài liệu nội dung đã biết');
    expect(loi.join(' ')).toContain('không phải .json');
  });

  it('dữ liệu không phải zip bị từ chối', () => {
    const { tep, loi } = moZip(new Uint8Array([1, 2, 3]), TAI_LIEU);
    expect(tep.size).toBe(0);
    expect(loi.join(' ')).toContain('Không mở được zip');
  });
});
