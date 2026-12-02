import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  csvRaMucNuoc,
  csvRaQuaTrinh,
  csvRaZfv,
  ghiCsv,
  kiemMucNuoc,
  kiemQuaTrinh,
  kiemZfv,
  mucNuocRaCsv,
  phanTichCsv,
  quaTrinhRaCsv,
  zfvRaCsv,
} from '../../src/admin/bang-so.ts';
import { isLeap } from '../../src/engine/wl-stats.ts';

/**
 * Bước 10.4 — trình sửa bảng số bằng CSV. "Xong khi": CSV khứ hồi KHÔNG đổi số.
 * Dùng chính dữ liệu thật trong `content/` và `public/data/` (không bịa số).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface DieuTietT {
  bang_zfv: { z14: number[][]; z23: number[][] };
}
interface MplT {
  tran: Array<{ khoa: string; duong: number[][] }>;
}
interface MucNuocData {
  y0: number;
  d: Array<Array<number | null>>;
}

const dt = read<DieuTietT>('content/dieu-tiet.json');
const mpl = read<MplT>('content/mo-phong-lu.json');
const mn = read<MucNuocData>('public/data/mucnuoc.json');

describe('Z~F~V — CSV khứ hồi', () => {
  for (const bang of ['z14', 'z23'] as const) {
    it(`bảng ${bang}: xuất rồi đọc lại trùng từng số`, () => {
      const goc = dt.bang_zfv[bang];
      const csv = zfvRaCsv(goc);
      const { dong, loi } = phanTichCsv(csv);
      expect(loi).toEqual([]);
      const lai = csvRaZfv(dong);
      expect(lai).toEqual(goc);
      /* So sánh từng phần tử để thông báo lỗi chỉ đúng ô khi hỏng. */
      expect(lai.length).toBe(goc.length);
      for (let i = 0; i < goc.length; i += 1) expect(lai[i]).toEqual(goc[i]);
    });
  }

  it('cảnh báo đúng khi Z hoặc V không tăng dần, F âm', () => {
    const hong = [
      [22, 0.0064, 0.0021],
      [23, 0.0213, 0.0153],
      [22.5, 0.03, 0.02], // Z giảm
      [24, -1, 0.01], // F âm, V giảm
    ];
    const canh = kiemZfv(hong);
    const chu = canh.map((c) => c.noi_dung).join(' | ');
    expect(chu).toContain('Z không tăng');
    expect(chu).toContain('V không tăng');
    expect(chu).toContain('F âm');
    /* Dữ liệu gốc không có cảnh báo. */
    expect(kiemZfv(dt.bang_zfv.z14)).toEqual([]);
  });

  it('thiếu ô ⇒ cảnh báo, không tự điền số', () => {
    const canh = kiemZfv([[22, 0.0064, null]]);
    expect(canh[0]?.noi_dung).toContain('Thiếu');
  });
});

describe('Đường quá trình lũ — CSV khứ hồi', () => {
  for (const t of mpl.tran) {
    it(`trận ${t.khoa}: ${t.duong.length} điểm trùng từng số`, () => {
      const csv = quaTrinhRaCsv(t.duong);
      const { dong, loi } = phanTichCsv(csv);
      expect(loi).toEqual([]);
      expect(csvRaQuaTrinh(dong)).toEqual(t.duong);
    });
  }

  it('cảnh báo thời gian không tăng và Q âm', () => {
    const chu = kiemQuaTrinh([
      [0, 97.18],
      [0.56, 97.18],
      [0.4, -5],
    ])
      .map((c) => c.noi_dung)
      .join(' | ');
    expect(chu).toContain('Thời gian không tăng');
    expect(chu).toContain('Q âm');
    expect(kiemQuaTrinh(mpl.tran[0]!.duong)).toEqual([]);
  });
});

describe('Mực nước theo năm — CSV khứ hồi', () => {
  it(`bảng ${mn.d.length} năm × tối đa 366 ngày trùng từng số`, () => {
    const csv = mucNuocRaCsv(mn.y0, mn.d, isLeap);
    const { dong, loi } = phanTichCsv(csv);
    expect(loi).toEqual([]);
    const lai = csvRaMucNuoc(dong, mn.y0, isLeap);
    expect(lai.y0).toBe(mn.y0);
    expect(lai.d.length).toBe(mn.d.length);
    for (let i = 0; i < mn.d.length; i += 1) {
      /* Năm nhuận 366 ô, năm thường 365 — dữ liệu gốc đúng bằng số ô đó. */
      expect(lai.d[i]?.length).toBe(mn.d[i]?.length);
      expect(lai.d[i]).toEqual(mn.d[i]);
    }
  });

  it('ô trống là ngày thiếu, không phải 0', () => {
    const csv = mucNuocRaCsv(2020, [[4100, null, 4090]], isLeap);
    const { dong } = phanTichCsv(csv);
    const lai = csvRaMucNuoc(dong, 2020, isLeap);
    expect(lai.d[0]?.[0]).toBe(4100);
    expect(lai.d[0]?.[1]).toBeNull();
    expect(lai.d[0]?.[2]).toBe(4090);
  });

  it('cảnh báo sai số ngày trong năm và giá trị ngoài khoảng', () => {
    const canh = kiemMucNuoc(
      [
        [2020, 4100, 4101, 9999],
        [2023, 4100],
      ],
      (nam) => (isLeap(nam) ? 366 : 365),
      2020,
    );
    const chu = canh.map((c) => c.noi_dung).join(' | ');
    expect(chu).toContain('cần 366');
    expect(chu).toContain('cần 365');
    expect(chu).toContain('ngoài khoảng');
  });
});

describe('phanTichCsv / ghiCsv', () => {
  it('đọc được dấu phẩy thập phân, bỏ BOM, chấp nhận dấu phẩy phân cách', () => {
    expect(phanTichCsv('﻿a;b\n1,5;2,25').dong).toEqual([[1.5, 2.25]]);
    expect(phanTichCsv('a,b\n1.5,2').dong).toEqual([[1.5, 2]]);
  });

  it('xuất có BOM và dùng dấu chấm phẩy, số lẻ theo yêu cầu', () => {
    const csv = ghiCsv(['x', 'y'], [[1.5, 2]], 2);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('1,50');
    expect(csv.split('\r\n')[0]).toBe(`${String.fromCharCode(0xfeff)}x;y`);
  });

  it('tệp rỗng báo lỗi rõ ràng', () => {
    expect(phanTichCsv('   ').loi).toEqual(['Tệp rỗng']);
  });
});
