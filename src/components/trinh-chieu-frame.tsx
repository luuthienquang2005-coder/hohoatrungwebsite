/**
 * trinh-chieu-frame.tsx — khung chế độ trình chiếu (CLAUDE.md §6.1).
 *
 * Bật bằng nút "Trình chiếu" hoặc phím P. Khi bật: toàn màn hình (Fullscreen API, best-effort),
 * ẩn sidebar/top bar/chân trang, thêm chú thích cảnh (chỉ trích nội dung có sẵn bằng `{{khoá}}`),
 * thanh tiến độ cảnh và điều hướng bằng bàn phím:
 *   →/PageDown/Space cảnh sau · ←/PageUp cảnh trước · Home/End · 1–9 nhảy cảnh ·
 *   B màn đen · F toàn màn hình · P tạm dừng đồng hồ · M chế độ máy chiếu · ? bảng phím · Esc thoát.
 *
 * Nạp trước: tải sẵn nội dung + tệp dữ liệu của MỌI cảnh trước khi chiếu màn đầu (màn chờ có
 * thanh tiến độ). Không có kịch bản ⇒ báo rõ, không vào chế độ.
 *
 * Mọi nhãn đọc từ `content/ui.json`; tiêu đề/chú thích cảnh từ `content/trinh-chieu.json`.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { Camera, ChevronLeft, ChevronRight, MonitorPlay, Pause, Play, Square, Video, X } from 'lucide-react';
import type { TrinhChieuT, CanhT } from '@shared/trinh-chieu.ts';
import { useApp } from '../app/app-ctx.ts';
import { useContent } from '../content/useContent.ts';
import { loadContentMany } from '../content/loader.ts';
import { dataUrl, type ContentKey } from '../content/content-registry.ts';
import { useTrinhChieu } from '../state/trinh-chieu.ts';
import { useTheme } from '../state/theme.ts';
import { useMucNuoc } from '../state/muc-nuoc.ts';
import { duongCanh, phanGiaiChuThich, canhTheoPhim, type Cay } from '../engine/trinh-chieu.ts';
import { dienMau } from '../engine/template.ts';
import { chupCanh4k } from '../state/chup-anh.ts';
import '../styles/trinh-chieu.css';

/* -------------------------------------------------------------------------- */
/* Nạp trước kịch bản                                                          */
/* -------------------------------------------------------------------------- */

/** Tài liệu nội dung cần cho mỗi màn. */
const NOI_DUNG_THEO_MAN: Record<string, ContentKey[]> = {
  gioithieu: ['gioi-thieu', 'dia-hinh', 'webgis'],
  webgis: ['webgis', 'dia-hinh'],
  antoan: ['dia-hinh', 'cong-trinh-3d'],
  ct3d: ['cong-trinh-3d', 'dia-hinh'],
  mucnuoc: ['dieu-tiet', 'muc-nuoc'],
  mophonglu: ['mo-phong-lu'],
  dulieu: ['du-lieu'],
};

/** Tệp dữ liệu nặng cần tải cho mỗi cảnh (đường dẫn tương đối với `public/`). */
function tepDuLieu(c: CanhT, diaHinh: { bo: Array<{ id: string; z: { duong_dan: string }; src: { duong_dan: string }; ho: { duong_dan: string } }> } | null): string[] {
  const t = c.tham_so;
  if (c.man === 'antoan') {
    const id = t?.nam_dia_hinh ?? undefined;
    const bo = diaHinh?.bo.find((b) => b.id === id) ?? diaHinh?.bo[0];
    return bo ? [bo.z.duong_dan, bo.src.duong_dan, bo.ho.duong_dan] : [];
  }
  if (c.man === 'mucnuoc') return ['./data/mucnuoc.json', './data/zfv.json'];
  if (c.man === 'mophonglu') return ['./data/zfv.json', './data/mo-phong-lu.json'];
  return [];
}

/**
 * Nạp trước: nội dung + dữ liệu của mọi cảnh. Báo tiến độ qua `onTienDo(0..1)`.
 * Lỗi một cảnh không chặn cả kịch bản (cảnh đó sẽ tự hiện trạng thái lỗi khi tới).
 */
async function napTruoc(rc: TrinhChieuT, onTienDo: (x: number) => void): Promise<void> {  const canh = rc.canh;
  const tong = Math.max(1, canh.length);
  let xong = 0;
  const tang = () => onTienDo(Math.min(1, (xong += 1) / tong));

  /* Tài liệu nội dung của mọi cảnh (một lượt, có cache). */
  const khoa = [...new Set(canh.flatMap((c) => NOI_DUNG_THEO_MAN[c.man] ?? []))];
  let diaHinh: Parameters<typeof tepDuLieu>[1] = null;
  try {
    const nd = await loadContentMany(khoa);
    diaHinh = (nd['dia-hinh'] as never) ?? null;
  } catch {
    /* cảnh nào thiếu thì tự báo lỗi khi mở */
  }
  tang();

  /* Tệp dữ liệu nặng của từng cảnh — tải song song nhưng báo tiến độ khi xong từng cảnh. */
  const conLai = canh.map(async (c) => {
    const tep = tepDuLieu(c, diaHinh);
    try {
      await Promise.all(tep.map((p) => fetch(dataUrl(p), { cache: 'force-cache' })));
    } catch {
      /* mất mạng — cảnh vẫn mở, tự hiện thông báo của màn */
    } finally {
      tang();
    }
  });
  /* tang() đã tính lượt nội dung; trừ lại một lượt để tổng đúng. */
  await Promise.all(conLai);
  onTienDo(1);
}

/* -------------------------------------------------------------------------- */
/* Cây khoá để trích trong chú thích                                           */
/* -------------------------------------------------------------------------- */

/** Cây `cao_trinh.*` — mốc đã áp ghi đè theo module (D1) + tên mốc. */
function cayCaoTrinh(moc: Array<{ khoa: string; ten: string; z: number }>, ghiDe: Record<string, Record<string, { gia_tri: number }>>): Cay {
  const o: Record<string, unknown> = {};
  for (const m of moc) {
    o[m.khoa] = m.z;
    o[`${m.khoa}_ten`] = m.ten;
  }
  /* Ghi đè toàn site: chủ dự án chốt D1 43,26 cho mọi chỗ. */
  o.mndgc = ghiDe['bieu-do-muc-nuoc']?.mndgc?.gia_tri ?? ghiDe.__toan_site__?.mndgc?.gia_tri ?? o.mndgc;
  return o;
}

/* -------------------------------------------------------------------------- */
/* Component                                                                   */
/* -------------------------------------------------------------------------- */

export function TrinhChieuFrame() {
  const { ui, caoTrinh } = useApp();
  const rc = useContent('trinh-chieu');
  const bat = useTrinhChieu((s) => s.bat);
  const i = useTrinhChieu((s) => s.i);
  const den = useTrinhChieu((s) => s.den);
  const dung = useTrinhChieu((s) => s.dung);
  const phim = useTrinhChieu((s) => s.phim);
  const sanSang = useTrinhChieu((s) => s.sanSang);
  const tienDo = useTrinhChieu((s) => s.tienDo);
  const datCanh = useTrinhChieu((s) => s.datCanh);
  const setDen = useTrinhChieu((s) => s.setDen);
  const setDung = useTrinhChieu((s) => s.setDung);
  const setPhim = useTrinhChieu((s) => s.setPhim);
  const setSanSang = useTrinhChieu((s) => s.setSanSang);
  const thoat = useTrinhChieu((s) => s.thoat);
  const projector = useTheme((s) => s.projector);
  const toggleProjector = useTheme((s) => s.toggleProjector);
  const zChung = useMucNuoc((s) => s.z);

  const rcData = rc.status === 'ready' ? rc.data : null;
  const canh = rcData?.canh ?? [];
  const n = canh.length;

  /* ---------- 9.4: chụp ảnh 4K từng cảnh + ghi WebM cả kịch bản ---------- */
  const [dangGhi, setDangGhi] = useState(false);
  const [trangThaiGhi, setTrangThaiGhi] = useState('');
  const rec = useRef<MediaRecorder | null>(null);
  const recChunks = useRef<Blob[]>([]);
  const rafGhi = useRef(0);

  const canhHienTai = canh[i];

  const chupCanh = useCallback(async () => {
    const c = canhHienTai;
    if (!c) return;
    setTrangThaiGhi('');
    const blob = await chupCanh4k(c.tieu_de);
    if (blob) {
      const ten = `HoaTrung-Twin_TrinhChieu_${String(i + 1).padStart(2, '0')}_${c.id}.png`;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = ten;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } else {
      setTrangThaiGhi(ui.trinh_chieu.loi_ghi_hinh);
    }
  }, [canhHienTai, i, ui.trinh_chieu.loi_ghi_hinh]);

  /**
   * Ghi hình cả kịch bản (WebM). Canvas 3D của site chỉ vẽ khi cần, nên `captureStream` trực tiếp
   * trên canvas đó có thể không phát khung nào. Cách làm: một canvas đệm vẽ lại 30 khung/giây
   * (chép ảnh canvas đang hiện — hoặc nền trơn ở màn không có canvas) và gọi `requestFrame()`.
   * Canvas đệm này là nguồn của MediaRecorder, nên ghi được cả khi chuyển cảnh sang màn khác.
   */
  const batDauGhi = useCallback(async () => {
    setTrangThaiGhi('');
    if (typeof MediaRecorder === 'undefined') {
      setTrangThaiGhi(ui.trinh_chieu.khong_co_canh_vc);
      return;
    }
    try {
      const dem = document.createElement('canvas');
      dem.width = 1280;
      dem.height = 720;
      const ctx = dem.getContext('2d');
      if (!ctx) {
        setTrangThaiGhi(ui.trinh_chieu.khong_co_canh_vc);
        return;
      }
      const stream = dem.captureStream(0);
      const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
      if (!track) {
        setTrangThaiGhi(ui.trinh_chieu.khong_co_canh_vc);
        return;
      }
      const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      const mr = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recChunks.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size) recChunks.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(recChunks.current, { type: 'video/webm' });
        recChunks.current = [];
        if (blob.size) {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = 'HoaTrung-Twin_TrinhChieu.webm';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        setDangGhi(false);
      };
      /* Vòng vẽ canvas đệm — dừng ngay khi `rec.current` bị bỏ (bấm dừng / rời chế độ chiếu). */
      const vong: () => void = () => {
        if (!rec.current) return;
        ctx.fillStyle = '#0b1622';
        ctx.fillRect(0, 0, dem.width, dem.height);
        const cv = document.querySelector<HTMLCanvasElement>('main canvas');
        if (cv && cv.width && cv.height) {
          try {
            ctx.drawImage(cv, 0, 0, dem.width, dem.height);
          } catch {
            /* canvas nguồn chưa vẽ được — giữ nền trơn */
          }
        }
        track.requestFrame();
        rafGhi.current = requestAnimationFrame(vong);
      };
      mr.start(1000);
      rec.current = mr;
      setDangGhi(true);
      rafGhi.current = requestAnimationFrame(vong);
    } catch {
      setTrangThaiGhi(ui.trinh_chieu.loi_ghi_hinh);
    }
  }, [ui.trinh_chieu.khong_co_canh_vc, ui.trinh_chieu.loi_ghi_hinh]);

  const dungGhi = useCallback(() => {
    cancelAnimationFrame(rafGhi.current);
    const mr = rec.current;
    rec.current = null;
    if (mr && mr.state !== 'inactive') mr.stop();
  }, []);

  /* Dừng ghi khi rời chế độ trình chiếu — nút nằm ở màn đã unmount, không cần làm gì thêm. */
  useEffect(() => {
    if (bat) return;
    cancelAnimationFrame(rafGhi.current);
    const mr = rec.current;
    rec.current = null;
    if (mr && mr.state !== 'inactive') mr.stop();
  }, [bat]);

  /* Bật: đặt cờ <html>, vào toàn màn hình (best-effort), khoá cuộn nền. */
  useEffect(() => {
    if (!bat) return;
    const r = document.documentElement;
    r.setAttribute('data-trinh-chieu', '1');
    const cu = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    let huy = false;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        /* trình duyệt từ chối (không phải thao tác người dùng) — vẫn chiếu trong khung */
      });
    }
    return () => {
      huy = true;
      void huy;
      r.removeAttribute('data-trinh-chieu');
      document.body.style.overflow = cu;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    };
  }, [bat]);

  /* Nạp trước khi vào chế độ: chạy một lần mỗi lần bật. */
  const dangNap = bat && rc.status === 'ready' && rcData != null && !sanSang;
  useEffect(() => {
    if (!dangNap || !rcData) return;
    let live = true;
    setSanSang(false, 0);
    napTruoc(rcData, (x) => {
      if (live) setSanSang(false, x);
    }).finally(() => {
      if (live) setSanSang(true, 1);
    });
    return () => {
      live = false;
    };
  }, [dangNap, rcData, setSanSang]);

  const diToi = useCallback(
    (k: number) => {
      if (n === 0) return;
      datCanh(Math.max(0, Math.min(n - 1, k)));
    },
    [datCanh, n],
  );

  /* Phím tắt — chỉ khi đang bật. Không chen vào ô nhập. */
  useEffect(() => {
    if (!bat) return;
    const onKey = (e: KeyboardEvent) => {
      const the = e.target as HTMLElement | null;
      if (the && (the.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(the.tagName))) return;
      const k = e.key;
      if (k === 'Escape') {
        e.preventDefault();
        thoat();
        return;
      }
      if (k === 'f' || k === 'F') {
        e.preventDefault();
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else void document.documentElement.requestFullscreen?.().catch(() => {});
        return;
      }
      if (k === 'b' || k === 'B') {
        e.preventDefault();
        setDen(!useTrinhChieu.getState().den);
        return;
      }
      if (k === '?' || k === '/') {
        e.preventDefault();
        setPhim(!useTrinhChieu.getState().phim);
        return;
      }
      if (k === 'p' || k === 'P') {
        e.preventDefault();
        setDung(!useTrinhChieu.getState().dung);
        return;
      }
      if (k === 'm' || k === 'M') {
        e.preventDefault();
        toggleProjector();
        return;
      }
      const dich = canhTheoPhim(k, useTrinhChieu.getState().i, n);
      if (dich != null) {
        e.preventDefault();
        diToi(dich);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bat, n, diToi, thoat, setDen, setPhim, setDung, toggleProjector]);

  /* Ghi hash của cảnh để trang đang mở đọc tham số; không dùng `navigate` để tránh remount router. */
  const cur: CanhT | undefined = canh[i];
  const hash = useMemo(() => (cur ? duongCanh({ man: cur.man, tham_so: cur.tham_so }) : ''), [cur]);
  const hashCu = useRef('');
  const nav = useNavigate();
  useEffect(() => {
    if (!bat || !sanSang || !hash || hash === hashCu.current) return;
    hashCu.current = hash;
    nav(hash);
  }, [bat, sanSang, hash, nav]);

  /* Đồng hồ tự chuyển cảnh theo `thoi_luong_s` — dừng khi người dùng bấm phím/ nút. */
  const batDauLuc = useRef(0);
  useEffect(() => {
    if (!bat || !sanSang || dung || den || phim || !cur) return;
    batDauLuc.current = performance.now();
    const hen = window.setTimeout(() => {
      if (i < n - 1) datCanh(i + 1);
    }, Math.max(1, cur.thoi_luong_s) * 1000);
    return () => window.clearTimeout(hen);
  }, [bat, sanSang, dung, den, phim, cur, i, n, datCanh]);

  /* Cây khoá cho chú thích: cao_trinh.* (mốc đã áp ghi đè), dia_hinh.<id>.*, canh.*, muc_nuoc.
     `dia-hinh` không có thì bỏ nhánh đó — biểu thức thiếu khoá sẽ hiện nguyên văn để thấy ngay. */
  const dh = useContent('dia-hinh');
  const caoTrinhCay = useMemo(() => cayCaoTrinh(caoTrinh.moc, caoTrinh.ghi_de as never), [caoTrinh]);
  const diaHinhCay = useMemo<Record<string, unknown> | null>(() => {
    if (dh.status !== 'ready') return null;
    const o: Record<string, unknown> = {};
    for (const b of dh.data.bo) o[b.id] = { ten: b.ten, wl_bay: b.wl_bay, zmin: b.zmin, zmax: b.zmax };
    return o;
  }, [dh]);

  const chuThich = useMemo(() => {
    if (!cur) return '';
    if (!cur.chu_thich.trim()) return '';
    const cay: Cay = {
      cao_trinh: caoTrinhCay,
      canh: { i: i + 1, n },
      muc_nuoc: zChung,
    };
    if (diaHinhCay) cay.dia_hinh = diaHinhCay;
    return phanGiaiChuThich(cur.chu_thich, cay);
  }, [cur, caoTrinhCay, diaHinhCay, i, n, zChung]);

  if (!bat) return null;
  if (rc.status === 'error') {
    return (
      <div className="tc-cua" role="dialog" aria-modal="true" aria-label={ui.trinh_chieu.thoat}>
        <div className="tc-rong">
          <p>{ui.trinh_chieu.khong_co_kich_ban}</p>
          <button type="button" className="btn" onClick={thoat}>
            {ui.trinh_chieu.thoat}
          </button>
        </div>
      </div>
    );
  }

  const choNap = !rcData || !sanSang;
  const dem = dienMau(ui.trinh_chieu.dem_canh, { i: i + 1, n: Math.max(1, n) });
  const tenCanh = cur?.tieu_de ?? rcData?.tieu_de ?? '';

  return (
    <div className={`tc-cua${den ? ' den' : ''}`} role="dialog" aria-modal="true" aria-label={tenCanh} aria-live="polite">
      {choNap && (
        <div className="tc-nap" role="status" aria-live="polite">
          <MonitorPlay size={26} aria-hidden />
          <p>{rcData?.nap_truoc.nhan ?? ui.trinh_chieu.dang_nap_canh}</p>
          <div className="tc-tien" aria-hidden>
            <span style={{ width: `${Math.round((rc.status === 'loading' ? 0.05 : tienDo) * 100)}%` }} />
          </div>
        </div>
      )}

      {!choNap && cur && !den && (
        <>
          <div className="tc-dau">
            <span className="tc-dem">{dem}</span>
            <span className="tc-ten">{cur.tieu_de}</span>
          </div>
          {chuThich && <p className="tc-chu">{chuThich}</p>}
        </>
      )}

      {den && (
        <button type="button" className="tc-bat-den" onClick={() => setDen(false)} aria-label={ui.trinh_chieu.thoat_man_den}>
          <span>{ui.trinh_chieu.thoat_man_den}</span>
        </button>
      )}

      {/* Điều khiển — vẫn hiện trên màn đen để thoát được bằng chuột/ngón tay. */}
      <div className="tc-bar">
        <button type="button" className="btn sm ghost" onClick={() => diToi(i - 1)} disabled={i <= 0} aria-label={ui.trinh_chieu.canh_truoc}>
          <ChevronLeft size={18} aria-hidden />
        </button>
        <button type="button" className="btn sm ghost" onClick={() => setDung(!dung)} aria-label={dung ? ui.trinh_chieu.tiep_tuc : ui.trinh_chieu.tam_dung}>
          {dung ? <Play size={16} aria-hidden /> : <Pause size={16} aria-hidden />}
        </button>
        <button type="button" className="btn sm ghost" onClick={() => diToi(i + 1)} disabled={i >= n - 1} aria-label={ui.trinh_chieu.canh_sau}>
          <ChevronRight size={18} aria-hidden />
        </button>
        <span className="tc-cham" role="group" aria-label={ui.trinh_chieu.so_canh}>
          {canh.map((c, k) => (
            <button
              key={c.id}
              type="button"
              className={`tc-cham-nut${k === i ? ' on' : ''}`}
              onClick={() => diToi(k)}
              aria-label={`${c.tieu_de}`}
              aria-current={k === i ? 'step' : undefined}
              title={c.tieu_de}
            />
          ))}
        </span>
        <button type="button" className="btn sm ghost" onClick={() => setDen(!den)} aria-label={den ? ui.trinh_chieu.thoat_man_den : ui.trinh_chieu.man_den}>
          <span aria-hidden>{den ? '◼' : '◻'}</span>
        </button>
        <button type="button" className="btn sm ghost" onClick={toggleProjector} aria-label={projector ? ui.trinh_chieu.may_chieu_tat : ui.trinh_chieu.may_chieu_bat} aria-pressed={projector}>
          <span aria-hidden>{projector ? 'MC' : 'mc'}</span>
        </button>
        <button type="button" className="btn sm ghost" onClick={() => void chupCanh()} aria-label={ui.trinh_chieu.chup_4k_canh} title={ui.trinh_chieu.chup_4k_canh}>
          <Camera size={17} aria-hidden />
        </button>
        <button
          type="button"
          className={`btn sm ghost${dangGhi ? ' on' : ''}`}
          onClick={() => (dangGhi ? dungGhi() : void batDauGhi())}
          aria-label={dangGhi ? ui.trinh_chieu.dung_ghi : ui.trinh_chieu.ghi_hinh}
          aria-pressed={dangGhi}
          title={dangGhi ? ui.trinh_chieu.dung_ghi : ui.trinh_chieu.ghi_hinh}
        >
          {dangGhi ? <Square size={15} aria-hidden /> : <Video size={17} aria-hidden />}
        </button>
        <button type="button" className="btn sm ghost" onClick={() => setPhim(true)} aria-label={ui.trinh_chieu.bang_phim}>
          ?
        </button>
        <button type="button" className="btn sm ghost" onClick={thoat} aria-label={ui.trinh_chieu.thoat}>
          <X size={18} aria-hidden />
        </button>
        <div className="tc-tien-doc" aria-hidden>
          <span style={{ width: `${n > 1 ? (i / (n - 1)) * 100 : 100}%` }} />
        </div>
      </div>

      {trangThaiGhi && (
        <p className="tc-trangthai" role="status" aria-live="polite">
          {trangThaiGhi}
        </p>
      )}

      {phim && <BangPhim onDong={() => setPhim(false)} />}
    </div>
  );
}

function BangPhim({ onDong }: { onDong: () => void }) {
  const { ui } = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === '?' || e.key === '/') {
        e.preventDefault();
        e.stopPropagation();
        onDong();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onDong]);
  const p = ui.trinh_chieu.phim;
  const dong: Array<[string, string]> = [
    [ui.trinh_chieu.canh_sau, p.tiep],
    [ui.trinh_chieu.canh_truoc, p.truoc],
    [ui.trinh_chieu.canh_dau, p.dau],
    [ui.trinh_chieu.canh_cuoi, p.cuoi],
    [ui.trinh_chieu.so_canh, p.nhay_canh],
    [ui.trinh_chieu.man_den, p.den],
    [ui.chung.toan_man_hinh, p.toan_man_hinh],
    [ui.trinh_chieu.may_chieu, p.may_chieu],
    [ui.trinh_chieu.tam_dung, p.tam_dung],
    [ui.trinh_chieu.bang_phim, p.tro_giup],
    [ui.trinh_chieu.thoat, p.thoat],
  ];
  return (
    <div className="tc-phim" role="dialog" aria-modal="true" aria-labelledby="tc-phim-h" ref={ref} tabIndex={-1} onClick={onDong}>
      <div className="tc-phim-h" id="tc-phim-h">
        {ui.phim_tat.tieu_de}
      </div>
      <dl onClick={(e) => e.stopPropagation()}>
        {dong.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <button type="button" className="btn sm" onClick={onDong}>
        {ui.phim_tat.dong}
      </button>
    </div>
  );
}
