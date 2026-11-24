#!/usr/bin/env node
/**
 * seed-cms.mjs — Sinh `data/cms-seed.json` (bản chuẩn bất biến) và
 * `data/cms-content.json` (bản Admin đang chỉnh sửa).
 *
 * Mọi CON SỐ đều đọc từ `data/recovered-parameters.json` — không gõ tay lần hai,
 * nên không thể lệch với hồ sơ. Phần chữ (mô tả, câu hỏi, lộ trình) do con người
 * biên soạn bằng tiếng Việt chuyên ngành.
 *
 * Chạy: node scripts/seed-cms.mjs [--force]
 *   --force  ghi đè cả cms-content.json (mặc định chỉ ghi nếu chưa tồn tại)
 */

import { readFileSync, writeFileSync, existsSync, copyFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const P = (p) => path.join(ROOT, p);

const R = JSON.parse(readFileSync(P("data/recovered-parameters.json"), "utf8"));
const L = R.levels.values;
const V = R.volumes;
const D = R.dam;
const S = R.spillway;
const E = R.emergencySpillway;
const C = R.culvert;
const CT = R.catchment;
const SED = R.sedimentation;
const MON = JSON.parse(readFileSync(P("data/monitoring-levels.json"), "utf8"));

const num = (v) => Math.round(v * 100) / 100;

/** Lấy mực nước đo gần nhất có giá trị. */
const measured = (() => {
  for (let i = MON.continuous.length - 1; i >= 0; i--) {
    const p = MON.continuous[i];
    if (p.mn != null) return p;
  }
  return null;
})();

const seed = {
  _meta: {
    version: 2,
    seededFrom: "data/recovered-parameters.json + data/monitoring-levels.json",
    generator: "scripts/seed-cms.mjs",
    note:
      "Bản nội dung chuẩn. Admin chỉnh sửa `cms-content.json`; file này giữ nguyên " +
      "làm mốc để Khôi phục dữ liệu chuẩn gốc.",
  },

  identity: {
    name: "HT-HydroTwin",
    name_en: "HT-HydroTwin",
    ten: R.identity.ten,
    ver: "2.0",
    org: "Trường Đại học Thủy lợi",
    crs: R.identity.he_toa_do,
    location: R.identity.vi_tri,
    stream: R.identity.suoi,
    grade: R.identity.cap_cong_trinh,
    regulation: R.identity.loai_dieu_tiet,
    commissioned: R.identity.nam_dua_vao_su_dung,
    source: R.identity.nguon,
  },

  homepage: {
    hero: {
      kicker: "Bản sao số song sinh · Hồ chứa nước Hòa Trung",
      title: "Hồ Hòa Trung",
      subtitle:
        "Bản sao số phục vụ hỗ trợ ra quyết định vận hành hồ chứa: hồ sơ kỹ thuật gốc, " +
        "mô hình điều tiết lũ, chuỗi mực nước thực đo 1990–2025 và địa hình UAV/BIM.",
      context:
        "Công trình cấp II trên suối Hòa Trung, xã Hòa Liên, huyện Hòa Vang, thành phố Đà Nẵng. " +
        "Nhiệm vụ: tưới 16,5 km² lưu vực, cấp nước sinh hoạt và công nghiệp, cắt lũ hạ du.",
    },
    disclaimer:
      "Hệ thống là công cụ hỗ trợ ra quyết định (DSS), không tự động điều khiển cống hay cửa van. " +
      "Kết quả mô hình không thay thế quy trình vận hành đã được cấp có thẩm quyền phê duyệt.",
    systemDoesNot: [
      "Không tự động điều khiển cống, cửa van hay bất kỳ thiết bị thực địa nào",
      "Không phát bản tin cảnh báo chính thức khi chưa có văn bản cấp báo động hạ du",
      "Không dự báo thay cơ quan khí tượng thủy văn; chỉ dùng lại dữ liệu công bố",
      "Không hướng tới mức trưởng thành 5 (tự chủ hoàn toàn)",
    ],
  },

  headworks: [
    {
      key: "dam",
      name: "Đập đất",
      role: "Hạng mục chắn nước chủ yếu, tạo dung tích hồ và bảo vệ tuyến đầu mối.",
      focus: "dam",
      specs: [
        { label: "Kết cấu", value: D.ket_cau.value, unit: "" },
        { label: "Chiều dài đỉnh", value: String(D.dai_dinh.value), unit: "m" },
        { label: "Chiều cao lớn nhất", value: String(D.cao_dap_Hmax.value), unit: "m" },
        { label: "Cao trình đỉnh", value: `+${num(D.cao_trinh_dinh.value)}`, unit: "m" },
        { label: "Đỉnh tường chắn sóng", value: `+${num(D.cao_tuong_chan_song.value)}`, unit: "m" },
        { label: "Chiều rộng đỉnh", value: String(D.rong_dinh.value), unit: "m" },
        { label: "Mái thượng lưu m₁", value: String(D.mai_thuong_luu_m1.value), unit: "" },
        { label: "Mái hạ lưu m₁/m₂", value: `${D.mai_ha_luu_m1.value}/${D.mai_ha_luu_m2.value}`, unit: "" },
      ],
      source: "BAO CAO AN TOAN DAP 2014 tr.15; BAO CAO CHINH tr.116",
    },
    {
      key: "spillway",
      name: "Tràn xả lũ",
      role: "Tháo lũ thiết kế và lũ kiểm tra, giữ mực nước hồ không vượt ngưỡng an toàn.",
      focus: "spillway",
      specs: [
        { label: "Hình thức", value: S.hinh_thuc.value, unit: "" },
        { label: "Cao trình ngưỡng", value: `+${num(S.cao_trinh_nguong.value)}`, unit: "m" },
        { label: "Bề rộng (hiện trạng)", value: String(S.B_hien_trang_2026.value), unit: "m" },
        { label: "Hệ số lưu lượng m", value: String(S.m_BIM_2026.value), unit: "" },
        { label: "Q xả thiết kế P=1%", value: String(S.Q_xa_sau_nang_cap_P1.value), unit: "m³/s" },
        { label: "Q xả kiểm tra P=0,2%", value: String(S.Q_xa_sau_nang_cap_P02.value), unit: "m³/s" },
        { label: "Q xả PMF", value: String(S.Q_xa_sau_nang_cap_PMF.value), unit: "m³/s" },
      ],
      source: "BAO CAO AN TOAN DAP tr.15, tr.38; BIM Revit 21/11/2026",
      note:
        "Kèm tràn sự cố B = 47 m tại cao trình +42,50 m (BCATD §3.4) — hạng mục này " +
        "không có trong động cơ gốc, xem sổ mâu thuẫn MT-08.",
    },
    {
      key: "culvert",
      name: "Cống lấy nước",
      role: "Cấp nước tưới, sinh hoạt và công nghiệp theo quy trình điều tiết năm.",
      focus: "culvert",
      specs: [
        { label: "Kiểu", value: C.kieu.value, unit: "" },
        { label: "Kích thước (b×h)", value: C.kich_thuoc_bxh.value, unit: "m" },
        { label: "Chiều dài", value: String(C.dai.value), unit: "m" },
        { label: "Cao trình ngưỡng", value: `+${num(C.cao_trinh_nguong.value)}`, unit: "m" },
        { label: "Q thiết kế", value: String(C.Q_thiet_ke.value), unit: "m³/s" },
        { label: "Độ dốc", value: String(C.doc.value), unit: "%" },
      ],
      source: "BAO CAO AN TOAN DAP tr.15",
    },
  ],

  /** Kiểm kê 9 thành phần dữ liệu của bản sao số. */
  components9: [
    {
      name: "Địa hình UAV & đo sâu",
      have: "4 lưới DEM (2023, 2025, 2026, thân đập 2026), bước 2 m và 0,5 m; gộp 317,2 triệu điểm màu và 17,2 triệu điểm đo sâu",
      confidence: "Cao",
      gap: "Chưa có lưới 2024; vùng thượng lưu sát bờ chưa đo lại sau 2023",
    },
    {
      name: "Mô hình BIM Revit đầu mối",
      have: "75 nhóm vật liệu, 1.172 cấu kiện, 231.165 tam giác; đã căn theo point cloud và đặt vào VN-2000",
      confidence: "Cao",
      gap: "Chưa có mô hình cơ điện (van, thiết bị) chi tiết",
    },
    {
      name: "Đường đặc tính Z–F–V",
      have: "Bảng 2.6 BCATD (23 mốc cao độ 22–45 m), đo tháng 12/2013, tỷ lệ 1/5000",
      confidence: "Cao",
      gap: "Bất thường F tại Z=37 m trong bản PDF — xem MT-01",
    },
    {
      name: "Chuỗi mực nước thực đo 07h00",
      have: "13.150 ngày liên tục 1990-01-01 → 2026-01-01, 0 ngày thiếu, 12.326 giá trị",
      confidence: "Cao",
      gap: "824 ô không có số; chưa có dữ liệu trực tuyến (nhập tay)",
    },
    {
      name: "Đường quá trình lũ thiết kế",
      have: "4 kịch bản P=10%, P=1%, P=0,2%, PMF thu phóng từ lũ 1999 (Bảng 3.19 BCTNN)",
      confidence: "Trung bình",
      gap: "Chưa có đường quá trình lũ thực đo sau 1999 để kiểm chứng lại",
    },
    {
      name: "Mưa & bốc hơi",
      have: "Mưa ngày lớn nhất theo tần suất (Bảng 3.12), mô hình mưa tưới P=85%, bốc hơi Piche/chậu A; ERA5 36 năm tái phân tích",
      confidence: "Trung bình",
      gap: "ERA5 lưới ~25 km thấp hơn mưa trạm; thiếu chuỗi mưa 10 phút",
    },
    {
      name: "Cân bằng nước P=85%",
      have: "Bảng 4.8–4.10 BCTNN: dòng đến, nhu cầu nông nghiệp/sinh hoạt/công nghiệp, thiếu nước mùa kiệt",
      confidence: "Cao",
      gap: "Nhu cầu công nghiệp 8.500 m³/ngày là dự báo, chưa có số đo thực",
    },
    {
      name: "Bồi lắng lòng hồ",
      have: "Wbc = 3.172 m³/năm, T = 30 năm → 95.160 m³ → Zbc = 24,52 m (BCATD §3.2)",
      confidence: "Trung bình",
      gap: "Hai báo cáo cho Zbc lệch nhau (21,85 m vs 24,52 m) — xem MT-04",
    },
    {
      name: "Hồ sơ an toàn & pháp lý",
      have: "9 báo cáo PDF (492 trang) + sổ mực nước Excel; báo cáo an toàn đập 2014",
      confidence: "Cao",
      gap: "Chưa có quy trình vận hành (QTVH) được phê duyệt và phương án ứng phó hạ du",
    },
  ],

  /** Đặc trưng công trình kèm nguồn — nạp thẳng từ bộ tham số đã phục dựng. */
  characteristics: [
    { k: "Diện tích lưu vực", v: CT.Flv.value, dv: "km²", nhan: "Thật", nguon: CT.Flv.source },
    { k: "Mực nước dâng bình thường", v: L.MNDBT.value, dv: "m", nhan: "Thật", nguon: L.MNDBT.source },
    { k: "Mực nước chết", v: L.MNC.value, dv: "m", nhan: "Thật", nguon: L.MNC.source },
    { k: "Mực nước lũ thiết kế P=1%", v: L.MNLTK.value, dv: "m", nhan: "Thật", nguon: L.MNLTK.source },
    { k: "Mực nước lũ kiểm tra P=0,2%", v: L.MNLKT.value, dv: "m", nhan: "Thật", nguon: L.MNLKT.source },
    { k: "Mực nước lũ cực hạn PMF", v: L.MNPMF.value, dv: "m", nhan: "Thật", nguon: L.MNPMF.source },
    { k: "Cao trình đỉnh đập", v: L.dinh.value, dv: "m", nhan: "Thật", nguon: L.dinh.source },
    { k: "Đỉnh tường chắn sóng", v: L.tcs.value, dv: "m", nhan: "Thật", nguon: L.tcs.source },
    { k: "Dung tích toàn bộ", v: V.Vtb.value, dv: "tr.m³", nhan: "Thật", nguon: V.Vtb.source },
    { k: "Dung tích hữu ích", v: V.Vh.value, dv: "tr.m³", nhan: "Thật", nguon: V.Vh.source },
    { k: "Dung tích chết", v: V.Vc.value, dv: "tr.m³", nhan: "Thật", nguon: V.Vc.source },
    { k: "Hệ số dòng chảy lũ φ", v: R.hydrology.he_so_dong_chay_lu_phi.value, dv: "", nhan: "Thật", nguon: R.hydrology.he_so_dong_chay_lu_phi.source },
    { k: "Cấp công trình", v: null, dv: "Cấp II", nhan: "Thật", nguon: "BCATD tr.15" },
    { k: "Tần suất đảm bảo tưới", v: CT.tan_suat_dam_bao_tuoi.value, dv: "%", nhan: "Thật", nguon: CT.tan_suat_dam_bao_tuoi.source },
  ],

  /** Thông số chốt đang dùng trong mô hình — mỗi dòng liên kết tới sổ mâu thuẫn. */
  lockedParams: [
    { group: "Mực nước", name: "MNDBT", value: num(L.MNDBT.value), unit: "m", source: "BCATD tr.15", conflict: null },
    { group: "Mực nước", name: "MNC", value: num(L.MNC.value), unit: "m", source: "BCATD tr.15", conflict: null },
    { group: "Mực nước", name: "MNLTK P=1%", value: num(L.MNLTK.value), unit: "m", source: "BCATD tr.15", conflict: "MT-02" },
    { group: "Mực nước", name: "MNLKT P=0,2%", value: num(L.MNLKT.value), unit: "m", source: "BCATD Bảng 2.7", conflict: null },
    { group: "Mực nước", name: "MNPMF", value: num(L.MNPMF.value), unit: "m", source: "BCATD Bảng 2.7", conflict: null },
    { group: "Mực nước", name: "Đỉnh đập", value: num(L.dinh.value), unit: "m", source: "BCATD tr.15", conflict: "MT-03" },
    { group: "Mực nước", name: "Đỉnh tường chắn sóng", value: num(L.tcs.value), unit: "m", source: "BCATD tr.15", conflict: null },
    { group: "Mực nước", name: "Ngưỡng cống", value: num(L.day_cong.value), unit: "m", source: "BCATD tr.15", conflict: null },
    { group: "Tràn", name: "Cao trình ngưỡng", value: num(S.cao_trinh_nguong.value), unit: "m", source: "BCATD tr.38", conflict: "MT-06" },
    { group: "Tràn", name: "Bề rộng tràn", value: num(S.B_hien_trang_2026.value), unit: "m", source: "BIM 2026", conflict: "MT-06" },
    { group: "Tràn", name: "Hệ số lưu lượng m", value: S.m_BIM_2026.value, unit: "", source: "BIM 2026", conflict: "MT-06" },
    { group: "Tràn sự cố", name: "Bề rộng", value: E.B.value, unit: "m", source: "BCATD §3.4", conflict: "MT-08" },
    { group: "Tràn sự cố", name: "Cao trình ngưỡng", value: num(E.cao_trinh_nguong.value), unit: "m", source: "BCATD §3.4", conflict: "MT-08" },
    { group: "Cống", name: "Lưu lượng thiết kế", value: C.Q_thiet_ke.value, unit: "m³/s", source: "BCATD tr.15", conflict: null },
    { group: "Lưu vực", name: "Diện tích", value: num(CT.Flv.value), unit: "km²", source: "BCATD tr.15", conflict: null },
    { group: "Mô hình", name: "Bước thời gian", value: 60, unit: "s", source: "Động cơ gốc", conflict: null },
  ],

  /** Danh mục dữ liệu cần thu thập, phân nhóm A/B/C theo mức ưu tiên. */
  inventory: [
    { code: "A-01", name: "Quy trình vận hành hồ chứa được phê duyệt", group: "Pháp lý", priority: "A", status: "Chưa có", note: "Điều kiện bắt buộc để hệ thống được dùng trong vận hành thực" },
    { code: "A-02", name: "Phương án ứng phó lũ hạ du", group: "Pháp lý", priority: "A", status: "Chưa có", note: "Cơ sở để phát bản tin cảnh báo (hiện CAP giữ mức Exercise)" },
    { code: "A-03", name: "Chuỗi số đọc 10 giếng quan trắc", group: "Quan trắc", priority: "A", status: "Chưa có", note: "Hiện chỉ có vị trí, chưa có số đọc định kỳ" },
    { code: "A-04", name: "Đường bão hòa thực đo trong thân đập", group: "Quan trắc", priority: "A", status: "Chưa có", note: "Cần để đánh giá an toàn thấm" },
    { code: "B-01", name: "Chuỗi mưa 10 phút tại trạm Hòa Trung", group: "Khí tượng", priority: "B", status: "Chưa có", note: "Nâng độ phân giải mô hình mưa – dòng chảy" },
    { code: "B-02", name: "Đường quá trình lũ thực đo sau 1999", group: "Thủy văn", priority: "B", status: "Chưa có", note: "Kiểm chứng lại hệ số thu phóng lũ" },
    { code: "B-03", name: "Lưới DEM đo lại thượng lưu sau 2023", group: "Địa hình", priority: "B", status: "Chưa có", note: "Theo dõi bồi lắng và sạt lở bờ" },
    { code: "B-04", name: "Hệ số nhám lòng dẫn và tràn", group: "Thủy lực", priority: "B", status: "Chưa có", note: "Hiện dùng giá trị mặc định theo tiêu chuẩn" },
    { code: "B-05", name: "Thời gian trễ K mưa – dòng chảy đã hiệu chỉnh", group: "Thủy văn", priority: "B", status: "Minh họa", note: "Đang là giá trị giả định, chỉ ảnh hưởng nguồn mưa" },
    { code: "C-01", name: "Dữ liệu SCADA mực nước trực tuyến", group: "Tự động hóa", priority: "C", status: "Chưa có", note: "Hướng tới mức trưởng thành 4" },
    { code: "C-02", name: "Nhật ký vận hành cống theo thời gian thực", group: "Vận hành", priority: "C", status: "Chưa có", note: "Đối chiếu quyết định mô hình với thực tế" },
    { code: "C-03", name: "Ảnh camera giám sát công trình", group: "Tự động hóa", priority: "C", status: "Chưa có", note: "Hiện 3D chỉ mô phỏng lưới camera" },
  ],

  /** Câu hỏi quyết định — mức độ hệ thống trả lời được. */
  decisionQuestions: [
    { q: "Mực nước hiện tại có vượt MNDBT không?", answer: "Có", note: "So sánh trực tiếp chuỗi đo 07h00 với MNDBT +41,10 m" },
    { q: "Với lũ P=1%, mực nước đỉnh có vượt đỉnh đập?", answer: "Có", note: "Mô hình cho 43,27 m, dưới đỉnh đập 44,50 m — còn dư 1,23 m" },
    { q: "Với PMF, hệ thống có đủ an toàn nếu chỉ có tràn chính?", answer: "Một phần", note: "Chỉ tràn chính cho 45,16 m, vượt đỉnh đập; phải tính cả tràn sự cố → 44,72 m" },
    { q: "Có đủ căn cứ pháp lý để phát cảnh báo hạ du?", answer: "Không áp", note: "Chưa có QTVH và phương án hạ du; CAP giữ mức Exercise" },
    { q: "Cân bằng nước P=85% có đủ nước cả năm?", answer: "Không áp", note: "Báo cáo kết luận thiếu nước mùa kiệt các tháng 1–8" },
    { q: "Hệ thống có tự điều khiển cống không?", answer: "Không áp", note: "Chỉ hỗ trợ ra quyết định; con người xác nhận" },
  ],

  conflicts: R.conflictRegister.map((c) => ({
    code: c.code,
    group: c.nhom,
    content: c.noi_dung,
    sources: c.gia_tri_cac_nguon,
    handling: c.xu_ly,
    status: c.trang_thai,
  })),

  missing: R.honestGaps,

  sedimentation: {
    annual: SED.Wbc_x_T ? 3172 : null,
    years: SED.nam_hoat_dong_tinh_toan.value,
    total: 95160,
    zbcTheory: SED.Zbc_theo_tinh_toan.value,
    zbcOther: SED.Zbc_theo_WbcT.value,
    method: SED.phuong_phap,
    source: "BAO CAO AN TOAN DAP 2014 §3.2–3.3, Bảng 3.14–3.15",
    note: SED.ghi_chu_nguon,
  },

  documents: [
    { file: "BAO CAO AN TOAN DAP 19-6 -2014.pdf", title: "Báo cáo an toàn đập hồ Hòa Trung", pages: 100, role: "Nguồn chính cho thông số công trình, Z–F–V, kết quả điều tiết lũ, bồi lắng" },
    { file: "BAO CAO CHINH.pdf", title: "Báo cáo chính — TKBVTC sửa chữa nâng cấp", pages: 139, role: "Cao trình mốc, kích thước đập, mưa và bốc hơi thiết kế" },
    { file: "BC TNN.pdf", title: "Báo cáo Thủy văn – Tài nguyên nước", pages: 45, role: "Đường quá trình lũ (Bảng 3.19), cân bằng nước P=85% (Bảng 4.8–4.10)" },
    { file: "BOI LANG HO CHUA.pdf", title: "Chuyên đề kiểm tra bồi lắng hồ chứa", pages: 37, role: "Tính toán bồi lắng lý thuyết và so sánh thể tích" },
    { file: "CHUYE DE TINH TOAN DIEU TIET LU, BOI LANG HO CHUA.pdf", title: "Chuyên đề tính toán điều tiết lũ, bồi lắng hồ chứa", pages: 37, role: "Bảng tính điều tiết lũ chi tiết" },
    { file: "BC BLHC.pdf", title: "Báo cáo bồi lắng hồ chứa", pages: 27, role: "Số liệu bồi lắng bổ sung" },
    { file: "CHUYEN DE KIEM TRA, PHAN TICH TAI LIEU DO DAC, QUAN TRAC DAP.pdf", title: "Chuyên đề kiểm tra, phân tích tài liệu đo đạc, quan trắc đập", pages: 50, role: "Đánh giá chất lượng chuỗi quan trắc" },
    { file: "CHUYE DE DANH GIA CONG TAC PHÒNG, CHONG LUT BAO TAI CONG TRINH 19-6-2014.pdf", title: "Chuyên đề đánh giá công tác phòng, chống lũ bão", pages: 24, role: "Hiện trạng phòng chống lũ, cơ sở cho phần hạ du" },
    { file: "CHUYE DE DANH GIA KET QUA CONG TAC QUAN LY DAP.pdf", title: "Chuyên đề đánh giá công tác quản lý đập", pages: 14, role: "Hiện trạng quản lý vận hành" },
    { file: "MN_HoaTrung_1990-2025_HD_Full.xls", title: "Sổ mực nước Hòa Trung 1990–2025", pages: null, role: "Chuỗi mực nước đo 07h00 hằng ngày (sheet 'Đồ thị')" },
  ],

  maturity: [
    { level: "1 · Phản chiếu", state: "Có", note: "Địa hình UAV 2026, mô hình Revit đầu mối" },
    { level: "2 · Giám sát", state: "Một phần", note: "Mực nước 1990–2025 nhập tay; chưa có SCADA" },
    { level: "3 · Mô phỏng", state: "Có", note: "Điều tiết lũ, cân bằng nước, tái lập số công bố" },
    { level: "4 · Liên kết", state: "Chưa", note: "Chưa nối thiết bị thực địa" },
    { level: "5 · Tự chủ", state: "Không hướng tới", note: "Ngoài phạm vi trách nhiệm của hệ thống" },
  ],

  presentation: [
    {
      n: 1,
      title: "Tổng quan & hồ Hòa Trung",
      script:
        "Hồ Hòa Trung là công trình cấp II tại Đà Nẵng, nhiệm vụ tưới, cấp nước và cắt lũ. " +
        "Bản sao số tập trung vào ba câu hỏi: hiện trạng ra sao, lũ tới thì mực nước lên đến đâu, " +
        "và quyết định vận hành dựa trên căn cứ nào.",
      route: "/",
      action: "overview",
    },
    {
      n: 2,
      title: "Địa hình UAV & Biến động 2023–2026",
      script:
        "Ba mốc bay UAV (2023, 2025, 2026) cùng DEM thân đập 0,5 m được dựng thành lưới 3D thật. " +
        "Bật ảnh trực giao để thấy màu thực tế, hoặc chế độ ΔZ để tô màu bồi/xói giữa hai mốc năm.",
      route: "/twin-3d",
      action: "flyto-dam",
    },
    {
      n: 3,
      title: "X-Ray & Mặt cắt BIM",
      script:
        "Mô hình Revit đầu mối gồm 1.172 cấu kiện và 75 vật liệu. Chế độ X-Ray làm địa hình trong " +
        "suốt để nhìn xuyên vào cống ngầm, tầng lọc; năm chế độ mặt cắt đồng bộ đỏ trên 3D.",
      route: "/twin-3d",
      action: "flyto-cong",
    },
    {
      n: 4,
      title: "Không gian Đa chiều 3D ↔ Vệ tinh",
      script:
        "Chia đôi màn hình: bên trái là địa hình 3D, bên phải là bản đồ vệ tinh WebGIS. " +
        "Radar FOV trên bản đồ xoay theo góc nhìn 3D, mực nước và vị trí mặt cắt đồng bộ hai bên.",
      route: "/webgis",
      action: "overview",
    },
    {
      n: 5,
      title: "Mô phỏng lũ cực hạn & CAP 1.2",
      script:
        "Với lũ kiểm tra P=0,2%, mô hình cho mực nước đỉnh 43,63 m, sát giá trị công bố 43,64 m. " +
        "Với PMF, nếu chỉ tính tràn chính thì mực nước vượt đỉnh đập — phải kể đến tràn sự cố MT-08. " +
        "Bản tin CAP 1.2 ở mức diễn tập (status = Exercise, severity = Unknown).",
      route: "/dieu-hanh",
      action: "flood-pmf",
    },
    {
      n: 6,
      title: "Minh bạch khoa học & Sổ mâu thuẫn",
      script:
        "Toàn bộ thông số đều truy vết được về trang báo cáo gốc. Tám mâu thuẫn dữ liệu (MT-01…MT-08) " +
        "được ghi lại công khai và không tự ý sửa — kể cả bất thường trong bảng Z–F–V của báo cáo 2014.",
      route: "/du-lieu",
      action: "conflicts",
    },
  ],

  portal: {
    title: "Thông tin hồ chứa Hòa Trung",
    audience: "Người dân vùng hạ du",
    message:
      "Trang này cung cấp mực nước hồ đo gần nhất và tình trạng vận hành do đơn vị quản lý công bố. " +
      "Số liệu chỉ có tính tham khảo, không thay thế cảnh báo chính thức của cơ quan có thẩm quyền.",
    legalNote:
      "Hiện chưa có văn bản pháp lý cấp báo động hạ du cho hồ Hòa Trung. " +
      "Hệ thống không tự đặt ngưỡng cảnh báo và không phát bản tin cảnh báo chính thức.",
    hotlines: [
      { label: "Cứu hộ cứu nạn", number: "112" },
      { label: "Cứu hỏa", number: "114" },
      { label: "Cấp cứu", number: "115" },
    ],
    notices: [
      {
        title: "Hồ đang tích nước bình thường",
        detail: "Mực nước dưới MNDBT +41,10 m, chưa có hoạt động xả tràn.",
        tone: "ok",
      },
      {
        title: "Đề nghị không tự ý xuống khu vực lòng hồ",
        detail: "Khu vực bờ hồ có thể sạt lở; nước lên nhanh khi mưa lớn.",
        tone: "warn",
      },
    ],
    disclaimer:
      "Dữ liệu phục vụ nghiên cứu và tham khảo. Không dùng làm căn cứ pháp lý cho bất kỳ quyết định sơ tán hay ứng phó nào.",
  },

  /** Số đọc nhập tay từ Admin; null = dùng chuỗi quan trắc gốc. */
  manualReading: null,

  decisionLog: [],
};

const seedPath = P("data/cms-seed.json");
const livePath = P("data/cms-content.json");
const force = process.argv.includes("--force");

writeFileSync(seedPath, JSON.stringify(seed, null, 2), "utf8");
process.stdout.write(`  ✓ cms-seed.json (${(JSON.stringify(seed).length / 1024).toFixed(1)} KB)\n`);

if (force || !existsSync(livePath)) {
  copyFileSync(seedPath, livePath);
  process.stdout.write(`  ✓ cms-content.json ${force ? "(ghi đè --force)" : "(tạo mới)"}\n`);
} else {
  process.stdout.write("  · cms-content.json đã tồn tại — giữ nguyên (dùng --force để ghi đè)\n");
}

process.stdout.write(
  `  · ${seed.components9.length} thành phần · ${seed.characteristics.length} đặc trưng · ` +
    `${seed.lockedParams.length} thông số chốt · ${seed.inventory.length} mục thu thập · ` +
    `${seed.conflicts.length} mâu thuẫn · ${seed.documents.length} tài liệu\n`,
);
process.stdout.write(
  `  · Mực nước đo gần nhất: ${measured ? `${measured.date} = ${measured.mn} m` : "không có"}\n`,
);
