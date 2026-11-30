/** MatCatKhung.tsx — khung nổi "Mặt cắt địa hình" (port phần CUT của `terrain3D()` bản gốc).
 *
 * Dữ liệu tuyến do worker trả (`MatCatDuLieu`); khung này chỉ giữ trạng thái giao diện:
 * kéo đầu khung / kéo đổi chiều cao / thu gọn / phóng to / zoom-pan biểu đồ / rê chuột
 * đồng bộ chấm trên địa hình / danh sách tuyến ẩn hiện / xuất CSV.
 *
 * Mọi nhãn lấy từ `content/dia-hinh.json → nhan.mat_cat`, không viết chuỗi tiếng Việt trong component.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronUp,
  Download,
  Maximize2,
  Minimize2,
  X,
} from 'lucide-react';
import type { MatCatNhanT } from '@shared/dia-hinh.ts';
import type { MatCatDuLieu, MatCatHinhHoc } from '../viewers/charts/mat-cat-dia-hinh.ts';
import { chiSoTaiMatCat, thuPhongMatCat, veMatCat } from '../viewers/charts/mat-cat-dia-hinh.ts';
import { useCanvas } from '../viewers/charts/canvas.ts';
import { dienMau } from '../engine/template.ts';
import { vn } from '../engine/format.ts';

export interface MatCatKhungProps {
  duLieu: MatCatDuLieu;
  nhan: MatCatNhanT;
  /** Khuôn toạ độ dùng chung với ô đọc điểm (`nhan.tip` của màn): `{v}` = số đã định dạng. */
  toaDo: { x: string; y: string };
  /** Mực nước đang xem (m). */
  wl: number;
  /** Có hiện dải nước trên mặt cắt không. */
  water: boolean;
  /** Sân khấu để giới hạn kéo khung (chiều cao tối đa). */
  host: HTMLElement | null;
  /** Rê chuột trên biểu đồ → chấm xanh trên địa hình. */
  onHover: (p: { E: number; N: number; z: number } | null) => void;
  onDong: () => void;
  onDoiChieu: () => void;
  onXuatCsv: () => void;
  /** Có mặt cắt mới (đổi A/B) → Reset zoom về toàn tuyến. */
  khoaDuLieu: string;
}

/** Điểm đang rê trên một tuyến, dùng cho tooltip và chấm 3D. */
interface DiemHover {
  k: number;
  E: number;
  N: number;
  px: number;
  /** Chiều rộng canvas lúc rê — dùng để kẹp tooltip mà không phải đọc ref trong lúc render. */
  w: number;
}

/** Nhớ khung nhìn đang phóng to để khôi phục sau khi thu nhỏ. */
interface DoCao {
  pin: number | null;
  nho: boolean;
  to: boolean;
  truocTo: number | null;
}

function daoSo(key: string, min: number, max: number): number | null {
  try {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n > 0 && n <= max ? Math.max(min, Math.min(max, n)) : null;
  } catch {
    return null;
  }
}

function luuSo(key: string, value: number): void {
  try {
    localStorage.setItem(key, String(Math.round(value)));
  } catch {
    /* phiên riêng: bỏ qua */
  }
}

export function MatCatKhung({
  duLieu,
  nhan,
  toaDo,
  wl,
  water,
  host,
  onHover,
  onDong,
  onDoiChieu,
  onXuatCsv,
  khoaDuLieu,
}: MatCatKhungProps) {
  const [anTuyen, setAnTuyen] = useState<Readonly<Record<string, boolean>>>({});
  const [V, setV] = useState({ V0: 0, V1: duLieu.n });
  const [hov, setHov] = useState<DiemHover | null>(null);
  const [keo, setKeo] = useState(false);
  const [hienTip, setHienTip] = useState(true);
  const [viTri, setViTri] = useState<CSSProperties | null>(null);
  const [docao, setDocao] = useState<DoCao>(() => {
    const pin = daoSo('dtCutH', 170, 4000);
    return { pin, nho: false, to: false, truocTo: null };
  });

  const hinhRef = useRef<MatCatHinhHoc | null>(null);
  const cvRef = useRef<HTMLCanvasElement | null>(null);
  const khungRef = useRef<HTMLDivElement | null>(null);
  const keoRef = useRef<{ x: number; V0: number; V1: number } | null>(null);
  const khoaTruoc = useRef('');

  const capNhatKhung = useCallback(
    (v: { V0: number; V1: number }) => {
      setV({ V0: Math.max(0, v.V0), V1: Math.min(duLieu.n, v.V1) });
    },
    [duLieu.n],
  );

  useEffect(() => {
    if (khoaTruoc.current === khoaDuLieu) return;
    khoaTruoc.current = khoaDuLieu;
    setV({ V0: 0, V1: duLieu.n });
    setHov(null);
    setHienTip(true);
  }, [khoaDuLieu, duLieu.n]);

  /** Đổi chiều cao: khớp `setH()` của bản gốc (kẹp [170, host.clientHeight-24]). */
  const datCao = (cao: number) => {
    const mx = Math.max(170, (host?.clientHeight ?? 600) - 24);
    const h = Math.max(170, Math.min(mx, cao));
    setDocao((s) => ({ ...s, pin: h, to: false }));
    luuSo('dtCutH', h);
  };

  const chieuCaoHien = (): number => {
    if (docao.to) return Math.max(170, (host?.clientHeight ?? 600) - 24);
    if (docao.pin != null) return docao.pin;
    return Math.max(170, (host?.clientHeight ?? 600) * 0.4);
  };

  const ve = useCanvas(
    (ctx, w, h) => {
      hinhRef.current = veMatCat(ctx, w, h, duLieu, {
        V0: V.V0,
        V1: V.V1,
        hide: anTuyen,
        water,
        wl,
        hov: hov?.k ?? -1,
        nhanA: nhan.dinh_a,
        nhanB: nhan.dinh_b,
      });
    },
    [duLieu, V.V0, V.V1, anTuyen, water, wl, hov?.k, nhan.dinh_a, nhan.dinh_b],
  );

  /** Gắn ref của useCanvas vào ref cục bộ (dùng cho wheel và hit-test). */
  useEffect(() => {
    cvRef.current = ve.current;
  }, [ve]);

  /* ---------- zoom bằng con lăn (cần trạng thái mới nhất → đọc qua ref) ---------- */
  const VRef = useRef(V);
  useEffect(() => {
    VRef.current = V;
  }, [V]);

  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const cuon = (e: WheelEvent) => {
      const h = hinhRef.current;
      if (!h) return;
      e.preventDefault();
      setHienTip(false);
      const r = cv.getBoundingClientRect();
      const v = VRef.current;
      capNhatKhung(thuPhongMatCat(e.clientX - r.left, h, v.V0, v.V1, duLieu.n, e.deltaY > 0));
    };
    cv.addEventListener('wheel', cuon, { passive: false });
    return () => cv.removeEventListener('wheel', cuon);
  }, [duLieu.n, ve, capNhatKhung]);

  const xuLyRê = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const h = hinhRef.current;
    const cv = cvRef.current;
    if (!h || !cv) return;
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left;
    if (keoRef.current && e.buttons) {
      const k = keoRef.current;
      const dk = ((k.x - px) / h.pw) * (k.V1 - k.V0);
      const w = k.V1 - k.V0;
      const v0 = Math.max(0, Math.min(duLieu.n - w, k.V0 + dk));
      capNhatKhung({ V0: v0, V1: v0 + w });
    }
    const idx = chiSoTaiMatCat(h, px, duLieu.n, V.V0, V.V1);
    if (idx < 0) {
      setHov(null);
      onHover(null);
      return;
    }
    const cur = duLieu.S.find((s) => s.cur);
    const zc = cur ? (cur.z[idx] as number) : NaN;
    const E = duLieu.A[0] + ((duLieu.B[0] - duLieu.A[0]) * idx) / duLieu.n;
    const N = duLieu.A[1] + ((duLieu.B[1] - duLieu.A[1]) * idx) / duLieu.n;
    setHov({ k: idx, E, N, px, w: cv.clientWidth });
    onHover(zc === zc ? { E, N, z: zc } : null);
  };

  const batDauKeo = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!hinhRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    keoRef.current = { x: e.clientX - e.currentTarget.getBoundingClientRect().left, V0: V.V0, V1: V.V1 };
    setKeo(true);
  };

  const ketThucKeo = () => {
    keoRef.current = null;
    setKeo(false);
  };

  /* ---------- kéo đầu khung / kéo tay nắm chiều cao ---------- */
  const batDauKeoDau = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button,input,label,a')) return;
    const kh = khungRef.current;
    const s = host;
    if (!kh || !s) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const hr = s.getBoundingClientRect();
    const pr = kh.getBoundingClientRect();
    const dx = e.clientX - pr.left;
    const dy = e.clientY - pr.top;
    const w = pr.width;
    const diChuyen = (ev: PointerEvent) => {
      const x = Math.max(0, Math.min(hr.width - w, ev.clientX - hr.left - dx));
      const y = Math.max(0, Math.min(hr.height - pr.height, ev.clientY - hr.top - dy));
      setViTri({ left: x, top: y, right: 'auto', bottom: 'auto', width: w });
    };
    const dung = () => {
      e.currentTarget.removeEventListener('pointermove', diChuyen);
      e.currentTarget.removeEventListener('pointerup', dung);
    };
    e.currentTarget.addEventListener('pointermove', diChuyen);
    e.currentTarget.addEventListener('pointerup', dung);
  };

  const datLaiViTri = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button,input,label,a')) return;
    setViTri(null);
  };

  const batDauKeoCao = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const h0 = chieuCaoHien();
    const diChuyen = (ev: PointerEvent) => datCao(h0 + (y0 - ev.clientY));
    const dung = () => {
      e.currentTarget.removeEventListener('pointermove', diChuyen);
      e.currentTarget.removeEventListener('pointerup', dung);
    };
    e.currentTarget.addEventListener('pointermove', diChuyen);
    e.currentTarget.addEventListener('pointerup', dung);
  };

  const chieuCaoStyle: CSSProperties | undefined = docao.nho
    ? undefined
    : { height: `${chieuCaoHien()}px`, minHeight: docao.to ? undefined : '170px' };

  const cacTuyen = [...duLieu.S].reverse();

  return (
    <div
      ref={khungRef}
      className="dh-cat"
      data-thu={docao.nho ? '1' : '0'}
      style={{ ...chieuCaoStyle, ...viTri }}
      role="region"
      aria-label={nhan.tieu_de}
    >
      <div className="dh-cat-grip" title={nhan.keo_cao} onPointerDown={batDauKeoCao} onDoubleClick={() => datCao((host?.clientHeight ?? 600) * 0.4)}>
        <i />
      </div>
      <div className="dh-cat-hd" title={nhan.keo_di} onPointerDown={batDauKeoDau} onDoubleClick={datLaiViTri}>
        <ChevronDown size={15} aria-hidden />
        <b>{nhan.tieu_de}</b>
        <span className="dh-cat-len">{dienMau(nhan.dai, { l: vn(duLieu.L, 1) })}</span>
        <span className="dh-cat-leg">
          {cacTuyen.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox"
                checked={!anTuyen[s.id]}
                onChange={() => setAnTuyen((m) => ({ ...m, [s.id]: !m[s.id] }))}
              />
              <i style={{ background: s.color }} />
              {s.ten}
              {s.cur ? ` ${nhan.dang_xem}` : ''}
            </label>
          ))}
          {water && (
            <span className="nuoc">
              <i /> {dienMau(nhan.muc_nuoc, { z: vn(wl) })}
            </span>
          )}
        </span>
        <span className="sp" />
        <button type="button" className="btn sm" title={nhan.doi_chieu} aria-label={nhan.doi_chieu} onClick={onDoiChieu}>
          <ArrowLeftRight size={14} aria-hidden />
        </button>
        <button type="button" className="btn sm" title={nhan.xuat_csv} aria-label={nhan.xuat_csv} onClick={onXuatCsv}>
          <Download size={14} aria-hidden />
        </button>
        <button
          type="button"
          className="btn sm"
          title={docao.to ? nhan.thu_nho : nhan.phong_to}
          aria-label={docao.to ? nhan.thu_nho : nhan.phong_to}
          onClick={() =>
            setDocao((s) => {
              if (s.to) return { ...s, to: false, pin: s.truocTo };
              return { ...s, truocTo: s.pin, to: true, nho: false };
            })
          }
        >
          {docao.to ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
        </button>
        <button
          type="button"
          className="btn sm"
          title={docao.nho ? nhan.phong_to : nhan.thu_gon}
          aria-label={docao.nho ? nhan.phong_to : nhan.thu_gon}
          onClick={() => setDocao((s) => ({ ...s, nho: !s.nho }))}
        >
          {docao.nho ? <ChevronUp size={14} aria-hidden /> : <ChevronDown size={14} aria-hidden />}
        </button>
        <button type="button" className="btn sm" title={nhan.dong} aria-label={nhan.dong} onClick={onDong}>
          <X size={14} aria-hidden />
        </button>
      </div>
      <div className="dh-cat-ab">
        <span>{dienMau(nhan.tu_a, { x: vn(duLieu.A[1]), y: vn(duLieu.A[0]) })}</span>
        <span>{dienMau(nhan.tu_b, { x: vn(duLieu.B[1]), y: vn(duLieu.B[0]) })}</span>
      </div>
      <div className="dh-cat-cv">
        <canvas
          ref={ve}
          role="img"
          aria-label={`${nhan.tieu_de}. ${dienMau(nhan.dai, { l: vn(duLieu.L, 1) })}`}
          className={keo ? 'dang-keo' : ''}
          onPointerMove={xuLyRê}
          onPointerDown={batDauKeo}
          onPointerUp={ketThucKeo}
          onPointerCancel={ketThucKeo}
          onPointerLeave={() => { setHov(null); onHover(null); keoRef.current = null; setKeo(false); }}
          onDoubleClick={() => capNhatKhung({ V0: 0, V1: duLieu.n })}
        />
        {hienTip && <div className="dh-cat-zoom">{nhan.cuon}</div>}
        {hov && (
          <div className="dh-cat-tip" style={{ left: Math.min(hov.px + 14, hov.w - 200), top: 8 }}>
            <div>{dienMau(nhan.cuc_ly, { d: vn((duLieu.L * hov.k) / duLieu.n, 1) })}</div>
            <div>{dienMau(toaDo.x, { v: vn(hov.N) })}</div>
            <div>{dienMau(toaDo.y, { v: vn(hov.E) })}</div>
            {cacTuyen
              .filter((s) => !anTuyen[s.id])
              .map((s) => {
                const z = s.z[hov.k] as number;
                return (
                  <div key={s.id}>
                    <i className="sw" style={{ background: s.color }} />
                    {dienMau(nhan.gia_tri, { ten: s.ten, z: z === z ? vn(z) : nhan.khong })}
                  </div>
                );
              })}
          </div>
        )}
      </div>
    </div>
  );
}
