# Lỗi console của bản gốc khi chụp mốc (giai đoạn 0)

Sinh bởi `tools/shots-goc.mjs` — Chromium headless + SwiftShader, 1920×1080, chặn mọi yêu cầu mạng ngoài.

- Lỗi/cảnh báo console: **106** = 102 do chặn mạng chủ đích (`Failed to load resource: net::ERR_FAILED` — tile Esri/OSM) + **4** còn lại (đều là cảnh báo hiệu năng WebGL của trình duyệt, không phải lỗi mã).
- `pageerror` (lỗi JavaScript không bắt được): **0**.
- Yêu cầu tải tệp `file:`/`data:` thất bại: **0**.

> Kết luận: bản gốc **không ném lỗi JavaScript nào** khi mở 8 màn × 2 chủ đề. Mọi dòng "error" đều là do script chụp chặn tile bản đồ (có chủ đích, để ảnh tất định); 3 dòng "warning" là thông điệp hiệu năng của driver WebGL SwiftShader khi đọc pixel — không xuất hiện trên GPU thật.

Cột **canvas**: `W×H` là kích thước thật của phần tử; `2d` = canvas 2D (biểu đồ/ViewCube), `webgl` = canvas cảnh 3D. Canvas **300×150** là kích thước mặc định của trình duyệt — tức canvas **chưa được vẽ** (thuộc màn khác, đang ẩn) nên bản gốc không cấp kích thước; canvas của màn đang xem mới có kích thước thật (`mnChart 1474×520`, `flQ 1474×400`, cảnh 3D `1326×1002`).

| Màn | Chủ đề | view đang bật | canvas | lỗi console do mạng (chặn) | cảnh báo khác | pageerror | ghi chú |
|---|---|---|---|---|---|---|---|
| Giới thiệu (`#gioithieu`) | sang | v-gioithieu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| WebGIS (`#webgis`) | sang | v-webgis | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 37 | 0 | 0 |  |
| Địa hình 3D (`#antoan`) | sang | v-antoan | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>(không id) 1326×1002 (khác)<br>cutCv 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 4<br>[.WebGL-0x..]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels<br>[.WebGL-0x..]GL Driver Message (OpenGL, Performance, GL_CLOSE_PATH_NV, High): GPU stall due to ReadPixels (this message  | 0 |  |
| Công trình 3D (`#ct3d`) | sang | v-ct3d | (không id) 1326×1002 (khác)<br>bCutCv 300×150 (2d)<br>bVcCv 140×140 (2d)<br>flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Điều tiết hồ (`#mucnuoc`) | sang | v-mucnuoc | flQ 300×150 (2d)<br>mnChart 1474×520 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Mô phỏng lũ (`#mophonglu`) | sang | v-mophonglu | flQ 1474×400 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Dữ liệu & độ tin cậy (`#dulieu`) | sang | v-dulieu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Cổng hạ du (ẩn) (`#hadu`) | sang | v-hadu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Giới thiệu (`#gioithieu`) | toi | v-gioithieu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| WebGIS (`#webgis`) | toi | v-webgis | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 37 | 0 | 0 |  |
| Địa hình 3D (`#antoan`) | toi | v-antoan | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>(không id) 1326×1002 (khác)<br>cutCv 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Công trình 3D (`#ct3d`) | toi | v-ct3d | (không id) 1326×1002 (khác)<br>bCutCv 300×150 (2d)<br>bVcCv 140×140 (2d)<br>flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Điều tiết hồ (`#mucnuoc`) | toi | v-mucnuoc | flQ 300×150 (2d)<br>mnChart 1474×520 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Mô phỏng lũ (`#mophonglu`) | toi | v-mophonglu | flQ 1474×400 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Dữ liệu & độ tin cậy (`#dulieu`) | toi | v-dulieu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |
| Cổng hạ du (ẩn) (`#hadu`) | toi | v-hadu | flQ 300×150 (2d)<br>mnChart 300×150 (2d)<br>stChart 300×150 (2d)<br>chFl 300×150 (2d)<br>chSec 300×150 (2d)<br>gprof 300×150 (2d)<br>cgCv 300×150 (2d) | 2 | 0 | 0 |  |

### Nhận xét lỗi giao diện bản gốc ghi nhận khi soát ảnh

- **WebGIS**: 37 lỗi mạng/màn (nhiều nhất) — đúng như dự kiến vì màn này kéo nhiều tile nền Esri/OSM; khung cảnh báo "Chưa tải được bản đồ nền" hiện đúng thiết kế ở góc trên-phải, chữ nhỏ (~12 px) và chiếm một khối lớn trên bản đồ.
- **Cổng hạ du (`#hadu`)**: khung nội dung là **một cột hẹp (~560 px) căn giữa trang 1920 px**, chân trang kết thúc giữa màn hình, phía dưới là khoảng trắng rất lớn → bố cục chưa hoàn thiện (bản gốc để màn này ẩn, không có CSS riêng). Nội dung đúng dữ liệu: 3 ô "Chưa có" + dự báo 72 giờ "—" + số khẩn cấp 112/114/115.
- **Giới thiệu**: ảnh toàn trang cho thấy `.note` bị ẩn (`display:none!important`) đúng như phân tích. Thước mực nước SVG vẽ đúng, **nhãn mốc nằm gọn bên phải nét vẽ, không chồng** (đã phóng to kiểm); nhưng cỡ chữ nhãn nhỏ (~11 px) và các dải "Gia cường / Dung tích hữu ích / Dung tích chết" khá mảnh — khó đọc trên máy chiếu XGA.
- **Địa hình 3D / Công trình 3D**: cảnh 3D vẽ đúng dưới SwiftShader; thanh "kéo rộng/ẩn" khung điều khiển là một tab mảnh sát mép trái khung 3D, dễ bấm nhầm.
- **Điều tiết hồ**: biểu đồ `mnChart` 1474×520 vẽ đúng; năm 2025 chỉ có số liệu đến **21/07** (162 ngày đầu), 163 ngày còn lại để trống xám — khớp KPI "Ngày thiếu số liệu 163 ngày" và đúng dữ liệu gốc.
- **Mô phỏng lũ**: `flQ` 1474×400 vẽ đúng; ba mốc ngang (tường chắn sóng +45,60, đỉnh đập +44,70, MNDBT +41,10) hiện đủ, nhãn nằm sát mép phải.
- **Dữ liệu & độ tin cậy**: các khối "Chưa kiểm thành phần hồ chứa", "Chưa có thông số", "Chưa có danh mục dữ liệu" hiện đúng trạng thái rỗng; thẻ "Hệ thống không làm" hiện **trống ruột** — khớp phân tích (bản gốc ẩn nội dung do CSS `.note{display:none}`).
