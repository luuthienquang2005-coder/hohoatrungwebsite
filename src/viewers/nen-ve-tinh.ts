/**
 * nen-ve-tinh.ts — ghép tile ảnh vệ tinh Esri thành một ảnh nền cho cảnh 3D.
 *
 * Dùng tile Web Mercator tiêu chuẩn (`{z}/{y}/{x}`) của Esri World Imagery như bản gốc
 * dùng cho Leaflet; chọn mức zoom sao cho không quá ~6×6 tile, tải song song, vẽ vào canvas.
 * Mất mạng/tile lỗi → trả `null` để cảnh ẩn nền êm (không báo lỗi, đúng yêu cầu bước 7.4).
 */

export interface NenVeTinh {
  canvas: HTMLCanvasElement;
  /** Khung địa lý của ảnh (đã gồm phần đệm tile), theo WGS84. */
  bounds: [[number, number], [number, number]];
}

/** Kinh độ → toạ độ x của tile ở mức zoom z. */
function lon2x(lon: number, z: number): number {
  return ((lon + 180) / 360) * 2 ** z;
}

/** Vĩ độ → toạ độ y của tile (gốc trên) ở mức zoom z. */
function lat2y(lat: number, z: number): number {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z;
}

/** Chọn mức zoom lớn nhất mà khung vẫn ≤ 6×6 tile. */
function chonZoom(bounds: [[number, number], [number, number]]): number {
  for (let z = 17; z >= 12; z -= 1) {
    const x0 = Math.floor(lon2x(bounds[0][1], z));
    const x1 = Math.floor(lon2x(bounds[1][1], z));
    const y0 = Math.floor(lat2y(bounds[1][0], z));
    const y1 = Math.floor(lat2y(bounds[0][0], z));
    if (x1 - x0 + 1 <= 6 && y1 - y0 + 1 <= 6) return z;
  }
  return 12;
}

function taiTile(url: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('tile lỗi'));
    im.src = url;
  });
}

/**
 * Tải và ghép nền ảnh vệ tinh cho khung `bounds` (lat/lng). Trả `null` khi lỗi mạng.
 * `url` dùng đúng mẫu của `content/webgis.json` (`{z}/{y}/{x}`).
 */
export async function taiNenVeTinh(
  url: string,
  bounds: [[number, number], [number, number]],
): Promise<NenVeTinh | null> {
  try {
    const z = chonZoom(bounds);
    const x0 = Math.floor(lon2x(bounds[0][1], z));
    const x1 = Math.floor(lon2x(bounds[1][1], z));
    const y0 = Math.floor(lat2y(bounds[1][0], z));
    const y1 = Math.floor(lat2y(bounds[0][0], z));
    const nx = x1 - x0 + 1;
    const ny = y1 - y0 + 1;
    const c = document.createElement('canvas');
    c.width = nx * 256;
    c.height = ny * 256;
    const g = c.getContext('2d');
    if (!g) return null;

    const viec: Array<Promise<void>> = [];
    for (let ty = y0; ty <= y1; ty += 1) {
      for (let tx = x0; tx <= x1; tx += 1) {
        const u = url.replace('{z}', String(z)).replace('{y}', String(ty)).replace('{x}', String(tx));
        viec.push(
          taiTile(u).then((im) => {
            g.drawImage(im, (tx - x0) * 256, (ty - y0) * 256);
          }),
        );
      }
    }
    await Promise.all(viec);

    /* Khung địa lý của vùng tile đã ghép (không phải khung yêu cầu). */
    const n = 2 ** z;
    const x2lon = (x: number) => (x / n) * 360 - 180;
    const y2lat = (y: number) => {
      const yy = 1 - (2 * y) / n;
      return (Math.atan(Math.sinh(Math.PI * yy)) * 180) / Math.PI;
    };
    const latBac = y2lat(y0);
    const latNam = y2lat(y1 + 1);
    const lonTay = x2lon(x0);
    const lonDong = x2lon(x1 + 1);
    return {
      canvas: c,
      bounds: [
        [latNam, lonTay],
        [latBac, lonDong],
      ],
    };
  } catch {
    return null;
  }
}
