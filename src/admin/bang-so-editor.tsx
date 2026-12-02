/**
 * bang-so-editor.tsx — bộ sửa bảng số trong trang quản trị (bước 10.4).
 *
 * Ba bảng: Z~F~V (2014/2023), đường quá trình 5 trận lũ, mực nước thực đo theo năm.
 * Nhập/xuất CSV, xem trước dạng bảng, **cảnh báo** tính hợp lệ (Z tăng, F ≥ 0, V tăng, thời gian
 * tăng, số ngày/năm) — không tự sửa số. "Áp dụng" chỉ ghi vào BẢN NHÁP của trang quản trị;
 * người dùng vẫn phải bấm "Xuất bản" ở thanh trên.
 *
 * Toàn bộ parse/kiểm nằm ở `bang-so.ts` (thuần, có test khứ hồi).
 */
import { useState } from 'react';
import type { DieuTietT } from '@shared/dieu-tiet.ts';
import type { MoPhongLuT } from '@shared/mo-phong-lu.ts';
import { isLeap } from '../engine/wl-stats.ts';
import {
  csvRaMucNuoc,
  csvRaQuaTrinh,
  csvRaZfv,
  kiemMucNuoc,
  kiemQuaTrinh,
  kiemZfv,
  mucNuocRaCsv,
  phanTichCsv,
  quaTrinhRaCsv,
  zfvRaCsv,
  type CanhBao,
} from './bang-so.ts';
import { NHAN } from './quan-tri-nhan.ts';

export type KhoaBang =
  | 'zfv_z14'
  | 'zfv_z23'
  | 'flood'
  | 'mucnuoc';

interface Props {
  /** Toàn bộ nội dung nháp (sửa tại chỗ qua `dat`). */
  noiDung: Record<string, unknown>;
  dat: (khoa: string, giaTri: unknown) => void;
  /** Nội dung mực nước hiện tại (tệp dữ liệu nặng, không nằm trong content/). */
  mucNuoc: { y0: number; d: Array<Array<number | null>> } | null;
  datMucNuoc: (v: { y0: number; d: Array<Array<number | null>> }) => void;
  /** Báo số dòng vừa áp dụng (để trang hiện thông báo chung). */
  onApDung: (n: number) => void;
}

export function BangSoEditor({ noiDung, dat, mucNuoc, datMucNuoc, onApDung }: Props) {
  const n = NHAN.bang_so;
  const [khoa, setKhoa] = useState<KhoaBang>('zfv_z14');
  const [tran, setTran] = useState(() => (noiDung['mo-phong-lu'] as MoPhongLuT | undefined)?.tran[0]?.khoa ?? 'p1');
  const [loi, setLoi] = useState('');
  const [canh, setCanh] = useState<CanhBao[]>([]);

  const dt = noiDung['dieu-tiet'] as DieuTietT | undefined;
  const mpl = noiDung['mo-phong-lu'] as MoPhongLuT | undefined;

  /* ------------------------------ dữ liệu đang sửa ------------------------------ */
  const duLieuHienTai = (): { csv: string; soDong: number } => {
    if (khoa === 'zfv_z14' || khoa === 'zfv_z23') {
      const b = dt?.bang_zfv[khoa === 'zfv_z14' ? 'z14' : 'z23'] ?? [];
      return { csv: zfvRaCsv(b), soDong: b.length };
    }
    if (khoa === 'flood') {
      const t = mpl?.tran.find((x) => x.khoa === tran);
      const d = t?.duong ?? [];
      return { csv: quaTrinhRaCsv(d), soDong: d.length };
    }
    const d = mucNuoc?.d ?? [];
    return { csv: mucNuocRaCsv(mucNuoc?.y0 ?? 1990, d, isLeap), soDong: d.length };
  };

  /* ------------------------------ tải CSV ------------------------------ */
  const taiCsv = () => {
    const { csv } = duLieuHienTai();
    const ten =
      khoa === 'flood' ? `MoPhongLu_${tran}.csv` : khoa === 'mucnuoc' ? 'MucNuoc_theo_nam.csv' : `ZFV_${khoa}.csv`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = ten;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  /* ------------------------------ nhập CSV ------------------------------ */
  const napTep = async (tep: File) => {
    setLoi('');
    setCanh([]);
    let text: string;
    try {
      text = await tep.text();
    } catch {
      setLoi(n.loi_doc);
      return;
    }
    const { dong, loi: loiDoc } = phanTichCsv(text);
    if (loiDoc.length) {
      setLoi(`${n.loi_doc}: ${loiDoc.slice(0, 3).join(' · ')}`);
      return;
    }
    if (!dong.length) {
      setLoi(n.loi_doc);
      return;
    }

    if (khoa === 'zfv_z14' || khoa === 'zfv_z23') {
      const kiem = kiemZfv(dong);
      setCanh(kiem);
      const so = csvRaZfv(dong);
      if (!dt) return;
      const tenBang = khoa === 'zfv_z14' ? 'z14' : 'z23';
      dat('dieu-tiet', { ...dt, bang_zfv: { ...dt.bang_zfv, [tenBang]: so } });
      onApDung(so.length);
      return;
    }
    if (khoa === 'flood') {
      const kiem = kiemQuaTrinh(dong);
      setCanh(kiem);
      const so = csvRaQuaTrinh(dong);
      if (!mpl) return;
      dat('mo-phong-lu', {
        ...mpl,
        tran: mpl.tran.map((x) => (x.khoa === tran ? { ...x, duong: so } : x)),
      });
      onApDung(so.length);
      return;
    }
    /* Mực nước: dữ liệu nặng, không thuộc content/ — ghi vào bản nháp dữ liệu của trang. */
    const kiem = kiemMucNuoc(dong, (nam) => (isLeap(nam) ? 366 : 365), mucNuoc?.y0 ?? 1990);
    setCanh(kiem);
    const lai = csvRaMucNuoc(dong, mucNuoc?.y0 ?? 1990, isLeap);
    datMucNuoc(lai);
    onApDung(lai.d.length);
  };

  const { csv, soDong } = duLieuHienTai();
  const xemTruoc = csv.split('\r\n').slice(0, 9);

  return (
    <section className="qt-bangso">
      <h2>{n.tieu_de}</h2>
      <p className="qt-mota">{n.mo_ta}</p>

      <div className="qt-bs-chon">
        <label>
          {n.chon_bang}
          <select value={khoa} onChange={(e) => { setKhoa(e.currentTarget.value as KhoaBang); setCanh([]); setLoi(''); }}>
            {(['zfv_z14', 'zfv_z23', 'flood', 'mucnuoc'] as KhoaBang[]).map((k) => (
              <option key={k} value={k}>{n.bang[k]}</option>
            ))}
          </select>
        </label>
        {khoa === 'flood' && mpl && (
          <label>
            {n.chon_tran}
            <select value={tran} onChange={(e) => { setTran(e.currentTarget.value); setCanh([]); }}>
              {mpl.tran.map((t) => (
                <option key={t.khoa} value={t.khoa}>{t.nhan}</option>
              ))}
            </select>
          </label>
        )}
        <span className="qt-mota">{soDong} dòng</span>
      </div>

      <div className="qt-bs-nut">
        <button type="button" className="btn sm" onClick={taiCsv}>{n.xuat_csv}</button>
        <label className="btn sm qt-nhap">
          {n.nhap_csv}
          <input
            type="file"
            accept=".csv,text/csv"
            aria-label={n.nhap_csv}
            onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) void napTep(f);
              e.currentTarget.value = '';
            }}
          />
        </label>
      </div>

      {loi && <p className="qt-loi" role="alert">{loi}</p>}

      <div className="qt-bs-xem">
        <h3>{n.xem}</h3>
        <pre className="qt-json" tabIndex={0}>{xemTruoc.join('\n')}{csv.split('\r\n').length > 9 ? '\n…' : ''}</pre>
      </div>

      <div className={canh.length ? 'qt-canh qt-canh-co' : 'qt-canh'} role="status" aria-live="polite">
        <b>{canh.length ? n.canh_bao(canh.length) : n.khong_canh_bao}</b>
        {canh.length > 0 && (
          <ul>
            {canh.slice(0, 20).map((c, i) => (
              <li key={i}>{n.dong} {c.dong}: {c.noi_dung}</li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
