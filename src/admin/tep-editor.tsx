/**
 * tep-editor.tsx — quản lý tệp trong quản trị (bước 10.5).
 *
 * Ba mục:
 *  - **Bộ địa hình**: chọn một bộ trong `content/dia-hinh.json`, chọn tệp `z/src/ho` mới.
 *  - **Bộ BIM**: tệp `b64` + `eb64`.
 *  - **Ảnh**: một tệp PNG/JPEG/WebP.
 *
 * Server tự kiểm giải nén + kích thước theo siêu dữ liệu (`server/files.ts`); lỗi hiện nguyên
 * danh sách để người dùng biết chính xác tệp nào sai và cần bao nhiêu byte.
 */
import { useEffect, useState } from 'react';
import { NHAN } from './quan-tri-nhan.ts';
import { docDanhMucTep, taiTepAnh, taiTepBim, taiTepDiaHinh, khoiPhucZip, taiSaoLuu, QuanTriError } from './quan-tri-client.ts';

export function TepEditor({ onXong }: { onXong: () => Promise<void> }) {
  const n = NHAN.tep;
  const [bo, setBo] = useState<Array<{ id: string; ten: string; nx: number; ny: number }>>([]);
  const [id, setId] = useState('');
  const [tep, setTep] = useState<{ z?: File; src?: File; ho?: File; b64?: File; eb64?: File; anh?: File; zip?: File }>({});
  const [loi, setLoi] = useState('');
  const [ok, setOk] = useState('');
  const [dangGui, setDangGui] = useState(false);

  useEffect(() => {
    let live = true;
    docDanhMucTep()
      .then((r) => {
        if (!live) return;
        const ds = (r.dia_hinh as Array<{ id: string; ten: string; nx: number; ny: number }>).map((b) => ({ id: b.id, ten: b.ten, nx: b.nx, ny: b.ny }));
        setBo(ds);
        setId(ds[0]?.id ?? '');
      })
      .catch((err) => {
        if (live) setLoi((err as QuanTriError).chiTiet[0] ?? n.loi);
      });
    return () => {
      live = false;
    };
  }, [n.loi]);

  const chay = async (f: () => Promise<void>) => {
    setLoi('');
    setOk('');
    setDangGui(true);
    try {
      await f();
    } catch (err) {
      const q = err as QuanTriError;
      setLoi(q.chiTiet.length ? `${n.loi} ${q.chiTiet.join(' · ')}` : `${n.loi} (${q.status})`);
    } finally {
      setDangGui(false);
    }
  };

  const boDangChon = bo.find((b) => b.id === id);

  return (
    <section className="qt-tep">
      <h2>{n.tieu_de}</h2>
      <p className="qt-mota">{n.mo_ta}</p>
      {loi && <p className="qt-loi" role="alert">{loi}</p>}
      {ok && <p className="qt-ok" role="status">{ok}</p>}

      <div className="card qt-tep-khoi">
        <h3>{n.dia_hinh}</h3>
        <label>
          {n.chon_bo}
          <select value={id} onChange={(e) => setId(e.currentTarget.value)}>
            {bo.map((b) => (
              <option key={b.id} value={b.id}>{b.ten} · {b.nx}×{b.ny}</option>
            ))}
          </select>
        </label>
        {boDangChon && (
          <p className="qt-mota">
            {n.can}
            {` z = ${boDangChon.nx * boDangChon.ny * 2} B · src = ${boDangChon.nx * boDangChon.ny} B`}
          </p>
        )}
        {(['z', 'src', 'ho'] as const).map((k) => (
          <label key={k} className="qt-tep-chon">
            {k}
            <input type="file" aria-label={`Tệp ${k}`} onChange={(e) => setTep({ ...tep, [k]: e.currentTarget.files?.[0] })} />
          </label>
        ))}
        <button
          type="button"
          className="btn sm"
          disabled={dangGui || !id || !(tep.z || tep.src || tep.ho)}
          onClick={() =>
            void chay(async () => {
              await taiTepDiaHinh(id, { z: tep.z, src: tep.src, ho: tep.ho });
              setOk(n.da_thay);
            })
          }
        >
          {n.tai_len}
        </button>
      </div>

      <div className="card qt-tep-khoi">
        <h3>{n.bim}</h3>
        {(['b64', 'eb64'] as const).map((k) => (
          <label key={k} className="qt-tep-chon">
            {k}
            <input type="file" aria-label={`Tệp ${k}`} onChange={(e) => setTep({ ...tep, [k]: e.currentTarget.files?.[0] })} />
          </label>
        ))}
        <button
          type="button"
          className="btn sm"
          disabled={dangGui || !(tep.b64 || tep.eb64)}
          onClick={() =>
            void chay(async () => {
              await taiTepBim({ b64: tep.b64, eb64: tep.eb64 });
              setOk(n.da_thay);
            })
          }
        >
          {n.tai_len}
        </button>
      </div>

      <div className="card qt-tep-khoi">
        <h3>{n.anh}</h3>
        <label className="qt-tep-chon">
          PNG / JPEG / WebP
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Tệp ảnh" onChange={(e) => setTep({ ...tep, anh: e.currentTarget.files?.[0] })} />
        </label>
        <button
          type="button"
          className="btn sm"
          disabled={dangGui || !tep.anh}
          onClick={() =>
            void chay(async () => {
              const r = await taiTepAnh(tep.anh as File);
              setOk(`${n.da_thay} (${r.loai}, ${Math.round(r.bytes / 1024)} KB)`);
            })
          }
        >
          {n.tai_len}
        </button>
      </div>

      <div className="card qt-tep-khoi">
        <h3>{n.khoi_phuc}</h3>
        <p className="qt-mota">{n.khoi_phuc_go_y}</p>
        <label className="qt-tep-chon">
          .zip
          <input type="file" accept=".zip,application/zip" aria-label="Tệp zip khôi phục" onChange={(e) => setTep({ ...tep, zip: e.currentTarget.files?.[0] })} />
        </label>
        <div className="qt-tep-nut">
          <button
            type="button"
            className="btn sm"
            disabled={dangGui || !tep.zip}
            onClick={() =>
              void chay(async () => {
                const r = await khoiPhucZip(tep.zip as File);
                setOk(`${n.da_khoi_phuc} ${r.tai_lieu.join(', ')}${r.canh_bao.length ? ` — ${r.canh_bao.join('; ')}` : ''}`);
                await onXong();
              })
            }
          >
            {n.khoi_phuc}
          </button>
          <button
            type="button"
            className="btn sm ghost"
            disabled={dangGui}
            onClick={() =>
              void chay(async () => {
                const blob = await taiSaoLuu();
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'HoaTrung-Twin_NoiDung.zip';
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                setOk(n.da_sao_luu);
              })
            }
          >
            {n.sao_luu}
          </button>
        </div>
      </div>
    </section>
  );
}
