# Báo cáo Đợt 1 — HT-HydroTwin v2

**Ngày:** 2026-11-23  
**Phạm vi:** Bóc tách 100% bản cập nhật · Đập đi xây lại Design System · Đại tu các phân hệ phi-3D  
**Nguồn chân lý:** `website/HoaTrung-Twin_DiaHinh_update.html`

---

## 1. Kết quả bóc tách

| Hạng mục | Kết quả | Kiểm chứng |
|---|---|---|
| Địa hình UAV | 4 lưới: 2023, 2025, 2026, dap2026 (0,5 m) | `zmin/zmax` giải mã khớp khai báo; 13 test kiểm kê PASS |
| Ảnh màu theo lưới | 4 JPEG | Đủ byte, có SHA-256 |
| Ảnh nền WebGIS 2023 | 2 WebP (anh + cao, WGS84) | Mới bóc, 561 KB, tách khỏi JSON |
| BIM/Revit | 75 vật liệu · 1.172 cấu kiện · 693.495 đỉnh · 231.165 tam giác | Trục tim suy từ PCA: đập 916 m |
| Ảnh trực giao tổng thể | WebP 190.342 B | Dùng cho Hero + 3D |
| Logo ĐH Thủy lợi | PNG 5.866 B | Trích từ base64 trong HTML gốc |
| Động cơ HTSIM | 4.962 B nguyên văn | sha256 khớp nguồn |
| Nội dung GTI | 3 khối (vị trí, hồ, hạng mục) | `data/legacy-ui-content.json` |
| Lớp WebGIS | 16 lớp / 6 nhóm | `data/legacy-viewer-inventory.json` |
| Preset 3D | 6 camera · 4 ánh sáng · 5 mặt cắt · 2×2/3×3 · 3 kịch bản lũ | Bóc từ DOM + JS |

Tài nguyên nặng: **23,1 MB** trong `public/twin-data/`, fetch lazy.  
`baseline-data.json` giảm 1,31 MB → **0,30 MB** (bỏ 748 KB base64 ảnh nền và 1.172 cấu kiện lặp).

Các trường thủy văn trong core (`lv`, `MT`, `v02`…) vẫn là `null`/rỗng trong bản gốc — đây là
template; số liệu thật lấy từ PDF/Excel (`data/recovered-parameters.json`, `data/monitoring-levels.json`).

## 2. Design System mới

- **Dark Command Mode mặc định**: `#060B14` → `#0B1526`, gradient khí quyển, lưới tọa độ mờ.
- **Light Auditorium Mode**: `#ECF2F7`, kính trắng, accent `#0284C7`.
- Spatial Glass: `rgba(12,21,36,.74)`, blur 20px saturate 160%, viền `rgba(56,189,248,.16)`,
  inset highlight, shadow nhiều tầng.
- Font: Be Vietnam Pro / Inter / JetBrains Mono (tabular-nums).
- Chuyển động: framer-motion (page transition 0,25 s) + GSAP ScrollTrigger parallax + AnimatedNumber.
- Hợp đồng đầy đủ: `docs/DESIGN-SYSTEM-V2.md`.

## 3. Phân hệ đã đại tu

| Phân hệ | Nội dung |
|---|---|
| Shell | Sidebar kính 248↔72 px (tự thu gọn khi vào 3D/GIS), Top Command Header 56 px với telemetry pill (mực nước + dung tích + trạng thái), chọn mốc UAV 2023/2025/2026, nút Trình diễn, badge Sổ mâu thuẫn 8, Dark/Light, Admin |
| Tổng quan | Hero toàn cảnh ảnh trực giao + badge + 2 CTA; 6 thẻ KPI động; Trạm kiểm tra cao trình SVG có sóng động + tia xả tràn khi vượt ngưỡng + ΔZ/% dung tích; 3 hạng mục đầu mối với nút bay camera; kiến trúc 4 tầng có luồng dữ liệu chạy; kiểm chứng độc lập; kiểm kê tài nguyên |
| Điều hành | HiDPI chart + 5 đường ngưỡng, công tắc tràn đơn/2 bậc MT-08, heatmap ma trận, timeline 36 năm, ERA5, cân bằng nước P=85%, nhật ký quyết định, CAP 1.2 hai tab |
| So sánh A/B | Hai bộ kịch bản độc lập, chồng lớp, 3 thẻ ΔZ/ΔQ/giờ đỉnh |
| Dữ liệu | 9 thành phần, đặc trưng, thông số chốt, tái lập, danh mục A/B/C, bồi lắng, PDF, mức trưởng thành, Sổ mâu thuẫn MT-01…08 |
| Portal | Bản công khai mobile-first, mực nước + trạng thái, hotline 112/114/115 |
| Admin | Đồng bộ Spatial Command, 7 tab, export/import/reset hoạt động thật |
| 3D/WebGIS | HUD docks nổi, chọn năm UAV, ortho/hypsometric, ΔZ heatmap, X-Ray, split-screen radar FOV, mặt cắt đồng bộ (theo phân công Đợt 1+2) |

## 4. Kiểm định

| Hạng mục | Kết quả |
|---|---|
| `npx tsc --noEmit` | 0 lỗi |
| `npm run test` | 128/128 PASS (115 thủy văn + 13 kiểm kê), sai lệch = 0,000e+0 |
| `npm run build` | _(xem kết quả cuối)_ |
| `npm run lint` | _(xem kết quả cuối)_ |

## 5. Việc tiếp theo cho Đợt 2

1. Đồng bộ đầy đủ camera 3D → WebGIS, ghost overlay Revit.
2. Mặt nước theo mask lòng hồ (không tràn bờ), dòng chảy tràn động + kênh hạ lưu.
3. Mặt cắt tự do A→B, xuất CSV/PNG, ViewCube 6 hướng.
4. Kiểm thử trình duyệt thật (`check:runtime`, `check:flows`) trên Chrome/Edge.
