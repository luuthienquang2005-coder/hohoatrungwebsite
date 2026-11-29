# reference/ — SINH TỰ ĐỘNG, KHÔNG SỬA TAY

Sinh bởi `node tools/extract-source.mjs` từ `HoaTrung-Twin_DiaHinh_mucnuoc.html` (sha256 `0fd8f0537f3ef603a9d06e41c8a657ab15c41e81f2e4bb203cb6dd3ae1691e56`).
Muốn cập nhật: thay file gốc rồi chạy lại tool với `--force`.

- `js/` : mã gốc tách theo chức năng (đọc để port, không import trực tiếp vào bản mới trừ khi CLAUDE.md cho phép).
- `data/`: dữ liệu JSON gốc; `core.slim.json` là lõi dữ liệu với các chuỗi base64 lớn đã thay bằng tham chiếu `{$file, sha256}`.
- `binary/`, `assets/`: nội dung nhị phân của các chuỗi base64 (gzip/ảnh), giữ nguyên byte.
- `data/hardcoded-constants.json`: số liệu/nội dung VIẾT CỨNG trong mã gốc (GTI trang Giới thiệu, mốc mực nước từng biểu đồ, danh sách lũ, màu...) lấy nguyên văn.
- `golden/golden-values.json`: kết quả chạy thuật toán gốc — mọi bản port phải tái lập đúng các giá trị này.
- `manifest.json`: sha256 từng file để kiểm tra không ai sửa.
