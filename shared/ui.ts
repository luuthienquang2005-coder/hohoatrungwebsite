import { z } from 'zod';

/**
 * ui.json — mọi chuỗi giao diện chung (nút, trạng thái tải, thông báo lỗi, trạng thái rỗng).
 * CLAUDE.md §4.2: không có chuỗi tiếng Việt viết cứng trong component.
 * Lưu ý: file này KHÔNG chứa nội dung chuyên môn hay số liệu.
 */

export const UiSchema = z.object({
  chung: z.object({
    dong: z.string(),
    huy: z.string(),
    dong_y: z.string(),
    dong_lai: z.string(),
    quay_lai: z.string(),
    xem_them: z.string(),
    da_sao_chep: z.string(),
    sao_chep: z.string(),
    tai_xuong: z.string(),
    in: z.string(),
    toan_man_hinh: z.string(),
    thoat_toan_man_hinh: z.string(),
    sang: z.string(),
    toi: z.string(),
    doi_chu_de: z.string(),
    trinh_chieu: z.string(),
    mo_menu: z.string(),
    dong_menu: z.string(),
  }),
  trang_thai: z.object({
    dang_tai: z.string(),
    dang_giai_nen_dia_hinh: z.string(),
    dang_dung_luoi: z.string(),
    dang_giai_nen_mo_hinh: z.string(),
    dang_chuan_bi: z.string(),
    chua_co_du_lieu: z.string(),
    chua_co: z.string(),
    loi_tai: z.string(),
    loi_khong_xac_dinh: z.string(),
    mat_mang: z.string(),
    thu_lai: z.string(),
    thieu_webgl: z.string(),
    thieu_giai_nen: z.string(),
  }),
  trang_chua_lam: z.object({
    tieu_de: z.string(),
    mo_ta: z.string(),
  }),
  trang_404: z.object({
    tieu_de: z.string(),
    mo_ta: z.string(),
  }),
  phim_tat: z.object({
    tieu_de: z.string(),
    dong: z.string(),
  }),
  a11y: z.object({
    bo_qua_noi_dung: z.string(),
    dang_o_trang: z.string(),
    bieu_do_thay_the: z.string(),
    canh_3d_mo_ta: z.string(),
  }),
});

export type UiT = z.infer<typeof UiSchema>;

export const UI_DEFAULT: UiT = {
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
  phim_tat: {
    tieu_de: 'Phím tắt',
    dong: 'Đóng bảng phím tắt',
  },
  a11y: {
    bo_qua_noi_dung: 'Bỏ qua tới nội dung chính',
    dang_o_trang: 'Đang ở',
    bieu_do_thay_the: 'Bảng số liệu thay thế cho biểu đồ',
    canh_3d_mo_ta: 'Cảnh 3D',
  },
};
