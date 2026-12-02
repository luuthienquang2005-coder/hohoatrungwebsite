/**
 * quan-tri.tsx — trang quản trị `#/quan-tri` (tải lười, KHÔNG có trong bản offline).
 *
 * Cấu trúc: đăng nhập → bảng điều khiển gồm
 *   nội dung (form sinh từ zod cho 14 tài liệu) · bản nháp/xem trước/xuất bản
 *   lịch sử phiên bản + so sánh + khôi phục · nhật ký · sao lưu · đổi mật khẩu.
 *
 * Mọi chữ trong khung quản trị là nhãn giao diện mới (không phải nội dung chuyên môn của bản
 * gốc), đặt tại `src/admin/quan-tri-nhan.ts` để chủ dự án sửa một chỗ.
 */
import { useCallback, useEffect, useState } from 'react';
import {
  CaoTrinhSchema,
  CongTrinh3dSchema,
  DiaHinhSchema,
  DieuTietSchema,
  DuLieuSchema,
  GioiThieuSchema,
  HaDuSchema,
  MoPhongLuSchema,
  MucNuocSchema,
  SiteSchema,
  SoMauThuanSchema,
  TrinhChieuSchema,
  UiSchema,
  WebgisSchema,
} from '@shared/index.ts';
import type { ZodType } from 'zod';
import { FormSchema } from '../admin/schema-form.tsx';
import {
  QuanTriError,
  dangNhap,
  dangXuat,
  danhSachPhienBan,
  docBanNhap,
  docNhatKy,
  docPhien,
  doiMatKhau,
  khoiPhucPhienBan,
  layPhienBan,
  luuBanNhap,
  soSanhPhienBan,
  taiSaoLuu,
  xuatBan,
  type BanNhap,
  type NhatKyDong,
  type PhienBanTomTat,
  type TaiLieuKey,
  type ToanBoNoiDung,
} from '../admin/quan-tri-client.ts';
import { NHAN } from '../admin/quan-tri-nhan.ts';
import { BangSoEditor } from '../admin/bang-so-editor.tsx';
import { TepEditor } from '../admin/tep-editor.tsx';
import { luuBanNhapDuLieu } from '../admin/quan-tri-client.ts';
import '../styles/quan-tri.css';

const SCHEMA: Record<TaiLieuKey, ZodType> = {
  site: SiteSchema,
  ui: UiSchema,
  'cao-trinh': CaoTrinhSchema,
  'gioi-thieu': GioiThieuSchema,
  'dieu-tiet': DieuTietSchema,
  'muc-nuoc': MucNuocSchema,
  'mo-phong-lu': MoPhongLuSchema,
  'dia-hinh': DiaHinhSchema,
  'cong-trinh-3d': CongTrinh3dSchema,
  webgis: WebgisSchema,
  'du-lieu': DuLieuSchema,
  'so-mau-thuan': SoMauThuanSchema,
  'ha-du': HaDuSchema,
  'trinh-chieu': TrinhChieuSchema,
};

const DS_TAI_LIEU = Object.keys(SCHEMA) as TaiLieuKey[];

type Tab = 'noi-dung' | 'bang-so' | 'tep' | 'lich-su' | 'nhat-ky' | 'cai-dat';

export default function QuanTri() {
  const [phien, setPhien] = useState<{ dang_nhap: boolean; ten?: string } | null>(null);
  const [loi, setLoi] = useState('');

  useEffect(() => {
    docPhien()
      .then((p) => setPhien({ dang_nhap: p.dang_nhap, ten: p.ten }))
      .catch(() => setPhien({ dang_nhap: false }));
  }, []);

  if (!phien) return <div className="page"><p>{NHAN.dang_kiem_phien}</p></div>;
  if (!phien.dang_nhap) return <DangNhap onXong={(ten) => setPhien({ dang_nhap: true, ten })} />;
  return <BangDieuKhien ten={phien.ten ?? ''} loiChung={loi} setLoiChung={setLoi} onThoat={() => setPhien({ dang_nhap: false })} />;
}

/* -------------------------------------------------------------------------- */
/* Đăng nhập                                                                   */
/* -------------------------------------------------------------------------- */

function DangNhap({ onXong }: { onXong: (ten: string) => void }) {
  const [ten, setTen] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [loi, setLoi] = useState('');
  const [dangGui, setDangGui] = useState(false);

  const gui = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoi('');
    setDangGui(true);
    try {
      const p = await dangNhap(ten, matKhau);
      onXong(p.ten ?? ten);
    } catch (err) {
      const q = err as QuanTriError;
      setLoi(q.status === 429 ? NHAN.dang_bi_khoa : (q.chiTiet[0] ?? NHAN.dang_nhap_sai));
    } finally {
      setDangGui(false);
    }
  };

  return (
    <div className="page qt-dangnhap">
      <form className="card qt-form-dangnhap" onSubmit={gui}>
        <h1>{NHAN.tieu_de}</h1>
        <p className="qt-mota">{NHAN.dang_nhap_goi_y}</p>
        <label>
          {NHAN.ten_dang_nhap}
          <input value={ten} onChange={(e) => setTen(e.currentTarget.value)} autoComplete="username" autoFocus />
        </label>
        <label>
          {NHAN.mat_khau}
          <input type="password" value={matKhau} onChange={(e) => setMatKhau(e.currentTarget.value)} autoComplete="current-password" />
        </label>
        {loi && <p className="qt-loi" role="alert">{loi}</p>}
        <button type="submit" className="btn" disabled={dangGui || !ten || !matKhau}>
          {dangGui ? NHAN.dang_dang_nhap : NHAN.dang_nhap}
        </button>
      </form>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Bảng điều khiển                                                             */
/* -------------------------------------------------------------------------- */

function BangDieuKhien({
  ten,
  loiChung,
  setLoiChung,
  onThoat,
}: {
  ten: string;
  loiChung: string;
  setLoiChung: (s: string) => void;
  onThoat: () => void;
}) {
  const [tab, setTab] = useState<Tab>('noi-dung');
  const [nhap, setNhap] = useState<BanNhap | null>(null);
  const [dangSua, setDangSua] = useState<TaiLieuKey>('site');
  const [noiDung, setNoiDung] = useState<ToanBoNoiDung | null>(null);
  /** Bản nháp dữ liệu nặng (mực nước theo năm) — thay bằng bản nháp server trả về nếu có. */
  const [duLieuNang, setDuLieuNang] = useState<{ y0: number; d: Array<Array<number | null>> } | null>(null);
  const [banDa, setBanDa] = useState<ToanBoNoiDung | null>(null);
  const [thongBao, setThongBao] = useState('');
  const [xemTruoc, setXemTruoc] = useState(false);

  const nap = useCallback(async () => {
    try {
      const d = await docBanNhap();
      setNhap(d);
      setNoiDung(d.noi_dung);
      /* Bản đã xuất bản để soát thay đổi (đọc qua API công khai từng tài liệu). */
      const da = await Promise.all(
        DS_TAI_LIEU.map(async (k) => [k, await fetch(`/api/content/${k}`).then((r) => r.json())] as const),
      );
      setBanDa(Object.fromEntries(da) as ToanBoNoiDung);
    } catch (err) {
      hienLoi(err, setLoiChung);
    }
  }, [setLoiChung]);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const d = await docBanNhap();
        if (!live) return;
        setNhap(d);
        const da = await Promise.all(
          DS_TAI_LIEU.map(async (k) => [k, await fetch(`/api/content/${k}`).then((r) => r.json())] as const),
        );
        setBanDa(Object.fromEntries(da) as ToanBoNoiDung);
        setNoiDung(d.noi_dung);
        const duLieu = (d as { du_lieu?: { y0: number; d: Array<Array<number | null>> } | null }).du_lieu;
        if (duLieu && typeof duLieu.y0 === 'number' && Array.isArray(duLieu.d)) {
          setDuLieuNang(duLieu);
        } else {
          /* Chưa sửa bảng mực nước: đọc bản đang xuất bản để hiện/xuất CSV. */
          const r = await fetch('/data/mucnuoc.json');
          if (r.ok) {
            const j = (await r.json()) as { y0: number; d: Array<Array<number | null>> };
            if (live) setDuLieuNang(j);
          }
        }
      } catch (err) {
        if (live) hienLoi(err, setLoiChung);
      }
    })();
    return () => {
      live = false;
    };
    // `setLoiChung` là hàm setter ổn định từ component cha.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!nhap || !noiDung) return <div className="page"><p>{NHAN.dang_tai}</p></div>;

  const daSua = banDa ? DS_TAI_LIEU.filter((k) => JSON.stringify(noiDung[k]) !== JSON.stringify(banDa[k])) : [];

  const ghi = (v: unknown) => setNoiDung({ ...noiDung, [dangSua]: v });

  const luu = async () => {
    setThongBao('');
    try {
      await luuBanNhap(noiDung);
      /* Bảng mực nước nằm ngoài content/ — lưu kèm nếu đã có dữ liệu. */
      if (duLieuNang) await luuBanNhapDuLieu(duLieuNang);
      setThongBao(NHAN.da_luu_nhap);
    } catch (err) {
      hienLoi(err, setLoiChung);
    }
  };

  const phatHanh = async () => {
    setThongBao('');
    try {
      const r = await xuatBan(noiDung, NHAN.nhan_xuat_ban(ten));
      setThongBao(NHAN.da_xuat_ban(r.id));
      setBanDa(noiDung);
    } catch (err) {
      hienLoi(err, setLoiChung);
    }
  };

  const thoat = async () => {
    await dangXuat();
    onThoat();
  };

  return (
    <div className="page qt">
      <header className="qt-dau">
        <div>
          <h1>{NHAN.tieu_de}</h1>
          <p className="qt-mota">{NHAN.chao(ten)}</p>
        </div>
        <div className="qt-dau-nut">
          <span className={`qt-chip${daSua.length ? ' on' : ''}`}>{NHAN.so_tai_lieu_sua(daSua.length)}</span>
          <button type="button" className="btn sm" onClick={() => void luu()}>{NHAN.luu_nhap}</button>
          <button type="button" className="btn sm" onClick={() => void phatHanh()}>{NHAN.xuat_ban}</button>
          <button type="button" className="btn sm ghost" onClick={() => void thoat()}>{NHAN.dang_xuat}</button>
        </div>
      </header>

      {loiChung && <p className="qt-loi" role="alert">{loiChung}</p>}
      {thongBao && <p className="qt-ok" role="status">{thongBao}</p>}

      <nav className="seg qt-tabs" aria-label={NHAN.dieu_huong}>
        {(['noi-dung', 'bang-so', 'tep', 'lich-su', 'nhat-ky', 'cai-dat'] as Tab[]).map((t) => (
          <button key={t} type="button" className="btn sm" aria-pressed={tab === t} onClick={() => setTab(t)}>
            {NHAN.tab[t]}
          </button>
        ))}
      </nav>

      {tab === 'noi-dung' && (
        <div className="qt-noi-dung">
          <aside className="qt-ds" aria-label={NHAN.ds_tai_lieu}>
            {DS_TAI_LIEU.map((k) => (
              <button key={k} type="button" className={`btn sm${dangSua === k ? ' on' : ''}`} aria-pressed={dangSua === k} onClick={() => setDangSua(k)}>
                {NHAN.tai_lieu[k] ?? k}
                {daSua.includes(k) && <span className="qt-cham" aria-label={NHAN.co_sua} />}
              </button>
            ))}
          </aside>
          <section className="qt-form-vung" aria-label={NHAN.tai_lieu[dangSua] ?? dangSua}>
            <div className="qt-form-dau">
              <h2>{NHAN.tai_lieu[dangSua] ?? dangSua}</h2>
              <button type="button" className="btn sm ghost" aria-pressed={xemTruoc} onClick={() => setXemTruoc((v) => !v)}>
                {xemTruoc ? NHAN.sua : NHAN.xem_truoc}
              </button>
            </div>
            {xemTruoc ? (
              <pre className="qt-json" tabIndex={0}>{JSON.stringify(noiDung[dangSua], null, 2)}</pre>
            ) : (
              <FormSchema schema={SCHEMA[dangSua]} value={noiDung[dangSua]} onChange={ghi} />
            )}
          </section>
        </div>
      )}

      {tab === 'lich-su' && <LichSu onXong={nap} />}
      {tab === 'bang-so' && (
        <BangSoEditor
          noiDung={noiDung as Record<string, unknown>}
          dat={(k, v) => setNoiDung((cu) => (cu ? { ...cu, [k]: v } : cu))}
          mucNuoc={duLieuNang}
          datMucNuoc={(v) => setDuLieuNang(v)}
          onApDung={(n) => setThongBao(NHAN.bang_so.da_ap(n))}
        />
      )}
      {tab === 'tep' && <TepEditor onXong={async () => { await nap(); }} />}
      {tab === 'nhat-ky' && <NhatKy />}
      {tab === 'cai-dat' && <CaiDat />}
    </div>
  );
}

function hienLoi(err: unknown, setLoi: (s: string) => void): void {
  if (err instanceof QuanTriError) {
    setLoi(err.status === 422 ? `${NHAN.loi_schema} ${err.chiTiet.slice(0, 4).join(' · ')}` : err.chiTiet[0] ?? `Lỗi ${err.status}`);
  } else setLoi(String(err));
}

/* -------------------------------------------------------------------------- */
/* Lịch sử phiên bản                                                           */
/* -------------------------------------------------------------------------- */

function LichSu({ onXong }: { onXong: () => Promise<void> }) {
  const [ds, setDs] = useState<PhienBanTomTat[]>([]);
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const [khac, setKhac] = useState<Array<{ tai_lieu: string; duong: string; a: unknown; b: unknown }> | null>(null);
  const [loi, setLoi] = useState('');
  const [thanhCong, setTC] = useState('');

  const napDs = useCallback(async () => {
    try {
      const r = await danhSachPhienBan();
      setDs(r.versions);
      setB(r.versions[0]?.id ?? null);
      setA(r.versions[1]?.id ?? null);
    } catch (err) {
      hienLoi(err, setLoi);
    }
  }, []);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const r = await danhSachPhienBan();
        if (!live) return;
        setDs(r.versions);
        setB(r.versions[0]?.id ?? null);
        setA(r.versions[1]?.id ?? null);
      } catch (err) {
        if (live) hienLoi(err, setLoi);
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const soSanh = async () => {
    if (a == null || b == null) return;
    setLoi('');
    try {
      const r = await soSanhPhienBan(a, b);
      setKhac(r.khac_biet);
    } catch (err) {
      hienLoi(err, setLoi);
    }
  };

  const khoiPhuc = async (id: number) => {
    setTC('');
    try {
      await khoiPhucPhienBan(id);
      setTC(NHAN.da_khoi_phuc);
      await napDs();
      await onXong();
    } catch (err) {
      hienLoi(err, setLoi);
    }
  };

  return (
    <section className="qt-lichsu">
      <h2>{NHAN.tab['lich-su']}</h2>
      {loi && <p className="qt-loi" role="alert">{loi}</p>}
      {thanhCong && <p className="qt-ok qt-ok-ls" role="status">{thanhCong}</p>}
      <div className="qt-ss">
        <label>
          {NHAN.so_voi}
          <select value={a ?? ''} onChange={(e) => setA(Number(e.currentTarget.value))}>
            {ds.map((v) => (
              <option key={v.id} value={v.id}>#{v.id} · {v.nhan}</option>
            ))}
          </select>
        </label>
        <label>
          {NHAN.den}
          <select value={b ?? ''} onChange={(e) => setB(Number(e.currentTarget.value))}>
            {ds.map((v) => (
              <option key={v.id} value={v.id}>#{v.id} · {v.nhan}</option>
            ))}
          </select>
        </label>
        <button type="button" className="btn sm" onClick={() => void soSanh()}>{NHAN.so_sanh}</button>
      </div>

      {khac && (
        <div className="qt-khac">
          <h3>{NHAN.khac_biet(khac.length)}</h3>
          {khac.length === 0 ? (
            <p className="qt-mota">{NHAN.khong_khac}</p>
          ) : (
            <table className="spec-table">
              <thead><tr><th>{NHAN.cot_tai_lieu}</th><th>{NHAN.cot_duong}</th><th>{a}</th><th>{b}</th></tr></thead>
              <tbody>
                {khac.slice(0, 200).map((r, i) => (
                  <tr key={i}>
                    <td>{r.tai_lieu}</td>
                    <td><code>{r.duong}</code></td>
                    <td>{tomTat(r.a)}</td>
                    <td>{tomTat(r.b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <table className="spec-table qt-bang">
        <thead><tr><th>{NHAN.cot_so}</th><th>{NHAN.cot_nhan}</th><th>{NHAN.cot_luc}</th><th>{NHAN.cot_nguoi}</th><th /></tr></thead>
        <tbody>
          {ds.map((v) => (
            <tr key={v.id}>
              <td>#{v.id}</td>
              <td>{v.nhan}</td>
              <td>{new Date(v.thoi_diem).toLocaleString('vi-VN')}</td>
              <td>{v.nguoi}</td>
              <td>
                <button type="button" className="btn sm ghost" onClick={() => void khoiPhuc(v.id)}>{NHAN.khoi_phuc}</button>{' '}
                <button
                  type="button"
                  className="btn sm ghost"
                  onClick={() => void layPhienBan(v.id).then((p) => taiJson(`${v.id}.json`, p.noi_dung))}
                >
                  {NHAN.tai_ve}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function tomTat(v: unknown): string {
  /* `JSON.stringify(undefined)` trả `undefined` (không phải chuỗi) — khoá chỉ có ở một bên so sánh
     sẽ làm `.length` ném lỗi và cả khối so sánh không hiện. */
  if (v === undefined) return '—';
  const s = typeof v === 'string' ? v : (JSON.stringify(v) ?? '—');
  return s.length > 120 ? `${s.slice(0, 117)}…` : s;
}

function taiJson(ten: string, o: unknown): void {
  const url = URL.createObjectURL(new Blob([JSON.stringify(o, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = ten;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* -------------------------------------------------------------------------- */
/* Nhật ký                                                                     */
/* -------------------------------------------------------------------------- */

function NhatKy() {
  const [ds, setDs] = useState<NhatKyDong[]>([]);
  const [loi, setLoi] = useState('');
  useEffect(() => {
    docNhatKy()
      .then((r) => setDs(r.nhat_ky))
      .catch((err) => hienLoi(err, setLoi));
  }, []);
  return (
    <section>
      <h2>{NHAN.tab['nhat-ky']}</h2>
      {loi && <p className="qt-loi" role="alert">{loi}</p>}
      <table className="spec-table qt-bang">
        <thead><tr><th>{NHAN.cot_luc}</th><th>{NHAN.cot_nguoi}</th><th>{NHAN.cot_hanh_dong}</th><th>{NHAN.cot_chi_tiet}</th></tr></thead>
        <tbody>
          {ds.map((r) => (
            <tr key={r.id}>
              <td>{new Date(r.thoi_diem).toLocaleString('vi-VN')}</td>
              <td>{r.nguoi}</td>
              <td>{NHAN.hanh_dong[r.hanh_dong] ?? r.hanh_dong}</td>
              <td><code>{tomTat(r.chi_tiet)}</code></td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Cài đặt: sao lưu, đổi mật khẩu                                              */
/* -------------------------------------------------------------------------- */

function CaiDat() {
  const [cu, setCu] = useState('');
  const [moi, setMoi] = useState('');
  const [loi, setLoi] = useState('');
  const [ok, setOk] = useState('');

  const doi = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoi('');
    setOk('');
    try {
      await doiMatKhau(cu, moi);
      setOk(NHAN.da_doi_mat_khau);
      setCu('');
      setMoi('');
    } catch (err) {
      hienLoi(err, setLoi);
    }
  };

  const saoLuu = async () => {
    setLoi('');
    try {
      const blob = await taiSaoLuu();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'HoaTrung-Twin_NoiDung.zip';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setOk(NHAN.da_sao_luu);
    } catch (err) {
      hienLoi(err, setLoi);
    }
  };

  return (
    <section className="qt-caidat">
      <h2>{NHAN.tab['cai-dat']}</h2>
      {loi && <p className="qt-loi" role="alert">{loi}</p>}
      {ok && <p className="qt-ok" role="status">{ok}</p>}
      <form className="card qt-doi-mk" onSubmit={doi}>
        <h3>{NHAN.doi_mat_khau}</h3>
        <label>{NHAN.mat_khau_cu}<input type="password" value={cu} onChange={(e) => setCu(e.currentTarget.value)} autoComplete="current-password" /></label>
        <label>{NHAN.mat_khau_moi}<input type="password" value={moi} onChange={(e) => setMoi(e.currentTarget.value)} autoComplete="new-password" /></label>
        <p className="qt-mota">{NHAN.mat_khau_goi_y}</p>
        <button type="submit" className="btn" disabled={!cu || moi.length < 12}>{NHAN.doi_mat_khau}</button>
      </form>
      <div className="card qt-saoluu">
        <h3>{NHAN.sao_luu}</h3>
        <p className="qt-mota">{NHAN.sao_luu_goi_y}</p>
        <button type="button" className="btn" onClick={() => void saoLuu()}>{NHAN.tai_zip}</button>
      </div>
    </section>
  );
}
