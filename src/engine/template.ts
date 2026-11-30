/**
 * template.ts — điền khuôn câu có khoá `{ten}` lấy từ `content/ui.json`.
 *
 * Bản gốc ghép chuỗi KPI/tooltip trực tiếp trong JavaScript (`'Đỉnh '+vn(q)+' m³/s lúc '+hm(t)`).
 * Bản mới giữ nguyên câu chữ nhưng tách ra thành khuôn trong `ui.json` để trang quản trị sửa
 * được và để component không chứa chuỗi tiếng Việt nào (CLAUDE.md §4.2). Hàm ở đây chỉ thay
 * khoá — KHÔNG định dạng số, KHÔNG làm tròn: nơi gọi đã đưa vào chuỗi đã định dạng kiểu VN.
 */

export type KhoaMau = Record<string, string | number>;

/**
 * Thay mọi `{khoa}` bằng giá trị tương ứng. Khoá không có trong `giaTri` để nguyên (dễ thấy khi rà),
 * chuỗi không chứa khoá nào thì trả lại nguyên văn.
 */
export function dienMau(mau: string, giaTri: KhoaMau): string {
  return mau.replace(/\{(\w+)\}/g, (ca: string, khoa: string) =>
    Object.prototype.hasOwnProperty.call(giaTri, khoa) ? String(giaTri[khoa]) : ca,
  );
}
