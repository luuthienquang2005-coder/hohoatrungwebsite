/**
 * dia-hinh-3d.tsx — màn "Địa hình 3D" (hash cũ `#antoan`).
 *
 * Port `terrain3D()` của bản gốc (`reference/js/03-app-main.js` dòng 1055–1300): 4 bộ địa hình
 * (giữ camera khi cùng nhóm, đặt lại bước lưới khi đổi nhóm), thanh trượt mực nước 0–60 bước
 * 0,05 + nút "Lúc bay ≈ …", loang nước F/W, Ảnh màu/Cao độ, đồng mức, phóng đại đứng, bước lưới,
 * rê chuột X/Y/Z, ghim điểm, mặt cắt nhiều năm, nguồn dữ liệu, ghi chú D9, khung kéo/ẩn.
 *
 * Khác bản gốc (nâng cấp được phép): giải nén + loang nước trong Worker (cache trong bộ nhớ),
 * render theo yêu cầu với DPR ≤ 2, thời điểm trong day/góc nhìn đặt sẵn, chụp 4K, mực nước dùng
 * chung toàn site, bottom sheet trên điện thoại, gỡ sạch listener khi rời màn.
 *
 * Mọi nhãn lấy từ `content/dia-hinh.json`, `content/cong-trinh-3d.json` và `content/ui.json`.
 */
import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, ImageDown, Loader2, MapPin, Scissors, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import type { DiaHinhT, BoDiaHinhT } from '@shared/dia-hinh.ts';
import type { WebgisT } from '@shared/webgis.ts';
import type { CongTrinh3dT } from '@shared/cong-trinh-3d.ts';
import type { SiteT } from '@shared/site.ts';
import type { UiT } from '@shared/ui.ts';
import type { MatCatDuLieu } from '../viewers/charts/mat-cat-dia-hinh.ts';
import type { TerrainMeta } from '../engine/types.ts';
import type { EngineResponse, TerrainPayload } from '../workers/engine-service.ts';
import type {
  DiemDoc,
  DiemEN,
  KhungThamChieu,
  TodPreset,
  TrangThaiHienThi,
} from '../viewers/terrain-viewer.ts';
import { useApp } from '../app/app-ctx.ts';
import { dataUrl } from '../content/content-registry.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { MatCatKhung } from '../components/mat-cat-khung.tsx';
import { Minimap3D } from '../viewers/minimap-3d.tsx';
import { TerrainViewer } from '../viewers/terrain-viewer.ts';
import { TerrainClient } from '../workers/terrain-client.ts';
import { profileToCsv } from '../engine/terrain.ts';
import { vn } from '../engine/format.ts';
import { dienMau } from '../engine/template.ts';
import { KHOA, luu, useMucNuoc } from '../state/muc-nuoc.ts';
import { dangKyChup4k } from '../state/chup-anh.ts';
import '../styles/dia-hinh-3d.css';

/** Ánh sáng cố định của `terrain3D()` — mặc định để ảnh so với bản gốc khớp. */
const SANG_GOC = {
  hs: 0xffffff,
  hg: 0x8a8f80,
  hi: 1.6,
  sc: 0xffffff,
  si: 1.4,
  sp: [-1500, 1200, 2500] as const,
};

/** Khoá lưu kích thước khung điều khiển — nguyên văn `setupSplit()` của bản gốc. */
const KHUNG_RONG = 'dtPanelW';
const KHUNG_AN = 'dtPanelHid';

type QuaProfile = Extract<EngineResponse, { type: 'profile' }>;

interface KetQuaNuoc {
  F: number;
  W: number;
}

/** Đọc số đã lưu bằng `setupSplit()` (chỉ là tiện ích giao diện). */
function docKhung(rongMacDinh: number): { rong: number; an: boolean } {
  try {
    const r = Number(localStorage.getItem(KHUNG_RONG));
    return {
      rong: Number.isFinite(r) && r > 0 ? r : rongMacDinh,
      an: localStorage.getItem(KHUNG_AN) === '1',
    };
  } catch {
    return { rong: rongMacDinh, an: false };
  }
}

function luuKhung(rong: number, an: boolean): void {
  try {
    localStorage.setItem(KHUNG_RONG, String(Math.round(rong)));
    localStorage.setItem(KHUNG_AN, an ? '1' : '0');
  } catch {
    /* trình duyệt chặn lưu trữ: chỉ có hiệu lực trong phiên */
  }
}

/** Tải xuống một blob (ảnh 4K / CSV) rồi giải phóng URL. */
function taiXuong(blob: Blob, ten: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = ten;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export default function DiaHinh3D() {
  const { site, ui } = useApp();
  const { data, loading, error } = useContentMany(['dia-hinh', 'cong-trinh-3d', 'webgis'] as const);

  if (loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data) return <div className="page"><PageError error={error} /></div>;

  return <DiaHinhKhoi dh={data['dia-hinh']} cp={data['cong-trinh-3d']} wg={data['webgis']} site={site} ui={ui} />;
}

interface DiaHinhKhoiProps {
  dh: DiaHinhT;
  cp: CongTrinh3dT;
  wg: WebgisT;
  site: SiteT;
  ui: UiT;
}

function DiaHinhKhoi({ dh, cp, wg, site, ui }: DiaHinhKhoiProps) {
  const [params] = useSearchParams();
  const danhSach = dh.bo;
  const boMap = useMemo(() => new Map(danhSach.map((b) => [b.id, b])), [danhSach]);
  const boDau = useMemo(() => {
    const id = params.get('bo');
    return id && boMap.has(id) ? id : dh.mac_dinh;
  }, [params, boMap, dh.mac_dinh]);
  const bo0 = boMap.get(boDau);
  const gioiHan = dh.thanh_truot;

  /** URL `?z=` (từ màn Điều tiết) > mực nước đang xem > wl_bay của bộ > 36,5 như bản gốc. */
  const zDau = useMemo(() => {
    const raw = params.get('z');
    const q = raw == null ? NaN : Number(raw);
    if (Number.isFinite(q) && q >= gioiHan.min && q <= gioiHan.max) return q;
    const chung = useMucNuoc.getState().z;
    if (chung != null && chung >= gioiHan.min && chung <= gioiHan.max) return chung;
    return bo0?.wl_bay ?? 36.5;
    // Chỉ lấy lúc khởi tạo: các lần đổi sau do người dùng điều khiển.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [id, setId] = useState(boDau);
  const [z, setZ] = useState(zDau);
  const [col, setCol] = useState<'anh' | 'cao'>('anh');
  const [ctr, setCtr] = useState(5);
  const [ex, setEx] = useState(1);
  const [step, setStep] = useState(2);
  const [water, setWater] = useState(true);
  const [tod, setTod] = useState(() => {
    const q = params.get('tod');
    return q && cp.thoi_diem.some((t) => t.khoa === q) ? q : 'goc';
  });
  /** Góc nhìn đặt sẵn đang chọn — `?goc=` (kịch bản trình chiếu) đặt giá trị ban đầu. */
  const [gocNhin, setGocNhin] = useState(() => {
    const q = params.get('goc');
    return q && dh.goc_nhin.some((g) => g.id === q) ? q : '';
  });
  const [ketQua, setKetQua] = useState<KetQuaNuoc | null>(null);
  const [dangNap, setDangNap] = useState(true);
  const [dangLuoi, setDangLuoi] = useState(false);
  const [loiWebgl, setLoiWebgl] = useState(false);
  const [loiTai, setLoiTai] = useState('');
  const [sanSang, setSanSang] = useState(false);
  const [napXong, setNapXong] = useState(0);
  const [hover, setHover] = useState<(DiemDoc & { tipX: number; tipY: number }) | null>(null);
  const [pin, setPin] = useState<DiemDoc | null>(null);
  const [dangCat, setDangCat] = useState(false);
  const [catA, setCatA] = useState<DiemEN | null>(null);
  const [catB, setCatB] = useState<DiemEN | null>(null);
  const [matCat, setMatCat] = useState<MatCatDuLieu | null>(null);
  const [dangCatMau, setDangCatMau] = useState(false);

  const khoiKhung = useMemo(() => docKhung(310), []);
  const [rong, setRong] = useState(khoiKhung.rong);
  const [anKhung, setAnKhung] = useState(khoiKhung.an);
  const [sheet, setSheet] = useState(44);

  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  /** Tâm nhìn camera theo mét cục bộ, cập nhật để minimap bám theo. */
  const [cam, setCam] = useState<{ tgt: [number, number, number]; cam: [number, number, number] } | null>(null);
  const [hienMini, setHienMini] = useState(true);
  /** Bật nền ảnh vệ tinh trong cảnh 3D (cần mạng; mất mạng thì không có nền). */
  const [nenVeTinh, setNenVeTinh] = useState(false);
  const viewerRef = useRef<TerrainViewer | null>(null);
  const clientRef = useRef<TerrainClient | null>(null);
  const cacheRef = useRef(new Map<string, { p: Promise<TerrainPayload | null>; co: boolean }>());
  const nhomTruoc = useRef<string | null>(null);
  const keyDangXem = useRef('');
  const catARef = useRef<DiemEN | null>(null);
  const catBRef = useRef<DiemEN | null>(null);
  const soLuongNuoc = useRef(0);
  const cheDoCatRef = useRef(false);

  const bo = boMap.get(id) as BoDiaHinhT;
  const nhan = dh.nhan;
  const mauCat = nhan.mat_cat;

  /** Đổi năm: các reset trạng thái nằm ở handler để effect chỉ lo đồng bộ với worker. */
  const doiBo = (newId: string) => {
    if (newId === id) return;
    setDangNap(true);
    setKetQua(null);
    setPin(null);
    setHover(null);
    setMatCat(null);
    catARef.current = null;
    catBRef.current = null;
    setCatA(null);
    setCatB(null);
    setId(newId);
  };

  /** Trạng thái mới nhất cho các callback gắn vào viewer lúc khởi tạo. */
  const moiRef = useRef({ id, z, col, ctr, ex, step, water, catA, catB, cheDoCat: false });
  useEffect(() => {
    moiRef.current = { id, z, col, ctr, ex, step, water, catA, catB, cheDoCat: dangCat };
  });

  /* ---------- dữ liệu ---------- */

  /** Giải nén trong worker; cùng một bộ chỉ nạp một lần (cache trong bộ nhớ). */
  const napBo = useCallback(
    async (key: string, canPayload: boolean): Promise<TerrainPayload | null> => {
      const client = clientRef.current;
      const metaBo = boMap.get(key);
      if (!client || !metaBo) return null;
      const co = cacheRef.current.get(key);
      if (co && (co.co || !canPayload)) return co.p;
      const meta: TerrainMeta = {
        id: metaBo.id,
        ten: metaBo.ten,
        nx: metaBo.nx,
        ny: metaBo.ny,
        dx: metaBo.dx,
        E0: metaBo.E0,
        N0: metaBo.N0,
        wl_bay: metaBo.wl_bay,
        zmin: metaBo.zmin,
        zmax: metaBo.zmax,
        cao_trinh_tran: metaBo.cao_trinh_tran,
        nhom: metaBo.nhom,
      };
      const p = (async () => {
        try {
          const [rz, rs, rh] = await Promise.all([
            fetch(dataUrl(metaBo.z.duong_dan)),
            fetch(dataUrl(metaBo.src.duong_dan)),
            fetch(dataUrl(metaBo.ho.duong_dan)),
          ]);
          if (!rz.ok || !rs.ok || !rh.ok) throw new Error(`HTTP ${rz.status}/${rs.status}/${rh.status}`);
          const [bz, bs, bh] = await Promise.all([rz.arrayBuffer(), rs.arrayBuffer(), rh.arrayBuffer()]);
          const z = new Uint8Array(bz);
          const src = new Uint8Array(bs);
          const ho = new Uint8Array(bh);
          const res = await client.gui<EngineResponse>(
            {
              type: 'load-terrain',
              key,
              meta,
              z,
              src,
              ho,
              hsAz: dh.thang_mau.hillshade.azimuth_deg,
              hsAlt: dh.thang_mau.hillshade.altitude_deg,
              wantPayload: canPayload,
            },
            [bz, bs, bh],
          );
          if (!res) return null;
          if (res.type === 'error') {
            setLoiTai(res.message);
            return null;
          }
          return res.type === 'loaded' ? res.payload : null;
        } catch (err) {
          setLoiTai(String(err));
          return null;
        }
      })();
      cacheRef.current.set(key, { p, co: canPayload });
      return p;
    },
    [boMap, dh.thang_mau],
  );

  /** Loang nước: giữ F/W và texture mặt nước của ĐÚNG bộ đang xem. */
  const loangNuoc = useCallback(
    async (key: string, z0: number) => {
      const client = clientRef.current;
      const metaBo = boMap.get(key);
      if (!client || !metaBo) return;
      const so = ++soLuongNuoc.current;
      const res = await client.gui<EngineResponse>({
        type: 'flood',
        key,
        z0,
        caoTrinhTran: metaBo.cao_trinh_tran,
        wantMask: false,
        wantTex: true,
        stops: dh.thang_mau.WS_do_sau_nuoc,
      });
      if (res && res.type === 'error') setLoiTai(res.message);
      if (res?.type !== 'flooded' || so !== soLuongNuoc.current || keyDangXem.current !== key) return;
      setKetQua({ F: res.F_km2, W: res.W_tr_m3 });
      viewerRef.current?.capNhatNuoc(res.tex ?? null, res.z0, res.cells);
      setNapXong((n) => n + 1);
    },
    [boMap, dh.thang_mau.WS_do_sau_nuoc],
  );

  /* ---------- khởi tạo viewer (một lần) ---------- */

  const khung = useMemo<KhungThamChieu>(() => {
    const rf = danhSach[0] as BoDiaHinhT;
    return { E0: rf.E0, N0: rf.N0, nx: rf.nx, ny: rf.ny, dx: rf.dx };
  }, [danhSach]);
  const hy = useMemo(() => dh.thang_mau.HY_cao_do, [dh.thang_mau.HY_cao_do]);
  const todList = useMemo<TodPreset[]>(() => [...cp.thoi_diem], [cp.thoi_diem]);

  useEffect(() => {
    const host = hostEl;
    if (!host) return;
    const cache = cacheRef.current;
    const client = new TerrainClient();
    clientRef.current = client;
    let v: TerrainViewer | null = null;
    try {
      v = new TerrainViewer({
        host,
        khung,
        hy,
        waterStops: dh.thang_mau.WS_do_sau_nuoc,
        tod: todList,
        gocSang: SANG_GOC,
        onDo: (d) => {
          if (!d) {
            setHover(null);
            return;
          }
          const r = host.getBoundingClientRect();
          setHover({
            ...d,
            tipX: Math.max(2, Math.min(r.width - 150, d.clientX - r.left + 14)),
            tipY: Math.max(2, Math.min(r.height - 76, d.clientY - r.top + 14)),
          });
        },
        onGhim: (d) => setPin(d),
        onDiemCat: (p) => {
          const s = moiRef.current;
          if (!s.catA || s.catB) {
            catARef.current = p;
            catBRef.current = null;
            setCatA(p);
            setCatB(null);
            setDangCat(true);
            viewerRef.current?.datCat(p, null);
          } else {
            catBRef.current = p;
            setCatB(p);
            setDangCat(false);
            viewerRef.current?.datCat(s.catA, p);
          }
        },
        onLoiWebGL: () => setLoiWebgl(true),
      });
    } catch {
      v = null;
    }
    viewerRef.current = v;
    if (v) {
      v.setThoiDiem('goc');
      setSanSang(true);
    }
    return () => {
      v?.dispose();
      client.dispose();
      viewerRef.current = null;
      clientRef.current = null;
      cache.clear();
      setSanSang(false);
    };
  }, [hostEl, khung, hy, todList, dh.thang_mau.WS_do_sau_nuoc]);

  /* `?x=&y=` (VN-2000, từ nút "Xem điểm này trong 3D" ở WebGIS): ghim điểm + bay tới,
     chỉ chạy một lần khi cảnh đã sẵn sàng. */
  const daGhimParam = useRef(false);
  useEffect(() => {
    if (!sanSang || daGhimParam.current) return;
    const x = Number(params.get('x'));
    const y = Number(params.get('y'));
    if (!Number.isFinite(x) || !Number.isFinite(y) || !x || !y) return;
    const v = viewerRef.current;
    if (!v) return;
    const d = v.ghimTheoToaDo(x, y);
    if (d) {
      daGhimParam.current = true;
      setPin(d);
    }
  }, [sanSang, params]);

  /* Camera cho minimap: lấy mẫu 200 ms (OrbitControls phát `change`, không có vòng lặp riêng). */
  useEffect(() => {
    if (!hostEl) return;
    const id = window.setInterval(() => {
      const v = viewerRef.current;
      if (!v) return;
      const k = v.layCamera();
      setCam((c) => (c && c.tgt[0] === k.tgt[0] && c.tgt[1] === k.tgt[1] && c.cam[2] === k.cam[2] ? c : k));
    }, 200);
    return () => window.clearInterval(id);
  }, [hostEl]);

  /* Nền ảnh vệ tinh: chỉ tải khi người dùng bật (tránh tốn băng thông). */
  useEffect(() => {
    const v = viewerRef.current;
    if (!v || !nenVeTinh) return;
    const b = bo0?.bounds;
    const nen = wg.lop_nen.find((x) => x.mac_dinh) ?? wg.lop_nen[0];
    if (!b || b.length !== 2 || !nen) return;
    const p0 = b[0];
    const p1 = b[1];
    if (!p0 || !p1) return;
    v.napNenVeTinh(nen.url, [
      [p0[0], p0[1]],
      [p1[0], p1[1]],
    ]);
  }, [nenVeTinh, bo0, wg]);

  useEffect(() => {
    viewerRef.current?.setNenVeTinh(nenVeTinh);
  }, [nenVeTinh]);

  const tamMini = useMemo(() => {
    const rf = danhSach[0] as BoDiaHinhT;
    return { Ec: rf.E0 + ((rf.nx - 1) * rf.dx) / 2, Nc: rf.N0 - ((rf.ny - 1) * rf.dx) / 2 };
  }, [danhSach]);

  /* ---------- nạp bộ địa hình đang xem ---------- */

  useEffect(() => {
    if (!sanSang) return;
    let huy = false;
    keyDangXem.current = id;
    void napBo(id, true).then((payload) => {
      if (huy || !payload || !viewerRef.current) {
        if (!huy) setDangNap(false);
        return;
      }
      const metaBo = boMap.get(id) as BoDiaHinhT;
      const giu = nhomTruoc.current === metaBo.nhom;
      nhomTruoc.current = metaBo.nhom;
      const buoc = giu ? moiRef.current.step : 2;
      if (!giu) setStep(2);
      const tt: TrangThaiHienThi = {
        col: moiRef.current.col,
        ctr: moiRef.current.ctr,
        step: buoc,
        ex: moiRef.current.ex,
        wl: moiRef.current.z,
        water: moiRef.current.water,
      };
      viewerRef.current.napBo(
        {
          key: id,
          grid: {
            nx: payload.nx,
            ny: payload.ny,
            dx: payload.dx,
            E0: payload.E0,
            N0: payload.N0,
            Z: payload.z,
            SRC: payload.src,
            HO: payload.ho,
          },
          hs: payload.hs,
          seedZ: payload.seedZ,
          zmin: payload.zmin,
          zmax: payload.zmax,
          wlBay: metaBo.wl_bay,
          rgbUrl: dataUrl(metaBo.rgb.duong_dan),
        },
        tt,
        giu,
      );
      setDangNap(false);
      void loangNuoc(id, moiRef.current.z);
    });
    return () => {
      huy = true;
    };
  }, [id, sanSang, napBo, loangNuoc, boMap]);

  /* ---------- đổi mực nước: cập nhật ngay + loang sau 40 ms như bản gốc ---------- */

  useEffect(() => {
    viewerRef.current?.setWaterLevel(z);
    useMucNuoc.getState().setZ(z);
    luu(KHOA.z, z);
    if (!keyDangXem.current) return;
    const hen = window.setTimeout(() => void loangNuoc(keyDangXem.current, z), 40);
    return () => window.clearTimeout(hen);
  }, [z, loangNuoc]);

  useEffect(() => {
    viewerRef.current?.setWater(water);
  }, [water]);

  useEffect(() => {
    viewerRef.current?.setCol(col);
  }, [col]);

  useEffect(() => {
    viewerRef.current?.setCtr(ctr);
  }, [ctr]);

  useEffect(() => {
    viewerRef.current?.setEx(ex);
  }, [ex]);

  useEffect(() => {
    viewerRef.current?.setStep(step);
  }, [step]);

  useEffect(() => {
    viewerRef.current?.setThoiDiem(tod);
  }, [tod]);

  useEffect(() => {
    viewerRef.current?.setCheDoCat(dangCat);
    cheDoCatRef.current = dangCat;
  }, [dangCat]);

  useEffect(() => {
    viewerRef.current?.datCat(catA, catB);
  }, [catA, catB]);

  /* ---------- mặt cắt nhiều năm ---------- */

  const doiStep = (v: number) => {
    setStep(v);
    setDangLuoi(true);
    window.setTimeout(() => {
      viewerRef.current?.setStep(v);
      setDangLuoi(false);
    }, 20);
  };

  const xinMatCat = useCallback(
    async (a: DiemEN, b: DiemEN) => {
      const client = clientRef.current;
      if (!client) return;
      setDangCatMau(true);
      try {
        await Promise.all(danhSach.map((b2) => napBo(b2.id, false)));
        const res = await client.gui<QuaProfile>({
          type: 'profile',
          keys: danhSach.map((b2) => b2.id),
          current: moiRef.current.id,
          A: [a.E, a.N],
          B: [b.E, b.N],
          colors: dh.mau_tuyen_mat_cat,
        });
        if (res?.type !== 'profile') return;
        setMatCat({
          A: [a.E, a.N],
          B: [b.E, b.N],
          L: res.L,
          n: res.n,
          S: res.series,
          wet: res.wet,
        });
      } finally {
        setDangCatMau(false);
      }
    },
    [danhSach, napBo, dh.mau_tuyen_mat_cat],
  );

  /** Đủ hai điểm A–B là lấy mẫu mặt cắt ngay (bản gốc vẽ lại sau mỗi lần chọn điểm). */
  useEffect(() => {
    if (!catA || !catB) return;
    void xinMatCat(catA, catB);
  }, [catA, catB, xinMatCat]);

  /** Sau mỗi lần loang xong, tô lại dải nước trên mặt cắt (đúng nhịp 120 ms của bản gốc). */
  useEffect(() => {
    if (!napXong || !catA || !catB) return;
    const hen = window.setTimeout(() => void xinMatCat(catA, catB), 120);
    return () => window.clearTimeout(hen);
    // `napXong` tăng sau mỗi kết quả loang; A/B đổi thì tự lấy mẫu mới ở nơi gọi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [napXong]);

  const dongMatCat = useCallback(() => {
    setDangCat(false);
    setCatA(null);
    setCatB(null);
    catARef.current = null;
    catBRef.current = null;
    setMatCat(null);
    viewerRef.current?.datCat(null, null);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !cheDoCatRef.current) return;
      setDangCat(false);
      if (!catBRef.current) {
        catARef.current = null;
        setCatA(null);
        viewerRef.current?.datCat(null, null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const xuatCsv = useCallback(() => {
    if (!matCat) return;
    taiXuong(
      new Blob([profileToCsv(matCat.A, matCat.B, matCat.n, matCat.L, matCat.S)], { type: 'text/csv' }),
      `MatCat_${moiRef.current.id}.csv`,
    );
  }, [matCat]);

  const doiChieu = useCallback(() => {
    if (!catA || !catB) return;
    const a = { E: catB.E, N: catB.N };
    const b = { E: catA.E, N: catA.N };
    catARef.current = a;
    catBRef.current = b;
    setCatA(a);
    setCatB(b);
    viewerRef.current?.datCat(a, b);
  }, [catA, catB]);

  /* ---------- góc nhìn / chụp ảnh ---------- */

  const chonGocNhin = (value: string) => {
    setGocNhin(value);
    const g = dh.goc_nhin.find((x) => x.id === value);
    if (!g) return;
    if (g.kieu === 'mac_dinh') {
      viewerRef.current?.datCameraMacDinh();
      return;
    }
    const kb = boMap.get(g.bo);
    if (kb) viewerRef.current?.datCameraHopBao({ E0: kb.E0, N0: kb.N0, nx: kb.nx, ny: kb.ny, dx: kb.dx });
  };

  /* `?goc=` (kịch bản trình chiếu): đặt góc nhìn đặt sẵn một lần khi cảnh đã sẵn sàng. */
  const daGocParam = useRef(false);
  useEffect(() => {
    if (!sanSang || daGocParam.current) return;
    const goc = params.get('goc');
    if (!goc || !dh.goc_nhin.some((g) => g.id === goc)) return;
    daGocParam.current = true;
    const g = dh.goc_nhin.find((x) => x.id === goc);
    if (!g || !viewerRef.current) return;
    if (g.kieu === 'mac_dinh') {
      viewerRef.current.datCameraMacDinh();
      return;
    }
    const kb = boMap.get(g.bo);
    if (kb) viewerRef.current.datCameraHopBao({ E0: kb.E0, N0: kb.N0, nx: kb.nx, ny: kb.ny, dx: kb.dx });
  }, [sanSang, params, dh.goc_nhin, boMap]);

  const chup4k = async () => {
    const v = viewerRef.current;
    if (!v) return;
    const chuThich = [site.ten_en, bo.ten, `${nhan.muc_nuoc_ho} ${vn(z)} ${ui.chung.don_vi_m}`].join(' · ');
    const blob = await v.chup4k(chuThich);
    if (blob) taiXuong(blob, `HoaTrung-Twin_DiaHinh_${id}_${vn(z).replace(',', '-')}.png`);
  };

  /* Chế độ trình chiếu chụp ảnh cảnh: dùng đúng hàm 4K của cảnh đang mở (bước 9.4). */
  useEffect(
    () =>
      dangKyChup4k(async () => {
        const v = viewerRef.current;
        if (!v) return null;
        const chuThich = [site.ten_en, bo.ten, `${nhan.muc_nuoc_ho} ${vn(z)} ${ui.chung.don_vi_m}`].join(' · ');
        return v.chup4k(chuThich);
      }),
    [site.ten_en, bo.ten, nhan.muc_nuoc_ho, z, ui.chung.don_vi_m],
  );

  /* ---------- thanh chia / bottom sheet ---------- */

  useEffect(() => {
    luuKhung(rong, anKhung);
  }, [rong, anKhung]);

  const keoChia = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || window.innerWidth < 768) return;
    const bt = e.currentTarget;
    bt.setPointerCapture(e.pointerId);
    const batDau = e.clientX;
    const rongBanDau = rong;
    let daDi = false;
    const diChuyen = (ev: PointerEvent) => {
      const w = rongBanDau + (batDau - ev.clientX);
      if (Math.abs(w - rongBanDau) > 3) daDi = true;
      if (w < 120) {
        setAnKhung(true);
        return;
      }
      setAnKhung(false);
      setRong(Math.max(240, Math.min(Math.round(window.innerWidth * 0.6), w)));
    };
    const dung = () => {
      bt.removeEventListener('pointermove', diChuyen);
      bt.removeEventListener('pointerup', dung);
      if (!daDi) setAnKhung((x) => !x);
      bt.dataset.keo = '0';
    };
    bt.dataset.keo = '1';
    bt.addEventListener('pointermove', diChuyen);
    bt.addEventListener('pointerup', dung);
  };

  const keoGrip = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const y0 = e.clientY;
    const s0 = sheet;
    const diChuyen = (ev: PointerEvent) => {
      setSheet(Math.max(28, Math.min(78, s0 + ((y0 - ev.clientY) / window.innerHeight) * 100)));
    };
    const dung = () => {
      e.currentTarget.removeEventListener('pointermove', diChuyen);
      e.currentTarget.removeEventListener('pointerup', dung);
    };
    e.currentTarget.addEventListener('pointermove', diChuyen);
    e.currentTarget.addEventListener('pointerup', dung);
  };

  const tipViTri: CSSProperties = hover ? { left: hover.tipX, top: hover.tipY } : { left: 0, top: 0 };

  const nguonO = (src: number): string => {
    if (src === 0) return nhan.nguon_o.uav;
    if (src === 1) return nhan.nguon_o.do_sau;
    if (src === 2) return nhan.nguon_o.noi_suy;
    return nhan.nguon_o.khong;
  };

  const trangThaiCat = !dangCat ? '' : catA ? (catB ? '' : mauCat.chon_b) : mauCat.chon_a;

  return (
    <div className="page dh-trang">
      <div
        className="dh"
        data-an={anKhung ? '1' : '0'}
        style={{ '--dh-pw': `${rong}px`, '--dh-sheet': `${sheet}%` } as CSSProperties}
      >
        <div className="dh-stage" ref={setHostEl}>
          <div className="dh-tip" style={tipViTri} hidden={!hover || dangCat}>
            {hover && (
              <>
                <div>{dienMau(nhan.tip.x, { v: vn(hover.N) })}</div>
                <div>{dienMau(nhan.tip.y, { v: vn(hover.E) })}</div>
                <div>{dienMau(nhan.tip.z, { v: vn(hover.z) })}</div>
              </>
            )}
          </div>
          <div className="dh-hud">{nhan.hud}</div>
          {hienMini && cam && (
            <div className="dh-mini">
              <Minimap3D
                tgt={cam.tgt}
                cam={cam.cam}
                tam={tamMini}
                nenUrl={wg.lop_nen.find((n) => n.mac_dinh)?.url ?? wg.lop_nen[0]?.url ?? ''}
                ghiCong={wg.ghi_cong}
                nhanTruyCap={wg.nhan.ban_do_nho_mo_ta}
                onBayToi={(x, y) => viewerRef.current?.bayToiMatBang(x, y)}
              />
              <label className="dh-mini-ck">
                <input type="checkbox" checked={hienMini} onChange={(e) => setHienMini(e.currentTarget.checked)} />
                {wg.nhan.ban_do_nho}
              </label>
            </div>
          )}
          <p className="sr-only">
            {`${ui.a11y.canh_3d_mo_ta}: ${bo.ten}. ${nhan.muc_nuoc_ho} ${vn(z)} ${ui.chung.don_vi_m}.`}
          </p>
          {(dangNap || loiWebgl) && (
            <div className="dh-cho" role="status">
              <div className="dh-cho-in">
                {dangNap && !loiWebgl && <Loader2 size={18} className="spin" aria-hidden />}
                <span>{loiWebgl ? ui.trang_thai.thieu_webgl : ui.trang_thai.dang_giai_nen_dia_hinh}</span>
              </div>
            </div>
          )}
          {matCat && (
            <MatCatKhung
              duLieu={matCat}
              nhan={mauCat}
              toaDo={nhan.tip}
              wl={z}
              water={water}
              host={hostEl}
              onHover={(p) => viewerRef.current?.datDiemHover(p)}
              onDong={dongMatCat}
              onDoiChieu={doiChieu}
              onXuatCsv={xuatCsv}
              khoaDuLieu={`${matCat.A.join(',')}|${matCat.B.join(',')}`}
            />
          )}
        </div>

        <button
          type="button"
          className={`dh-split${anKhung ? ' on' : ''}`}
          title={anKhung ? nhan.hien_khung : nhan.an_khung}
          aria-label={anKhung ? nhan.hien_khung : nhan.an_khung}
          aria-pressed={anKhung}
          onPointerDown={keoChia}
          onDoubleClick={() => {
            setAnKhung(false);
            setRong(310);
          }}
        >
          <span className="dh-split-b" aria-hidden>
            {anKhung ? <ChevronLeft size={13} /> : <ChevronRight size={13} />}
          </span>
        </button>

        <KhungDh
          dh={dh}
          ui={ui}
          bo={bo}
          danhSach={danhSach}
          id={id}
          doiBo={doiBo}
          z={z}
          doiZ={setZ}
          wlBay={bo.wl_bay}
          ketQua={ketQua}
          col={col}
          doiCol={setCol}
          ctr={ctr}
          doiCtr={setCtr}
          ex={ex}
          doiEx={setEx}
          step={step}
          doiStep={doiStep}
          water={water}
          doiWater={setWater}
          nenVeTinh={nenVeTinh}
          doiNenVeTinh={setNenVeTinh}
          dangLuoi={dangLuoi}
          tod={tod}
          doiTod={setTod}
          todList={todList}
          gocNhin={gocNhin}
          doiGoc={chonGocNhin}
          gocList={dh.goc_nhin}
          chup4k={() => void chup4k()}
          pin={pin}
          nguonO={nguonO}
          dangCat={dangCat}
          coMatCat={!!matCat}
          trangThaiCat={trangThaiCat}
          batDauCat={() => {
            if (dangCat) {
              setDangCat(false);
              if (!catBRef.current) {
                catARef.current = null;
                setCatA(null);
                viewerRef.current?.datCat(null, null);
              }
            } else {
              setDangCat(true);
            }
          }}
          xoaCat={dongMatCat}
          dangCatMau={dangCatMau}
          loiTai={loiTai}
          keoGrip={keoGrip}
        />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Khung điều khiển (tách riêng để rê chuột trên 3D không render lại cả panel) */
/* -------------------------------------------------------------------------- */

interface KhungDhProps {
  dh: DiaHinhT;
  ui: UiT;
  bo: BoDiaHinhT;
  danhSach: readonly BoDiaHinhT[];
  id: string;
  doiBo: (id: string) => void;
  z: number;
  doiZ: (z: number) => void;
  wlBay: number | null;
  ketQua: KetQuaNuoc | null;
  col: 'anh' | 'cao';
  doiCol: (c: 'anh' | 'cao') => void;
  ctr: number;
  doiCtr: (n: number) => void;
  ex: number;
  doiEx: (n: number) => void;
  step: number;
  doiStep: (n: number) => void;
  water: boolean;
  doiWater: (v: boolean) => void;
  nenVeTinh: boolean;
  doiNenVeTinh: (v: boolean) => void;
  dangLuoi: boolean;
  tod: string;
  doiTod: (k: string) => void;
  todList: readonly TodPreset[];
  gocNhin: string;
  doiGoc: (id: string) => void;
  gocList: DiaHinhT['goc_nhin'];
  chup4k: () => void;
  pin: DiemDoc | null;
  nguonO: (src: number) => string;
  dangCat: boolean;
  coMatCat: boolean;
  trangThaiCat: string;
  batDauCat: () => void;
  xoaCat: () => void;
  dangCatMau: boolean;
  loiTai: string;
  keoGrip: (e: ReactPointerEvent<HTMLDivElement>) => void;
}

const KhungDh = memo(function KhungDh({
  dh,
  ui,
  bo,
  danhSach,
  id,
  doiBo,
  z,
  doiZ,
  wlBay,
  ketQua,
  col,
  doiCol,
  ctr,
  doiCtr,
  ex,
  doiEx,
  step,
  doiStep,
  water,
  doiWater,
  nenVeTinh,
  doiNenVeTinh,
  dangLuoi,
  tod,
  doiTod,
  todList,
  gocNhin,
  doiGoc,
  gocList,
  chup4k,
  pin,
  nguonO,
  dangCat,
  coMatCat,
  trangThaiCat,
  batDauCat,
  xoaCat,
  dangCatMau,
  loiTai,
  keoGrip,
}: KhungDhProps) {
  const n = dh.nhan;
  const p = n.mat_cat;
  const bac = [0, ...n.dong_muc_bac];
  const buocLe = bo.dx < 1 ? 1 : 0;
  const gioiHan = dh.thanh_truot;

  return (
    <aside className="dh-panel" aria-label={bo.ten}>
      <div className="dh-sheet-grip" onPointerDown={keoGrip} aria-hidden>
        <i />
      </div>

      <div className="seg dh-yr" role="group" aria-label={n.chon_bo}>
        {danhSach.map((b) => (
          <button
            key={b.id}
            type="button"
            className={`btn sm${b.id === id ? ' on' : ''}`}
            aria-pressed={b.id === id}
            onClick={() => doiBo(b.id)}
          >
            {b.ten}
          </button>
        ))}
      </div>

      <h2>{bo.ten}</h2>
      {loiTai && <p className="dh-ghi-chu" role="alert">{loiTai}</p>}

      <h3>{n.muc_nuoc_ho}</h3>
      <div className="dh-wl">
        <b>
          {vn(z)}
          <small>{ui.chung.don_vi_m}</small>
        </b>
        {wlBay != null && (
          <button
            type="button"
            className="btn sm"
            title={n.luc_bay_ghi_chu}
            onClick={() => doiZ(wlBay)}
          >
            {dienMau(n.luc_bay, { z: vn(wlBay) })}
          </button>
        )}
      </div>
      <input
        id="dhWz"
        className="dh-slider"
        type="range"
        min={gioiHan.min}
        max={gioiHan.max}
        step={gioiHan.step}
        value={z}
        aria-label={n.chon_muc_nuoc}
        onChange={(e) => doiZ(Number(e.currentTarget.value))}
      />
      <label className="dh-ck">
        <input type="checkbox" checked={water} onChange={(e) => doiWater(e.currentTarget.checked)} />
        {n.hien_mat_nuoc}
      </label>
      <label className="dh-ck">
        <input type="checkbox" checked={nenVeTinh} onChange={(e) => doiNenVeTinh(e.currentTarget.checked)} />
        {n.nen_ve_tinh}
      </label>

      <div className="dh-res">
        <div>
          <span className="l">{n.dien_tich}</span>
          <b>
            {ketQua ? vn(ketQua.F, 3) : '—'}
            <small>{ui.chung.don_vi_dien_tich}</small>
          </b>
        </div>
        <div>
          <span className="l">{n.dung_tich}</span>
          <b>
            {ketQua ? vn(ketQua.W, 2) : '—'}
            <small>{ui.chung.don_vi_the_tich}</small>
          </b>
        </div>
      </div>
      <p className="dh-ghi-chu">{dienMau(n.loang_nguon, { bo: bo.ten })}</p>

      <h3>{n.hien_thi}</h3>
      <div className="dh-f">
        <span className="lbl">{n.lop_mau}</span>
        <div className="seg dh-seg" role="group" aria-label={n.lop_mau}>
          <button type="button" className="btn sm" aria-pressed={col === 'anh'} onClick={() => doiCol('anh')}>
            {n.anh_mau}
          </button>
          <button type="button" className="btn sm" aria-pressed={col === 'cao'} onClick={() => doiCol('cao')}>
            {n.cao_do}
          </button>
        </div>
      </div>
      <div className="dh-f">
        <span className="lbl">{n.dong_muc}</span>
        <div className="seg dh-seg" role="group" aria-label={n.dong_muc}>
          {bac.map((v) => (
            <button key={v} type="button" className="btn sm" aria-pressed={ctr === v} onClick={() => doiCtr(v)}>
              {v === 0 ? n.dong_muc_tat : `${vn(v, 0)} ${ui.chung.don_vi_m}`}
            </button>
          ))}
        </div>
      </div>
      <label className="dh-f">
        <span className="dh-f-r">
          <span>{n.phong_dai_dung}</span>
          <b>{dienMau(n.phong_dai_gia_tri, { v: vn(ex, 1) })}</b>
        </span>
        <input
          className="dh-slider"
          type="range"
          min={1}
          max={4}
          step={0.5}
          value={ex}
          aria-label={n.phong_dai_dung}
          onChange={(e) => doiEx(Number(e.currentTarget.value))}
        />
      </label>
      <div className="dh-f">
        <span className="lbl">{n.do_chi_tiet_luoi}</span>
        <div className="seg dh-seg" role="group" aria-label={n.do_chi_tiet_luoi}>
          {[1, 2].map((v) => (
            <button key={v} type="button" className="btn sm" aria-pressed={step === v} onClick={() => doiStep(v)}>
              {dienMau(n.luoi_bac, { v: vn(bo.dx * v, buocLe) })}
            </button>
          ))}
        </div>
      </div>
      {dangLuoi && <p className="dh-ghi-chu" role="status">{n.dang_dung_luoi}</p>}

      <div className="dh-f">
        <span className="lbl">{n.thoi_diem}</span>
        <select
          className="dh-sel"
          value={tod}
          aria-label={n.chon_thoi_diem}
          onChange={(e) => doiTod(e.currentTarget.value)}
        >
          <option value="goc">{n.thoi_diem_goc}</option>
          {todList.map((t) => (
            <option key={t.khoa} value={t.khoa}>
              {t.nhan}
            </option>
          ))}
        </select>
      </div>
      <div className="dh-f">
        <span className="lbl">{n.goc_nhin}</span>
        <select
          className="dh-sel"
          value={gocNhin}
          aria-label={n.goc_nhin}
          onChange={(e) => doiGoc(e.currentTarget.value)}
        >
          {gocList.map((g) => (
            <option key={g.id} value={g.id}>
              {g.ten}
            </option>
          ))}
        </select>
      </div>
      <div className="dh-cta">
        <button type="button" className="btn sm" onClick={chup4k}>
          <ImageDown size={14} aria-hidden />
          {n.chup_4k}
        </button>
      </div>

      <h3>{n.mat_cat_dia_hinh}</h3>
      <div className="seg dh-seg" role="group" aria-label={n.mat_cat_dia_hinh}>
        <button type="button" className="btn sm" aria-pressed={dangCat} onClick={batDauCat}>
          <Scissors size={13} aria-hidden />
          {dangCat ? p.dang_chon : p.ve}
        </button>
        {coMatCat && (
          <button type="button" className="btn sm" onClick={xoaCat}>
            <Trash2 size={13} aria-hidden />
            {p.xoa}
          </button>
        )}
      </div>
      {(trangThaiCat || dangCatMau) && <p className="dh-ghi-chu" role="status">{dangCatMau ? ui.trang_thai.dang_chuan_bi : trangThaiCat}</p>}

      <h3>{n.diem_chon}</h3>
      {pin ? (
        <table className="dh-gim">
          <tbody>
            <tr><th>{n.pin.x}</th><td>{vn(pin.N)}</td></tr>
            <tr><th>{n.pin.y}</th><td>{vn(pin.E)}</td></tr>
            <tr>
              <th>{n.pin.z}</th>
              <td>{pin.z === pin.z ? <>{vn(pin.z)} {ui.chung.don_vi_m}</> : n.nguon_o.khong}</td>
            </tr>
            <tr><th>{n.pin.nguon}</th><td>{nguonO(pin.src)}</td></tr>
          </tbody>
        </table>
      ) : (
        <p className="dh-ghi-chu">{n.chon_diem}</p>
      )}
      {pin && (
        <Link className="btn sm dh-di-map" to={`/webgis?x=${pin.N.toFixed(2)}&y=${pin.E.toFixed(2)}`}>
          <MapPin size={14} aria-hidden />
          {n.mo_tren_ban_do}
        </Link>
      )}

      <p className="dh-ghi-chu">
        <span className="dh-the">{n.cao_trinh_tran}</span>
        {dienMau(n.giu_nuoc, { z: vn(bo.cao_trinh_tran) })}
      </p>
      <p className="dh-ghi-chu">{n.so_sanh_nguon}</p>

      <details className="dh-nguon">
        <summary>{n.nguon_du_lieu}</summary>
        <table>
          <tbody>
            {bo.nguon.map((s) => (
              <tr key={s.k}>
                <td>{s.k}</td>
                <td>
                  {s.f && <><b>{s.f}</b><br /></>}
                  {s.ghi}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </aside>
  );
});
