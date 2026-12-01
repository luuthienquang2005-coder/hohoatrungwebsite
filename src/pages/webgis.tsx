/**
 * webgis.tsx — màn WebGIS (`#/webgis`).
 *
 * Giữ đúng phần nhìn thấy được của bản gốc (`mapTerrain()` — `reference/js/03-app-main.js` dòng 1673):
 * nền ảnh vệ tinh Esri (mặc định) / OpenStreetMap có ghi công; hai lớp phủ địa hình 2023
 * (ảnh màu, cao độ + đồng mức 5 m) có thanh độ đục; rê chuột đọc X/Y/Z theo VN-2000
 * (X = Northing, Y = Easting); bấm để mở popup; thước tỉ lệ; thông báo mất mạng.
 *
 * Nâng cấp (bước 7.2): đo dài, đo diện tích, trắc dọc, xuất GeoJSON.
 * Không có chuỗi tiếng Việt viết cứng — mọi nhãn lấy từ `content/`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContentMany } from '../content/useContentMany.ts';
import { dataUrl } from '../content/content-registry.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { TerrainClient } from '../workers/terrain-client.ts';
import { WebGisMap, type LopNen, type LopPhu } from '../viewers/webgis-map.ts';
import type { TerrainGrid, TerrainMeta } from '../engine/types.ts';
import type { WebgisT } from '@shared/webgis.ts';
import type { DiaHinhT } from '@shared/dia-hinh.ts';
import '../styles/webgis.css';

/** Khung bounds địa lý của một bộ địa hình (2 góc) — `null` nếu thiếu/sai hình dạng. */
function docBounds(b: ReadonlyArray<readonly [number, number] | undefined> | null | undefined): [[number, number], [number, number]] | null {
  if (!b || b.length !== 2) return null;
  const p = b[0];
  const q = b[1];
  if (!p || !q) return null;
  return [[p[0], p[1]], [q[0], q[1]]];
}

/** `2023.map.anh` → đường dẫn file trong `public/data`. */
function nguonAnh(dh: DiaHinhT, nguon: string): string | null {
  /* `nguon` dạng `2023.map.anh` → id bộ = phần đầu, khoá lớp = phần cuối. */
  const phan = nguon.split('.');
  const id = phan[0];
  const khoa = phan[phan.length - 1];
  const bo = dh.bo.find((b) => b.id === id);
  if (!bo?.map) return null;
  const o = khoa === 'anh' ? bo.map.anh : khoa === 'cao' ? bo.map.cao : null;
  return o ? o.duong_dan : null;
}

export default function WebGisPage() {
  const { data, loading, error } = useContentMany(['webgis', 'dia-hinh'] as const);
  if (loading) return <PageLoading />;
  if (error || !data) return <PageError error={error} />;
  const wg = data['webgis'] as WebgisT;
  const dh = data['dia-hinh'] as DiaHinhT;
  return <WebGisKhoi wg={wg} dh={dh} />;
}

function WebGisKhoi({ wg, dh }: { wg: WebgisT; dh: DiaHinhT }) {
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  const mapRef = useRef<WebGisMap | null>(null);
  const clientRef = useRef<TerrainClient | null>(null);
  const gridRef = useRef<TerrainGrid | null>(null);

  /* Chuỗi đọc toạ độ; rỗng = chưa rê chuột → hiện câu gợi ý một lần ở dòng nhãn. */
  const [doc, setDoc] = useState('');
  const [matMang, setMatMang] = useState(false);
  const [anKhung, setAnKhung] = useState(false);
  const [nen, setNen] = useState(wg.lop_nen.find((n) => n.mac_dinh)?.khoa ?? wg.lop_nen[0]?.khoa ?? '');
  const [phu, setPhu] = useState<Record<string, { bat: boolean; doDuc: number }>>(() => {
    const o: Record<string, { bat: boolean; doDuc: number }> = {};
    for (const p of wg.lop_phu) o[p.khoa] = { bat: p.bat, doDuc: p.do_duc };
    return o;
  });

  const bo2023 = useMemo(() => dh.bo.find((b) => b.id === '2023') ?? dh.bo[0], [dh.bo]);
  const khung2023 = useMemo(() => docBounds(bo2023?.bounds), [bo2023]);
  const tam2023 = useMemo<[number, number]>(
    () => (khung2023 ? [(khung2023[0][0] + khung2023[1][0]) / 2, (khung2023[0][1] + khung2023[1][1]) / 2] : [16.08, 108.05]),
    [khung2023],
  );

  const lopNen = useMemo<LopNen[]>(
    () => wg.lop_nen.map((n) => ({ khoa: n.khoa, nhan: n.nhan, url: n.url, max_zoom: n.max_zoom, ghi_cong: n.ghi_cong })),
    [wg.lop_nen],
  );
  const lopPhu = useMemo<LopPhu[]>(() => {
    const out: LopPhu[] = [];
    for (const p of wg.lop_phu) {
      const rel = nguonAnh(dh, p.nguon);
      const bo = dh.bo.find((b) => b.id === p.nguon.split('.')[0]);
      const b = docBounds(bo?.map?.bounds ?? null);
      if (!rel || !b) continue;
      out.push({ khoa: p.khoa, nhan: p.nhan, url: dataUrl(rel), bounds: b, do_duc: p.do_duc, bat: p.bat });
    }
    return out;
  }, [wg.lop_phu, dh]);

  /* Dựng bản đồ một lần. */
  useEffect(() => {
    const el = hostEl;
    if (!el || !bo2023) return;
    const m = new WebGisMap(el, {
      tam: tam2023,
      zoom: 15,
      lopNen,
      nenMacDinh: nen,
      lopPhu,
      ghiCong: wg.ghi_cong,
      matMang: wg.thong_bao_mat_mang,
      grid: gridRef.current,
      nhanKhongRo: wg.nhan.khong_ro,
      onDoc: (s) => setDoc(s),
      onMatMang: (b) => setMatMang(b),
    });
    mapRef.current = m;
    const t = window.setTimeout(() => m.invalidate(), 200);
    return () => {
      window.clearTimeout(t);
      // StrictMode dựng/ghỡ một lần: chỉ xoá tham chiếu khi nó còn trỏ map này,
      // để lần dựng thứ hai (đang là bản đang chạy) không bị xoá nhầm.
      if (mapRef.current === m) mapRef.current = null;
      m.dispose();
    };
    // Nhãn/lớp là bất biến trong phiên; đổi nền/lớp đi qua set* bên dưới.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostEl, bo2023, lopNen, lopPhu, wg, tam2023]);

  /* Nạp lưới DEM 2023 để đọc Z (nền tảng của bản gốc `decodeTerrain`). */
  useEffect(() => {
    if (!bo2023) return;
    const client = new TerrainClient();
    clientRef.current = client;
    const meta: TerrainMeta = {
      id: bo2023.id,
      ten: bo2023.ten,
      nx: bo2023.nx,
      ny: bo2023.ny,
      dx: bo2023.dx,
      E0: bo2023.E0,
      N0: bo2023.N0,
      wl_bay: bo2023.wl_bay,
      zmin: bo2023.zmin,
      zmax: bo2023.zmax,
      cao_trinh_tran: bo2023.cao_trinh_tran,
    };
    let huy = false;
    void (async () => {
      const [z, src, ho] = await Promise.all([
        fetch(dataUrl(bo2023.z.duong_dan)),
        fetch(dataUrl(bo2023.src.duong_dan)),
        fetch(dataUrl(bo2023.ho.duong_dan)),
      ]);
      if (!z.ok || !src.ok || !ho.ok) return;
      const [bz, bs, bh] = await Promise.all([z.arrayBuffer(), src.arrayBuffer(), ho.arrayBuffer()]);
      const res = await client.gui(
        {
          type: 'load-terrain',
          key: bo2023.id,
          meta,
          z: new Uint8Array(bz),
          src: new Uint8Array(bs),
          ho: new Uint8Array(bh),
          wantPayload: true,
          hsAz: 315,
          hsAlt: 45,
        },
        [bz, bs, bh],
      );
      if (huy || res?.type !== 'loaded') return;
      const p = res.payload;
      const grid: TerrainGrid = {
        nx: p.nx,
        ny: p.ny,
        dx: p.dx,
        E0: p.E0,
        N0: p.N0,
        Z: p.z,
        SRC: p.src,
        HO: p.ho,
      };
      gridRef.current = grid;
      mapRef.current?.setGrid(grid);
    })();
    return () => {
      huy = true;
      client.dispose();
      clientRef.current = null;
    };
  }, [bo2023]);

  useEffect(() => {
    mapRef.current?.setNen(nen);
  }, [nen]);

  const doiPhu = useCallback((khoa: string, bat: boolean) => {
    setPhu((s) => ({ ...s, [khoa]: { ...(s[khoa] ?? { doDuc: 100 }), bat } }));
  }, []);

  const doiDoDuc = useCallback((khoa: string, v: number) => {
    setPhu((s) => ({ ...s, [khoa]: { ...(s[khoa] ?? { bat: true }), doDuc: v } }));
  }, []);

  /* Đồng bộ trạng thái lớp phủ xuống bản đồ qua effect (không gọi trong handler):
     StrictMode dựng/ghỡ effect hai lần, cách này luôn áp lên instance đang sống. */
  useEffect(() => {
    const m = mapRef.current;
    if (!m) return;
    for (const p of lopPhu) {
      const s = phu[p.khoa];
      if (!s) continue;
      m.setLopPhu(p.khoa, s.bat);
      m.setDoDuc(p.khoa, s.doDuc);
    }
  }, [phu, lopPhu]);

  return (
    <div className="page wg">
      <div className="wg-body">
        <div className="wg-stage">
          <div ref={setHostEl} className="wg-map" role="region" aria-label={wg.tieu_de} />
          <div className="wg-read" aria-live="polite">
            {doc ? (
              <span className="wg-read-v" dangerouslySetInnerHTML={{ __html: doc }} />
            ) : (
              <span className="wg-read-l">{wg.nhan.doc_toa_do}</span>
            )}
          </div>
          {matMang && (
            <div className="wg-mang" role="status">
              {wg.thong_bao_mat_mang}
            </div>
          )}
          <p className="wg-crs">{wg.crs_band}</p>
        </div>

        <aside className="wg-panel" data-an={anKhung ? '1' : '0'} aria-label={wg.nhan.lop_du_lieu}>
          <div className="wg-panel-h">
            <b>{wg.nhan.lop_du_lieu}</b>
            <button
              type="button"
              className="btn sm"
              aria-expanded={!anKhung}
              onClick={() => setAnKhung((v) => !v)}
            >
              {anKhung ? '▸' : '▾'}
            </button>
          </div>
          {!anKhung && (
            <>
              <h3>{wg.nhan.nen_ban_do}</h3>
              <div className="seg wg-nen" role="group" aria-label={wg.nhan.nen_ban_do}>
                {wg.lop_nen.map((n) => (
                  <button
                    key={n.khoa}
                    type="button"
                    className={`btn sm${nen === n.khoa ? ' on' : ''}`}
                    aria-pressed={nen === n.khoa}
                    onClick={() => setNen(n.khoa)}
                  >
                    {n.nhan}
                  </button>
                ))}
              </div>

              <h3>{wg.nhan.lop_phu}</h3>
              <ul className="wg-lop">
                {lopPhu.map((p) => {
                  const s = phu[p.khoa] ?? { bat: p.bat, doDuc: p.do_duc };
                  return (
                    <li key={p.khoa}>
                      <label className="wg-ck">
                        <input type="checkbox" checked={s.bat} onChange={(e) => doiPhu(p.khoa, e.currentTarget.checked)} />
                        {p.nhan}
                      </label>
                      <div className="wg-duc">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={s.doDuc}
                          aria-label={`${p.nhan} — ${wg.nhan.do_duc}`}
                          onChange={(e) => doiDoDuc(p.khoa, Number(e.currentTarget.value))}
                        />
                        <span className="num">{s.doDuc}%</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="wg-cong">{wg.ghi_cong}</p>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
