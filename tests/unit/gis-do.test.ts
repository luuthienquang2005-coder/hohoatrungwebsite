import { describe, expect, it } from 'vitest';
import { dienTich, doDai, tracDoc, xuatGeoJson, type DiemDo } from '../../src/engine/gis-do.ts';

/**
 * Công cụ đo WebGIS (bước 7.2) — hình học thuần trên toạ độ phẳng VN-2000.
 * Ca mấu chốt theo kế hoạch: diện tích một hình vuông đã biết.
 */

describe('doDai()', () => {
  it('cộng đúng khoảng cách từng đoạn (3-4-5 và tam giác)', () => {
    const p: DiemDo[] = [
      { E: 0, N: 0 },
      { E: 30, N: 40 },
      { E: 30, N: 40 },
    ];
    expect(doDai(p)).toBeCloseTo(50, 9);
    expect(doDai([])).toBe(0);
    expect(doDai([{ E: 5, N: 5 }])).toBe(0);
  });
});

describe('dienTich()', () => {
  it('hình vuông 100 m × 100 m → 10.000 m² (1 ha), chu vi 400 m', () => {
    const sq: DiemDo[] = [
      { E: 0, N: 0 },
      { E: 100, N: 0 },
      { E: 100, N: 100 },
      { E: 0, N: 100 },
    ];
    const r = dienTich(sq);
    expect(r.A_m2).toBeCloseTo(10_000, 6);
    expect(r.chuVi_m).toBeCloseTo(400, 6);
    expect(r.A_m2 / 1e4).toBeCloseTo(1, 9);
  });

  it('không phụ thuộc chiều đa giác (ngược chiều vẫn dương)', () => {
    const thuan: DiemDo[] = [
      { E: 0, N: 0 },
      { E: 200, N: 0 },
      { E: 200, N: 50 },
    ];
    const nguoc = [...thuan].reverse();
    expect(dienTich(nguoc).A_m2).toBeCloseTo(dienTich(thuan).A_m2, 9);
    expect(dienTich(thuan).A_m2).toBeCloseTo(5000, 6);
  });

  it('dưới 3 điểm thì diện tích 0 và chu vi bằng chiều dài', () => {
    const r = dienTich([
      { E: 0, N: 0 },
      { E: 10, N: 0 },
    ]);
    expect(r.A_m2).toBe(0);
    expect(r.chuVi_m).toBeCloseTo(10, 9);
  });
});

describe('tracDoc()', () => {
  it('lấy mẫu mỗi 1 m và trả đúng số mẫu trên tuyến thẳng 10 m', () => {
    const r = tracDoc(
      [
        { E: 0, N: 0 },
        { E: 10, N: 0 },
      ],
      (E) => 40 + E / 10,
    );
    expect(r.L).toBeCloseTo(10, 9);
    expect(r.s[0]).toBe(0);
    expect(r.s.at(-1)).toBeCloseTo(10, 9);
    expect(r.z[0]).toBeCloseTo(40, 9);
    expect(r.z.at(-1)).toBeCloseTo(41, 9);
  });

  it('truyền NaN khi điểm không có dữ liệu (không bịa cao độ)', () => {
    const r = tracDoc(
      [
        { E: 0, N: 0 },
        { E: 3, N: 0 },
      ],
      (E) => (E < 1.5 ? 30 : NaN),
    );
    expect(r.z.some((v) => Number.isNaN(v))).toBe(true);
    expect(r.z[0]).toBe(30);
  });
});

describe('xuatGeoJson()', () => {
  it('Polygon khép kín với toạ độ [lon, lat] và LineString giữ thứ tự điểm', () => {
    const s = xuatGeoJson([
      {
        loai: 'dien_tich',
        diem: [
          [16.08, 108.05],
          [16.08, 108.06],
          [16.09, 108.06],
        ],
        ten: 'Vùng đo',
      },
      {
        loai: 'do_dai',
        diem: [
          [16.08, 108.05],
          [16.081, 108.051],
        ],
        ten: 'Đường đo',
      },
    ]);
    const j = JSON.parse(s) as {
      type: string;
      features: Array<{ geometry: { type: string; coordinates: unknown }; properties: { lop: string } }>;
    };
    expect(j.type).toBe('FeatureCollection');
    const poly = j.features[0] as (typeof j.features)[number];
    expect(poly.geometry.type).toBe('Polygon');
    const ring = (poly.geometry.coordinates as number[][][])[0] as number[][];
    expect(ring).toHaveLength(4);
    expect(ring[0]).toEqual(ring[3]);
    /* [lat, lng] vào → [lon, lat] ra */
    expect(ring[0]).toEqual([108.05, 16.08]);
    expect((j.features[1] as (typeof j.features)[number]).geometry.type).toBe('LineString');
  });
});
