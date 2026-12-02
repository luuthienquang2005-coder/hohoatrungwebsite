/**
 * cong-trinh-3d.tsx — màn "Công trình 3D" (hash cũ `#ct3d`).
 *
 * Port `bim3D()` của bản gốc (`reference/js/03-app-main.js` dòng 1262–1750): tách hạng mục +
 * bay camera, ViewCube kiểu Revit, Sáng/Trưa/Chiều/Đêm, xoay tự động, mặt cắt công trình A→B
 * (worker), mực nước → F/W/Q, nước chảy qua tràn động, địa hình 2023, danh sách vật liệu,
 * bảng cấu kiện Revit + "Phóng tới", tooltip cấu kiện, Tham quan / Chụp ảnh 4K.
 *
 * Nâng cấp được phép: điểm nóng CSS2D cho 4 hạng mục (thẻ thông số lấy từ GTI), render theo
 * yêu cầu, mực nước dùng chung toàn site, bottom sheet trên điện thoại, gỡ sạch khi rời màn.
 *
 * Mọi nhãn lấy từ `content/cong-trinh-3d.json`; số liệu F/W lấy từ worker (loang DEM 2023),
 * Q lấy từ `buildSpillWater` (engine, m = 0,385 theo D2). Không có chuỗi tiếng Việt viết cứng.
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
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Eye,
  EyeOff,
  ImageDown,
  Loader2,
  Maximize2,
  Minimize2,
  Move3d,
  PanelTopClose,
  Play,
  Rotate3d,
  Scissors,
  Trash2,
  X,
} from 'lucide-react';
import type { CongTrinh3dT } from '@shared/cong-trinh-3d.ts';
import type { DiaHinhT, BoDiaHinhT } from '@shared/dia-hinh.ts';
import type { GioiThieuT } from '@shared/gioi-thieu.ts';
import type { WebgisT } from '@shared/webgis.ts';
import { Minimap3D } from '../viewers/minimap-3d.tsx';
import type { UiT } from '@shared/ui.ts';
import type { TerrainMeta } from '../engine/types.ts';
import type { EngineResponse, TerrainPayload } from '../workers/engine-service.ts';
import type { CauKienHover, DuLieuMatCat, TodBim } from '../viewers/bim-viewer.ts';
import { BimViewer } from '../viewers/bim-viewer.ts';
import type { EntityInfo, MaterialRow } from '../engine/bim.ts';
import { entityCountByGroup } from '../engine/bim.ts';
import { vn } from '../engine/format.ts';
import { dienMau } from '../engine/template.ts';
import { useApp } from '../app/app-ctx.ts';
import { dataUrl } from '../content/content-registry.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { TerrainClient } from '../workers/terrain-client.ts';
import { KHOA, luu, useMucNuoc } from '../state/muc-nuoc.ts';
import { dangKyChup4k } from '../state/chup-anh.ts';
import '../styles/cong-trinh-3d.css';

/** Khoá lưu kích thước khung điều khiển (tiện ích giao diện, như màn Địa hình 3D). */
const KHUNG_RONG = 'ctPanelW';
const KHUNG_AN = 'ctPanelHid';
const KHUNG_SHEET = 'ctPanelSheet';

type QuaCut = Extract<EngineResponse, { type: 'cut' }>;
type QuaBim = Extract<EngineResponse, { type: 'bim-loaded' }>;

interface KetQuaNuoc {
  F: number;
  W: number;
}

function docKhung(): { rong: number; an: boolean; sheet: number } {
  try {
    const r = Number(localStorage.getItem(KHUNG_RONG));
    const s = Number(localStorage.getItem(KHUNG_SHEET));
    return {
      rong: Number.isFinite(r) && r > 0 ? r : 320,
      an: localStorage.getItem(KHUNG_AN) === '1',
      sheet: Number.isFinite(s) && s >= 28 && s <= 78 ? s : 48,
    };
  } catch {
    return { rong: 320, an: false, sheet: 48 };
  }
}

function luuKhung(rong: number, an: boolean, sheet: number): void {
  try {
    localStorage.setItem(KHUNG_RONG, String(Math.round(rong)));
    localStorage.setItem(KHUNG_AN, an ? '1' : '0');
    localStorage.setItem(KHUNG_SHEET, String(Math.round(sheet)));
  } catch {
    /* trình duyệt chặn lưu trữ: chỉ có hiệu lực trong phiên */
  }
}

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

export default function CongTrinh3d() {
  const { ui } = useApp();
  const { data, loading, error } = useContentMany(['cong-trinh-3d', 'dia-hinh', 'gioi-thieu', 'webgis'] as const);

  if (loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data) return <div className="page"><PageError error={error} /></div>;

  return <CtKhoi ct={data['cong-trinh-3d']} dh={data['dia-hinh']} gt={data['gioi-thieu']} wg={data['webgis']} ui={ui} />;
}

interface CtKhoiProps {
  ct: CongTrinh3dT;
  dh: DiaHinhT;
  gt: GioiThieuT;
  wg: WebgisT;
  ui: UiT;
}

function CtKhoi({ ct, dh, gt, wg, ui }: CtKhoiProps) {
  const [params] = useSearchParams();
  const n = ct.nhan;
  const bim = ct.bim;
  const gioiHan = dh.thanh_truot;
  const boMap = useMemo(() => new Map(dh.bo.map((b) => [b.id, b])), [dh.bo]);
  /** Bối cảnh địa hình 2023 quanh công trình (như bản gốc `ctx()`). */
  const boNen = boMap.get('2023') ?? (dh.bo[0] as BoDiaHinhT);
  const todList = useMemo<TodBim[]>(() => ct.thoi_diem.map((t) => ({ ...t })), [ct.thoi_diem]);
  const nhanCat = useMemo(
    () => ({ ...n.mat_cat_ct, huong_tc: n.mat_cat_ct.huong_tc, huong_dd: n.mat_cat_ct.huong_dd }),
    [n.mat_cat_ct],
  );

  /** `?g=` (từ trang Giới thiệu) > `?z=` > mực nước dùng chung > 37,15 như màn Địa hình 3D. */
  const [nhom, setNhom] = useState(() => {
    const g = params.get('g');
    return g && bim.hang_muc.some((h) => h.g === g) ? g : '';
  });
  const [z, setZ] = useState(() => {
    const raw = params.get('z');
    const q = raw == null ? NaN : Number(raw);
    if (Number.isFinite(q) && q >= gioiHan.min && q <= gioiHan.max) return q;
    const chung = useMucNuoc.getState().z;
    if (chung != null && chung >= gioiHan.min && chung <= gioiHan.max) return chung;
    /* Mặc định của cảnh BIM trong bản gốc là `S.wl = 41,1` (MNDBT), không phải `wl_bay`. */
    return 41.1;
  });
  const [tod, setTod] = useState(() => {
    const q = params.get('tod');
    return q && ct.thoi_diem.some((t) => t.khoa === q) ? q : ct.thoi_diem_mac_dinh;
  });
  const [xoay, setXoay] = useState(false);
  const [thamQuan, setThamQuan] = useState(false);
  const [diemNongBat, setDiemNongBat] = useState(true);
  const [diaHinh, setDiaHinh] = useState(true);
  const [matNuoc, setMatNuoc] = useState(true);
  const [xoay360, setXoay360] = useState(false);
  /** Tốc độ quay 360° (bậc/giây) và góc hiện tại của camera quanh tâm hộp bao. */
  const [tocDo360, setTocDo360] = useState(12);
  const [gocQuay, setGocQuay] = useState({ phuongVi: 0, doCao: 30 });
  /** Hướng nhìn đang chọn (nút trong nhóm "Hướng nhìn"), nguyên văn `.on` của bản gốc. */
  const [huongDang, setHuongDang] = useState('3d');

  const [dangNap, setDangNap] = useState(true);
  const [loiWebgl, setLoiWebgl] = useState(false);
  const [loiTai, setLoiTai] = useState('');
  const [ketQua, setKetQua] = useState<KetQuaNuoc | null>(null);
  const [dongChay, setDongChay] = useState<{ Q: number; on: boolean }>({ Q: 0, on: false });

  const [vt, setVt] = useState<MaterialRow[]>([]);
  const [anVt, setAnVt] = useState<Record<string, boolean>>({});
  const [tong, setTong] = useState('');
  /** Địa hình 2023 đã vào worker (loang nước chỉ chạy được sau mốc này). */
  const [sanSangLoang, setSanSangLoang] = useState(false);
  /** Mô hình BIM đã dựng xong trong viewer (chú giải vật liệu + dòng tổng kết đọc lại). */
  const [moDaNap, setMoDaNap] = useState(false);

  const [chon, setChon] = useState(-1);
  const [thongTin, setThongTin] = useState<EntityInfo | null>(null);
  const [hover, setHover] = useState<CauKienHover | null>(null);

  const [dangCat, setDangCat] = useState(false);
  const [coA, setCoA] = useState(false);
  const [coCat, setCoCat] = useState(false);
  const [cat3d, setCat3d] = useState(false);
  const [dangCatMay, setDangCatMay] = useState(false);
  const [catThuNho, setCatThuNho] = useState(false);
  const [catTo, setCatTo] = useState(false);
  const [diemCat, setDiemCat] = useState<{ A: string; B: string; dai: string } | null>(null);

  const [theNong, setTheNong] = useState<{ g: string; ten: string } | null>(null);

  const khoi = useMemo(() => docKhung(), []);
  const [rong, setRong] = useState(khoi.rong);
  const [anKhung, setAnKhung] = useState(khoi.an);
  const [sheet, setSheet] = useState(khoi.sheet);

  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  const [camState, setCamState] = useState<{ tgt: [number, number, number]; cam: [number, number, number] } | null>(null);
  const [hienMini, setHienMini] = useState(true);
  const [vcEl, setVcEl] = useState<HTMLCanvasElement | null>(null);
  const [pnEl, setPnEl] = useState<HTMLDivElement | null>(null);
  const [catCvEl, setCatCvEl] = useState<HTMLCanvasElement | null>(null);
  const [catTipEl, setCatTipEl] = useState<HTMLDivElement | null>(null);

  const viewerRef = useRef<BimViewer | null>(null);
  const clientRef = useRef<TerrainClient | null>(null);
  const napRef = useRef<{ terrain: Promise<TerrainPayload | null> | null; bim: Promise<QuaBim | null> | null }>({
    terrain: null,
    bim: null,
  });
  const soLuongCat = useRef(0);
  const catDataRef = useRef<QuaCut['cut'] | null>(null);
  const moiRef = useRef({ nhom, z, diaHinh, matNuoc, cat3d, dangCat, coA });
  useEffect(() => {
    moiRef.current = { nhom, z, diaHinh, matNuoc, cat3d, dangCat, coA };
  });

  const soCauKien = useMemo(() => entityCountByGroup(bim.els), [bim.els]);
  /** Tâm khung cục bộ của BIM = gốc C (E, N) trong VN-2000. */
  const tamMini = useMemo(() => ({ Ec: bim.C[0], Nc: bim.C[1] }), [bim.C]);

  /* Camera cho minimap (mẫu 200 ms; camera bay vẫn cập nhật đều). */
  useEffect(() => {
    if (!hostEl) return;
    const id = window.setInterval(() => {
      const v = viewerRef.current;
      if (!v) return;
      const k = v.layCamera();
      setCamState((c) => (c && c.tgt[0] === k.tgt[0] && c.tgt[1] === k.tgt[1] && c.cam[2] === k.cam[2] ? c : k));
    }, 200);
    return () => window.clearInterval(id);
  }, [hostEl]);

  /* ---------------------------------------------------------------- */
  /* Nạp địa hình 2023 + mô hình BIM                                  */
  /* ---------------------------------------------------------------- */

  const napDiaHinh = useCallback(async (): Promise<TerrainPayload | null> => {
    const client = clientRef.current;
    if (!client) return null;
    const meta: TerrainMeta = {
      id: boNen.id,
      ten: boNen.ten,
      nx: boNen.nx,
      ny: boNen.ny,
      dx: boNen.dx,
      E0: boNen.E0,
      N0: boNen.N0,
      wl_bay: boNen.wl_bay,
      zmin: boNen.zmin,
      zmax: boNen.zmax,
      cao_trinh_tran: boNen.cao_trinh_tran,
      nhom: boNen.nhom,
    };
    try {
      const [rz, rs, rh] = await Promise.all([
        fetch(dataUrl(boNen.z.duong_dan)),
        fetch(dataUrl(boNen.src.duong_dan)),
        fetch(dataUrl(boNen.ho.duong_dan)),
      ]);
      if (!rz.ok || !rs.ok || !rh.ok) throw new Error(`HTTP ${rz.status}/${rs.status}/${rh.status}`);
      const [bz, bs, bh] = await Promise.all([rz.arrayBuffer(), rs.arrayBuffer(), rh.arrayBuffer()]);
      const res = await client.gui<EngineResponse>(
        {
          type: 'load-terrain',
          key: boNen.id,
          meta,
          z: new Uint8Array(bz),
          src: new Uint8Array(bs),
          ho: new Uint8Array(bh),
          hsAz: dh.thang_mau.hillshade.azimuth_deg,
          hsAlt: dh.thang_mau.hillshade.altitude_deg,
          wantPayload: true,
        },
        [bz, bs, bh],
      );
      if (res?.type === 'error') {
        setLoiTai(res.message);
        return null;
      }
      return res?.type === 'loaded' ? res.payload : null;
    } catch (err) {
      setLoiTai(String(err));
      return null;
    }
  }, [boNen, dh.thang_mau.hillshade]);

  const napBim = useCallback(async (): Promise<QuaBim | null> => {
    const client = clientRef.current;
    if (!client) return null;
    try {
      const [rb, re] = await Promise.all([fetch(dataUrl(bim.b64.duong_dan)), fetch(dataUrl(bim.eb64.duong_dan))]);
      if (!rb.ok || !re.ok) throw new Error(`HTTP ${rb.status}/${re.status}`);
      const [bb, be] = await Promise.all([rb.arrayBuffer(), re.arrayBuffer()]);
      const res = await client.gui<EngineResponse>(
        {
          type: 'load-bim',
          q: bim.q,
          cz: bim.C[2],
          meshes: bim.meshes.map((m) => ({ ...m, c: [m.c[0], m.c[1], m.c[2]] as [number, number, number] })),
          b64: new Uint8Array(bb),
          eb64: new Uint8Array(be),
          entityCount: bim.els.length,
        },
        [bb, be],
      );
      if (res?.type === 'error') {
        setLoiTai(res.message);
        return null;
      }
      return res?.type === 'bim-loaded' ? res : null;
    } catch (err) {
      setLoiTai(String(err));
      return null;
    }
  }, [bim]);

  /* ---------------------------------------------------------------- */
  /* Mặt cắt: gửi worker, nhận đoạn + địa hình + nước                 */
  /* ---------------------------------------------------------------- */

  const tinhCat = useCallback(async () => {
    const v = viewerRef.current;
    const client = clientRef.current;
    if (!v || !client) return;
    const d = v.capDiemCat;
    if (!d.A || !d.B) return;
    const so = ++soLuongCat.current;
    setDangCatMay(true);
    const res = await client.gui<QuaCut>({
      type: 'cut',
      A: [d.A[0], d.A[1], d.A[2]],
      B: [d.B[0], d.B[1], d.B[2]],
      flip: d.flip,
      solo: v.dangTach,
      terrainKey: boNen.id,
      wl: moiRef.current.z,
    });
    if (so !== soLuongCat.current) return;
    setDangCatMay(false);
    if (res?.type !== 'cut') return;
    catDataRef.current = res.cut;
    const du: DuLieuMatCat = {
      L: res.cut.L,
      t0: res.cut.t0,
      t1: res.cut.t1,
      A: res.cut.A,
      B: res.cut.B,
      ux: res.cut.ux,
      uy: res.cut.uy,
      polys: res.cut.polys.map((p) => ({ ...p })),
      ter: res.ter,
      env: res.env,
      water: res.water,
      hasDam: res.cut.hasDam,
      zmin: res.cut.zmin,
      zmax: res.cut.zmax,
      wl: moiRef.current.z,
      showT: moiRef.current.diaHinh,
    };
    v.datMatCat(du);
    setCoCat(true);
    const C = bim.C;
    const toa = (p: readonly [number, number, number]): string =>
      [
        dienMau(nhanCat.tu_a, { x: vn(p[1] + C[1]), y: vn(p[0] + C[0]), z: vn(p[2]) }),
        dienMau(nhanCat.tu_b, { x: vn(p[1] + C[1]), y: vn(p[0] + C[0]), z: vn(p[2]) }),
      ][0] as string;
    setDiemCat({
      A: toa(res.cut.A),
      B: toa(res.cut.B),
      dai: dienMau(nhanCat.dai, { l: vn(res.cut.L, 1) }),
    });
  }, [bim.C, boNen.id, nhanCat]);

  /* ---------------------------------------------------------------- */
  /* Khởi tạo viewer (một lần)                                        */
  /* ---------------------------------------------------------------- */

  const nhanNhom = useMemo<Record<string, string>>(() => {
    const m: Record<string, string> = { '': n.toan_bo };
    for (const h of bim.hang_muc) if (h.g) m[h.g] = h.ten;
    return m;
  }, [bim.hang_muc, n.toan_bo]);

  useEffect(() => {
    const host = hostEl;
    if (!host) return;
    const client = new TerrainClient();
    clientRef.current = client;
    let v: BimViewer | null = null;
    try {
      v = new BimViewer({
        host,
        meshes: bim.meshes,
        els: bim.els,
        C: [bim.C[0], bim.C[1], bim.C[2]],
        fov: ct.camera.fov,
        near: ct.camera.near,
        far: ct.camera.far,
        maxPolar: ct.camera.max_polar,
        tod: todList,
        flow: {
          st: ct.flow.st,
          nguong: ct.flow.nguong,
          z_nguong: ct.flow.z_nguong,
          B: ct.flow.B,
          m: ct.flow.m,
          mui_phun_goc: ct.flow.mui_phun_goc,
        },
        tenNhom: nhanNhom,
        hangMuc: bim.hang_muc,
        diemNong: ct.diem_nong.map((d) => ({ g: d.g, ten: d.ten })),
        toanBo: n.toan_bo,
        nCauKien: n.tour.n_cau_kien,
        waterStops: dh.thang_mau.WS_do_sau_nuoc,
        moc: { tuong: 45.6, dinh: 44.7 },
        viewCube: { bac: n.huong_bac, hint: n.vc_hint, lat: n.vc_lat },
        nhanCat,
        onHover: (h) => setHover(h),
        onChon: (e) => setChon(e),
        onDiemNong: (g) => {
          const the = gt.dau_moi.cards?.find((c) => c.g === g);
          if (the) setTheNong({ g, ten: the.ten });
        },
        onCheDoCat: (bat, co) => {
          setDangCat(bat);
          setCoA(co);
        },
        onLoiWebGL: () => setLoiWebgl(true),
      });
    } catch {
      v = null;
    }
    viewerRef.current = v;
    if (v) {
      v.datOnDiemCat(() => void tinhCat());
      /* Mũi tên lật trên ViewCube đổi hướng nhìn → đồng bộ nút trong nhóm "Hướng nhìn". */
      v.datOnHuongDoi((k) => setHuongDang(k ?? '3d'));
      /* 360° tự dừng khi người dùng chạm cảnh (CLAUDE.md §6.2) — tắt nút cho khớp. */
      v.datOnQuay360Dung(() => setXoay360(false));
    }
    const nap = napRef;
    return () => {
      v?.dispose();
      client.dispose();
      viewerRef.current = null;
      clientRef.current = null;
      nap.current.terrain = null;
      nap.current.bim = null;
    };
    // Chỉ khởi tạo một lần cho mỗi sân khấu: dữ liệu mô hình và nhãn là bất biến trong phiên.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hostEl]);

  /* Gắn canvas ViewCube + khung mặt cắt sau khi React dựng xong. */
  useEffect(() => {
    if (vcEl) viewerRef.current?.ganViewCube(vcEl);
  }, [vcEl, hostEl]);

  useEffect(() => {
    if (catCvEl && pnEl && catTipEl) {
      viewerRef.current?.ganMatCat(catCvEl, pnEl, catTipEl);
      viewerRef.current?.veMatCat();
    }
  }, [catCvEl, pnEl, catTipEl, hostEl, catThuNho]);

  /* ---------------------------------------------------------------- */
  /* Nạp dữ liệu nặng                                                 */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!hostEl) return;
    let huy = false;
    const nap = napRef.current;
    nap.terrain ??= napDiaHinh();
    nap.bim ??= napBim();
    void Promise.all([nap.terrain, nap.bim]).then(([ter, mo]) => {
      if (huy || !viewerRef.current) return;
      if (ter) {
        viewerRef.current.napBoiCanh({
          grid: { nx: ter.nx, ny: ter.ny, dx: ter.dx, E0: ter.E0, N0: ter.N0, Z: ter.z, SRC: ter.src, HO: ter.ho },
          rgbUrl: dataUrl(boNen.rgb.duong_dan),
          zmin: ter.zmin,
          wl: moiRef.current.z,
          mask: null,
          coNuoc: false,
        });
        setSanSangLoang(true);
      }
      if (mo) {
        viewerRef.current.napMoHinh(mo.vertices, mo.TE, mo.boxes);
        setMoDaNap(true);
        setDangNap(false);
      }
    });
    return () => {
      huy = true;
    };
  }, [hostEl, napDiaHinh, napBim, boNen]);

  /** Loang nước 2023 để có F/W + mask cho lớp nước và mặt cắt. */
  const loangNuoc = useCallback(
    async (z0: number) => {
      const client = clientRef.current;
      if (!client) return;
      const res = await client.gui<EngineResponse>({
        type: 'flood',
        key: boNen.id,
        z0,
        caoTrinhTran: boNen.cao_trinh_tran,
        wantMask: true,
        wantTex: false,
      });
      if (res?.type !== 'flooded') return;
      setKetQua({ F: res.F_km2, W: res.W_tr_m3 });
      const v = viewerRef.current;
      if (v) {
        v.capNhatBoiCanh({
          grid: { nx: boNen.nx, ny: boNen.ny, dx: boNen.dx, E0: boNen.E0, N0: boNen.N0, Z: new Float32Array(0), SRC: new Uint8Array(0), HO: new Uint8Array(0) },
          rgbUrl: null,
          zmin: boNen.zmin,
          wl: z0,
          mask: res.mask ?? null,
          coNuoc: res.cells > 0,
        });
        v.setMatNuoc(moiRef.current.matNuoc);
        v.setDiaHinh(moiRef.current.diaHinh);
        v.capNhatDongChay();
        setDongChay({ Q: v.luuLuongTran, on: v.tranCoNuoc });
      }
    },
    [boNen],
  );

  /* ---------------------------------------------------------------- */
  /* Đồng bộ trạng thái → viewer                                      */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    const v = viewerRef.current;
    v?.setSolo(nhom);
    setVt(v ? v.danhSachVatLieu() : []);
    setTong(v ? v.tongKet() : '');
  }, [nhom, hostEl, moDaNap]);

  useEffect(() => {
    viewerRef.current?.setTod(tod);
  }, [tod]);

  useEffect(() => {
    viewerRef.current?.setXoay(xoay);
  }, [xoay]);

  useEffect(() => {
    viewerRef.current?.setDiemNong(diemNongBat);
  }, [diemNongBat]);

  useEffect(() => {
    viewerRef.current?.setDiaHinh(diaHinh);
    if (catDataRef.current) void tinhCat();
    // `tinhCat` đọc cờ mới qua `moiRef`; chỉ cần chạy khi công tắc đổi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [diaHinh]);

  useEffect(() => {
    viewerRef.current?.setMatNuoc(matNuoc);
  }, [matNuoc]);

  useEffect(() => {
    if (!hostEl) return;
    useMucNuoc.getState().setZ(z);
    luu(KHOA.z, z);
    viewerRef.current?.capNhatDongChay();
    const v = viewerRef.current;
    if (v) setDongChay({ Q: v.luuLuongTran, on: v.tranCoNuoc });
    if (!catDataRef.current) return;
    const hen = window.setTimeout(() => void tinhCat(), 120);
    return () => window.clearTimeout(hen);
  }, [z, hostEl, tinhCat]);

  useEffect(() => {
    // Worker chỉ loang được sau khi đã nạp địa hình 2023 (lần chạy đầu `loangNuoc` sẽ lỗi
    // "Chưa nạp địa hình" và để F/W trống vĩnh viễn).
    if (!hostEl || !sanSangLoang) return;
    const hen = window.setTimeout(() => void loangNuoc(z), 40);
    return () => window.clearTimeout(hen);
  }, [z, hostEl, loangNuoc, sanSangLoang]);

  useEffect(() => {
    viewerRef.current?.setCat3d(cat3d);
    if (catDataRef.current) void tinhCat();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cat3d]);

  useEffect(() => {
    const v = viewerRef.current;
    v?.chonCauKien(chon);
    setThongTin(chon >= 0 ? v?.thongTinCauKien(chon) ?? null : null);
  }, [chon, hostEl]);

  useEffect(() => {
    luuKhung(rong, anKhung, sheet);
  }, [rong, anKhung, sheet]);

  /* ---------------------------------------------------------------- */
  /* Hành vi                                                          */
  /* ---------------------------------------------------------------- */

  const doiNhom = (g: string) => {
    setNhom(g);
    setChon(-1);
    setCoCat(false);
    setDiemCat(null);
    setCatThuNho(false);
    catDataRef.current = null;
    viewerRef.current?.xoaMatCat();
  };

  const batDauCat = () => {
    if (dangCat) {
      viewerRef.current?.setCheDoCat(false);
      if (!coA) viewerRef.current?.xoaMatCat();
      return;
    }
    viewerRef.current?.xoaMatCat();
    catDataRef.current = null;
    setCoCat(false);
    setDiemCat(null);
    viewerRef.current?.setCheDoCat(true);
  };

  const xoaCat = () => {
    viewerRef.current?.setCheDoCat(false);
    viewerRef.current?.xoaMatCat();
    catDataRef.current = null;
    setCoCat(false);
    setDiemCat(null);
    setCat3d(false);
    setDangCat(false);
    setCoA(false);
  };

  const doiChieu = () => {
    viewerRef.current?.doiChieuCat();
    void tinhCat();
  };

  const xuatPng = () => {
    const url = viewerRef.current?.xuatPngMatCat();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `MatCat_CongTrinh_${vn(z).replace(',', '-')}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const chup4k = async () => {
    const v = viewerRef.current;
    if (!v) return;
    const blob = await v.chup4k();
    if (blob) taiXuong(blob, `HoaTrung-Twin_CongTrinh_${tod}_${vn(z).replace(',', '-')}.png`);
  };

  /* Chế độ trình chiếu chụp ảnh cảnh: dùng đúng hàm 4K của cảnh BIM (bước 9.4). */
  useEffect(
    () =>
      dangKyChup4k(async () => viewerRef.current?.chup4k() ?? null),
    [],
  );

  const batThamQuan = () => {
    const v = viewerRef.current;
    if (!v) return;
    if (v.dangThamQuan) {
      v.dungThamQuan();
      setThamQuan(false);
      setNhom(v.dangTach);
      setXoay(false);
      return;
    }
    v.batDauThamQuan();
    setThamQuan(true);
    setXoay(true);
  };

  const doiVatLieu = (row: MaterialRow) => {
    const moi = anVt[row.key] === true;
    setAnVt((s) => ({ ...s, [row.key]: !moi }));
    viewerRef.current?.setVatLieu(row.key, !moi);
  };

  const phongToi = () => {
    if (chon < 0) return;
    viewerRef.current?.phongToi(chon);
  };

  const chonHuong = (khoa: string) => {
    setHuongDang(khoa);
    if (khoa === '3d') viewerRef.current?.veMacDinh();
    else viewerRef.current?.nhinTheo(khoa);
  };

  /**
   * Xem 360° (CLAUDE.md §6.2): quay quanh tâm hộp bao hạng mục đang chọn.
   * Tốc độ chỉnh bằng `tocDo360` (bậc/giây); chạm/kéo cảnh hoặc tách hạng mục khác thì dừng.
   */
  const quay360 = () => {
    const v = viewerRef.current;
    if (!v) return;
    if (xoay360) {
      v.setQuay360(false);
      setXoay360(false);
      syncGoc();
      return;
    }
    v.setQuay360(true, tocDo360);
    setXoay360(true);
    syncGoc();
  };

  /** Đọc lại góc phương vị/độ cao từ viewer (gọi sau mỗi lần đổi trạng thái hoặc trong lúc kéo). */
  const syncGoc = () => {
    const v = viewerRef.current;
    if (!v) return;
    const g = v.gocQuay();
    setGocQuay({ phuongVi: Math.round(g.phuongVi), doCao: Math.round(g.doCao) });
  };

  const datGoc = (phuongVi: number, doCao: number) => {
    viewerRef.current?.datGocQuay(phuongVi, doCao);
    setGocQuay({ phuongVi: Math.round(phuongVi), doCao: Math.round(doCao) });
  };

  const doiTocDo = (v: number) => {
    setTocDo360(v);
    if (xoay360) viewerRef.current?.setTocDoQuay(v);
  };

  /* Trong lúc quay, cập nhật thanh phương vị/độ cao theo camera thật (100 ms một lần). */
  useEffect(() => {
    if (!xoay360) return;
    const id = window.setInterval(() => {
      const v = viewerRef.current;
      if (!v) return;
      const g = v.gocQuay();
      setGocQuay({ phuongVi: Math.round(g.phuongVi), doCao: Math.round(g.doCao) });
    }, 100);
    return () => window.clearInterval(id);
  }, [xoay360]);

  /* ---------- thanh chia / bottom sheet ---------- */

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
      setRong(Math.max(250, Math.min(Math.round(window.innerWidth * 0.6), w)));
    };
    const dung = () => {
      bt.removeEventListener('pointermove', diChuyen);
      bt.removeEventListener('pointerup', dung);
      if (!daDi) setAnKhung((x) => !x);
    };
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

  /* ---------- dữ liệu hiển thị ---------- */

  const theNongDay = theNong ? gt.dau_moi.cards?.find((c) => c.g === theNong.g) : null;
  const tongCauKien = bim.els.length;

  const tip = hover
    ? {
        left: Math.max(2, hover.x),
        top: Math.max(2, hover.y),
        ten: bim.els[hover.e]?.[4] ?? '',
        vatLieu: dienMau(n.tip.nhom, { nhom: nhanNhom[hover.g] ?? hover.g, vat_lieu: hover.mat }),
      }
    : null;

  return (
    <div className="page ct-trang">
      <div
        className="ct"
        data-an={anKhung ? '1' : '0'}
        style={{ '--ct-pw': `${rong}px`, '--ct-sheet': `${sheet}%` } as CSSProperties}
      >
        <div className="ct-stage" ref={setHostEl}>
          {tip && hover && (
            <div className="ct-tip" style={{ left: tip.left, top: tip.top }} role="status">
              <b>{tip.ten}</b>
              <div>{tip.vatLieu}</div>
              <div>{dienMau(n.tip.x, { v: vn(hover.p[1] + bim.C[1]) })}</div>
              <div>{dienMau(n.tip.y, { v: vn(hover.p[0] + bim.C[0]) })}</div>
              <div>{dienMau(n.tip.z, { v: vn(hover.p[2]) })}</div>
            </div>
          )}

          <div className="ct-vc">
            <canvas ref={setVcEl} className="ct-vc-cv" width={140} height={140} aria-hidden />
            <button type="button" className="ct-vc-3d" title={n.ve_3d} aria-label={n.ve_3d} onClick={() => chonHuong('3d')}>
              3D
            </button>
          </div>

          <div className="ct-hud">{n.hud}</div>
          {hienMini && camState && (
            <div className="ct-mini">
              <Minimap3D
                tgt={camState.tgt}
                cam={camState.cam}
                tam={tamMini}
                nenUrl={wg.lop_nen.find((x) => x.mac_dinh)?.url ?? wg.lop_nen[0]?.url ?? ''}
                ghiCong={wg.ghi_cong}
                nhanTruyCap={wg.nhan.ban_do_nho_mo_ta}
                onBayToi={(x, y) => viewerRef.current?.bayToiMatBang(x, y)}
              />
              <label className="ct-mini-ck">
                <input type="checkbox" checked={hienMini} onChange={(e) => setHienMini(e.currentTarget.checked)} />
                {wg.nhan.ban_do_nho}
              </label>
            </div>
          )}
          <p className="sr-only">
            {`${ui.a11y.canh_3d_mo_ta}: ${nhanNhom[nhom] ?? n.toan_bo}. ${n.muc_nuoc_ho} ${vn(z)} ${ui.chung.don_vi_m}.`}
          </p>

          {(dangNap || loiWebgl) && (
            <div className="ct-cho" role="status">
              <div className="ct-cho-in">
                {dangNap && !loiWebgl && <Loader2 size={18} className="spin" aria-hidden />}
                <span>{loiWebgl ? ui.trang_thai.thieu_webgl : ui.trang_thai.dang_giai_nen_mo_hinh}</span>
              </div>
            </div>
          )}

          {theNong && theNongDay && (
            <div className="ct-the-nong" role="dialog" aria-label={n.diem_nong_the}>
              <div className="ct-the-nong-h">
                <b>{theNong.ten}</b>
                <button type="button" className="btn ic" onClick={() => setTheNong(null)} aria-label={n.mat_cat_ct.dong}>
                  <X size={14} aria-hidden />
                </button>
              </div>
              <p className="ct-the-nong-phu">{theNongDay.phu}</p>
              <table className="ct-the-nong-b">
                <tbody>
                  {theNongDay.rows.map((r) => (
                    <tr key={r[0]}>
                      <th>{r[0]}</th>
                      <td>{r[1]}</td>
                      <td>{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="ct-the-nong-n">{dienMau(n.tour.n_cau_kien, { n: soCauKien[theNong.g] ?? 0 })}</p>
            </div>
          )}

          {coCat && (
            <div
              ref={setPnEl}
              className="ct-catpn"
              data-nho={catThuNho ? '1' : '0'}
              data-to={catTo ? '1' : '0'}
            >
              <div className="ct-catpn-h">
                <b>{n.mat_cat_ct.tieu_de}</b>
                <div className="ct-catpn-btns">
                  <button
                    type="button"
                    className="btn ic"
                    title={catTo ? n.mat_cat_ct.thu_nho : n.mat_cat_ct.phong_to}
                    aria-label={catTo ? n.mat_cat_ct.thu_nho : n.mat_cat_ct.phong_to}
                    onClick={() => setCatTo((v) => !v)}
                  >
                    {catTo ? <Minimize2 size={14} aria-hidden /> : <Maximize2 size={14} aria-hidden />}
                  </button>
                  <button
                    type="button"
                    className="btn ic"
                    title={catThuNho ? n.mat_cat_ct.keo_cao : n.mat_cat_ct.thu_gon}
                    aria-label={catThuNho ? n.mat_cat_ct.keo_cao : n.mat_cat_ct.thu_gon}
                    aria-pressed={catThuNho}
                    onClick={() => setCatThuNho((v) => !v)}
                  >
                    <PanelTopClose size={14} aria-hidden />
                  </button>
                  <button type="button" className="btn ic" title={n.mat_cat_ct.dong} aria-label={n.mat_cat_ct.dong} onClick={xoaCat}>
                    <X size={14} aria-hidden />
                  </button>
                </div>
              </div>
              {diemCat && (
                <div className="ct-catpn-toa">
                  <span>{diemCat.A}</span>
                  <span>{diemCat.B}</span>
                  <span>{diemCat.dai}</span>
                </div>
              )}
              <div className="ct-catpn-tk">
                <button type="button" className="btn sm" onClick={doiChieu}>
                  <Rotate3d size={13} aria-hidden />
                  {n.mat_cat_ct.doi_chieu}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  aria-pressed={cat3d}
                  onClick={() => setCat3d((v) => !v)}
                >
                  <Move3d size={13} aria-hidden />
                  {n.mat_cat_ct.cat_3d}
                </button>
                <button type="button" className="btn sm" onClick={xuatPng}>
                  <ImageDown size={13} aria-hidden />
                  {n.mat_cat_ct.xuat_png}
                </button>
              </div>
              <div className="ct-catpn-body">
                <canvas ref={setCatCvEl} className="ct-catpn-cv" />
                <div ref={setCatTipEl} className="ct-catpn-tip" hidden />
              </div>
              <p className="ct-catpn-ghi">{n.mat_cat_ct.cuon}</p>
            </div>
          )}

          {dangCatMay && (
            <div className="ct-catpn-dang" role="status">
              <Loader2 size={13} className="spin" aria-hidden />
              {ui.trang_thai.dang_chuan_bi}
            </div>
          )}
        </div>

        <button
          type="button"
          className={`ct-split${anKhung ? ' on' : ''}`}
          title={anKhung ? dh.nhan.hien_khung : dh.nhan.an_khung}
          aria-label={anKhung ? dh.nhan.hien_khung : dh.nhan.an_khung}
          aria-pressed={anKhung}
          onPointerDown={keoChia}
          onDoubleClick={() => {
            setAnKhung(false);
            setRong(320);
          }}
        >
          <span className="ct-split-b" aria-hidden>
            {anKhung ? <ChevronLeft size={13} /> : <ChevronRight size={13} />}
          </span>
        </button>

        <KhungCt
          ct={ct}
          ui={ui}
          nhom={nhom}
          doiNhom={doiNhom}
          soCauKien={soCauKien}
          tong={tong}
          tongCauKien={tongCauKien}
          z={z}
          doiZ={setZ}
          gioiHan={gioiHan}
          ketQua={ketQua}
          dongChay={dongChay}
          matNuoc={matNuoc}
          doiMatNuoc={setMatNuoc}
          diaHinh={diaHinh}
          doiDiaHinh={setDiaHinh}
          tod={tod}
          doiTod={setTod}
          xoay={xoay}
          doiXoay={setXoay}
          thamQuan={thamQuan}
          batThamQuan={batThamQuan}
          xoay360={xoay360}
          quay360={quay360}
          tocDo360={tocDo360}
          doiTocDo={doiTocDo}
          gocQuay={gocQuay}
          datGoc={datGoc}
          chup4k={() => void chup4k()}
          chonHuong={chonHuong}
          huongDang={huongDang}
          diemNongBat={diemNongBat}
          doiDiemNong={setDiemNongBat}
          vt={vt}
          anVt={anVt}
          doiVatLieu={doiVatLieu}
          chon={chon}
          thongTin={thongTin}
          boChon={() => setChon(-1)}
          phongToi={phongToi}
          dangCat={dangCat}
          coA={coA}
          coCat={coCat}
          batDauCat={batDauCat}
          xoaCat={xoaCat}
          loiTai={loiTai}
          keoGrip={keoGrip}
        />
      </div>
    </div>
  );
}

interface KhungCtProps {
  ct: CongTrinh3dT;
  ui: UiT;
  nhom: string;
  doiNhom: (g: string) => void;
  soCauKien: Record<string, number>;
  tong: string;
  tongCauKien: number;
  z: number;
  doiZ: (z: number) => void;
  gioiHan: { min: number; max: number; step: number };
  ketQua: KetQuaNuoc | null;
  dongChay: { Q: number; on: boolean };
  matNuoc: boolean;
  doiMatNuoc: (v: boolean) => void;
  diaHinh: boolean;
  doiDiaHinh: (v: boolean) => void;
  tod: string;
  doiTod: (k: string) => void;
  xoay: boolean;
  doiXoay: (v: boolean) => void;
  thamQuan: boolean;
  batThamQuan: () => void;
  xoay360: boolean;
  quay360: () => void;
  tocDo360: number;
  doiTocDo: (v: number) => void;
  gocQuay: { phuongVi: number; doCao: number };
  datGoc: (phuongVi: number, doCao: number) => void;
  chup4k: () => void;
  chonHuong: (k: string) => void;
  huongDang: string;
  diemNongBat: boolean;
  doiDiemNong: (v: boolean) => void;
  vt: MaterialRow[];
  anVt: Record<string, boolean>;
  doiVatLieu: (r: MaterialRow) => void;
  chon: number;
  thongTin: ReturnType<BimViewer['thongTinCauKien']>;
  boChon: () => void;
  phongToi: () => void;
  dangCat: boolean;
  coA: boolean;
  coCat: boolean;
  batDauCat: () => void;
  xoaCat: () => void;
  loiTai: string;
  keoGrip: (e: ReactPointerEvent<HTMLDivElement>) => void;
}

const KhungCt = memo(function KhungCt({
  ct,
  ui,
  nhom,
  doiNhom,
  soCauKien,
  tong,
  tongCauKien,
  z,
  doiZ,
  gioiHan,
  ketQua,
  dongChay,
  matNuoc,
  doiMatNuoc,
  diaHinh,
  doiDiaHinh,
  tod,
  doiTod,
  xoay,
  doiXoay,
  thamQuan,
  batThamQuan,
  xoay360,
  quay360,
  tocDo360,
  doiTocDo,
  gocQuay,
  datGoc,
  chup4k,
  chonHuong,
  huongDang,
  diemNongBat,
  doiDiemNong,
  vt,
  anVt,
  doiVatLieu,
  chon,
  thongTin,
  boChon,
  phongToi,
  dangCat,
  coA,
  coCat,
  batDauCat,
  xoaCat,
  loiTai,
  keoGrip,
}: KhungCtProps) {
  const n = ct.nhan;
  const hc = n.mat_cat_ct;
  const ck = n.bang_thuoc_tinh;

  return (
    <aside className="ct-panel" aria-label={n.tieu_de}>
      <div className="ct-sheet-grip" onPointerDown={keoGrip} aria-hidden>
        <i />
      </div>

      <h2>{n.tieu_de}</h2>
      {loiTai && <p className="ct-ghi-chu" role="alert">{loiTai}</p>}

      <h3>{n.hang_muc}</h3>
      <div className="seg ct-seg ct-hm" role="group" aria-label={n.hang_muc}>
        {[{ g: '', ten: n.toan_bo }, ...ct.bim.hang_muc.filter((h) => h.g)].map((h) => (
          <button
            key={h.g || 'all'}
            type="button"
            className={`btn sm${nhom === h.g ? ' on' : ''}`}
            aria-pressed={nhom === h.g}
            onClick={() => doiNhom(h.g)}
          >
            {h.ten}
            <small>{soCauKien[h.g] ?? 0}</small>
          </button>
        ))}
      </div>
      <p className="ct-tong">{tong}</p>

      <h3>{n.huong_nhin}</h3>
      <div className="ct-vc-hang" role="group" aria-label={n.huong_nhin}>
        {n.huong.map((h) => (
          <button
            key={h.khoa}
            type="button"
            className={`btn sm${huongDang === h.khoa ? ' on' : ''}`}
            aria-pressed={huongDang === h.khoa}
            onClick={() => chonHuong(h.khoa)}
          >
            {h.nhan}
          </button>
        ))}
      </div>

      <h3>{n.trinh_dien}</h3>
      <div className="ct-td" role="group" aria-label={n.trinh_dien}>
        {ct.thoi_diem.map((t) => (
          <button key={t.khoa} type="button" className="btn sm" aria-pressed={tod === t.khoa} onClick={() => doiTod(t.khoa)}>
            {t.nhan}
          </button>
        ))}
      </div>
      <div className="seg ct-seg">
        <button type="button" className="btn sm" aria-pressed={xoay} onClick={() => doiXoay(!xoay)}>
          <Rotate3d size={13} aria-hidden />
          {n.xoay_tu_dong}
        </button>
        <button type="button" className="btn sm" aria-pressed={thamQuan} onClick={batThamQuan}>
          <Play size={13} aria-hidden />
          {thamQuan ? n.dung_tham_quan : n.tham_quan}
        </button>
      </div>
      <div className="seg ct-seg">
        <button type="button" className="btn sm" aria-pressed={xoay360} onClick={quay360}>
          <Rotate3d size={13} aria-hidden />
          {xoay360 ? n.dung_xem_360 : n.xem_360}
        </button>
        <button type="button" className="btn sm" onClick={chup4k}>
          <Camera size={13} aria-hidden />
          {n.chup_4k}
        </button>
      </div>
      {/* Xem 360° — thanh phương vị/độ cao + tốc độ (CLAUDE.md §6.2). Chỉ hiện khi đang quay. */}
      <div className="ct-360" hidden={!xoay360}>
        <label className="ct-360-dong">
          <span>
            {n.xem_360_phuong_vi} <b>{gocQuay.phuongVi}°</b>
          </span>
          <input
            type="range"
            min={0}
            max={359}
            step={1}
            value={gocQuay.phuongVi}
            aria-label={n.xem_360_phuong_vi}
            onChange={(e) => datGoc(Number(e.currentTarget.value), gocQuay.doCao)}
          />
        </label>
        <label className="ct-360-dong">
          <span>
            {n.xem_360_do_cao} <b>{gocQuay.doCao}°</b>
          </span>
          <input
            type="range"
            min={-60}
            max={89}
            step={1}
            value={gocQuay.doCao}
            aria-label={n.xem_360_do_cao}
            onChange={(e) => datGoc(gocQuay.phuongVi, Number(e.currentTarget.value))}
          />
        </label>
        <label className="ct-360-dong">
          <span>
            {n.xem_360_toc_do} <b>{vn(tocDo360, 0)}°/s</b>
          </span>
          <input
            type="range"
            min={3}
            max={45}
            step={1}
            value={tocDo360}
            aria-label={n.xem_360_toc_do}
            onChange={(e) => doiTocDo(Number(e.currentTarget.value))}
          />
        </label>
      </div>
      <label className="ct-ck">
        <input type="checkbox" checked={diemNongBat} onChange={(e) => doiDiemNong(e.currentTarget.checked)} />
        {n.hien_diem_nong}
      </label>

      <h3>{n.muc_nuoc_ho}</h3>
      <div className="ct-wl">
        <b>
          {vn(z)}
          <small>{ui.chung.don_vi_m}</small>
        </b>
      </div>
      <input
        className="ct-slider"
        type="range"
        min={gioiHan.min}
        max={gioiHan.max}
        step={gioiHan.step}
        value={z}
        aria-label={n.muc_nuoc_ho}
        onChange={(e) => doiZ(Number(e.currentTarget.value))}
      />
      <label className="ct-ck">
        <input type="checkbox" checked={matNuoc} onChange={(e) => doiMatNuoc(e.currentTarget.checked)} />
        {n.hien_mat_nuoc}
      </label>

      <div className="ct-res">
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
      <div className="ct-res">
        <div>
          <span className="l">{n.luu_luong_xa}</span>
          <b>
            {dongChay.on ? vn(dongChay.Q, 2) : '0,00'}
            <small>m³/s</small>
          </b>
        </div>
        {!dongChay.on && <p className="ct-ghi-chu">{dienMau(n.duoi_nguong, { z: vn(ct.flow.nguong) })}</p>}
      </div>
      <p className="ct-ghi-chu">{ct.flow.ghi}</p>
      {/* D2: giữ nguyên câu của bản gốc rồi ghi rõ hệ số đang dùng — QUYET_DINH mục A (D2). */}
      {ct.flow.m_nguon && <p className="ct-ghi-chu">{ct.flow.m_nguon}</p>}

      <label className="ct-ck">
        <input type="checkbox" checked={diaHinh} onChange={(e) => doiDiaHinh(e.currentTarget.checked)} />
        {n.dia_hinh_2023}
      </label>

      <h3>{n.mat_cat}</h3>
      <div className="seg ct-seg" role="group" aria-label={n.mat_cat}>
        <button type="button" className="btn sm" aria-pressed={dangCat} onClick={batDauCat}>
          <Scissors size={13} aria-hidden />
          {dangCat ? hc.dang_chon : hc.ve}
        </button>
        {coCat && (
          <button type="button" className="btn sm" onClick={xoaCat}>
            <Trash2 size={13} aria-hidden />
            {hc.xoa}
          </button>
        )}
      </div>
      {dangCat && <p className="ct-ghi-chu" role="status">{coA ? hc.chon_b : hc.chon_a}</p>}
      {coCat && <p className="ct-ghi-chu">{hc.cuon}</p>}

      <h3>{n.vat_lieu}</h3>
      <ul className="ct-vt">
        {vt.map((r) => (
          <li key={r.key}>
            <button
              type="button"
              className="ct-vt-b"
              aria-pressed={anVt[r.key] !== true}
              onClick={() => doiVatLieu(r)}
            >
              <span className="ct-vt-m" style={{ background: `rgb(${r.color[0]},${r.color[1]},${r.color[2]})` }} aria-hidden />
              <span className="ct-vt-t">{r.name}</span>
              {anVt[r.key] === true ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
            </button>
          </li>
        ))}
      </ul>

      <h3>
        {n.cau_kien}
        {chon >= 0 && (
          <button type="button" className="btn sm ct-bo" onClick={boChon}>
            <Eraser size={12} aria-hidden />
            {n.bo_chon}
          </button>
        )}
      </h3>
      {thongTin ? (
        <>
          <table className="ct-bang">
            <tbody>
              <tr><th>{ck.hang_muc}</th><td>{thongTin.nhom}</td></tr>
              <tr><th>{ck.loai}</th><td>{thongTin.loai}</td></tr>
              <tr><th>{ck.family}</th><td>{thongTin.family}</td></tr>
              <tr><th>{ck.type}</th><td>{thongTin.type}</td></tr>
              <tr><th>{ck.ten}</th><td>{thongTin.ten}</td></tr>
              <tr><th>{ck.id_revit}</th><td>{thongTin.idRevit}</td></tr>
              <tr><th>{ck.mo_hinh}</th><td>{thongTin.moHinh}</td></tr>
              <tr>
                <th>{ck.kich_thuoc}</th>
                <td>{dienMau(n.kich_thuoc_gia_tri, { a: vn(thongTin.rongMatBang), b: vn(thongTin.cao) })}</td>
              </tr>
              <tr>
                <th>{ck.cao_trinh}</th>
                <td>{dienMau(n.cao_trinh_gia_tri, { a: vn(thongTin.zMin), b: vn(thongTin.zMax) })}</td>
              </tr>
              <tr>
                <th>{ck.tam_xy}</th>
                <td>{`X ${vn(thongTin.tamX)} · Y ${vn(thongTin.tamY)}`}</td>
              </tr>
            </tbody>
          </table>
          <button type="button" className="btn sm ct-pt" onClick={phongToi}>
            <Maximize2 size={13} aria-hidden />
            {n.phong_toi}
          </button>
        </>
      ) : (
        <p className="ct-ghi-chu">{n.chon_cau_kien}</p>
      )}

      <p className="ct-ghi-chu">{n.ghi_chu}</p>
      <details className="ct-nguon">
        <summary>{n.nguon_du_lieu}</summary>
        <p>{ct.bim.nguon}</p>
        <p>{ct.bim.dinh_vi}</p>
      </details>
      {tongCauKien > 0 && <p className="ct-ghi-chu">{`${n.toan_bo}: ${tongCauKien} ${n.tour.n_cau_kien_4}`}</p>}
    </aside>
  );
});
