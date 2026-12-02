#!/usr/bin/env node
/**
 * seed-content.mjs — reference/ → content/ + public/data/ (+ manifest sha256).
 *
 * Tất định: chạy nhiều lần cho cùng kết quả byte-for-byte (không timestamp, không random,
 * thứ tự khoá theo chỗ dựng, xuống dòng LF, JSON 2 dấu cách + '\n' cuối).
 *
 * Nguyên tắc:
 *  - Không bịa số. Mọi giá trị lấy từ `reference/` đúng nguyên văn hoặc tính bằng thuật toán gốc.
 *  - File nhị phân chép NGUYÊN BYTE, sha256 phải khớp `reference/manifest.json`.
 *  - Nội dung chuyên môn giữ nguyên văn tiếng Việt của bản gốc.
 *
 * Dùng:
 *   node tools/seed-content.mjs           # sinh content/ + public/data/
 *   node tools/seed-content.mjs --check   # chỉ kiểm tra kết quả hiện có khớp reference (không ghi)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REF = path.join(ROOT, 'reference');
const CONTENT = path.join(ROOT, 'content');
const DATA = path.join(ROOT, 'public', 'data');

const CHECK = process.argv.includes('--check');

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

/* ---------- nguồn ---------- */
const manifest = readJson(path.join(REF, 'manifest.json'));
const core = readJson(path.join(REF, 'data', 'core.slim.json'));
const hc = readJson(path.join(REF, 'data', 'hardcoded-constants.json'));
const zfv = readJson(path.join(REF, 'data', 'zfvData.json'));
const mc = readJson(path.join(REF, 'data', 'mcData.json'));
const fl = readJson(path.join(REF, 'data', 'flData.json'));
const mn = readJson(path.join(REF, 'data', 'mnData.json'));
const golden = readJson(path.join(REF, 'golden', 'golden-values.json'));

const refFile = (rel) => {
  const f = manifest.files.find((x) => x.path === rel);
  if (!f) throw new Error(`Không có ${rel} trong reference/manifest.json`);
  return f;
};

/* ---------- tiện ích ghi ---------- */
const written = [];
function writeJson(relPath, obj) {
  const text = JSON.stringify(obj, null, 2) + '\n';
  const abs = path.join(ROOT, relPath);
  if (CHECK) {
    if (!fs.existsSync(abs)) throw new Error(`Thiếu ${relPath}`);
    if (fs.readFileSync(abs, 'utf8') !== text) throw new Error(`${relPath} lệch so với seed`);
    return;
  }
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text);
  written.push(relPath);
}

const dataFiles = [];
/** Chép một file nhị phân nguyên byte, đổi tên theo bố cục public/data. */
function copyBinary(refRel, pubRel, contentType) {
  const absRef = path.join(REF, refRel);
  const buf = fs.readFileSync(absRef);
  const want = refFile(refRel);
  const got = sha256(buf);
  if (got !== want.sha256) throw new Error(`sha256 lệch cho ${refRel}: ${got} ≠ ${want.sha256}`);
  const absOut = path.join(DATA, pubRel);
  if (CHECK) {
    if (!fs.existsSync(absOut)) throw new Error(`Thiếu public/data/${pubRel}`);
    if (sha256(fs.readFileSync(absOut)) !== want.sha256) throw new Error(`public/data/${pubRel} bị sửa`);
  } else {
    fs.mkdirSync(path.dirname(absOut), { recursive: true });
    fs.writeFileSync(absOut, buf); // nguyên byte, không chuyển đổi
    written.push(`public/data/${pubRel}`);
  }
  const entry = { path: pubRel, bytes: buf.length, sha256: want.sha256 };
  if (contentType) entry.contentType = contentType;
  dataFiles.push(entry);
  return entry;
}

/* =====================================================================
 * 1. public/data — dữ liệu nặng
 * ===================================================================== */

/* --- địa hình: đổi tên cho dễ hiểu, giữ nguyên byte --- */
const TERRAIN_MAP = {
  '2023': {
    z: ['binary/terrains/2023/z.gz', 'terrain/2023/z.bin.gz', 'application/gzip'],
    src: ['binary/terrains/2023/src.gz', 'terrain/2023/src.bin.gz', 'application/gzip'],
    ho: ['binary/terrains/2023/ho.gz', 'terrain/2023/ho.bin.gz', 'application/gzip'],
    rgb: ['assets/terrains/2023/rgb.jpg', 'terrain/2023/rgb.jpg', 'image/jpeg'],
    mapAnh: ['assets/terrains/2023/map/anh.webp', 'terrain/2023/map-anh.webp', 'image/webp'],
    mapCao: ['assets/terrains/2023/map/cao.webp', 'terrain/2023/map-cao.webp', 'image/webp'],
  },
  '2025': {
    z: ['binary/terrains/2025/z.gz', 'terrain/2025/z.bin.gz', 'application/gzip'],
    src: ['binary/terrains/2025/src.gz', 'terrain/2025/src.bin.gz', 'application/gzip'],
    ho: ['binary/terrains/2025/ho.gz', 'terrain/2025/ho.bin.gz', 'application/gzip'],
    rgb: ['assets/terrains/2025/rgb.jpg', 'terrain/2025/rgb.jpg', 'image/jpeg'],
  },
  '2026': {
    z: ['binary/terrains/2026/z.gz', 'terrain/2026/z.bin.gz', 'application/gzip'],
    src: ['binary/terrains/2026/src.gz', 'terrain/2026/src.bin.gz', 'application/gzip'],
    ho: ['binary/terrains/2026/ho.gz', 'terrain/2026/ho.bin.gz', 'application/gzip'],
    rgb: ['assets/terrains/2026/rgb.jpg', 'terrain/2026/rgb.jpg', 'image/jpeg'],
  },
  dap2026: {
    z: ['binary/terrains/dap2026/z.gz', 'terrain/dap2026/z.bin.gz', 'application/gzip'],
    src: ['binary/terrains/dap2026/src.gz', 'terrain/dap2026/src.bin.gz', 'application/gzip'],
    ho: ['binary/terrains/dap2026/ho.gz', 'terrain/dap2026/ho.bin.gz', 'application/gzip'],
    rgb: ['assets/terrains/dap2026/rgb.jpg', 'terrain/dap2026/rgb.jpg', 'image/jpeg'],
  },
};

const terrainMeta = core.terrains.map((t) => {
  const m = TERRAIN_MAP[t.id];
  if (!m) throw new Error(`Thiếu ánh xạ địa hình ${t.id}`);
  const pick = (k) => copyBinary(m[k][0], m[k][1], m[k][2]);
  const z = pick('z');
  const src = pick('src');
  const ho = pick('ho');
  const rgb = pick('rgb');
  let map = null;
  if (t.map) {
    const anh = pick('mapAnh');
    const cao = pick('mapCao');
    map = {
      anh: { duong_dan: `./data/${anh.path}`, sha256: anh.sha256, bytes: anh.bytes },
      cao: { duong_dan: `./data/${cao.path}`, sha256: cao.sha256, bytes: cao.bytes },
      bounds: t.map.bounds,
      ghi: t.map.ghi,
    };
  }
  return {
    id: t.id,
    ten: t.ten,
    crs: t.crs,
    nx: t.nx,
    ny: t.ny,
    dx: t.dx,
    E0: t.E0,
    N0: t.N0,
    z: { duong_dan: `./data/${z.path}`, sha256: z.sha256, bytes: z.bytes },
    src: { duong_dan: `./data/${src.path}`, sha256: src.sha256, bytes: src.bytes },
    ho: { duong_dan: `./data/${ho.path}`, sha256: ho.sha256, bytes: ho.bytes },
    rgb: { duong_dan: `./data/${rgb.path}`, sha256: rgb.sha256, bytes: rgb.bytes },
    wl_bay: t.wl_bay,
    zmin: t.zmin,
    zmax: t.zmax,
    cao_trinh_tran: t.cao_trinh_tran,
    dz: t.dz,
    bounds: t.bounds ?? null,
    nguon: t.nguon,
    nhom: t.nhom,
    map,
  };
});

/* --- BIM --- */
const bimB64 = copyBinary('binary/bim/b64.gz', 'bim/b64.bin.gz', 'application/gzip');
const bimEb64 = copyBinary('binary/bim/eb64.gz', 'bim/eb64.bin.gz', 'application/gzip');

/* --- ảnh/logo --- */
const gtAnh = copyBinary('assets/gt_anh.webp', 'gt-anh.webp', 'image/webp');
const logoTlu = copyBinary('assets/logo-tlu.png', 'logo-tlu.png', 'image/png');

/* --- chuỗi mực nước (sửa bằng trình sửa bảng) --- */
writeJson('public/data/mucnuoc.json', { y0: mn.y0, d: mn.d });

/* --- bảng Z~F~V + mặt cắt + lũ: cũng ghi ra public/data để tải theo màn --- */
writeJson('public/data/zfv.json', { z14: zfv.z14, z23: zfv.z23 });
writeJson('public/data/dieu-tiet-mat-cat.json', mc);
writeJson('public/data/mo-phong-lu.json', fl);

/* --- manifest dữ liệu nặng --- */
const dataManifest = {
  _ghi_chu:
    'Sinh bởi tools/seed-content.mjs từ reference/. Không sửa tay: chạy lại `npm run seed`. ' +
    'Mọi file chép nguyên byte từ reference/, sha256 phải khớp reference/manifest.json.',
  source: {
    file: manifest.source.file,
    sha256: manifest.source.sha256,
  },
  files: dataFiles,
};
writeJson('public/data/manifest.json', dataManifest);

/* =====================================================================
 * 2. content/ — nội dung đã xuất bản
 * ===================================================================== */

/* ---------- site.json ---------- */
writeJson('content/site.json', {
  ten: core.name,
  ten_en: core.name_en,
  ten_ho: core.ten,
  phien_ban: core.ver,
  logo: {
    duong_dan: `./data/${logoTlu.path}`,
    alt: 'Trường Đại học Thủy lợi',
    lien_ket: { nhan: 'Trường Đại học Thủy lợi', url: 'https://tlu.edu.vn/', _blank: true },
  },
  menu: [
    {
      tieu_de: 'Tổng quan',
      muc: [{ id: 'gioithieu', nhan: 'Giới thiệu', duong_dan: 'gioithieu', icon: 'Info', an: false, con: [] }],
    },
    {
      tieu_de: 'Giám sát',
      muc: [
        {
          id: 'cong-trinh',
          nhan: 'Công trình',
          duong_dan: 'antoan',
          icon: 'Layers',
          an: false,
          con: [
            { id: 'webgis', nhan: 'WebGIS', duong_dan: 'webgis', icon: 'Map', an: false, con: [] },
            { id: 'dia-hinh-3d', nhan: 'Địa hình 3D', duong_dan: 'antoan', icon: 'Mountain', an: false, con: [] },
            { id: 'cong-trinh-3d', nhan: 'Công trình 3D', duong_dan: 'ct3d', icon: 'Box', an: false, con: [] },
          ],
        },
        {
          id: 'dieu-hanh',
          nhan: 'Điều hành',
          duong_dan: 'mucnuoc',
          icon: 'Gauge',
          an: false,
          con: [
            { id: 'dieu-tiet', nhan: 'Điều tiết hồ', duong_dan: 'mucnuoc', icon: 'Waves', an: false, con: [] },
            { id: 'mo-phong-lu', nhan: 'Mô phỏng lũ', duong_dan: 'mophonglu', icon: 'TrendingUp', an: false, con: [] },
          ],
        },
      ],
    },
    {
      tieu_de: 'Dữ liệu',
      muc: [
        { id: 'du-lieu', nhan: 'Dữ liệu & độ tin cậy', duong_dan: 'dulieu', icon: 'Table', an: false, con: [] },
        { id: 'so-mau-thuan', nhan: 'Sổ mâu thuẫn', duong_dan: 'so-mau-thuan', icon: 'AlertTriangle', an: false, con: [] },
      ],
    },
  ],
  chan_trang: {
    dong_chinh: `${core.name} · ${core.name_en}`,
    ghi_nguon: [],
    nhan_tin_cay: ['Thật', 'Mô phỏng', 'Minh họa', 'Chưa có'],
  },
  trang_mac_dinh: 'gioithieu',
  tieu_de_tab: 'HT-HydroTwin · Bản sao số song sinh hồ Hòa Trung',
  /** Màn ẩn như bản gốc: có route, không có mục menu. */
  man_an: ['hadu', 'so-mau-thuan'],
});

/* ---------- ui.json ---------- */
writeJson('content/ui.json', {
  chung: {
    dong: 'Đóng',
    huy: 'Hủy',
    dong_y: 'Đồng ý',
    dong_lai: 'Đóng lại',
    quay_lai: 'Quay lại',
    xem_them: 'Xem thêm',
    da_sao_chep: 'Đã sao chép',
    sao_chep: 'Sao chép',
    tai_xuong: 'Tải xuống',
    in: 'In',
    toan_man_hinh: 'Toàn màn hình',
    thoat_toan_man_hinh: 'Thoát toàn màn hình',
    sang: 'Sáng',
    toi: 'Tối',
    doi_chu_de: 'Đổi giao diện sáng/tối',
    trinh_chieu: 'Trình chiếu',
    mo_menu: 'Mở menu',
    dong_menu: 'Đóng menu',
    don_vi_m: 'm',
    don_vi_luu_luong: 'm³/s',
    don_vi_dien_tich: 'km²',
    don_vi_the_tich: 'tr. m³',
  },
  trang_thai: {
    dang_tai: 'Đang tải…',
    dang_giai_nen_dia_hinh: 'Đang giải nén địa hình…',
    dang_dung_luoi: 'Đang dựng lưới…',
    dang_giai_nen_mo_hinh: 'Đang giải nén mô hình…',
    dang_chuan_bi: 'Đang chuẩn bị…',
    chua_co_du_lieu: 'Chưa có dữ liệu',
    chua_co: 'Chưa có',
    loi_tai: 'Không tải được dữ liệu',
    loi_khong_xac_dinh: 'Có lỗi không mong muốn',
    mat_mang: 'Mất kết nối mạng',
    thu_lai: 'Thử lại',
    thieu_webgl: 'Trình duyệt không hỗ trợ WebGL — cảnh 3D không hiển thị được.',
    thieu_giai_nen: 'Trình duyệt không hỗ trợ giải nén dữ liệu — vui lòng cập nhật trình duyệt.',
  },
  trang_chua_lam: {
    tieu_de: 'Màn này đang được xây dựng',
    mo_ta: 'Nội dung sẽ hiện ở giai đoạn tiếp theo của dự án.',
  },
  trang_404: {
    tieu_de: 'Không tìm thấy trang',
    mo_ta: 'Đường dẫn không tồn tại. Hãy chọn một mục trong menu.',
  },
  phim_tat: { tieu_de: 'Phím tắt', dong: 'Đóng bảng phím tắt' },
  a11y: {
    bo_qua_noi_dung: 'Bỏ qua tới nội dung chính',
    dang_o_trang: 'Đang ở',
    bieu_do_thay_the: 'Bảng số liệu thay thế cho biểu đồ',
    canh_3d_mo_ta: 'Cảnh 3D',
  },
  gioi_thieu: {
    xem_3d: 'Xem 3D',
    xem_360: 'Xem 360°',
    mo_google_earth: 'Mở trong Google Earth',
    tab_anh_uav: 'Ảnh UAV 2026',
    tab_ban_do: 'Vị trí trên ảnh vệ tinh',
    nhiem_vu: 'Nhiệm vụ',
    cum_cong_trinh: 'Cụm công trình đầu mối',
    nguon: 'Nguồn',
    tham_chieu: 'Tham chiếu',
    the_ho_so: 'theo hồ sơ',
    muc_nuoc: 'Mực nước',
    dung_tich: 'Dung tích',
    dai_dung_tich_chet: 'Dung tích chết',
    dai_dung_tich_huu_ich: 'Dung tích hữu ích',
    dai_gia_cuong: 'Gia cường',
    thuoc_muc_nuoc: 'Các mốc mực nước hồ',
    dong_muc_chu: 'Đường đồng mức lòng hồ 2026',
    bo_dia_hinh: 'Bộ địa hình',
    nguon_dia_hinh: 'Nguồn dữ liệu',
    do_phan_giai: 'Bước lưới',
    cao_do_min_max: 'Khoảng cao độ',
  },
  dieu_tiet: {
    chon_muc_nuoc: 'Chọn mực nước hồ',
    mat_cat_chu: 'Mặt cắt ngang đập và mực nước hồ',
    nguon_bang: 'Nguồn bảng',
    chon_bang: 'Chọn bảng Z~F~V',
    xem_trong_3d: 'Xem mực nước này trong 3D',
    danh_sach_moc: 'Các mốc cao trình trên mặt cắt',
    dang_dung: 'Đang dùng',
    mau: {
      bang: 'Bảng {bang}',
      cach_dinh: 'nội suy tuyến tính theo bảng Z~F~V, ngoại suy hai dòng cuối khi vượt đỉnh bảng',
      nguon: 'Nguồn: {nguon}',
      delta: 'ΔZ {z}',
      mat_cat_aria: '{tieu_de}: mực nước +{z} m',
    },
  },
  muc_nuoc: {
    nam_truoc: 'Năm trước',
    nam_sau: 'Năm sau',
    chon_nam: 'Chọn năm',
    bieu_do: 'Biểu đồ',
    bang: 'Bảng',
    lon_nhat: 'Lớn nhất',
    nho_nhat: 'Nhỏ nhất',
    trung_binh: 'Trung bình',
    nam: 'Năm',
    ngay: 'Ngày',
    khong_co_so_lieu: 'Không có số liệu',
    nghi_van_chua_xac_minh: 'nghi vấn, chưa xác minh',
    diem_nghi_van: 'Điểm nghi vấn',
    bam_xem_nam: 'Bấm để xem riêng năm',
    nhiet_nhieu_nam: 'Bản đồ nhiệt nhiều năm',
    xuat_csv: 'Xuất CSV',
    chon_loai_thong_ke: 'Chọn loại thống kê',
    chon_kieu_xem: 'Chọn kiểu xem',
    ghi_chu_nhiet:
      'Mỗi hàng là một năm, mỗi ô là một ngày. Màu cam đỏ là mực nước xuống gần hoặc dưới MNC (mùa kiệt); xanh đậm là hồ đầy ở MNDBT; tím là mực nước vượt MNDBT khi xả lũ.',
    legend_thuc_do: 'Mực nước thực đo',
    ten_thang: ['Th1', 'Th2', 'Th3', 'Th4', 'Th5', 'Th6', 'Th7', 'Th8', 'Th9', 'Th10', 'Th11', 'Th12'],
    cot_bang: {
      nam: 'Năm',
      cao_nhat: 'Cao nhất (m)',
      ngay: 'Ngày',
      thap_nhat: 'Thấp nhất (m)',
      trung_binh: 'Trung bình (m)',
      so_ngay: 'Số ngày có số liệu',
      muc_nuoc: 'Mực nước (m)',
    },
    nhan_thang_mau: ['22 m', '26,5 MNC', '33', '38', '41,1', '44,7'],
    thieu_so_lieu: 'Thiếu số liệu',
    chip_thuc_do: 'Thực đo',
    chip_don_vi_m: 'Đơn vị: m',
    mau: {
      nam: 'Năm {nam}',
      nam_du_so_lieu: '{n} năm đủ số liệu',
      tren_so_ngay: 'trên {n} ngày',
      dinh_nam: 'Đỉnh {z} m năm {nam}',
      trung_binh: 'Trung bình {z} m',
      thieu_n_ngay: 'Thiếu số liệu: {n} ngày',
      bam_xem_bieu_do: 'Bấm để xem biểu đồ năm {nam}',
      nam_dang_xem: 'Năm đang xem',
      kpi_trong_tot: 'trong {n} ngày có số liệu',
      kpi_chu_yeu: 'chủ yếu {danh_sach}',
      kpi_ngay_so_sanh: '{tu} → {den}',
      kpi_cao_nhat_chuoi: 'Cao nhất {tu}–{den}',
      kpi_thap_nhat_chuoi: 'Thấp nhất {tu}–{den}',
      kpi_vuot: 'vượt MNDBT {z} m',
      kpi_duoi: 'dưới MNC {z} m',
      tooltip_gia_tri: '{nam}: {z} m',
      tooltip_tren_mndbt: 'Trên MNDBT {dz} m · trên MNC {dm} m',
      tooltip_duoi_mnc: 'Dưới MNDBT {dz} m · dưới MNC {dm} m',
      tooltip_giua: 'Dưới MNDBT {dz} m · trên MNC {dm} m',
      chi_tiet_nghi_van: '{ngay}: {truoc} → {giua} → {sau} m',
      so_ngay: '{n}/{len}',
      nguon_nhiet: 'Nguồn: {nguon}',
    },
  },
  mo_phong_lu: {
    chay: 'Chạy',
    dung: 'Dừng',
    chay_lai: 'Chạy lại',
    chon_tran: 'Chọn trận lũ',
    chon_toc_do: 'Chọn tốc độ phát',
    chon_thoi_diem: 'Chọn thời điểm',
    legend_den: 'Lũ đến (trục trái)',
    legend_xa: 'Xả qua tràn (trục trái)',
    legend_z: 'Mực nước hồ (trục phải)',
    bang_title: 'Mô hình ↔ Thiết kế',
    bang_ghi_chu:
      'Kết quả mô hình tính bằng thuật toán của bản gốc với Z~F~V năm 2014; cột thiết kế lấy từ hồ sơ (REP). Chênh lệch là số của hai nguồn, không phải sai số hiệu chỉnh.',
    cot_tran: 'Trận lũ',
    cot_z_mo_hinh: 'Z max mô hình (m)',
    cot_z_thiet_ke: 'Z thiết kế (m)',
    cot_q_mo_hinh: 'Q xả max mô hình (m³/s)',
    cot_q_thiet_ke: 'Q thiết kế (m³/s)',
    mau: {
      dinh_den: 'Đỉnh {q} m³/s lúc {luc}',
      lon_nhat_xa: 'Lớn nhất {q} m³/s',
      cao_nhat_z: 'Cao nhất +{z} m',
    },
  },
  trinh_chieu: {
    thoat: 'Thoát trình chiếu',
    canh_truoc: 'Cảnh trước',
    canh_sau: 'Cảnh sau',
    canh_dau: 'Cảnh đầu',
    canh_cuoi: 'Cảnh cuối',
    man_den: 'Màn đen',
    thoat_man_den: 'Tắt màn đen',
    bang_phim: 'Bảng phím tắt',
    so_canh: 'Danh sách cảnh',
    khong_co_kich_ban: 'Chưa có kịch bản trình chiếu',
    khong_co_kich_ban_mo_ta: 'Thêm cảnh trong trang quản trị để bật chế độ trình chiếu.',
    dang_nap_canh: 'Đang nạp cảnh…',
    dem_canh: 'Cảnh {i} / {n}',
    may_chieu: 'Chế độ máy chiếu',
    may_chieu_bat: 'Bật chế độ máy chiếu',
    may_chieu_tat: 'Tắt chế độ máy chiếu',
    tam_dung: 'Tạm dừng',
    tiep_tuc: 'Tiếp tục',
    chup_4k_canh: 'Chụp ảnh 4K cảnh này',
    ghi_hinh: 'Ghi hình cả kịch bản (WebM)',
    dung_ghi: 'Dừng ghi hình',
    dang_ghi: 'Đang ghi hình…',
    khong_co_canh_vc: 'Trình duyệt không hỗ trợ ghi hình',
    loi_ghi_hinh: 'Không ghi được hình',
    phim: {
      tiep: '→, PageDown, Space',
      truoc: '←, PageUp',
      dau: 'Home',
      cuoi: 'End',
      nhay_canh: '1 – 9',
      den: 'B',
      toan_man_hinh: 'F',
      thoat: 'Esc',
      tro_giup: '?',
      tam_dung: 'P',
      may_chieu: 'M',
    },
  },
});

/* ---------- cao-trinh.json ---------- */
writeJson('content/cao-trinh.json', {
  _ghi_chu:
    'Sổ đăng ký mốc cao trình. Nguồn: hardcoded-constants.json (GTI.ho, zfv_section.LV, mucnuoc_chart.REF, flood_sim.LV) và core.bim.flow. ' +
    'Ghi đè theo module giữ mã xung đột D# và hành vi theo docs/QUYET_DINH.md.',
  moc: [
    { khoa: 'tuong_chan_song', ten: 'Tường chắn sóng', ky_hieu: 'Z', z: 45.6, nguon: 'GTI.ho.tuong; zfv_section.LV.tcs; flood_sim.LV[0]; core.bim.flow (fallback)' },
    { khoa: 'dinh_dap', ten: 'Đỉnh đập', ky_hieu: 'Z', z: 44.7, nguon: 'GTI.ho.dinh_dap; zfv_section.LV.dinh; flood_sim.LV[1]' },
    { khoa: 'mn_lu_kiem_tra', ten: 'MN lũ kiểm tra', ky_hieu: 'Z', z: 43.62, nguon: 'zfv_section.LV.lkt; flood_sim.REP_thiet_ke.p02[0]' },
    { khoa: 'mndgc', ten: 'Mực nước dâng gia cường', ky_hieu: 'MNDGC', z: 43.26, nguon: 'GTI.ho.muc[2]; zfv_section.LV.dgc; flood_sim.REP_thiet_ke.p1[0]' },
    { khoa: 'mndbt', ten: 'Mực nước dâng bình thường', ky_hieu: 'MNDBT', z: 41.1, nguon: 'GTI.ho.muc[0]; mucnuoc_chart.REF[1]; flood_sim.ZBT; core.bim.flow.nguong' },
    { khoa: 'mnc', ten: 'Mực nước chết', ky_hieu: 'MNC', z: 26.5, nguon: 'GTI.ho.muc[1]; mucnuoc_chart.REF[2]; zfv_section.LV.mnc' },
    { khoa: 'nguong_cong', ten: 'Ngưỡng cống', ky_hieu: 'Zc', z: 24.5, nguon: 'GTI.ho.nguong_cong' },
    { khoa: 'day', ten: 'Đáy', ky_hieu: '', z: 22.0, nguon: 'mucnuoc_chart.REF[3]' },
    { khoa: 'muc_nuoc_luc_bay', ten: 'Mực nước lúc bay', ky_hieu: 'wl_bay', z: 37.15, nguon: 'terrains[id=2026].wl_bay' },
  ],
  ghi_de: {
    'bieu-do-muc-nuoc': {
      mndgc: {
        gia_tri: 43.26,
        conflict: 'D1',
        ghi_chu:
          'Bản gốc vẽ đường MNDGC +43,30 trên biểu đồ mực nước (chỉ ở chế độ toàn chuỗi). Chủ dự án chốt D1: dùng 43,26 cho mọi chỗ.',
      },
    },
    'bim-3d': {
      mndbt: {
        gia_tri: 41.1,
        conflict: 'D10',
        ghi_chu:
          'Q qua tràn tính theo ngưỡng 41,10; mặt nước 3D hạ 0,095 m cho khớp hình học Revit (z_nguong = 41,005). Giữ nguyên (D10).',
      },
    },
  },
});

/* ---------- gioi-thieu.json ---------- */
const GTI = hc['gioi_thieu.GTI'];
const GTXT = hc['gioi_thieu.text'];
const GTBD = hc['gioi_thieu.ban_do_nho'];

writeJson('content/gioi-thieu.json', {
  hero: {
    kicker: GTXT.kicker,
    tieu_de: GTXT.title,
    lead_heading: GTXT.lead_heading,
    lead: GTXT.lead,
    nhiem_vu: GTXT.nhiem_vu,
    cum_cong_trinh: GTXT.cum_cong_trinh,
    chu_thich_ban_do:
      'Hình vẽ từ DEM 2026: đường đồng mức lòng hồ và vùng nước theo mức nước hồ (loang mặt nước đúng thuật toán của màn Địa hình 3D).',
  },
  anh: {
    duong_dan: `./data/${gtAnh.path}`,
    alt: 'Ảnh trực giao UAV – Địa hình năm 2026',
    chu_thich_mau: 'Ảnh trực giao UAV – Địa hình năm 2026 (mặt nước tô theo vùng lòng hồ lúc bay, +37,15 m)',
    chu_thich_ban_do_nho: 'Hồ Hòa Trung, xã Hòa Liên, huyện Hòa Vang, TP. Đà Nẵng',
    ban_do: {
      tam: GTBD.center,
      zoom: GTBD.zoom,
      markers: GTBD.markers.map((m, i) => ({
        latlng: m.latlng,
        nhan: m.label,
        // Bản gốc: marker thứ nhất là chấm đỏ có tooltip, marker thứ hai là nhãn cố định (rỗng).
        kieu: i === 0 ? 'diem' : 'nhan',
      })),
    },
    google_earth_url: GTXT.google_earth_url,
  },
  tong_quan: { tieu_de: GTI.tongquan.tieu_de, rows: GTI.tongquan.rows },
  ho: {
    tieu_de: GTI.ho.tieu_de,
    muc: GTI.ho.muc,
    /*
     * Dung tích: mỗi dòng kèm NGUỒN (CLAUDE.md §1.6, D3) — giá trị hiển thị giữ nguyên chuỗi gốc.
     * Các giá trị tham chiếu khác lấy từ golden zfv (z14 = 2014, z23 = 2023) và loang DEM.
     */
    dung_tich: [
      {
        ...row5(GTI.ho.dung_tich[0]),
        nguon: 'Hồ sơ thiết kế / báo cáo (chuỗi gốc của trang Giới thiệu)',
        tham_chieu: [
          { nhan: 'Z~F~V 2014 (z14) @41,10', gia_tri: vn(golden.zfv['z14@41.1'].V_1e6m3, 4) + ' tr.m³' },
          { nhan: 'Z~F~V 2023 (z23) @41,10', gia_tri: vn(golden.zfv['z23@41.1'].V_1e6m3, 4) + ' tr.m³' },
          { nhan: 'Loang DEM 2023 @41,10', gia_tri: vn(golden.terrain['2023'].flood['41.1'].W_tr_m3, 4) + ' tr.m³' },
          { nhan: 'Loang DEM 2026 @41,10', gia_tri: vn(golden.terrain['2026'].flood['41.1'].W_tr_m3, 4) + ' tr.m³' },
        ],
      },
      {
        ...row5(GTI.ho.dung_tich[1]),
        nguon: 'Hồ sơ thiết kế / báo cáo (chuỗi gốc của trang Giới thiệu)',
        tham_chieu: [],
      },
      {
        ...row5(GTI.ho.dung_tich[2]),
        nguon: 'Hồ sơ thiết kế; ghi chú "thực đo kiểm định hiện trạng còn 0,26" ≈ Z~F~V 2023 (z23) @26,50 = 0,2592 tr.m³',
        tham_chieu: [
          { nhan: 'Z~F~V 2014 (z14) @26,50', gia_tri: vn(golden.zfv['z14@26.5'].V_1e6m3, 4) + ' tr.m³' },
          { nhan: 'Z~F~V 2023 (z23) @26,50', gia_tri: vn(golden.zfv['z23@26.5'].V_1e6m3, 4) + ' tr.m³' },
        ],
      },
    ],
    dinh_dap: GTI.ho.dinh_dap,
    tuong: GTI.ho.tuong,
    nguong_cong: GTI.ho.nguong_cong,
    thuoc: { z0: 22, z1: 47 },
  },
  dau_moi: { tieu_de: GTI.dau_moi.tieu_de, cards: GTI.dau_moi.cards },
  dia_hinh: { tieu_de: 'Bốn bộ địa hình đang có', hien_thi: true },
});

/** [tên, ký hiệu, giá trị, đơn vị, ghi chú] → object có tên trường. */
function row5(r) {
  const [ten, ky_hieu, gia_tri, don_vi, ghi_chu] = r;
  return { ten, ky_hieu, gia_tri, don_vi, ghi_chu };
}
function vn(x, n = 2) {
  return Number(x).toFixed(n).replace('.', ',');
}

/* ---------- dieu-tiet.json ---------- */
writeJson('content/dieu-tiet.json', {
  tieu_de: 'Quan hệ Z~F~V lòng hồ',
  bang_zfv: { z14: zfv.z14, z23: zfv.z23 },
  mat_cat_data: mc,
  bang: {
    mac_dinh: 'z23',
    z14: { nhan: 'Z~F~V năm 2014', nguon: 'reference/data/zfvData.json → z14' },
    z23: { nhan: 'Z~F~V năm 2023', nguon: 'reference/data/zfvData.json → z23' },
  },
  moc: hc.zfv_section.LV.map((l) => ({ k: l.k, z: l.z, t: l.t, c: l.c, d: l.d })),
  mat_cat: {
    tieu_de: 'Mặt cắt ngang đập',
    x0: hc.zfv_section.X0,
    x1: hc.zfv_section.X1,
    zb: hc.zfv_section.ZB,
    zt: hc.zfv_section.ZT,
    px_per_m_ngang: hc.zfv_section.K_px_per_m_ngang,
    px_per_m_dung: hc.zfv_section.KZ_px_per_m_dung,
    ax: hc.zfv_section.AX,
    crest: hc.zfv_section.CREST,
  },
  thanh_truot: hc['zfv_section.mac_dinh'].slider,
  nut_nhanh: [
    { khoa: 'mnc', nhan: 'MNC', z: 26.5 },
    { khoa: 'mndbt', nhan: 'MNDBT', z: 41.1 },
    { khoa: 'mndgc', nhan: 'MNDGC', z: 43.26 },
    { khoa: 'lkt', nhan: 'MN lũ kiểm tra', z: 43.62 },
    { khoa: 'dinh', nhan: 'Đỉnh đập', z: 44.7 },
  ],
  nhan: {
    kpi_z: 'Mực nước hồ',
    kpi_f: 'Diện tích mặt hồ F',
    kpi_v: 'Dung tích hồ V',
    kpi_dinh: 'Cách đỉnh đập',
    don_vi_f: '10⁶ m²',
    don_vi_v: '10⁶ m³',
  },
});

/* ---------- muc-nuoc.json ---------- */
writeJson('content/muc-nuoc.json', {
  tieu_de: 'Mực nước thực đo của hồ',
  nguon_so_do: 'MN_HoaTrung_1990-2025_HD_Full.xls (sổ đo mực nước 1990–2025, 07h00 hằng ngày)',
  quy_tac_nam_thieu: 'năm thiếu: r.n < r.len*0.9 (không tính vào lớn nhất/nhỏ nhất/trung bình)',
  duong_tham_chieu: hc.mucnuoc_chart.REF,
  truc: { zmin: hc.mucnuoc_chart.ZMIN, zmax: hc.mucnuoc_chart.ZMAX },
  thang_mau_nhiet: hc.mucnuoc_chart.STOPS_heatmap,
  moc_thang_mau: [22, 26.5, 33, 38, 41.1, 44.7],
  ghi_chu_so_sanh:
    'Sổ đo mực nước hồ Hòa Trung lúc 07h00 hằng ngày, 1990–2025 (file MN_HoaTrung_1990-2025_HD_Full.xls). Các năm 2017, 2019, 2020, 2021 và 2025 thiếu nhiều ngày (cột tô nhạt). Các năm này vẫn hiện trên biểu đồ nhưng không được tính vào lớn nhất, nhỏ nhất và trung bình ở trên.',
  mau: {
    muc_nuoc: 'var(--mnLine)',
    mndbt: 'var(--mnBT)',
    mnc: 'var(--mnC)',
    day: 'var(--mnDay)',
    mndgc: 'var(--mnGC)',
  },
  che_do: {
    theo_nam: 'Theo năm',
    toan_chuoi: 'Toàn chuỗi 1990–2025',
    so_sanh: 'So sánh thông số mực nước',
  },
  kpi: {
    cao_nhat: 'Cao nhất',
    thap_nhat: 'Thấp nhất',
    ngay_duoi_mnc: 'Ngày dưới MNC',
    ngay_tren_mndbt: 'Ngày trên MNDBT',
    cuoi_ky: 'Cuối kỳ so với đầu kỳ',
    ngay_thieu: 'Ngày thiếu số liệu',
    vuot_mndbt: 'vượt MNDBT',
    duoi_mnc: 'dưới MNC',
    don_vi_ngay: 'ngày',
  },
  nam_mac_dinh: golden.mucnuoc.y0 + golden.mucnuoc.years - 1,
  thong_ke: hc.mucnuoc_stats.KIND,
  nghi_van: {
    bat: true,
    nhan: 'Nghi vấn',
    ghi_chu:
      'Điểm nhảy bất thường 1 ngày so với cả hai ngày kề (lệch > 1,5 m trong khi hai ngày kề chênh < 0,3 m): dữ liệu giữ nguyên, chỉ đánh dấu để đối chiếu sổ đo gốc (D6).',
  },
});

/* ---------- mo-phong-lu.json ---------- */
const FL = hc.flood_sim;
writeJson('content/mo-phong-lu.json', {
  tieu_de: 'Mô phỏng lũ',
  tran: FL.LIST.map(([khoa, nhan]) => ({ khoa, nhan, duong: fl[khoa] })),
  bang_zfv: FL.S_default.src,
  nhan_bang_zfv: 'Quan hệ Z~F~V dùng: năm 2014 (bảng z14)',
  tham_so: { zbt: FL.ZBT, B: FL.B, m: FL.M, g: 9.81, dt_s: 30 },
  moc: FL.LV,
  rep_thiet_ke: FL.REP_thiet_ke,
  hien_bang_kiem_chung: true,
  phat_lai: { giay_o_1x: 12, toc_do: [0.5, 1, 2, 4], toc_do_mac_dinh: 1 },
  mac_dinh: FL.S_default,
  nhan: {
    thoi_diem: 'Thời điểm',
    luu_luong_den: 'Lưu lượng lũ đến',
    luu_luong_xa: 'Lưu lượng xả qua tràn',
    muc_nuoc: 'Mực nước hồ',
    don_vi_gio: 'giờ',
    pha: {
      bat_dau: `Bắt đầu, hồ ở MNDBT +${vn(FL.ZBT)}`,
      dang_len: 'Lũ đang lên',
      dang_rut: 'Lũ đang rút',
      ket_thuc: 'Kết thúc trận lũ',
    },
  },
});

/* ---------- dia-hinh.json ---------- */
writeJson('content/dia-hinh.json', {
  _ghi_chu:
    'D9: trường cao_trinh_tran (45,30) là cao trình giới hạn giữ nước khi loang, KHÔNG phải ngưỡng tràn (41,10). ' +
    'Mọi siêu dữ liệu lấy nguyên văn từ core.slim.json → terrains[]. ' +
    'goc_nhin: "mac_dinh" là khung nhìn gốc của terrain3D() (tâm lưới, 0,37·DD / −1,1·DD / +0,72·DD); "hop_bao" ôm hộp bao của bộ có id tương ứng — không có toạ độ tuyệt đối nào được bịa thêm.',
  bo: terrainMeta,
  mac_dinh: '2026',
  thang_mau: hc['dia_hinh.thang_mau'],
  thanh_truot: { min: 0, max: 60, step: 0.05 },
  mau_tuyen_mat_cat: { '2023': '#8e44ad', '2025': '#e67e22', '2026': '#c0392b', dap2026: '#1f6feb', dang_xem: '#2f7d32' },
  goc_nhin: [
    { id: 'toan_ho', ten: 'Toàn hồ', kieu: 'mac_dinh', bo: '' },
    { id: 'vung_dap', ten: 'Vùng đập', kieu: 'hop_bao', bo: 'dap2026' },
  ],
  nhan: {
    cao_trinh_tran: 'Giới hạn giữ nước khi loang',
    muc_nuoc_ho: 'Mực nước hồ',
    dien_tich: 'Diện tích mặt hồ F',
    dung_tich: 'Dung tích W',
    anh_mau: 'Ảnh màu',
    cao_do: 'Cao độ',
    dong_muc: 'Đường đồng mức',
    dong_muc_tat: 'Tắt',
    phong_dai_dung: 'Phóng đại đứng',
    phong_dai_gia_tri: '×{v}',
    do_chi_tiet_luoi: 'Độ chi tiết lưới',
    luoi_bac: '{v} m',
    mat_cat_dia_hinh: 'Mặt cắt địa hình',
    diem_chon: 'Điểm chọn',
    nguon_du_lieu: 'Nguồn dữ liệu',
    luc_bay: 'Lúc bay ≈ {z}',
    luc_bay_ghi_chu: 'Mực nước đọc từ mép nước trên dữ liệu bay',
    hien_mat_nuoc: 'Hiện mặt nước',
    hud: 'Kéo để xoay · cuộn để phóng · rê chuột để xem cao độ · nhấp để ghim điểm',
    giu_nuoc: 'Mặt nước giữ trong lòng hồ đến cao trình +{z} m; vượt mức này nước tràn ra ngoài hồ.',
    dong_muc_bac: [1, 5],
    loang_nguon:
      'F và W của màn này tính bằng loang mặt nước trên lưới cao độ {bo} (thuật toán của bản gốc: F = số ô × dx², W = Σ(z − Z) × dx²) — khác bảng Z~F~V dùng ở màn Điều tiết hồ.',
    so_sanh_nguon: 'Thanh trượt mực nước dùng chung toàn site; mỗi màn tự tính F/W theo phương pháp của mình và ghi nguồn.',
    pin: { x: 'X (VN-2000)', y: 'Y (VN-2000)', z: 'Z', nguon: 'Nguồn' },
    hien_thi: 'Hiển thị',
    chon_diem: 'Nhấp lên địa hình để đọc cao độ.',
    khong_chon_duoc: 'Không chọn được điểm địa hình.',
    mo_tren_ban_do: 'Mở vị trí này trên bản đồ',
    nen_ve_tinh: 'Nền ảnh vệ tinh (cần mạng)',
    tip: { x: 'X = {v}', y: 'Y = {v}', z: 'Z = {v} m' },
    nguon_o: {
      uav: 'UAV trên cạn',
      do_sau: 'Đo sâu lòng hồ',
      noi_suy: 'Nội suy (khe trống)',
      khong: '—',
      tip_uav: 'UAV',
      tip_do_sau: 'đo sâu',
      tip_noi_suy: 'nội suy',
    },
    thoi_diem: 'Thời điểm',
    thoi_diem_goc: 'Ánh sáng gốc',
    goc_nhin: 'Góc nhìn',
    chup_4k: 'Chụp ảnh 4K',
    an_khung: 'Ẩn khung điều khiển',
    hien_khung: 'Hiện khung điều khiển',
    chon_bo: 'Chọn bộ địa hình',
    chon_thoi_diem: 'Chọn thời điểm trong ngày',
    chon_muc_nuoc: 'Mực nước hồ',
    dang_dung_luoi: 'Đang dựng lưới…',
    lop_mau: 'Lớp màu',
    mat_cat: {
      tieu_de: 'Mặt cắt địa hình',
      ve: 'Vẽ mặt cắt',
      dang_chon: 'Đang chọn… (Esc để huỷ)',
      xoa: 'Xoá mặt cắt',
      chon_a: 'Bấm điểm đầu A trên địa hình.',
      chon_b: 'Bấm điểm cuối B.',
      doi_chieu: 'Đổi chiều A ↔ B',
      xuat_csv: 'Xuất CSV',
      phong_to: 'Phóng to khung',
      thu_nho: 'Thu nhỏ khung',
      thu_gon: 'Thu gọn',
      dong: 'Đóng mặt cắt',
      keo_cao: 'Kéo để đổi chiều cao',
      keo_di: 'Kéo để di chuyển khung · nhấp đúp để đưa về chỗ cũ',
      cuon: 'Cuộn chuột để phóng · kéo để dịch · nhấp đúp để xem toàn tuyến',
      dai: 'Dài {l} m',
      tu_a: 'A: X {x}  Y {y}',
      tu_b: 'B: X {x}  Y {y}',
      cuc_ly: 'Cự ly {d} m',
      dang_xem: '(đang xem)',
      muc_nuoc: 'Mực nước {z} m',
      /** Khuôn một dòng trong tooltip: `{ten}` tên bộ, `{z}` cao độ đã định dạng. */
      gia_tri: '{ten}: {z} m',
      /** Ô không có số liệu trong tooltip. */
      khong: '—',
      dinh_a: 'A',
      dinh_b: 'B',
    },
  },
});

/* ---------- cong-trinh-3d.json ---------- */
const BM = core.bim;
writeJson('content/cong-trinh-3d.json', {
  _ghi_chu:
    'D2: flow.m hiển thị và dùng để tính Q là 0,385 (core.bim.flow.m = 0,387 — giữ trong reference, không dùng cho tính toán hiển thị). ' +
    'D10: z_nguong 41,005 chỉ dùng để hạ mặt nước vẽ; Q tính theo nguong 41,10. Giữ nguyên cả hai.',
  bim: {
    C: BM.C,
    q: BM.q,
    nv: BM.nv,
    so_tam_giac: BM.nv / 3,
    so_cau_kien: BM.els.length,
    so_mesh: BM.meshes.length,
    b64: { duong_dan: `./data/${bimB64.path}`, sha256: bimB64.sha256, bytes: bimB64.bytes },
    eb64: { duong_dan: `./data/${bimEb64.path}`, sha256: bimEb64.sha256, bytes: bimEb64.bytes },
    nguon: BM.nguon,
    dinh_vi: BM.dinh_vi.ghi,
    nhom: ['dap', 'tran', 'cong', 'nql'].map((k) => ({ khoa: k, ten: BM.nhom[k], mau: hc['bim.mau_hang_muc'][k] })),
    hang_muc: [
      { g: 'dap', ten: BM.nhom.dap, huong: [1, 0], z: 0.62 },
      { g: 'tran', ten: BM.nhom.tran, huong: [-0.3, -1], z: 0.62 },
      { g: 'cong', ten: BM.nhom.cong, huong: [0.2, -1], z: 0.62 },
      { g: 'nql', ten: BM.nhom.nql, huong: [0.7, -0.7], z: 0.62 },
      { g: '', ten: 'Toàn bộ', huong: [0.75, -0.65], z: 0.75 },
    ],
    /* Siêu dữ liệu hình học: chép nguyên văn, không đổi một trường nào. */
    meshes: BM.meshes.map((m) => ({ g: m.g, m: m.m, c: m.c, t: m.t, o: m.o, n: m.n })),
    els: BM.els,
  },
  flow: {
    nguong: BM.flow.nguong,
    z_nguong: BM.flow.z_nguong,
    B: BM.flow.B,
    m: FL.M,
    m_goc_bim: BM.flow.m,
    m_nguon: 'D2: 0,385 cho cả mô phỏng lũ và cảnh 3D (hồ sơ 216,5 / 273,1 m³/s).',
    mui_phun_goc: BM.flow.mui_phun_goc,
    st: BM.flow.st,
    ghi: BM.flow.ghi,
  },
  diem_nong: [
    { g: 'dap', ten: BM.nhom.dap, the: 'dap' },
    { g: 'tran', ten: BM.nhom.tran, the: 'tran' },
    { g: 'cong', ten: BM.nhom.cong, the: 'cong' },
    { g: 'nql', ten: BM.nhom.nql, the: 'nql' },
  ],
  thoi_diem: [
    { khoa: 'sang', nhan: 'Sáng', ...todOut(hc['bim.TOD'].sang) },
    { khoa: 'ngay', nhan: 'Trưa', ...todOut(hc['bim.TOD'].ngay) },
    { khoa: 'chieu', nhan: 'Chiều', ...todOut(hc['bim.TOD'].chieu) },
    { khoa: 'dem', nhan: 'Đêm', ...todOut(hc['bim.TOD'].dem) },
  ],
  thoi_diem_mac_dinh: 'ngay',
  camera: { fov: 38, near: 1, far: 30000, max_polar: 0.495 },
  nhan: {
    tieu_de: 'Công trình 3D',
    hang_muc: 'Hạng mục',
    toan_bo: 'Toàn bộ',
    huong_nhin: 'Hướng nhìn',
    trinh_dien: 'Trình diễn',
    mat_cat: 'Mặt cắt',
    muc_nuoc_ho: 'Mực nước hồ',
    hien_mat_nuoc: 'Hiện mặt nước',
    dia_hinh: 'Địa hình',
    dia_hinh_2023: 'Địa hình năm 2023',
    dien_tich: 'Diện tích mặt hồ F',
    dung_tich: 'Dung tích W',
    luu_luong_xa: 'Lưu lượng chảy qua tràn Q',
    duoi_nguong: '(dưới ngưỡng tràn +{z} m)',
    xoay_tu_dong: 'Xoay tự động',
    tham_quan: 'Tham quan',
    dung_tham_quan: 'Dừng tham quan',
    chup_4k: 'Chụp ảnh 4K',
    xem_360: 'Xem 360°',
    dung_xem_360: 'Dừng xoay 360°',
    xem_360_phuong_vi: 'Phương vị quay',
    xem_360_do_cao: 'Độ cao góc nhìn',
    xem_360_toc_do: 'Tốc độ quay',
    vat_lieu: 'Vật liệu',
    cau_kien: 'Cấu kiện',
    tong_ket: 'Quy mô mô hình',
    chon_cau_kien: 'Bấm vào một cấu kiện trên mô hình.',
    bo_chon: 'Bỏ chọn',
    phong_toi: 'Phóng tới',
    bang_thuoc_tinh: {
      hang_muc: 'Hạng mục',
      loai: 'Loại',
      family: 'Family',
      type: 'Type',
      ten: 'Tên',
      id_revit: 'ID Revit',
      mo_hinh: 'Mô hình',
      kich_thuoc: 'Kích thước',
      cao_trinh: 'Cao trình',
      tam_xy: 'Tâm X, Y',
    },
    kich_thuoc_gia_tri: '{a} × {b} m (mặt bằng × cao)',
    cao_trinh_gia_tri: '{a} … {b}',
    mat_cat_ct: {
      tieu_de: 'Mặt cắt công trình',
      ve: 'Vẽ mặt cắt',
      dang_chon: 'Đang chọn… (Esc để huỷ)',
      chon_a: 'Bấm điểm đầu A trên mô hình hoặc địa hình.',
      chon_b: 'Bấm điểm cuối B.',
      xoa: 'Xoá mặt cắt',
      doi_chieu: 'Đổi chiều A ↔ B',
      cat_3d: 'Cắt 3D',
      xuat_png: 'Xuất PNG',
      phong_to: 'Phóng to khung',
      thu_nho: 'Thu nhỏ khung',
      thu_gon: 'Thu gọn',
      dong: 'Đóng mặt cắt',
      keo_cao: 'Kéo để đổi chiều cao',
      keo_di: 'Kéo để di chuyển · nhấp đúp để đưa về chỗ cũ',
      cuon: 'Cuộn chuột để phóng · kéo để dịch · nhấp đúp để xem toàn tuyến',
      dai: 'Dài {l} m',
      tu_a: 'A: X {x}  Y {y}  Z {z}',
      tu_b: 'B: X {x}  Y {y}  Z {z}',
      mat_ground: 'Mặt đất: {z} m',
      muc_nuoc: 'Mực nước {z} m',
      truc_ngang: 'Cự ly (m)',
      truc_dung: 'Cao trình (m)',
      cu_ly: 'Cự ly {d} m',
      con_tro: 'Cao trình con trỏ: {z} m',
      huong_tc: 'Tường chắn sóng TK',
      huong_dd: 'Đỉnh đập TK',
      dinh_a: 'A',
      dinh_b: 'B',
      khong_co: '—',
    },
    tour: {
      cum: 'Cụm công trình đầu mối hồ Hòa Trung',
      toan_canh: 'Toàn cảnh',
      n_cau_kien: '{n} cấu kiện',
      n_cau_kien_4: '{n} cấu kiện · 4 hạng mục',
    },
    hud: 'Kéo để xoay · cuộn để phóng · rê chuột để xem cấu kiện · nhấp để chọn',
    tip: {
      x: 'X = {v}',
      y: 'Y = {v}',
      z: 'Z = {v} m',
      nhom: '{nhom} · {vat_lieu}',
    },
    diem_nong_the: 'Thông số hạng mục',
    nguon_du_lieu: 'Nguồn dữ liệu',
    ghi_chu: 'Cấu kiện và tam giác đếm từ mô hình Revit đang nạp; kích thước là hộp bao theo trục mô hình.',
    huong: [
      { khoa: '3d', nhan: '3D' },
      { khoa: 'top', nhan: 'Top' },
      { khoa: 'bottom', nhan: 'Bottom' },
      { khoa: 'front', nhan: 'Front' },
      { khoa: 'back', nhan: 'Back' },
      { khoa: 'left', nhan: 'Left' },
      { khoa: 'right', nhan: 'Right' },
    ],
    ve_3d: 'Về hướng nhìn 3D mặc định',
    quay_360: 'Quay vòng 360°',
    huong_bac: 'B',
    vc_hint: 'Bấm mặt/cạnh/góc để đổi hướng nhìn',
    vc_lat: { up: 'Lật sang mặt bên trên', down: 'Lật sang mặt bên dưới', left: 'Lật sang mặt bên trái', right: 'Lật sang mặt bên phải' },
    hien_diem_nong: 'Hiện tên hạng mục trên mô hình',
  },
});

/** TOD: đổi số hex của bản gốc sang chuỗi '#rrggbb' cho nội dung dễ đọc/sửa. */
function todOut(t) {
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  return { sky: t.sky, hs: hex(t.hs), hg: hex(t.hg), hi: t.hi, sc: hex(t.sc), si: t.si, sp: t.sp };
}

/* ---------- webgis.json ---------- */
writeJson('content/webgis.json', {
  tieu_de: 'WebGIS',
  lop_nen: [
    {
      khoa: 'esri',
      nhan: 'Ảnh vệ tinh Esri',
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      max_zoom: 19,
      ghi_cong: '© Esri',
      mac_dinh: true,
    },
    {
      khoa: 'osm',
      nhan: 'OpenStreetMap',
      url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
      max_zoom: 19,
      ghi_cong: '© OpenStreetMap',
      mac_dinh: false,
    },
  ],
  lop_phu: [
    { khoa: 'dt2023-anh', nhan: 'Địa hình năm 2023 – ảnh màu', nguon: '2023.map.anh', do_duc: 100, bat: true },
    { khoa: 'dt2023-cao', nhan: 'Địa hình năm 2023 – cao độ, đồng mức 5 m', nguon: '2023.map.cao', do_duc: 85, bat: false },
  ],
  ghi_cong: 'Ảnh nền © Esri, © OpenStreetMap',
  crs_band: 'Hiển thị WGS84 (EPSG:4326). Nền © Esri, © OpenStreetMap.',
  thong_bao_mat_mang:
    'Chưa tải được bản đồ nền. Ảnh vệ tinh/OpenStreetMap cần kết nối Internet. Lớp địa hình trong files vẫn hiển thị bình thường.',
  cong_cu: {
    do_dai: 'Đo chiều dài',
    do_dien_tich: 'Đo diện tích',
    trac_doc: 'Trắc dọc địa hình',
    xuat_geojson: 'Xuất GeoJSON',
  },
  nhan: {
    lop_du_lieu: 'Lớp dữ liệu và công cụ',
    cong_cu: 'Công cụ',
    doc_toa_do: 'Rê chuột trên bản đồ để đọc tọa độ và cao độ',
    khong_ro: '—',
    nen_ban_do: 'Nền bản đồ',
    lop_phu: 'Lớp phủ địa hình',
    do_duc: 'độ đục',
    ban_do_nho: 'Bản đồ nhỏ',
    xem_trong_3d: 'Xem điểm này trong 3D',
    ban_do_nho_mo_ta: 'Bản đồ nhỏ — vị trí và hướng nhìn camera',
    huong_dan: {
      do_dai: 'Đo chiều dài: bấm các điểm, bấm đúp để kết thúc.',
      do_dien_tich: 'Đo diện tích: bấm các đỉnh, bấm đúp để khép vùng.',
      trac_doc: 'Trắc dọc địa hình: bấm các điểm của tuyến, bấm đúp để vẽ trắc dọc.',
      tat: 'Đã tắt công cụ.',
    },
    ket_qua: {
      chieu_dai: 'Chiều dài',
      dien_tich: 'Diện tích',
      chu_vi: 'Chu vi',
      diem: 'điểm',
      truc_ngang: 'Cự ly (m)',
      truc_dung: 'Cao trình (m)',
      cao_do: 'Cao độ',
      khong_co_du_lieu: 'Không có dữ liệu cao độ',
      ten_lop: { do_dai: 'Đường đo', dien_tich: 'Vùng đo', trac_doc: 'Tuyến trắc dọc' },
    },
  },
});

/* ---------- du-lieu.json ---------- */
writeJson('content/du-lieu.json', {
  tieu_de: 'Dữ liệu & độ tin cậy',
  bang_nguon: {
    tieu_de: 'Đặc trưng và nguồn',
    cot: ['Lớp', 'Nguồn và cách xử lý'],
    hien_thi: true,
  },
  nguon_bim: { tieu_de: 'Nguồn mô hình BIM', nguon: BM.nguon, dinh_vi: BM.dinh_vi.ghi },
  muc_truong_thanh: {
    tieu_de: 'Mức trưởng thành',
    cot: ['Mức', 'Nội dung'],
    dong: [
      { muc: '1', noi_dung: 'Mô tả: hình học, đặc trưng công trình' },
      { muc: '2', noi_dung: 'Thông tin: số liệu đo, hồ sơ gắn vào mô hình' },
      { muc: '3', noi_dung: 'Mô phỏng: điều tiết, kịch bản' },
      { muc: '4', noi_dung: 'Kết nối: quan trắc, SCADA thời gian thực' },
      { muc: '5', noi_dung: 'Tự chủ (không áp dụng)' },
    ],
    /**
     * D8: bản gốc ghi "Hiện tại: chưa có dữ liệu (mức 0)" — câu của chế độ mẫu trống.
     * Chủ dự án sẽ duyệt mức thực (QUYET_DINH B/D8). Tạm để null + giữ câu gốc trong ghi_chu
     * để KHÔNG tự khẳng định một mức mới.
     */
    ghi_chu_hien_tai: 'Mức đang đánh giá chờ chủ dự án duyệt (D8).',
    muc_de_xuat: null,
    muc_de_xuat_can_cu: [
      'Có dữ liệu hình học: 4 bộ DEM/địa hình (2023, 2025, 2026, đập 2026) và mô hình Revit đầu mối (1 172 cấu kiện).',
      'Có chuỗi mực nước thực đo 1990–2025 (nhập tay, 12 326 ngày có số liệu) — mức 2 "một phần" (chưa có số đọc trực tuyến).',
      'Có Z~F~V 2014/2023 và mô phỏng điều tiết lũ tái lập thiết kế — mức 3.',
      'Chưa kết nối quan trắc/SCADA thời gian thực — chưa đạt mức 4.',
    ],
  },
  /** Bản gốc ẩn nội dung này do `.note{display:none}`; bản mới hiện lại (mục 5, mục 6.2). */
  he_thong_khong_lam: {
    tieu_de: 'Hệ thống không làm',
    bat: true,
    dong: [
      'Không điều khiển cống, cửa van hay thiết bị nào.',
      'Không tự đặt ngưỡng hay tự ban hành cảnh báo; bản tin CAP chỉ diễn tập.',
      'Không thay quy trình vận hành được phê duyệt.',
      'Không thay kiểm định an toàn đập theo quy định.',
    ],
  },
  nhan: {
    nguon: 'Nguồn',
    dinh_vi: 'Định vị',
    chua_co: 'Chưa có dữ liệu',
  },
  bang_trong: {
    kiem_ke: 'Chưa kiểm kê thành phần hồ chứa',
    thong_so: 'Chưa có thông số',
    kiem_tra_mo_hinh: 'Chưa có kết quả kiểm tra mô hình',
    danh_muc_du_lieu: 'Chưa có danh mục dữ liệu',
    muc_sap_xep: 'Tất cả',
  },
  ghi_chu: '',
});

/* ---------- so-mau-thuan.json (bản gốc rỗng) ---------- */
writeJson('content/so-mau-thuan.json', {
  tieu_de: 'Sổ mâu thuẫn dữ liệu',
  ghi_chu: 'Những chỗ các nguồn số liệu chưa khớp nhau, kèm cách mô hình đang xử lý.',
  muc: [],
});

/* ---------- ha-du.json ---------- */
writeJson('content/ha-du.json', {
  tieu_de: 'Cổng hạ du',
  phu: 'Cổng thông tin hạ du · chỉ hiển thị lớp Công khai',
  dong_thong_bao: { nhan: 'Thông báo xả lũ và cấp báo động', gia_tri: 'Chưa có' },
  ghi_chu_bao_dong:
    'Cấp báo động theo lưu lượng xả do cơ quan có thẩm quyền ban hành trong phương án ứng phó hạ du. Phương án này chưa có trong hệ thống nên cổng không hiển thị cấp báo động nào.',
  dong_xa_huong: { nhan: 'Xã, phường bị ảnh hưởng', gia_tri: 'Chưa có' },
  dong_muc_nuoc: { nhan: 'Mực nước hồ đo gần nhất', gia_tri_khong_co: '—' },
  dong_du_bao: { nhan: 'Dự báo mưa tại hồ 72 giờ tới', gia_tri_khong_co: '—' },
  so_khan_cap: {
    tieu_de: 'Số khẩn cấp',
    so: [
      { so: '112', nhan: 'Cứu nạn' },
      { so: '114', nhan: 'Cứu hỏa, cứu hộ' },
      { so: '115', nhan: 'Cấp cứu' },
    ],
  },
  mien_tru:
    'Miễn trừ: đây là sản phẩm nghiên cứu của luận án, không phải kênh thông báo chính thức. Khi có lũ, làm theo hướng dẫn của chính quyền địa phương và đơn vị quản lý hồ.',
  an_mac_dinh: true,
});

/* ---------- trinh-chieu.json (kịch bản mặc định chỉ dùng tiêu đề/nội dung có sẵn) ----------
 * Chú thích dùng biểu thức gắn khoá `{{đường.dẫn}}` — chỉ TRÍCH nội dung có sẵn (CLAUDE.md §6.1).
 * `dia_hinh.<id>.wl_bay` đọc thẳng từ siêu dữ liệu địa hình trong `reference/`.
 */
{
  const wlBay = (id) => {
    const b = terrainMeta.find((t) => t.id === id);
    return b ? b.wl_bay : null;
  };
  writeJson('content/trinh-chieu.json', {
    tieu_de: 'Kịch bản trình chiếu',
    nap_truoc: { bat: true, nhan: 'Đang nạp trước dữ liệu của kịch bản…' },
    canh: [
      {
        id: 'c01',
        man: 'gioithieu',
        tham_so: {},
        tieu_de: 'Hồ chứa nước Hòa Trung',
        chu_thich: 'Mực nước dâng bình thường {{cao_trinh.mndbt}} m · Mực nước chết {{cao_trinh.mnc}} m',
        thoi_luong_s: 12,
      },
      {
        id: 'c02',
        man: 'webgis',
        tham_so: {},
        tieu_de: 'Vị trí trên ảnh vệ tinh',
        chu_thich: '',
        thoi_luong_s: 12,
      },
      {
        id: 'c03',
        man: 'antoan',
        tham_so: { nam_dia_hinh: '2026', muc_nuoc: wlBay('2026'), bookmark_camera: 'vung_dap', tu_chay: false },
        tieu_de: 'Địa hình năm 2026',
        chu_thich: 'Mực nước lúc bay {{dia_hinh.2026.wl_bay}} m',
        thoi_luong_s: 15,
      },
      {
        id: 'c04',
        man: 'antoan',
        tham_so: { nam_dia_hinh: '2026', muc_nuoc: 41.1, bookmark_camera: 'toan_ho', tu_chay: false },
        tieu_de: 'Địa hình năm 2026',
        chu_thich: 'Mực nước dâng bình thường {{cao_trinh.mndbt}} m',
        thoi_luong_s: 15,
      },
      {
        id: 'c05',
        man: 'ct3d',
        tham_so: { hang_muc: '', thoi_diem: 'ngay' },
        tieu_de: 'Công trình 3D',
        chu_thich: '',
        thoi_luong_s: 15,
      },
      {
        id: 'c06',
        man: 'ct3d',
        tham_so: { hang_muc: 'tran', thoi_diem: 'ngay', muc_nuoc: 43.26 },
        tieu_de: 'Công trình 3D',
        chu_thich: 'Mực nước dâng gia cường {{cao_trinh.mndgc}} m',
        thoi_luong_s: 15,
      },
      {
        id: 'c07',
        man: 'mophonglu',
        tham_so: { tran_lu: 'p1', tu_chay: true },
        tieu_de: 'Mô phỏng lũ',
        chu_thich: '',
        thoi_luong_s: 15,
      },
      {
        id: 'c08',
        man: 'mucnuoc',
        tham_so: { muc_nuoc: 41.1 },
        tieu_de: 'Quan hệ Z~F~V lòng hồ',
        chu_thich: 'Mực nước dâng bình thường {{cao_trinh.mndbt}} m',
        thoi_luong_s: 15,
      },
      {
        id: 'c09',
        man: 'dulieu',
        tham_so: {},
        tieu_de: 'Dữ liệu & độ tin cậy',
        chu_thich: '',
        thoi_luong_s: 12,
      },
    ],
  });
}

/* =====================================================================
 * 3. kết thúc
 * ===================================================================== */
if (CHECK) {
  console.log(`Seed khớp: ${dataFiles.length} file dữ liệu nặng + nội dung content/ đều đúng.`);
} else {
  console.log(`Đã ghi ${written.length} file (${dataFiles.length} dữ liệu nặng + manifest, phần còn lại là content/).`);
  console.log(`  content/    ${fs.readdirSync(CONTENT).length} tệp`);
  console.log(`  public/data ${dataFiles.length + 4} tệp dữ liệu`);
}
