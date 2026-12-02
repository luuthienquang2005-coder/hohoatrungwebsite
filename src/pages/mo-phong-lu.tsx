/**
 * mo-phong-lu.tsx — màn "Mô phỏng lũ" (hash cũ `#mophonglu`).
 *
 * Port `reference/js/07-flood-routing-sim.js`: 5 trận, điều tiết qua tràn tự do bằng
 * `simulateFlood()` (`src/engine/routing.ts`, golden đã khớp), phát lại 0,5×–4×, 4 KPI + pha,
 * biểu đồ hai trục ba mốc. D4: luôn dùng Z~F~V 2014 và ghi rõ; D5: bảng "Mô hình ↔ Thiết kế"
 * lấy REP từ hồ sơ, trình bày như hai nguồn — không tính lại bằng m của BIM.
 *
 * Mọi nhãn lấy từ `content/mo-phong-lu.json` + `content/ui.json`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useSearchParams } from 'react-router';
import type { MoPhongLuT } from '@shared/mo-phong-lu.ts';
import { ZfvBundleSchema, type ZfvBundleT } from '@shared/dieu-tiet.ts';
import type { UiT } from '@shared/ui.ts';
import type { FloodSimResult } from '../engine/types.ts';
import { useApp } from '../app/app-ctx.ts';
import { useContentMany } from '../content/useContentMany.ts';
import { useDataJson, DU_LIEU } from '../content/useDataJson.ts';
import { PageError, PageLoading } from '../components/page-states.tsx';
import { useCanvas } from '../viewers/charts/canvas.ts';
import { veBieuDoLu, type FloodHinhHoc, type MocLu } from '../viewers/charts/flood-chart.ts';
import { simulateFlood } from '../engine/routing.ts';
import { gioPhut, vn } from '../engine/format.ts';
import { dienMau } from '../engine/template.ts';
import { KHOA, docChu, luu } from '../state/muc-nuoc.ts';
import '../styles/mo-phong-lu.css';

function nhanTocDo(spd: number): string {
  return `${vn(spd, 1)}×`;
}

/** Chỉ số bước thời gian đang xem — nguyên văn `idx()` của bản gốc. */
function chiSo(sim: FloodSimResult, tp: number): number {
  return Math.min(sim.t.length - 1, Math.max(0, Math.round((tp / sim.tend) * (sim.t.length - 1))));
}

export default function MoPhongLu() {
  const { ui } = useApp();
  const { data, loading, error } = useContentMany(['mo-phong-lu'] as const);
  const zfv = useDataJson(DU_LIEU.zfv, ZfvBundleSchema, 'bảng Z~F~V');

  if (loading || zfv.loading) return <div className="page"><PageLoading inline /></div>;
  if (error || !data || zfv.error || !zfv.data) {
    return (
      <div className="page">
        <PageError error={error ?? null} />
        {zfv.error && <pre className="err-detail">{zfv.error.message}</pre>}
      </div>
    );
  }

  return <MoPhongLuKhoi ml={data['mo-phong-lu']} bang={zfv.data} ui={ui} />;
}

function MoPhongLuKhoi({ ml, bang, ui }: { ml: MoPhongLuT; bang: ZfvBundleT; ui: UiT }) {
  const [params] = useSearchParams();
  const khoaHopLe = useMemo(() => ml.tran.map((t) => t.khoa), [ml.tran]);
  /** `?tran=` (kịch bản trình chiếu) ưu tiên hơn lựa chọn đã lưu. */
  const [f, setF] = useState(() => {
    const q = params.get('tran');
    if (q && khoaHopLe.includes(q)) return q;
    return docChu(KHOA.tranLu, khoaHopLe) ?? ml.mac_dinh.f;
  });
  const [tp, setTp] = useState(ml.mac_dinh.tp);
  const [play, setPlay] = useState(() => params.get('play') === '1' || ml.mac_dinh.play);
  const [spd, setSpd] = useState(ml.mac_dinh.spd || ml.phat_lai.toc_do_mac_dinh);
  const chayRef = useRef(0);
  const lucRef = useRef(0);
  const tpRef = useRef(ml.mac_dinh.tp);
  useEffect(() => { tpRef.current = tp; }, [tp]);

  const tran = useMemo(() => ml.tran.find((t) => t.khoa === f) ?? ml.tran[0], [ml.tran, f]);
  const tab = bang[ml.bang_zfv];
  const tham = ml.tham_so;
  const sim = useMemo(
    () => (tran ? simulateFlood(tran.duong, tab, { zbt: tham.zbt, B: tham.B, m: tham.m, g: tham.g, dt: tham.dt_s }) : null),
    [tran, tab, tham],
  );
  const i = sim ? chiSo(sim, tp) : 0;

  /* Vòng phát lại — `dtm*spd*tend/giay_o_1x` như bản gốc (`tick`). */
  const dungPhat = useCallback(() => {
    cancelAnimationFrame(chayRef.current);
    chayRef.current = 0;
    lucRef.current = 0;
    setPlay(false);
  }, []);

  useEffect(() => {
    if (!play || !sim) {
      cancelAnimationFrame(chayRef.current);
      chayRef.current = 0;
      lucRef.current = 0;
      return;
    }
    const tend = sim.tend;
    const nhipDo = tend / ml.phat_lai.giay_o_1x;
    const buoc = (now: number) => {
      const dtm = lucRef.current ? (now - lucRef.current) / 1000 : 0;
      lucRef.current = now;
      const moi = tpRef.current + dtm * spd * nhipDo;
      if (moi >= tend) {
        tpRef.current = tend;
        setTp(tend);
        setPlay(false);
        chayRef.current = 0;
        return;
      }
      tpRef.current = moi;
      setTp(moi);
      chayRef.current = requestAnimationFrame(buoc);
    };
    chayRef.current = requestAnimationFrame(buoc);
    return () => {
      cancelAnimationFrame(chayRef.current);
      chayRef.current = 0;
      lucRef.current = 0;
    };
  }, [play, sim, spd, ml.phat_lai.giay_o_1x]);

  useEffect(() => {
    luu(KHOA.tranLu, f);
  }, [f]);

  const datTp = (v: number) => {
    tpRef.current = v;
    setTp(v);
  };

  const doiTran = (khoa: string) => {
    dungPhat();
    setF(khoa);
    datTp(0);
    setPlay(true);
  };

  const nutChay = () => {
    if (!sim) return;
    if (play) {
      dungPhat();
      return;
    }
    if (tp >= sim.tend) datTp(0);
    setPlay(true);
  };

  const chayLai = () => {
    dungPhat();
    datTp(0);
    setPlay(true);
  };

  const keoThanh = (GiaTri: number) => {
    if (!sim) return;
    dungPhat();
    datTp((GiaTri / 1000) * sim.tend);
  };

  /* Biểu đồ ---------------------------------------------------------------- */
  const hinh = useRef<FloodHinhHoc | null>(null);
  const cv = useCanvas(
    (ctx, w, h) => {
      if (!sim) return;
      hinh.current = veBieuDoLu(ctx, w, h, { sim, i, moc: ml.moc as MocLu[] });
    },
    [sim, i, ml.moc],
  );

  const keoBieuDo = (e: { clientX: number; currentTarget: HTMLCanvasElement }) => {
    const g = hinh.current;
    if (!g || !sim) return;
    const r = e.currentTarget.getBoundingClientRect();
    const t = ((e.clientX - r.left - g.L) / g.pw) * sim.tend;
    keoThanh(Math.round((Math.max(0, Math.min(sim.tend, t)) / sim.tend) * 1000));
  };

  /* KPI -------------------------------------------------------------------- */
  const pha = !sim || i === 0
    ? ml.nhan.pha.bat_dau
    : i === sim.t.length - 1
      ? ml.nhan.pha.ket_thuc
      : i < sim.iQi
        ? ml.nhan.pha.dang_len
        : ml.nhan.pha.dang_rut;
  const giaTri = (a: Float64Array | undefined, k: number) => (a && a[k] != null ? (a[k] as number) : NaN);

  /* Bảng Mô hình ↔ Thiết kế (D5) ------------------------------------------ */
  const hangKiemChung = useMemo(() => {
    if (!ml.hien_bang_kiem_chung) return [];
    return ml.tran.flatMap((t) => {
      const rep = ml.rep_thiet_ke[t.khoa];
      if (!rep) return [];
      const kq = simulateFlood(t.duong, tab, { zbt: tham.zbt, B: tham.B, m: tham.m, g: tham.g, dt: tham.dt_s });
      return [{ ten: t.nhan, zMh: kq.z[kq.iZ] as number, zTk: rep[0], qMh: kq.qo[kq.iQo] as number, qTk: rep[1] }];
    });
  }, [ml.tran, ml.rep_thiet_ke, ml.hien_bang_kiem_chung, tab, tham]);

  return (
    <div className="page mo-phong-lu">
      <section className="card fl-chinh" aria-labelledby="fl-tieu-de">
        <div className="dt-hd">
          <h2 id="fl-tieu-de">{ml.tieu_de}</h2>
        </div>

        <div className="fl-chon" role="group" aria-label={ui.mo_phong_lu.chon_tran}>
          {ml.tran.map((t) => (
            <button key={t.khoa} type="button" className={`btn sm${t.khoa === f ? ' on' : ''}`} aria-pressed={t.khoa === f} onClick={() => doiTran(t.khoa)}>
              {t.nhan}
            </button>
          ))}
        </div>

        <div className="fl-nut">
          <button type="button" className="btn chay" onClick={nutChay}>
            {play ? <Pause size={16} aria-hidden /> : tp >= (sim?.tend ?? 0) ? <RotateCcw size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            {play ? ui.mo_phong_lu.dung : tp >= (sim?.tend ?? 0) ? ui.mo_phong_lu.chay_lai : ui.mo_phong_lu.chay}
          </button>
          <button type="button" className="btn" onClick={chayLai}><RotateCcw size={16} aria-hidden />{ui.mo_phong_lu.chay_lai}</button>
          <div className="seg" role="group" aria-label={ui.mo_phong_lu.chon_toc_do}>
            {ml.phat_lai.toc_do.map((v) => (
              <button key={v} type="button" className={`btn sm${Math.abs(spd - v) < 1e-9 ? ' on' : ''}`} aria-pressed={Math.abs(spd - v) < 1e-9} onClick={() => setSpd(v)}>
                {nhanTocDo(v)}
              </button>
            ))}
          </div>
        </div>

        <div className="spec-strip fl-kpi">
          <div>
            <span className="l">{ml.nhan.thoi_diem}</span>
            <b id="flT">{vn(giaTri(sim?.t, i), 1)}<small> {ml.nhan.don_vi_gio}</small></b>
            <span className="s" id="flPh">{pha}</span>
          </div>
          <div>
            <span className="l">{ml.nhan.luu_luong_den}</span>
            <b id="flQi">{vn(giaTri(sim?.qi, i), 1)}<small> {ui.chung.don_vi_luu_luong}</small></b>
            <span className="s" id="flQiM">{dienMau(ui.mo_phong_lu.mau.dinh_den, { q: vn(giaTri(sim?.qi, sim?.iQi ?? 0), 1), luc: gioPhut(giaTri(sim?.t, sim?.iQi ?? 0)) })}</span>
          </div>
          <div>
            <span className="l">{ml.nhan.luu_luong_xa}</span>
            <b id="flQo">{vn(giaTri(sim?.qo, i), 1)}<small> {ui.chung.don_vi_luu_luong}</small></b>
            <span className="s" id="flQoM">{dienMau(ui.mo_phong_lu.mau.lon_nhat_xa, { q: vn(giaTri(sim?.qo, sim?.iQo ?? 0), 1) })}</span>
          </div>
          <div>
            <span className="l">{ml.nhan.muc_nuoc}</span>
            <b id="flZ">+{vn(giaTri(sim?.z, i))}<small> {ui.chung.don_vi_m}</small></b>
            <span className="s" id="flZM">{dienMau(ui.mo_phong_lu.mau.cao_nhat_z, { z: vn(giaTri(sim?.z, sim?.iZ ?? 0)) })}</span>
          </div>
        </div>

        <div className="fl-thoi-gian">
          <label htmlFor="flR" className="lbl">{ui.mo_phong_lu.chon_thoi_diem}</label>
          <input
            id="flR"
            className="fl-range"
            type="range"
            min={0}
            max={1000}
            step={1}
            value={sim ? Math.round((tp / sim.tend) * 1000) : 0}
            onChange={(e) => keoThanh(Number(e.currentTarget.value))}
            aria-valuetext={`${vn(tp, 1)} ${ml.nhan.don_vi_gio}`}
          />
          <span className="fl-gio">{vn(tp, 1)} {ml.nhan.don_vi_gio}</span>
        </div>

        <div className="fl-bieu-do">
          <canvas
            ref={cv}
            className="fl-canvas"
            role="img"
            aria-label={`${ml.tieu_de}: ${ui.a11y.bieu_do_thay_the}: ${ml.nhan.luu_luong_den}, ${ml.nhan.luu_luong_xa}, ${ml.nhan.muc_nuoc}`}
            onPointerDown={keoBieuDo}
            onPointerMove={(e) => { if (e.buttons === 1) keoBieuDo(e); }}
          />
        </div>

        <div className="fl-chan">
          <span className="note fl-nguon">{ml.nhan_bang_zfv}</span>
          <div className="fl-legend">
            <span><i style={{ ['--c' as string]: 'var(--flQi)' }} />{ui.mo_phong_lu.legend_den}</span>
            <span><i style={{ ['--c' as string]: 'var(--flQo)' }} />{ui.mo_phong_lu.legend_xa}</span>
            <span><i style={{ ['--c' as string]: 'var(--flZ)' }} />{ui.mo_phong_lu.legend_z}</span>
          </div>
        </div>
      </section>

      {ml.hien_bang_kiem_chung && hangKiemChung.length > 0 && (
        <section className="card fl-so-sanh" aria-labelledby="fl-bang-tieu-de">
          <div className="dt-hd"><h2 id="fl-bang-tieu-de">{ui.mo_phong_lu.bang_title}</h2></div>
          <div className="scr">
            <table className="spec-table fl-bang">
              <thead>
                <tr>
                  <th scope="col">{ui.mo_phong_lu.cot_tran}</th>
                  <th scope="col" className="n">{ui.mo_phong_lu.cot_z_mo_hinh}</th>
                  <th scope="col" className="n">{ui.mo_phong_lu.cot_z_thiet_ke}</th>
                  <th scope="col" className="n">{ui.mo_phong_lu.cot_q_mo_hinh}</th>
                  <th scope="col" className="n">{ui.mo_phong_lu.cot_q_thiet_ke}</th>
                </tr>
              </thead>
              <tbody>
                {hangKiemChung.map((r) => (
                  <tr key={r.ten}>
                    <th scope="row">{r.ten}</th>
                    {/* `data-nhan`: nhãn cột để bảng xếp dọc ở khung hẹp vẫn rõ số nào là gì. */}
                    <td className="n" data-nhan={ui.mo_phong_lu.cot_z_mo_hinh}>+{vn(r.zMh)}</td>
                    <td className="n" data-nhan={ui.mo_phong_lu.cot_z_thiet_ke}>+{vn(r.zTk)}</td>
                    <td className="n" data-nhan={ui.mo_phong_lu.cot_q_mo_hinh}>{vn(r.qMh, 1)}</td>
                    <td className="n" data-nhan={ui.mo_phong_lu.cot_q_thiet_ke}>{vn(r.qTk, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">{ui.mo_phong_lu.bang_ghi_chu}</p>
        </section>
      )}
    </div>
  );
}
