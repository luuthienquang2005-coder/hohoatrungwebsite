import { describe, it, expect } from 'vitest';
import { vn, sgn, f2, vnf, nhomNghin, toaDoVN2000, latLng, gioPhut, ngayVN, f1, f2Goc, sgnGoc } from '../../src/engine/format.ts';

/**
 * Định dạng số tiếng Việt — phải KHỚP bản gốc (CLAUDE.md §1.8, §3.1).
 * Bản gốc: vn(x,n) = toFixed(n).replace('.', ',') ; f2(x) = (x>=0?'+':'')+x.toFixed(2).replace('.',',')
 */

describe('vn() — dấu phẩy thập phân, giữ đúng số lẻ', () => {
  it('mặc định 2 số lẻ', () => {
    expect(vn(41.1)).toBe('41,10');
    expect(vn(43.265553418183124)).toBe('43,27');
    expect(vn(0)).toBe('0,00');
  });

  it('số lẻ khác nhau', () => {
    expect(vn(11.00782, 4)).toBe('11,0078');
    expect(vn(1.259504, 3)).toBe('1,260');
    expect(vn(6.000175882, 1)).toBe('6,0');
  });

  it('số âm giữ dấu trừ, KHÔNG thêm dấu cộng', () => {
    expect(vn(-0.3)).toBe('-0,30');
    expect(vn(-12.5, 1)).toBe('-12,5');
  });

  it('làm tròn y hệt toFixed() của bản gốc, kể cả ca "lạ" của số thực nhị phân', () => {
    // 41.105 trong IEEE-754 là 41.1049999… nên toFixed(2) cho "41.10" — bản gốc cũng vậy.
    // Test ghi nhận đúng hành vi đó thay vì kỳ vọng "làm tròn toán học" (sẽ lệch bản gốc).
    expect(vn(41.105)).toBe((41.105).toFixed(2).replace('.', ','));
    expect(vn(41.105)).toBe('41,10');
    expect(vn(2.345, 2)).toBe((2.345).toFixed(2).replace('.', ','));
    expect(vn(41.126)).toBe('41,13');
  });
});

describe('sgn()/f2() — dấu + khi không âm', () => {
  it('dấu cộng cho số dương/0, dấu trừ cho số âm', () => {
    expect(sgn(41.1)).toBe('+41,10');
    expect(sgn(0)).toBe('+0,00');
    expect(sgn(-1.5)).toBe('-1,50');
  });

  it('f2 là bí danh của sgn', () => {
    expect(f2(44.7)).toBe('+44,70');
    expect(f2).toBe(sgn);
  });

  it('độ sâu z0−Z trong thử nghiệm Tính F/W (không âm) hiển thị có dấu +', () => {
    expect(vn(10.520847042454692)).toBe('10,52');
  });
});

describe('vnf() — cùng kết quả vn()', () => {
  it('khớp', () => {
    expect(vnf(45.6, 2)).toBe('45,60');
    expect(vnf).toBe(vn);
  });
});

describe('nhomNghin() — dấu chấm phân tách hàng nghìn', () => {
  it('nhóm 3 chữ số', () => {
    expect(nhomNghin(10000)).toBe('10.000');
    expect(nhomNghin(1234567)).toBe('1.234.567');
    expect(nhomNghin(999)).toBe('999');
  });

  it('có phần thập phân bằng dấu phẩy', () => {
    expect(nhomNghin(1234.5, 1)).toBe('1.234,5');
  });

  it('số âm', () => {
    expect(nhomNghin(-1234567)).toBe('-1.234.567');
  });

  it('số tam giác BIM như bản gốc (231 165 → 231.165)', () => {
    expect(nhomNghin(231165)).toBe('231.165');
  });
});

describe('toaDoVN2000() — X = Northing, Y = Easting', () => {
  it('X nhận Northing, Y nhận Easting', () => {
    const r = toaDoVN2000(1778467, 532922);
    expect(r.X).toBe('1778467,00');
    expect(r.Y).toBe('532922,00');
  });
});

describe('latLng() — 6 số lẻ như bản gốc', () => {
  it('dạng "lat, lng"', () => {
    expect(latLng(16.0781, 108.052)).toBe('16.078100, 108.052000');
  });
});

describe('gioPhut() — "N giờ MM phút" như hàm hm() gốc', () => {
  it('đúng định dạng', () => {
    expect(gioPhut(4.483333333333333)).toBe('4 giờ 29 phút');
    expect(gioPhut(0)).toBe('0 giờ 00 phút');
    expect(gioPhut(12.89)).toBe('12 giờ 53 phút');
  });
});

describe('ngayVN() — dd/mm/yyyy', () => {
  it('đổi từ ISO', () => {
    expect(ngayVN('2010-01-01')).toBe('01/01/2010');
    expect(ngayVN('1991-04-28')).toBe('28/04/1991');
  });
});

describe('f1()/f2Goc()/sgnGoc() — hàm của khối ứng dụng chính (localhost, dòng 8 của 03-app-main.js)', () => {
  it('f1: Math.round 1 số lẻ rồi toFixed(1)', () => {
    expect(f1(896.64)).toBe('896,6');
    expect(f1(1.25)).toBe('1,3');
    expect(f1(1.24)).toBe('1,2');
    expect(f1(-0.04)).toBe('0,0');
  });

  it('f2Goc: Math.round 2 số lẻ rồi toFixed(2) — khác vn ở chỗ làm tròn HAI bước', () => {
    expect(f2Goc(41.105)).toBe('41,11'); // vn(41.105) = "41,10" vì toFixed trực tiếp — ghi nhận khác biệt
    expect(f2Goc(43.265)).toBe('43,27');
    expect(f2Goc(0.005)).toBe('0,01');
  });

  it('sgnGoc: dấu + theo x GỐC, giá trị qua f2Goc', () => {
    expect(sgnGoc(44.7)).toBe('+44,70');
    expect(sgnGoc(0)).toBe('+0,00');
    expect(sgnGoc(-1.5)).toBe('-1,50');
    // −0,001 → Math.round(−0,1) = −0 → "0.00"; bản gốc CỘNG dấu '+' khi x ≥ 0, ngược lại KHÔNG thêm gì
    // (dấu trừ phải do chuỗi số mang; −0 stringify thành "0") → kết quả "0,00". Ghi nhận đúng bản gốc.
    expect(sgnGoc(-0.001)).toBe('0,00');
    expect(sgnGoc(-0.01)).toBe('-0,01');
  });
});
