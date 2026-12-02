# QUYẾT ĐỊNH CỦA CHỦ DỰ ÁN — HT-HydroTwin

> Mọi quyết định ghi **ngày, người quyết, lý do, hệ quả kỹ thuật**. Chưa có quyết định ⇒ hành vi y bản gốc
> (CLAUDE.md §1.5). File này là nguồn duy nhất để biết chỗ nào đã được phép lệch khỏi bản gốc và lệch thế nào.
> Danh sách gốc các điểm lệch: `docs/PHAN_TICH_FILE_GOC.md` §7.

---

## A. Điểm số liệu D1–D11 — chốt ngày 2026-11-29

Người quyết: chủ dự án. Cách ghi: quyết định của chủ dự án (cột giữa) + hệ quả kỹ thuật do Claude Code ghi lại.
**Không mục nào ở đây cho phép bịa số; mọi con số vẫn phải truy được về `reference/` hoặc tính bằng thuật toán gốc.**

| ID | Vấn đề (tóm tắt) | Quyết định | Hệ quả kỹ thuật | Trạng thái |
|---|---|---|---|---|
| D1 | MNDGC 43,26 (Giới thiệu, Z~F~V, REP) vs 43,30 (đường tham chiếu biểu đồ mực nước, chỉ chế độ toàn chuỗi) | **Dùng 43,26 cho mọi chỗ** | `content/cao-trinh.json`: `MNDGC = 43.26` toàn site. Đường `REF` của biểu đồ mực nước đổi từ 43,30 → 43,26, kèm `override.ghi_chu = "Chủ dự án chốt D1: 43,26 cho mọi chỗ (bản gốc vẽ 43,30 trên biểu đồ)"`. Không đổi thuật toán, không đổi nhãn nguồn khác. | ✅ Chốt |
| D2 | Hệ số tràn m: 0,385 (mô phỏng lũ) vs 0,387 (nước qua tràn ở cảnh BIM 3D) | **Dùng 0,385 cho cả mô phỏng lũ và cảnh 3D** | `content/mo-phong-lu.json` giữ `M = 0.385`; `content/cong-trinh-3d.json` đặt `flow.m = 0.385` (thay 0,387 của `core.bim.flow`). Công thức `Q = m·B·√(2g)·H^1,5` giữ nguyên văn. Với B = 40, g = 9,81: m = 0,385 → **216,55** và **272,88** m³/s (hồ sơ 216,5 / 273,1; lệch ≤ 0,08 %); m = 0,387 → 217,67 / 274,30, lệch cả hai chiều lớn hơn. | ✅ Chốt |
| D3 | Dung tích ở MNDBT có 4 con số theo 4 nguồn | **Giữ cả 4, ghi rõ nguồn từng chỗ** | `content/gioi-thieu.json` và `content/dieu-tiet.json` mỗi số kèm `nguon` hiển thị được: 11,01 (hồ sơ/Z~F~V 2014), 10,1827 (Z~F~V 2023), 10,60 (loang DEM 2023), 10,52 (loang DEM 2026). Không làm tròn lại, không chọn một số "đúng". | ✅ Chốt |
| D4 | Mô phỏng lũ dùng Z~F~V 2014, màn Z~F~V mặc định 2023 | **Giữ 2014 và ghi rõ trên màn hình** | Màn Mô phỏng lũ hiện nhãn "Quan hệ Z~F~V dùng: năm 2014 (bảng z14)" lấy từ `content/mo-phong-lu.json`. Nút chọn bảng 2023 là **tùy chọn, chưa làm**; nếu làm phải kèm cảnh báo "kết quả khác hồ sơ thiết kế". | ✅ Chốt |
| D5 | Bảng "Mô hình ↔ Thiết kế" | **Cho phép** | Dùng `REP` có sẵn (P1 43,26/216,5; P0,2 43,62/273,1; PMF 44,87/499,8) so với kết quả mô phỏng z14 (43,27/217,4; 43,63/274,0; 44,99/523,1). Chỉ hiển thị số đã có trong `reference/`, không thêm cột suy diễn. | ✅ Chốt |
| D6 | 10 điểm mực nước nhảy 1 ngày bất thường | **Tra lại sổ đo gốc; trong lúc chờ cho đánh dấu "nghi vấn" trên biểu đồ** | Dữ liệu `mnData` **không đổi**. 10 điểm lấy từ `golden.mucnuoc.nghi_van_1_ngay` được đánh dấu "nghi vấn" (không phải cảnh báo vận hành). Khi có số đúng từ sổ đo, chủ dự án sửa qua trang quản trị; mỗi lần sửa ghi một mục vào Sổ mâu thuẫn. | ⏳ Chờ sổ đo gốc |
| D7 | Địa danh hành chính (Hòa Liên, huyện Hòa Vang…) | **Chủ dự án tự cập nhật theo tên mới chính thức** | Seed giữ **nguyên văn** tên cũ (không tự đoán tên mới — tránh bịa). Trang quản trị cho sửa; ghi chú bối cảnh: từ 01/7/2025 không còn cấp huyện. | ⏳ Chờ chủ dự án nhập |
| D8 | "Mức trưởng thành — Hiện tại: chưa có dữ liệu (mức 0)" | **Sửa theo mức tự đánh giá** | Đây là câu của chế độ mẫu trống, không phản ánh trang. Claude Code **đề xuất** mức 1–5 kèm căn cứ (hình học địa hình, chuỗi đo 36 năm, BIM, chưa có kết nối SCADA) ở giai đoạn 8; chủ dự án duyệt trước khi xuất bản. | ⏳ Chờ duyệt mức |
| D9 | `cao_trinh_tran = 45,30` trong dữ liệu địa hình, dễ nhầm ngưỡng tràn 41,10 | **Đổi nhãn thành "Giới hạn giữ nước khi loang"** | `content/dia-hinh.json`: nhãn hiển thị "Giới hạn giữ nước khi loang +45,30". Giá trị 45,30 và thuật toán loang giữ nguyên; không dùng chữ "ngưỡng tràn" cho mốc này. | ✅ Chốt |
| D10 | Ngưỡng tràn trong mô hình Revit `z_nguong = 41,005` vs `nguong = 41,10` | **Giữ nguyên** | Q tính theo 41,10; mặt nước 3D hạ 0,095 m cho khớp hình học. Không sửa mô hình BIM. | ✅ Chốt |
| D11 | "Năm xây dựng 1981–1983" và "xây dựng từ năm 1981, đưa vào khai thác năm 1985" | **Xác nhận câu chữ** | Giữ nguyên cả hai câu; không mâu thuẫn (khởi công 1981, hoàn thành 1983, khai thác 1985). | ✅ Chốt |

### Ghi chú thực thi cho D1, D2

- **Golden vẫn là chuẩn của thuật toán.** `reference/golden/golden-values.json` sinh từ bản gốc với 0,387 cho `bimFlow`
  (217,67 @43,26; 274,30 @43,62). Test golden của `src/engine/` khẳng định **công thức và cách làm tròn** khớp bản gốc
  ở cả hai hệ số (0,385 và 0,387) — tức engine nhận `m` làm tham số, không viết cứng.
- **Giá trị hiển thị mặc định** của site lấy từ `content/` đúng quyết định D1/D2, và mỗi chỗ hiển thị ghi rõ
  "m = 0,385 (chủ dự án chốt D2)" ở phần ghi chú nguồn, không đổi nhãn "hệ số lưu lượng" của bản gốc.

---

## B. Câu hỏi còn mở (chưa có quyết định)

| # | Nhóm | Câu hỏi | Ảnh hưởng tới | Trạng thái |
|---|---|---|---|---|
| B1 | Triển khai | Chạy online có quản trị (máy chủ/VPS/LAN?), hosting tĩnh, hay chỉ offline + laptop trình chiếu? | Giai đoạn 10–11 (cấu hình Fastify, HTTPS, tên miền) | ⏳ Chưa trả lời |
| B2 | Dữ liệu suy ra | Có cho phép **bản đồ chênh cao giữa hai năm** (tính từ DEM, phải ghi "tính từ DEM") không? | Giai đoạn 5 (so sánh địa hình hai năm) | ⏳ Chưa trả lời |
| B3 | Máy trình chiếu | Ngày thi dùng máy chiếu gì (độ phân giải, có mạng, trình duyệt, máy tính nào)? | Giai đoạn 9, 11 (kịch bản, bản offline, cỡ chữ máy chiếu) | ⏳ Chưa trả lời |
| B4 | D6 | Có file sổ đo gốc `MN_HoaTrung_1990-2025_HD_Full.xls` (hoặc bản scan) để tra 10 điểm nghi vấn không? | Giai đoạn 4/8 (sửa dữ liệu qua quản trị) | ⏳ Chưa trả lời |
| B5 | D7 | Tên xã/phường chính thức mới cho hồ Hòa Trung (sau sắp xếp 01/7/2025)? | Giai đoạn 3/8 (nội dung Giới thiệu, Dữ liệu) | ⏳ Chưa trả lời |

---

## C. Lịch sử

| Ngày | Nội dung |
|---|---|
| 2026-11-29 | Chủ dự án chốt D1–D11 (bảng A). Các nhóm B1–B5 vẫn mở. |
| 2026-12-01 | Giai đoạn 5 xong: ghi chú thực thi ở mục D (D9, TOD mặc định, bookmark camera, B2 không làm, cách xử lý `Content-Encoding: gzip`). |
| 2026-12-02 | Giai đoạn 9–11 xong. Không có quyết định số liệu mới; các lựa chọn kỹ thuật ghi ở mục E. |

---

## D. Ghi chú thực thi giai đoạn 5 (Địa hình 3D) — 2026-12-01

Không có quyết định số liệu mới nào được tự đưa ra. Các lựa chọn kỹ thuật/phạm vi dưới đây đã áp dụng và nên biết khi soát lại:

| Nội dung | Cách làm | Lý do |
|---|---|---|
| **D9 — nhãn +45,30** | Nhãn "Giới hạn giữ nước khi loang" đứng trước câu "Mặt nước giữ trong lòng hồ đến cao trình +45,30 m; vượt mức này nước tràn ra ngoài hồ."; giá trị 45,30 lấy từ `bo.cao_trinh_tran`, thuật toán loang không đổi | Theo D9: không dùng chữ "ngưỡng tràn" cho mốc này (ngưỡng tràn là 41,10) |
| **Thời điểm trong ngày — mặc định** | Mặc định `goc` = ánh sáng gốc của bản gốc (Hemisphere 1,6 + Directional 1,4 tại −1500/1200/2500); 4 preset sáng/trưa/chiều/đêm lấy từ `content/cong-trinh-3d.json → thoi_diem`, dùng chung với cảnh BIM | Giữ khung nhìn/ánh sáng y bản gốc để ảnh đối chiếu khớp; preset là phần nâng cấp được phép (CLAUDE.md §5) |
| **Bookmark camera** | Chỉ 2 mục trong `content/dia-hinh.json → goc_nhin`: `toan_ho` = `mac_dinh` (công thức camera nguyên văn của bản gốc); `vung_dap` = `hop_bao` ôm hộp bao bộ `dap2026` | Không bịa toạ độ tuyệt đối; chủ dự án thêm mục bằng cách chọn một bộ có sẵn |
| **B2 — so sánh hai năm** | **Không làm.** Không có thanh trượt chia đôi khung (scissor), không có bản đồ chênh cao | B2 trong mục B chưa được duyệt; bản đồ chênh cao là dữ liệu suy ra |
| **Giải nén `*.bin.gz`** | `gunzip()` nhận diện magic header (`1f 8b 08`); dữ liệu đã được máy chủ giải nén sẵn thì dùng nguyên | `Content-Encoding: gzip` của Vite/nginx làm trình duyệt giải nén trước; dữ liệu gốc vẫn nguyên byte, chỉ khác lớp vận chuyển |
| **Kết quả loang nước** | Lấy `F`/`W` worker trả về (thuật toán bản gốc), không tính lại ở giao diện | Cùng nguyên tắc với D2: một phép tính, một nguồn |
| **`?z=` trong URL** | Ưu tiên `?z=` → store mực nước dùng chung → `wl_bay` của bộ → 36,5 (như bản gốc) | Để trang Giới thiệu và nút "Xem mực nước này trong 3D" mở đúng mức nước |
| **Chụp 4K** | 3840×2160, chú thích `{tên tiếng Anh} · {tên bộ} · {mực nước}` | Nhãn mới không khẳng định dữ kiện, chỉ nêu bộ đang xem và mực nước đang đặt |

---

## E. Ghi chú thực thi giai đoạn 9–11 — 2026-12-02

Không có quyết định số liệu mới. Các lựa chọn kỹ thuật/phạm vi sau đã áp dụng:

| Nội dung | Cách làm | Lý do |
|---|---|---|
| **Kịch bản trình chiếu mặc định** | 9 cảnh trong `content/trinh-chieu.json`, tiêu đề dùng chuỗi có sẵn, chú thích chỉ trích bằng `{{khoá}}` | CLAUDE.md §6.1: chú thích không được viết khẳng định mới. Chủ dự án sửa trong quản trị. |
| **Phím `P`** | Ngoài site: bật chế độ trình chiếu. Trong trình chiếu: tạm dừng đồng hồ tự chuyển cảnh. Phím `M` bật/tắt máy chiếu | §6.1 liệt kê `P` cho trình chiếu; `M` là nhãn máy chiếu có sẵn trong `ui.json`. |
| **Xem 360°** | Quay quanh **tâm hộp bao** hạng mục đang tách lẻ, tốc độ mặc định 12°/s, chạm/kéo thì dừng hẳn | §6.2. Không dùng `OrbitControls.autoRotate` để tốc độ không phụ thuộc FPS. |
| **Ghi WebM** | Canvas đệm 1280×720 vẽ lại 30 khung/giây từ canvas đang hiện | Canvas 3D của site chỉ vẽ khi cần, `captureStream` trực tiếp không phát khung nào (gặp thật khi test). |
| **Chụp 4K từng cảnh** | Gọi hàm 4K của viewer tương ứng; màn không phải 3D thì phóng canvas lên 3840 px | §6.1. Không crop/không bịa chi tiết. |
| **Chế độ máy chiếu** | Nền đặc cho mọi panel nổi, chữ theo token máy chiếu (+12–15 %), nét biểu đồ dày hơn | §6.4 + §7 (sáng/tối/máy chiếu đều đạt WCAG AA — 152/152 cặp). |
| **Tài khoản quản trị** | Chỉ tạo tại máy chủ bằng `npm run admin:create`; **không có route HTTP tạo tài khoản** | CLAUDE.md §9. Đã gỡ một route như vậy (lỗ hổng cho phép ai cũng tạo quyền quản trị). |
| **Xuất bản và site công khai** | Máy chủ phục vụ `/content/` **trực tiếp từ đĩa**; `dist/content` chỉ dùng cho bản tĩnh | Để xuất bản là trang công khai đổi ngay, không cần build lại. |
| **Bảng số mực nước** | Ở `public/data/mucnuoc.json` (ngoài `content/`): có bảng `draft_data` riêng; xuất bản ghi đè tệp | Giữ dữ liệu nặng tách khỏi nội dung nhẹ như từ giai đoạn 1. |
| **Bản offline 1 tệp** | Nhúng nội dung + `public/data` (base64 → `blob:`) + worker `?worker&inline`; **không** kèm Service Worker | Bản 1 tệp tự chứa nên không cần cache mạng; SW chỉ có ý nghĩa cho bản online. |
| **PWA** | `generateSW`, precache tài nguyên + `/data/` CacheFirst | §8: Wi-Fi hội trường chập chờn vẫn chạy. |
| **Quét số liệu** | Chấp nhận số dẫn xuất: làm tròn 0–4 lẻ, đổi đơn vị, hiệu mốc − mực nước, và F/W loang tính lại bằng `src/engine/terrain.ts` ở mọi bậc 0,05 m | Mọi giá trị người dùng thấy đều truy được về nguồn hoặc về thuật toán gốc. |
