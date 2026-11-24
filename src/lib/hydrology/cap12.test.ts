/**
 * Kiểm chứng bản tin CAP 1.2: cấu trúc hợp lệ và các ràng buộc bảo toàn bắt buộc.
 *
 * Trọng tâm KHÔNG phải "XML có chạy" mà là: status = Exercise, severity = Unknown
 * không thể bị ghi đè, và cấu trúc thẻ đúng chuẩn OASIS CAP 1.2.
 */

import { describe, expect, it } from "vitest";
import { buildCap12, capIdentifier, capTimestamp, escapeXml, type CapInput } from "./cap12";

const FIXED_DATE = new Date("2026-11-23T02:15:30.000Z");

const BASE: CapInput = {
  qtmax: 251.7,
  zmax: 43.52,
  mndbt: 41.1,
  scenarioLabel: "Lũ thiết kế P=1% (lũ 1999 thu phóng)",
  polygon: [
    [16.06718, 108.03243],
    [16.09421, 108.06135],
  ],
  sent: capTimestamp(FIXED_DATE),
  identifier: capIdentifier(FIXED_DATE),
};

describe("CAP 1.2 — cấu trúc", () => {
  const xml = buildCap12(BASE);

  it("có khai báo XML và không gian tên CAP 1.2", () => {
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('xmlns="urn:oasis:names:tc:emergency:cap:1.2"');
  });

  it("có đủ các thẻ bắt buộc của CAP 1.2", () => {
    for (const tag of [
      "identifier",
      "sender",
      "sent",
      "status",
      "msgType",
      "scope",
      "info",
      "category",
      "event",
      "urgency",
      "severity",
      "certainty",
      "headline",
      "description",
      "area",
      "areaDesc",
      "polygon",
    ]) {
      expect(xml, `thiếu thẻ <${tag}>`).toContain(`<${tag}>`);
    }
  });

  it("thẻ mở và đóng cân bằng", () => {
    const opens = (xml.match(/<([a-zA-Z][\w]*)[ >]/g) ?? []).length;
    const closes = (xml.match(/<\/([a-zA-Z][\w]*)>/g) ?? []).length;
    expect(opens).toBe(closes);
  });

  it("không có thẻ tự đóng lỗi hay ký tự & chưa thoát", () => {
    expect(xml).not.toMatch(/&(?!amp;|lt;|gt;|quot;|apos;)/);
  });

  it("đa giác có đúng định dạng lat,lon và đủ số đỉnh", () => {
    const m = xml.match(/<polygon>([^<]*)<\/polygon>/);
    expect(m).not.toBeNull();
    const pts = m![1].trim().split(/\s+/);
    expect(pts.length).toBe(2);
    for (const p of pts) expect(p).toMatch(/^-?\d+\.\d{5},-?\d+\.\d{5}$/);
  });

  it("định danh đúng khuôn HT-TWIN- + 14 chữ số", () => {
    expect(BASE.identifier).toMatch(/^HT-TWIN-\d{14}$/);
    expect(BASE.identifier).toBe("HT-TWIN-20261123021530");
  });
});

describe("CAP 1.2 — ràng buộc bảo toàn (bắt buộc)", () => {
  it("status LUÔN là Exercise", () => {
    const xml = buildCap12(BASE);
    expect(xml).toContain("<status>Exercise</status>");
    expect(xml).not.toContain("<status>Actual</status>");
  });

  it("severity LUÔN là Unknown", () => {
    const xml = buildCap12(BASE);
    expect(xml).toContain("<severity>Unknown</severity>");
    // Không được xuất hiện mức độ cảnh báo thật.
    expect(xml).not.toMatch(/<severity>(Extreme|Severe|Moderate|Minor)<\/severity>/);
  });

  it("không thể ghi đè status/severity qua dữ liệu đầu vào", () => {
    // Thử chèn trường lạ qua ép kiểu — hàm phải bỏ qua và giữ nguyên ràng buộc.
    const tampered = {
      ...BASE,
      status: "Actual",
      severity: "Extreme",
    } as unknown as CapInput;
    const xml = buildCap12(tampered);
    expect(xml).toContain("<status>Exercise</status>");
    expect(xml).toContain("<severity>Unknown</severity>");
    expect(xml).not.toContain("Actual");
    expect(xml).not.toContain("Extreme");
  });

  it("tiêu đề mang nhãn [DIỄN TẬP]", () => {
    expect(buildCap12(BASE)).toContain("[DIỄN TẬP]");
  });

  it("nêu rõ chưa có cấp báo động pháp lý", () => {
    expect(buildCap12(BASE)).toContain("chưa có văn bản");
  });
});

describe("CAP 1.2 — thoát ký tự", () => {
  it("escapeXml xử lý đủ 5 ký tự đặc biệt", () => {
    expect(escapeXml(`<a & b> "c" 'd'`)).toBe("&lt;a &amp; b&gt; &quot;c&quot; &apos;d&apos;");
  });

  it("mô tả chứa ký tự đặc biệt không phá vỡ XML", () => {
    const xml = buildCap12({ ...BASE, scenarioLabel: 'Lũ <P=1%> & "kiểm tra"' });
    expect(xml).not.toMatch(/<description>[^<]*<(?!\/)/);
    expect(xml).toContain("&lt;P=1%&gt;");
    expect(xml).toContain("&amp;");
  });

  it("đa giác rỗng vẫn sinh XML hợp lệ", () => {
    const xml = buildCap12({ ...BASE, polygon: [] });
    expect(xml).toContain("<polygon></polygon>");
    expect(xml).toContain("<status>Exercise</status>");
  });
});
