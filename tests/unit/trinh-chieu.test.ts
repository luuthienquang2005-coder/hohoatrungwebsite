import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  bieuThucThieu,
  bieuThucTrong,
  canhTheoPhim,
  duongCanh,
  hashCanh,
  phanGiaiChuThich,
  traDuong,
  type Cay,
} from '../../src/engine/trinh-chieu.ts';

/**
 * Chế độ trình chiếu (bước 9.1–9.2) — logic thuần: hash cảnh, phân giải `{{…}}`, phím điều hướng,
 * và kiểm kịch bản mặc định trong `content/trinh-chieu.json`:
 * mọi biểu thức trong chú thích phải trỏ tới khoá CÓ THẬT (CLAUDE.md §6.1).
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(p: string): T => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8')) as T;

interface CanhT {
  id: string;
  man: string;
  tham_so?: Record<string, unknown> | null;
  tieu_de: string;
  chu_thich: string;
  thoi_luong_s: number;
}
interface TrinhChieuT {
  tieu_de: string;
  nap_truoc: { bat: boolean; nhan: string };
  canh: CanhT[];
}
interface CaoTrinhT {
  moc: Array<{ khoa: string; ten: string; z: number }>;
  ghi_de: Record<string, Record<string, { gia_tri: number; conflict?: string; ghi_chu?: string }>>;
}
interface DiaHinhT {
  bo: Array<{ id: string; ten: string; wl_bay: number | null }>;
  goc_nhin: Array<{ id: string }>;
}
interface Ct3dT {
  bim: { hang_muc: Array<{ g: string }> };
  thoi_diem: Array<{ khoa: string }>;
}
interface MplT {
  tran: Array<{ khoa: string }>;
}

/* Cây khoá GIỐNG cách TrinhChieuFrame dựng (cao_trinh + canh + muc_nuoc). */
function cay(): Cay {
  const ct = read<CaoTrinhT>('content/cao-trinh.json');
  const dh = read<DiaHinhT>('content/dia-hinh.json');
  const ct3 = read<Ct3dT>('content/cong-trinh-3d.json');
  const mpl = read<MplT>('content/mo-phong-lu.json');

  const caoTrinh: Record<string, unknown> = {};
  for (const m of ct.moc) {
    caoTrinh[m.khoa] = m.z;
    caoTrinh[`${m.khoa}_ten`] = m.ten;
  }
  caoTrinh.mndgc = ct.ghi_de['bieu-do-muc-nuoc']?.mndgc?.gia_tri ?? caoTrinh.mndgc;

  return {
    cao_trinh: caoTrinh,
    canh: { i: 1, n: 6 },
    muc_nuoc: 41.1,
    dia_hinh: Object.fromEntries(dh.bo.map((b) => [b.id, { ten: b.ten, wl_bay: b.wl_bay }])),
    goc_nhin: Object.fromEntries(dh.goc_nhin.map((g) => [g.id, g.id])),
    hang_muc: Object.fromEntries(ct3.bim.hang_muc.map((h) => [h.g, h.g])),
    thoi_diem: Object.fromEntries(ct3.thoi_diem.map((t) => [t.khoa, t.khoa])),
    tran_lu: Object.fromEntries(mpl.tran.map((t) => [t.khoa, t.khoa])),
  };
}

describe('kịch bản mặc định content/trinh-chieu.json', () => {
  const rc = read<TrinhChieuT>('content/trinh-chieu.json');
  const c = cay();

  it('có cảnh, mỗi cảnh thời lượng dương và màn hợp lệ', () => {
    expect(rc.canh.length).toBeGreaterThan(0);
    const man = new Set(['gioithieu', 'webgis', 'antoan', 'ct3d', 'mucnuoc', 'mophonglu', 'dulieu']);
    for (const x of rc.canh) {
      expect(x.thoi_luong_s).toBeGreaterThan(0);
      expect(man.has(x.man)).toBe(true);
      expect(x.tieu_de.trim().length).toBeGreaterThan(0);
    }
  });

  it('mọi biểu thức {{…}} trong chú thích trỏ tới khoá có thật', () => {
    for (const x of rc.canh) {
      expect(bieuThucThieu(x.chu_thich, c), `cảnh ${x.id}: ${x.chu_thich}`).toEqual([]);
    }
  });

  it('tham số cảnh trỏ tới dữ liệu có thật (địa hình, hạng mục, thời điểm, trận lũ, góc nhìn)', () => {
    const dh = read<DiaHinhT>('content/dia-hinh.json');
    const ct3 = read<Ct3dT>('content/cong-trinh-3d.json');
    const mpl = read<MplT>('content/mo-phong-lu.json');
    for (const x of rc.canh) {
      const t = (x.tham_so ?? {}) as Record<string, unknown>;
      if (t['nam_dia_hinh'] != null) {
        expect(dh.bo.map((b) => b.id)).toContain(t['nam_dia_hinh']);
      }
      if (t['hang_muc'] != null) {
        expect(ct3.bim.hang_muc.map((h) => h.g)).toContain(t['hang_muc']);
      }
      if (t['thoi_diem'] != null) {
        expect(ct3.thoi_diem.map((d) => d.khoa)).toContain(t['thoi_diem']);
      }
      if (t['tran_lu'] != null) {
        expect(mpl.tran.map((r) => r.khoa)).toContain(t['tran_lu']);
      }
      if (t['bookmark_camera'] != null) {
        expect(dh.goc_nhin.map((g) => g.id)).toContain(t['bookmark_camera']);
      }
    }
  });
});

describe('phanGiaiChuThich()', () => {
  const c: Cay = { cao_trinh: { mndbt: 41.1, mndgc: 43.26, dinh_dap_ten: 'Đỉnh đập' }, muc_nuoc: 37.146 };

  it('thay số theo kiểu Việt Nam, mặc định 2 chữ số lẻ cho số không nguyên', () => {
    expect(phanGiaiChuThich('MNDBT {{cao_trinh.mndbt}} m', c)).toBe('MNDBT 41,10 m');
    expect(phanGiaiChuThich('Z = {{muc_nuoc}} m', c)).toBe('Z = 37,15 m');
  });

  it('số chữ số lẻ chỉ định bằng dấu |', () => {
    expect(phanGiaiChuThich('{{muc_nuoc | 1}}', c)).toBe('37,1');
    expect(phanGiaiChuThich('{{muc_nuoc|3}}', c)).toBe('37,146');
  });

  it('chuỗi giữ nguyên văn; khoá thiếu để nguyên biểu thức', () => {
    expect(phanGiaiChuThich('{{cao_trinh.dinh_dap_ten}}', c)).toBe('Đỉnh đập');
    expect(phanGiaiChuThich('{{cao_trinh.khong_co}}', c)).toBe('{{cao_trinh.khong_co}}');
    expect(phanGiaiChuThich('không có biểu thức', c)).toBe('không có biểu thức');
  });

  it('không đụng mốc ghi đè D1: mndgc là 43,26', () => {
    expect(phanGiaiChuThich('MNDGC {{cao_trinh.mndgc}}', c)).toBe('MNDGC 43,26');
  });
});

describe('duongCanh() / hashCanh()', () => {
  it('màn không có tham số → đường dẫn trần', () => {
    expect(duongCanh({ man: 'dulieu' })).toBe('/dulieu');
    expect(duongCanh({ man: 'gioithieu', tham_so: { nam_dia_hinh: null, muc_nuoc: null } })).toBe('/gioithieu');
  });

  it('Địa hình 3D: bo + z + goc, đúng thứ tự cố định', () => {
    expect(
      duongCanh({ man: 'antoan', tham_so: { nam_dia_hinh: '2026', muc_nuoc: 41.1, bookmark_camera: 'vung_dap', tu_chay: true } }),
    ).toBe('/antoan?bo=2026&z=41.1&goc=vung_dap');
  });

  it('Công trình 3D: hạng mục + thời điểm; Mô phỏng lũ: trận + tự chạy', () => {
    expect(duongCanh({ man: 'ct3d', tham_so: { hang_muc: 'dap', thoi_diem: 'ngay', muc_nuoc: 43.26 } })).toBe(
      '/ct3d?g=dap&tod=ngay&z=43.26',
    );
    expect(duongCanh({ man: 'mophonglu', tham_so: { tran_lu: 'p1', tu_chay: true } })).toBe('/mophonglu?tran=p1&play=1');
    expect(hashCanh({ man: 'mophonglu', tham_so: { tran_lu: 'p02', tu_chay: false } })).toBe('#/mophonglu?tran=p02');
  });
});

describe('canhTheoPhim() — phím trình chiếu (CLAUDE.md §6.1)', () => {
  it('cảnh sau: →, PageDown, Space (kể cả "Spacebar" của IE/Edge cũ)', () => {
    for (const k of ['ArrowRight', 'PageDown', ' ', 'Spacebar']) expect(canhTheoPhim(k, 2, 6)).toBe(3);
  });

  it('cảnh trước: ←, PageUp; kẹp hai đầu', () => {
    expect(canhTheoPhim('ArrowLeft', 2, 6)).toBe(1);
    expect(canhTheoPhim('PageUp', 5, 6)).toBe(4);
    expect(canhTheoPhim('ArrowLeft', 0, 6)).toBe(0);
    expect(canhTheoPhim('ArrowRight', 5, 6)).toBe(5);
  });

  it('Home/End; phím số 1–9 chỉ tới cảnh có thật', () => {
    expect(canhTheoPhim('Home', 3, 6)).toBe(0);
    expect(canhTheoPhim('End', 1, 6)).toBe(5);
    expect(canhTheoPhim('1', 4, 6)).toBe(0);
    expect(canhTheoPhim('6', 0, 6)).toBe(5);
    expect(canhTheoPhim('7', 0, 6)).toBeNull();
    expect(canhTheoPhim('ArrowDown', 0, 6)).toBeNull();
  });
});

describe('traDuong() / biểu thức', () => {
  const c: Cay = { a: { b: [{ x: 5 }, { x: 6 }] } };

  it('tra theo khoá và chỉ số mảng', () => {
    expect(traDuong(c, 'a.b.1.x')).toBe(6);
    expect(traDuong(c, 'a.b.2.x')).toBeNull();
    expect(traDuong(c, 'a.khong_co')).toBeNull();
  });

  it('liệt kê biểu thức và thiếu khoá', () => {
    expect(bieuThucTrong('{{a.b.0.x}} và {{a.khong_co | 1}}')).toEqual([
      { duong: 'a.b.0.x', soLe: null },
      { duong: 'a.khong_co', soLe: 1 },
    ]);
    expect(bieuThucThieu('{{a.b.0.x}} {{a.khong_co}}', c)).toEqual(['a.khong_co']);
  });
});
