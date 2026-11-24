# CLAUDE.md — HT-HydroTwin v2 (Bản sao số song sinh hồ Hòa Trung · Đẳng cấp Quốc gia)

## 1. BỐI CẢNH & YÊU CẦU TỐI THƯỢNG
Dự án **HT-HydroTwin — Bản sao số song sinh hồ chứa nước Hòa Trung** phục vụ cuộc thi cấp Quốc gia.
Bản dựng trước đó bị đánh giá là **quá khô khan, giống hệt giao diện cũ và làm rơi mất nhiều tính năng 3D/GIS quan trọng** từ file cập nhật mới nhất của tác giả.

Nhiệm vụ lần này là **ĐẬP ĐI XÂY LẠI TOÀN BỘ tầng giao diện, nền, bảng màu, bố cục, hiệu ứng animation và toàn bộ không gian 3D/WebGIS** để tạo ra một nền tảng **Spatial Digital Twin Command Center** hiện đại, giàu tính công nghệ, trực quan, ấn tượng ngay từ giây đầu tiên — đồng thời **GIỮ CHUẨN 100% công thức thủy văn, số liệu thực tế và Sổ mâu thuẫn (`MT-01` → `MT-08`)**.

---

## 2. NGUỒN DỮ LIỆU GỐC TRONG `./website/` (ĐÃ ĐỔI TÊN — BẮT BUỘC ĐỌC ĐÚNG)
1. `./website/HoaTrung-Twin_DiaHinh_update.html` — **NGUỒN CHÂN LÝ TỐI CAO (PRIMARY SOURCE OF TRUTH)**.
   - Đây là bản cập nhật mới nhất, đầy đủ nhất của tác giả.
   - BẮT BUỘC quét và trích xuất **100% không thiếu 1 byte dữ liệu hay 1 tính năng nào**, bao gồm:
     - Toàn bộ địa hình UAV của **đủ 3 mốc năm (2023, 2025, 2026)**, DEM thân đập, DEM lòng hồ, đường đồng mức (0/1m/5m).
     - Toàn bộ **ảnh trực giao / ảnh vệ tinh màu thực tế** (`ortho` / base64 textures) và chế độ chuyển đổi giữa **Ảnh màu vệ tinh thực tế** ↔ **Tô màu theo cao độ (Elevation Hypsometric)**.
     - **Chế độ ghép vào bản đồ / Đồng bộ không gian đa chiều** giữa 3D và bản đồ nền vệ tinh WebGIS.
     - Trình xem **Công trình 3D BIM chuyên sâu (`v-ct3d`)** và lớp mô hình **Revit đầu mối** phủ lên địa hình (gồm cả tùy chọn lớp mặt/thân đập Revit, solo từng hạng mục: Toàn bộ / Đập đất / Tràn xả lũ / Cống + Tháp van / Nhà quản lý, xoay tròn chậm, mặt phẳng cắt clipping).
     - Mặt nước hồ động, dòng chảy qua tràn động, thiết bị quan trắc, nhãn 3D, raycast đọc tọa độ VN-2000 + cao độ, 6 góc camera nhanh, 4 thời điểm ánh sáng (Sáng/Ngày/Hoàng hôn/Đêm), chụp ảnh 4K (`3840×2160`), Lưới 9 Camera (`2×2` & `3×3`), Mặt cắt 5 chế độ (`Tổng thể`, `Mặt cắt ngang đập`, `Dọc tim đập`, `Dọc tràn`, `Dọc cống`) đồng bộ lý trình & cọc.
     - Toàn bộ WebGIS Leaflet (tất cả lớp dữ liệu, opacity, đo chiều dài, đo diện tích, trắc dọc địa hình, xuất GeoJSON, đọc VN-2000 & cao độ, bấm thân đập mở mặt cắt 3D).
     - Logo Trường Đại học Thủy lợi (trích nguyên bản).
2. `./website/HoaTrung-Twin_DiaHinh.html` — Bản sơ bộ ban đầu (chỉ dùng để đối chiếu tham khảo nếu cần kiểm tra chéo cấu trúc cũ).
3. `./website/Du lieu Web/` — Bộ báo cáo PDF & file Excel `MN_HoaTrung_1990-2025_HD_Full.xls`.

---

## 3. LÕI KHOA HỌC & SỔ MÂU THUẪN BẮT BUỘC BẢO TOÀN 100%
- **TUYỆT ĐỐI KHÔNG làm hỏng** engine thủy văn trong `src/lib/hydrology/` và bài kiểm thử đối chiếu `hydrology.test.ts` (sai lệch với bản gốc = 0).
- **Bảo toàn nguyên vẹn 8 mục Sổ mâu thuẫn dữ liệu (`MT-01` đến `MT-08`, 7 mục đang mở + 1 mục đã xử lý):**
  - `MT-01`: Z–F–V tại Z=37m (BCATD tr.38 in `F=0,1057` thay vì `≈1,1057` — giữ nguyên văn PDF, gắn cờ cảnh báo).
  - `MT-02`: `MNDGC = MNLTK (P=1%) = 43,34 m`, `MNLKT (P=0,2%) = 43,64 m`, `MNPMF = 44,70 m`.
  - `MT-03`: Chiều dài đỉnh đập `870 m` (BCATD 2014) vs `896,64 m` (BCCT TKBVTC).
  - `MT-04`: Cao trình bùn cát $Z_{bc}$: `21,85 m` (BCCT) vs `24,52 m` (BCATD/BLHC §5.1, T=30 năm).
  - `MT-05`: MNDGC sheet `Đồ thị` (`43,30 m`) vs BCATD (`43,34 m`).
  - `MT-06`: Bề rộng tràn: hồ sơ 2014 `B=30 m` vs BIM hiện trạng 21/11/2026 `B=40 m, m=0,387`.
  - `MT-07` (Đã xử lý): Dùng sheet `Đồ thị` — chuỗi liên tục **13.150 ngày** (`1990-01-01 → 2026-01-01`, 0 ngày thiếu) thay cho 16/36 sheet năm bị lệch tên.
  - `MT-08`: Giữ động cơ tràn đơn 1:1 bản gốc để đối chiếu + cung cấp công tắc **Module mở rộng tràn hai bậc** (tràn chính `B=30 m @ 41,10 m` + tràn sự cố `B=47 m @ 42,50 m`, ghi nhãn rõ ngoài phạm vi bản gốc).
- **Ranh giới vận hành chuẩn mực:** Không tự động điều khiển cống/cửa van; Mức trưởng thành 3 → 4 (không hướng tới Mức 5); Bản tin CAP 1.2 luôn `status = Exercise`, `severity = Unknown`.

---

## 4. HỆ THỐNG THẨM MỸ & HIỆU ỨNG MỚI — "SPATIAL HYDRO-COMMAND TWIN"
**Mục tiêu thị giác:** Nhìn vào phải thấy đẳng cấp một **Trung tâm Chỉ huy Bản sao số Quốc gia** (tầm cỡ CesiumJS / Bentley iTwin / Palantir Foundry / NASA Mission Control) — hiện đại, sâu, có hồn, có chuyển động tinh tế, KHÁC HẲN hoàn toàn bố cục phẳng màu xám của file HTML cũ.

### 4.1. Bảng màu & Bề mặt (2 chế độ hoàn chỉnh)
- **Dark Command Mode (MẶC ĐỊNH — tối ưu trình diễn 3D, vệ tinh & hội đồng):**
  - Nền không gian chính: `#060B14` phối gradient khí quyển sâu (`radial-gradient` xanh đại dương `#0C1E35` ở góc trên, không dùng nền xám đục). Phủ họa tiết lưới tọa độ / đường đồng mức cực mảnh (`opacity: 0.045`).
  - Bề mặt Panel / Card (Spatial Glass): `rgba(12, 21, 36, 0.74)` + `backdrop-filter: blur(20px) saturate(160%)`, viền kính sáng mảnh `1px solid rgba(56, 189, 248, 0.16)`, highlight top-edge `inset 0 1px 0 rgba(255,255,255,0.08)`, bóng sâu nhiều tầng.
  - Accent chính (Hydro Cyan): `#06B6D4` → `#38BDF8` (có subtle glow kỹ thuật khi active).
  - Accent phụ (Deep Emerald / Gold Telemetry): `#10B981` (Thực đo/An toàn), `#F59E0B` (Mô phỏng/Cảnh báo), `#EF4444` (Nguy hiểm/PMF), `#6366F1` (Lớp BIM/Đa chiều).
- **Light Auditorium Mode (Chế độ Sáng cho máy chiếu hội trường):**
  - Nền xanh băng sạch `#ECF2F7`, card kính trắng `rgba(255,255,255,0.88)`, viền `#CBD5E1`, chữ `#0F172A`, accent `#0284C7` / `#0E7490` — sắc nét, tương phản cao, KHÔNG quay lại màu xám vàng cũ `#f4f5f2`.

### 4.2. Typography & Chuyển động
- Fonts (nạp qua `next/font/google`, hỗ trợ 100% tiếng Việt):
  - Display/Title: `Be Vietnam Pro` (600, 700, 800)
  - UI/Body: `Plus Jakarta Sans` hoặc `Inter`
  - Số liệu/Tọa độ/Lý trình: `JetBrains Mono` (`tabular-nums`)
- **Animation chuẩn điện ảnh kỹ thuật (`framer-motion` + `gsap`):**
  - Trang Tổng quan có **Animated Hero Stage** với nền địa hình/sóng động + thẻ kính xuất hiện theo nhịp (`staggerChildren`), số KPI chạy số mượt (`AnimatedCounter`), chỉ báo trạng thái thời gian thực (pulse ring).
  - Chuyển đổi giữa các phân hệ có hiệu ứng chuyển cảnh mượt (`AnimatePresence`, `0.25s`, cubic-bezier `[0.22, 1, 0.36, 1]`).
  - Nút bấm, thẻ KPI, tab điều hướng có hiệu ứng hover nâng nhẹ, viền sáng chạy mượt (`border-glow`), `layoutId` active indicator trượt mượt trên thanh menu.
  - Đồ họa SVG mặt cắt đập có **mặt nước gợn sóng động**, tia nước tràn xả khi mực nước vượt `41.00 m`, màu cảnh báo chuyển mượt theo cao trình.

### 4.3. Bố cục mới (Phá bỏ hoàn toàn vỏ bọc cũ)
- **Navigation Dock / Command Sidebar hiện đại:**
  - Sidebar kính tối thanh thoát bên trái (mặc định `248px`, thu gọn còn `72px` dạng icon-rail cực gọn khi mở 3D/GIS) + **Top Command Header (`56px`)** tích hợp:
    - Live Telemetry Pill: Mực nước hiện tại (`+XX.XX m`), Dung tích (`XX.XX tr.m³`), Trạng thái an toàn (màu động), Nút chuyển nhanh năm địa hình (`2023 / 2025 / 2026`).
    - Nút **`▶ Trình diễn Hội đồng`** nổi bật với viền chuyển sắc tinh tế.
    - Nút mở **Sổ mâu thuẫn (8)** có badge trạng thái.
    - Nút chuyển Dark Command / Light Auditorium & nút **Admin CMS**.
- **Full-Bleed Viewport cho 3D & WebGIS:** Màn hình 3D và Bản đồ chiếm trọn 100% không gian làm việc; toàn bộ công cụ là **Floating Glass HUD Docks** có nút thu/mở riêng từng cụm (Tầng dữ liệu, Mực nước & Lũ, Camera & Ánh sáng, Mặt cắt), tuyệt đối KHÔNG xếp thành 1 cột thẻ dài chật chội như web cũ.

---

## 5. ĐẶC TẢ CÁC PHÂN HỆ & TÍNH NĂNG ĐỘT PHÁ (PHẢI CÓ ĐỦ 100%)

### 5.1. Tổng quan & Hồ sơ Công trình (`Giới thiệu`)
- **Cinematic Hero Dashboard:** Không làm khối văn bản khô khan. Phía trên là **Banner Tương tác toàn cảnh Hồ Hòa Trung** (ghép ảnh trực giao/3D preview đẹp + badge "BẢN SAO SỐ SONG SINH · HỒ HÒA TRUNG · ĐÀ NẴNG" + nút CTA lớn: `Khám phá Không gian 3D →` và `Chạy Mô phỏng Lũ →`).
- **4–6 Thẻ KPI Động (Animated Counters):** Cao trình đỉnh đập, Dung tích toàn bộ, MNDBT, Diện tích mặt nước, 13.150 ngày thực đo (1990–2026), 3 mốc địa hình UAV (2023–2025–2026).
- **Trạm Kiểm tra Cao trình Tương tác (Interactive Dam Elevation Visualizer SVG):** Kéo thanh mực nước ngay trên trang chủ thấy sóng nước dâng lên, nước tràn qua đập khi > 41.0m, hiển thị tức thì độ cao dự trữ an toàn $\Delta Z$, % dung tích và chuyển màu trạng thái.
- **Thẻ 3 Hạng mục Đầu mối (Đập đất · Tràn xả lũ · Cống lấy nước):** Thiết kế dạng thẻ tương tác có thông số kỹ thuật chuẩn + nút `Bay camera 3D tới hạng mục →`.
- **Sơ đồ Kiến trúc Bản sao số 4 tầng** (có animation luồng dữ liệu chạy qua các tầng).

### 5.2. Không gian 3D Đa chiều (`Địa hình 3D` · `Công trình 3D BIM` · `Chế độ Ghép Bản đồ`)
BẮT BUỘC giữ trọn 100% dữ liệu & chức năng trong `HoaTrung-Twin_DiaHinh_update.html` và nâng cấp thêm:
1. **Đủ 3 Mốc Địa hình UAV (2023 · 2025 · 2026) + Time-Slider:**
   - Chuyển mượt giữa bề mặt địa hình `2023`, `2025`, `2026` (và địa hình đo đạc / DEM thân đập / DEM lòng hồ nếu có trong file gốc).
   - **MỚI — Chế độ So sánh Biến động Cao độ ($\Delta Z$ Heatmap):** Chọn 2 năm bất kỳ (VD `2026 vs 2023`), tô màu trực tiếp độ chênh cao độ lên lưới 3D kèm thanh chú giải (xanh = bồi/đắp, đỏ = xói/đào) để trực quan hóa biến đổi địa hình theo thời gian.
2. **Đủ Chế độ Hiển thị Bề mặt:**
   - **Ảnh màu thực tế UAV / Vệ tinh (Ortho Texture)** — bật mặc định để 3D nhìn sống động như thật!
   - **Tô màu theo cao độ (Hypsometric Elevation Ramp)** có thanh chú giải cao độ (m).
   - **Ghép nền Bản đồ Vệ tinh / Địa hình mở rộng** (dựng/mở rộng khung bản đồ vệ tinh quanh vùng UAV để địa hình không bị lơ lửng trơ trọi trong khoảng không).
   - **Đường đồng mức 3D** (`Tắt / 1m / 5m`), phóng đại đứng (`×1` → `×4`), độ trong suốt địa hình (`0% – 85%`).
3. **Chế độ Không gian Đa chiều (Multi-Dimensional View Modes):**
   - **Chế độ 1 — Địa hình UAV + BIM tích hợp:** Xem tổng thể toàn hồ, địa hình UAV, mô hình Revit đầu mối, mặt nước động, dòng chảy qua tràn động, thiết bị quan trắc.
   - **Chế độ 2 — Studio Công trình 3D BIM (`v-ct3d`):** Không gian kiểm tra chi tiết từng cấu kiện BIM/Revit, cây bật/tắt từng hạng mục & lớp vật liệu, solo hạng mục + tự xoay mượt.
   - **Chế độ 3 — X-Ray Xuyên thấu (1-Click):** Tự động chỉnh địa hình trong suốt + bật lớp thân đập/cống ngầm/tầng lọc Revit để nhìn xuyên vào kết cấu bên trong.
   - **Chế độ 4 — Song song Đa chiều (Split-Screen 3D ↔ Bản đồ Vệ tinh WebGIS):** Chia đôi màn hình 50/50 giữa 3D và WebGIS. Có **Radar Camera FOV Cone** trên bản đồ 2D xoay theo góc nhìn 3D thời gian thực, đồng bộ mực nước & vị trí mặt cắt giữa cả 2 màn hình!
4. **Đầy đủ công cụ trình chiếu & kiểm định từ bản gốc:**
   - 6 góc camera `flyTo` mượt (`Toàn hồ`, `Đập đất`, `Cống + Tháp van`, `Tràn xả lũ`, `Kênh hạ lưu`, `Nhà quản lý`).
   - 4 thời điểm ánh sáng (`Sáng sớm`, `Ban ngày`, `Hoàng hôn`, `Đêm`) với bầu trời/ánh sáng thực tế hơn.
   - Phát **Diễn biến lũ 36h động trên 3D** (`P=1%`, `P=0,2%`, `PMF`) kèm mini-hydrograph chạy kim thời gian thực.
   - **Bảng Mặt cắt 5 chế độ** (`Tổng thể`, `Mặt cắt ngang đập`, `Dọc tim đập`, `Dọc tràn`, `Dọc cống`) đồng bộ mặt phẳng cắt đỏ trên 3D + nút mở vị trí tương ứng trên WebGIS.
   - **Chụp ảnh 4K (`3840×2160`)** & **Lưới 9 Camera giám sát mô phỏng** (`2×2` / `3×3`, giao diện trung tâm giám sát CCTV sắc nét kèm nhãn mô phỏng 3D).

### 5.3. Bản đồ WebGIS Vệ tinh (`Bản đồ`)
- Toàn màn hình, nền vệ tinh thực tế (Esri World Imagery / Google Satellite / Bản đồ địa hình / Nền tối) + toàn bộ các lớp dữ liệu từ `HoaTrung-Twin_DiaHinh_update.html` (ảnh trực giao UAV, đường đồng mức, phạm vi ngập theo mực nước động, công trình đầu mối, tim đập, cọc lý trình, thiết bị quan trắc...).
- Đầy đủ công cụ: Đo chiều dài, Đo diện tích, Trắc dọc địa hình (biểu đồ tương tác đẹp), Xuất GeoJSON, đọc tọa độ **VN-2000 + WGS84 + Cao độ** trực tiếp theo con trỏ chuột, bấm thân đập mở thẳng mặt cắt ngang 3D.

### 5.4. Điều hành Lũ, So sánh Kịch bản A/B & Lịch sử 36 năm (`Điều hành`)
- Giữ chuẩn 100% thuật toán gốc + nâng cấp biểu đồ HiDPI tương tác mượt (hover crosshair, zoom, đường ngưỡng nét đứt phát sáng nhẹ cho MNDBT `41.00 m`, MNLTK/MNDGC `43.34 m`, MNLKT `43.64 m`, MNPMF `44.70 m`, Đỉnh đập).
- **Công tắc Tràn đơn (1:1 bản gốc) / Tràn 2 bậc (mở rộng theo `MT-08`)** có ghi chú khoa học rõ ràng.
- **Ma trận vận hành dạng Heatmap hiện đại** (bấm ô nào nạp ngay kịch bản đó).
- **So sánh Kịch bản A/B:** Vẽ chồng lớp 2 kịch bản + thẻ chênh lệch $\Delta Z_{\max}$, $\Delta Q_{\max}$, giờ đỉnh.
- **Dòng thời gian 36 năm Thủy văn (1990–2026 · 13.150 ngày)** từ sheet `Đồ thị` + biểu đồ mưa 3 ngày lớn nhất ERA5 + Cân bằng nước tháng `P=85%`.
- **Câu hỏi quyết định + Nhật ký vận hành** (lưu thật qua `/api/decisions`).
- **Bản tin CAP 1.2 (Diễn tập):** 2 tab cạnh nhau — *Mô phỏng thông báo trên điện thoại người dân* & *Mã XML CAP 1.2 chuẩn* + nút tải `.xml`.

### 5.5. Dữ liệu, Bồi lắng, Độ tin cậy & Sổ mâu thuẫn (`Dữ liệu`)
- Đầy đủ kiểm kê 9 thành phần, đặc trưng & nguồn, thông số chốt dùng (truy xuất nguồn 1-Click), bảng kiểm tra tái lập điều tiết lũ, danh mục dữ liệu cần thu thập (lọc A/B/C + tìm kiếm), bảng Bồi lắng & Thư viện hồ sơ PDF (`Du lieu Web/`), Mức trưởng thành (3 → 4) và Hệ thống không làm.
- **Ngăn kéo Sổ mâu thuẫn (`MT-01` → `MT-08`)** thiết kế dạng thẻ kiểm toán chuyên nghiệp, mở được từ mọi trang.

### 5.6. Cổng Thông tin Hạ du (`/portal`) & Chế độ Trình diễn Hội đồng
- **Cổng Hạ du:** Tối giản, rõ ràng trên di động, hiển thị lớp Công khai, nút gọi nhanh `112 / 114 / 115`, miễn trừ pháp lý rõ ràng.
- **Chế độ Trình diễn Hội đồng (Cinematic Judge Mode):** 6 bước trình chiếu tự động điện ảnh (Tổng quan → 3D UAV & Biến động 2023–2026 → X-Ray & Mặt cắt BIM → Không gian Đa chiều 3D↔Vệ tinh → Mô phỏng Lũ cực hạn & CAP 1.2 → Minh bạch Khoa học & Sổ mâu thuẫn), hỗ trợ phím `←`, `→`, `Space`, `Esc`.

### 5.7. Quản trị Admin CMS (`/admin` & `/admin/login`)
- Đồng bộ hoàn toàn với giao diện Spatial Command hiện đại.
- Bảo mật HMAC-SHA256 `httpOnly` cookie (`/api/auth/*`, demo `admin` / `HoaTrung@2026`).
- Cho phép chỉnh sửa TOÀN BỘ nội dung hiển thị trên web (Trang Giới thiệu, Thông số kỹ thuật & mốc cao trình, Mực nước quan trắc mới nhất, 9 thành phần, Đặc trưng nguồn, Sổ mâu thuẫn, 6 bước Trình diễn Hội đồng, Cổng Hạ du, Nhật ký quyết định), lưu vào `data/cms-content.json` có validate `zod`, hỗ trợ Xuất/Nhập JSON và Khôi phục dữ liệu chuẩn gốc (`Reset to Baseline`).

---

## 6. QUY TRÌNH KIỂM ĐỊNH TRƯỚC KHI BÀN GIAO
1. Kiểm kê trích xuất từ `./website/HoaTrung-Twin_DiaHinh_update.html`: Liệt kê rõ số lượng bề mặt DEM (2023, 2025, 2026), số lượng ảnh trực giao/texture vệ tinh, số lượng nhóm lưới BIM/Revit, số lớp WebGIS đã bóc tách và xác nhận **đều render thật trên giao diện**.
2. `npx tsc --noEmit` — 0 lỗi.
3. `npm run test` — 100% PASS đối chiếu công thức thủy văn (`sai số < 1e-9`).
4. `npm run lint` — 0 lỗi.
5. `npm run build` — Build production thành công 100%, không lỗi SSR/Hydration/WebGL.
6. Tự chạy kiểm thử giao diện & API thực tế xác nhận không có lỗi console, không vỡ layout desktop/laptop/mobile.