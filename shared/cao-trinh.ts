import { z } from 'zod';
import { GhiDeCaoTrinh, MocCaoTrinh } from './primitives.ts';
/**
 * cao-trinh.json — SỔ ĐĂNG KÝ CÁC MỐC CAO TRÌNH + ghi đè theo module.
 *
 * Lý do tồn tại: bản gốc dùng các mốc cao trình rải rác trong từng module và có chỗ lệch
 * (D1: MNDGC 43,26 ở ba nơi nhưng 43,30 trên một đường kẻ biểu đồ). Thay vì rải hằng số
 * khắp component, mọi mốc nằm ở đây; module nào cần khác thì ghi đè và GẮN MÃ XUNG ĐỘT
 * để test/giao diện cảnh báo, không âm thầm lệch.
 *
 * Không chứa số liệu nào không có trong `reference/` (xem `hardcoded-constants.json`).
 */

export const ModuleCaoTrinh = z.enum([
  'gioi-thieu',
  'bieu-do-muc-nuoc',
  'zfv-mat-cat',
  'mo-phong-lu',
  'bim-3d',
  'dia-hinh-3d',
  'webgis',
]);

export const CaoTrinhSchema = z.object({
  _ghi_chu: z.string().default(''),
  /** Các mốc dùng chung, khoá ổn định. */
  moc: z.array(MocCaoTrinh),
  /** Ghi đè theo module: { [module]: { [khoa]: { gia_tri, conflict, ghi_chu } } } — mọi module/khoá đều tuỳ chọn. */
  ghi_de: z.partialRecord(ModuleCaoTrinh, z.record(z.string(), GhiDeCaoTrinh)).default({}),
});

export type CaoTrinhT = z.infer<typeof CaoTrinhSchema>;

/** Mốc cao trình mặc định — kiểu suy ra từ schema để khớp các trường mặc định (ky_hieu). */
export type MocCaoTrinhMacDinh = z.infer<typeof MocCaoTrinh>;

/**
 * Nguồn từng mốc: `hardcoded-constants.json → gioi_thieu.GTI.ho`, `zfv_section.LV`,
 * `mucnuoc_chart.REF`, `flood_sim.LV`, `core.bim.flow`.
 */
export const MOC_MAC_DINH: MocCaoTrinhMacDinh[] = [
  { khoa: 'tuong_chan_song', ten: 'Tường chắn sóng', ky_hieu: 'Z', z: 45.6, nguon: 'GTI.ho.tuong; zfv_section.LV.tcs; flood_sim.LV[0]; bim.flow fallback' },
  { khoa: 'dinh_dap', ten: 'Đỉnh đập', ky_hieu: 'Z', z: 44.7, nguon: 'GTI.ho.dinh_dap; zfv_section.LV.dinh; flood_sim.LV[1]' },
  { khoa: 'mn_lu_kiem_tra', ten: 'MN lũ kiểm tra', ky_hieu: 'Z', z: 43.62, nguon: 'zfv_section.LV.lkt; REP_thiet_ke.p02' },
  { khoa: 'mndgc', ten: 'Mực nước dâng gia cường', ky_hieu: 'MNDGC', z: 43.26, nguon: 'GTI.ho.muc[2]; zfv_section.LV.dgc; REP_thiet_ke.p1' },
  { khoa: 'mndbt', ten: 'Mực nước dâng bình thường', ky_hieu: 'MNDBT', z: 41.1, nguon: 'GTI.ho.muc[0]; mucnuoc_chart.REF; flood_sim.ZBT; bim.flow.nguong' },
  { khoa: 'mnc', ten: 'Mực nước chết', ky_hieu: 'MNC', z: 26.5, nguon: 'GTI.ho.muc[1]; mucnuoc_chart.REF[2]; zfv_section.LV.mnc' },
  { khoa: 'nguong_cong', ten: 'Ngưỡng cống', ky_hieu: 'Zc', z: 24.5, nguon: 'GTI.ho.nguong_cong' },
  { khoa: 'day', ten: 'Đáy', ky_hieu: '', z: 22.0, nguon: 'mucnuoc_chart.REF[3]' },
  { khoa: 'mu_c_nuoc_luc_bay', ten: 'Mực nước lúc bay', ky_hieu: 'wl_bay', z: 37.15, nguon: 'terrains[2026].wl_bay' },
];

export const CAO_TRINH_DEFAULT: CaoTrinhT = {
  _ghi_chu:
    'MNDGC: bản gốc in 43,30 chỉ trên biểu đồ mực nước (chế độ toàn chuỗi); chủ dự án chốt D1 = 43,26 cho mọi chỗ (docs/QUYET_DINH.md). Ghi đè giữ mã xung đột D1 để truy lại.',
  moc: MOC_MAC_DINH,
  ghi_de: {
    'bieu-do-muc-nuoc': {
      mndgc: {
        gia_tri: 43.26,
        conflict: 'D1',
        ghi_chu: 'Bản gốc vẽ đường MNDGC +43,30 trên biểu đồ; chủ dự án chốt 43,26 cho mọi chỗ (D1).',
      },
    },
    'bim-3d': {
      mndbt: {
        gia_tri: 41.1,
        conflict: 'D10',
        ghi_chu: 'Q tính theo ngưỡng 41,10; mặt nước 3D hạ 0,095 m cho khớp hình học Revit (z_nguong 41,005). Giữ nguyên (D10).',
      },
    },
  },
};
