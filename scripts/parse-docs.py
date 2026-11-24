#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
parse-docs.py — Bóc số liệu mực nước quan trắc từ MN_HoaTrung_1990-2025_HD_Full.xls.

NGUỒN CHÍNH: sheet "Đồ thị" — chuỗi liên tục 13.150 ngày (1990-01-01 → 2026-01-01),
không có ngày nào bị bỏ sót. Đây là nguồn ĐẦY ĐỦ và NHẤT QUÁN duy nhất trong file.

VÌ SAO KHÔNG DÙNG CÁC SHEET NĂM:
  Các sheet tên "1990"…"2025" không nhất quán — nhiều sheet có tiêu đề năm bên
  trong LỆCH với tên sheet (ví dụ sheet '2000' chứa dữ liệu ghi "Năm 2001" kèm
  một cột phụ 2013), nhiều sheet bảng ngày×tháng trống gần hết, có sheet chỉ có
  40 hàng. Dùng chúng sẽ tạo ra chuỗi sai và thiếu. Script vẫn ghi lại phần đọc
  được nhưng đánh dấu rõ là KHÔNG dùng làm nguồn chính.

Nguyên tắc: chỉ ghi giá trị đọc được; ô trống = thiếu số liệu, KHÔNG nội suy.

Chạy: python scripts/parse-docs.py
"""

import datetime
import json
import os
import statistics
from collections import Counter

import xlrd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLS = os.path.join(
    ROOT, "website", "Du lieu Web", "Du lieu Web", "MN_HoaTrung_1990-2025_HD_Full.xls"
)
OUT = os.path.join(ROOT, "data", "monitoring-levels.json")

EXCEL_EPOCH = datetime.date(1899, 12, 30)


def num(v):
    """Trả float nếu v là số hữu hạn, ngược lại None."""
    if isinstance(v, bool):
        return None
    if isinstance(v, (int, float)) and v == v:
        return float(v)
    return None


def parse_continuous(wb):
    """Đọc sheet 'Đồ thị': cột 0 = Excel serial date, cột 1 = MN, 2..5 = mốc."""
    sh = wb.sheet_by_name("Đồ thị")
    points = []
    for r in range(1, sh.nrows):
        serial = num(sh.cell_value(r, 0))
        if serial is None:
            continue
        d = EXCEL_EPOCH + datetime.timedelta(days=int(serial))
        points.append(
            {
                "date": d.isoformat(),
                "year": d.year,
                "month": d.month,
                "day": d.day,
                "mn": num(sh.cell_value(r, 1)),
                "ref_day": num(sh.cell_value(r, 2)),
                "ref_mndbt": num(sh.cell_value(r, 3)),
                "ref_mnc": num(sh.cell_value(r, 4)),
                "ref_mndgc": num(sh.cell_value(r, 5)),
            }
        )
    return points


def parse_year_sheets(wb):
    """
    Đọc các sheet năm để tham khảo. Ghi cả tiêu đề năm bên trong để phát hiện lệch.

    Chỉ dùng để đối chiếu chéo, KHÔNG dùng làm nguồn chính.
    """
    out = {}
    for name in wb.sheet_names():
        key = name.strip()
        if not key.isdigit():
            continue
        sh = wb.sheet_by_name(name)
        title = ""
        # Tiêu đề năm thường ở hàng 1, cột 1: "Năm 1990".
        for r in range(min(3, sh.nrows)):
            v = sh.cell_value(r, 1) if sh.ncols > 1 else ""
            if isinstance(v, str) and v.lower().startswith("năm"):
                title = v
                break
        values = 0
        for r in range(sh.nrows):
            for c in range(1, sh.ncols):
                if num(sh.cell_value(r, c)) is not None:
                    values += 1
        if key not in out or values > out[key]["numeric_cells"]:
            out[key] = {
                "sheet": name,
                "declared_title": title,
                "rows": sh.nrows,
                "cols": sh.ncols,
                "numeric_cells": values,
                "title_matches_sheet_name": key in title,
            }
    return out


def main():
    wb = xlrd.open_workbook(XLS)
    points = parse_continuous(wb)

    # --- Kiểm chứng tính liên tục ---
    dates = [datetime.date.fromisoformat(p["date"]) for p in points]
    gaps = sum(1 for i in range(1, len(dates)) if (dates[i] - dates[i - 1]).days != 1)
    span = (dates[-1] - dates[0]).days + 1

    # --- Thống kê theo năm ---
    by_year = {}
    for p in points:
        if p["mn"] is not None:
            by_year.setdefault(p["year"], []).append(p["mn"])

    summary = []
    for y in sorted(by_year):
        vals = by_year[y]
        summary.append(
            {
                "year": y,
                "count": len(vals),
                "min": round(min(vals), 2),
                "max": round(max(vals), 2),
                "mean": round(statistics.fmean(vals), 3),
            }
        )

    all_vals = [v for vals in by_year.values() for v in vals]
    per_year_count = Counter(p["year"] for p in points)
    incomplete = sorted(y for y, c in per_year_count.items() if c < 360)

    year_sheets = parse_year_sheets(wb)

    payload = {
        "_provenance": {
            "source": "MN_HoaTrung_1990-2025_HD_Full.xls",
            "generator": "scripts/parse-docs.py",
            "primary_sheet": "Đồ thị",
            "note": (
                "Chuỗi mực nước hồ đo 07h00 hằng ngày, trích từ sheet 'Đồ thị'. "
                "Chỉ ghi giá trị đọc được; ô trống nghĩa là thiếu số liệu, KHÔNG nội suy."
            ),
            "unit": "m",
            "measure_time": "07h00",
            "principles": [
                "Không nội suy, không điền khuyết",
                "Không làm tròn quá 2 chữ số thập phân (độ chính xác gốc của file)",
                "Ghi rõ mọi điểm thiếu số liệu",
            ],
        },
        "integrity": {
            "points": len(points),
            "first_date": dates[0].isoformat(),
            "last_date": dates[-1].isoformat(),
            "span_days": span,
            "date_gaps": gaps,
            "complete_daily": gaps == 0 and span == len(points),
            "numeric_values": len(all_vals),
            "missing_values": len(points) - len(all_vals),
            "min": round(min(all_vals), 2),
            "max": round(max(all_vals), 2),
            "years_incomplete": incomplete,
            "incomplete_note": (
                "Năm 2026 chỉ có 1 ngày (01-01) — chuỗi dừng ở đầu năm 2026. "
                "Các năm khác đủ 365/366 ngày."
                if incomplete == [2026]
                else "Các năm sau không đủ 360 ngày dữ liệu."
            ),
        },
        "levels_reference": {
            "ref_day": 22.0,
            "MNDBT": 41.1,
            "MNC": 26.5,
            "MNDGC": 43.3,
            "_note": (
                "Lấy từ cột mốc trong sheet 'Đồ thị'. MNDGC 43,30 m lệch 0,04 m so với "
                "BCATD (43,34 m) — xem sổ mâu thuẫn MT-05. Giá trị max đo được 44,43 m "
                "vượt MNDGC nhưng dưới đỉnh đập 44,50 m."
            ),
        },
        "continuous": points,
        "summary": summary,
        "yearSheetsDiagnostic": {
            "_note": (
                "Chẩn đoán các sheet năm. Nhiều sheet có tiêu đề năm bên trong lệch với "
                "tên sheet, hoặc gần như trống — lý do không dùng làm nguồn chính."
            ),
            "sheets": year_sheets,
        },
    }

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))

    # --- Báo cáo ---
    print(f"  ✓ monitoring-levels.json → {OUT}")
    print(f"    · {len(points)} điểm, {dates[0]} → {dates[-1]}")
    print(f"    · liên tục: {'CÓ (0 ngày thiếu)' if gaps == 0 else f'KHÔNG ({gaps} lỗ hổng)'}")
    print(f"    · giá trị: {len(all_vals)} số / {len(points) - len(all_vals)} ô trống")
    print(f"    · phạm vi: {min(all_vals):.2f} … {max(all_vals):.2f} m")
    print(f"    · năm không đủ 360 ngày: {incomplete}")
    mismatched = [k for k, v in year_sheets.items() if not v["title_matches_sheet_name"]]
    print(f"    · sheet năm có tiêu đề lệch tên: {len(mismatched)} {mismatched[:8]}")
    print(f"    · file: {os.path.getsize(OUT)/1e6:.2f} MB")


if __name__ == "__main__":
    main()
