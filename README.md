# Mô hình số hồ chứa nước Hòa Trung (`Le Dang Duong`)

Ứng dụng web mô hình song sinh số hồ chứa nước Hòa Trung (WebGIS Leaflet, Địa hình 3D & Địa hình thực tế, Công trình 3D BIM với Tràn ngưỡng thẳng / Tràn mỏ vịt, Điều tiết hồ, Điều tiết lũ, Hồ sơ đồ án tốt nghiệp) tích hợp giao diện **Aero-Hydro** chuẩn 120–144 FPS và hệ thống **Admin CMS đồng bộ trực tiếp lên Vercel**.

## Cấu trúc dự án

- `index.html`: File ứng dụng web chính (tự động phục vụ ở đường dẫn gốc `/` và `/HoaTrung-Twin_DiaHinh_mucnuoc.html`).
- `api/cms.js`: Vercel Serverless Function (Node.js / Fluid Compute) xử lý đọc & ghi nội dung CMS trực tuyến (`GET` / `POST /api/cms`), xác thực quản trị phía máy chủ và tự động nhận diện kho lưu trữ đám mây (**Vercel Blob**, **Upstash Redis**, hoặc **GitHub API**).
- `vercel.json`: Cấu hình build, header chống cache cho `/api/cms` và rewrite đường dẫn.
- `scripts/build.mjs`: Đóng gói `index.html` sang `dist/index.html` khi deploy trên Vercel.

## Triển khai lên Vercel & Bật tự động cập nhật từ Admin CMS

1. **Kết nối dự án trên Vercel:**
   - Mở [Vercel Dashboard](https://vercel.com/dashboard) → chọn project đã kết nối với repo `luuthienquang2005-coder/hohoatrungwebsite` (hoặc **Add New → Project → Import** repo này).
   - Vercel tự đọc `vercel.json` (`buildCommand: npm run build`, `outputDirectory: dist`, tự bật Function `/api/cms`).
2. **Bật lưu trữ đám mây để sửa trong Admin tự cập nhật lên web Vercel (1 bước, miễn phí):**
   - Trong Project trên Vercel Dashboard → vào tab **Storage** → bấm **Create Database**.
   - Chọn **Blob** (khuyên dùng, miễn phí 100% gói Hobby) → đặt tên (ví dụ `hoatrung-cms`) → bấm **Create** và **Connect Project** (Vercel tự gắn biến môi trường `BLOB_READ_WRITE_TOKEN`, không cần copy tay).
   - *(Hoặc chọn **Upstash Redis** trong Marketplace — hệ thống cũng tự nhận diện `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`.)*
   - Vào tab **Deployments** → bấm **Redeploy** bản mới nhất để nhận biến môi trường Storage.
3. **Sử dụng Admin CMS trên tên miền Vercel:**
   - Bấm nút **Admin** trên thanh tiêu đề và đăng nhập mặc định: `admin@hohoatrung.com` / `admin@hohoatrung.com` *(khuyên đổi mật khẩu ngay trong mục **Tài khoản** sau khi lên web)*.
   - Thanh công cụ Admin sẽ hiện huy hiệu xanh **`☁ Vercel Live`**.
   - Mọi chỉnh sửa (sửa trực tiếp trên trang hoặc trong Bảng quản trị) khi bấm **Lưu thay đổi**, **Khôi phục phiên bản**, hoặc **Đổi mật khẩu** sẽ lập tức được ghi lên Vercel Storage và hiển thị ngay cho **mọi người truy cập tên miền Vercel trên mọi thiết bị** mà không cần build/deploy lại.
