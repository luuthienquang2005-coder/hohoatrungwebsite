import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fwd, inv } from '../../src/engine/vn2000.ts';

/**
 * Bản đồ nhỏ trong cảnh 3D (bước 7.3).
 *
 * Điều kiện của kế hoạch: khứ hồi VN-2000 sai số < 0,01 m; điểm đập trên minimap
 * trùng marker "Đập Hòa Trung" của trang Giới thiệu.
 *
 * Minimap đổi mét cục bộ 3D ↔ WGS84 bằng `fwd`/`inv` với gốc là `bim.C` (E, N).
 * Test dưới đây kiểm chính phép đổi đó trên dữ liệu thật trong `content/`.
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface GtT {
  anh: { ban_do: { markers: Array<{ latlng: [number, number]; nhan: string }> } };
}
interface CtT {
  bim: { C: [number, number, number] };
}

const gt = read<GtT>('content/gioi-thieu.json');
const ct = read<CtT>('content/cong-trinh-3d.json');

describe('minimap 3D — khứ hồi VN-2000', () => {
  it('fwd → inv quanh hồ: sai số vị trí < 0,01 m và toạ độ lệch < 1e-8°', () => {
    const pts: Array<[number, number]> = [
      [16.0781, 108.052],
      [16.0812, 108.0592],
      [16.0672, 108.0324],
      [16.0942, 108.0614],
      [16.09, 108.04],
    ];
    for (const [lat, lon] of pts) {
      const en = fwd(lat, lon);
      const back = inv(en.E, en.N, { lat, lon });
      expect(back.residual).toBeLessThan(0.01);
      expect(Math.abs(back.lat - lat)).toBeLessThan(1e-8);
      expect(Math.abs(back.lon - lon)).toBeLessThan(1e-8);
    }
  });

  it('marker "Đập Hòa Trung" đổi qua mét cục bộ BIM rồi ngược lại vẫn đúng chỗ', () => {
    const marker = gt.anh.ban_do.markers.find((m) => m.nhan.includes('Đập'));
    expect(marker).toBeTruthy();
    const [lat, lon] = (marker as NonNullable<typeof marker>).latlng;

    /* WGS84 → VN-2000 → mét cục bộ quanh gốc BIM (đúng phép minimap dùng để vẽ). */
    const en = fwd(lat, lon);
    const x = en.E - ct.bim.C[0];
    const y = en.N - ct.bim.C[1];

    /* Ngược lại: mét cục bộ → VN-2000 → WGS84 (phép minimap dùng khi rê/đặt tâm). */
    const back = inv(ct.bim.C[0] + x, ct.bim.C[1] + y, { lat, lon });
    expect(back.residual).toBeLessThan(0.01);
    expect(Math.abs(back.lat - lat)).toBeLessThan(1e-8);
    expect(Math.abs(back.lon - lon)).toBeLessThan(1e-8);

    /* Điểm đập phải nằm gần tâm khung BIM (mô hình dựng quanh gốc C) —
       nếu lệch hàng trăm mét thì minimap sẽ vẽ sai chỗ. */
    expect(Math.abs(x)).toBeLessThan(2000);
    expect(Math.abs(y)).toBeLessThan(2000);
  });
});
