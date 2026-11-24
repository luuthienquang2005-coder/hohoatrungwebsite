# Bảng kiểm kê tài nguyên 3D / UAV / BIM / WebGIS — Đợt 1

**Nguồn chân lý:** `website/HoaTrung-Twin_DiaHinh_update.html` (9,80 MB)  
**Bản đối chiếu:** `website/HoaTrung-Twin_DiaHinh.html` (6,97 MB)  
**Trích xuất bởi:** `scripts/extract-legacy.mjs` → chạy `npm run extract`  
**Thời điểm:** 2026-11-23 · **Hiydrology core:** giữ nguyên, 115/115 test PASS, sai lệch = 0

---

## 1. Tổng quan số lượng

| Nhóm tài nguyên | Số lượng | Dung lượng | Vị trí |
|---|---:|---:|---|
| Lưới địa hình UAV (2023/2025/2026) | 3 | 14,0 MB (gồm cặp nền WebGIS 2023) | `public/twin-data/terrain/` |
| DEM thân đập 0,5 m (dap2026) | 1 | 4,1 MB | `public/twin-data/terrain/` |
| Mô hình BIM/Revit đầu mối | 75 vật liệu · 1.172 cấu kiện · 231.165 tam giác | 4,62 MB | `public/twin-data/bim/` |
| Ảnh trực giao tổng thể | 1 (WebP) | 190 KB | `public/twin-data/orthophoto/toan_canh.webp` |
| Ảnh màu theo lưới UAV | 4 (JPEG) | 1,13 MB | `public/twin-data/terrain/{id}.rgb.jpg` |
| Ảnh nền WebGIS 2023 (WGS84) | 2 (WebP) | 561 KB | `public/twin-data/terrain/2023.map.*.webp` |
| Logo ĐH Thủy lợi | 1 (PNG) | 5,7 KB | `public/twin-data/brand/tlu-logo.png` |
| Lớp WebGIS (metadata) | 16 lớp / 6 nhóm | — | `data/legacy-viewer-inventory.json` |
| Khối nội dung GTI | 3 khối | — | `data/legacy-ui-content.json` |
| Cấu trúc core JSON | 35 khoá | 0,30 MB | `data/baseline-data.json` |
| Động cơ điều tiết HTSIM | 1 | 4,96 KB | `src/lib/hydrology/legacy-engine.cjs` |

Tổng tài nguyên nặng tách khỏi bundle trang chủ: **≈ 23,1 MB** (23.136.489 byte) — chỉ tải lazy khi mở
`/twin-3d` hoặc `/webgis`. Baseline JSON đã gọn còn **0,30 MB** (trước đây 1,31 MB vì còn
sót 748 KB base64 của cặp ảnh nền 2023 và lặp lại 1.172 cấu kiện BIM).

---

## 2. Địa hình UAV — 4 lưới DEM

| ID | Tên | Kích thước | dx (m) | Cao độ (m) | Gốc E0 / N0 (VN-2000) | Nguồn |
|---|---|---:|---:|---|---|---|
| `2023` | Địa hình năm 2023 | 1545 × 1493 | 2,0 | 18,05 – 259,01 | 530023 / 1780023 | LAS bóc địa hình 317,2 triệu điểm + đo sâu 17,2 triệu điểm, gộp ô 2 m, +0,70 m |
| `2025` | Địa hình năm 2025 | 1006 × 577 | 2,0 | 14,37 – 110,44 | 531221 / 1779293 | Point cloud 2025, 117,4 triệu điểm RGB; phủ nửa phía Bắc hồ |
| `2026` | Địa hình năm 2026 | 1036 × 1098 | 2,0 | 17,27 – 127,84 | 531083 / 1779343 | UAV 31/10/2026, 222,7 triệu điểm, 10 điểm khống chế, RMSE 3 mm |
| `dap2026` | Đập đất năm 2026 | 598 × 2052 | 0,5 | 23,11 – 71,80 | 532738,25 / 1779093,75 | UAV bay 54 m, GSD 1,5 cm; nắn cao độ bậc 2 theo DEM 2026 |

Mỗi lưới gồm 4 tệp:

| Tệp | Định dạng | Mô tả |
|---|---|---|
| `{id}.z.i16le.bin` | int16LE, delta theo hàng | Cao độ ×100, cộng dồn 16-bit; 0 = NaN |
| `{id}.ho.bin` | bit mask, MSB trước | 1 bit/ô — ô thuộc mặt hồ lúc bay |
| `{id}.src.u8.bin` | uint8 | Nguồn ô (0 = nội suy, 1 = trên cạn, 2 = đo sâu…) |
| `{id}.rgb.jpg` | JPEG | Ảnh màu trực giao của lưới — dùng làm texture 3D |

Lưới 2023 có thêm **cặp ảnh nền WebGIS** đã nắn sang WGS84 (7 tham số Bộ TN&MT):

| Tệp | Bytes | Vai trò |
|---|---:|---|
| `2023.map.anh.webp` | 300.170 | Ảnh màu nền bản đồ |
| `2023.map.cao.webp` | 260.458 | Bóng đổ / cao độ nền bản đồ |

Bounds riêng của cặp ảnh nền: `[[16.06717, 108.03243], [16.09421, 108.06135]]`.
Cả 4 lưới có `dz = 0,70 m` (cộng về hệ cao độ thuyết minh) — lưu trong `index.json`.

**Kiểm chứng tự động:** `zmin/zmax` giải mã khớp khai báo của cả 4 lưới (sai số < 0,02 m).
Mặt hồ theo mask: 1.230.288 ô (2023), 337.826 (2025), 641.461 (2026), 775.720 (dap2026).

`cao_trinh_tran = 45,30 m`, `wl_bay` (mực nước lúc bay): 37,46 / 38,97 / 37,15.

---

## 3. Mô hình BIM / Revit đầu mối

| Hạng mục | Khoá nhóm | Ghi chú |
|---|---|---|
| Đập đất | `dap` | Đập chính + đập phụ, mặt/thân đập, tầng lọc |
| Cống + tháp van | `cong` | Trục cống suy từ hình học, 15 điểm / 128 m |
| Tràn xả lũ | `tran` | Ngưỡng +41,005 m, B = 40 m, m = 0,387 |
| Nhà quản lý | `nql` | — |

- Toạ độ: `int16 × q (q = 0,02)`, gốc cục bộ `C = [532922, 1778467, 0]`; **Z đã là cao độ tuyệt đối**
  (16,5 – 52,8 m). Toạ độ thật = `C + (vx, vy)`.
- Lưới tam giác: **693.495 đỉnh / 231.165 tam giác**, 75 vật liệu, 1.172 cấu kiện.
- `bim.flow`: polyline tim tràn 12 điểm (5 thành phần: x1,y1,x2,y2, cao trình đỉnh tràn),
  xác nhận đúng hệ toạ độ với cao trình 41,005 m.
- Trục tim suy từ PCA trên lưới tam giác: đập 916 m (26 điểm), tràn 127 m, cống 128 m,
  nhà quản lý 145 m, nền 176 m. **Đây là dẫn xuất hình học, không phải toạ độ khảo sát.**

---

## 4. Ảnh trực giao / texture

| Tài nguyên | Định dạng | Bytes | Dùng cho |
|---|---|---:|---|
| `orthophoto/toan_canh.webp` | WebP 190.342 B | 190.342 | Banner Hero trang chủ + ảnh tổng thể 3D |
| `terrain/2023.rgb.jpg` | JPEG | 536.061 | Texture bề mặt UAV 2023 |
| `terrain/2025.rgb.jpg` | JPEG | 110.743 | Texture bề mặt UAV 2025 |
| `terrain/2026.rgb.jpg` | JPEG | 223.384 | Texture bề mặt UAV 2026 |
| `terrain/dap2026.rgb.jpg` | JPEG | 262.139 | Texture thân đập 0,5 m |

Bản gốc còn có shader `rvOrtho()` phủ màu thực tế UAV lên **mặt hướng lên của mô hình Revit**
(đập, tràn, cống) với `ORT.mix = 0.9`. Đây là hành vi cần tái lập ở Đợt 2 (xem §9).

---

## 5. WebGIS — 16 lớp dữ liệu / 6 nhóm

| Nhóm | Lớp | Độ tin cậy | Mặc định |
|---|---|---|---|
| Ảnh & địa hình UAV | Ảnh trực giao UAV 31/10/2026 | Thật | ✅ |
| | Địa hình: bóng đổ + màu theo cao độ | Thật | — |
| | Đường đồng mức 1 m (đậm mỗi 5 m) | Thật | ✅ |
| Địa hình 2023 | Địa hình 2023: bóng đổ + màu theo cao độ | Thật | — |
| | Đường đồng mức 2023 (1 m, đậm mỗi 5 m) | Thật | — |
| Mặt nước | Chênh cao 2026 − 2023 (thân đập) | Thật | — |
| Mực nước & ngập | Vùng ngập theo mực nước đang chọn | Mô phỏng | ✅ |
| Công trình đầu mối | Mặt bằng công trình (từ mô hình 3D) | Thật | ✅ |
| | Tim đập và cọc lý trình | Thật | ✅ |
| | Tim tràn và trục cống | Thật | ✅ |
| | Mặt cắt ngang đang chọn (màn 3D) | Thật | ✅ |
| | Thiết bị quan trắc (thiết kế 2026) | Thật | — |
| | Nhãn công trình (bản vẽ) | Thật | ✅ |
| Tham khảo | Điểm lấy dự báo mưa | Thật | — |
| | Mặt nước hồ giải đoán ảnh vệ tinh (v0.1) | Minh họa | — |
| | Vùng hạ du, bản đồ ngập | Chưa có | — |

Công cụ bản gốc: đo chiều dài, đo diện tích, trắc dọc, xuất GeoJSON, đọc VN-2000 + WGS84 +
cao độ, bấm thân đập mở mặt cắt 3D, thanh mực nước động.

---

## 6. Trình xem 3D — preset bóc được

| Nhóm | Giá trị |
|---|---|
| 6 góc camera | Toàn hồ · Đập đất · Cống + tháp van · Tràn xả lũ · Kênh hạ lưu · Nhà quản lý |
| 4 thời điểm ánh sáng | Sáng sớm · Ban ngày · Hoàng hôn · Đêm |
| 5 chế độ mặt cắt | Tổng thể · Mặt cắt ngang đập · Dọc tim đập · Dọc tràn · Dọc cống |
| Lưới camera | 2×2 · 3×3 (tổng 9 camera) |
| Diễn biến lũ | P=1% · P=0,2% · PMF (36 giờ, phát 12 giây) |
| Chụp ảnh | 4K 3840×2160 |
| Mặt nước | Động, theo đường mặt nước tính được; dòng chảy qua tràn động |
| Địa hình | Đồng mức Tắt/1 m/5 m · phóng đại đứng ×1–×4 · độ trong suốt 0–85 % |
| BIM | Solo 4 hạng mục · xoay tròn chậm · clipping · nhãn · thiết bị quan trắc |
| Màu bề mặt | Ảnh trực giao thật ↔ tô màu cao độ (hypsometric) |

---

## 7. Khối nội dung văn bản GTI (bóc từ JS)

`data/legacy-ui-content.json`:

1. **`tongquan`** — 8 dòng định danh: tên, vị trí (Hòa Liên & Hòa Ninh, Hòa Vang, Đà Nẵng),
   năm xây dựng 1981–1983, cấp II (NĐ 114/2018), F_lv = 16,50 km², tưới 650 ha,
   cấp nước thô 10.000 m³/ngày đêm, phòng lũ hạ du.
2. **`ho`** — thông số hồ: MNDBT 41,10 · MNC 26,50 · MNDGC 43,26 (bản cập nhật) ·
   W_tb 11,01 · W_hi 10,67 · W_c 0,34 (triệu m³) · đỉnh đập 44,70 · tường sóng 45,60 ·
   ngưỡng cống 24,50. **Các giá trị này khác báo cáo PDF ở MT-03/MT-05/MT-06 — giữ nguyên
   cả hai nguồn, không hoà giải.**
3. **`dau_moi`** — 3 thẻ hạng mục: Đập chính (896,64 m · H 26,50 m · B 4,10 m ·
   +44,70/+45,60), Tràn xả lũ (ngưỡng +41,10 · B 40,0 m · Q_tk 216,50 · Q_kt 273,10 m³/s),
   Cống lấy nước (D 1,00 m / L 125 m · ngưỡng +24,50 · Q_tk 1,20 m³/s).

---

## 8. Dữ liệu thủy văn — nguồn và trạng thái

Bản cập nhật HTML **không chứa** số liệu thủy văn thật: khối `core` có
`lv = null`, `MT = []`, `TP = []`, `v02 = null`. Đây là *template* — đúng như ghi chú
`_provenance`. Dữ liệu thật được phục dựng từ PDF/Excel trong `website/Du lieu Web/`:

| Dữ liệu | Nguồn | Đích | Trạng thái |
|---|---|---|---|
| 9 mốc cao trình + 4 dung tích | BCATD tr.15 / BCCT tr.116 | `data/recovered-parameters.json` | ✅ |
| Bảng Z–F–V (kèm bất thường tr.38) | BCATD tr.38 | `recovered-parameters.json` | ✅ (MT-01) |
| 3 đường quá trình lũ P1/P0,2/PMF | BCATD Bảng 2.7 tr.39 | `recovered-parameters.json` | ✅ |
| Cân bằng nước tháng P=85% | BCTNN Bảng 4.8–4.10 | `recovered-parameters.json` | ✅ |
| Bồi lắng 30 năm | BLHC §5.1 | `recovered-parameters.json` | ✅ (MT-04) |
| Chuỗi 13.150 ngày | Excel sheet `Đồ thị` | `data/monitoring-levels.json` | ✅ (MT-07) |
| Mưa ERA5 | Open-Meteo | `data/era5-rainfall.json` | ✅ |
| 8 mục Sổ mâu thuẫn | BCATD/BCCT/BLHC + kiểm toán | `data/cms-content.json` | ✅ (MT-01…08) |

---

## 9. Khoảng trống chức năng 3D cần hoàn thiện ở Đợt 2

Các mục dưới đây **có dữ liệu** nhưng giao diện Next chưa dùng hết (đã giao cho nhóm
`twin-chrome` trong đợt này, kiểm chứng lại sau build):

1. Chọn mốc địa hình 2023/2025/2026 trong 3D và WebGIS (trước đây hard-code 2026).
2. Phủ ảnh trực giao thật lên lưới DEM 3D (trước đây chỉ tô màu cao độ).
3. Phủ màu UAV lên mặt Revit (shader `rvOrtho`, `ORT.mix=0.9`).
4. Chế độ ΔZ Heatmap so sánh hai năm (xanh bồi / đỏ xói, ±2 m).
5. Mặt nước theo **mask lòng hồ** thay vì mặt phẳng chữ nhật tràn bờ.
6. Dòng chảy động qua tràn + kênh hạ lưu (biến `spillwayFlow` hiện chưa được dựng).
7. X-Ray 1-Click, Split-screen 3D ↔ WebGIS với radar FOV cone.
8. Mặt cắt tự do A→B (drape đường vàng, xuất CSV) và mặt cắt BIM tuỳ ý + xuất PNG.
9. ViewCube 6 hướng kiểu Revit.
10. Đồng bộ camera 3D → WebGIS (vị trí + hướng nhìn).

---

## 10. Tái lập

```bash
npm run extract     # bóc lại toàn bộ từ website/HoaTrung-Twin_DiaHinh_update.html
npm run seed:cms    # sinh cms-seed + cms-content (6 bước trình diễn)
npm run test        # 115/115 PASS, sai lệch thủy văn = 0
```

Đầu ra có checksum SHA-256 cho từng tệp trong `data/baseline-data.json`
(`_provenance.sources[]`, `terrains[].assets`, `bim.assets`, `orthophoto`, `engine`).
