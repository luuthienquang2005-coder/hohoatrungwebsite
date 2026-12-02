/**
 * schema-form.tsx — sinh form từ schema zod (CLAUDE.md §9: "form sinh từ zod schema").
 *
 * Chỉ đọc phần cấu trúc của zod v4 qua `def` (public-ish): object / array / string / number /
 * boolean / enum / literal / union / nullable / optional / default / record. Không dùng API
 * nội bộ nào khác để không vỡ khi nâng zod.
 *
 * Mọi chuỗi tiếng Việt của form (nhãn trường) do trang quản trị truyền vào qua `nhanTruong`;
 * component này không tự đặt nhãn chuyên môn.
 */
import { useState } from 'react';
import type { ZodType } from 'zod';
import { giaTriMacDinh } from './schema-form-util.ts';

type Def = { type: string; [k: string]: unknown };

function defOf(s: ZodType): Def {
  return (s as unknown as { def: Def }).def;
}

/** Bóc các wrapper (default/optional/nullable/prefault…) để lấy lõi. */
function loi(s: ZodType): { s: ZodType; nullable: boolean; optional: boolean } {
  let cur: ZodType = s;
  let nullable = false;
  let optional = false;
  for (let i = 0; i < 12; i++) {
    const d = defOf(cur);
    if (d.type === 'default' || d.type === 'prefault') {
      cur = d.innerType as ZodType;
      continue;
    }
    if (d.type === 'optional') {
      optional = true;
      cur = d.innerType as ZodType;
      continue;
    }
    if (d.type === 'nullable') {
      nullable = true;
      cur = d.innerType as ZodType;
      continue;
    }
    break;
  }
  return { s: cur, nullable, optional };
}

/** Đọc giới hạn số của Zod v4 (`def.checks[i]._zod.def`: minimum / maximum). */
function gioiHanSo(s: ZodType): { min: number | null; max: number | null } {
  const d = defOf(s) as { checks?: Array<Record<string, unknown>> };
  let min: number | null = null;
  let max: number | null = null;
  for (const c of d.checks ?? []) {
    const z = (c as unknown as { _zod?: { def?: Record<string, unknown> } })._zod?.def;
    if (z && typeof z.minimum === 'number') min = z.minimum;
    if (z && typeof z.maximum === 'number') max = z.maximum;
  }
  return { min, max };
}

export type NhanTruong = (duong: string, macDinh: string) => string;

interface Chung {
  duong: string; // đường dẫn kiểu "site.menu[0].nhan"
  nhan: string;
  moTa?: string;
}

/* -------------------------------------------------------------------------- */
/* Trường đơn                                                                  */
/* -------------------------------------------------------------------------- */

interface TruongProps extends Chung {
  s: ZodType;
  value: unknown;
  onChange: (v: unknown) => void;
}

function Truong({ s, value, onChange, duong, nhan, moTa }: TruongProps) {
  const { s: loiS, nullable } = loi(s);
  const d = defOf(loiS);
  const id = `f-${duong.replace(/[^\w-]+/g, '-')}`;

  /* enum */
  if (d.type === 'enum') {
    const ds = (loiS as unknown as { options: string[] }).options;
    return (
      <div className="qt-truong">
        <label htmlFor={id}>{nhan}</label>
        <select id={id} value={String(value ?? '')} onChange={(e) => onChange(e.currentTarget.value)}>
          {ds.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
        {moTa && <p className="qt-mota">{moTa}</p>}
      </div>
    );
  }

  if (d.type === 'literal') {
    const v = d.value as string | number | boolean;
    return (
      <div className="qt-truong">
        <label htmlFor={id}>{nhan}</label>
        <input id={id} value={String(v)} readOnly disabled />
      </div>
    );
  }

  if (d.type === 'boolean') {
    return (
      <label className="qt-truong qt-ck" htmlFor={id}>
        <input id={id} type="checkbox" checked={Boolean(value)} onChange={(e) => onChange(e.currentTarget.checked)} />
        <span>{nhan}</span>
        {moTa && <p className="qt-mota">{moTa}</p>}
      </label>
    );
  }

  if (d.type === 'number' || d.type === 'bigint') {
    const { min, max } = gioiHanSo(loiS);
    return (
      <div className="qt-truong">
        <label htmlFor={id}>{nhan}</label>
        <input
          id={id}
          type="number"
          value={value == null ? '' : String(value)}
          min={min ?? undefined}
          max={max ?? undefined}
          step="any"
          onChange={(e) => {
            const v = e.currentTarget.value;
            onChange(v === '' ? (nullable ? null : 0) : Number(v));
          }}
        />
        {moTa && <p className="qt-mota">{moTa}</p>}
      </div>
    );
  }

  if (d.type === 'string') {
    const v = typeof value === 'string' ? value : '';
    const dai = v.length > 90 || v.includes('\n');
    return (
      <div className="qt-truong">
        <label htmlFor={id}>{nhan}</label>
        {dai ? (
          <textarea id={id} rows={Math.min(12, Math.max(3, Math.ceil(v.length / 90)))} value={v} onChange={(e) => onChange(e.currentTarget.value)} />
        ) : (
          <input id={id} value={v} onChange={(e) => onChange(e.currentTarget.value)} />
        )}
        {moTa && <p className="qt-mota">{moTa}</p>}
      </div>
    );
  }

  if (d.type === 'union') {
    const ds = (loiS as unknown as { options: ZodType[] }).options;
    const loai = ds.length === 2 && ds.some((x) => defOf(loi(x).s).type === 'string') && ds.some((x) => defOf(loi(x).s).type === 'number');
    if (loai) {
      const soDangDung = typeof value === 'number';
      return (
        <div className="qt-truong">
          <label htmlFor={id}>{nhan}</label>
          <input
            id={id}
            value={value == null ? '' : String(value)}
            onChange={(e) => {
              const t = e.currentTarget.value;
              if (t === '') return onChange(nullable ? null : '');
              /* Giữ kiểu: nếu bản ghi cũ là số thì nhập số, còn lại nhập chuỗi. */
              const so = Number(t);
              onChange(soDangDung || (Number.isFinite(so) && t.trim() !== '' && String(so) === t.trim()) ? (Number.isFinite(so) ? so : t) : t);
            }}
          />
          {moTa && <p className="qt-mota">{moTa}</p>}
        </div>
      );
    }
    /* Union khác → JSON thô. */
    return <Json value={value} onChange={onChange} duong={duong} nhan={nhan} moTa={moTa} />;
  }

  if (d.type === 'object') return <Form doiTuong={true} s={loiS} value={value} onChange={onChange} duong={duong} nhan={nhan} />;
  if (d.type === 'array') return <Mang s={loiS} value={value} onChange={onChange} duong={duong} nhan={nhan} />;
  if (d.type === 'record') return <Json value={value} onChange={onChange} duong={duong} nhan={nhan} moTa={moTa} />;

  return <Json value={value} onChange={onChange} duong={duong} nhan={nhan} moTa={moTa} />;
}

function Json({ value, onChange, duong, nhan, moTa }: { value: unknown; onChange: (v: unknown) => void; duong: string; nhan: string; moTa?: string }) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [loi, setLoi] = useState('');
  return (
    <div className="qt-truong">
      <label htmlFor={`f-${duong}`}>{nhan} (JSON)</label>
      <textarea
        id={`f-${duong}`}
        rows={6}
        value={text}
        onChange={(e) => {
          setText(e.currentTarget.value);
          try {
            onChange(JSON.parse(e.currentTarget.value));
            setLoi('');
          } catch (err) {
            setLoi((err as Error).message);
          }
        }}
      />
      {loi && <p className="qt-loi">{loi}</p>}
      {moTa && <p className="qt-mota">{moTa}</p>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Form object / mảng                                                          */
/* -------------------------------------------------------------------------- */

function Form({
  s,
  value,
  onChange,
  duong,
  nhan,
  doiTuong = false,
}: {
  s: ZodType;
  value: unknown;
  onChange: (v: unknown) => void;
  duong: string;
  nhan: string;
  doiTuong?: boolean;
}) {
  const d = defOf(s);
  const shape = (d.shape ?? {}) as Record<string, ZodType>;
  const obj = (value ?? {}) as Record<string, unknown>;
  return (
    <fieldset className={doiTuong ? 'qt-nhom' : 'qt-form'}>
      <legend>{nhan}</legend>
      {Object.entries(shape).map(([k, con]) => (
        <Truong
          key={k}
          s={con}
          value={obj[k]}
          duong={duong ? `${duong}.${k}` : k}
          nhan={k}
          onChange={(v) => onChange({ ...obj, [k]: v })}
        />
      ))}
    </fieldset>
  );
}

function Mang({ s, value, onChange, duong, nhan }: { s: ZodType; value: unknown; onChange: (v: unknown) => void; duong: string; nhan: string }) {
  const d = defOf(s);
  const el = d.element as ZodType;
  const elLoi = defOf(loi(el).s);
  const arr = Array.isArray(value) ? value : [];
  const [gach, setGach] = useState('');

  /* Mảng số/chuỗi → sửa nhanh bằng ô "gạch ngăn". */
  if (elLoi.type === 'number' || elLoi.type === 'string') {
    const laSo = elLoi.type === 'number';
    return (
      <div className="qt-truong">
        <label htmlFor={`f-${duong}`}>{nhan}</label>
        <input
          id={`f-${duong}`}
          value={gach || arr.map((x) => String(x)).join(' | ')}
          placeholder="cách nhau bằng | hoặc xuống dòng"
          onChange={(e) => {
            const t = e.currentTarget.value;
            setGach(t);
            const phan = t
              .split(/[|\n]/)
              .map((x) => x.trim())
              .filter((x) => x !== '');
            onChange(laSo ? phan.map((x) => Number(x.replace(',', '.'))) : phan);
          }}
        />
        <p className="qt-mota">{arr.length} phần tử</p>
      </div>
    );
  }

  const nhanPhan = (i: number) => `${nhan} ${i + 1}`;
  return (
    <fieldset className="qt-nhom">
      <legend>
        {nhan} · {arr.length}
      </legend>
      {arr.map((x, i) => (
        <div key={i} className="qt-dong">
          <div className="qt-dong-than">
            <Truong s={el} value={x} duong={`${duong}[${i}]`} nhan={nhanPhan(i)} onChange={(v) => onChange(arr.map((y, j) => (j === i ? v : y)))} />
          </div>
          <button
            type="button"
            className="btn sm ghost"
            onClick={() => onChange(arr.filter((_, j) => j !== i))}
            aria-label={`Xoá ${nhanPhan(i)}`}
          >
            Xoá
          </button>
        </div>
      ))}
      <button type="button" className="btn sm" onClick={() => onChange([...arr, giaTriMacDinh(el)])}>
        Thêm mục
      </button>
    </fieldset>
  );
}

/* -------------------------------------------------------------------------- */
/* Xuất form đầy đủ cho một tài liệu                                           */
/* -------------------------------------------------------------------------- */

export function FormSchema({
  schema,
  value,
  onChange,
}: {
  schema: ZodType;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  return <Form s={schema} value={value} onChange={onChange} duong="" nhan="Nội dung" />;
}
