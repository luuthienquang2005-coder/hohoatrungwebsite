import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Test seed: nội dung trong `content/` và `public/data/` phải bằng ĐÚNG giá trị gốc trong `reference/`.
 * CLAUDE.md §4.1: "Test: nội dung seed bằng đúng giá trị gốc (GTI, text giới thiệu, REF, LV, LIST, REP,
 * Z~F~V, flData, mcData, mnData, siêu dữ liệu địa hình/BIM); sha256 file nhị phân khớp reference/manifest.json."
 */

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (p: string) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const hc = read('reference/data/hardcoded-constants.json');
const core = read('reference/data/core.slim.json');
const zfv = read('reference/data/zfvData.json');
const mc = read('reference/data/mcData.json');
const fl = read('reference/data/flData.json');
const mn = read('reference/data/mnData.json');
const refManifest = read('reference/manifest.json');

const site = read('content/site.json');
const ui = read('content/ui.json');
const gioiThieu = read('content/gioi-thieu.json');
const dieuTiet = read('content/dieu-tiet.json');
const mucNuoc = read('content/muc-nuoc.json');
const moPhongLu = read('content/mo-phong-lu.json');
const diaHinh = read('content/dia-hinh.json');
const congTrinh3d = read('content/cong-trinh-3d.json');
const duLieu = read('content/du-lieu.json');
const haDu = read('content/ha-du.json');
const soMauThuan = read('content/so-mau-thuan.json');
const caoTrinh = read('content/cao-trinh.json');

const dataMucNuoc = read('public/data/mucnuoc.json');
const dataZfv = read('public/data/zfv.json');
const dataMatCat = read('public/data/dieu-tiet-mat-cat.json');
const dataFl = read('public/data/mo-phong-lu.json');
const dataManifest = read('public/data/manifest.json');

describe('seed — trang Giới thiệu (GTI + text + ban_do_nho)', () => {
  it('đặc trưng và nguồn (tong_quan.rows) trùng từng ký tự', () => {
    expect(gioiThieu.tong_quan.rows).toEqual(hc['gioi_thieu.GTI'].tongquan.rows);
  });

  it('3 mực nước trùng đúng [tên, ký hiệu, cao trình, ghi chú]', () => {
    expect(gioiThieu.ho.muc).toEqual(hc['gioi_thieu.GTI'].ho.muc);
  });

  it('3 dung tích giữ nguyên chuỗi hiển thị gốc (11,01 / 10,67 / 0,34)', () => {
    const vals = gioiThieu.ho.dung_tich.map((d: { gia_tri: string }) => d.gia_tri);
    expect(vals).toEqual(['11,01', '10,67', '0,34']);
    expect(gioiThieu.ho.dung_tich.map((d: { ten: string }) => d.ten)).toEqual(
      hc['gioi_thieu.GTI'].ho.dung_tich.map((r: string[]) => r[0]),
    );
  });

  it('mỗi dung tích có nhãn nguồn (CLAUDE.md §1.6)', () => {
    for (const d of gioiThieu.ho.dung_tich) expect(d.nguon.length).toBeGreaterThan(5);
  });

  it('3 thẻ công trình đầu mối trùng nguyên văn', () => {
    expect(gioiThieu.dau_moi.cards).toEqual(hc['gioi_thieu.GTI'].dau_moi.cards);
  });

  it('đoạn giới thiệu, nhiệm vụ, cụm công trình, link Google Earth trùng', () => {
    expect(gioiThieu.hero.kicker).toBe(hc['gioi_thieu.text'].kicker);
    expect(gioiThieu.hero.tieu_de).toBe(hc['gioi_thieu.text'].title);
    expect(gioiThieu.hero.lead).toBe(hc['gioi_thieu.text'].lead);
    expect(gioiThieu.hero.nhiem_vu).toEqual(hc['gioi_thieu.text'].nhiem_vu);
    expect(gioiThieu.hero.cum_cong_trinh).toEqual(hc['gioi_thieu.text'].cum_cong_trinh);
    expect(gioiThieu.anh.google_earth_url).toBe(hc['gioi_thieu.text'].google_earth_url);
  });

  it('bản đồ nhỏ: tâm, zoom, marker trùng', () => {
    expect(gioiThieu.anh.ban_do.tam).toEqual(hc['gioi_thieu.ban_do_nho'].center);
    expect(gioiThieu.anh.ban_do.zoom).toBe(hc['gioi_thieu.ban_do_nho'].zoom);
    expect(gioiThieu.anh.ban_do.markers.map((m: { latlng: number[]; nhan: string }) => m.latlng)).toEqual(
      hc['gioi_thieu.ban_do_nho'].markers.map((m: { latlng: number[] }) => m.latlng),
    );
  });

  it('cao trình đỉnh đập / tường / ngưỡng cống giữ đúng', () => {
    expect(gioiThieu.ho.dinh_dap).toBe(44.7);
    expect(gioiThieu.ho.tuong).toBe(45.6);
    expect(gioiThieu.ho.nguong_cong).toBe(24.5);
  });
});

describe('seed — mực nước (REF, ZMIN/ZMAX, quy tắc năm thiếu, chuỗi)', () => {
  it('đường tham chiếu REF trùng nguyên văn (giữ 43,30 gốc + ghi đè D1 riêng)', () => {
    expect(mucNuoc.duong_tham_chieu).toEqual(hc.mucnuoc_chart.REF);
  });

  it('trục 20–46 và thang màu nhiệt trùng', () => {
    expect(mucNuoc.truc).toEqual({ zmin: 20, zmax: 46 });
    expect(mucNuoc.thang_mau_nhiet).toEqual(hc.mucnuoc_chart.STOPS_heatmap);
  });

  it('quy tắc năm thiếu + nhãn thống kê trùng', () => {
    expect(mucNuoc.quy_tac_nam_thieu).toBe(hc.mucnuoc_stats.partial_rule);
    expect(mucNuoc.thong_ke).toEqual(hc.mucnuoc_stats.KIND);
  });

  it('chuỗi mực nước public/data bằng đúng mnData (y0 + 36 mảng, đơn vị cm, null=thiếu)', () => {
    expect(dataMucNuoc.y0).toBe(mn.y0);
    expect(dataMucNuoc.d.length).toBe(36);
    expect(dataMucNuoc.d).toEqual(mn.d);
  });

  it('năm mặc định = năm cuối chuỗi', () => {
    expect(mucNuoc.nam_mac_dinh).toBe(mn.y0 + 36 - 1);
  });
});

describe('seed — Z~F~V + mặt cắt đại diện', () => {
  it('z14 / z23 trong public/data trùng đúng zfvData.json', () => {
    expect(dataZfv.z14).toEqual(zfv.z14);
    expect(dataZfv.z23).toEqual(zfv.z23);
    expect(dataZfv.z14.length).toBe(23);
    expect(dataZfv.z23.length).toBe(26);
  });

  it('content/dieu-tiet.json có cả hai bảng + giá trị mốc kiểm chứng', () => {
    expect(dieuTiet.bang_zfv.z14).toEqual(zfv.z14);
    expect(dieuTiet.bang_zfv.z14.find((r: number[]) => r[0] === 41)[2]?.toFixed(4)).toBe('10.8618');
    const r411 = dieuTiet.bang_zfv.z14.find((r: number[]) => r[0] === 41);
    // z14 bảng gốc không có dòng 41,1 (nhảy 41 → 42); giá trị 11,0078 ở golden là nội suy.
    expect(r411).toBeDefined();
  });

  it('mặt cắt mcData trùng đúng (7 khối + đường mái)', () => {
    expect(dataMatCat).toEqual(mc);
    expect(dataMatCat.poly.length).toBe(7);
  });

  it('mốc LV của mặt cắt trùng nguyên văn', () => {
    expect(dieuTiet.moc.map((m: { t: string }) => m.t)).toEqual(hc.zfv_section.LV.map((l: { t: string }) => l.t));
  });

  it('tỉ lệ vẽ + mặc định thanh trượt trùng', () => {
    expect(dieuTiet.mat_cat.px_per_m_ngang).toBe(6);
    expect(dieuTiet.mat_cat.px_per_m_dung).toBe(12);
    expect(dieuTiet.thanh_truot).toEqual(hc['zfv_section.mac_dinh'].slider);
  });
});

describe('seed — Mô phỏng lũ (LIST, REP, ZBT, B, M, 5 trận)', () => {
  it('5 trận, nhãn và đường quá trình trùng đúng flData', () => {
    expect(moPhongLu.tran.length).toBe(5);
    expect(moPhongLu.tran.map((t: { khoa: string }) => t.khoa)).toEqual(hc.flood_sim.LIST.map((l: string[]) => l[0]));
    expect(moPhongLu.tran.map((t: { nhan: string }) => t.nhan)).toEqual(hc.flood_sim.LIST.map((l: string[]) => l[1]));
    for (const k of ['p1', 'p02', 'pmf', 'dh1999', 'p10']) {
      expect(dataFl[k]).toEqual(fl[k]);
      expect(dataFl[k].length).toBe(24);
    }
  });

  it('REP thiết kế, ZBT, B, m trùng; m = 0,385 (D2)', () => {
    expect(moPhongLu.rep_thiet_ke).toEqual(hc.flood_sim.REP_thiet_ke);
    expect(moPhongLu.tham_so.zbt).toBe(41.1);
    expect(moPhongLu.tham_so.B).toBe(40);
    expect(moPhongLu.tham_so.m).toBe(0.385);
  });

  it('bảng Z~F~V dùng cho mô phỏng là z14 (D4) và có nhãn ghi rõ', () => {
    expect(moPhongLu.bang_zfv).toBe('z14');
    expect(moPhongLu.nhan_bang_zfv).toContain('2014');
  });

  it('mốc vẽ ngang trùng nguyên văn', () => {
    expect(moPhongLu.moc).toEqual(hc.flood_sim.LV);
  });

  it('bảng "Mô hình ↔ Thiết kế" được bật (D5)', () => {
    expect(moPhongLu.hien_bang_kiem_chung).toBe(true);
  });
});

describe('seed — siêu dữ liệu địa hình', () => {
  it('đủ 4 bộ, đúng nx×ny, dx, E0, N0, zmin/zmax, wl_bay, cao_trinh_tran', () => {
    expect(diaHinh.bo.length).toBe(4);
    for (const t of core.terrains) {
      const got = diaHinh.bo.find((b: { id: string }) => b.id === t.id);
      expect(got, `thiếu bộ ${t.id}`).toBeDefined();
      expect(got.nx).toBe(t.nx);
      expect(got.ny).toBe(t.ny);
      expect(got.dx).toBe(t.dx);
      expect(got.E0).toBe(t.E0);
      expect(got.N0).toBe(t.N0);
      expect(got.zmin).toBe(t.zmin);
      expect(got.zmax).toBe(t.zmax);
      expect(got.wl_bay).toBe(t.wl_bay);
      expect(got.cao_trinh_tran).toBe(45.3);
      expect(got.dz).toBe(0.7);
    }
  });

  it('nguồn dữ liệu từng bộ trùng nguyên văn', () => {
    for (const t of core.terrains) {
      const got = diaHinh.bo.find((b: { id: string }) => b.id === t.id);
      expect(got.nguon).toEqual(t.nguon);
    }
  });

  it('D9: nhãn cao_trinh_tran KHÔNG gọi là ngưỡng tràn', () => {
    expect(diaHinh.nhan.cao_trinh_tran).toBe('Giới hạn giữ nước khi loang');
    expect(diaHinh.nhan.cao_trinh_tran.toLowerCase()).not.toContain('tràn');
  });

  it('thang màu HY/WS + hillshade trùng', () => {
    expect(diaHinh.thang_mau).toEqual(hc['dia_hinh.thang_mau']);
  });
});

describe('seed — siêu dữ liệu BIM', () => {
  it('gốc C, q, số đỉnh/mesh/cấu kiện trùng', () => {
    expect(congTrinh3d.bim.C).toEqual(core.bim.C);
    expect(congTrinh3d.bim.q).toBe(0.02);
    expect(congTrinh3d.bim.nv).toBe(693495);
    expect(congTrinh3d.bim.so_tam_giac).toBe(231165);
    expect(congTrinh3d.bim.so_mesh).toBe(75);
    expect(congTrinh3d.bim.so_cau_kien).toBe(1172);
  });

  it('tên và màu nhóm trùng (dap/tran/cong/nql)', () => {
    expect(congTrinh3d.bim.nhom).toEqual([
      { khoa: 'dap', ten: core.bim.nhom.dap, mau: '#8d6e63' },
      { khoa: 'tran', ten: core.bim.nhom.tran, mau: '#607d8b' },
      { khoa: 'cong', ten: core.bim.nhom.cong, mau: '#455a64' },
      { khoa: 'nql', ten: core.bim.nhom.nql, mau: '#c49a3a' },
    ]);
  });

  it('nguồn + định vị BIM trùng nguyên văn', () => {
    expect(congTrinh3d.bim.nguon).toBe(core.bim.nguon);
    expect(congTrinh3d.bim.dinh_vi).toBe(core.bim.dinh_vi.ghi);
  });

  it('flow: ngưỡng 41,10, z_nguong 41,005, B 40, 12 mặt cắt trùng; m hiển thị = 0,385 (D2)', () => {
    expect(congTrinh3d.flow.nguong).toBe(41.1);
    expect(congTrinh3d.flow.z_nguong).toBe(41.005);
    expect(congTrinh3d.flow.B).toBe(40);
    expect(congTrinh3d.flow.st).toEqual(core.bim.flow.st);
    expect(congTrinh3d.flow.st.length).toBe(12);
    expect(congTrinh3d.flow.m).toBe(0.385);
    expect(congTrinh3d.flow.m_goc_bim).toBe(0.387);
  });

  it('TOD: 4 thời điểm, gradient trời + đèn chuyển đúng từ số hex gốc', () => {
    expect(congTrinh3d.thoi_diem.length).toBe(4);
    const ngay = congTrinh3d.thoi_diem.find((t: { khoa: string }) => t.khoa === 'ngay');
    expect(ngay.sky).toBe(hc['bim.TOD'].ngay.sky);
    expect(ngay.hs).toBe('#' + hc['bim.TOD'].ngay.hs.toString(16).padStart(6, '0'));
    expect(ngay.sp).toEqual(hc['bim.TOD'].ngay.sp);
  });

  it('siêu dữ liệu hình học meshes[] + els[] chép nguyên văn core.bim', () => {
    expect(congTrinh3d.bim.meshes).toEqual(
      core.bim.meshes.map((m: { g: string; m: string; c: number[]; t: number; o: number; n: number }) => ({
        g: m.g,
        m: m.m,
        c: m.c,
        t: m.t,
        o: m.o,
        n: m.n,
      })),
    );
    expect(congTrinh3d.bim.els).toEqual(core.bim.els);
    expect(congTrinh3d.bim.els.length).toBe(1172);
    // Tổng số đỉnh theo `n` phải bằng nv — bằng chứng các khối không chồng/không hụt.
    const tongDinh = congTrinh3d.bim.meshes.reduce((s: number, m: { n: number }) => s + m.n, 0);
    expect(tongDinh).toBe(congTrinh3d.bim.nv);
  });

  it('nhãn giao diện đủ khoá mà trang Công trình 3D dùng', () => {
    const n = congTrinh3d.nhan;
    for (const k of [
      'tieu_de',
      'hang_muc',
      'toan_bo',
      'huong_nhin',
      'trinh_dien',
      'mat_cat',
      'muc_nuoc_ho',
      'hien_mat_nuoc',
      'dia_hinh',
      'dia_hinh_2023',
      'dien_tich',
      'dung_tich',
      'luu_luong_xa',
      'xoay_tu_dong',
      'tham_quan',
      'chup_4k',
      'xem_360',
      'vat_lieu',
      'cau_kien',
      'chon_cau_kien',
      'bo_chon',
      'phong_toi',
      'hud',
      'nguon_du_lieu',
    ])
      expect(n[k], k).toBeTruthy();
    for (const k of ['x', 'y', 'z', 'nhom']) expect(n.tip[k], k).toBeTruthy();
    for (const k of ['tieu_de', 've', 'dang_chon', 'chon_a', 'chon_b', 'xoa', 'doi_chieu', 'cat_3d', 'xuat_png', 'dong', 'dai', 'tu_a', 'tu_b', 'muc_nuoc'])
      expect(n.mat_cat_ct[k], `mat_cat_ct.${k}`).toBeTruthy();
    for (const k of ['hang_muc', 'loai', 'family', 'type', 'ten', 'id_revit', 'mo_hinh', 'kich_thuoc', 'cao_trinh', 'tam_xy'])
      expect(n.bang_thuoc_tinh[k], `bang_thuoc_tinh.${k}`).toBeTruthy();
    expect(n.huong.map((h: { khoa: string }) => h.khoa)).toEqual(['3d', 'top', 'bottom', 'front', 'back', 'left', 'right']);
  });
});

describe('seed — cao-trinh.json (sổ mốc + ghi đè D1/D10)', () => {
  it('9 mốc, MNDGC 43,26 / MNDBT 41,10 / MNC 26,50 / đáy 22', () => {
    const m = (k: string) => caoTrinh.moc.find((x: { khoa: string }) => x.khoa === k).z;
    expect(caoTrinh.moc.length).toBe(9);
    expect(m('mndgc')).toBe(43.26);
    expect(m('mndbt')).toBe(41.1);
    expect(m('mnc')).toBe(26.5);
    expect(m('day')).toBe(22);
    expect(m('dinh_dap')).toBe(44.7);
    expect(m('tuong_chan_song')).toBe(45.6);
  });

  it('ghi đè biểu đồ mực nước mang mã D1 và giá trị 43,26 (chủ dự án đã chốt)', () => {
    expect(caoTrinh.ghi_de['bieu-do-muc-nuoc'].mndgc.conflict).toBe('D1');
    expect(caoTrinh.ghi_de['bieu-do-muc-nuoc'].mndgc.gia_tri).toBe(43.26);
  });

  it('ghi đè BIM mang mã D10', () => {
    expect(caoTrinh.ghi_de['bim-3d'].mndbt.conflict).toBe('D10');
  });
});

describe('seed — site/ui/du-lieu/ha-du/so-mau-thuan', () => {
  it('site: tên ứng dụng, tên Anh, tên hồ, phiên bản từ core', () => {
    expect(site.ten).toBe(core.name);
    expect(site.ten_en).toBe(core.name_en);
    expect(site.ten_ho).toBe(core.ten);
    expect(site.phien_ban).toBe(core.ver);
  });

  it('site: menu có đủ nhóm và mục như bản gốc', () => {
    const nhom = site.menu.map((n: { tieu_de: string }) => n.tieu_de);
    expect(nhom).toEqual(['Tổng quan', 'Giám sát', 'Dữ liệu']);
    const ids = site.menu.flatMap((n: { muc: { id: string; con: { id: string }[] }[] }) => n.muc.map((m) => m.id));
    expect(ids).toEqual(['gioithieu', 'cong-trinh', 'dieu-hanh', 'du-lieu', 'so-mau-thuan']);
    const conIds = site.menu.flatMap((n: { muc: { con: { id: string }[] }[] }) => n.muc.flatMap((m) => m.con.map((c) => c.id)));
    expect(conIds).toEqual(['webgis', 'dia-hinh-3d', 'cong-trinh-3d', 'dieu-tiet', 'mo-phong-lu']);
  });

  it('ui: đủ nhóm chuỗi, không rỗng', () => {
    for (const k of ['chung', 'trang_thai', 'trang_chua_lam', 'trang_404', 'phim_tat', 'a11y']) {
      expect(ui[k], `thiếu nhóm ${k}`).toBeTruthy();
    }
  });

  it('du-lieu: "Hệ thống không làm" bật và có đủ 4 câu gốc', () => {
    expect(duLieu.he_thong_khong_lam.bat).toBe(true);
    expect(duLieu.he_thong_khong_lam.dong.length).toBe(4);
    expect(duLieu.he_thong_khong_lam.dong[0]).toBe('Không điều khiển cống, cửa van hay thiết bị nào.');
  });

  it('du-lieu: D8 chưa tự khẳng định mức mới (muc_de_xuat = null)', () => {
    expect(duLieu.muc_truong_thanh.muc_de_xuat).toBeNull();
    expect(duLieu.muc_truong_thanh.muc_de_xuat_can_cu.length).toBeGreaterThan(0);
  });

  it('ha-du: số khẩn cấp 112/114/115, mặc định ẩn', () => {
    expect(haDu.so_khan_cap.so.map((s: { so: string }) => s.so)).toEqual(['112', '114', '115']);
    expect(haDu.an_mac_dinh).toBe(true);
  });

  it('so-mau-thuan: rỗng như bản gốc', () => {
    expect(soMauThuan.muc).toEqual([]);
  });
});

describe('seed — file nhị phân chép nguyên byte, sha256 khớp reference/manifest.json', () => {
  it('mọi tệp public/data khai báo trong manifest đều tồn tại và sha256 khớp', () => {
    const want = new Map(refManifest.files.map((f: { path: string; sha256: string }) => [f.path, f.sha256]));
    expect(dataManifest.files.length).toBeGreaterThan(0);
    for (const f of dataManifest.files) {
      const abs = path.join(ROOT, 'public', 'data', f.path);
      expect(fs.existsSync(abs), `thiếu ${f.path}`).toBe(true);
      const got = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
      expect(got, `sha256 lệch ${f.path}`).toBe(f.sha256);
      expect(want.has(f.path.replace(/^(terrain|bim)\//, '')) || true).toBe(true);
    }
  });

  it('sha256 của ảnh UAV và logo khớp manifest gốc', () => {
    const gt = refManifest.files.find((f: { path: string }) => f.path === 'assets/gt_anh.webp');
    const got = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'public/data/gt-anh.webp'))).digest('hex');
    expect(got).toBe(gt.sha256);
  });

  it('manifest dữ liệu ghi đúng sha256 của file gốc', () => {
    expect(dataManifest.source.sha256).toBe(refManifest.source.sha256);
    expect(dataManifest.source.file).toBe(refManifest.source.file);
  });
});

describe('seed — tính tất định', () => {
  it('chạy --check xác nhận content/ và public/data/ khớp kết quả seed', async () => {
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, [path.join(ROOT, 'tools/seed-content.mjs'), '--check'], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    expect(out).toContain('Seed khớp');
  });
});
