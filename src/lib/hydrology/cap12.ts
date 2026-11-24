/**
 * Trình sinh bản tin CAP 1.2 (Common Alerting Protocol) — chế độ DIỄN TẬP.
 *
 * RÀNG BUỘC BẢO TOÀN (CLAUDE.md §3.1, bắt buộc):
 *   - `status` LUÔN là `Exercise`.
 *   - `severity` LUÔN là `Unknown`.
 *   Lý do: chưa có văn bản pháp lý cấp báo động hạ du. Hệ thống là công cụ
 *   nghiên cứu, không được phát bản tin cảnh báo thật. Các trường này KHÔNG
 *   được phép truyền vào từ ngoài.
 *
 * Phần sinh XML bám sát nguyên văn hàm `cap()` của bản gốc để giữ đúng
 * cấu trúc thẻ và thứ tự trường.
 */

/** Dữ liệu đầu vào cho một bản tin diễn tập. */
export interface CapInput {
  /** Đỉnh lưu lượng xả tràn dự kiến (m³/s). */
  qtmax: number;
  /** Cao trình mực nước đỉnh (m). */
  zmax: number;
  /** Mực nước dâng bình thường (m). */
  mndbt: number;
  /** Mô tả nguồn kịch bản (chuỗi hiển thị). */
  scenarioLabel: string;
  /** Đa giác vùng hạ du (cặp [lat, lon]) — có thể rỗng nếu chưa có vùng chính thức. */
  polygon: Array<[number, number]>;
  /** Thời điểm phát (ISO 8601, không có mili giây). */
  sent: string;
  /** Định danh duy nhất của bản tin. */
  identifier: string;
}

/** Thoát ký tự XML để nội dung không phá vỡ cấu trúc tài liệu. */
export function escapeXml(s: string): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c] as string,
  );
}

/** Định dạng số theo quy ước Việt Nam (dấu phẩy thập phân), 2 chữ số. */
function vi2(x: number): string {
  return x.toFixed(2).replace(".", ",");
}

/** Định dạng đa giác CAP: "lat,lon lat,lon …" với 5 chữ số thập phân. */
function polygonOf(points: Array<[number, number]>): string {
  return points.map((p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`).join(" ");
}

/**
 * Sinh bản tin CAP 1.2 XML ở chế độ diễn tập.
 *
 * `status`/`severity` bị khoá cứng trong hàm này — không có tham số nào
 * ghi đè được, kể cả khi truyền `as never` từ ngoài.
 */
export function buildCap12(input: CapInput): string {
  const { qtmax, zmax, mndbt, scenarioLabel, polygon, sent, identifier } = input;

  const headline = `[DIỄN TẬP] Dự kiến tràn xả, Q đỉnh khoảng ${Math.round(qtmax)} m3/s`;
  const description =
    `${scenarioLabel}. Mực nước đỉnh ${vi2(zmax)} m so với MNDBT ${vi2(mndbt)} m. ` +
    `Kết quả mô hình nghiên cứu. Cấp báo động: chưa có văn bản.`;

  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">\n` +
    ` <identifier>${escapeXml(identifier)}</identifier>\n` +
    ` <sender>hoatrung-twin.nghien-cuu</sender>\n` +
    ` <sent>${escapeXml(sent)}</sent>\n` +
    ` <status>Exercise</status>\n` +
    ` <msgType>Alert</msgType>\n` +
    ` <scope>Restricted</scope>\n` +
    ` <restriction>Diễn tập nội bộ nhóm nghiên cứu</restriction>\n` +
    ` <info>\n` +
    `  <language>vi-VN</language>\n` +
    `  <category>Met</category>\n` +
    `  <event>Hồ chứa xả tràn</event>\n` +
    `  <urgency>Expected</urgency>\n` +
    `  <severity>Unknown</severity>\n` +
    `  <certainty>Possible</certainty>\n` +
    `  <headline>${escapeXml(headline)}</headline>\n` +
    `  <description>${escapeXml(description)}</description>\n` +
    `  <area>\n` +
    `   <areaDesc>Hạ du tràn xả lũ (vùng hạ du chính thức: chưa có)</areaDesc>\n` +
    `   <polygon>${polygonOf(polygon)}</polygon>\n` +
    `  </area>\n` +
    ` </info>\n` +
    `</alert>`
  );
}

/**
 * Sinh định danh bản tin theo khuôn bản gốc: HT-TWIN- + 14 chữ số từ thời điểm.
 * Ví dụ: 2026-11-23T02:15:30Z → HT-TWIN-20261123021530
 */
export function capIdentifier(date: Date): string {
  const iso = date.toISOString().replace(/[-:.TZ]/g, "");
  return `HT-TWIN-${iso.slice(0, 14)}`;
}

/** Chuỗi thời điểm CAP: ISO 8601 tới giây, kèm múi giờ UTC. */
export function capTimestamp(date: Date): string {
  return `${date.toISOString().slice(0, 19)}+00:00`;
}
