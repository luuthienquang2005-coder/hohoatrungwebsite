/**
 * dieu-tiet.tsx — màn "Điều tiết hồ" (hash cũ `#mucnuoc`).
 *
 * 1. Z~F~V — port `06-zfv-cross-section.js`: 4 KPI tính TẠI MỨC ĐÍCH, mặt cắt SVG nội suy
 *    mượt (`ZfvMatCat`), 5 nút nhanh, bảng z14/z23 kèm ghi nguồn (D3).
 * 2. Mực nước thực đo — port `04-mucnuoc-chart.js` + `05-mucnuoc-stats.js`: 3 chế độ,
 *    KPI, tooltip, ngày thiếu, phím ←/→, bảng + CSV, bản đồ nhiệt; D1 ghi đè 43,26,
 *    D6 chỉ đánh dấu điểm nghi vấn (không sửa số liệu).
 *
 * Mọi nhãn lấy từ `content/`; chuỗi thời gian ở `public/data/mucnuoc.json`.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronLeft, ChevronRight, Download, Info } from 'lucide-react';
import { MucNuocDataSchema, type MucNuocT } from '@shared/muc-nuoc.ts';
import type { DieuTietT } from '@shared/dieu-tiet.ts';
import type { UiT } from '@shared/ui.ts';
import type { CaoTrinhT } from '@shared/cao-trinh.ts';
import type { WaterLevelData, YearStat } from '../engine/types.ts';
import { useApp, mocZ } from '../app/app-ctx.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { useDataJson, DU_LIEU, NHAN_TEP } from '../content/useDataJson.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { ZfvMatCat } from '../components/zfv-mat-cat.tsx';
import { useCanvas } from '../viewers/charts/canvas.ts';
import {
  veBieuDoMn,
  chiSoMn,
  diemTai,
  type DiemHoverMn,
  type DuongThamChieu,
  type MnHinhHoc,
} from '../viewers/charts/mn-chart.ts';
import { veHeat, pickHeat, chieuCaoHang, chieuCaoHeat, type HeatHinhHoc } from '../viewers/charts/mn-heat.ts';
import { veBieuDoSt, type StHinhHoc } from '../viewers/charts/st-chart.ts';
import { vn, sgn } from '../engine/format.ts';
import { dienMau } from '../engine/template.ts';
import { zfvF, zfvV } from '../engine/zfv.ts';
import {
  allYearStats,
  chainExtremes,
  chainKpis,
  ddmmyyyy,
  statDate,
  statValue,
  suspectPoints,
  tomTatNamThieu,
  valueAt,
  yearKpis,
  type StatKind,
} from '../engine/wl-stats.ts';
import { useMucNuoc, KHOA, docChu, docSo, luu } from '../state/muc-nuoc.ts';
import { useTheme } from '../state/theme.ts';
import '../styles/dieu-tiet.css';

type CheDo = 'nam' | 'all' | 'ss';

/** Sự kiện chuột/ngón có đủ dữ liệu để quy đổi ra tọa độ canvas (dùng chung pointer + click). */
type ChuotCanvas = { clientX: number; clientY: number; currentTarget: HTMLCanvasElement };

/* -------------------------------------------------------------------------- */
/* Tiện ích                                                                    */
/* -------------------------------------------------------------------------- */

/** Chuyển ngày `dd/mm/yyyy` sang ISO để đối chiếu danh sách nghi vấn D6. */
function sangIso(ngay: string): string {
  const [d = '', m = '', y = ''] = ngay.split('/');
  return `${y}-${m}-${d}`;
}

/** Nội suy cao độ hiển thị: KPI luôn lấy mức đích, riêng SVG chạy mượt. */
function useZMucMuot(dich: number, coChuyenDong: boolean): number {
  const [hien, setHien] = useState(dich);
  const dang = useRef(dich);

  useEffect(() => {
    if (!coChuyenDong) {
      dang.current = dich;
      const raf = requestAnimationFrame(() => setHien(dich));
      return () => cancelAnimationFrame(raf);
    }
    const tu = dang.current;
    if (Math.abs(tu - dich) < 1e-9) return;
    const batDau = performance.now();
    let raf = 0;
    const buoc = (now: number) => {
      const k = Math.min(1, (now - batDau) / 240);
      const giaTri = tu + (dich - tu) * (1 - Math.pow(1 - k, 3));
      dang.current = giaTri;
      setHien(giaTri);
      if (k < 1) raf = requestAnimationFrame(buoc);
    };
    raf = requestAnimationFrame(buoc);
    return () => cancelAnimationFrame(raf);
  }, [dich, coChuyenDong]);

  return coChuyenDong ? hien : dich;
}

/** Xuất CSV (BOM để Excel tiếng Việt đọc dấu phẩy thập phân đúng). */
const BOM = String.fromCharCode(0xfeff);

function taiCsv(ten: string, dong: ReadonlyArray<ReadonlyArray<string | number>>): void {
  const url = URL.createObjectURL(new Blob([BOM + `${dong.map((r) => r.map(String).join(';')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = ten;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Đường tham chiếu bản gốc + ghi đè D1 (43,30 → 43,26), không đụng vào nội dung. */
function thamChieu(mn: MucNuocT, caoTrinh: CaoTrinhT): DuongThamChieu[] {
  const de = caoTrinh.ghi_de['bieu-do-muc-nuoc'];
  return mn.duong_tham_chieu.map((r) => {
    const ghiDe = de?.[r.k];
    const z = ghiDe?.gia_tri ?? r.z;
    const cu = vn(r.z);
    const ten = ghiDe && r.t.includes(cu) ? r.t.replace(cu, vn(z)) : r.t;
    return { k: r.k, z, ten, mau: r.c, dash: r.d, all: !!r.all };
  });
}

/* -------------------------------------------------------------------------- */
/* Trang                                                                       */
/* -------------------------------------------------------------------------- */

export default function DieuTiet() {
  const { ui } = useApp();
  const { data, loading, error } = useContentMany(['dieu-tiet', 'muc-nuoc'] as const);
  const nm = useDataJson(DU_LIEU.mucNuoc, MucNuocDataSchema, NHAN_TEP);
  const [params] = useSearchParams();
  /** `?z=` (kịch bản trình chiếu / liên kết từ màn 3D) — chỉ đọc một lần lúc mở. */
  const zDau = useMemo(() => {
    const raw = params.get('z');
    const q = raw == null ? NaN : Number(raw);
    return Number.isFinite(q) ? q : null;
  }, [params]);

  if (loading || nm.loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data || nm.error || !nm.data) {
    return (
      <div className="page">
        <PageError error={error ?? null} />
        {nm.error && <pre className="err-detail">{nm.error.message}</pre>}
      </div>
    );
  }

  return (
    <div className="page dieu-tiet">
      <ZfvKhoi dt={data['dieu-tiet']} ui={ui} zDau={zDau} />
      <MucNuocKhoi mn={data['muc-nuoc']} data={nm.data} ui={ui} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Quan hệ Z~F~V                                                               */
/* -------------------------------------------------------------------------- */

function ZfvKhoi({ dt, ui, zDau }: { dt: DieuTietT; ui: UiT; zDau?: number | null }) {
  const { min, max, step, value } = dt.thanh_truot;
  const [z, setZ] = useState(() => {
    if (zDau != null && zDau >= min && zDau <= max) return zDau;
    return useMucNuoc.getState().z ?? docSo(KHOA.z, min, max) ?? value;
  });
  const [bang, setBang] = useState<'z14' | 'z23'>(() => (docChu(KHOA.bangZfv, ['z14', 'z23']) as 'z14' | 'z23' | null) ?? dt.bang.mac_dinh);
  const datZ = useMucNuoc((s) => s.setZ);
  const giamChuyenDong = useTheme((s) => s.reduceMotion);
  const zVe = useZMucMuot(z, !giamChuyenDong);

  useEffect(() => {
    datZ(z);
    luu(KHOA.z, z);
  }, [z, datZ]);
  useEffect(() => luu(KHOA.bangZfv, bang), [bang]);

  const tab = dt.bang_zfv[bang];
  const crest = dt.mat_cat.crest;
  const cachDinh = crest - z >= 0 ? vn(crest - z) : `+${vn(z - crest)}`;

  return (
    <section className="card dt-zfv" aria-labelledby="dt-zfv-tieu-de">
      <div className="dt-hd">
        <h2 id="dt-zfv-tieu-de">{dt.tieu_de}</h2>
        <div className="seg" role="group" aria-label={ui.dieu_tiet.chon_bang}>
          {(['z23', 'z14'] as const).map((k) => (
            <button key={k} type="button" className={`btn sm${bang === k ? ' on' : ''}`} aria-pressed={bang === k} onClick={() => setBang(k)}>
              {dt.bang[k].nhan}
            </button>
          ))}
        </div>
      </div>

      <div className="spec-strip dt-kpi">
        <div><span className="l">{dt.nhan.kpi_z}</span><b id="mcZ">+{vn(z)}<small> {ui.chung.don_vi_m}</small></b></div>
        <div><span className="l">{dt.nhan.kpi_f}</span><b id="mcF">{vn(Math.max(0, zfvF(tab, z)), 4)}<small> {dt.nhan.don_vi_f}</small></b></div>
        <div><span className="l">{dt.nhan.kpi_v}</span><b id="mcV">{vn(Math.max(0, zfvV(tab, z)), 4)}<small> {dt.nhan.don_vi_v}</small></b></div>
        <div><span className="l">{dt.nhan.kpi_dinh}</span><b id="mcD">{cachDinh}<small> {ui.chung.don_vi_m}</small></b></div>
      </div>

      <div className="dt-slider">
        <label className="dt-slider-nhan" htmlFor="mcR">{ui.dieu_tiet.chon_muc_nuoc}</label>
        <input id="mcR" type="range" min={min} max={max} step={step} value={z} onChange={(e) => setZ(Number(e.currentTarget.value))} />
        <div className="dt-presets" role="group" aria-label={ui.dieu_tiet.danh_sach_moc}>
          {[...dt.nut_nhanh].reverse().map((nut) => (
            <button
              key={nut.khoa}
              type="button"
              className={`btn sm${Math.abs(z - nut.z) < 0.005 ? ' on' : ''}`}
              aria-pressed={Math.abs(z - nut.z) < 0.005}
              onClick={() => setZ(nut.z)}
            >
              {nut.nhan}
            </button>
          ))}
        </div>
      </div>

      <div className="dt-mat-cat-khung scr">
        <ZfvMatCat
          duLieu={dt.mat_cat_data}
          cauHinh={dt.mat_cat}
          moc={dt.moc}
          mauDelta={ui.dieu_tiet.mau.delta}
          mauAria={ui.dieu_tiet.mau.mat_cat_aria}
          dinh={crest}
          zHien={zVe}
          tieuDe={ui.dieu_tiet.mat_cat_chu}
        />
      </div>

      <div className="dt-nguon">
        <span className="chip">{dienMau(ui.dieu_tiet.mau.bang, { bang: dt.bang[bang].nhan })}</span>
        <span className="chip">{ui.dieu_tiet.dang_dung}</span>
        <span className="note">{ui.dieu_tiet.mau.cach_dinh}</span>
        <span className="note">{dienMau(ui.dieu_tiet.mau.nguon, { nguon: dt.bang[bang].nguon })}</span>
        <Link className="btn sm" to={`/antoan?z=${encodeURIComponent(String(z))}`}>{ui.dieu_tiet.xem_trong_3d}</Link>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Mực nước thực đo                                                            */
/* -------------------------------------------------------------------------- */

function MucNuocKhoi({ mn, data, ui }: { mn: MucNuocT; data: WaterLevelData; ui: UiT }) {
  const { caoTrinh } = useApp();
  const namDau = data.y0;
  const namCuoi = data.y0 + data.d.length - 1;
  const [cheDo, setCheDo] = useState<CheDo>(() => (docChu(KHOA.cheDo, ['nam', 'all', 'ss']) as CheDo | null) ?? 'nam');
  const [nam, setNam] = useState(() => {
    const luuNam = docSo(KHOA.nam, namDau, namCuoi);
    return luuNam ?? (mn.nam_mac_dinh >= namDau && mn.nam_mac_dinh <= namCuoi ? mn.nam_mac_dinh : namCuoi);
  });
  const [hov, setHov] = useState<number | null>(null);
  const [hienNghiVan, setHienNghiVan] = useState(() => mn.nghi_van.bat);
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.innerWidth < 560);

  const refs = useMemo(() => thamChieu(mn, caoTrinh), [mn, caoTrinh]);
  const mndbt = mocZ(caoTrinh, 'mndbt', 'bieu-do-muc-nuoc') ?? refs.find((r) => r.k === 'mndbt')?.z ?? 41.1;
  const mnc = mocZ(caoTrinh, 'mnc', 'bieu-do-muc-nuoc') ?? refs.find((r) => r.k === 'mnc')?.z ?? 26.5;
  const soNam = data.d.length;
  const stats = useMemo(() => allYearStats(data), [data]);
  const nghiVanDanhSach = useMemo(() => suspectPoints(data), [data]);
  const nghiVan = useMemo(() => new Set(nghiVanDanhSach.map((p) => p.ngay)), [nghiVanDanhSach]);
  const nghiVanChiTiet = useMemo(() => new Map(nghiVanDanhSach.map((p) => [p.ngay, p])), [nghiVanDanhSach]);
  const kyNam = useMemo(() => yearKpis(data, nam, mndbt, mnc), [data, nam, mndbt, mnc]);
  const kyChuoi = useMemo(() => chainKpis(data, mndbt, mnc), [data, mndbt, mnc]);

  useEffect(() => luu(KHOA.cheDo, cheDo), [cheDo]);
  useEffect(() => luu(KHOA.nam, nam), [nam]);
  useEffect(() => {
    const kiemTra = () => setHep(window.innerWidth < 560);
    window.addEventListener('resize', kiemTra);
    return () => window.removeEventListener('resize', kiemTra);
  }, []);

  /* Biểu đồ mực nước ------------------------------------------------------- */
  const loaiChart: 'nam' | 'all' = cheDo === 'all' ? 'all' : 'nam';
  const hinh = useRef<MnHinhHoc | null>(null);
  const cvChart = useCanvas(
    (ctx, w, h) => {
      hinh.current = veBieuDoMn(ctx, w, h, {
        data,
        cheDo: loaiChart,
        nam,
        zmin: mn.truc.zmin,
        zmax: mn.truc.zmax,
        mndbt,
        mnc,
        refs,
        tenThang: ui.muc_nuoc.ten_thang,
        hov,
        nghiVan,
        hienNghiVan,
      });
    },
    [data, loaiChart, nam, mn.truc.zmin, mn.truc.zmax, mndbt, mnc, refs, hov, nghiVan, hienNghiVan, ui.muc_nuoc.ten_thang],
  );

  const [tip, setTip] = useState<{ trai: number; diem: DiemHoverMn } | null>(null);
  const capNhatTip = (d: DiemHoverMn | null, chieuRong: number) => {
    if (!d || !hinh.current) {
      setTip(null);
      return;
    }
    const px = hinh.current.X(d.p);
    const diem: DiemHoverMn = { ...d, nghiVan: nghiVan.has(sangIso(d.ngay)) };
    setTip({ trai: Math.min(Math.max(4, px + (px > chieuRong / 2 ? -254 : 14)), Math.max(4, chieuRong - 250)), diem });
  };

  const xuLyChuot = (e: ChuotCanvas) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left;
    setHov(mx);
    const g = hinh.current;
    capNhatTip(g ? diemTai(g, data, loaiChart, nam, chiSoMn(g, mx)) : null, r.width);
  };

  const chonNam = (e: ChuotCanvas) => {
    if (cheDo !== 'all') return;
    const r = e.currentTarget.getBoundingClientRect();
    const g = hinh.current;
    if (!g) return;
    const d = diemTai(g, data, 'all', nam, chiSoMn(g, e.clientX - r.left));
    setNam(d.nam);
    setCheDo('nam');
  };

  useEffect(() => {
    if (cheDo !== 'nam') return;
    const nhanPhim = (e: KeyboardEvent) => {
      const the = e.target as HTMLElement | null;
      if (the && ['INPUT', 'SELECT', 'TEXTAREA'].includes(the.tagName)) return;
      if (e.key === 'ArrowLeft') {
        setNam((n) => Math.max(namDau, n - 1));
        e.preventDefault();
      } else if (e.key === 'ArrowRight') {
        setNam((n) => Math.min(namCuoi, n + 1));
        e.preventDefault();
      }
    };
    document.addEventListener('keydown', nhanPhim);
    return () => document.removeEventListener('keydown', nhanPhim);
  }, [cheDo, namDau, namCuoi]);

  /* Bản đồ nhiệt ---------------------------------------------------------- */
  const rowH = chieuCaoHang(hep ? 400 : 800);
  const hinhNhiet = useRef<HeatHinhHoc | null>(null);
  const cvNhiet = useCanvas(
    (ctx, w, h) => {
      hinhNhiet.current = veHeat(ctx, w, h, { data, nam, cheDo, stops: mn.thang_mau_nhiet, tenThang: ui.muc_nuoc.ten_thang }, rowH);
    },
    [data, nam, cheDo, mn.thang_mau_nhiet, ui.muc_nuoc.ten_thang, rowH],
  );
  const [tipNhiet, setTipNhiet] = useState<{ trai: number; tren: number; y: number; i: number } | null>(null);

  const xuLyNhiet = (e: ChuotCanvas, chon = false) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left;
    const my = e.clientY - r.top;
    const picked = hinhNhiet.current ? pickHeat(data, hinhNhiet.current, mx, my) : null;
    if (!picked) {
      setTipNhiet(null);
      return;
    }
    if (chon) {
      setNam(picked.y);
      setCheDo('nam');
      document.getElementById('mn-bieu-do')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setTipNhiet({ trai: Math.min(mx + 12, Math.max(4, r.width - 160)), tren: my + 12, y: picked.y, i: picked.i });
  };

  /* KPI -------------------------------------------------------------------- */
  const ghiVuot = kyNam.max != null && kyNam.max > mndbt ? ` · ${dienMau(ui.muc_nuoc.mau.kpi_vuot, { z: vn(kyNam.max - mndbt) })}` : '';
  const ghiDuoi = kyNam.min != null && kyNam.min < mnc ? ` · ${dienMau(ui.muc_nuoc.mau.kpi_duoi, { z: vn(mnc - kyNam.min) })}` : '';
  const kpiNam: ReactNode[] = kyNam.empty
    ? [<div className="kpi mnk" key="rong"><span className="l">{dienMau(ui.muc_nuoc.mau.nam, { nam })}</span><b>{ui.muc_nuoc.khong_co_so_lieu}</b></div>]
    : [
        <div className="kpi mnk warn" key="max">
          <span className="l">{mn.kpi.cao_nhat}</span>
          <b>{vn(kyNam.max ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">{ddmmyyyy(nam, kyNam.im)}{ghiVuot}</span>
        </div>,
        <div className="kpi mnk bad" key="min">
          <span className="l">{mn.kpi.thap_nhat}</span>
          <b>{vn(kyNam.min ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">{ddmmyyyy(nam, kyNam.inMin)}{ghiDuoi}</span>
        </div>,
        <div className={`kpi mnk${kyNam.below ? ' bad' : ''}`} key="below">
          <span className="l">{mn.kpi.ngay_duoi_mnc}</span><b>{kyNam.below}<small> {mn.kpi.don_vi_ngay}</small></b>
        </div>,
        <div className={`kpi mnk${kyNam.above ? ' warn' : ''}`} key="above">
          <span className="l">{mn.kpi.ngay_tren_mndbt}</span><b>{kyNam.above}<small> {mn.kpi.don_vi_ngay}</small></b>
        </div>,
        <div className="kpi mnk" key="delta">
          <span className="l">{mn.kpi.cuoi_ky}</span>
          <b>{sgn(kyNam.delta ?? 0)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">
            {dienMau(ui.muc_nuoc.mau.kpi_ngay_so_sanh, {
              tu: ddmmyyyy(nam, kyNam.first ?? 0).slice(0, 5),
              den: ddmmyyyy(nam, kyNam.last ?? 0).slice(0, 5),
            })}
          </span>
        </div>,
      ];
  if (!kyNam.empty && kyNam.miss) {
    kpiNam.push(
      <div className="kpi mnk none" key="miss">
        <span className="l">{mn.kpi.ngay_thieu}</span><b>{kyNam.miss}</b>
        <span className="s">{dienMau(ui.muc_nuoc.mau.tren_so_ngay, { n: kyNam.len })}</span>
      </div>,
    );
  }

  const kpiChuoi = [
    <div className="kpi mnk warn" key="gx">
      <span className="l">{dienMau(ui.muc_nuoc.mau.kpi_cao_nhat_chuoi, { tu: namDau, den: namCuoi })}</span>
      <b>{vn(kyChuoi.gx ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
      <span className="s">{ddmmyyyy(kyChuoi.yx, kyChuoi.ix)}</span>
    </div>,
    <div className="kpi mnk bad" key="gn">
      <span className="l">{dienMau(ui.muc_nuoc.mau.kpi_thap_nhat_chuoi, { tu: namDau, den: namCuoi })}</span>
      <b>{vn(kyChuoi.gn ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
      <span className="s">{ddmmyyyy(kyChuoi.yn, kyChuoi.inn)}</span>
    </div>,
    <div className="kpi mnk warn" key="ab">
      <span className="l">{mn.kpi.ngay_tren_mndbt}</span><b>{kyChuoi.above}</b>
      <span className="s">{dienMau(ui.muc_nuoc.mau.kpi_trong_tot, { n: kyChuoi.total })}</span>
    </div>,
    <div className="kpi mnk bad" key="be">
      <span className="l">{mn.kpi.ngay_duoi_mnc}</span><b>{kyChuoi.below}<small> {mn.kpi.don_vi_ngay}</small></b>
    </div>,
    <div className="kpi mnk none" key="miss">
      <span className="l">{mn.kpi.ngay_thieu}</span><b>{kyChuoi.missing}</b>
      <span className="s">{dienMau(ui.muc_nuoc.mau.kpi_chu_yeu, { danh_sach: tomTatNamThieu(stats) })}</span>
    </div>,
  ];

  const xuatCsv = () => {
    const a = data.d[nam - data.y0] ?? [];
    const dong: (string | number)[][] = [[ui.muc_nuoc.cot_bang.ngay, ui.muc_nuoc.cot_bang.muc_nuoc]];
    for (let i = 0; i < a.length; i++) {
      const v = valueAt(data, nam, i);
      dong.push([ddmmyyyy(nam, i), v == null ? '' : vn(v)]);
    }
    taiCsv(`muc-nuoc-${nam}.csv`, dong);
  };

  const tieuDe = cheDo === 'ss' ? mn.che_do.so_sanh : mn.tieu_de;
  const hienChinh = cheDo !== 'ss';
  const lo = mn.thang_mau_nhiet[0]?.[0] ?? 22;
  const hi = mn.thang_mau_nhiet[mn.thang_mau_nhiet.length - 1]?.[0] ?? 44.7;
  const phanTram = (z: number) => Math.max(0, Math.min(100, ((z - lo) / (hi - lo)) * 100));

  return (
    <section className="card dt-mn" aria-labelledby="mn-tieu-de">
      <div className="dt-hd">
        <h2 id="mn-tieu-de">{tieuDe}</h2>
        <div className="dt-dieu-khien">
          <div className="seg" role="group" aria-label={ui.muc_nuoc.chon_kieu_xem}>
            {([
              ['nam', mn.che_do.theo_nam],
              ['all', mn.che_do.toan_chuoi],
              ['ss', mn.che_do.so_sanh],
            ] as const).map(([k, nhan]) => (
              <button key={k} type="button" className={`btn sm${cheDo === k ? ' on' : ''}`} aria-pressed={cheDo === k} onClick={() => setCheDo(k)}>{nhan}</button>
            ))}
          </div>
          {hienChinh && (
            <div className="mn-nam">
              <button type="button" className="btn sm" aria-label={ui.muc_nuoc.nam_truoc} disabled={nam <= namDau} onClick={() => setNam(nam - 1)}><ChevronLeft size={16} aria-hidden /></button>
              <label className="sr-only" htmlFor="mnYear">{ui.muc_nuoc.chon_nam}</label>
              <select id="mnYear" value={nam} onChange={(e) => setNam(Number(e.currentTarget.value))}>
                {Array.from({ length: soNam }, (_, k) => namCuoi - k).map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <button type="button" className="btn sm" aria-label={ui.muc_nuoc.nam_sau} disabled={nam >= namCuoi} onClick={() => setNam(nam + 1)}><ChevronRight size={16} aria-hidden /></button>
            </div>
          )}
          <button type="button" className="btn sm" onClick={xuatCsv}><Download size={15} aria-hidden />{ui.muc_nuoc.xuat_csv}</button>
        </div>
      </div>

      {hienChinh && (
        <>
          <div className="mn-kpis">{cheDo === 'nam' ? kpiNam : kpiChuoi}</div>
          <div className="mn-cv" id="mn-bieu-do">
            <canvas
              ref={cvChart}
              className="mn-canvas"
              role="img"
              aria-label={`${tieuDe}. ${ui.a11y.bieu_do_thay_the}: ${ui.muc_nuoc.xuat_csv} CSV`}
              onPointerMove={xuLyChuot}
              onPointerDown={xuLyChuot}
              onPointerLeave={() => { setHov(null); setTip(null); }}
              onPointerUp={chonNam}
            />
            {tip && (
              <div className="mn-tip" style={{ left: tip.trai, top: 12 }}>
                <b>{tip.diem.ngay}</b>
                <div>
                  <i style={{ background: 'var(--mnLine)' }} />
                  {tip.diem.giaTri == null
                    ? ui.muc_nuoc.khong_co_so_lieu
                    : dienMau(ui.muc_nuoc.mau.tooltip_gia_tri, { nam: tip.diem.nam, z: vn(tip.diem.giaTri) })}
                </div>
                {tip.diem.giaTri != null && (
                  <div className="mute">
                    {dienMau(
                      tip.diem.giaTri >= mndbt
                        ? ui.muc_nuoc.mau.tooltip_tren_mndbt
                        : tip.diem.giaTri < mnc
                          ? ui.muc_nuoc.mau.tooltip_duoi_mnc
                          : ui.muc_nuoc.mau.tooltip_giua,
                      { dz: vn(Math.abs(tip.diem.giaTri - mndbt)), dm: vn(Math.abs(tip.diem.giaTri - mnc)) },
                    )}
                  </div>
                )}
                {tip.diem.coTheChonNam && <div className="mute">{dienMau(ui.muc_nuoc.mau.bam_xem_bieu_do, { nam: tip.diem.nam })}</div>}
                {tip.diem.nghiVan && (
                  <div className="mute nghi-van-text">
                    {ui.muc_nuoc.diem_nghi_van}: {ui.muc_nuoc.nghi_van_chua_xac_minh}
                    {(() => {
                      const c = nghiVanChiTiet.get(sangIso(tip.diem.ngay));
                      return c
                        ? ` — ${dienMau(ui.muc_nuoc.mau.chi_tiet_nghi_van, { ngay: tip.diem.ngay, truoc: vn(c.truoc_m), giua: vn(c.gia_tri_m), sau: vn(c.sau_m) })}`
                        : '';
                    })()}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mn-leg">
            <span><i style={{ ['--c' as string]: 'var(--mnLine)' }} />{ui.muc_nuoc.legend_thuc_do}</span>
            {refs.map((r) => (
              <span key={r.k}><i className={r.dash.length ? 'dash' : ''} style={{ ['--c' as string]: `var(${r.mau})` }} />{r.ten}</span>
            ))}
          </div>

          <div className="mn-tro">
            {mn.nghi_van.bat && (
              <button type="button" className={`btn sm${hienNghiVan ? ' on' : ''}`} aria-pressed={hienNghiVan} onClick={() => setHienNghiVan(!hienNghiVan)}>
                <Info size={14} aria-hidden />{mn.nghi_van.nhan}
              </button>
            )}
            <span className="note">{mn.nguon_so_do}</span>
            {hienNghiVan && <span className="note">{mn.nghi_van.ghi_chu}</span>}
          </div>

          <details className="mn-nhiet">
            <summary>{ui.muc_nuoc.nhiet_nhieu_nam}</summary>
            <div className="mn-nhiet-khung">
              <canvas
                ref={cvNhiet}
                className="mn-nhiet-canvas"
                style={{ height: chieuCaoHeat(soNam, rowH) }}
                role="img"
                aria-label={`${ui.muc_nuoc.nhiet_nhieu_nam}. ${ui.a11y.bieu_do_thay_the}: ${ui.muc_nuoc.xuat_csv} CSV`}
                onPointerMove={xuLyNhiet}
                onPointerLeave={() => setTipNhiet(null)}
                onClick={(e) => xuLyNhiet(e, true)}
              />
              {tipNhiet && (
                <div className="mn-tip" style={{ left: tipNhiet.trai, top: tipNhiet.tren }}>
                  <b>{ddmmyyyy(tipNhiet.y, tipNhiet.i)}</b>
                  <div>
                    {(() => {
                      const v = valueAt(data, tipNhiet.y, tipNhiet.i);
                      return v == null ? ui.muc_nuoc.thieu_so_lieu : `${vn(v)} ${ui.chung.don_vi_m}`;
                    })()}
                  </div>
                  <div className="mute">{dienMau(ui.muc_nuoc.mau.bam_xem_bieu_do, { nam: tipNhiet.y })}</div>
                </div>
              )}
            </div>
            <div className="mn-scale">
              <div className="bar" style={{ background: `linear-gradient(90deg, ${mn.thang_mau_nhiet.map(([z, c]) => `${c} ${phanTram(z).toFixed(1)}%`).join(',')})` }} />
              <div className="tk">
                {mn.moc_thang_mau.map((z, i) => (
                  <span key={z} style={{ left: `${phanTram(z)}%` }}>{ui.muc_nuoc.nhan_thang_mau[i] ?? String(z)}</span>
                ))}
              </div>
              <div className="mnmiss"><i />{ui.muc_nuoc.thieu_so_lieu}</div>
            </div>
            <p className="note">{ui.muc_nuoc.ghi_chu_nhiet} {dienMau(ui.muc_nuoc.mau.nguon_nhiet, { nguon: mn.nguon_so_do })}</p>
          </details>
        </>
      )}

      {cheDo === 'ss' && (
        <SoSanh
          mn={mn}
          stats={stats}
          ui={ui}
          onChonNam={(y) => { setNam(y); setCheDo('nam'); document.getElementById('mn-bieu-do')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }}
        />
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* So sánh thông số nhiều năm (`05-mucnuoc-stats.js`)                           */
/* -------------------------------------------------------------------------- */

function SoSanh({ mn, stats, ui, onChonNam }: { mn: MucNuocT; stats: YearStat[]; ui: UiT; onChonNam: (y: number) => void }) {
  const [kind, setKind] = useState<StatKind>('max');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [hov, setHov] = useState(-1);
  const ext = useMemo(() => chainExtremes(stats, kind), [stats, kind]);
  const hinh = useRef<StHinhHoc | null>(null);
  const cv = useCanvas(
    (ctx, w, h) => {
      hinh.current = veBieuDoSt(ctx, w, h, { stats, kind, hi: ext.hi, lo: ext.lo, avg: ext.avg, hov });
    },
    [stats, kind, ext, hov],
  );
  const [tip, setTip] = useState<{ trai: number; k: number } | null>(null);

  const xuLy = (e: ChuotCanvas, chon = false) => {
    const g = hinh.current;
    if (!g) return;
    const r = e.currentTarget.getBoundingClientRect();
    const k = g.cotTuX(e.clientX - r.left);
    if (k < 0 || !stats[k]) {
      setHov(-1);
      setTip(null);
      return;
    }
    if (chon) {
      onChonNam(stats[k]?.y ?? 0);
      return;
    }
    setHov(k);
    const px = g.L + k * g.bw + g.bw / 2;
    setTip({ trai: Math.min(Math.max(4, px + (px > r.width / 2 ? -244 : 12)), Math.max(4, r.width - 240)), k });
  };

  const gia = (r: YearStat | null) => (r ? statValue(r, kind) : null);
  const ngayCot = (r: YearStat | null) => (r ? statDate(r, kind) : '');

  const dongCsv: (string | number)[][] = [
    [ui.muc_nuoc.cot_bang.nam, ui.muc_nuoc.cot_bang.cao_nhat, ui.muc_nuoc.cot_bang.ngay, ui.muc_nuoc.cot_bang.thap_nhat, ui.muc_nuoc.cot_bang.ngay, ui.muc_nuoc.cot_bang.trung_binh, ui.muc_nuoc.cot_bang.so_ngay],
  ];
  for (const r of stats) {
    dongCsv.push([
      r.y,
      r.max == null ? '' : vn(r.max),
      r.max == null ? '' : ddmmyyyy(r.y, r.im),
      r.min == null ? '' : vn(r.min),
      r.min == null ? '' : ddmmyyyy(r.y, r.inMin),
      r.avg == null ? '' : vn(r.avg),
      `${r.n}/${r.len}`,
    ]);
  }

  return (
    <div className="dt-ss">
      <div className="dt-hd">
        <div className="seg" role="group" aria-label={ui.muc_nuoc.chon_loai_thong_ke}>
          {(['max', 'min', 'avg'] as const).map((k) => (
            <button key={k} type="button" className={`btn sm${kind === k ? ' on' : ''}`} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'max' ? ui.muc_nuoc.lon_nhat : k === 'min' ? ui.muc_nuoc.nho_nhat : ui.muc_nuoc.trung_binh}
            </button>
          ))}
        </div>
        <div className="seg" role="group" aria-label={ui.muc_nuoc.chon_kieu_xem}>
          {(['chart', 'table'] as const).map((k) => (
            <button key={k} type="button" className={`btn sm${view === k ? ' on' : ''}`} aria-pressed={view === k} onClick={() => setView(k)}>
              {k === 'chart' ? ui.muc_nuoc.bieu_do : ui.muc_nuoc.bang}
            </button>
          ))}
          <button type="button" className="btn sm" onClick={() => taiCsv(`muc-nuoc-thong-ke-${kind}.csv`, dongCsv)}>
            <Download size={15} aria-hidden />{ui.muc_nuoc.xuat_csv}
          </button>
        </div>
      </div>

      <div className="mnst-kpi">
        <div>
          <span className="l">{ui.muc_nuoc.lon_nhat}</span>
          <b className="hi">{vn(gia(ext.hi) ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">{dienMau(ui.muc_nuoc.mau.nam, { nam: ext.hi?.y ?? '' })}{ngayCot(ext.hi) ? ` · ${ngayCot(ext.hi)}` : ''}</span>
        </div>
        <div>
          <span className="l">{ui.muc_nuoc.nho_nhat}</span>
          <b className="lo">{vn(gia(ext.lo) ?? NaN)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">{dienMau(ui.muc_nuoc.mau.nam, { nam: ext.lo?.y ?? '' })}{ngayCot(ext.lo) ? ` · ${ngayCot(ext.lo)}` : ''}</span>
        </div>
        <div>
          <span className="l">{ui.muc_nuoc.trung_binh}</span>
          <b>{vn(ext.avg)}<small> {ui.chung.don_vi_m}</small></b>
          <span className="s">{dienMau(ui.muc_nuoc.mau.nam_du_so_lieu, { n: ext.count })}</span>
        </div>
      </div>

      {view === 'chart' ? (
        <div className="mn-cv">
          <canvas
            ref={cv}
            className="mn-canvas st-canvas"
            role="img"
            aria-label={`${mn.thong_ke[kind].t}. ${ui.a11y.bieu_do_thay_the}: ${ui.muc_nuoc.xuat_csv} CSV`}
            onPointerMove={(e) => xuLy(e)}
            onPointerLeave={() => { setHov(-1); setTip(null); }}
            onClick={(e) => xuLy(e, true)}
          />
          {tip && stats[tip.k] && (
            <div className="mn-tip" style={{ left: tip.trai, top: 8 }}>
              <b>{dienMau(ui.muc_nuoc.mau.nam, { nam: stats[tip.k]?.y ?? '' })}</b>
              <div>{mn.thong_ke[kind].l}: <b>{gia(stats[tip.k] ?? null) == null ? ui.muc_nuoc.khong_co_so_lieu : `${vn(gia(stats[tip.k] ?? null) ?? NaN)} ${ui.chung.don_vi_m}`}</b></div>
              {ngayCot(stats[tip.k] ?? null) && <div className="mute">{ui.muc_nuoc.ngay}: {ngayCot(stats[tip.k] ?? null)}</div>}
              {stats[tip.k]?.partial && <div className="mute">{dienMau(ui.muc_nuoc.mau.thieu_n_ngay, { n: (stats[tip.k]?.len ?? 0) - (stats[tip.k]?.n ?? 0) })}</div>}
              <div className="mute">{dienMau(ui.muc_nuoc.mau.bam_xem_bieu_do, { nam: stats[tip.k]?.y ?? '' })}</div>
            </div>
          )}
          <div className="mnst-foot">
            <span><i className="dot" />{dienMau(ui.muc_nuoc.mau.dinh_nam, { z: vn(gia(ext.hi) ?? NaN), nam: ext.hi?.y ?? '' })}</span>
            <span>{dienMau(ui.muc_nuoc.mau.trung_binh, { z: vn(ext.avg) })}</span>
          </div>
        </div>
      ) : (
        <div className="scr dt-bang">
          <table className="spec-table">
            <thead>
              <tr>
                <th scope="col">{ui.muc_nuoc.cot_bang.nam}</th>
                <th scope="col" className="n">{ui.muc_nuoc.cot_bang.cao_nhat}</th>
                <th scope="col">{ui.muc_nuoc.cot_bang.ngay}</th>
                <th scope="col" className="n">{ui.muc_nuoc.cot_bang.thap_nhat}</th>
                <th scope="col">{ui.muc_nuoc.cot_bang.ngay}</th>
                <th scope="col" className="n">{ui.muc_nuoc.cot_bang.trung_binh}</th>
                <th scope="col" className="n">{ui.muc_nuoc.cot_bang.so_ngay}</th>
              </tr>
            </thead>
            <tbody>
              {[...stats].reverse().map((r) => (
                <tr key={r.y}>
                  <th scope="row">{r.y}</th>
                  <td className="n">{r.max == null ? ui.muc_nuoc.khong_co_so_lieu : vn(r.max)}</td>
                  <td className="ghi-chu">{r.max == null ? '' : ddmmyyyy(r.y, r.im)}</td>
                  <td className="n">{r.min == null ? ui.muc_nuoc.khong_co_so_lieu : vn(r.min)}</td>
                  <td className="ghi-chu">{r.min == null ? '' : ddmmyyyy(r.y, r.inMin)}</td>
                  <td className="n">{r.avg == null ? ui.muc_nuoc.khong_co_so_lieu : vn(r.avg)}</td>
                  <td className={`n${r.partial ? ' warn' : ''}`}>{dienMau(ui.muc_nuoc.mau.so_ngay, { n: r.n, len: r.len })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mnst-chips"><span className="chip">{ui.muc_nuoc.chip_thuc_do}</span><span className="chip">{ui.muc_nuoc.chip_don_vi_m}</span></div>
      <p className="note mnst-src">{mn.ghi_chu_so_sanh}</p>
    </div>
  );
}
