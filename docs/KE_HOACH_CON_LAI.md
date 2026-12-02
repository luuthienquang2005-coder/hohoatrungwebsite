# Kế hoạch còn lại — giai đoạn 6 đến 11 (chạy tự động)

File này là "bảng điều khiển" khi chạy tự động. Claude Code làm lần lượt các dòng `- [ ]` từ trên xuống, xong dòng nào đổi thành `- [x]` và ghi 1 dòng kết quả ngay dưới. Hook `.claude/hooks/stop-guard.mjs` đọc file này để biết còn việc hay không. **Chỉ Claude Code đánh dấu; không xóa hay đổi thứ tự các dòng.**

## Quy tắc chạy (bắt buộc, áp dụng cho mọi bước)

**Gọi công cụ — để hạn chế lỗi DSML:**

1. Mỗi lượt chỉ gọi **một** công cụ. Không gọi song song.
2. Gọi công cụ **ngay**, không viết câu dẫn kiểu "Đang kiểm tra…" trước lệnh.
3. Lệnh shell: **một dòng, ngắn**, không heredoc, không nối nhiều lệnh dài bằng `&&`, không trích dẫn lồng nhau phức tạp. Cần logic dài thì dùng Write tạo `tools/tmp/<tên>.mjs` rồi chạy `node tools/tmp/<tên>.mjs` (thư mục `tools/tmp/` nằm trong `.gitignore`, không cần xóa file tạm; lệnh `rm` sẽ phải chờ chủ dự án duyệt).
4. Đọc/sửa/tạo file: dùng Read/Edit/Write, không dùng `cat`/`sed`/`echo >`.
5. Kiểm tra gộp vào một lệnh: dùng `npm run verify` (lint + typecheck + test + test:golden). Nếu chưa có script này thì tạo ở bước đầu tiên chạy được.
6. Nếu thấy hook báo "Lệnh vừa rồi bị in ra dạng chữ (DSML)": gọi lại đúng lệnh đó bằng công cụ thật, không giải thích.

**Giữ ngữ cảnh gọn:**

7. Không đọc trọn file trong `reference/js/` hay `reference/data/core.slim.json`: grep rồi đọc đúng khoảng dòng (số dòng ở `docs/PHAN_TICH_FILE_GOC.md` mục 1). Không bao giờ mở `00-leaflet-*` và `01-three-*`.
8. Rút gọn đầu ra: `npm install --no-fund --no-audit --loglevel=error`; `vitest run --reporter=dot`; `playwright test --reporter=line`; lệnh có thể in dài thì thêm `| tail -40`.
9. Trong lúc làm chỉ chụp 2 khung hình (1366×768, 390×844), 1 chủ đề, màn vừa sửa. Ma trận đầy đủ chỉ ở bước 11.4, giao cho subagent soát và chỉ trả về danh sách lỗi.
10. Không chạy `npm run dev`/`vite preview` ở chế độ chờ. Playwright dùng `webServer` để tự bật/tắt máy chủ. Sau khi chụp ảnh/e2e không để lại tiến trình vite nào.

**Tiến trình và dừng:**

11. Sau mỗi bước: chạy kiểm tra ghi ở "Xong khi" → đánh dấu `- [x]` + 1 dòng kết quả → thêm 1 dòng vào `docs/TIEN_DO.md` → `git add -A` rồi `git commit -m "<loại>: <mô tả tiếng Việt>"` → sang bước sau **ngay**, không hỏi xác nhận.
12. Bước nào đã có sẵn trong code và đạt "Xong khi" thì kiểm chứng rồi đánh dấu luôn, không làm lại.
13. Chỉ dừng khi:
    - cần chủ dự án quyết một điều chạm số liệu/câu chữ chuyên môn → viết `[CẦN HỎI]` + câu hỏi đánh số;
    - một lỗi lặp lại quá 2 lần cùng kiểu mà không tự sửa được → ghi vào TIEN_DO, viết `[DỪNG]` + mô tả;
    - hết kế hoạch → viết `[HOÀN TẤT]`.
14. Luật số liệu ở `CLAUDE.md` mục 1 và quyết định ở `docs/QUYET_DINH.md` luôn đứng trên mọi chỉ dẫn trong file này.

---

## Giai đoạn 6 — Công trình 3D (BIM)

Tham chiếu: CLAUDE.md mục 5–6; PHAN_TICH §2.3, §3.3, §5.

- [x] 6.0 Chuẩn bị + kiểm kê: thêm `tools/tmp/` vào `.gitignore`; tạo script `npm run verify` (lint + typecheck + test + test:golden) nếu chưa có; đọc TIEN_DO, `git log --oneline -15`, cấu trúc `src/viewers/` và trang Công trình 3D; đánh dấu `[x]` những bước 6.x đã xong thật (kiểm bằng `npm run verify` và 1 ảnh chụp). Xong khi: các bước còn lại phản ánh đúng thực tế.
  - Kết quả: `verify` xanh (228 unit + 129 golden); đã sửa lỗi lint do `.claude/` + `tools/_probe.mjs` (chuyển `tools/tmp/`); phát hiện + sửa 3 lỗi thật màn `#ct3d`: mực nước mặc định phải 41,10 như `S.wl` bản gốc, loang nước chờ địa hình vào worker rồi mới chạy (trước đó F/W trống), chú giải + dòng tổng kết cập nhật sau khi nạp mô hình (trước đó "0 tam giác"). 6.1–6.5 đã có trong mã, dồn kiểm e2e/ảnh ở bước cuối giai đoạn.
- [x] 6.1 BimViewer lõi: giải mã BIM (Int16 × q + C, eb64 → cấu kiện), vật liệu đúng màu/độ trong suốt/đèn phát sáng, tách hạng mục (Toàn bộ, Đập đất, Tràn xả lũ, Cống + tháp van, Nhà quản lý) với bay camera như `fly()`, Sáng/Trưa/Chiều/Đêm theo TOD, xoay tự động, tooltip cấu kiện, DPR ≤ 2, render theo yêu cầu, dọn tài nguyên khi rời trang. Xong khi: `npm run verify` xanh; ảnh `#ct3d` góc mặc định giống `docs/anh-goc/`.
  - Kết quả: giải mã 693.495 đỉnh / 231.165 tam giác / 75 mesh / 1.172 cấu kiện khớp golden; `verify` xanh; ảnh 1366 và 1920 khớp khung nhìn ảnh gốc (cùng tỉ lệ đập, cùng hướng nhìn, mặt nước 41,10, F 1,302 · W 10,60); đã gỡ toàn bộ log tạm.
- [x] 6.2 ViewCube kiểu Revit (mặt/cạnh/góc, 4 mũi tên lật, PCA, FRONT hướng hồ) + nút 3D/Top/Bottom/Front/Back/Left/Right. Xong khi: e2e bấm từng hướng không lỗi console.
  - Kết quả: `tests/e2e/cong-trinh-3d.spec.ts` 6 ca xanh (mô hình 1.172 cấu kiện · 231.165 tam giác; mực nước mặc định 41,10 + F 1,302 / W 10,60 khớp golden; 7 hướng nhìn bấm lần lượt không lỗi console; mũi tên lật ViewCube đồng bộ nút đang chọn; ViewCube canvas + nút 3D; tách hạng mục đổi tổng kết). Sửa lỗi thật: nút "Hướng nhìn" chưa có `aria-pressed`/`.on` như bản gốc và mũi tên lật ViewCube không báo lại trạng thái.
- [x] 6.3 Mực nước 0–60 → loang trên địa hình 2023 (Worker) → F, W; Q qua tràn với m lấy từ content theo D2; nước chảy qua tràn động + tia mũi phun; bật/tắt địa hình 2023. Xong khi: Q tại 43,26 khớp golden theo tham số đang dùng; F/W tại 41,10 ra "1,302" và "10,60".
  - Kết quả: F/W tại 41,10 ra "1,302" và "10,60" (khớp golden loang DEM 2023); Q theo D2 m = 0,385 (43,25 → 216,09 m³/s, 44,70 → 468,35 khớp golden `bimFlow` với m gốc 0,387 × tỉ số 0,385/0,387); e2e 7 ca xanh. **Sửa lỗi thật:** dải nước qua tràn chỉ chép `position` mà không chép `uv`, cả dải lấy một điểm ảnh → mất vân nước (bản gốc có vân); nay cập nhật cả UV. Thêm nhãn nguồn D2 (`flow.m_nguon`) cạnh câu nguyên văn của bản gốc (câu gốc vẫn ghi 0,387).
- [x] 6.4 Mặt cắt công trình A→B: cắt tam giác, tô chẵn–lẻ, thứ tự vật liệu, địa hình 2023, nước lan, mốc thiết kế, zoom Shift/Ctrl, Cắt 3D, Đổi chiều, Xuất PNG, khung kéo thả. Xong khi: e2e tạo một mặt cắt qua đập và xuất PNG được.
  - Kết quả: e2e "vẽ mặt cắt A→B qua đập, đổi chiều, xuất PNG" xanh — tách Đập đất, bấm A và B trên canvas, khung mặt cắt hiện canvas vẽ + toạ độ A/B, đổi chiều A↔B giữ khung, nút Xuất PNG tải `MatCat_CongTrinh_<z>.png` có chữ ký PNG hợp lệ. Cả bộ `cong-trinh-3d.spec.ts` 8/8 xanh.
- [x] 6.5 Kích hoạt phần có sẵn nhưng bị ẩn ở bản gốc: Tham quan, Chụp ảnh 4K, chọn cấu kiện + bảng thuộc tính Revit + Phóng tới, danh sách vật liệu bật/tắt, "N cấu kiện · M tam giác". Xong khi: e2e chọn một cấu kiện hiện đúng ID Revit.
  - Kết quả: e2e chọn cấu kiện trên canvas → bảng thuộc tính Revit 7 dòng, cột ID Revit đúng dãy số; "Phóng tới" bay tới tâm cấu kiện; "Tham quan" đổi nhãn sang "Dừng tham quan" và dừng được; "Chụp ảnh 4K" tải PNG rộng đúng 3840 px (đọc IHDR). Cả bộ `cong-trinh-3d.spec.ts` **11/11 xanh**; `npm run verify` + `npm run build` xanh.
- [x] 6.6 Điểm nóng CSS2D 4 hạng mục (thẻ thông số nguyên văn từ GTI), đồng bộ "mực nước đang xem", khung điều khiển thành bottom sheet < 768 px. Xong khi: ảnh 2 khung hình không tràn/chồng; `npm run verify` xanh.
  - Kết quả: thêm `chongLanNhan()` — ẩn nhãn điểm nóng bị nhãn gần camera hơn che (bản gốc để chồng nhau); ảnh 390 và 1366 sạch, không nhãn nào đè nhau. E2E mới: bấm nhãn mở thẻ thông số GTI (đóng được), mực nước dùng chung giữ khi rời màn rồi quay lại (39,50), 390 px là bottom sheet + không tràn ngang + kiểm chồng hộp nhãn. `cong-trinh-3d.spec.ts` **14/14 xanh**; `npm run verify` xanh.

## Giai đoạn 7 — WebGIS và 3D kèm bản đồ

Tham chiếu: CLAUDE.md mục 5, 6.3; PHAN_TICH §3.4.

- [x] 7.1 WebGIS: nền Esri (mặc định)/OSM có ghi công, 2 lớp phủ 2023 + thanh độ đục, ô đọc X/Y/Z VN-2000 (X = Northing), popup, thước tỉ lệ, thông báo mất mạng như bản gốc, panel thu gọn/bottom sheet. Xong khi: ảnh 2 khung hình đạt; không lỗi console khi tắt mạng.
  - Kết quả: trang `#/webgis` mới (`src/pages/webgis.tsx` + `src/viewers/webgis-map.ts` + `webgis.css`), nền Esri mặc định / OpenStreetMap có ghi công, 2 lớp phủ địa hình 2023 (ảnh màu, cao độ + đồng mức 5 m) bật/tắt + thanh độ đục, ô đọc X/Y/Z VN-2000 (`X = Northing`), popup khi bấm, thước tỉ lệ, thông báo mất mạng của bản gốc, panel gập được. Ảnh 1366 + 390 sạch; e2e `webgis.spec.ts` **4/4 xanh** (gồm ca chặn toàn bộ tile → hiện đúng câu thông báo). **Lỗi thật đã sửa:** tick lớp phủ thứ hai không thêm lớp — đồng bộ xuống Leaflet chuyển từ handler sang effect nên không bị StrictMode dựng/ghỡ làm mất instance.
- [x] 7.2 Công cụ đo dài, đo diện tích (m, m², ha), trắc dọc từ DEM 2023 (engine terrain), xuất GeoJSON WGS84. Xong khi: unit test diện tích một hình vuông đã biết; e2e xuất GeoJSON.
  - Kết quả: `src/engine/gis-do.ts` (thuần): chiều dài, diện tích shoelace + chu vi, trắc dọc mẫu 1 m như `gProfile()`, xuất GeoJSON WGS84 `[lon,lat]`; `tests/unit/gis-do.test.ts` **7 ca** gồm hình vuông 100 m × 100 m → 10.000 m² / chu vi 400 m. Trang WebGIS: thanh công cụ đo dài / diện tích / trắc dọc / xuất GeoJSON, kết quả m² và ha, biểu đồ trắc dọc SVG, tắt công cụ bằng cách bấm lại. E2E `webgis.spec.ts` **8/8 xanh** (gồm ca tải `.geojson` kiểm `FeatureCollection`, toạ độ trong vùng hồ).
- [x] 7.3 Hàm nghịch VN-2000 (nếu chưa có) + minimap trong Địa hình 3D và Công trình 3D (vị trí + hình quạt hướng nhìn, nhấp để bay tới). Xong khi: test khứ hồi sai số < 0,01 m; điểm đập trên minimap trùng marker "Đập Hòa Trung".
  - Kết quả: `inv()` đã có từ giai đoạn 2 (không phải viết lại). Thêm `src/viewers/minimap-3d.tsx` (Leaflet): chấm tâm nhìn + hình quạt ±22° theo hướng camera, nhấp để bay tới (`bayToiMatBang` mới ở cả hai viewer), ô bật/tắt; gắn vào `#/antoan` (góc phải-dưới) và `#/ct3d` (phải-dưới, ẩn dưới 768 px). `tests/unit/minimap.test.ts` **2 ca**: khứ hồi fwd→inv sai số < 0,01 m và lệch < 1e-8°; marker "Đập Hòa Trung" đổi qua mét cục bộ BIM rồi ngược lại về đúng toạ độ. E2E minimap ở Địa hình 3D mở/tắt + bấm bay tới. Hai bộ e2e 3D **34/34 xanh**; `verify` + `build` xanh. **Lỗi thật đã sửa:** test cũ của bước 6.6 dùng `filter({visible:true})` (không phải cú pháp Playwright) và bấm nút đóng nằm trong chính thẻ sẽ tự gỡ thẻ → treo; đã sửa thành `dispatchEvent`. Cũng sửa `bayToiMatBang`/minimap dùng `fwd` (lat/lon→VN-2000) chứ không phải `inv` sai chiều.
- [x] 7.4 Nền ảnh vệ tinh trong 3D khi có mạng (ghép tile Esri, nắn VN-2000, ẩn êm khi mất mạng) + nút "Mở vị trí này trên bản đồ" / "Xem điểm này trong 3D". Xong khi: chụp ảnh có mạng và không mạng đều ổn.
  - Kết quả: `src/viewers/nen-ve-tinh.ts` ghép tile Esri Web Mercator (≤ 6×6 tile, tự chọn zoom) thành ảnh nền; `TerrainViewer.napNenVeTinh()` đặt mặt phẳng ở `zmin − 12` và đổi WGS84 → VN-2000 bằng `fwd`; ô "Nền ảnh vệ tinh (cần mạng)" trong khung điều khiển, mặc định tắt. Nút "Mở vị trí này trên bản đồ" (ghim điểm ở 3D → `#/webgis?x=&y=`) và "Xem điểm này trong 3D" (WebGIS đang rê → `#/antoan?x=&y=`, cảnh 3D ghim + bay tới). Ảnh chụp **có mạng** (nền vệ tinh lộ ra quanh mô hình) và **chặn mạng** (nền tự ẩn, cảnh + minimap vẫn chạy, 0 pageerror) đã soát. E2E 4 ca mới xanh.

## Giai đoạn 8 — Dữ liệu, Sổ mâu thuẫn, Hạ du, thước mực nước

- [x] 8.1 Dữ liệu & độ tin cậy: bảng nguồn địa hình (nguyên văn), nguồn + định vị BIM, mức trưởng thành, bảng "chưa có" có trạng thái rỗng rõ ràng, "Hệ thống không làm" hiển thị đầy đủ. Xong khi: test so chữ với content/.
  - Kết quả: trang `#/dulieu` mới (`src/pages/du-lieu.tsx` + `du-lieu.css`), thay trang chờ. Bảng nguồn địa hình **nguyên văn** cho cả 4 bộ (Trên cạn/Dưới nước/Ghép, tên tệp + ghi chú xử lý từ `dia-hinh.json`); nguồn + định vị BIM; 5 mức trưởng thành + ghi chú D8 + căn cứ đề xuất; **"Hệ thống không làm" hiển thị đầy đủ** (bản gốc bị CSS ẩn); khối "chưa có" có trạng thái rỗng rõ ràng thay bảng trống. Nhãn mới `nhan.nguon/dinh_vi/chua_co` thêm vào schema + seed + content. `tests/e2e/du-lieu.spec.ts` **7/7 xanh** — so từng chữ với `content/`, gồm ca 390 px không tràn ngang. `npm run verify` xanh.
- [x] 8.2 Sổ mâu thuẫn (ngăn kéo có kiểu dáng, đọc content/so-mau-thuan.json, số mục trên menu) + Cổng hạ du `#hadu` (nội dung gốc, ẩn khỏi menu theo content/site.json). Xong khi: e2e mở/đóng ngăn kéo; `#hadu` mở được.
  - Kết quả: mục menu "Sổ mâu thuẫn" giờ **mở ngăn kéo** (`src/components/so-mau-thuan-ngan-keo.tsx`) đúng dạng `#mtDrawer` của bản gốc — trượt từ phải, nút X, Esc đóng, bẫy focus + trả focus, khoá cuộn nền; menu có **số mục** `.sb-dem` đọc từ content. Đường dẫn sâu `#/so-mau-thuan` vẫn mở trang riêng. Trang `#/hadu` mới (`src/pages/ha-du.tsx` + `ha-du.css`): nội dung nguyên văn, hai dòng "gần nhất"/"72 giờ" giữ **"—"** (không bịa số từ mực nước đang xem), số khẩn cấp là liên kết `tel:`, câu miễn trừ; vẫn ẩn khỏi menu theo `site.json`. Lưới hai cột thay cột hẹp 560 px của bản gốc. E2E `so-mau-thuan-ha-du.spec.ts` **4/4 xanh**; `verify` xanh.
- [x] 8.3 Thước mực nước cạnh sidebar (mốc từ content/cao-trinh.json + mực nước đang xem, nhấp mốc để đặt) + đưa ghi chú `.note` của bản gốc vào nút ⓘ/tooltip. Xong khi: axe không lỗi nghiêm trọng; điều khiển được bằng bàn phím.
  - Kết quả: `src/components/thuoc-muc-nuoc.tsx` + `thuoc-muc-nuoc.css` gắn ở layout: mốc đọc từ `content/cao-trinh.json` (bỏ "mực nước lúc bay" — không phải mốc thiết kế), nhãn giãn 13 px như `spread()` bản gốc để mốc 45,60/44,70/43,62/43,26 không chồng; mực nước đang xem lấy từ store dùng chung, hiện thành dòng chỉ báo + số dưới tiêu đề; mỗi mốc là vùng bấm 96×16 có `role=button`, Enter/Space đặt mực nước. Chỉ hiện ≥ 1600 px và chừa lề trái cho nội dung để không đè (ảnh 1366 đã kiểm là ẩn). E2E `thuoc-muc-nuoc.spec.ts` **5/5 xanh** gồm ca axe (không vi phạm critical/serious) và ca bàn phím; ảnh sáng + tối đã soát. `verify` xanh.

## Giai đoạn 9 — Trình chiếu, 360°, xuất ảnh/video

Tham chiếu: CLAUDE.md mục 6.

- [x] 9.1 Khung chế độ trình chiếu: toàn màn hình, ẩn khung, thanh tiến độ, phím (→/PageDown/Space, ←/PageUp, Home/End, 1–9, B, F, Esc, ?), nạp trước dữ liệu có màn chờ. Xong khi: e2e chuyển cảnh bằng PageDown/PageUp.
  - Kết quả: `src/components/trinh-chieu-frame.tsx` + `src/state/trinh-chieu.ts` + `src/styles/trinh-chieu.css`; nút "Trình chiếu" ở top bar bật được; phím đủ (thêm P tạm dừng đồng hồ, M máy chiếu); tự chuyển cảnh theo `thoi_luong_s`; màn chờ nạp trước có thanh tiến độ (nội dung + tệp dữ liệu mọi cảnh); mỗi cảnh là hash thật và `Outlet` remount theo `pathname+search` để trang đọc lại `?bo/?z/?g/?tod/?tran`; phím đọc cả `Spacebar`. E2E `trinh-chieu.spec.ts` **7/7 xanh** gồm chạy hết kịch bản không lỗi console. **Lỗi thật đã sửa:** z-index 90 nằm dưới pane Leaflet (400/1000) nên thanh điều khiển biến mất ở WebGIS/Bản đồ → nâng 2000; caption và thanh điều khiển đè nội dung ở 390 px → chừa đệm trên/dưới cho `.main` và tiêu đề một dòng; bảng phím lặp chữ hai cột → cột phải chỉ nêu phím.
- [x] 9.2 Kịch bản mặc định trong content/trinh-chieu.json chỉ dùng tiêu đề/nội dung có sẵn (thứ tự gợi ý ở PROMPTS.md giai đoạn 9), chú thích dùng biểu thức gắn khóa `{{...}}`. Xong khi: test mọi biểu thức `{{...}}` trỏ tới khóa có thật.
  - Kết quả: 9 cảnh theo gợi ý PROMPTS (Giới thiệu → Vệ tinh → Địa hình 2026 lúc bay → MNDBT → CT3D toàn cảnh → CT3D tràn ở MNDGC → Mô phỏng lũ P1% → Z~F~V → Dữ liệu), tiêu đề chỉ dùng chuỗi có sẵn, chú thích dùng `{{cao_trinh.mndbt}}`, `{{cao_trinh.mndgc}}`, `{{dia_hinh.2026.wl_bay}}`. Engine `src/engine/trinh-chieu.ts` (`phanGiaiChuThich`, `bieuThucThieu`, `duongCanh`, `canhTheoPhim`); `tests/unit/trinh-chieu.test.ts` **15 ca** — kiểm mọi biểu thức trỏ khoá có thật, tham số cảnh trỏ dữ liệu có thật (địa hình/hạng mục/thời điểm/trận lũ/góc nhìn), định dạng số VN, hash tất định, phím (kẹp hai đầu, chỉ tới cảnh có thật). Seed sinh `trinh-chieu.json` (không sửa tay).
- [x] 9.3 Xem 360° cho từng hạng mục và toàn bộ: quay vòng quanh tâm hộp bao, chỉnh tốc độ, dừng khi chạm, thanh phương vị/độ cao. Xong khi: e2e bật/tắt 360° không lỗi.
  - Kết quả: `BimViewer.setQuay360/setTocDoQuay/gocQuay/datGocQuay/datOnQuay360Dung` — quay quanh **tâm hộp bao** của hạng mục đang tách lẻ (hoặc toàn bộ), tự cộng phương vị theo thời gian thực (rad/giây, không phụ thuộc FPS), giữ nguyên góc nâng; dời tâm quay về tâm hộp bao khi bật. `setSolo` dừng 360° (tâm đổi), OrbitControls `start` (chạm/kéo) tự dừng và báo trang tắt nút. Trang: nút bật/tắt + khối thanh trượt **phương vị 0–359°, độ cao −60…89°, tốc độ 3–45 °/s** (nhãn mới `xem_360_phuong_vi/do_cao/toc_dO` trong `content/cong-trinh-3d.json`). Không dùng `OrbitControls.autoRotate` để dừng tức thì và tốc độ tất định. E2E `cong-trinh-3d.spec.ts` **16/16 xanh** (thêm 2 ca: phương vị chạy + thanh góc hiện/tắt; tốc độ 30°/s + chạm cảnh tự dừng, 0 pageerror). `npm run verify` + `npm run build` xanh.
- [x] 9.4 Chụp ảnh 4K từng cảnh + ghi WebM cả kịch bản (MediaRecorder). Xong khi: file PNG 3840 px và file WebM được tạo trong thư mục tải về của Playwright.
  - Kết quả: `src/state/chup-anh.ts` — mỗi màn 3D đăng ký hàm chụp 4K của viewer (`dangKyChup4k`, gọi ở `dia-hinh-3d.tsx` + `cong-trinh-3d.tsx`); màn khác dùng dự phòng phóng canvas lên 3840 px. Thanh trình chiếu có nút **chụp 4K cảnh** (tải `<…>_TrinhChieu_<số>_<id>.png`) và nút **ghi WebM** (`aria-pressed`). Ghi hình dựng canvas đệm 1280×720 vẽ lại 30 khung/giây + `track.requestFrame()` (canvas 3D của site chỉ vẽ khi cần nên `captureStream` trực tiếp không phát khung — lỗi thật gặp ở ca e2e đầu tiên), `MediaRecorder` ưu tiên vp9 → vp8 → webm, gom dữ liệu mỗi giây, dừng khi bấm dừng hoặc thoát trình chiếu. Nhãn mới `chup_4k_canh`, `ghi_hinh`, `dung_ghi`, `dang_ghi`, `khong_co_canh_vc`, `loi_ghi_hinh`. E2E thêm 2 ca: PNG rộng **đúng 3840 px** (đọc IHDR) và WebM có chữ ký `1A 45 DF A3` > 200 byte; `trinh-chieu.spec.ts` **9/9 xanh**; `npm run verify` xanh (252 unit + 129 golden).
- [x] 9.5 Chế độ máy chiếu (tương phản cao, chữ +12–15 %, panel đặc). Xong khi: `npm run check:contrast` xanh cả chế độ máy chiếu; chạy hết kịch bản ở 1024×768 và 1920×1080 không lỗi console.
  - Kết quả: nút máy chiếu (biểu tượng máy chiếu) thêm ở top bar, `aria-pressed`, dùng chung store `theme.projector` với phím `M` trong trình chiếu và nút trên thanh trình chiếu. `src/styles/trinh-chieu.css`: panel nổi `.ct-hud/.ct-cho/.ct-tip/.ct-nong/.dh-hud/.dh-cho/.dh-tip/.tn/.leaflet-control/.ct-mini` chuyển sang **nền đặc** (`var(--surface)`), tắt `backdrop-filter`, viền `--line-strong`; `.tc-dau/.tc-chu/.tc-bar` đã có rule đặc + chữ ×1,14 từ bước 9.1. Token chữ máy chiếu đã ở mức +12–15 % (`--fs-0..--fs-6` trong `tokens.css` từ giai đoạn 1). `npm run check:contrast` **152/152 cặp đạt AA ở 4 chế độ** (sáng/tối × thường/máy chiếu). E2E thêm 2 ca: chạy hết 9 cảnh ở **1024×768** và **1920×1080** với máy chiếu bật, kiểm `.tc-dau` không còn nền `rgba(...)` bán trong suốt và `backdrop-filter: none`, 0 pageerror/console error. `trinh-chieu.spec.ts` **11/11 xanh**; `npm run verify` (252 unit + 129 golden) và `npm run build` xanh.

## Giai đoạn 10 — Backend và trang quản trị

Tham chiếu: CLAUDE.md mục 9. Không có mật khẩu mặc định; không ghi bí mật vào repo.

- [ ] 10.1 `server/` Fastify + SQLite: argon2id, phiên SQLite, cookie HttpOnly/SameSite=Strict/Secure khi HTTPS, CSRF token kép, giới hạn đăng nhập 5/phút/IP + lùi dần, helmet + CSP, `npm run admin:create`. Xong khi: test đăng nhập sai/đúng, khóa tạm, thiếu CSRF bị từ chối.
- [ ] 10.2 API nội dung: đọc bản nháp/đã xuất bản, lưu nháp (zod ở server), xuất bản ghi ra content/*.json, lịch sử phiên bản, so sánh, khôi phục, nhật ký. Lần chạy đầu nhập seed làm phiên bản 1. Xong khi: test API đủ vòng nháp → xuất bản → khôi phục.
- [ ] 10.3 Giao diện `#/quan-tri` (tải lười): đăng nhập, bảng điều khiển, form sinh từ zod cho MỌI tài liệu trong content/ (nhãn tiếng Việt, đơn vị, số lẻ, xem trước `<sub>`), xem trước bản nháp. Xong khi: e2e sửa một chữ → xem trước → xuất bản → trang công khai đổi.
- [ ] 10.4 Trình sửa bảng số (Z~F~V, đường quá trình lũ, mực nước theo năm) có nhập/xuất CSV và cảnh báo hợp lệ (Z tăng, F ≥ 0, V tăng, thời gian tăng). Xong khi: test CSV khứ hồi không đổi số.
- [ ] 10.5 Quản lý tệp (thay ảnh; thay bộ địa hình/BIM có kiểm giải nén và kích thước), sao lưu/khôi phục zip, đổi mật khẩu. Xong khi: test thay tệp sai định dạng bị từ chối.
- [ ] 10.6 `docs/HUONG_DAN_QUAN_TRI.md` (tiếng Việt, có ảnh) + `npm audit` không lỗi mức cao. Xong khi: tài liệu có đủ các thao tác của 10.1–10.5.

## Giai đoạn 11 — Bản offline, hiệu năng, kiểm tra tổng, bàn giao

- [ ] 11.1 `npm run build:offline` → `release/HoaTrung-Twin_TrinhChieu.html`: 1 file, nhúng dữ liệu + font, mở bằng `file://` chạy đủ mọi màn (trừ nền bản đồ online và quản trị), có màn chờ tiến độ. Xong khi: Playwright mở file:// chụp được các màn chính.
- [ ] 11.2 PWA/Service Worker cho bản online (cache dữ liệu sau lần đầu). Xong khi: e2e tải lần 2 khi tắt mạng vẫn mở được màn 3D.
- [ ] 11.3 Hiệu năng theo CLAUDE.md mục 8: đo bundle, FPS 3D, thời gian khung hình đầu; tối ưu tới khi đạt hoặc ghi rõ chênh lệch vào TIEN_DO. Xong khi: có bảng số đo trong TIEN_DO.
- [ ] 11.4 Kiểm tra giao diện toàn diện: `npm run shots` ma trận đầy đủ × 2 chủ đề × máy chiếu; subagent soát ảnh và trả về danh sách lỗi; sửa hết; axe; tương phản. Xong khi: danh sách lỗi của lần soát cuối rỗng.
- [ ] 11.5 Quét số liệu: script quét DOM từng màn, so mọi con số với content/ và golden; sửa chỗ lệch (chỗ chạm số liệu → `[CẦN HỎI]`). Xong khi: báo cáo quét không còn lệch.
- [ ] 11.6 README.md (cài đặt, chạy, build, triển khai, cập nhật dữ liệu gốc), cập nhật TIEN_DO + QUYET_DINH, commit, tag `v1.0`. Xong khi: tag tồn tại → trả lời `[HOÀN TẤT]`.
